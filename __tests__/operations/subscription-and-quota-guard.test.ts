import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getMembership: vi.fn(),
  getBusinessSubscription: vi.fn(),
  getWorkspaceContext: vi.fn(),
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock("@/server/auth/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));

vi.mock("@/server/auth/auth-session", () => ({
  canManageBusiness: (role: string) => role === "owner" || role === "admin",
  getMembership: mocks.getMembership,
  getBusinessSubscription: mocks.getBusinessSubscription,
  getWorkspaceContext: mocks.getWorkspaceContext,
}));

vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
    insert: mocks.insert,
    update: mocks.update,
    transaction: mocks.transaction,
  },
}));

import { POST as createProduct } from "@/app/api/products/route";
import { PATCH as updateProduct } from "@/app/api/products/[id]/route";
import { GET as listCategories, POST as createCategory } from "@/app/api/categories/route";
import { GET as listOutlets, POST as createOutlet } from "@/app/api/outlets/route";
import { POST as createExpense } from "@/app/api/expenses/route";
import { POST as adjustStock } from "@/app/api/stock/adjust/route";
import { PATCH as updateSettings } from "@/app/api/settings/route";

const businessId = "22222222-2222-4222-8222-222222222222";
const productId = "33333333-3333-4333-8333-333333333333";
const outletId = "44444444-4444-4444-8444-444444444444";

const expiredSubscription = {
  id: "sub-expired",
  plan: "bisnis" as const,
  status: "trialing" as const,
  trialEndsAt: new Date(Date.now() - 86_400_000),
  currentPeriodEnd: null,
};

const activeTumbuhSubscription = {
  id: "sub-tumbuh",
  plan: "tumbuh" as const,
  status: "active" as const,
  trialEndsAt: new Date(Date.now() + 86_400_000),
  currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
};

