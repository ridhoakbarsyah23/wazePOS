import { randomUUID } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { category, inventoryStock, outlet, product, stockMovement } from "@/db/schema";
import { auth } from "@/server/auth/auth";
import { canManageBusiness, getWorkspaceContext } from "@/server/auth/auth-session";
import { requireActiveSubscriptionResponse } from "@/server/billing/subscription-guard";
import { getEffectivePlanLimits, hasPlanFeature, normalizePlan, plans } from "@/shared/billing/plans";
import { isUniqueConstraintViolation } from "@/shared/product-errors";
import { productSchema } from "@/shared/validation/catalog";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ message: "Sesi Anda sudah berakhir." }, { status: 401 });

  const context = await getWorkspaceContext(session.user.id);
  const membership = context.membership;
  if (!membership) return NextResponse.json({ message: "Profil usaha belum tersedia." }, { status: 403 });
  if (!canManageBusiness(membership.role)) {
    return NextResponse.json({ message: "Anda tidak memiliki akses untuk mengelola produk." }, { status: 403 });
  }
  const expiredResponse = requireActiveSubscriptionResponse(context.currentSubscription);
  if (expiredResponse) return expiredResponse;

  const planLimits = getEffectivePlanLimits(context.currentSubscription);
  if (planLimits.maxProducts < 9999) {
    const [activeProductCount] = await db
      .select({ count: count() })
      .from(product)
      .where(and(eq(product.businessId, membership.businessId), eq(product.isActive, true)));
    if (Number(activeProductCount?.count ?? 0) >= planLimits.maxProducts) {
      const planName = plans[normalizePlan(context.currentSubscription?.plan)].name;
      return NextResponse.json(
        {
          message: `Batas kuota ${planLimits.maxProducts} produk aktif pada ${planName} telah tercapai. Upgrade ke wazePOS Bisnis untuk katalog produk tanpa batas.`,
          code: "PLAN_LIMIT_REACHED",
        },
        { status: 403 },
      );
    }
  }

  const canManageInventory = hasPlanFeature(context.currentSubscription?.plan, "inventoryStock");

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Format produk tidak valid." }, { status: 400 });
  }

  const parsed = productSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Periksa data produk." },
      { status: 422 },
    );
  }

  const [ownedOutlet] = await db
    .select({ id: outlet.id })
    .from(outlet)
    .where(and(eq(outlet.id, parsed.data.outletId), eq(outlet.businessId, membership.businessId)))
    .limit(1);
  if (!ownedOutlet) return NextResponse.json({ message: "Gerai tidak valid." }, { status: 422 });

  if (parsed.data.categoryId) {
    const [ownedCategory] = await db
      .select({ id: category.id })
      .from(category)
      .where(and(eq(category.id, parsed.data.categoryId), eq(category.businessId, membership.businessId)))
      .limit(1);
    if (!ownedCategory) return NextResponse.json({ message: "Kategori tidak valid." }, { status: 422 });
  }

  const productId = randomUUID();
  const trackStock = canManageInventory && parsed.data.trackStock;
  const initialStock = trackStock ? parsed.data.initialStock : 0;

  try {
    await db.transaction(async (tx) => {
      await tx.insert(product).values({
        id: productId,
        businessId: membership.businessId,
        categoryId: parsed.data.categoryId,
        name: parsed.data.name,
        sku: parsed.data.sku || null,
        sellingPrice: parsed.data.sellingPrice,
        costPrice: parsed.data.costPrice,
        trackStock,
        isActive: true,
      });

      if (trackStock) {
        await tx.insert(inventoryStock).values({
          id: randomUUID(),
          businessId: membership.businessId,
          outletId: parsed.data.outletId,
          productId,
          quantity: initialStock,
          lowStockThreshold: parsed.data.lowStockThreshold,
        });

        if (initialStock > 0) {
          await tx.insert(stockMovement).values({
            id: randomUUID(),
            businessId: membership.businessId,
            outletId: parsed.data.outletId,
            productId,
            userId: session.user.id,
            type: "restock",
            quantity: initialStock,
            note: "Stok awal produk",
          });
        }
      }
    });
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      return NextResponse.json({ message: "SKU tersebut sudah digunakan oleh produk lain." }, { status: 409 });
    }
    console.error("Failed to create product", error);
    return NextResponse.json({ message: "Produk gagal disimpan." }, { status: 500 });
  }

  return NextResponse.json({ message: "Produk berhasil ditambahkan.", id: productId }, { status: 201 });
}
