import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getMembership: vi.fn(),
  getBusinessSubscription: vi.fn(),
  getWorkspaceContext: vi.fn(),
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  transaction: vi.fn(),
  recordPlatformAdminAudit: vi.fn(),
  getPaymentVerificationEmailConfig: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("@/server/auth/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));

vi.mock("@/server/auth/auth-session", () => ({
  canManageBusiness: (role: string) => role === "owner" || role === "admin",
  canManageStaff: (role: string) => role === "owner" || role === "admin",
  getMembership: mocks.getMembership,
  getBusinessSubscription: mocks.getBusinessSubscription,
  getWorkspaceContext: mocks.getWorkspaceContext,
}));

vi.mock("@/server/admin/platform-admin-audit", () => ({
  recordPlatformAdminAudit: mocks.recordPlatformAdminAudit,
}));

vi.mock("@/server/email/payment-verification-email", () => ({
  getPaymentVerificationEmailConfig: mocks.getPaymentVerificationEmailConfig,
  getSubscriptionUrl: () => "https://wazepos.com/subscription",
  sendPaymentVerificationEmail: vi.fn(),
}));

vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
    insert: mocks.insert,
    update: mocks.update,
    delete: mocks.delete,
    transaction: mocks.transaction,
  },
}));

import { POST as createSale } from "@/app/api/sales/route";
import { GET as listCustomers, POST as createCustomer } from "@/app/api/customers/route";
import { GET as listOutlets, POST as createOutlet } from "@/app/api/outlets/route";
import { GET as listStaff, POST as createStaff } from "@/app/api/staff/route";
import { POST as createProduct } from "@/app/api/products/route";
import { PATCH as changePlan } from "@/app/api/subscription/route";
import { verifyBankTransferPayment } from "@/server/admin/platform-admin-payment-verification";
import {
  calculateSubscriptionPrice,
  getEffectivePlanLimits,
  LEGACY_PRICING_VERSION,
} from "@/shared/billing/plans";

const businessId = "22222222-2222-4222-8222-222222222222";
const outletId = "33333333-3333-4333-8333-333333333333";
const productId = "44444444-4444-4444-8444-444444444444";
const clientRequestId = "55555555-5555-4555-8555-555555555555";

