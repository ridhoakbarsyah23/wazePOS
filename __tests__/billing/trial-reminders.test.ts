import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  select: vi.fn(),
  update: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock("@/db", () => ({
  db: {
    transaction: mocks.transaction,
    select: mocks.select,
    update: mocks.update,
  },
}));

vi.mock("@/server/email/trial-ending-email", () => ({
  getUpgradeUrl: vi.fn(() => "https://pos.example.com/subscription"),
  sendTrialEndingEmail: mocks.sendEmail,
}));

import {
  findTrialRemindersDue,
  sendTrialReminders,
} from "@/server/billing/trial-reminders";

function selectChain(rows: unknown[]) {
  const chain = {
    from: vi.fn(() => chain),
    innerJoin: vi.fn(() => chain),
    where: vi.fn(() => chain),
    then: (onFulfilled: (value: unknown[]) => unknown) => Promise.resolve(rows).then(onFulfilled),
  };
  return chain;
}

function updateChain(returningRows: unknown[] = []) {
  const chain = {
    set: vi.fn(() => chain),
    where: vi.fn(() => chain),
    returning: vi.fn(async () => returningRows),
  };
  return chain;
}

const due3dRow = {
  businessId: "business-3d",
  businessName: "Kedai Kopi Pagi",
  trialEndsAt: new Date("2026-10-01T01:00:00.000Z"),
  ownerEmail: "kopi@example.com",
  ownerName: "Owner Kopi",
};

const due1dRow = {
  businessId: "business-1",
  businessName: "Toko Makmur",
  trialEndsAt: new Date("2026-09-29T03:00:00.000Z"),
  ownerEmail: "owner@example.com",
  ownerName: "Owner",
};

describe("pencarian langganan yang jatuh tempo pengingat H-3 dan H-1", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("membatasi query ke jendela H-3 (>24 jam dan <=72 jam) dan H-1 (>0 dan <=24 jam)", async () => {
    const chain3d = selectChain([]);
    const chain1d = selectChain([]);
    mocks.select.mockReturnValueOnce(chain3d).mockReturnValueOnce(chain1d);

    const now = new Date("2026-09-28T02:00:00.000Z");
    await findTrialRemindersDue(now);

    const condition3d = vi.mocked(chain3d.where).mock.calls[0] as unknown as [
      Parameters<PgDialect["sqlToQuery"]>[0],
    ];
    const query3d = new PgDialect().sqlToQuery(condition3d[0]);
    expect(query3d.sql).toContain('"subscription"."status" =');
    expect(query3d.sql).toContain('"subscription"."trial_reminder_3d_sent_at" is null');
    expect(query3d.sql).toContain('"subscription"."trial_reminder_1d_sent_at" is null');
    expect(query3d.params).toEqual([
      "trialing",
      "2026-09-29T02:00:00.000Z",
      "2026-10-01T02:00:00.000Z",
    ]);

    const condition1d = vi.mocked(chain1d.where).mock.calls[0] as unknown as [
      Parameters<PgDialect["sqlToQuery"]>[0],
    ];
    const query1d = new PgDialect().sqlToQuery(condition1d[0]);
    expect(query1d.sql).toContain('"subscription"."status" =');
    expect(query1d.sql).toContain('"subscription"."trial_reminder_1d_sent_at" is null');
    expect(query1d.params).toEqual([
      "trialing",
      "2026-09-28T02:00:00.000Z",
      "2026-09-29T02:00:00.000Z",
    ]);
  });

  it("menggabungkan penerima H-3 dan H-1 dengan label stage masing-masing", async () => {
    mocks.select
      .mockReturnValueOnce(selectChain([due3dRow]))
      .mockReturnValueOnce(selectChain([due1dRow]));

    const recipients = await findTrialRemindersDue();

    expect(recipients).toEqual([
      { ...due3dRow, stage: "3d" },
      { ...due1dRow, stage: "1d" },
    ]);
  });

  it("mengembalikan array kosong bila tidak ada yang jatuh tempo", async () => {
    mocks.select
      .mockReturnValueOnce(selectChain([]))
      .mockReturnValueOnce(selectChain([]));

    await expect(findTrialRemindersDue()).resolves.toEqual([]);
  });
});

describe("pengiriman pengingat trial H-3 dan H-1", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.mockImplementation(async (callback) => callback({ update: mocks.update }));
  });

  it("mengklaim dan mengirim pengingat H-3 dan H-1 dengan idempotency key berbeda", async () => {
    mocks.select
      .mockReturnValueOnce(selectChain([due3dRow]))
      .mockReturnValueOnce(selectChain([due1dRow]));
    const claim3d = updateChain([{ id: "sub-3d" }]);
    const claim1d = updateChain([{ id: "sub-1d" }]);
    mocks.update.mockReturnValueOnce(claim3d).mockReturnValueOnce(claim1d);
    mocks.sendEmail
      .mockResolvedValueOnce({ messageId: "email-3d" })
      .mockResolvedValueOnce({ messageId: "email-1d" });

    const result = await sendTrialReminders({ now: new Date("2026-09-28T02:00:00.000Z") });

    expect(result).toEqual({
      sent: 2,
      failed: 0,
      skipped: 0,
      messages: [
        {
          businessId: "business-3d",
          trialEndsAt: "2026-10-01T01:00:00.000Z",
          stage: "3d",
          messageId: "email-3d",
        },
        {
          businessId: "business-1",
          trialEndsAt: "2026-09-29T03:00:00.000Z",
          stage: "1d",
          messageId: "email-1d",
        },
      ],
      failures: [],
    });
    expect(mocks.sendEmail).toHaveBeenCalledTimes(2);
    expect(mocks.sendEmail.mock.calls[0]?.[0]).toMatchObject({
      recipient: "kopi@example.com",
      reminderStage: "3d",
      idempotencyKey: "trial-ending/3d/sub-3d/2026-10-01T01:00:00.000Z",
    });
    expect(mocks.sendEmail.mock.calls[1]?.[0]).toMatchObject({
      recipient: "owner@example.com",
      reminderStage: "1d",
      idempotencyKey: "trial-ending/1d/sub-1d/2026-09-29T03:00:00.000Z",
    });
  });

  it("meneruskan kegagalan ke transaksi untuk rollback dan menghitung gagal", async () => {
    mocks.select
      .mockReturnValueOnce(selectChain([]))
      .mockReturnValueOnce(selectChain([due1dRow]));
    const claim = updateChain([{ id: "subscription-1" }]);
    mocks.update.mockReturnValue(claim);
    mocks.sendEmail.mockRejectedValue(new Error("Resend down"));

    const result = await sendTrialReminders();

    expect(result).toEqual({
      sent: 0,
      failed: 1,
      skipped: 0,
      messages: [],
      failures: [
        {
          businessId: "business-1",
          trialEndsAt: "2026-09-29T03:00:00.000Z",
          stage: "1d",
          reason: "EMAIL_SEND_FAILED",
        },
      ],
    });
    await expect(mocks.transaction.mock.results[0].value).rejects.toThrow("Resend down");
  });

  it("melewati penerima yang sudah diklaim eksekusi lain", async () => {
    mocks.select
      .mockReturnValueOnce(selectChain([]))
      .mockReturnValueOnce(selectChain([due1dRow]));
    const claim = updateChain([]);
    mocks.update.mockReturnValue(claim);

    const result = await sendTrialReminders();

    expect(result).toEqual({ sent: 0, failed: 0, skipped: 1, messages: [], failures: [] });
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });
});
