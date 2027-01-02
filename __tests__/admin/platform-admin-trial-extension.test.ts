import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getPlatformAdminRequestSession: vi.fn(),
  recordPlatformAdminAudit: vi.fn(),
  select: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/server/admin/platform-admin-api", () => ({
  getPlatformAdminRequestSession: mocks.getPlatformAdminRequestSession,
}));

vi.mock("@/server/admin/platform-admin-audit", () => ({
  recordPlatformAdminAudit: mocks.recordPlatformAdminAudit,
}));

vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
    update: mocks.update,
  },
}));

import {
  calculateTrialExtensionWindow,
  extendBusinessTrial,
} from "@/server/admin/platform-admin-trial-extension";
import { POST } from "@/app/api/admin/businesses/[businessId]/trial-extend/route";

const DAY_MS = 86_400_000;
const actor = { id: "admin-1", email: "admin@wazepos.com", name: "Platform Admin" };

function selectRowChain(rows: unknown[]) {
  const chain = {
    from: vi.fn(() => chain),
    leftJoin: vi.fn(() => chain),
    where: vi.fn(() => chain),
    limit: vi.fn(async () => rows),
  };
  return chain;
}

function updateRowChain(rows: unknown[]) {
  const chain = {
    set: vi.fn(() => chain),
    where: vi.fn(() => chain),
    returning: vi.fn(async () => rows),
  };
  return chain;
}

describe("perpanjangan trial oleh admin (maks. total 30 hari)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getPlatformAdminRequestSession.mockResolvedValue({
      session: { user: actor },
      allowed: true,
    });
  });

  it("menghitung jendela sisa perpanjangan maksimal 16 hari untuk trial standar 14 hari", () => {
    const start = new Date("2027-01-01T00:00:00.000Z");
    const end = new Date(start.getTime() + 14 * DAY_MS);
    const now = new Date(start.getTime() + 5 * DAY_MS);

    const window = calculateTrialExtensionWindow({
      trialStartedAt: start,
      trialEndsAt: end,
      now,
    });

    expect(window.currentTotalDays).toBe(14);
    expect(window.maxExtendableDays).toBe(16);
  });

  it("memperpanjang trial pengguna aktif dalam batas 30 hari dan mencatat audit log", async () => {
    const start = new Date("2027-01-01T00:00:00.000Z");
    const end = new Date(start.getTime() + 14 * DAY_MS);
    const now = new Date(start.getTime() + 10 * DAY_MS);
    const expectedNewEnd = new Date(end.getTime() + 16 * DAY_MS);

    mocks.select.mockReturnValueOnce(
      selectRowChain([
        {
          businessId: "biz-1",
          businessName: "Toko Maju",
          onboardingCompleted: true,
          subscriptionId: "sub-1",
          status: "trialing",
          trialStartedAt: start,
          trialEndsAt: end,
          trialReminder3dSentAt: null,
          createdAt: start,
        },
      ]),
    );
    const updateChain = updateRowChain([{ id: "sub-1", trialEndsAt: expectedNewEnd }]);
    mocks.update.mockReturnValueOnce(updateChain);

    const result = await extendBusinessTrial(
      { businessId: "biz-1", extendDays: 16, reason: "Pengguna aktif sedang migrasi data produk", now },
      actor,
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.totalTrialDays).toBe(30);
      expect(result.remainingExtendableDays).toBe(0);
      expect(result.trialEndsAt.toISOString()).toBe(expectedNewEnd.toISOString());
    }
    expect(mocks.recordPlatformAdminAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "trial_extended",
        entityType: "subscription",
        entityId: "sub-1",
        businessId: "biz-1",
      }),
    );
  });

  it("menolak perpanjangan yang melebihi total 30 hari dari awal trial (422)", async () => {
    const start = new Date("2027-01-01T00:00:00.000Z");
    const end = new Date(start.getTime() + 14 * DAY_MS);
    const now = new Date(start.getTime() + 10 * DAY_MS);

    mocks.select.mockReturnValueOnce(
      selectRowChain([
        {
          businessId: "biz-1",
          businessName: "Toko Maju",
          onboardingCompleted: true,
          subscriptionId: "sub-1",
          status: "trialing",
          trialStartedAt: start,
          trialEndsAt: end,
          trialReminder3dSentAt: null,
          createdAt: start,
        },
      ]),
    );

    const result = await extendBusinessTrial(
      { businessId: "biz-1", extendDays: 17, reason: "Minta tambah 17 hari lagi", now },
      actor,
    );

    expect(result).toMatchObject({ ok: false, status: 422 });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.recordPlatformAdminAudit).not.toHaveBeenCalled();
  });

  it("menolak perpanjangan untuk bisnis non-trial atau belum onboarding (409)", async () => {
    const start = new Date("2027-01-01T00:00:00.000Z");
    const end = new Date(start.getTime() + 14 * DAY_MS);

    mocks.select.mockReturnValueOnce(
      selectRowChain([
        {
          businessId: "biz-active",
          businessName: "Toko Aktif",
          onboardingCompleted: true,
          subscriptionId: "sub-active",
          status: "active",
          trialStartedAt: start,
          trialEndsAt: end,
          trialReminder3dSentAt: null,
          createdAt: start,
        },
      ]),
    );

    const activeRes = await extendBusinessTrial(
      { businessId: "biz-active", extendDays: 7, reason: "Sudah aktif tapi coba perpanjang" },
      actor,
    );
    expect(activeRes).toMatchObject({ ok: false, status: 409 });

    mocks.select.mockReturnValueOnce(
      selectRowChain([
        {
          businessId: "biz-inactive",
          businessName: "Toko Belum Selesai",
          onboardingCompleted: false,
          subscriptionId: "sub-inactive",
          status: "trialing",
          trialStartedAt: start,
          trialEndsAt: end,
          trialReminder3dSentAt: null,
          createdAt: start,
        },
      ]),
    );

    const inactiveRes = await extendBusinessTrial(
      { businessId: "biz-inactive", extendDays: 7, reason: "Belum onboarding" },
      actor,
    );
    expect(inactiveRes).toMatchObject({ ok: false, status: 409 });
  });

  it("route POST menolak non-admin (403) dan alasan terlalu pendek (422)", async () => {
    mocks.getPlatformAdminRequestSession.mockResolvedValueOnce({
      session: { user: actor },
      allowed: false,
    });
    const forbidden = await POST(
      new Request("https://wazepos.com/api/admin/businesses/biz-1/trial-extend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extendDays: 7, reason: "Pengguna aktif" }),
      }),
      { params: Promise.resolve({ businessId: "biz-1" }) },
    );
    expect(forbidden.status).toBe(403);

    const invalid = await POST(
      new Request("https://wazepos.com/api/admin/businesses/biz-1/trial-extend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extendDays: 7, reason: "ok" }),
      }),
      { params: Promise.resolve({ businessId: "biz-1" }) },
    );
    expect(invalid.status).toBe(422);
  });
});
