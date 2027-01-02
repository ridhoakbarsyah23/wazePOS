import { randomUUID } from "node:crypto";
import { and, count, eq, isNotNull } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { category, inventoryStock, outlet, product, stockMovement } from "@/db/schema";
import { auth } from "@/server/auth/auth";
import { canManageBusiness, getWorkspaceContext } from "@/server/auth/auth-session";
import { requireActiveSubscriptionResponse } from "@/server/billing/subscription-guard";
import { parseProductImportFile } from "@/server/catalog/product-import-file";
import { getEffectivePlanLimits, hasPlanFeature, normalizePlan, plans } from "@/shared/billing/plans";
import {
  MAX_PRODUCT_IMPORT_FILE_BYTES,
  validateProductImportRows,
} from "@/shared/catalog/product-import";
import { isUniqueConstraintViolation } from "@/shared/product-errors";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ message: "Sesi Anda sudah berakhir." }, { status: 401 });
  }

  const context = await getWorkspaceContext(session.user.id);
  const membership = context.membership;
  if (!membership) {
    return NextResponse.json({ message: "Profil usaha belum tersedia." }, { status: 403 });
  }
  if (!canManageBusiness(membership.role)) {
    return NextResponse.json(
      { message: "Anda tidak memiliki akses untuk mengimpor produk." },
      { status: 403 },
    );
  }

  const expiredResponse = requireActiveSubscriptionResponse(context.currentSubscription);
  if (expiredResponse) return expiredResponse;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ message: "Format unggahan file tidak valid." }, { status: 400 });
  }

  const modeRaw = formData.get("mode");
  const mode = modeRaw === "commit" ? "commit" : "preview";
  const outletIdRaw = formData.get("outletId");
  const outletId = typeof outletIdRaw === "string" ? outletIdRaw.trim() : "";
  const fileEntry = formData.get("file");

  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { message: "Pilih file Excel (.xlsx) atau CSV terlebih dahulu." },
      { status: 422 },
    );
  }
  if (fileEntry.size > MAX_PRODUCT_IMPORT_FILE_BYTES) {
    return NextResponse.json({ message: "Ukuran file maksimal 2 MB." }, { status: 422 });
  }

  const allowInventory = hasPlanFeature(context.currentSubscription?.plan, "inventoryStock");
  const planLimits = getEffectivePlanLimits(context.currentSubscription);

  let targetOutletId: string | null = null;
  if (outletId) {
    const [ownedOutlet] = await db
      .select({ id: outlet.id })
      .from(outlet)
      .where(and(eq(outlet.id, outletId), eq(outlet.businessId, membership.businessId)))
      .limit(1);
    if (!ownedOutlet) {
      return NextResponse.json({ message: "Gerai tujuan tidak valid." }, { status: 422 });
    }
    targetOutletId = ownedOutlet.id;
  } else {
    const [firstOutlet] = await db
      .select({ id: outlet.id })
      .from(outlet)
      .where(eq(outlet.businessId, membership.businessId))
      .orderBy(outlet.name)
      .limit(1);
    targetOutletId = firstOutlet?.id ?? null;
  }

  if (allowInventory && !targetOutletId) {
    return NextResponse.json(
      { message: "Tambahkan gerai terlebih dahulu sebelum mengimpor produk." },
      { status: 422 },
    );
  }

  let rawRows;
  try {
    const arrayBuffer = await fileEntry.arrayBuffer();
    rawRows = parseProductImportFile({
      fileName: fileEntry.name || "produk.csv",
      buffer: Buffer.from(arrayBuffer),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "File tidak dapat dibaca. Pastikan format .xlsx atau .csv valid.";
    return NextResponse.json({ message }, { status: 422 });
  }

  const [existingCategories, existingSkuRows, activeProductCountRows] = await Promise.all([
    db
      .select({ id: category.id, name: category.name })
      .from(category)
      .where(eq(category.businessId, membership.businessId)),
    db
      .select({ sku: product.sku })
      .from(product)
      .where(and(eq(product.businessId, membership.businessId), isNotNull(product.sku))),
    db
      .select({ count: count() })
      .from(product)
      .where(and(eq(product.businessId, membership.businessId), eq(product.isActive, true))),
  ]);

  const activeProductCount = Number(activeProductCountRows[0]?.count ?? 0);
  const preview = validateProductImportRows({
    rawRows,
    existingCategories,
    existingSkus: existingSkuRows
      .map((item) => item.sku)
      .filter((sku): sku is string => typeof sku === "string" && sku.length > 0),
    allowInventory,
    activeProductCount,
    maxProducts: planLimits.maxProducts,
  });

  if (preview.missingRequiredHeaders.length > 0) {
    return NextResponse.json(
      {
        message: `Kolom wajib belum ditemukan: ${preview.missingRequiredHeaders.join(", ")}. Gunakan template wazePOS agar format sesuai.`,
        ...preview,
      },
      { status: 422 },
    );
  }

  if (mode === "preview") {
    return NextResponse.json(preview, { status: 200 });
  }

  const validRows = preview.rows.filter((row) => row.errors.length === 0);
  if (validRows.length === 0) {
    return NextResponse.json(
      {
        message: "Tidak ada baris produk valid yang dapat diimpor. Perbaiki kolom yang bermasalah terlebih dahulu.",
        ...preview,
      },
      { status: 422 },
    );
  }

  if (preview.summary.exceedsQuota && preview.summary.quotaLimit !== null) {
    const planName = plans[normalizePlan(context.currentSubscription?.plan)].name;
    return NextResponse.json(
      {
        message: `Import ${validRows.length} produk melebihi sisa kuota (${preview.summary.quotaRemaining ?? 0} dari batas ${preview.summary.quotaLimit} produk aktif pada ${planName}). Kurangi jumlah baris atau upgrade ke wazePOS Bisnis.`,
        code: "PLAN_LIMIT_REACHED",
        ...preview,
      },
      { status: 403 },
    );
  }

  const createdCategories: Array<{ id: string; name: string }> = [];
  const createdProducts: Array<{
    id: string;
    name: string;
    sku: string | null;
    categoryId: string | null;
    sellingPrice: number;
    costPrice: number;
    trackStock: boolean;
    isActive: boolean;
  }> = [];

  try {
    await db.transaction(async (tx) => {
      // Re-check kuota di dalam transaksi agar aman dari race condition.
      if (planLimits.maxProducts < 9999) {
        const [freshCount] = await tx
          .select({ count: count() })
          .from(product)
          .where(and(eq(product.businessId, membership.businessId), eq(product.isActive, true)));
        if (Number(freshCount?.count ?? 0) + validRows.length > planLimits.maxProducts) {
          throw new Error("PLAN_LIMIT_REACHED");
        }
      }

      const categoryMap = new Map<string, string>();
      for (const existing of existingCategories) {
        categoryMap.set(existing.name.trim().toLowerCase(), existing.id);
      }

      for (const newCategoryName of preview.summary.newCategories) {
        const normalizedKey = newCategoryName.trim().toLowerCase();
        if (categoryMap.has(normalizedKey)) continue;
        const newCatId = randomUUID();
        await tx.insert(category).values({
          id: newCatId,
          businessId: membership.businessId,
          name: newCategoryName.trim(),
        });
        categoryMap.set(normalizedKey, newCatId);
        createdCategories.push({ id: newCatId, name: newCategoryName.trim() });
      }

      for (const row of validRows) {
        const resolvedCategoryId =
          row.categoryId ?? categoryMap.get(row.categoryName.trim().toLowerCase()) ?? null;
        const productId = randomUUID();
        const sellingPrice = row.sellingPrice ?? 0;
        const trackStock = allowInventory && row.trackStock;

        await tx.insert(product).values({
          id: productId,
          businessId: membership.businessId,
          categoryId: resolvedCategoryId,
          name: row.name,
          sku: row.sku,
          sellingPrice,
          costPrice: row.costPrice,
          trackStock,
          isActive: true,
        });

        if (trackStock && targetOutletId) {
          await tx.insert(inventoryStock).values({
            id: randomUUID(),
            businessId: membership.businessId,
            outletId: targetOutletId,
            productId,
            quantity: row.initialStock,
            lowStockThreshold: row.lowStockThreshold,
          });

          if (row.initialStock > 0) {
            await tx.insert(stockMovement).values({
              id: randomUUID(),
              businessId: membership.businessId,
              outletId: targetOutletId,
              productId,
              userId: session.user.id,
              type: "restock",
              quantity: row.initialStock,
              note: "Stok awal import massal",
            });
          }
        }

        createdProducts.push({
          id: productId,
          name: row.name,
          sku: row.sku,
          categoryId: resolvedCategoryId,
          sellingPrice,
          costPrice: row.costPrice,
          trackStock,
          isActive: true,
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PLAN_LIMIT_REACHED") {
      const planName = plans[normalizePlan(context.currentSubscription?.plan)].name;
      return NextResponse.json(
        {
          message: `Batas kuota ${planLimits.maxProducts} produk aktif pada ${planName} telah tercapai.`,
          code: "PLAN_LIMIT_REACHED",
        },
        { status: 403 },
      );
    }
    if (isUniqueConstraintViolation(error)) {
      return NextResponse.json(
        { message: "Terdapat SKU atau kategori duplikat yang bentrok dengan data terbaru. Muat ulang pratinjau lalu coba lagi." },
        { status: 409 },
      );
    }
    console.error("Failed to import products", error);
    return NextResponse.json({ message: "Import produk gagal diproses." }, { status: 500 });
  }

  const skippedCount = preview.summary.invalidRows;
  const newCatSuffix =
    createdCategories.length > 0 ? ` dan ${createdCategories.length} kategori baru` : "";
  const skippedSuffix =
    skippedCount > 0 ? ` (${skippedCount} baris bermasalah dilewati)` : "";

  return NextResponse.json(
    {
      message: `${createdProducts.length} produk${newCatSuffix} berhasil diimpor${skippedSuffix}.`,
      importedCount: createdProducts.length,
      skippedCount,
      createdCategories,
      createdProducts,
    },
    { status: 201 },
  );
}
