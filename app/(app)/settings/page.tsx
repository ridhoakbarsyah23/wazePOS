import { eq } from "drizzle-orm";
import Link from "next/link";
import { ArrowRight, Crown, Settings } from "lucide-react";
import { redirect } from "next/navigation";
import { AppFooter } from "@/components/shared/app-footer";
import { AppHeader } from "@/components/shared/app-header";
import { DashboardSetupManager } from "@/components/dashboard/dashboard-setup-manager";
import { SettingsManager } from "@/components/settings/settings-manager";
import { PageContainer, PageHeader } from "@/components/ui/page-shell";
import { db } from "@/db";
import { business, outlet } from "@/db/schema";
import { requireDashboardAccess } from "@/server/access/dashboard-access";
import { hasPlanFeature, normalizePlan } from "@/shared/billing/plans";
import { normalizeReceiptSettings } from "@/shared/validation/receipt-settings";

export default async function SettingsPage() {
  const access = await requireDashboardAccess({ rule: "manageBusiness" });
  if (!access.ok) return access.lockout;
  const { session, membership, currentSubscription, subDetails, allowDarkMode } = access;
  const selectedPlan = normalizePlan(currentSubscription?.plan);
  const canManageOutlets = hasPlanFeature(selectedPlan, "multiOutlet");
  const canManageReceiptSettings = hasPlanFeature(selectedPlan, "receiptSettings");

  const [businessRows, outlets] = await Promise.all([
    db
      .select({
        name: business.name,
        type: business.type,
        timezone: business.timezone,
        currency: business.currency,
        receiptSettings: business.receiptSettings,
      })
      .from(business)
      .where(eq(business.id, membership.businessId))
      .limit(1),
    db
      .select({ id: outlet.id, name: outlet.name, address: outlet.address })
      .from(outlet)
      .where(eq(outlet.businessId, membership.businessId))
      .orderBy(outlet.name),
  ]);

  const businessData = businessRows[0];
  if (!businessData) redirect("/onboarding");

  return (
    <AppHeader
      businessName={businessData.name}
      userName={session.user.name}
      outletName={outlets[0]?.name}
      outlets={outlets.map(({ id, name }) => ({ id, name }))}
      role={membership.role}
      trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
      subscriptionExpiredMessage={subDetails.isExpired ? subDetails.message : null}
      allowDarkMode={allowDarkMode}
      plan={selectedPlan}
    >
      <PageContainer className="space-y-6">
        <PageHeader
          icon={<Settings className="size-5" />}
          kicker="Konfigurasi Bisnis"
          title="Pengaturan"
          description="Kelola identitas usaha, format struk, dan informasi gerai dari satu tempat."
        />

        <SettingsManager
          initialBusiness={businessData}
          allowReceiptSettings={canManageReceiptSettings}
          initialReceiptSettings={normalizeReceiptSettings(businessData.receiptSettings)}
        />

        {canManageOutlets ? (
          <DashboardSetupManager
            initialCategories={[]}
            initialOutlets={outlets}
            showQuickProduct={false}
            showCategories={false}
          />
        ) : (
          <section className="flex flex-col gap-4 rounded-2xl border border-warning-border bg-warning-soft p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-warning-border bg-card text-warning">
                <Crown className="size-5" />
              </span>
              <div>
                <h2 className="m-0 text-sm font-extrabold text-warning">
                  Multi-gerai tersedia di wazePOS Bisnis
                </h2>
                <p className="m-0 mt-1 max-w-2xl text-xs leading-5 text-ink-secondary">
                  wazePOS Tumbuh mendukung 1 gerai. Upgrade untuk menambah gerai dan mengelola
                  operasional multi-cabang.
                </p>
              </div>
            </div>
            <Link
              href="/subscription"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-xs font-extrabold text-white transition hover:bg-brand-hover"
            >
              Lihat wazePOS Bisnis
              <ArrowRight className="size-4" />
            </Link>
          </section>
        )}
      </PageContainer>
      <AppFooter businessName={businessData.name} />
    </AppHeader>
  );
}
