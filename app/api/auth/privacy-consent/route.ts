import { and, eq, gte, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/schema";
import { auth } from "@/server/auth/auth";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/server/rate-limit";

export const runtime = "nodejs";

/** Jendela maksimal (10 menit sejak akun dibuat) untuk fallback tanpa sesi. */
const UNAUTHENTICATED_CONSENT_WINDOW_MS = 10 * 60 * 1000;

const privacyConsentSchema = z.object({
  email: z.email("Masukkan alamat email yang valid.").trim().toLowerCase(),
});

/**
 * Mencatat waktu persetujuan Kebijakan Privasi milik pendaftar manual tepat
 * setelah sign-up (sebelum sesi stabil). Timestamp bersifat append-only
 * (`privacyAcceptedAt IS NULL`) agar jejak audit tidak dapat ditimpa ulang.
 */
export async function POST(request: Request) {
  const rate = checkRateLimit({
    key: `privacy-consent:${getClientIp(request)}`,
    limit: 10,
    windowSeconds: 600,
  });
  if (!rate.ok) return rateLimitResponse(rate.retryAfterSeconds);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = privacyConsentSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data persetujuan tidak valid." },
      { status: 422 },
    );
  }

  const session = await auth.api.getSession({ headers: await headers() }).catch(() => null);
  const now = new Date();

  try {
    if (session?.user.email?.toLowerCase() === parsed.data.email) {
      await db
        .update(user)
        .set({ privacyAcceptedAt: now, updatedAt: now })
        .where(and(eq(user.id, session.user.id), isNull(user.privacyAcceptedAt)));
    } else {
      // Fallback publik hanya boleh mengisi akun baru (< 10 menit) yang belum
      // terverifikasi dan belum pernah memiliki timestamp persetujuan.
      const recentCutoff = new Date(now.getTime() - UNAUTHENTICATED_CONSENT_WINDOW_MS);
      await db
        .update(user)
        .set({ privacyAcceptedAt: now, updatedAt: now })
        .where(
          and(
            eq(user.email, parsed.data.email),
            isNull(user.privacyAcceptedAt),
            eq(user.emailVerified, false),
            gte(user.createdAt, recentCutoff),
          ),
        );
    }
  } catch {
    return NextResponse.json(
      { message: "Persetujuan belum berhasil disimpan. Coba lagi dari halaman verifikasi." },
      { status: 500 },
    );
  }

  // Respons selalu seragam agar endpoint tidak bisa dipakai untuk enumerasi email.
  return NextResponse.json({ message: "Persetujuan privasi tercatat." }, { status: 200 });
}
