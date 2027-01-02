import { eq } from "drizzle-orm";
import { Package } from "lucide-react";
import { db } from "@/db";
import { category, outlet, product } from "@/db/schema";
import { AppFooter } from "@/components/shared/app-footer";
import { AppHeader } from "@/components/shared/app-header";
import { ProductManager } from "@/components/catalog/product-manager";
import { PageContainer, PageHeader } from "@/components/ui/page-shell";
import { requireDashboardAccess } from "@/server/access/dashboard-access";
import { hasPlanFeature, normalizePlan } from "@/shared/billing/plans";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string; import?: string }>;
}) {
  const access = await requireDashboardAccess({ rule: "manageBusiness" });
  if (!access.ok) return access.lockout;
  const { session, membership, currentSubscription, subDetails, allowDarkMode } = access;
  const resolvedSearchParams = await searchParams;
  const shouldOpenCreateForm = resolvedSearchParams.add === "1";
  const shouldOpenImportPanel = resolvedSearchParams.import === "1";

  const [products, categories, outlets] = await Promise.all([
    db
      .select({
        id: product.id,
        name: product.name,
        sku: product.sku,
        categoryId: product.categoryId,
        sellingPrice: product.sellingPrice,
        costPrice: product.costPrice,
        trackStock: product.trackStock,
        isActive: product.isActive,
      })
      .from(product)
      .where(eq(product.businessId, membership.businessId))
      .orderBy(product.name),
    db
      .select({ id: category.id, name: category.name })
      .from(category)
      .where(eq(category.businessId, membership.businessId))
      .orderBy(category.name),
    db
      .select({ id: outlet.id, name: outlet.name })
      .from(outlet)
      .where(eq(outlet.businessId, membership.businessId))
      .orderBy(outlet.name),
  ]);
  const allowInventory = hasPlanFeature(currentSubscription?.plan, "inventoryStock");

  return (
    <AppHeader
      businessName={membership.businessName}
      userName={session.user.name}
      role={membership.role}
      trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
      subscriptionExpiredMessage={subDetails.isExpired ? subDetails.message : null}
      allowDarkMode={allowDarkMode}
      plan={normalizePlan(currentSubscription?.plan)}
    >
      <PageContainer className="space-y-6">
        <PageHeader
          icon={<Package className="size-5" />}
          kicker="Katalog & Menu"
          title="Kelola Produk"
          description="Perbarui nama, SKU, kategori, harga jual, dan status aktif produk tanpa menghapus riwayat transaksi lama."
        />

        <ProductManager
          products={products}
          categories={categories}
          outlets={outlets}
          allowInventory={allowInventory}
          initialCreateOpen={shouldOpenCreateForm}
          initialImportOpen={shouldOpenImportPanel}
        />
      </PageContainer>
      <AppFooter businessName={membership.businessName} />
    </AppHeader>
  );
}
