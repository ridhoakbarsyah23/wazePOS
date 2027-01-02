import { NextResponse } from "next/server";
import { getPlatformAdminRequestSession } from "@/server/admin/platform-admin-api";
import {
  extendBusinessTrial,
  extendTrialSchema,
} from "@/server/admin/platform-admin-trial-extension";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ businessId: string }> },
) {
  const { session, allowed } = await getPlatformAdminRequestSession();
  if (!session) return NextResponse.json({ message: "Sesi tidak ditemukan." }, { status: 401 });
  if (!allowed) return NextResponse.json({ message: "Akses admin ditolak." }, { status: 403 });

  const { businessId } = await params;
  if (!businessId || businessId.length > 120) {
    return NextResponse.json({ message: "ID usaha tidak valid." }, { status: 400 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Format perpanjangan trial tidak valid." }, { status: 400 });
  }

  const parsed = extendTrialSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data perpanjangan trial tidak valid." },
      { status: 422 },
    );
  }

  try {
    const result = await extendBusinessTrial(
      {
        businessId,
        extendDays: parsed.data.extendDays,
        reason: parsed.data.reason,
      },
      {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
      },
    );

    if (!result.ok) {
      return NextResponse.json({ message: result.message }, { status: result.status });
    }

    return NextResponse.json({
      message: `Masa uji coba berhasil diperpanjang hingga ${result.trialEndsAt.toLocaleDateString("id-ID", { dateStyle: "medium" })} (total ${result.totalTrialDays} hari).`,
      trialStartedAt: result.trialStartedAt.toISOString(),
      trialEndsAt: result.trialEndsAt.toISOString(),
      totalTrialDays: result.totalTrialDays,
      remainingExtendableDays: result.remainingExtendableDays,
    });
  } catch (error) {
    console.error("Failed to extend business trial", error);
    return NextResponse.json(
      { message: "Perpanjangan masa uji coba gagal diproses." },
      { status: 500 },
    );
  }
}
