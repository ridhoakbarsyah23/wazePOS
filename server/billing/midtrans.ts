import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import {
  normalizeBillingCycle,
  normalizeOutletCount,
  plans,
  type BillingCycle,
  type PlanId,
} from "@/shared/billing/plans";

export type MidtransConfig = {
  serverKey: string;
  clientKey: string;
  isProduction: boolean;
  snapBaseUrl: string;
  apiBaseUrl: string;
};

export type MidtransSnapTransactionInput = {
  orderId: string;
  plan: PlanId;
  billingCycle?: BillingCycle;
  outletCount?: number;
  amount: number;
  customerName: string;
  customerEmail: string;
  siteUrl: string;
};

export type MidtransSnapTransactionResult = {
  token: string;
  redirectUrl: string;
};

export type MidtransTransactionStatusResult =
  | { found: false }
  | {
      found: true;
      orderId: string;
      statusCode: string;
      grossAmount: string;
      transactionStatus: string;
      fraudStatus: string | null;
      paymentType: string | null;
      settlementTime: string | null;
    };

export type MappedPaymentStatus = "pending" | "paid" | "failed" | "expired" | "refunded";

type MidtransFetchOptions = {
  config?: MidtransConfig;
  fetcher?: typeof fetch;
};

const ALLOWED_REDIRECT_ORIGINS = new Set([
  "https://app.midtrans.com",
  "https://app.sandbox.midtrans.com",
]);

function readEnv(environment: Record<string, string | undefined>, key: string): string {
  return environment[key]?.trim() ?? "";
}

export function isMidtransProduction(
  environment: Record<string, string | undefined> = process.env,
): boolean {
  const raw = readEnv(environment, "MIDTRANS_IS_PRODUCTION").toLowerCase();
  if (raw === "true" || raw === "1") return true;
  if (raw === "false" || raw === "0") return false;
  // Bila tidak diisi eksplisit, deteksi dari prefix key resmi Midtrans
  // (`SB-Mid-server-...` = Sandbox, `Mid-server-...` = Production).
  const serverKey = readEnv(environment, "MIDTRANS_SERVER_KEY");
  return serverKey.startsWith("Mid-server-");
}

export function getMidtransConfig(
  environment: Record<string, string | undefined> = process.env,
): MidtransConfig | null {
  const serverKey = readEnv(environment, "MIDTRANS_SERVER_KEY");
  if (!serverKey) return null;

  const isProduction = isMidtransProduction(environment);
  return {
    serverKey,
    clientKey: readEnv(environment, "MIDTRANS_CLIENT_KEY"),
    isProduction,
    snapBaseUrl: isProduction
      ? "https://app.midtrans.com"
      : "https://app.sandbox.midtrans.com",
    apiBaseUrl: isProduction
      ? "https://api.midtrans.com"
      : "https://api.sandbox.midtrans.com",
  };
}

export function isMidtransConfigured(
  environment: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(getMidtransConfig(environment));
}

