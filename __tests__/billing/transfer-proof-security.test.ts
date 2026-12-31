import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getMembership: vi.fn(),
  selectLimit: vi.fn(),
  updateWhere: vi.fn(),
  updateSet: vi.fn(),
  update: vi.fn(),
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

import { POST } from "@/app/api/subscription/payments/proof/route";

// PNG 1x1 valid (magic bytes 89 50 4E 47 0D 0A 1A 0A)
const VALID_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=";
// Teks HTML/SVG disamarkan dengan header data:image/png
const SPOOFED_PNG_DATA_URL = `data:image/png;base64,${Buffer.from("<svg onload=alert(1)>").toString("base64")}`;

function makeRequest(body: Record<string, unknown>) {
  return new Request("https://wazepos.com/api/subscription/payments/proof", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("keamanan POST /api/subscription/payments/proof", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "owner-proof-1" } });
    mocks.getMembership.mockResolvedValue({ businessId: "biz-1", role: "owner" });
    mocks.selectLimit.mockResolvedValue([
      { id: "pay-1", status: "pending", provider: "bank_transfer" },
    ]);
    mocks.updateWhere.mockResolvedValue(undefined);
    mocks.updateSet.mockReturnValue({ where: mocks.updateWhere });
    mocks.update.mockReturnValue({ set: mocks.updateSet });
  });

  it("menolak file palsu yang header MIME-nya PNG tapi magic bytes-nya bukan PNG (422)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-spoof" } });
    const response = await POST(
      makeRequest({
        paymentId: "pay-1",
        senderBank: "BCA",
        senderAccountName: "Toko Maju",
        proofDataUrl: SPOOFED_PNG_DATA_URL,
      }),
    );

    expect(response.status).toBe(422);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("menolak upload bukti transfer pada order Midtrans (409)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-midtrans" } });
    mocks.selectLimit.mockResolvedValue([
      { id: "pay-mt-1", status: "pending", provider: "midtrans" },
    ]);

    const response = await POST(
      makeRequest({
        paymentId: "pay-mt-1",
        senderBank: "BCA",
        senderAccountName: "Toko Maju",
        proofDataUrl: VALID_PNG_DATA_URL,
      }),
    );

    expect(response.status).toBe(409);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("menerima gambar PNG asli pada order bank_transfer yang pending (200)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-valid" } });

    const response = await POST(
      makeRequest({
        paymentId: "pay-1",
        senderBank: "BCA",
        senderAccountName: "Toko Maju",
        proofDataUrl: VALID_PNG_DATA_URL,
      }),
    );

    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledOnce();
  });

  it("menerapkan rate limit 10 upload per 10 menit per user (429)", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-ratelimit" } });

    for (let i = 0; i < 10; i += 1) {
      const okRes = await POST(
        makeRequest({
          paymentId: "pay-1",
          senderBank: "BCA",
          senderAccountName: "Toko Maju",
          proofDataUrl: VALID_PNG_DATA_URL,
        }),
      );
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await POST(
      makeRequest({
        paymentId: "pay-1",
        senderBank: "BCA",
        senderAccountName: "Toko Maju",
        proofDataUrl: VALID_PNG_DATA_URL,
      }),
    );
    expect(blockedRes.status).toBe(429);
  });
});
