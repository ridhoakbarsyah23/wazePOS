import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptionPayment } from "@/db/schema";
import { auth } from "@/server/auth/auth";
import { getBusinessSubscription, getMembership } from "@/server/auth/auth-session";
import {
  cancelMidtransTransaction,
  createMidtransSnapTransaction,
  getMidtransConfig,
  getMidtransTransactionStatus,
  mapMidtransStatus,
} from "@/server/billing/midtrans";
import { applyMidtransSettlement } from "@/server/billing/midtrans-settlement";
import { insertPendingSubscriptionPayment } from "@/server/billing/order-number";
import {
  calculateSubscriptionPrice,
  CURRENT_PRICING_VERSION,
  LEGACY_PRICING_VERSION,
  normalizeBillingCycle,
  normalizeOutletCount,
} from "@/shared/billing/plans";
import { createBankTransferOrderSchema } from "@/shared/validation/subscription";

function resolveSiteUrl(request: Request): string {
  const configured =
    process.env.SITE_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return new URL(request.url).origin;
}

/**
 * Buat transaksi Midtrans Snap untuk pembayaran subscription tahunan.
 * Nominal selalu diambil dari `shared/billing/plans.ts` di server.
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ message: "Sesi Anda sudah berakhir." }, { status: 401 });
  }

  const membership = await getMembership(session.user.id);
  if (!membership) {
    return NextResponse.json({ message: "Profil usaha belum tersedia." }, { status: 403 });
  }
  if (membership.role !== "owner") {
    return NextResponse.json(
      { message: "Hanya pemilik usaha yang dapat melakukan pembayaran paket." },
      { status: 403 },
    );
  }

  const midtransConfig = getMidtransConfig();
  if (!midtransConfig) {
    return NextResponse.json(
      { message: "Payment gateway Midtrans belum dikonfigurasi." },
      { status: 503 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Format checkout tidak valid." }, { status: 400 });
  }

  const parsed = createBankTransferOrderSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Paket tidak valid." },
      { status: 422 },
    );
  }

  const currentSubscription = await getBusinessSubscription(membership.businessId);
  if (!currentSubscription) {
    return NextResponse.json(
      { message: "Subscription usaha tidak ditemukan." },
      { status: 404 },
    );
  }
  if (currentSubscription.status === "active") {
    return NextResponse.json(
      { message: "Subscription sudah aktif. Perpanjangan akan tersedia mendekati akhir periode." },
      { status: 409 },
    );
  }

  const [existingPending] = await db
    .select()
    .from(subscriptionPayment)
    .where(
      and(
        eq(subscriptionPayment.subscriptionId, currentSubscription.id),
        eq(subscriptionPayment.status, "pending"),
      ),
    )
    .limit(1);

  if (existingPending) {
    if (existingPending.provider === "bank_transfer") {
      if (existingPending.transferProofData) {
        return NextResponse.json(
          {
            message:
              "Masih ada pembayaran transfer bank yang sedang menunggu verifikasi admin.",
          },
          { status: 409 },
        );
      }

      // Pesanan transfer bank tanpa bukti dianggap draf yang belum dibayar;
      // tutup otomatis agar owner bisa beralih ke Midtrans tanpa terblokir.
      await db
        .update(subscriptionPayment)
        .set({
          status: "expired",
          verificationNote: "Diganti dengan pembayaran otomatis Midtrans.",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(subscriptionPayment.id, existingPending.id),
            eq(subscriptionPayment.status, "pending"),
          ),
        );
    } else if (existingPending.provider === "midtrans") {
      try {
        const liveStatus = await getMidtransTransactionStatus(
          existingPending.providerOrderId,
          { config: midtransConfig },
        );
        if (liveStatus.found) {
          const mapped = mapMidtransStatus(
            liveStatus.transactionStatus,
            liveStatus.fraudStatus,
          );
          if (mapped === "paid") {
            await applyMidtransSettlement({
              orderId: existingPending.providerOrderId,
              mappedStatus: "paid",
              grossAmount: liveStatus.grossAmount,
              paymentType: liveStatus.paymentType,
              settlementTime: liveStatus.settlementTime,
            });
            return NextResponse.json({
              alreadyPaid: true,
              orderId: existingPending.providerOrderId,
              message: "Pembayaran sebelumnya sudah berhasil. Paket Anda kini aktif.",
            });
          }
          if (mapped === "expired" || mapped === "failed") {
            await applyMidtransSettlement({
              orderId: existingPending.providerOrderId,
              mappedStatus: mapped,
              grossAmount: liveStatus.grossAmount,
              paymentType: liveStatus.paymentType,
            });
          } else {
            await cancelMidtransTransaction(existingPending.providerOrderId, {
              config: midtransConfig,
            });
            await db
              .update(subscriptionPayment)
              .set({
                status: "expired",
                verificationNote: "Diganti dengan sesi pembayaran Midtrans baru.",
                updatedAt: new Date(),
              })
              .where(
                and(
                  eq(subscriptionPayment.id, existingPending.id),
                  eq(subscriptionPayment.status, "pending"),
                ),
              );
          }
        } else {
          await db
            .update(subscriptionPayment)
            .set({
              status: "expired",
              verificationNote: "Sesi pembayaran Midtrans sebelumnya belum diselesaikan.",
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(subscriptionPayment.id, existingPending.id),
                eq(subscriptionPayment.status, "pending"),
              ),
            );
        }
      } catch (error) {
        console.error(
          "[MIDTRANS_PRECHECK_ERROR]",
          error instanceof Error ? error.message : "Unknown error",
        );
        await db
          .update(subscriptionPayment)
          .set({
            status: "expired",
            verificationNote: "Diganti dengan sesi pembayaran Midtrans baru.",
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(subscriptionPayment.id, existingPending.id),
              eq(subscriptionPayment.status, "pending"),
            ),
          );
      }
    }
  }

  const selectedPlan = parsed.data.plan;
  const billingCycle = normalizeBillingCycle(parsed.data.billingCycle);
  const outletCount = normalizeOutletCount(selectedPlan, parsed.data.outletCount);
  const pricingVersion =
    currentSubscription.pricingVersion === LEGACY_PRICING_VERSION &&
    billingCycle === "yearly" &&
    selectedPlan === currentSubscription.plan
      ? LEGACY_PRICING_VERSION
      : CURRENT_PRICING_VERSION;
  const priceBreakdown = calculateSubscriptionPrice({
    plan: selectedPlan,
    billingCycle,
    outletCount,
    pricingVersion,
  });
  const amount = priceBreakdown.totalAmount;
  const paymentId = randomUUID();

  let orderId: string;
  try {
    ({ orderId } = await insertPendingSubscriptionPayment({
      id: paymentId,
      businessId: membership.businessId,
      subscriptionId: currentSubscription.id,
      plan: selectedPlan,
      billingCycle,
      outletCount: priceBreakdown.outletCount,
      amount,
      provider: "midtrans",
    }));
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      return NextResponse.json(
        { message: "Permintaan pembayaran lain sedang diproses. Silakan coba sesaat lagi." },
        { status: 409 },
      );
    }
    console.error(
      "[MIDTRANS_PAYMENT_INSERT_ERROR]",
      error instanceof Error ? error.message : "Unknown error",
    );
    return NextResponse.json(
      { message: "Checkout Midtrans belum dapat disiapkan. Silakan coba kembali." },
      { status: 500 },
    );
  }

  try {
    const snap = await createMidtransSnapTransaction(
      {
        orderId,
        plan: selectedPlan,
        billingCycle,
        outletCount: priceBreakdown.outletCount,
        amount,
        customerName: session.user.name || membership.businessName,
        customerEmail: session.user.email,
        siteUrl: resolveSiteUrl(request),
      },
      { config: midtransConfig },
    );

    return NextResponse.json(
      {
        paymentId,
        orderId,
        billingCycle,
        outletCount: priceBreakdown.outletCount,
        amount,
        token: snap.token,
        redirectUrl: snap.redirectUrl,
        environment: midtransConfig.isProduction ? "production" : "sandbox",
      },
      { status: 201 },
    );
  } catch (error) {
    await db
      .delete(subscriptionPayment)
      .where(
        and(
          eq(subscriptionPayment.id, paymentId),
          eq(subscriptionPayment.status, "pending"),
        ),
      );
    console.error(
      "[MIDTRANS_SNAP_CREATE_ERROR]",
      error instanceof Error ? error.message : "Unknown error",
    );
    return NextResponse.json(
      {
        message:
          "Gagal terhubung ke Midtrans. Pastikan konfigurasi Midtrans aktif lalu coba lagi.",
      },
      { status: 502 },
    );
  }
}