function queryBuilder(rows: unknown[]) {
  const builder = {
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(),
    then: (
      onFulfilled: (value: unknown[]) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => Promise.resolve(rows).then(onFulfilled, onRejected),
  };
  builder.from.mockReturnValue(builder);
  builder.where.mockReturnValue(builder);
  builder.limit.mockReturnValue(builder);
  return builder;
}

describe("penegakan lockout langganan & kuota produk di API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
    mocks.getMembership.mockResolvedValue({ businessId, role: "owner" });
    mocks.getBusinessSubscription.mockResolvedValue(expiredSubscription);
    mocks.getWorkspaceContext.mockResolvedValue({
      membership: { businessId, role: "owner" },
      currentSubscription: expiredSubscription,
    });
  });

  it("memblokir POST /api/products saat langganan/trial berakhir", async () => {
    const response = await createProduct(
      new Request("https://wazepos.com/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Kopi", outletId, sellingPrice: 10000, costPrice: 5000 }),
      }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ code: "SUBSCRIPTION_EXPIRED" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("memblokir POST /api/products ketika kuota 100 produk aktif paket Tumbuh penuh", async () => {
    mocks.getWorkspaceContext.mockResolvedValue({
      membership: { businessId, role: "owner" },
      currentSubscription: activeTumbuhSubscription,
    });
    mocks.select.mockReturnValueOnce(queryBuilder([{ count: 100 }]));

    const response = await createProduct(
      new Request("https://wazepos.com/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Produk ke-101", outletId, sellingPrice: 10000, costPrice: 5000 }),
      }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ code: "PLAN_LIMIT_REACHED" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("memblokir aktivasi ulang produk nonaktif di PATCH /api/products/[id] bila kuota 100 penuh", async () => {
    mocks.getBusinessSubscription.mockResolvedValue(activeTumbuhSubscription);
    mocks.select
      // currentProduct lookup (sebelumnya isActive: false)
      .mockReturnValueOnce(queryBuilder([{ trackStock: false, isActive: false }]))
      // active product count = 100
      .mockReturnValueOnce(queryBuilder([{ count: 100 }]));

    const response = await updateProduct(
      new Request(`https://wazepos.com/api/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Produk Reaktif",
          sku: "",
          categoryId: null,
          sellingPrice: 15000,
          costPrice: 8000,
          trackStock: false,
          isActive: true,
        }),
      }),
      { params: Promise.resolve({ id: productId }) },
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ code: "PLAN_LIMIT_REACHED" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("memblokir kategori, pengeluaran, stok, dan pengaturan saat langganan berakhir", async () => {
    const responses = await Promise.all([
      createCategory(
        new Request("https://wazepos.com/api/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Minuman" }),
        }),
      ),
      createExpense(
        new Request("https://wazepos.com/api/expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ outletId, category: "operasional", amount: 50000 }),
        }),
      ),
      adjustStock(
        new Request("https://wazepos.com/api/stock/adjust", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ outletId, productId, quantity: 10, lowStockThreshold: 2 }),
        }),
      ),
      updateSettings(
        new Request("https://wazepos.com/api/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "Toko Baru", type: "Toko" }),
        }),
      ),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(403);
      await expect(response.json()).resolves.toMatchObject({ code: "SUBSCRIPTION_EXPIRED" });
    }
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("tetap mengizinkan baca data GET /api/outlets dan GET /api/categories saat trial berakhir", async () => {
    const readBuilder = {
      from: vi.fn(),
      leftJoin: vi.fn(),
      where: vi.fn(),
      groupBy: vi.fn(),
      orderBy: vi.fn(),
      then: (onFulfilled: (value: unknown[]) => unknown) => Promise.resolve([]).then(onFulfilled),
    };
    readBuilder.from.mockReturnValue(readBuilder);
    readBuilder.leftJoin.mockReturnValue(readBuilder);
    readBuilder.where.mockReturnValue(readBuilder);
    readBuilder.groupBy.mockReturnValue(readBuilder);
    readBuilder.orderBy.mockReturnValue(readBuilder);
    mocks.select.mockReturnValue(readBuilder);

    const [outletsRes, categoriesRes] = await Promise.all([listOutlets(), listCategories()]);
    expect(outletsRes.status).toBe(200);
    expect(categoriesRes.status).toBe(200);
  });

  it("menegakkan kuota gerai per-gerai pada Bisnis baru, dan mempertahankan 5 gerai pada Bisnis legacy_v1", async () => {
    // Bisnis baru dengan kuota 2 gerai: gerai ke-3 ditolak.
    mocks.getWorkspaceContext.mockResolvedValue({
      membership: { businessId, role: "owner" },
      currentSubscription: {
        id: "sub-bisnis-v2",
        plan: "bisnis" as const,
        status: "active" as const,
        pricingVersion: "v2_2027" as const,
        outletQuota: 2,
        trialEndsAt: new Date(Date.now() + 86_400_000),
        currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
      },
    });
    mocks.select.mockReturnValueOnce(queryBuilder([{ slug: "g1" }, { slug: "g2" }]));

    const blockedRes = await createOutlet(
      new Request("https://wazepos.com/api/outlets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Cabang 3", address: "" }),
      }),
    );
    expect(blockedRes.status).toBe(409);
    await expect(blockedRes.json()).resolves.toMatchObject({ code: "PLAN_LIMIT_REACHED" });

    // Bisnis legacy_v1 tetap mendapat 5 gerai meski outletQuota = 1.
    mocks.getWorkspaceContext.mockResolvedValue({
      membership: { businessId, role: "owner" },
      currentSubscription: {
        id: "sub-bisnis-legacy",
        plan: "bisnis" as const,
        status: "active" as const,
        pricingVersion: "legacy_v1" as const,
        outletQuota: 1,
        trialEndsAt: new Date(Date.now() + 86_400_000),
        currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000),
      },
    });
    mocks.select.mockReturnValueOnce(queryBuilder([{ slug: "g1" }, { slug: "g2" }]));
    mocks.insert.mockReturnValueOnce({ values: vi.fn().mockResolvedValue(undefined) });

    const allowedRes = await createOutlet(
      new Request("https://wazepos.com/api/outlets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Cabang 3", address: "" }),
      }),
    );
    expect(allowedRes.status).toBe(201);
  });
});
