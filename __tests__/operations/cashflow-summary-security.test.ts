import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getMembership: vi.fn(),
  getBusinessSubscription: vi.fn(),
  select: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("@/server/auth/auth", () => ({
  auth: {
    api: {
      getSession: mocks.getSession,
    },
  },
}));

vi.mock("@/server/auth/auth-session", () => ({
  canManageBusiness: (role: string) => role === "owner" || role === "admin",
  getMembership: mocks.getMembership,
  getBusinessSubscription: mocks.getBusinessSubscription,
}));

vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
  },
}));

import { GET } from "@/app/api/cashflow/summary/route";

function makeRequest(query = "") {
  return new Request(`https://wazepos.com/api/cashflow/summary${query}`);
}

describe("keamanan GET /api/cashflow/summary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      user: { id: "user-1", email: "user@toko.test", name: "User" },
    });
    mocks.getBusinessSubscription.mockResolvedValue({
      id: "sub-1",
      plan: "bisnis",
      status: "active",
      trialEndsAt: new Date(Date.now() + 86_400_000),
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
    });
  });

  it("mengembalikan 401 bila sesi tidak ada", async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await GET(makeRequest());
    expect(response.status).toBe(401);
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("menolak akun kasir (cashier) dengan 403 tanpa menyentuh data keuangan", async () => {
    mocks.getMembership.mockResolvedValue({
      businessId: "biz-1",
      businessName: "Toko Maju",
      role: "cashier",
    });

    const response = await GET(makeRequest("?period=7d"));
    expect(response.status).toBe(403);
    expect(mocks.getBusinessSubscription).not.toHaveBeenCalled();
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("tetap mengizinkan owner Bisnis melihat ringkasan arus kas (read-only) saat masa trial berakhir", async () => {
    mocks.getMembership.mockResolvedValue({
      businessId: "biz-1",
      businessName: "Toko Maju",
      role: "owner",
    });
    mocks.getBusinessSubscription.mockResolvedValue({
      id: "sub-expired",
      plan: "bisnis",
      status: "trialing",
      trialEndsAt: new Date(Date.now() - 86_400_000),
      currentPeriodEnd: null,
    });
    mocks.select
      .mockReturnValueOnce({
        from: () => ({
          where: async () => [{ total: 250_000, count: 2 }],
        }),
      })
      .mockReturnValueOnce({
        from: () => ({
          where: async () => [{ total: 50_000, count: 1 }],
        }),
      })
      .mockReturnValueOnce({
        from: () => ({
          where: () => ({
            orderBy: () => ({
              limit: async () => [],
            }),
          }),
        }),
      });

    const response = await GET(makeRequest());
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      incomeTotal: 250_000,
      expenseTotal: 50_000,
      netTotal: 200_000,
    });
  });

  it("menolak paket tanpa fitur cashflow (Tumbuh)", async () => {
    mocks.getMembership.mockResolvedValue({
      businessId: "biz-1",
      businessName: "Toko Maju",
      role: "owner",
    });
    mocks.getBusinessSubscription.mockResolvedValue({
      id: "sub-tumbuh",
      plan: "tumbuh",
      status: "active",
      trialEndsAt: new Date(Date.now() + 86_400_000),
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
    });

    const response = await GET(makeRequest());
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      code: "PLAN_FEATURE_REQUIRED",
    });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("mengizinkan owner/admin dengan paket Bisnis aktif dan menyertakan Cache-Control private no-store", async () => {
    mocks.getMembership.mockResolvedValue({
      businessId: "biz-1",
      businessName: "Toko Maju",
      role: "admin",
    });
    mocks.select
      .mockReturnValueOnce({
        from: () => ({
          where: async () => [{ total: 500_000, count: 5 }],
        }),
      })
      .mockReturnValueOnce({
        from: () => ({
          where: async () => [{ total: 120_000, count: 2 }],
        }),
      })
      .mockReturnValueOnce({
        from: () => ({
          where: () => ({
            orderBy: () => ({
              limit: async () => [],
            }),
          }),
        }),
      });

    const response = await GET(makeRequest("?period=today"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toMatchObject({
      period: "today",
      incomeTotal: 500_000,
      expenseTotal: 120_000,
      netTotal: 380_000,
    });
  });
});
