import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getMembership: vi.fn(),
  getBusinessSubscription: vi.fn(),
  selectLimit: vi.fn(),
  selectCount: vi.fn(),
  transaction: vi.fn(),
  hashPassword: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("better-auth/crypto", () => ({
  hashPassword: mocks.hashPassword,
}));

vi.mock("@/server/auth/auth", () => ({
  auth: {
    api: {
      getSession: mocks.getSession,
    },
  },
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
          then: (resolve: (value: unknown) => unknown) => resolve([{ count: mocks.selectCount() }]),
          limit: mocks.selectLimit,
        }),
      }),
    }),
    transaction: mocks.transaction,
  },
}));

import { POST } from "@/app/api/staff/route";

function makeStaffRequest(body: Record<string, unknown>) {
  return new Request("https://wazepos.com/api/staff", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("keamanan POST /api/staff", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("PLATFORM_ADMIN_EMAILS", "admin-internal@wazepos.com, ops@wazepos.com");
    mocks.getSession.mockResolvedValue({
      user: { id: "owner-1", email: "owner@toko.test", name: "Owner Toko" },
    });
    mocks.getMembership.mockResolvedValue({
      businessId: "biz-1",
      businessName: "Toko Maju",
      role: "owner",
    });
    mocks.getBusinessSubscription.mockResolvedValue({
      id: "sub-1",
      plan: "bisnis",
      status: "active",
      trialEndsAt: new Date(Date.now() + 86_400_000),
      currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
    });
    mocks.selectCount.mockReturnValue(1);
    mocks.selectLimit.mockResolvedValue([]);
    mocks.hashPassword.mockResolvedValue("hashed-pw");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("menolak pembuatan akun staf memakai email PLATFORM_ADMIN_EMAILS dengan 409 generik", async () => {
    const response = await POST(
      makeStaffRequest({
        name: "Kasir Palsu",
        email: "ADMIN-INTERNAL@wazepos.com",
        password: "PasswordKuat123",
        role: "cashier",
      }),
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      message: "Email sudah terdaftar pada sistem.",
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.hashPassword).not.toHaveBeenCalled();
  });

  it("menolak kata sandi lebih dari 128 karakter untuk mencegah DoS hashing", async () => {
    const response = await POST(
      makeStaffRequest({
        name: "Kasir Satu",
        email: "kasir-panjang@toko.test",
        password: "a".repeat(129),
        role: "cashier",
      }),
    );

    expect(response.status).toBe(422);
    expect(mocks.hashPassword).not.toHaveBeenCalled();
  });

  it("menolak pembuatan staf bila masa langganan atau trial sudah berakhir", async () => {
    mocks.getBusinessSubscription.mockResolvedValue({
      id: "sub-expired",
      plan: "bisnis",
      status: "trialing",
      trialEndsAt: new Date(Date.now() - 86_400_000),
      currentPeriodEnd: null,
    });

    const response = await POST(
      makeStaffRequest({
        name: "Kasir Baru",
        email: "kasir-baru@toko.test",
        password: "PasswordKuat123",
        role: "cashier",
      }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      code: "SUBSCRIPTION_EXPIRED",
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
