import "server-only";

import { NextResponse } from "next/server";
import { getSubscriptionStatusDetails, type SubscriptionData } from "@/shared/billing/plans";

/**
 * Mengembalikan respons 403 `SUBSCRIPTION_EXPIRED` jika masa trial atau
 * langganan bisnis telah berakhir, atau `null` bila masih aktif.
 */
export function requireActiveSubscriptionResponse(
  subscription: SubscriptionData,
): NextResponse | null {
  const details = getSubscriptionStatusDetails(subscription);
  if (details.isValid) return null;

  return NextResponse.json(
    { message: details.message, code: "SUBSCRIPTION_EXPIRED" },
    { status: 403 },
  );
}
