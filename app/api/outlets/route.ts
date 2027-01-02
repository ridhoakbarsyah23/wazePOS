import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { outlet } from "@/db/schema";
import { auth } from "@/server/auth/auth";
import {
  canManageBusiness,
  getMembership,
  getWorkspaceContext,
} from "@/server/auth/auth-session";
import { requireActiveSubscriptionResponse } from "@/server/billing/subscription-guard";
import { getEffectivePlanLimits, getPlanConfig, hasPlanFeature } from "@/shared/billing/plans";
import { createUniqueOutletSlug } from "@/shared/outlet-slug";
import { outletSchema } from "@/shared/validation/catalog";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ message: "Sesi berakhir." }, { status: 401 });

  const membership = await getMembership(session.user.id);
  if (!membership) return NextResponse.json({ message: "Profil tidak ditemukan." }, { status: 403 });

  const outlets = await db
    .select({
      id: outlet.id,
      name: outlet.name,
      slug: outlet.slug,
      address: outlet.address,
    })
    .from(outlet)
    .where(eq(outlet.businessId, membership.businessId))
    .orderBy(outlet.name);

  return NextResponse.json({ outlets });
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ message: "Sesi berakhir." }, { status: 401 });

  const context = await getWorkspaceContext(session.user.id);
  const membership = context.membership;
  if (!membership) return NextResponse.json({ message: "Profil tidak ditemukan." }, { status: 403 });
  if (!canManageBusiness(membership.role)) {
    return NextResponse.json({ message: "Anda tidak memiliki izin mengelola gerai." }, { status: 403 });
  }
  const expiredResponse = requireActiveSubscriptionResponse(context.currentSubscription);
  if (expiredResponse) return expiredResponse;
  if (!hasPlanFeature(context.currentSubscription?.plan, "multiOutlet")) {
    return NextResponse.json(
      { message: "Menambah gerai hanya tersedia pada wazePOS Bisnis. Upgrade paket untuk mengelola multi-gerai.", code: "PLAN_FEATURE_REQUIRED" },
      { status: 403 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Format tidak valid." }, { status: 400 });
  }

  const parsed = outletSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Data gerai tidak valid." }, { status: 422 });
  }

  try {
    const id = randomUUID();
    const existingOutlets = await db
      .select({ slug: outlet.slug })
      .from(outlet)
      .where(eq(outlet.businessId, membership.businessId));
    const plan = getPlanConfig(context.currentSubscription?.plan);
    const effectiveLimits = getEffectivePlanLimits(context.currentSubscription);
    if (existingOutlets.length >= effectiveLimits.maxOutlets) {
      const upgradeHint =
        effectiveLimits.maxOutlets < plan.limits.maxOutlets
          ? " Tambah kuota gerai pada menu Langganan untuk membuka gerai baru."
          : "";
      return NextResponse.json(
        {
          message: `Batas ${effectiveLimits.maxOutlets} gerai pada ${plan.name} telah tercapai.${upgradeHint}`,
          code: "PLAN_LIMIT_REACHED",
        },
        { status: 409 },
      );
    }
    const slug = createUniqueOutletSlug(
      parsed.data.name,
      existingOutlets.map((item) => item.slug),
    );
    await db.insert(outlet).values({
      id,
      businessId: membership.businessId,
      name: parsed.data.name,
      slug,
      address: parsed.data.address || null,
    });

    return NextResponse.json({
      message: `Gerai "${parsed.data.name}" berhasil ditambahkan.`,
      outlet: { id, name: parsed.data.name, slug, address: parsed.data.address || null },
    }, { status: 201 });
  } catch (error) {
    console.error("Failed to create outlet", error);
    return NextResponse.json({ message: "Gagal menyimpan data gerai." }, { status: 500 });
  }
}
