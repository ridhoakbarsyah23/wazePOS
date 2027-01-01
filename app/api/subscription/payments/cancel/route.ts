import { and, eq, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptionPayment } from "@/db/schema";
import { auth } from "@/server/auth/auth";
import { getMembership } from "@/server/auth/auth-session";
import {
  cancelMidtransTransaction,
  getMidtransConfig,
  getMidtransTransactionStatus,
  mapMidtransStatus,
} from "@/server/billing/midtrans";
import { applyMidtransSettlement } from "@/server/billing/midtrans-settlement";
import { checkRateLimit, rateLimitResponse } from "@/server/rate-limit";
import { cancelSubscriptionPaymentSchema } from "@/shared/validation/subscription";

const CANCELLED_BY_OWNER_NOTE = "Dibatalkan oleh pemilik usaha.";

/**
 * Membatalkan pesanan pembayaran subscription yang masih `pending`.
 * - Transfer bank manual hanya boleh dibatalkan jika bukti transfer belum diunggah.
 * - Midtrans diperiksa dulu status live-nya agar pesanan yang sudah terbayar
 *   tidak pernah dibatalkan secara keliru.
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
      { message: "Hanya pemilik usaha yang dapat membatalkan pesanan pembayaran." },
      { status: 403 },
    );
  }

  const rate = checkRateLimit({
    key: `payment-cancel:${session.user.id}`,
    limit: 15,
    windowSeconds: 600,
  });
  if (!rate.ok) return rateLimitResponse(rate.retryAfterSeconds);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = cancelSubscriptionPaymentSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "ID pembayaran tidak valid." },
      { status: 422 },
    );
  }

  const [payment] = await db
    .select({
      id: subscriptionPayment.id,
      businessId: subscriptionPayment.businessId,
      provider: subscriptionPayment.provider,
      providerOrderId: subscriptionPayment.providerOrderId,
      status: subscriptionPayment.status,
      transferProofData: subscriptionPayment.transferProofData,
    })
    .from(subscriptionPayment)
    .where(
      and(
        eq(subscriptionPayment.id, parsed.data.paymentId),
        eq(subscriptionPayment.businessId, membership.businessId),
      ),
    )
    .limit(1);

  if (!payment) {
    return NextResponse.json(
      { message: "Pesanan pembayaran tidak ditemukan." },
      { status: 404 },
    );
  }

  if (payment.status !== "pending") {
    return NextResponse.json(
      { message: "Hanya pesanan yang masih tertunda yang dapat dibatalkan." },
      { status: 409 },
    );
  }

  if (payment.provider === "bank_transfer") {
    if (payment.transferProofData) {
      return NextResponse.json(
        {
          message:
            "Bukti transfer sudah diunggah dan sedang menunggu verifikasi admin. Hubungi admin bila ingin membatalkan atau mengubah pesanan.",
        },
        { status: 409 },
      );
    }

    const [updated] = await db
      .update(subscriptionPayment)
      .set({
        status: "expired",
        verificationNote: CANCELLED_BY_OWNER_NOTE,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(subscriptionPayment.id, payment.id),
          eq(subscriptionPayment.businessId, membership.businessId),
          eq(subscriptionPayment.provider, "bank_transfer"),
          eq(subscriptionPayment.status, "pending"),
          isNull(subscriptionPayment.transferProofData),
        ),
      )
      .returning({ id: subscriptionPayment.id });

    if (!updated) {
      return NextResponse.json(
        { message: "Status pesanan sudah berubah. Muat ulang halaman lalu periksa kembali." },
        { status: 409 },
      );
    }

    return NextResponse.json({
      cancelled: true,
      paymentId: payment.id,
      orderId: payment.providerOrderId,
      status: "expired",
      message:
        "Pesanan pembayaran berhasil dibatalkan. Anda kini dapat memilih paket atau metode pembayaran lain.",
    });
  }

  if (payment.provider === "midtrans") {
    const midtransConfig = getMidtransConfig();
    if (midtransConfig) {
      try {
        const liveStatus = await getMidtransTransactionStatus(payment.providerOrderId, {
          config: midtransConfig,
        });

        if (liveStatus.found) {
          const mapped = mapMidtransStatus(
            liveStatus.transactionStatus,
            liveStatus.fraudStatus,
          );

          if (mapped === "paid") {
            await applyMidtransSettlement({
              orderId: payment.providerOrderId,
              mappedStatus: "paid",
              grossAmount: liveStatus.grossAmount,
              paymentType: liveStatus.paymentType,
              settlementTime: liveStatus.settlementTime,
            });
            return NextResponse.json(
              {
                cancelled: false,
                alreadyPaid: true,
                paymentId: payment.id,
                orderId: payment.providerOrderId,
                status: "paid",
                message:
                  "Pembayaran ini sudah berhasil di Midtrans dan paket langganan Anda kini aktif.",
              },
              { status: 409 },
            );
          }

          if (mapped === "expired" || mapped === "failed") {
            await applyMidtransSettlement({
              orderId: payment.providerOrderId,
              mappedStatus: mapped,
              grossAmount: liveStatus.grossAmount,
              paymentType: liveStatus.paymentType,
            });
            return NextResponse.json({
              cancelled: true,
              paymentId: payment.id,
              orderId: payment.providerOrderId,
              status: mapped,
              message:
                "Sesi pembayaran Midtrans sudah berakhir. Anda kini dapat memilih paket atau membuat pesanan baru.",
            });
          }

          await cancelMidtransTransaction(payment.providerOrderId, {
            config: midtransConfig,
          });
        }
      } catch (error) {
        console.error(
          "[MIDTRANS_CANCEL_ERROR]",
          error instanceof Error ? error.message : "Unknown error",
        );
        return NextResponse.json(
          { message: "Gagal memeriksa status ke Midtrans. Silakan coba sesaat lagi." },
          { status: 502 },
        );
      }
    }

    const [updated] = await db
      .update(subscriptionPayment)
      .set({
        status: "expired",
        verificationNote: CANCELLED_BY_OWNER_NOTE,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(subscriptionPayment.id, payment.id),
          eq(subscriptionPayment.businessId, membership.businessId),
          eq(subscriptionPayment.provider, "midtrans"),
          eq(subscriptionPayment.status, "pending"),
        ),
      )
      .returning({ id: subscriptionPayment.id });

    if (!updated) {
      return NextResponse.json(
        { message: "Status pesanan sudah berubah. Muat ulang halaman lalu periksa kembali." },
        { status: 409 },
      );
    }

    return NextResponse.json({
      cancelled: true,
      paymentId: payment.id,
      orderId: payment.providerOrderId,
      status: "expired",
      message:
        "Sesi pembayaran Midtrans berhasil dibatalkan. Anda kini dapat memilih paket atau metode pembayaran lain.",
    });
  }

  return NextResponse.json(
    { message: "Jenis pembayaran ini tidak dapat dibatalkan secara otomatis." },
    { status: 409 },
  );
}
