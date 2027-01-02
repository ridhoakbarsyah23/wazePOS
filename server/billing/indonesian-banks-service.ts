import "server-only";

import {
  FALLBACK_INDONESIAN_BANKS,
  INDONESIAN_BANKS_OPEN_SOURCE_URL,
  normalizeOpenSourceBanks,
  type BankOption,
} from "@/shared/billing/indonesian-banks";

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 4_000;

export type IndonesianBanksResult = {
  banks: BankOption[];
  source: "open_source_api" | "fallback";
  total: number;
};

let cachedBanks: {
  banks: BankOption[];
  source: "open_source_api" | "fallback";
  expiresAt: number;
} | null = null;

export function resetBanksProxyCache() {
  cachedBanks = null;
}

/**
 * Mengambil daftar bank Indonesia dari API open-source dengan cache 24 jam
 * di memori server dan fallback lokal agar form pembayaran tidak pernah gagal.
 */
export async function getIndonesianBanks(options?: {
  fetcher?: typeof fetch;
}): Promise<IndonesianBanksResult> {
  const now = Date.now();
  if (cachedBanks && cachedBanks.expiresAt > now) {
    return {
      banks: cachedBanks.banks,
      source: cachedBanks.source,
      total: cachedBanks.banks.length,
    };
  }

  const fetcher = options?.fetcher ?? fetch;
  try {
    const response = await fetcher(INDONESIAN_BANKS_OPEN_SOURCE_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: 86_400 },
    });

    if (response.ok) {
      const payload: unknown = await response.json();
      const normalized = normalizeOpenSourceBanks(payload);
      if (normalized.length > 0) {
        cachedBanks = {
          banks: normalized,
          source: "open_source_api",
          expiresAt: now + CACHE_TTL_MS,
        };
        return {
          banks: normalized,
          source: "open_source_api",
          total: normalized.length,
        };
      }
    }
  } catch (error) {
    console.warn(
      "[BANKS_API_FALLBACK]",
      error instanceof Error ? error.message : "Failed to fetch open-source bank list",
    );
  }

  return {
    banks: FALLBACK_INDONESIAN_BANKS,
    source: "fallback",
    total: FALLBACK_INDONESIAN_BANKS.length,
  };
}