function chainableSelect(rows: unknown[]) {
  const chain = {
    from: vi.fn(() => chain),
    innerJoin: vi.fn(() => chain),
    leftJoin: vi.fn(() => chain),
    where: vi.fn(() => chain),
    groupBy: vi.fn(() => chain),
    orderBy: vi.fn(() => chain),
    limit: vi.fn(async () => rows),
    then: (onFulfilled: (value: unknown[]) => unknown, onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve(rows).then(onFulfilled, onRejected),
  };
  return chain;
}

function chainableUpdate(rows: unknown[]) {
  const chain = {
    set: vi.fn(() => chain),
    where: vi.fn(() => chain),
    returning: vi.fn(async () => rows),
  };
  return chain;
}

describe("Pengujian Penerimaan wazePOS (Bagian E.1 - E.4)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "owner-1", email: "owner@toko.id" } });
    mocks.getMembership.mockResolvedValue({
      id: "mem-1",
      businessId,
      businessName: "Toko Uji",
      role: "owner",
      onboardingCompleted: true,
    });
    mocks.getPaymentVerificationEmailConfig.mockReturnValue(null);
  });

  it("E.1: akun trial kedaluwarsa tidak bisa membuat transaksi baru, tetapi data tetap bisa dilihat", async () => {
    const expiredTrial = {
      id: "sub-expired",
      plan: "tumbuh" as const,
      status: "trialing" as const,
      billingCycle: "yearly" as const,
      outletQuota: 1,
      pricingVersion: "v2_2027" as const,
      customLimits: null,
      trialStartedAt: new Date(Date.now() - 15 * 86_400_000),
      trialEndsAt: new Date(Date.now() - 86_400_000),
      currentPeriodEnd: null,
    };
    mocks.getBusinessSubscription.mockResolvedValue(expiredTrial);
    mocks.select.mockReturnValue(chainableSelect([]));

    // Transaksi baru WAJIB ditolak (403 SUBSCRIPTION_EXPIRED).
    const saleRes = await createSale(
      new Request("https://wazepos.com/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientRequestId,
          outletId,
          paymentMethod: "cash",
          paidAmount: 20_000,
          items: [{ productId, quantity: 1 }],
        }),
      }),
    );
    expect(saleRes.status).toBe(403);
    await expect(saleRes.json()).resolves.toMatchObject({ code: "SUBSCRIPTION_EXPIRED" });
    expect(mocks.transaction).not.toHaveBeenCalled();

    // Baca data (pelanggan, gerai, karyawan) TETAP berjalan (200).
    const [customersRes, outletsRes, staffRes] = await Promise.all([
      listCustomers(new Request("https://wazepos.com/api/customers")),
      listOutlets(),
      listStaff(),
    ]);
    expect(customersRes.status).toBe(200);
    expect(outletsRes.status).toBe(200);
    expect(staffRes.status).toBe(200);
  });

  it("E.2: batas paket Tumbuh (1 gerai, 2 akun, 100 produk, 200 pelanggan, kartu EDC) tidak bisa ditembus lewat API", async () => {
    const activeTumbuh = {
      id: "sub-tumbuh",
      plan: "tumbuh" as const,
      status: "active" as const,
      billingCycle: "monthly" as const,
      outletQuota: 1,
      pricingVersion: "v2_2027" as const,
      customLimits: null,
      trialStartedAt: new Date(Date.now() - 20 * 86_400_000),
      trialEndsAt: new Date(Date.now() - 6 * 86_400_000),
      currentPeriodEnd: new Date(Date.now() + 25 * 86_400_000),
    };
    mocks.getBusinessSubscription.mockResolvedValue(activeTumbuh);
    mocks.getWorkspaceContext.mockResolvedValue({
      membership: { id: "mem-1", businessId, businessName: "Toko Uji", role: "owner", onboardingCompleted: true },
      currentSubscription: activeTumbuh,
    });

    // 1) Tumbuh tidak bisa membuat gerai ke-2.
    const outletRes = await createOutlet(
      new Request("https://wazepos.com/api/outlets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Cabang 2", address: "" }),
      }),
    );
    expect(outletRes.status).toBe(403);
    await expect(outletRes.json()).resolves.toMatchObject({ code: "PLAN_FEATURE_REQUIRED" });

    // 2) Tumbuh maksimal 2 akun (termasuk Owner): akun ke-3 ditolak.
    mocks.select.mockReturnValueOnce(chainableSelect([{ count: 2 }]));
    const staffRes = await createStaff(
      new Request("https://wazepos.com/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Kasir 2",
          email: "kasir2@toko.id",
          password: "password123",
          role: "cashier",
        }),
      }),
    );
    expect(staffRes.status).toBe(403);
    await expect(staffRes.json()).resolves.toMatchObject({ code: "PLAN_LIMIT_REACHED" });

    // 3) Tumbuh maksimal 100 produk aktif: produk ke-101 ditolak.
    mocks.select.mockReturnValueOnce(chainableSelect([{ count: 100 }]));
    const productRes = await createProduct(
      new Request("https://wazepos.com/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Produk 101",
          outletId,
          sellingPrice: 10_000,
          costPrice: 5_000,
        }),
      }),
    );
    expect(productRes.status).toBe(403);
    await expect(productRes.json()).resolves.toMatchObject({ code: "PLAN_LIMIT_REACHED" });

    // 4) Tumbuh maksimal 200 pelanggan: pelanggan ke-201 ditolak.
    mocks.select.mockReturnValueOnce(chainableSelect([{ count: 200 }]));
    const customerRes = await createCustomer(
      new Request("https://wazepos.com/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Member 201" }),
      }),
    );
    expect(customerRes.status).toBe(403);
    await expect(customerRes.json()).resolves.toMatchObject({ code: "PLAN_LIMIT_REACHED" });

    // 5) Tumbuh tidak bisa transaksi kartu kredit/debit EDC.
    mocks.select.mockReturnValueOnce(chainableSelect([]));
    const cardSaleRes = await createSale(
      new Request("https://wazepos.com/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientRequestId,
          outletId,
          paymentMethod: "credit",
          paidAmount: 20_000,
          items: [{ productId, quantity: 1 }],
        }),
      }),
    );
    expect(cardSaleRes.status).toBe(403);
    await expect(cardSaleRes.json()).resolves.toMatchObject({ code: "PLAN_FEATURE_REQUIRED" });
  });

  it("E.3: naik atau turun paket tidak menghapus data usaha", async () => {
    const trialingBisnis = {
      id: "sub-trial",
      plan: "bisnis" as const,
      status: "trialing" as const,
      billingCycle: "yearly" as const,
      outletQuota: 1,
      pricingVersion: "v2_2027" as const,
      customLimits: null,
      trialStartedAt: new Date(Date.now() - 2 * 86_400_000),
      trialEndsAt: new Date(Date.now() + 12 * 86_400_000),
      currentPeriodEnd: null,
    };
    mocks.getBusinessSubscription.mockResolvedValueOnce(trialingBisnis);
    mocks.update.mockReturnValueOnce(chainableUpdate([{ plan: "tumbuh" }]));

    // Downgrade dari Bisnis -> Tumbuh selama trial.
    const downgradeRes = await changePlan(
      new Request("https://wazepos.com/api/subscription", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "tumbuh" }),
      }),
    );
    expect(downgradeRes.status).toBe(200);
    await expect(downgradeRes.json()).resolves.toMatchObject({ plan: "tumbuh" });
    expect(mocks.delete).not.toHaveBeenCalled();

    // Aktivasi paket Tumbuh via verifikasi pembayaran admin (meski sebelumnya Bisnis) tidak menghapus data.
    mocks.select
      .mockReturnValueOnce(
        chainableSelect([
          {
            id: "pay-downgrade",
            businessId,
            subscriptionId: "sub-trial",
            plan: "tumbuh",
            billingCycle: "monthly",
            outletCount: 1,
            amount: 39_000,
            provider: "bank_transfer",
            providerOrderId: "WZP-20270101-0001",
            status: "pending",
            transferProofData: "base64proof",
          },
        ]),
      )
      .mockReturnValueOnce(chainableSelect([])); // owner lookup untuk email

    const txDelete = vi.fn();
    const txUpdate = vi
      .fn()
      .mockReturnValueOnce(chainableUpdate([{ id: "pay-downgrade" }]))
      .mockReturnValueOnce(chainableUpdate([]));
    mocks.transaction.mockImplementationOnce(async (cb) =>
      cb({ update: txUpdate, delete: txDelete }),
    );

    const verifyRes = await verifyBankTransferPayment(
      { paymentId: "pay-downgrade", decision: "approve", note: undefined },
      { id: "admin-1", email: "admin@wazepos.com", name: "Admin" },
    );
    expect(verifyRes.ok).toBe(true);
    expect(txDelete).not.toHaveBeenCalled();
    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it("E.4: pelanggan lama (legacy_v1 & customLimits) tidak tiba-tiba terkena batas atau harga baru", async () => {
    const legacyBisnis = {
      id: "sub-legacy-bisnis",
      plan: "bisnis" as const,
      status: "active" as const,
      billingCycle: "yearly" as const,
      outletQuota: 1,
      pricingVersion: LEGACY_PRICING_VERSION,
      customLimits: null,
      trialEndsAt: new Date(Date.now() - 86_400_000),
      currentPeriodEnd: new Date(Date.now() + 180 * 86_400_000),
    };

    // Harga tahunan Bisnis lama tetap Rp950.000 (bukan Rp990.000 + gerai tambahan).
    const legacyBisnisPrice = calculateSubscriptionPrice({
      plan: "bisnis",
      billingCycle: "yearly",
      outletCount: 5,
      pricingVersion: LEGACY_PRICING_VERSION,
    });
    expect(legacyBisnisPrice.totalAmount).toBe(950_000);

    // Batas gerai Bisnis lama tetap 5 gerai.
    expect(getEffectivePlanLimits(legacyBisnis).maxOutlets).toBe(5);

    // Pelanggan Tumbuh dengan customLimits (mis. 250 produk) tidak diblokir di produk ke-101.
    const grandfatheredTumbuh = {
      id: "sub-custom-tumbuh",
      plan: "tumbuh" as const,
      status: "active" as const,
      billingCycle: "yearly" as const,
      outletQuota: 1,
      pricingVersion: LEGACY_PRICING_VERSION,
      customLimits: { maxProducts: 250 },
      trialEndsAt: new Date(Date.now() - 86_400_000),
      currentPeriodEnd: new Date(Date.now() + 180 * 86_400_000),
    };
    expect(getEffectivePlanLimits(grandfatheredTumbuh).maxProducts).toBe(250);

    mocks.getWorkspaceContext.mockResolvedValue({
      membership: { id: "mem-1", businessId, businessName: "Toko Lama", role: "owner", onboardingCompleted: true },
      currentSubscription: grandfatheredTumbuh,
    });
    // 100 produk aktif, tapi customLimits = 250 -> tidak terkena PLAN_LIMIT_REACHED (lolos cek kuota, lanjut ke validasi payload).
    mocks.select.mockReturnValueOnce(chainableSelect([{ count: 100 }]));
    const productRes = await createProduct(
      new Request("https://wazepos.com/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "" }), // sengaja invalid payload untuk membuktikan cek kuota LOLOS!
      }),
    );
    expect(productRes.status).toBe(422);
  });
});
