import "server-only";

import { like } from "drizzle-orm";
import { db } from "@/db";
import { subscriptionPayment } from "@/db/schema";
import { dateKeyInJakarta } from "@/server/pos/reporting";
import {
  normalizeBillingCycle,
  normalizeOutletCount,
  type BillingCycle,
  type PlanId,
} from "@/shared/billing/plans";

export type SubscriptionOrderProvider = "bank_transfer" | "midtrans";

const MAX_ORDER_ID_ATTEMPTS = 5;

/**
 * Mengambil kunci tanggal `YYYYMMDD` berdasarkan zona waktu WIB (`Asia/Jakarta`),
 * contoh: `2027-01-01` -> `20270101`.
 */
export function subscriptionOrderDateKey(now: Date = new Date()): string {
  return dateKeyInJakarta(now).replace(/-/g, "");
}

/** Prefix nomor order harian per metode pembayaran. */
export function subscriptionOrderPrefix(
  provider: SubscriptionOrderProvider,
  dateKey: string,
): string {
  return provider === "midtrans" ? `WZP-MT-${dateKey}-` : `WZP-${dateKey}-`;
}

/**
 * Membentuk nomor order sequential harian:
 * - Transfer bank: `WZP-YYYYMMDD-0001`
 * - Midtrans: `WZP-MT-YYYYMMDD-0001`
 */
export function formatSubscriptionOrderId(
  provider: SubscriptionOrderProvider,
  dateKey: string,
  sequence: number,
): string {
  const safeSequence = Math.max(1, Math.trunc(sequence));
  return `${subscriptionOrderPrefix(provider, dateKey)}${String(safeSequence).padStart(4, "0")}`;
}

/**
 * Mencari nomor urut tertinggi dari daftar order ID ber-prefix sama,
 * mengabaikan format lama (timestamp + hex) agar migrasi mulus.
 */
export function extractMaxOrderSequence(
  existingOrderIds: readonly string[],
  prefix: string,
): number {
  let maxSequence = 0;
  for (const orderId of existingOrderIds) {
    if (!orderId.startsWith(prefix)) continue;
    const suffix = orderId.slice(prefix.length);
    if (!/^\d+$/.test(suffix)) continue;
    const parsed = Number.parseInt(suffix, 10);
    if (Number.isSafeInteger(parsed) && parsed > maxSequence) {
      maxSequence = parsed;
    }
  }
  return maxSequence;
}

function isOrderIdUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as {
    code?: unknown;
    constraint?: unknown;
    constraint_name?: unknown;
    message?: unknown;
    cause?: unknown;
  };
  const cause =
    candidate.cause && typeof candidate.cause === "object"
      ? (candidate.cause as {
          code?: unknown;
          constraint?: unknown;
          constraint_name?: unknown;
          message?: unknown;
        })
      : null;

  const code = candidate.code ?? cause?.code;
  if (code !== "23505") return false;

  const constraint = String(
    candidate.constraint ??
      candidate.constraint_name ??
      cause?.constraint ??
      cause?.constraint_name ??
      candidate.message ??
      cause?.message ??
      "",
  );
  return constraint.includes("subscription_payment_order_id_idx");
}

/**
 * Menyisipkan baris `subscription_payment` berstatus `pending` dengan nomor order
 * sequential harian (`WZP-YYYYMMDD-0001` / `WZP-MT-YYYYMMDD-0001`).
 *
 * Memanfaatkan unique index `subscription_payment_order_id_idx` + retry otomatis
 * bila terjadi bentrokan bersamaan, tanpa memerlukan migrasi tabel counter baru.
 */
export async function insertPendingSubscriptionPayment(input: {
  id: string;
  businessId: string;
  subscriptionId: string;
  plan: PlanId;
  billingCycle?: BillingCycle;
  outletCount?: number;
  amount: number;
  provider: SubscriptionOrderProvider;
  now?: Date;
}): Promise<{ orderId: string }> {
  const dateKey = subscriptionOrderDateKey(input.now ?? new Date());
  const prefix = subscriptionOrderPrefix(input.provider, dateKey);
  const billingCycle = normalizeBillingCycle(input.billingCycle);
  const outletCount = normalizeOutletCount(input.plan, input.outletCount ?? 1);

  for (let attempt = 0; attempt < MAX_ORDER_ID_ATTEMPTS; attempt += 1) {
    const existingRows = await db
      .select({ providerOrderId: subscriptionPayment.providerOrderId })
      .from(subscriptionPayment)
      .where(like(subscriptionPayment.providerOrderId, `${prefix}%`));

    const nextSequence =
      extractMaxOrderSequence(
        existingRows.map((row) => row.providerOrderId),
        prefix,
      ) + 1;
    const orderId = formatSubscriptionOrderId(input.provider, dateKey, nextSequence);

    try {
      await db.insert(subscriptionPayment).values({
        id: input.id,
        businessId: input.businessId,
        subscriptionId: input.subscriptionId,
        plan: input.plan,
        billingCycle,
        outletCount,
        amount: input.amount,
        provider: input.provider,
        providerOrderId: orderId,
        status: "pending",
      });
      return { orderId };
    } catch (error) {
      if (isOrderIdUniqueViolation(error) && attempt < MAX_ORDER_ID_ATTEMPTS - 1) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Gagal menghasilkan nomor order unik setelah beberapa percobaan.");
}
