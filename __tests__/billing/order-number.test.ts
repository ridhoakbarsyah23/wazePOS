import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  selectWhere: vi.fn(),
  insertValues: vi.fn(),
  insert: vi.fn(),
}));

vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: mocks.selectWhere,
      }),
    }),
    insert: mocks.insert,
  },
}));

import {
  extractMaxOrderSequence,
  formatSubscriptionOrderId,
  insertPendingSubscriptionPayment,
  subscriptionOrderDateKey,
  subscriptionOrderPrefix,
} from "@/server/billing/order-number";

describe("sequential subscription order number", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.selectWhere.mockResolvedValue([]);
    mocks.insertValues.mockResolvedValue(undefined);
    mocks.insert.mockReturnValue({ values: mocks.insertValues });
  });

  it("membentuk kunci tanggal YYYYMMDD berdasarkan zona waktu WIB", () => {
    // 2026-12-31 18:00 UTC = 2027-01-01 01:00 WIB -> 20270101
    expect(subscriptionOrderDateKey(new Date("2026-12-31T18:00:00.000Z"))).toBe("20270101");
    // 2026-12-31 16:59 UTC = 2026-12-31 23:59 WIB -> 20261231
    expect(subscriptionOrderDateKey(new Date("2026-12-31T16:59:59.000Z"))).toBe("20261231");
  });

  it("memformat nomor order sequential YYYYMMDD untuk transfer bank dan Midtrans", () => {
    expect(formatSubscriptionOrderId("bank_transfer", "20270101", 1)).toBe("WZP-20270101-0001");
    expect(formatSubscriptionOrderId("bank_transfer", "20270101", 42)).toBe("WZP-20270101-0042");
    expect(formatSubscriptionOrderId("midtrans", "20270101", 7)).toBe("WZP-MT-20270101-0007");
    expect(formatSubscriptionOrderId("bank_transfer", "20270101", 10005)).toBe(
      "WZP-20270101-10005",
    );
  });

  it("mengabaikan order ID format lama saat menghitung urutan tertinggi", () => {
    const prefix = subscriptionOrderPrefix("bank_transfer", "20270101");
    expect(
      extractMaxOrderSequence(
        [
          "WZP-1798775935530-4920b0f5",
          "WZP-20270101-0001",
          "WZP-20270101-0014",
          "WZP-20270101-0009",
          "WZP-20270101-notanumber",
        ],
        prefix,
      ),
    ).toBe(14);
  });

  it("melakukan retry otomatis saat terjadi bentrokan unique index order_id", async () => {
    mocks.selectWhere
      .mockResolvedValueOnce([{ providerOrderId: "WZP-20270101-0001" }])
      .mockResolvedValueOnce([
        { providerOrderId: "WZP-20270101-0001" },
        { providerOrderId: "WZP-20270101-0002" },
      ]);

    const orderCollisionError = Object.assign(new Error("duplicate key"), {
      code: "23505",
      constraint: "subscription_payment_order_id_idx",
    });
    mocks.insertValues
      .mockRejectedValueOnce(orderCollisionError)
      .mockResolvedValueOnce(undefined);

    const result = await insertPendingSubscriptionPayment({
      id: "pay-1",
      businessId: "biz-1",
      subscriptionId: "sub-1",
      plan: "tumbuh",
      amount: 450_000,
      provider: "bank_transfer",
      now: new Date("2027-01-01T04:00:00.000Z"),
    });

    expect(result.orderId).toBe("WZP-20270101-0003");
    expect(mocks.insertValues).toHaveBeenCalledTimes(2);
  });

  it("langsung melempar ulang error jika bentrok pada pending subscription (bukan order_id)", async () => {
    const pendingCollisionError = Object.assign(new Error("duplicate pending"), {
      code: "23505",
      constraint: "subscription_payment_pending_subscription_idx",
    });
    mocks.insertValues.mockRejectedValueOnce(pendingCollisionError);

    await expect(
      insertPendingSubscriptionPayment({
        id: "pay-2",
        businessId: "biz-1",
        subscriptionId: "sub-1",
        plan: "bisnis",
        amount: 950_000,
        provider: "midtrans",
        now: new Date("2027-01-01T04:00:00.000Z"),
      }),
    ).rejects.toThrow("duplicate pending");
    expect(mocks.insertValues).toHaveBeenCalledTimes(1);
  });
});
