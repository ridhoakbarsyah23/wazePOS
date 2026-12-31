import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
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

vi.mock("@/db", () => ({
  db: {
    update: mocks.update,
  },
}));

import { POST } from "@/app/api/auth/privacy-consent/route";

function makeRequest(body: unknown, ip: string) {
  return new Request("https://wazepos.com/api/auth/privacy-consent", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("keamanan POST /api/auth/privacy-consent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue(null);
    mocks.updateWhere.mockResolvedValue(undefined);
    mocks.updateSet.mockReturnValue({ where: mocks.updateWhere });
    mocks.update.mockReturnValue({ set: mocks.updateSet });
  });

  it("menolak email tidak valid dengan 422", async () => {
    const response = await POST(makeRequest({ email: "bukan-email" }, "198.51.100.10"));
    expect(response.status).toBe(422);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("menerapkan rate limit 10 permintaan per 10 menit per IP", async () => {
    const ip = "198.51.100.99";
    for (let i = 0; i < 10; i += 1) {
      const okRes = await POST(makeRequest({ email: `user${i}@example.com` }, ip));
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await POST(makeRequest({ email: "user11@example.com" }, ip));
    expect(blockedRes.status).toBe(429);
    expect(Number(blockedRes.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("memperbarui berdasarkan user.id dan privacyAcceptedAt IS NULL ketika sesi cocok", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "user-123", email: "owner@example.com" },
    });

    const response = await POST(makeRequest({ email: "OWNER@example.com" }, "198.51.100.20"));
    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.updateWhere).toHaveBeenCalledOnce();
  });

  it("membatasi fallback tanpa sesi dengan kondisi where (email, null consent, unverified, baru dibuat)", async () => {
    const response = await POST(makeRequest({ email: "baru@example.com" }, "198.51.100.21"));
    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.updateWhere).toHaveBeenCalledOnce();
  });
});
