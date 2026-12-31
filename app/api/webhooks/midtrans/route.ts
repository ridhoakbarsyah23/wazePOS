import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getMidtransConfig,
  mapMidtransStatus,
  verifyMidtransSignature,
} from "@/server/billing/midtrans";
import { applyMidtransSettlement } from "@/server/billing/midtrans-settlement";

const midtransWebhookSchema = z.object({
  order_id: z.string().trim().min(1).max(120),
  status_code: z.union([z.string(), z.number()]).transform((v) => String(v)),
  gross_amount: z.union([z.string(), z.number()]).transform((v) => String(v)),
  signature_key: z.string().trim().min(1).max(256),
  transaction_status: z.string().trim().min(1).max(60),
  fraud_status: z.string().trim().max(60).optional().nullable(),
  payment_type: z.string().trim().max(60).optional().nullable(),
  settlement_time: z.string().trim().max(60).optional().nullable(),
});

/**
 * Webhook notifikasi pembayaran Midtrans (`POST /api/webhooks/midtrans`).
 * Memverifikasi signature SHA-512 memakai `MIDTRANS_SERVER_KEY` lalu
 * memperbarui status pembayaran & subscription secara idempotent.
 */
export async function POST(request: Request) {
  const config = getMidtransConfig();
  if (!config) {
    return NextResponse.json(
      { message: "Midtrans belum dikonfigurasi." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Payload JSON tidak valid." }, { status: 400 });
  }

  const parsed = midtransWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Struktur notifikasi Midtrans tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const isSignatureValid = verifyMidtransSignature({
    orderId: data.order_id,
    statusCode: data.status_code,
    grossAmount: data.gross_amount,
    signatureKey: data.signature_key,
    serverKey: config.serverKey,
  });

  if (!isSignatureValid) {
    return NextResponse.json({ message: "Signature tidak valid." }, { status: 403 });
  }

  const mappedStatus = mapMidtransStatus(data.transaction_status, data.fraud_status);
  if (!mappedStatus) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const result = await applyMidtransSettlement({
      orderId: data.order_id,
      mappedStatus,
      grossAmount: data.gross_amount,
      paymentType: data.payment_type ?? null,
      settlementTime: data.settlement_time ?? null,
    });

    if (!result.ok) {
      if (result.reason === "not_found") {
        return NextResponse.json({ message: "Order tidak ditemukan." }, { status: 404 });
      }
      return NextResponse.json({ message: "Nominal pembayaran tidak sesuai." }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      status: result.status,
      alreadyProcessed: result.alreadyProcessed,
    });
  } catch (error) {
    console.error(
      "[MIDTRANS_WEBHOOK_ERROR]",
      error instanceof Error ? error.message : "Unknown error",
    );
    return NextResponse.json(
      { message: "Gagal memproses notifikasi pembayaran." },
      { status: 500 },
    );
  }
}
