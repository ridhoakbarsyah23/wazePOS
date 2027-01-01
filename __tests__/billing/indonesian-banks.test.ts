import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  EWALLET_OPTIONS,
  FALLBACK_INDONESIAN_BANKS,
  normalizeOpenSourceBanks,
} from "@/shared/billing/indonesian-banks";
import {
  getIndonesianBanks,
  resetBanksProxyCache,
} from "@/server/billing/indonesian-banks-service";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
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

import { GET } from "@/app/api/billing/banks/route";

describe("daftar bank Indonesia & proxy /api/billing/banks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetBanksProxyCache();
    mocks.getSession.mockResolvedValue({ user: { id: "owner-1" } });
  });

  it("menormalisasi data mentah API open-source: prioritas bank populer, e-wallet, dan bank lainnya A-Z", () => {
    const result = normalizeOpenSourceBanks([
      { sandi_bic: "SYACIDJ1", code: "116", name_singkat: "BANK ACEH", name: "BANK ACEH SYARIAH" },
      { sandi_bic: "CENAIDJA", code: "014", name_singkat: "BCA", name: "BANK CENTRAL ASIA Tbk." },
      { sandi_bic: "BMRIIDJA", code: "008", name_singkat: "BANK MANDIRI", name: "BANK MANDIRI (PERSERO) TBK" },
      { sandi_bic: "JAGOIDJA", code: "542", name_singkat: "BANK JAGO", name: "BANK JAGO Tbk" },
      { sandi_bic: "JAGOSYAR", code: "542", name_singkat: "BANK JAGO UUS", name: "BANK JAGO TBK UNIT USAHA SYARIAH" },
      { sandi_bic: "INVALID", code: "", name_singkat: "", name: "" },
    ]);

    // Urutan: 3 popular (BCA -> Mandiri -> Jago), 5 e-wallet, 2 lainnya (BANK ACEH, BANK JAGO UUS)
    expect(result[0]).toMatchObject({ code: "014", name: "BCA", category: "popular" });
    expect(result[1]).toMatchObject({ code: "008", name: "Bank Mandiri", category: "popular" });
    expect(result[2]).toMatchObject({ code: "542", name: "Bank Jago", category: "popular" });
    expect(result.slice(3, 3 + EWALLET_OPTIONS.length).map((item) => item.name)).toEqual(
      EWALLET_OPTIONS.map((item) => item.name),
    );
    expect(result.find((item) => item.name === "BANK JAGO UUS")?.category).toBe("bank");
    expect(result.every((item) => item.name.length <= 60)).toBe(true);
  });

  it("mengambil dari API open-source dan menggunakan cache pada panggilan berikutnya", async () => {
    const fetcher = vi.fn(async () =>
      new Response(
        JSON.stringify([
          { sandi_bic: "CENAIDJA", code: "014", name_singkat: "BCA", name: "BANK CENTRAL ASIA Tbk." },
          { sandi_bic: "BRINIDJA", code: "002", name_singkat: "BRI", name: "BANK RAKYAT INDONESIA (PERSERO)" },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    const first = await getIndonesianBanks({ fetcher });
    const second = await getIndonesianBanks({ fetcher });

    expect(first.source).toBe("open_source_api");
    expect(first.banks[0]?.name).toBe("BCA");
    expect(second.source).toBe("open_source_api");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("mengembalikan fallback lokal ketika API open-source gagal atau timeout", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("Network timeout");
    }) as unknown as typeof fetch;

    const result = await getIndonesianBanks({ fetcher });
    expect(result.source).toBe("fallback");
    expect(result.banks).toEqual(FALLBACK_INDONESIAN_BANKS);
  });

  it("menolak GET /api/billing/banks tanpa sesi login (401)", async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await GET();
    expect(response.status).toBe(401);
  });
});
