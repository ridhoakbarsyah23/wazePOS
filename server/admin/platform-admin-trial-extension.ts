import "server-only";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { business, subscription } from "@/db/schema";
import { recordPlatformAdminAudit } from "@/server/admin/platform-admin-audit";
import { TRIAL_MAX_TOTAL_DAYS } from "@/shared/billing/plans";

const DAY_MS = 86_400_000;

export const extendTrialSchema = z.object({
  extendDays: z.coerce
    .number({ error: "Jumlah hari tambahan harus berupa angka." })
    .int("Jumlah hari tambahan harus bilangan bulat.")
    .min(1, "Perpanjangan minimal 1 hari.")
    .max(TRIAL_MAX_TOTAL_DAYS, `Perpanjangan tidak boleh melebihi ${TRIAL_MAX_TOTAL_DAYS} hari.`),
  reason: z
    .string({ error: "Alasan perpanjangan wajib diisi." })
    .trim()
    .min(5, "Alasan perpanjangan minimal 5 karakter.")
    .max(300, "Alasan perpanjangan maksimal 300 karakter."),
});

export type ExtendTrialInput = z.infer<typeof extendTrialSchema>;

export type ExtendBusinessTrialResult =
  | {
      ok: true;
      trialStartedAt: Date;
      previousTrialEndsAt: Date;
      trialEndsAt: Date;
      totalTrialDays: number;
      remainingExtendableDays: number;
    }
  | {
      ok: false;
      status: number;
      message: string;
    };

export function calculateTrialExtensionWindow(input: {
  trialStartedAt: Date;
  trialEndsAt: Date;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const maxTrialEndsAt = new Date(input.trialStartedAt.getTime() + TRIAL_MAX_TOTAL_DAYS * DAY_MS);
  const baseDate = input.trialEndsAt.getTime() > now.getTime() ? input.trialEndsAt : now;
  const maxExtendableDays = Math.max(
    0,
    Math.floor((maxTrialEndsAt.getTime() - baseDate.getTime()) / DAY_MS),
  );
  const currentTotalDays = Math.max(
    0,
    Math.ceil((input.trialEndsAt.getTime() - input.trialStartedAt.getTime()) / DAY_MS),
  );

  return {
    maxTrialEndsAt,
    baseDate,
    maxExtendableDays,
    currentTotalDays,
  };
}

/**
 * Memperpanjang masa uji coba bisnis aktif oleh Dashboard Admin hingga total
 * maksimal `TRIAL_MAX_TOTAL_DAYS` (30 hari) sejak tanggal mulai uji coba.
 */
export async function extendBusinessTrial(
  input: {
    businessId: string;
    extendDays: number;
    reason: string;
    now?: Date;
  },
  actor: { id: string; email: string; name?: string | null },
): Promise<ExtendBusinessTrialResult> {
  const now = input.now ?? new Date();

  const [row] = await db
    .select({
      businessId: business.id,
      businessName: business.name,
      onboardingCompleted: business.onboardingCompleted,
      subscriptionId: subscription.id,
      status: subscription.status,
      trialStartedAt: subscription.trialStartedAt,
      trialEndsAt: subscription.trialEndsAt,
      trialReminder3dSentAt: subscription.trialReminder3dSentAt,
      createdAt: subscription.createdAt,
    })
    .from(business)
    .leftJoin(subscription, eq(subscription.businessId, business.id))
    .where(eq(business.id, input.businessId))
    .limit(1);

  if (!row) {
    return { ok: false, status: 404, message: "Usaha tidak ditemukan." };
  }

  if (!row.onboardingCompleted) {
    return {
      ok: false,
      status: 409,
      message: "Perpanjangan uji coba hanya berlaku untuk pengguna aktif yang telah menyelesaikan onboarding.",
    };
  }

  if (!row.subscriptionId || !row.trialEndsAt) {
    return { ok: false, status: 404, message: "Subscription usaha tidak ditemukan." };
  }

  if (row.status !== "trialing") {
    return {
      ok: false,
      status: 409,
      message: "Perpanjangan uji coba hanya dapat dilakukan untuk akun berstatus trial.",
    };
  }

  const trialStartedAt = row.trialStartedAt ?? row.createdAt ?? now;
  const previousTrialEndsAt = row.trialEndsAt;
  const window = calculateTrialExtensionWindow({
    trialStartedAt,
    trialEndsAt: previousTrialEndsAt,
    now,
  });

  if (window.maxExtendableDays <= 0) {
    return {
      ok: false,
      status: 409,
      message: `Masa uji coba sudah mencapai batas maksimal total ${TRIAL_MAX_TOTAL_DAYS} hari.`,
    };
  }

  if (input.extendDays > window.maxExtendableDays) {
    return {
      ok: false,
      status: 422,
      message: `Perpanjangan melebihi batas total ${TRIAL_MAX_TOTAL_DAYS} hari sejak awal uji coba. Maksimal tambahan saat ini: ${window.maxExtendableDays} hari.`,
    };
  }

  const newTrialEndsAt = new Date(window.baseDate.getTime() + input.extendDays * DAY_MS);
  const reset3dReminder = newTrialEndsAt.getTime() > now.getTime() + DAY_MS;

  const [updated] = await db
    .update(subscription)
    .set({
      trialEndsAt: newTrialEndsAt,
      trialReminder3dSentAt: reset3dReminder ? null : row.trialReminder3dSentAt,
      trialReminder1dSentAt: null,
      trialReminderSentAt: null,
      updatedAt: now,
    })
    .where(
      and(
        eq(subscription.id, row.subscriptionId),
        eq(subscription.businessId, row.businessId),
        eq(subscription.status, "trialing"),
      ),
    )
    .returning({ id: subscription.id, trialEndsAt: subscription.trialEndsAt });

  if (!updated) {
    return {
      ok: false,
      status: 409,
      message: "Status langganan berubah. Muat ulang detail usaha lalu coba lagi.",
    };
  }

  const totalTrialDays = Math.ceil(
    (newTrialEndsAt.getTime() - trialStartedAt.getTime()) / DAY_MS,
  );
  const remainingExtendableDays = Math.max(
    0,
    Math.floor((window.maxTrialEndsAt.getTime() - newTrialEndsAt.getTime()) / DAY_MS),
  );

  await recordPlatformAdminAudit({
    action: "trial_extended",
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorName: actor.name ?? null,
    businessId: row.businessId,
    entityType: "subscription",
    entityId: row.subscriptionId,
    metadata: {
      extendDays: input.extendDays,
      totalTrialDays,
      previousTrialEndsAt: previousTrialEndsAt.toISOString(),
      newTrialEndsAt: newTrialEndsAt.toISOString(),
      reason: input.reason,
    },
  });

  return {
    ok: true,
    trialStartedAt,
    previousTrialEndsAt,
    trialEndsAt: newTrialEndsAt,
    totalTrialDays,
    remainingExtendableDays,
  };
}
