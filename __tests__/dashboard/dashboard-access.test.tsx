import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn(),
  requireSession: vi.fn(),
  getWorkspaceContext: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("@/server/auth/auth-session", () => ({
  requireSession: mocks.requireSession,
  getWorkspaceContext: mocks.getWorkspaceContext,
  canManageBusiness: (role: string) => role === "owner" || role === "admin",
  canManageStaff: (role: string) => role === "owner" || role === "admin",
}));

vi.mock("@/shared/billing/plans", () => ({
  getSubscriptionStatusDetails: (sub: { status?: string; trialEndsAt?: Date } | null) => {
    const expired = Boolean(sub?.status === "trialing" && sub.trialEndsAt && sub.trialEndsAt.getTime() <= Date.now());
    return {
      isValid: !expired,
      isReadOnly: expired,
      isTrialing: !expired && sub?.status === "trialing",
      isActive: sub?.status === "active",
      isExpired: expired,
      daysRemaining: 0,
      message: expired ? "Masa uji coba berakhir." : "Aktif.",
    };
  },
  hasPlanFeature: () => false,
}));

import { requireDashboardAccess } from "@/server/access/dashboard-access";

beforeEach(() => {
  mocks.redirect.mockReset();
  mocks.requireSession.mockReset();
  mocks.getWorkspaceContext.mockReset();
  mocks.requireSession.mockResolvedValue({
    user: { id: "user-1", name: "Admin", email: "admin@example.com", emailVerified: true },
  });
  mocks.redirect.mockImplementation((destination: string) => {
    throw new Error(`REDIRECT:${destination}`);
  });
});

describe("requireDashboardAccess ownerOnly", () => {
  it("mengalihkan admin usaha ke POS", async () => {
    mocks.getWorkspaceContext.mockResolvedValue({
      membership: { businessId: "business-1", businessName: "Toko", role: "admin" },
      currentSubscription: null,
    });

    await expect(requireDashboardAccess({ rule: "ownerOnly" })).rejects.toThrow("REDIRECT:/pos");
    expect(mocks.redirect).toHaveBeenCalledWith("/pos");
  });

  it("tetap membuka halaman dalam mode lihat data saat masa uji coba berakhir", async () => {
    mocks.getWorkspaceContext.mockResolvedValue({
      membership: { businessId: "business-1", businessName: "Toko", role: "owner" },
      currentSubscription: {
        id: "sub-1",
        plan: "tumbuh",
        status: "trialing",
        trialEndsAt: new Date(Date.now() - 86_400_000),
      },
    });

    const access = await requireDashboardAccess({ rule: "manageBusiness" });
    expect(access.ok).toBe(true);
    if (access.ok) {
      expect(access.subDetails.isExpired).toBe(true);
      expect(access.subDetails.isReadOnly).toBe(true);
    }
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
