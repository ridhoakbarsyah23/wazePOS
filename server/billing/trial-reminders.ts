import "server-only";

import { and, eq, gt, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { business, businessMember, subscription, user } from "@/db/schema";
import {
  getUpgradeUrl,
  sendTrialEndingEmail,
  type TrialReminderStageKey,
} from "@/server/email/trial-ending-email";

const DAY_MS = 86_400_000;

export type TrialReminderRecipient = {
  businessId: string;
  businessName: string;
  trialEndsAt: Date;
  ownerEmail: string;
  ownerName: string | null;
  stage: TrialReminderStageKey;
};

export type TrialReminderFailure = {
  businessId: string;
  trialEndsAt: string;
  stage: TrialReminderStageKey;
  reason: string;
};

export type TrialReminderSentMessage = {
  businessId: string;
  trialEndsAt: string;
  stage: TrialReminderStageKey;
  messageId: string | null;
};

export type TrialReminderResult = {
  sent: number;
  failed: number;
  skipped: number;
  messages: TrialReminderSentMessage[];
  failures: TrialReminderFailure[];
};

function dueConditionsForStage(stage: TrialReminderStageKey, now: Date) {
  if (stage === "3d") {
    return and(
      eq(subscription.status, "trialing"),
      isNull(subscription.trialReminder3dSentAt),
      isNull(subscription.trialReminder1dSentAt),
      gt(subscription.trialEndsAt, new Date(now.getTime() + DAY_MS)),
      lte(subscription.trialEndsAt, new Date(now.getTime() + 3 * DAY_MS)),
    );
  }

  return and(
    eq(subscription.status, "trialing"),
    isNull(subscription.trialReminder1dSentAt),
    gt(subscription.trialEndsAt, now),
    lte(subscription.trialEndsAt, new Date(now.getTime() + DAY_MS)),
  );
}

function classifyReminderError(error: unknown) {
  if (!(error instanceof Error)) return "UNKNOWN_ERROR";
  const statusMatch = error.message.match(/status\s+(\d{3})/i);
  if (statusMatch?.[1]) return `EMAIL_STATUS_${statusMatch[1]}`;
  if (error.name === "TimeoutError" || error.message.toLowerCase().includes("timeout")) return "EMAIL_TIMEOUT";
  if (error.message.includes("Konfigurasi email")) return "EMAIL_CONFIG_MISSING";
  return "EMAIL_SEND_FAILED";
}

async function findStageRecipients(
  stage: TrialReminderStageKey,
  now: Date,
): Promise<TrialReminderRecipient[]> {
  const rows = await db
    .select({
      businessId: business.id,
      businessName: business.name,
      trialEndsAt: subscription.trialEndsAt,
      ownerEmail: user.email,
      ownerName: user.name,
    })
    .from(subscription)
    .innerJoin(business, eq(business.id, subscription.businessId))
    .innerJoin(
      businessMember,
      and(eq(businessMember.businessId, business.id), eq(businessMember.role, "owner")),
    )
    .innerJoin(user, eq(user.id, businessMember.userId))
    .where(dueConditionsForStage(stage, now));

  return rows.map((row) => ({
    businessId: row.businessId,
    businessName: row.businessName,
    trialEndsAt: row.trialEndsAt,
    ownerEmail: row.ownerEmail,
    ownerName: row.ownerName,
    stage,
  }));
}

/**
 * Cari langganan trial yang jatuh tempo pengingat H-3 (> 1 hari dan <= 3 hari)
 * atau H-1 (<= 24 jam) beserta email owner bisnisnya.
 */
export async function findTrialRemindersDue(now = new Date()): Promise<TrialReminderRecipient[]> {
  const [due3d, due1d] = await Promise.all([
    findStageRecipients("3d", now),
    findStageRecipients("1d", now),
  ]);
  return [...due3d, ...due1d];
}

/**
 * Kirim pengingat H-3 dan H-1 untuk semua penerima yang jatuh tempo, tandai
 * kolom pengingat yang sesuai secara atomik, dan ringkas hasilnya.
 */
export async function sendTrialReminders(
  options: { now?: Date } = {},
): Promise<TrialReminderResult> {
  const sentAt = options.now ?? new Date();
  const recipients = await findTrialRemindersDue(sentAt);
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  const messages: TrialReminderSentMessage[] = [];
  const failures: TrialReminderFailure[] = [];

  for (const recipient of recipients) {
    try {
      const delivered = await db.transaction(async (tx) => {
        const updatePayload =
          recipient.stage === "3d"
            ? { trialReminder3dSentAt: sentAt, updatedAt: sentAt }
            : { trialReminder1dSentAt: sentAt, trialReminderSentAt: sentAt, updatedAt: sentAt };

        // Update mengunci baris hingga transaksi selesai; kegagalan otomatis rollback.
        const claimed = await tx
          .update(subscription)
          .set(updatePayload)
          .where(
            and(
              eq(subscription.businessId, recipient.businessId),
              eq(subscription.trialEndsAt, recipient.trialEndsAt),
              dueConditionsForStage(recipient.stage, sentAt),
            ),
          )
          .returning({ id: subscription.id });

        if (claimed.length === 0) return false;

        const email = await sendTrialEndingEmail({
          recipient: recipient.ownerEmail,
          recipientName: recipient.ownerName,
          businessName: recipient.businessName,
          trialEndsAt: recipient.trialEndsAt,
          reminderStage: recipient.stage,
          upgradeUrl: getUpgradeUrl(),
          idempotencyKey: `trial-ending/${recipient.stage}/${claimed[0].id}/${recipient.trialEndsAt.toISOString()}`,
        });
        return { sent: true, messageId: email.messageId };
      });
      if (delivered) {
        sent += 1;
        messages.push({
          businessId: recipient.businessId,
          trialEndsAt: recipient.trialEndsAt.toISOString(),
          stage: recipient.stage,
          messageId: delivered.messageId,
        });
      } else {
        skipped += 1;
      }
    } catch (error) {
      failed += 1;
      failures.push({
        businessId: recipient.businessId,
        trialEndsAt: recipient.trialEndsAt.toISOString(),
        stage: recipient.stage,
        reason: classifyReminderError(error),
      });
    }
  }

  return { sent, failed, skipped, messages, failures };
}