function buildBasicAuthHeader(serverKey: string): string {
  return `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
}

function normalizeSiteUrl(siteUrl: string): string {
  return siteUrl.trim().replace(/\/+$/, "");
}

function isAllowedMidtransRedirectUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && ALLOWED_REDIRECT_ORIGINS.has(parsed.origin);
  } catch {
    return false;
  }
}

/**
 * Buat transaksi Midtrans Snap dan kembalikan `token` + `redirectUrl` halaman pembayaran resmi.
 */
export async function createMidtransSnapTransaction(
  input: MidtransSnapTransactionInput,
  options: MidtransFetchOptions = {},
): Promise<MidtransSnapTransactionResult> {
  const config = options.config ?? getMidtransConfig();
  if (!config) {
    throw new Error("Konfigurasi Midtrans belum lengkap.");
  }

  const fetcher = options.fetcher ?? fetch;
  const siteUrl = normalizeSiteUrl(input.siteUrl);
  const encodedOrderId = encodeURIComponent(input.orderId);
  const planName = plans[input.plan].name;
  const billingCycle = normalizeBillingCycle(input.billingCycle);
  const outletCount = normalizeOutletCount(input.plan, input.outletCount ?? 1);
  const cycleLabel = billingCycle === "monthly" ? "1 Bulan" : "1 Tahun";
  const outletLabel = input.plan === "bisnis" ? ` · ${outletCount} Gerai` : "";
  const itemName = `${planName}${outletLabel} (${cycleLabel})`.slice(0, 50);

  const response = await fetcher(`${config.snapBaseUrl}/snap/v1/transactions`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: buildBasicAuthHeader(config.serverKey),
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: input.orderId,
        gross_amount: input.amount,
      },
      item_details: [
        {
          id: `wazepos-${input.plan}`,
          price: input.amount,
          quantity: 1,
          name: itemName,
        },
      ],
      customer_details: {
        first_name: input.customerName.trim().slice(0, 60) || "Pemilik Usaha",
        email: input.customerEmail.trim(),
      },
      callbacks: {
        finish: `${siteUrl}/subscription?payment=finish&order_id=${encodedOrderId}`,
        error: `${siteUrl}/subscription?payment=error&order_id=${encodedOrderId}`,
        pending: `${siteUrl}/subscription?payment=pending&order_id=${encodedOrderId}`,
      },
      expiry: {
        unit: "hours",
        duration: 24,
      },
    }),
  });

  const payload = (await response.json().catch(() => null)) as {
    token?: unknown;
    redirect_url?: unknown;
    error_messages?: unknown;
  } | null;

  if (!response.ok) {
    const details = Array.isArray(payload?.error_messages)
      ? payload.error_messages.filter((item): item is string => typeof item === "string").join("; ")
      : "";
    throw new Error(
      `Midtrans Snap gagal (${response.status})${details ? `: ${details}` : "."}`,
    );
  }

  const token = typeof payload?.token === "string" ? payload.token.trim() : "";
  const redirectUrl = typeof payload?.redirect_url === "string" ? payload.redirect_url.trim() : "";
  if (!token || !redirectUrl || !isAllowedMidtransRedirectUrl(redirectUrl)) {
    throw new Error("Respons Midtrans Snap tidak valid.");
  }

  return { token, redirectUrl };
}

/**
 * Ambil status transaksi terbaru langsung dari Midtrans Core API (`/v2/{order_id}/status`).
 */
export async function getMidtransTransactionStatus(
  orderId: string,
  options: MidtransFetchOptions = {},
): Promise<MidtransTransactionStatusResult> {
  const config = options.config ?? getMidtransConfig();
  if (!config) {
    throw new Error("Konfigurasi Midtrans belum lengkap.");
  }

  const fetcher = options.fetcher ?? fetch;
  const response = await fetcher(
    `${config.apiBaseUrl}/v2/${encodeURIComponent(orderId)}/status`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: buildBasicAuthHeader(config.serverKey),
      },
    },
  );

  const payload = (await response.json().catch(() => null)) as {
    status_code?: unknown;
    order_id?: unknown;
    gross_amount?: unknown;
    transaction_status?: unknown;
    fraud_status?: unknown;
    payment_type?: unknown;
    settlement_time?: unknown;
  } | null;

  if (response.status === 404 || payload?.status_code === "404") {
    return { found: false };
  }

  if (!response.ok || typeof payload?.transaction_status !== "string") {
    throw new Error(`Gagal memeriksa status Midtrans (${response.status}).`);
  }

  return {
    found: true,
    orderId: typeof payload.order_id === "string" ? payload.order_id : orderId,
    statusCode: typeof payload.status_code === "string" ? payload.status_code : String(response.status),
    grossAmount: typeof payload.gross_amount === "string" ? payload.gross_amount : String(payload.gross_amount ?? ""),
    transactionStatus: payload.transaction_status,
    fraudStatus: typeof payload.fraud_status === "string" ? payload.fraud_status : null,
    paymentType: typeof payload.payment_type === "string" ? payload.payment_type : null,
    settlementTime: typeof payload.settlement_time === "string" ? payload.settlement_time : null,
  };
}

/**
 * Best-effort membatalkan transaksi Midtrans yang masih pending agar owner bisa membuat sesi baru.
 */
export async function cancelMidtransTransaction(
  orderId: string,
  options: MidtransFetchOptions = {},
): Promise<boolean> {
  const config = options.config ?? getMidtransConfig();
  if (!config) return false;

  const fetcher = options.fetcher ?? fetch;
  try {
    const response = await fetcher(
      `${config.apiBaseUrl}/v2/${encodeURIComponent(orderId)}/cancel`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: buildBasicAuthHeader(config.serverKey),
        },
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Verifikasi signature webhook Midtrans:
 * `SHA512(order_id + status_code + gross_amount + serverKey)`.
 */
export function verifyMidtransSignature(input: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
  serverKey: string;
}): boolean {
  const expected = createHash("sha512")
    .update(`${input.orderId}${input.statusCode}${input.grossAmount}${input.serverKey}`)
    .digest("hex");
  const received = input.signatureKey.trim().toLowerCase();

  const expectedBuffer = Buffer.from(expected, "utf8");
  const receivedBuffer = Buffer.from(received, "utf8");
  if (expectedBuffer.length !== receivedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, receivedBuffer);
}

/**
 * Petakan `transaction_status` + `fraud_status` dari Midtrans ke status internal wazePOS.
 */
export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string | null,
): MappedPaymentStatus | null {
  const status = transactionStatus.trim().toLowerCase();
  const fraud = fraudStatus?.trim().toLowerCase() ?? "";

  switch (status) {
    case "settlement":
      return "paid";
    case "capture":
      if (fraud === "challenge") return "pending";
      if (fraud === "deny") return "failed";
      return "paid";
    case "pending":
      return "pending";
    case "expire":
      return "expired";
    case "cancel":
    case "deny":
    case "failure":
      return "failed";
    case "refund":
    case "partial_refund":
    case "chargeback":
    case "partial_chargeback":
      return "refunded";
    default:
      return null;
  }
}

export function formatMidtransPaymentType(paymentType: string | null | undefined): string {
  if (!paymentType) return "Midtrans";
  const normalized = paymentType.trim().toLowerCase();
  const labels: Record<string, string> = {
    qris: "Midtrans · QRIS",
    gopay: "Midtrans · GoPay",
    shopeepay: "Midtrans · ShopeePay",
    bank_transfer: "Midtrans · Virtual Account",
    echannel: "Midtrans · Mandiri Bill",
    permata: "Midtrans · Permata VA",
    cstore: "Midtrans · Gerai Retail",
    credit_card: "Midtrans · Kartu Kredit/Debit",
    akulaku: "Midtrans · Akulaku",
    kredivo: "Midtrans · Kredivo",
  };
  return labels[normalized] ?? `Midtrans · ${paymentType}`;
}
