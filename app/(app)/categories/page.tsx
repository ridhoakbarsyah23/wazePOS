import { and, eq, sql } from "drizzle-orm";
import { Tag } from "lucide-react";
import { AppFooter } from "@/components/shared/app-footer";
import { AppHeader } from "@/components/shared/app-header";
import { CategoryManager } from "@/components/catalog/category-manager";
import { PageContainer, PageHeader } from "@/components/ui/page-shell";
import { db } from "@/db";
import { category, outlet, product } from "@/db/schema";
import { requireDashboardAccess } from "@/server/access/dashboard-access";
import { normalizePlan } from "@/shared/billing/plans";

export default async function CategoriesPage() {
  const access = await requireDashboardAccess({ rule: "manageBusiness" });
  if (!access.ok) return access.lockout;
  const { session, membership, currentSubscription, subDetails, allowDarkMode } = access;

  const [categories, outlets] = await Promise.all([
    db
      .select({
        id: category.id,
        name: category.name,
        productCount: sql<number>`COUNT(${product.id})::int`,
      })
      .from(category)
      .leftJoin(
        product,
        and(eq(product.categoryId, category.id), eq(product.businessId, membership.businessId)),
      )
      .where(eq(category.businessId, membership.businessId))
      .groupBy(category.id, category.name)
      .orderBy(category.name),
    db
      .select({ id: outlet.id, name: outlet.name, slug: outlet.slug })
      .from(outlet)
      .where(eq(outlet.businessId, membership.businessId))
      .orderBy(outlet.name),
  ]);

  return (
    <AppHeader
      businessName={membership.businessName}
      userName={session.user.name}
      outletName={outlets[0]?.name}
      outlets={outlets}
      role={membership.role}
      trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
      subscriptionExpiredMessage={subDetails.isExpired ? subDetails.message : null}
      allowDarkMode={allowDarkMode}
      plan={normalizePlan(currentSubscription?.plan)}
    >
      <PageContainer className="space-y-6">
        <PageHeader
          icon={<Tag className="size-5" />}
          kicker="Master Data Produk"
          title="Kelola Kategori"
          description="Buat kategori yang membantu produk lebih mudah dicari, dipilih di kasir, dan dipahami saat membuat laporan."
        />

        <CategoryManager
          initialCategories={categories.map((item) => ({
            id: item.id,
            name: item.name,
            productCount: Number(item.productCount),
          }))}
        />
      </PageContainer>
      <AppFooter businessName={membership.businessName} />
    </AppHeader>
  );
}
