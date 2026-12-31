import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getMembership: vi.fn(),
  getBusinessSubscription: vi.fn(),
  selectLimit: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("@/server/auth/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));

vi.mock("@/server/auth/auth-session", () => ({
  canManageStaff: (role: string) => role === "owner" || role === "admin",
  getMembership: mocks.getMembership,
  getBusinessSubscription: mocks.getBusinessSubscription,
}));

vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: mocks.selectLimit,
        }),
      }),
    }),
    transaction: mocks.transaction,
  },
}));

import { DELETE } from "@/app/api/staff/[id]/route";

describe("keamanan DELETE /api/staff/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "owner-1" } });
    mocks.getMembership.mockResolvedValue({ businessId: "biz-1", role: "owner" });
    mocks.getBusinessSubscription.mockResolvedValue({
      plan: "bisnis",
      status: "active",
      trialEndsAt: new Date(Date.now() + 86_400_000),
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
    });
  });

  it("menghapus membership dan mencabut seluruh sesi aktif staf dalam satu transaksi", async () => {
    mocks.selectLimit.mockResolvedValue([
      { id: "member-cashier-1", role: "cashier", userId: "cashier-user-1" },
    ]);

    const txDeleteWhere = vi.fn(async () => undefined);
    const tx = {
      delete: vi.fn(() => ({ where: txDeleteWhere })),
    };
    mocks.transaction.mockImplementation(async (callback: (client: typeof tx) => unknown) =>
      callback(tx),
    );

    const response = await DELETE(
      new Request("https://wazepos.com/api/staff/member-cashier-1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "member-cashier-1" }) },
    );

    expect(response.status).toBe(200);
    expect(mocks.transaction).toHaveBeenCalledOnce();
    // 1. delete business_member, 2. delete session milik targetMember.userId
    expect(tx.delete).toHaveBeenCalledTimes(2);
    expect(txDeleteWhere).toHaveBeenCalledTimes(2);
  });
});
