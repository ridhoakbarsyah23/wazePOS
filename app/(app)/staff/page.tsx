import { desc, eq } from "drizzle-orm";
import { Users } from "lucide-react";
import { db } from "@/db";
import { businessMember, user } from "@/db/schema";
import { AppFooter } from "@/components/shared/app-footer";
import { AppHeader } from "@/components/shared/app-header";
import { StaffManager } from "@/components/staff/staff-manager";
import { PlanFeatureNotice } from "@/components/subscription/plan-feature-notice";
import { PageContainer, PageHeader } from "@/components/ui/page-shell";
import { requireDashboardAccess } from "@/server/access/dashboard-access";
import { getPlanLimits, hasPlanFeature, normalizePlan, plans } from "@/shared/billing/plans";

export default async function StaffPage() {
  const access = await requireDashboardAccess({ rule: "manageStaff" });
  if (!access.ok) return access.lockout;
  const { session, membership, currentSubscription, subDetails, allowDarkMode } = access;
  const selectedPlan = normalizePlan(currentSubscription?.plan);

  if (!hasPlanFeature(selectedPlan, "staffManagement")) {
    return (
      <AppHeader
        businessName={membership.businessName}
        userName={session.user.name}
        role={membership.role}
        trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
        allowDarkMode={allowDarkMode}
        plan={selectedPlan}
      >
        <PlanFeatureNotice
          businessName={membership.businessName}
          role={membership.role}
          featureName="Manajemen karyawan"
          description="Buat akun kerja, atur peran, dan kelola tim kasir sesuai kuota paket Anda."
        />
      </AppHeader>
    );
  }

  const staffRows = await db
    .select({
      id: businessMember.id,
      userId: user.id,
      name: user.name,
      email: user.email,
      role: businessMember.role,
      createdAt: businessMember.createdAt,
    })
    .from(businessMember)
    .innerJoin(user, eq(user.id, businessMember.userId))
    .where(eq(businessMember.businessId, membership.businessId))
    .orderBy(desc(businessMember.createdAt));

  const planLimits = getPlanLimits(selectedPlan);

  const staffFormatted = staffRows.map((s) => ({
    ...s,
    createdAt: s.createdAt.toISOString(),
  }));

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
          kicker="Tim & Hak Akses"
          title="Manajemen Karyawan"
          description="Buat akun kerja terpisah, tentukan peran yang tepat, dan jaga akses operasional tetap aman."
        />

        <StaffManager
          initialStaff={staffFormatted}
          currentUserRole={membership.role}
          currentUserId={session.user.id}
          maxStaff={planLimits.maxStaff}
          planName={plans[selectedPlan].name}
        />
      </PageContainer>
      <AppFooter businessName={membership.businessName} />
    </AppHeader>
  );
}
