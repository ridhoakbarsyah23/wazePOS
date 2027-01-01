import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getMembership: vi.fn(),
  selectLimit: vi.fn(),
  updateReturning: vi.fn(),
  updateWhere: vi.fn(),
  updateSet: vi.fn(),
  update: vi.fn(),
  getMidtransConfig: vi.fn(),
  getMidtransTransactionStatus: vi.fn(),
  cancelMidtransTransaction: vi.fn(),
  applyMidtransSettlement: vi.fn(),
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
  getMembership: mocks.getMembership,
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
    update: mocks.update,
  },
}));

vi.mock("@/server/billing/midtrans", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/billing/midtrans")>();
  return {
    ...actual,
    getMidtransConfig: mocks.getMidtransConfig,
    getMidtransTransactionStatus: mocks.getMidtransTransactionStatus,
    cancelMidtransTransaction: mocks.cancelMidtransTransaction,
  };
});

vi.mock("@/server/billing/midtrans-settlement", () => ({
  applyMidtransSettlement: mocks.applyMidtransSettlement,
}));

import { POST } from "@/app/api/subscription/payments/cancel/route";

function makeRequest(body: Record<string, unknown>) {
  return new Request("https://wazepos.com/api/subscription/payments/cancel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/subscription/payments/cancel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "owner-cancel-1" } });
    mocks.getMembership.mockResolvedValue({ businessId: "biz-1", role: "owner" });
    mocks.selectLimit.mockResolvedValue([
      {
        id: "pay-1",
        businessId: "biz-1",
        provider: "bank_transfer",
        providerOrderId: "WZP-123",
        status: "pending",
        transferProofData: null,
      },
    ]);
    mocks.updateReturning.mockResolvedValue([{ id: "pay-1" }]);
    mocks.updateWhere.mockReturnValue({ returning: mocks.updateReturning });
    mocks.updateSet.mockReturnValue({ where: mocks.updateWhere });
    mocks.update.mockReturnValue({ set: mocks.updateSet });
    mocks.getMidtransConfig.mockReturnValue({
      serverKey: "SB-Mid-server-test",
      clientKey: "SB-Mid-client-test",
      isProduction: false,
      snapBaseUrl: "https://app.sandbox.midtrans.com",
      apiBaseUrl: "https://api.sandbox.midtrans.com",
    });
    mocks.getMidtransTransactionStatus.mockResolvedValue({ found: false });
    mocks.cancelMidtransTransaction.mockResolvedValue(true);
    mocks.applyMidtransSettlement.mockResolvedValue({ ok: true, status: "paid" });
  });

  it("menolak pengguna tanpa sesi (401)", async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await POST(makeRequest({ paymentId: "pay-1" }));
    expect(response.status).toBe(401);
  });

  it("menolak selain owner (403)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "cashier-1" } });
    mocks.getMembership.mockResolvedValue({ businessId: "biz-1", role: "cashier" });
    const response = await POST(makeRequest({ paymentId: "pay-1" }));
    expect(response.status).toBe(403);
  });

  it("membatalkan pesanan transfer bank yang belum memiliki bukti transfer (200)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-bt-ok" } });
    const response = await POST(makeRequest({ paymentId: "pay-1" }));
    const data = (await response.json()) as { cancelled?: boolean; status?: string };

    expect(response.status).toBe(200);
    expect(data.cancelled).toBe(true);
    expect(data.status).toBe("expired");
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.updateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "expired",
        verificationNote: "Dibatalkan oleh pemilik usaha.",
      }),
    );
  });

  it("menolak pembatalan pesanan transfer bank yang sudah mengunggah bukti transfer (409)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-bt-proof" } });
    mocks.selectLimit.mockResolvedValue([
      {
        id: "pay-1",
        businessId: "biz-1",
        provider: "bank_transfer",
        providerOrderId: "WZP-123",
        status: "pending",
        transferProofData: "base64-image-data",
      },
    ]);

    const response = await POST(makeRequest({ paymentId: "pay-1" }));
    expect(response.status).toBe(409);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("menolak jika pesanan sudah berubah saat update atomik berjalan (409)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-bt-race" } });
    mocks.updateReturning.mockResolvedValue([]);

    const response = await POST(makeRequest({ paymentId: "pay-1" }));
    expect(response.status).toBe(409);
  });

  it("menolak pembatalan pesanan yang statusnya bukan pending (409)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-paid" } });
    mocks.selectLimit.mockResolvedValue([
      {
        id: "pay-paid",
        businessId: "biz-1",
        provider: "bank_transfer",
        providerOrderId: "WZP-PAID",
        status: "paid",
        transferProofData: null,
      },
    ]);

    const response = await POST(makeRequest({ paymentId: "pay-paid" }));
    expect(response.status).toBe(409);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("membatalkan transaksi Midtrans yang masih pending di server Midtrans dan DB (200)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-mt-pending" } });
    mocks.selectLimit.mockResolvedValue([
      {
        id: "pay-mt-1",
        businessId: "biz-1",
        provider: "midtrans",
        providerOrderId: "WZP-MT-123",
        status: "pending",
        transferProofData: null,
      },
    ]);
    mocks.getMidtransTransactionStatus.mockResolvedValue({
      found: true,
      orderId: "WZP-MT-123",
      statusCode: "201",
      grossAmount: "450000.00",
      transactionStatus: "pending",
      fraudStatus: "accept",
      paymentType: "qris",
      settlementTime: null,
    });

    const response = await POST(makeRequest({ paymentId: "pay-mt-1" }));
    const data = (await response.json()) as { cancelled?: boolean };

    expect(response.status).toBe(200);
    expect(data.cancelled).toBe(true);
    expect(mocks.cancelMidtransTransaction).toHaveBeenCalledWith(
      "WZP-MT-123",
      expect.objectContaining({ config: expect.any(Object) }),
    );
    expect(mocks.update).toHaveBeenCalledOnce();
  });

  it("tidak membatalkan transaksi Midtrans yang ternyata sudah settlement dan langsung mengaktifkan paket (409)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-mt-paid" } });
    mocks.selectLimit.mockResolvedValue([
      {
        id: "pay-mt-2",
        businessId: "biz-1",
        provider: "midtrans",
        providerOrderId: "WZP-MT-456",
        status: "pending",
        transferProofData: null,
      },
    ]);
    mocks.getMidtransTransactionStatus.mockResolvedValue({
      found: true,
      orderId: "WZP-MT-456",
      statusCode: "200",
      grossAmount: "950000.00",
      transactionStatus: "settlement",
      fraudStatus: "accept",
      paymentType: "qris",
      settlementTime: "2027-01-01 10:00:00",
    });

    const response = await POST(makeRequest({ paymentId: "pay-mt-2" }));
    const data = (await response.json()) as { alreadyPaid?: boolean };

    expect(response.status).toBe(409);
    expect(data.alreadyPaid).toBe(true);
    expect(mocks.applyMidtransSettlement).toHaveBeenCalledOnce();
    expect(mocks.cancelMidtransTransaction).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("mengembalikan 502 bila pengecekan status ke Midtrans gagal agar tidak membatalkan transaksi yang mungkin sudah terbayar", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-mt-err" } });
    mocks.selectLimit.mockResolvedValue([
      {
        id: "pay-mt-3",
        businessId: "biz-1",
        provider: "midtrans",
        providerOrderId: "WZP-MT-789",
        status: "pending",
        transferProofData: null,
      },
    ]);
    mocks.getMidtransTransactionStatus.mockRejectedValue(new Error("Midtrans timeout"));

    const response = await POST(makeRequest({ paymentId: "pay-mt-3" }));
    expect(response.status).toBe(502);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
