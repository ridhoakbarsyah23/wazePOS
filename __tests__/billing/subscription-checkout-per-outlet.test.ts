import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getMembership: vi.fn(),
  getBusinessSubscription: vi.fn(),
  insertPendingSubscriptionPayment: vi.fn(),
  isBankTransferConfigured: vi.fn(),
  getBankTransferDestination: vi.fn(),
  select: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("@/server/auth/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));

vi.mock("@/server/auth/auth-session", () => ({
  getMembership: mocks.getMembership,
  getBusinessSubscription: mocks.getBusinessSubscription,
}));

vi.mock("@/server/billing/order-number", () => ({
  insertPendingSubscriptionPayment: mocks.insertPendingSubscriptionPayment,
}));

vi.mock("@/shared/billing/bank-transfer", () => ({
  isBankTransferConfigured: mocks.isBankTransferConfigured,
  getBankTransferDestination: mocks.getBankTransferDestination,
}));

vi.mock("@/db", () => ({
  db: { select: mocks.select },
}));

import { POST } from "@/app/api/subscription/checkout/route";

function selectPendingChain(rows: unknown[]) {
  const chain = {
    from: vi.fn(() => chain),
    where: vi.fn(() => chain),
    limit: vi.fn(async () => rows),
  };
  return chain;
}

function checkoutRequest(body: unknown) {
  return new Request("https://wazepos.com/api/subscription/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/subscription/checkout (bulanan/tahunan & per gerai)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "owner-1", email: "owner@toko.id" } });
    mocks.getMembership.mockResolvedValue({
      businessId: "biz-1",
      businessName: "Toko Maju",
      role: "owner",
    });
    mocks.isBankTransferConfigured.mockReturnValue(true);
    mocks.getBankTransferDestination.mockReturnValue({
      bank: "BCA",
      accountNumber: "1234567890",
      accountName: "PT wazePOS",
    });
    mocks.getBusinessSubscription.mockResolvedValue({
      id: "sub-1",
      plan: "tumbuh",
      status: "trialing",
      billingCycle: "yearly",
      outletQuota: 1,
      pricingVersion: "v2_2027",
      trialEndsAt: new Date(Date.now() + 7 * 86_400_000),
    });
    mocks.select.mockReturnValue(selectPendingChain([]));
    mocks.insertPendingSubscriptionPayment.mockResolvedValue({ orderId: "WZP-20270101-0001" });
  });

  it("menghitung tagihan Tumbuh bulanan Rp39.000 dan memaksa 1 gerai", async () => {
    const response = await POST(
      checkoutRequest({ plan: "tumbuh", billingCycle: "monthly", outletCount: 4 }),
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body).toMatchObject({
      billingCycle: "monthly",
      outletCount: 1,
      amount: 39_000,
    });
    expect(mocks.insertPendingSubscriptionPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        plan: "tumbuh",
        billingCycle: "monthly",
        outletCount: 1,
        amount: 39_000,
      }),
    );
  });

  it("menghitung tagihan Bisnis 3 gerai bulanan Rp197.000 dan 5 gerai tahunan Rp2.950.000", async () => {
    const monthlyRes = await POST(
      checkoutRequest({ plan: "bisnis", billingCycle: "monthly", outletCount: 3 }),
    );
    expect(monthlyRes.status).toBe(201);
    await expect(monthlyRes.json()).resolves.toMatchObject({
      billingCycle: "monthly",
      outletCount: 3,
      amount: 197_000,
    });

    const yearlyRes = await POST(
      checkoutRequest({ plan: "bisnis", billingCycle: "yearly", outletCount: 5 }),
    );
    expect(yearlyRes.status).toBe(201);
    await expect(yearlyRes.json()).resolves.toMatchObject({
      billingCycle: "yearly",
      outletCount: 5,
      amount: 2_950_000,
    });
  });

  it("menolak jumlah gerai melebihi batas maksimal 5 gerai (422)", async () => {
    const response = await POST(
      checkoutRequest({ plan: "bisnis", billingCycle: "monthly", outletCount: 6 }),
    );

    expect(response.status).toBe(422);
    expect(mocks.insertPendingSubscriptionPayment).not.toHaveBeenCalled();
  });

  it("mempertahankan harga tahunan legacy_v1 Rp950.000 bagi pelanggan Bisnis lama", async () => {
    mocks.getBusinessSubscription.mockResolvedValue({
      id: "sub-legacy",
      plan: "bisnis",
      status: "past_due",
      billingCycle: "yearly",
      outletQuota: 5,
      pricingVersion: "legacy_v1",
      trialEndsAt: new Date(Date.now() - 86_400_000),
    });

    const response = await POST(
      checkoutRequest({ plan: "bisnis", billingCycle: "yearly", outletCount: 5 }),
    );
    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      billingCycle: "yearly",
      outletCount: 5,
      amount: 950_000,
    });
  });
});
