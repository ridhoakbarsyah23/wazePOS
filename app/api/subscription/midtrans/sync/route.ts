import { and, desc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { subscriptionPayment } from "@/db/schema";
import { auth } from "@/server/auth/auth";
import { getMembership } from "@/server/auth/auth-session";
import {
  getMidtransConfig,
  getMidtransTransactionStatus,
  mapMidtransStatus,
} from "@/server/billing/midtrans";
import { applyMidtransSettlement } from "@/server/billing/midtrans-settlement";

const syncRequestSchema = z
  .object({
    orderId: z.string().trim().min(1).max(120).optional(),
  })
  .optional();

/**
 * Sinkronisasi status pembayaran Midtrans langsung dari server saat owner
 * kembali dari halaman Snap atau menekan tombol "Cek status pembayaran".
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ message: "Sesi Anda sudah berakhir." }, { status: 401 });
  }

  const membership = await getMembership(session.user.id);
  if (!membership || membership.role !== "owner") {
    return NextResponse.json(
      { message: "Hanya pemilik usaha yang dapat memeriksa status pembayaran." },
      { status: 403 },
    );
  }

  const config = getMidtransConfig();
  if (!config) {
    return NextResponse.json(
      { message: "Payment gateway Midtrans belum dikonfigurasi." },
      { status: 503 },
    );
  }

  let body: unknown = undefined;
  try {
    const text = await request.text();
    if (text.trim()) body = JSON.parse(text);
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = syncRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Order ID tidak valid." }, { status: 422 });
  }

  const requestedOrderId = parsed.data?.orderId;
  const [payment] = await db
    .select()
    .from(subscriptionPayment)
    .where(
      requestedOrderId
        ? and(
            eq(subscriptionPayment.businessId, membership.businessId),
            eq(subscriptionPayment.provider, "midtrans"),
            eq(subscriptionPayment.providerOrderId, requestedOrderId),
          )
        : and(
            eq(subscriptionPayment.businessId, membership.businessId),
            eq(subscriptionPayment.provider, "midtrans"),
          ),
    )
    .orderBy(desc(subscriptionPayment.createdAt))
    .limit(1);

  if (!payment) {
    return NextResponse.json(
      { message: "Pesanan Midtrans tidak ditemukan." },
      { status: 404 },
    );
  }

  if (payment.status === "paid") {
    return NextResponse.json({
      status: "paid",
      orderId: payment.providerOrderId,
      synced: false,
      message: "Pembayaran sudah berhasil dan paket Anda aktif.",
    });
  }

  try {
    const liveStatus = await getMidtransTransactionStatus(payment.providerOrderId, {
      config,
    });
    if (!liveStatus.found) {
      return NextResponse.json({
        status: payment.status,
        orderId: payment.providerOrderId,
        synced: false,
        message:
          "Pembayaran belum dimulai atau belum diselesaikan di Midtrans. Klik bayar lagi bila ingin membuka sesi baru.",
      });
    }

    const mapped = mapMidtransStatus(
      liveStatus.transactionStatus,
      liveStatus.fraudStatus,
    );
    if (!mapped) {
      return NextResponse.json({
        status: payment.status,
        orderId: payment.providerOrderId,
        synced: false,
        message: "Status transaksi Midtrans masih dalam proses.",
      });
    }

    const settled = await applyMidtransSettlement({
      orderId: payment.providerOrderId,
      mappedStatus: mapped,
      grossAmount: liveStatus.grossAmount,
      paymentType: liveStatus.paymentType,
      settlementTime: liveStatus.settlementTime,
    });

    if (!settled.ok) {
      return NextResponse.json(
        { message: "Status pembayaran tidak dapat disinkronkan." },
        { status: 400 },
      );
    }

    const statusMessages: Record<string, string> = {
      paid: "Pembayaran berhasil diverifikasi! Paket langganan Anda kini aktif.",
      pending: "Pembayaran masih menunggu penyelesaian di Midtrans.",
      expired: "Sesi pembayaran Midtrans telah kedaluwarsa. Anda dapat membuat transaksi baru.",
      failed: "Pembayaran dibatalkan atau gagal. Silakan coba bayar kembali.",
      refunded: "Pembayaran telah dikembalikan (refund).",
    };

    return NextResponse.json({
      status: settled.status,
      orderId: payment.providerOrderId,
      synced: true,
      message: statusMessages[settled.status] ?? "Status pembayaran diperbarui.",
    });
  } catch (error) {
    console.error(
      "[MIDTRANS_SYNC_ERROR]",
      error instanceof Error ? error.message : "Unknown error",
    );
    return NextResponse.json(
      { message: "Gagal memeriksa status ke Midtrans. Silakan coba sesaat lagi." },
      { status: 502 },
    );
  }
}
