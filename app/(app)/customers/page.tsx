import { and, eq, sql } from "drizzle-orm";
import { Users } from "lucide-react";
import { AppFooter } from "@/components/shared/app-footer";
import { AppHeader } from "@/components/shared/app-header";
import { CustomerManager, type CustomerListItem } from "@/components/customers/customer-manager";
import { PageContainer, PageHeader } from "@/components/ui/page-shell";
import { db } from "@/db";
import { customer, sale } from "@/db/schema";
import { requireDashboardAccess } from "@/server/access/dashboard-access";
import { getPlanLimits, normalizePlan } from "@/shared/billing/plans";

export default async function CustomersPage() {
  const access = await requireDashboardAccess({ rule: "manageBusiness" });
  if (!access.ok) return access.lockout;
  const { session, membership, currentSubscription, subDetails, allowDarkMode } = access;

  const rows = await db
    .select({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      note: customer.note,
      createdAt: customer.createdAt,
      transactionCount: sql<number>`count(${sale.id})::int`,
      totalSpent: sql<number>`coalesce(sum(case when ${sale.status} = 'completed' then ${sale.total} else 0 end), 0)::int`,
      visitCount: sql<number>`count(distinct date(${sale.createdAt}))::int`,
      lastVisitAt: sql<Date | null>`max(${sale.createdAt})`,
    })
    .from(customer)
    .leftJoin(sale, and(eq(sale.customerId, customer.id), eq(sale.businessId, membership.businessId)))
    .where(eq(customer.businessId, membership.businessId))
    .groupBy(customer.id)
    .orderBy(customer.name);

  const customers: CustomerListItem[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    note: row.note,
    createdAt: new Date(row.createdAt).toISOString(),
    transactionCount: Number(row.transactionCount),
    totalSpent: Number(row.totalSpent),
    visitCount: Number(row.visitCount),
    lastVisitAt: row.lastVisitAt ? new Date(row.lastVisitAt).toISOString() : null,
  }));

  const planLimits = getPlanLimits(currentSubscription?.plan);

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
          icon={<Users className="size-5" />}
          kicker="Pelanggan & Member"
          title="Daftar Pelanggan"
          description="Kelola kontak pelanggan, pantau riwayat kunjungan, dan hubungi kembali pelanggan setia Anda."
        />

        <CustomerManager initialCustomers={customers} maxCustomers={planLimits.maxCustomers} />
      </PageContainer>
      <AppFooter businessName={membership.businessName} />
    </AppHeader>
  );
}

export const revalidate = 0;
