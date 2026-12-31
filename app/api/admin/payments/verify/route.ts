import { NextResponse } from "next/server";
import { getPlatformAdminRequestSession } from "@/server/admin/platform-admin-api";
import { verifyBankTransferPayment } from "@/server/admin/platform-admin-payment-verification";
import { verifyBankTransferSchema } from "@/shared/validation/subscription";

export const runtime = "nodejs";

const responseHeaders = { "Cache-Control": "private, no-store" };

/**
 * Verifikasi transfer bank: `approve` mengaktifkan paket 1 tahun,
 * `reject` menandai pembayaran gagal. Hanya Dashboard Admin.
 */
export async function POST(request: Request) {
  const { session, allowed } = await getPlatformAdminRequestSession();
  if (!session) return NextResponse.json({ message: "Sesi tidak ditemukan." }, { status: 401, headers: responseHeaders });
  if (!allowed) return NextResponse.json({ message: "Akses admin ditolak." }, { status: 403, headers: responseHeaders });

  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ message: "Asal permintaan tidak diizinkan." }, { status: 403, headers: responseHeaders });
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ message: "Gunakan data JSON." }, { status: 415, headers: responseHeaders });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Format verifikasi tidak valid." }, { status: 400, headers: responseHeaders });
  }

  const parsed = verifyBankTransferSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data verifikasi tidak valid." },
      { status: 422, headers: responseHeaders },
    );
  }

  const result = await verifyBankTransferPayment(parsed.data, {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  });

  if (!result.ok) return NextResponse.json({ message: result.message }, { status: result.status, headers: responseHeaders });

  const emailSuffix =
    result.emailSent === true
      ? " Email pemberitahuan telah dikirim ke owner."
      : result.emailSkipped === "no-owner"
        ? " Email pemberitahuan tidak terkirim karena email owner belum tersedia."
        : result.emailSkipped === "no-config"
          ? " Email pemberitahuan tidak terkirim karena konfigurasi Resend belum tersedia."
          : " Email pemberitahuan gagal dikirim, tetapi status verifikasi tetap tersimpan.";
  return NextResponse.json(
    {
      ok: true,
      status: result.status,
      emailSent: result.emailSent,
      message: `${result.status === "paid" ? "Pembayaran disetujui dan paket diaktifkan." : "Pembayaran ditolak."}${emailSuffix}`,
    },
    { headers: responseHeaders },
  );
}
