import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { subscriptionPayment } from "@/db/schema";
import { auth } from "@/server/auth/auth";
import { getMembership } from "@/server/auth/auth-session";
import { checkRateLimit, rateLimitResponse } from "@/server/rate-limit";
import {
  parseTransferProofDataUrl,
  uploadTransferProofSchema,
  type TransferProofMime,
} from "@/shared/validation/subscription";

const MAX_PROOF_BYTES = 4_000_000;

function hasValidImageMagicBytes(buffer: Buffer, mime: TransferProofMime): boolean {
  if (mime === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mime === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

/**
 * Upload bukti transfer oleh owner: simpan JPEG/PNG/WebP (base64) beserta
 * bank dan nama pengirim. Pembayaran tetap `pending` sampai diverifikasi admin.
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ message: "Sesi Anda sudah berakhir." }, { status: 401 });

  const membership = await getMembership(session.user.id);
  if (!membership) return NextResponse.json({ message: "Profil usaha belum tersedia." }, { status: 403 });
  if (membership.role !== "owner") {
    return NextResponse.json(
      { message: "Hanya pemilik usaha yang dapat mengunggah bukti transfer." },
      { status: 403 },
    );
  }

  // Batasi upload bukti 4 MB agar database tidak dibanjiri payload berulang.
  const rate = checkRateLimit({
    key: `payment-proof:${session.user.id}`,
    limit: 10,
    windowSeconds: 600,
  });
  if (!rate.ok) return rateLimitResponse(rate.retryAfterSeconds);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Format bukti transfer tidak valid." }, { status: 400 });
  }

  const parsed = uploadTransferProofSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data bukti transfer tidak valid." },
      { status: 422 },
    );
  }

  const proof = parseTransferProofDataUrl(parsed.data.proofDataUrl);
  if (!proof) {
    return NextResponse.json(
      { message: "Bukti transfer harus berupa gambar JPG, PNG, atau WebP." },
      { status: 422 },
    );
  }

  const decodedBytes = Buffer.from(proof.base64, "base64");
  if (decodedBytes.length > MAX_PROOF_BYTES) {
    return NextResponse.json({ message: "Ukuran bukti transfer maksimal 4 MB." }, { status: 413 });
  }
  if (!hasValidImageMagicBytes(decodedBytes, proof.mime)) {
    return NextResponse.json(
      { message: "Isi file tidak sesuai format gambar JPG, PNG, atau WebP yang valid." },
      { status: 422 },
    );
  }

  const [payment] = await db
    .select({
      id: subscriptionPayment.id,
      status: subscriptionPayment.status,
      provider: subscriptionPayment.provider,
    })
    .from(subscriptionPayment)
    .where(
      and(
        eq(subscriptionPayment.id, parsed.data.paymentId),
        eq(subscriptionPayment.businessId, membership.businessId),
      ),
    )
    .limit(1);

  if (!payment) return NextResponse.json({ message: "Pembayaran tidak ditemukan." }, { status: 404 });
  if (payment.provider !== "bank_transfer") {
    return NextResponse.json(
      { message: "Bukti transfer hanya diperlukan untuk pembayaran transfer bank manual." },
      { status: 409 },
    );
  }
  if (payment.status !== "pending") {
    return NextResponse.json(
      { message: "Bukti hanya dapat diunggah untuk pembayaran yang masih menunggu verifikasi." },
      { status: 409 },
    );
  }

  const uploadedAt = new Date();
  await db
    .update(subscriptionPayment)
    .set({
      senderBank: parsed.data.senderBank,
      senderAccountName: parsed.data.senderAccountName,
      transferProofData: proof.base64,
      transferProofMime: proof.mime,
      transferProofUploadedAt: uploadedAt,
      updatedAt: uploadedAt,
    })
    .where(
      and(
        eq(subscriptionPayment.id, payment.id),
        eq(subscriptionPayment.provider, "bank_transfer"),
        eq(subscriptionPayment.status, "pending"),
      ),
    );

  return NextResponse.json({
    paymentId: payment.id,
    proofUploaded: true,
    message: "Bukti transfer diterima dan menunggu verifikasi admin.",
  });
}
