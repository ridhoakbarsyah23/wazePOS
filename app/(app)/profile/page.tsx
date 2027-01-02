import { and, eq, isNotNull } from "drizzle-orm";
import { UserRound } from "lucide-react";
import { AppFooter } from "@/components/shared/app-footer";
import { AppHeader } from "@/components/shared/app-header";
import { ProfileManager } from "@/components/account/profile-manager";
import { PageContainer, PageHeader } from "@/components/ui/page-shell";
import { db } from "@/db";
import { account } from "@/db/schema";
import { requireDashboardAccess } from "@/server/access/dashboard-access";
import { normalizePlan } from "@/shared/billing/plans";

const roleLabels = {
  owner: "Pemilik Usaha",
  admin: "Admin Gerai",
  cashier: "Kasir",
} as const;

export default async function ProfilePage() {
  const access = await requireDashboardAccess({
    rule: "anyAuthenticated",
    enforceSubscription: false,
  });
  if (!access.ok) return access.lockout;
  const { session, membership, currentSubscription, subDetails, allowDarkMode } = access;

  const credentialAccount = await db
    .select({ id: account.id })
    .from(account)
    .where(
      and(
        eq(account.userId, session.user.id),
        eq(account.providerId, "credential"),
        isNotNull(account.password),
      ),
    )
    .limit(1);

  const roleLabel = roleLabels[membership.role];

  return (
    <AppHeader
      businessName={membership.businessName}
      userName={session.user.name}
      outletName={membership.businessName}
      role={membership.role}
      trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
      subscriptionExpiredMessage={subDetails.isExpired ? subDetails.message : null}
      allowDarkMode={allowDarkMode}
      plan={normalizePlan(currentSubscription?.plan)}
    >
      <PageContainer size="narrow" className="space-y-6">
        <PageHeader
          icon={<UserRound className="size-5" />}
          kicker="Akun & Keamanan"
          title="Profil Akun"
          description="Perbarui identitas pribadi dan kelola keamanan akun Anda."
        />

        <ProfileManager
          initialName={session.user.name}
          email={session.user.email}
          roleLabel={roleLabel}
          businessName={membership.businessName}
          canChangePassword={credentialAccount.length > 0}
        />
      </PageContainer>
      <AppFooter businessName={membership.businessName} />
    </AppHeader>
  );
}
