import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { business, businessMember, subscription, subscriptionPayment, user } from "@/db/schema";
import {
  formatMidtransPaymentType,
  type MappedPaymentStatus,
} from "@/server/billing/midtrans";
import {
  getPaymentVerificationEmailConfig,
  getSubscriptionUrl,
  sendPaymentVerificationEmail,
} from "@/server/email/payment-verification-email";
import {
  addBillingCyclePeriod,
  CURRENT_PRICING_VERSION,
  LEGACY_PRICING_VERSION,
  legacyPlans,
  normalizeBillingCycle,
  normalizeOutletCount,
} from "@/shared/billing/plans";

export type ApplyMidtransSettlementInput = {
  orderId: string;
  mappedStatus: MappedPaymentStatus;
  grossAmount: string;
  paymentType?: string | null;
  settlementTime?: string | null;
};

export type ApplyMidtransSettlementResult =
  | {
      ok: true;
      status: MappedPaymentStatus;
      alreadyProcessed: boolean;
      paymentId: string;
    }
  | {
      ok: false;
      reason: "not_found" | "amount_mismatch";
    };

function parseGrossAmount(value: string): number | null {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  return Math.round(numeric);
}

function parseMidtransTimestamp(value: string | null | undefined, fallback: Date): Date {
  if (!value?.trim()) return fallback;
  const trimmed = value.trim();
  // Midtrans mengirim format "YYYY-MM-DD HH:mm:ss" dalam WIB (+07:00) bila tanpa zona waktu.
  const isoCandidate = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed.replace(" ", "T")}+07:00`
    : trimmed;
  const parsed = new Date(isoCandidate);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

async function notifyOwnerPaymentActivated(
  payment: typeof subscriptionPayment.$inferSelect,
  note: string,
) {
  if (!getPaymentVerificationEmailConfig()) return;

  const [owner] = await db
    .select({
      email: user.email,
      name: user.name,
      businessName: business.name,
    })
    .from(businessMember)
    .innerJoin(business, eq(business.id, businessMember.businessId))
    .innerJoin(user, eq(user.id, businessMember.userId))
    .where(and(eq(businessMember.businessId, payment.businessId), eq(businessMember.role, "owner")))
    .orderBy(asc(businessMember.createdAt))
    .limit(1);

  if (!owner?.email) return;

  try {
    await sendPaymentVerificationEmail({
      recipient: owner.email,
      recipientName: owner.name,
      businessName: owner.businessName,
      plan: payment.plan,
      amount: payment.amount,
      orderId: payment.providerOrderId,
      decision: "approve",
      verificationNote: note,
      subscriptionUrl: getSubscriptionUrl(),
      idempotencyKey: `payment-verification/${payment.id}`,
    });
  } catch (error) {
    console.error(
      "[MIDTRANS_PAYMENT_EMAIL_FAILED]",
      error instanceof Error ? error.message : "Unknown email error",
    );
  }
}

/**
 * Terapkan pembaruan status transaksi Midtrans ke database secara atomik & idempotent.
 * Dipakai oleh webhook `/api/webhooks/midtrans` dan endpoint sinkronisasi status owner.
 */
export async function applyMidtransSettlement(
  input: ApplyMidtransSettlementInput,
): Promise<ApplyMidtransSettlementResult> {
  const [payment] = await db
    .select()
    .from(subscriptionPayment)
    .where(
      and(
        eq(subscriptionPayment.providerOrderId, input.orderId),
        eq(subscriptionPayment.provider, "midtrans"),
      ),
    )
    .limit(1);

  if (!payment) {
    return { ok: false, reason: "not_found" };
  }

  const parsedAmount = parseGrossAmount(input.grossAmount);
  if (parsedAmount === null || parsedAmount !== payment.amount) {
    return { ok: false, reason: "amount_mismatch" };
  }

  if (input.mappedStatus === "pending") {
    return {
      ok: true,
      status: payment.status,
      alreadyProcessed: payment.status !== "pending",
      paymentId: payment.id,
    };
  }

  const now = new Date();
  const paymentChannelLabel = formatMidtransPaymentType(input.paymentType);

  if (input.mappedStatus === "paid") {
    const paidAt = parseMidtransTimestamp(input.settlementTime, now);
    const billingCycle = normalizeBillingCycle(payment.billingCycle);
    const outletQuota = normalizeOutletCount(payment.plan, payment.outletCount);
    const periodEnd = addBillingCyclePeriod(paidAt, billingCycle);
    const isLegacyYearlyPayment =
      billingCycle === "yearly" && payment.amount === legacyPlans[payment.plan].annualPrice;

    const activated = await db.transaction(async (tx) => {
      const [updatedPayment] = await tx
        .update(subscriptionPayment)
        .set({
          status: "paid",
          verifiedBy: "midtrans",
          verifiedAt: now,
          verificationNote: `Terverifikasi otomatis (${paymentChannelLabel})`,
          senderBank: input.paymentType ?? payment.senderBank,
          paidAt,
          updatedAt: now,
        })
        .where(
          and(
            eq(subscriptionPayment.id, payment.id),
            eq(subscriptionPayment.status, "pending"),
          ),
        )
        .returning({ id: subscriptionPayment.id });

      if (!updatedPayment) return false;

      await tx
        .update(subscription)
        .set({
          plan: payment.plan,
          billingCycle,
          outletQuota: isLegacyYearlyPayment && payment.plan === "bisnis" ? 5 : outletQuota,
          pricingVersion: isLegacyYearlyPayment ? LEGACY_PRICING_VERSION : CURRENT_PRICING_VERSION,
          status: "active",
          currentPeriodStart: paidAt,
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd: false,
          updatedAt: now,
        })
        .where(
          and(
            eq(subscription.id, payment.subscriptionId),
            eq(subscription.businessId, payment.businessId),
          ),
        );

      return true;
    });

    if (activated) {
      await notifyOwnerPaymentActivated(
        payment,
        `Pembayaran berhasil diproses otomatis melalui ${paymentChannelLabel}.`,
      );
    }

    return {
      ok: true,
      status: "paid",
      alreadyProcessed: !activated,
      paymentId: payment.id,
    };
  }

  if (input.mappedStatus === "refunded") {
    const [updated] = await db
      .update(subscriptionPayment)
      .set({
        status: "refunded",
        verificationNote: `Dana dikembalikan melalui ${paymentChannelLabel}`,
        updatedAt: now,
      })
      .where(
        and(
          eq(subscriptionPayment.id, payment.id),
          eq(subscriptionPayment.status, "paid"),
        ),
      )
      .returning({ id: subscriptionPayment.id });

    return {
      ok: true,
      status: updated ? "refunded" : payment.status,
      alreadyProcessed: !updated,
      paymentId: payment.id,
    };
  }

  // `expired` atau `failed` hanya menutup transaksi yang masih `pending`.
  const terminalNote =
    input.mappedStatus === "expired"
      ? `Sesi pembayaran ${paymentChannelLabel} telah kedaluwarsa.`
      : `Pembayaran melalui ${paymentChannelLabel} dibatalkan atau ditolak.`;

  const [updated] = await db
    .update(subscriptionPayment)
    .set({
      status: input.mappedStatus,
      verifiedBy: "midtrans",
      verifiedAt: now,
      verificationNote: terminalNote,
      updatedAt: now,
    })
    .where(
      and(
        eq(subscriptionPayment.id, payment.id),
        eq(subscriptionPayment.status, "pending"),
      ),
    )
    .returning({ id: subscriptionPayment.id });

  return {
    ok: true,
    status: updated ? input.mappedStatus : payment.status,
    alreadyProcessed: !updated,
    paymentId: payment.id,
  };
}
