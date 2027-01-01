export type BankCategory = "popular" | "ewallet" | "bank";

export type BankOption = {
  id: string;
  code: string;
  /** Nama singkat bersih yang disimpan ke `senderBank` (maks 60 karakter). */
  name: string;
  /** Nama resmi bank untuk pencarian & keterangan tambahan. */
  fullName: string;
  category: BankCategory;
};

export const INDONESIAN_BANKS_OPEN_SOURCE_URL =
  "https://list-bank-indonesia.vercel.app/api/banks.json";

/** Urutan prioritas bank yang paling sering dipakai untuk transfer di Indonesia. */
const POPULAR_BANK_PRIORITY = new Map<string, number>(
  [
    "014", // BCA
    "008", // Bank Mandiri
    "002", // BRI
    "009", // Bank BNI
    "451", // Bank BSI
    "535", // SeaBank
    "542", // Bank Jago
    "501", // BCA Digital (blu)
    "022", // CIMB Niaga
    "013", // Bank Permata
    "011", // Bank Danamon
    "200", // BTN
    "490", // Bank Neo Commerce
    "028", // Bank OCBC NISP
    "016", // Bank Maybank Indonesia
    "019", // Bank Panin
    "426", // Bank Mega
    "567", // Allo Bank
  ].map((code, index) => [code, index]),
);

/** Label tampilan ramah pengguna untuk kode bank populer tertentu. */
const FRIENDLY_BANK_LABELS: Record<string, string> = {
  "014": "BCA",
  "008": "Bank Mandiri",
  "002": "BRI",
  "009": "Bank BNI",
  "451": "Bank BSI",
  "535": "SeaBank",
  "542": "Bank Jago",
  "501": "blu by BCA Digital",
  "022": "CIMB Niaga",
  "013": "Bank Permata",
  "011": "Bank Danamon",
  "200": "BTN",
  "490": "Bank Neo Commerce",
  "028": "OCBC Indonesia",
  "016": "Maybank Indonesia",
  "019": "Bank Panin",
  "426": "Bank Mega",
  "567": "Allo Bank",
};

export const EWALLET_OPTIONS: BankOption[] = [
  {
    id: "ewallet-dana",
    code: "E-WALLET",
    name: "DANA",
    fullName: "Dompet Digital DANA",
    category: "ewallet",
  },
  {
    id: "ewallet-gopay",
    code: "E-WALLET",
    name: "GoPay",
    fullName: "Dompet Digital GoPay",
    category: "ewallet",
  },
  {
    id: "ewallet-ovo",
    code: "E-WALLET",
    name: "OVO",
    fullName: "Dompet Digital OVO",
    category: "ewallet",
  },
  {
    id: "ewallet-shopeepay",
    code: "E-WALLET",
    name: "ShopeePay",
    fullName: "Dompet Digital ShopeePay",
    category: "ewallet",
  },
  {
    id: "ewallet-linkaja",
    code: "E-WALLET",
    name: "LinkAja",
    fullName: "Dompet Digital LinkAja",
    category: "ewallet",
  },
];

/**
 * Fallback lokal apabila API open-source sedang tidak dapat dijangkau/lambat,
 * sekaligus data awal instan di browser sebelum sinkronisasi dari `/api/billing/banks`.
 */
export const FALLBACK_INDONESIAN_BANKS: BankOption[] = [
  { id: "014-bca", code: "014", name: "BCA", fullName: "BANK CENTRAL ASIA Tbk.", category: "popular" },
  { id: "008-mandiri", code: "008", name: "Bank Mandiri", fullName: "BANK MANDIRI (PERSERO) Tbk.", category: "popular" },
  { id: "002-bri", code: "002", name: "BRI", fullName: "BANK RAKYAT INDONESIA (PERSERO)", category: "popular" },
  { id: "009-bni", code: "009", name: "Bank BNI", fullName: "BANK NEGARA INDONESIA (PERSERO)", category: "popular" },
  { id: "451-bsi", code: "451", name: "Bank BSI", fullName: "BANK SYARIAH INDONESIA Tbk.", category: "popular" },
  { id: "535-seabank", code: "535", name: "SeaBank", fullName: "BANK SEABANK INDONESIA", category: "popular" },
  { id: "542-jago", code: "542", name: "Bank Jago", fullName: "BANK JAGO Tbk.", category: "popular" },
  { id: "501-blu", code: "501", name: "blu by BCA Digital", fullName: "BANK DIGITAL BCA", category: "popular" },
  { id: "022-cimb", code: "022", name: "CIMB Niaga", fullName: "BANK CIMB NIAGA Tbk.", category: "popular" },
  { id: "013-permata", code: "013", name: "Bank Permata", fullName: "BANK PERMATA Tbk.", category: "popular" },
  { id: "011-danamon", code: "011", name: "Bank Danamon", fullName: "BANK DANAMON INDONESIA Tbk.", category: "popular" },
  { id: "200-btn", code: "200", name: "BTN", fullName: "BANK TABUNGAN NEGARA (PERSERO)", category: "popular" },
  { id: "490-neo", code: "490", name: "Bank Neo Commerce", fullName: "BANK NEO COMMERCE Tbk.", category: "popular" },
  { id: "028-ocbc", code: "028", name: "OCBC Indonesia", fullName: "BANK OCBC NISP Tbk.", category: "popular" },
  { id: "016-maybank", code: "016", name: "Maybank Indonesia", fullName: "BANK MAYBANK INDONESIA Tbk.", category: "popular" },
  { id: "019-panin", code: "019", name: "Bank Panin", fullName: "BANK PANIN INDONESIA Tbk.", category: "popular" },
  { id: "426-mega", code: "426", name: "Bank Mega", fullName: "BANK MEGA Tbk.", category: "popular" },
  { id: "567-allo", code: "567", name: "Allo Bank", fullName: "ALLO BANK INDONESIA Tbk.", category: "popular" },
  ...EWALLET_OPTIONS,
  { id: "536-bcasyariah", code: "536", name: "BCA Syariah", fullName: "BANK BCA SYARIAH", category: "bank" },
  { id: "147-muamalat", code: "147", name: "Bank Muamalat", fullName: "BANK MUAMALAT INDONESIA", category: "bank" },
  { id: "110-bjb", code: "110", name: "Bank BJB", fullName: "BANK PEMBANGUNAN DAERAH JAWA BARAT DAN BANTEN", category: "bank" },
  { id: "111-dki", code: "111", name: "Bank DKI", fullName: "BANK DKI", category: "bank" },
  { id: "113-jateng", code: "113", name: "Bank Jateng", fullName: "BANK PEMBANGUNAN DAERAH JAWA TENGAH", category: "bank" },
  { id: "114-jatim", code: "114", name: "Bank Jatim", fullName: "BANK PEMBANGUNAN DAERAH JAWA TIMUR", category: "bank" },
  { id: "112-diy", code: "112", name: "Bank BPD DIY", fullName: "BANK PEMBANGUNAN DAERAH DIY", category: "bank" },
  { id: "129-bali", code: "129", name: "Bank BPD Bali", fullName: "BANK PEMBANGUNAN DAERAH BALI", category: "bank" },
  { id: "116-aceh", code: "116", name: "Bank Aceh Syariah", fullName: "BANK ACEH SYARIAH", category: "bank" },
  { id: "117-sumut", code: "117", name: "Bank Sumut", fullName: "BANK PEMBANGUNAN DAERAH SUMATERA UTARA", category: "bank" },
  { id: "118-nagari", code: "118", name: "Bank Nagari", fullName: "BANK PEMBANGUNAN DAERAH SUMATERA BARAT", category: "bank" },
  { id: "119-riaukepri", code: "119", name: "Bank Riau Kepri Syariah", fullName: "BANK RIAU KEPRI SYARIAH", category: "bank" },
  { id: "120-sumselbabel", code: "120", name: "Bank Sumsel Babel", fullName: "BANK PEMBANGUNAN DAERAH SUMSEL DAN BABEL", category: "bank" },
  { id: "121-lampung", code: "121", name: "Bank Lampung", fullName: "BANK PEMBANGUNAN DAERAH LAMPUNG", category: "bank" },
  { id: "126-sulselbar", code: "126", name: "Bank Sulselbar", fullName: "BANK PEMBANGUNAN DAERAH SULSELBAR", category: "bank" },
  { id: "213-btpn", code: "213", name: "Jenius / SMBC Indonesia", fullName: "BANK SMBC INDONESIA Tbk. (BTPN / JENIUS)", category: "bank" },
  { id: "441-kb", code: "441", name: "KB Bank", fullName: "BANK KB BUKOPIN Tbk.", category: "bank" },
  { id: "023-uob", code: "023", name: "Bank UOB Indonesia", fullName: "BANK UOB INDONESIA", category: "bank" },
  { id: "087-hsbc", code: "087", name: "HSBC Indonesia", fullName: "BANK HSBC INDONESIA", category: "bank" },
  { id: "050-scb", code: "050", name: "Standard Chartered", fullName: "STANDARD CHARTERED BANK", category: "bank" },
  { id: "494-raya", code: "494", name: "Bank Raya", fullName: "BANK RAYA INDONESIA Tbk.", category: "bank" },
  { id: "153-sinarmas", code: "153", name: "Bank Sinarmas", fullName: "BANK SINARMAS Tbk.", category: "bank" },
  { id: "097-mayapada", code: "097", name: "Bank Mayapada", fullName: "BANK MAYAPADA INTERNATIONAL Tbk.", category: "bank" },
  { id: "485-mnc", code: "485", name: "MotionBank / MNC Bank", fullName: "BANK MNC INTERNASIONAL Tbk.", category: "bank" },
  { id: "503-nobu", code: "503", name: "Bank Nobu", fullName: "BANK NATIONALNOBU Tbk.", category: "bank" },
  { id: "517-aladin", code: "517", name: "Bank Aladin Syariah", fullName: "BANK ALADIN SYARIAH Tbk.", category: "bank" },
  { id: "491-krom", code: "491", name: "Krom Bank", fullName: "BANK KROM INDONESIA Tbk.", category: "bank" },
  { id: "562-superbank", code: "562", name: "Superbank", fullName: "BANK FAMA / SUPERBANK INDONESIA", category: "bank" },
  { id: "531-hibank", code: "531", name: "hibank", fullName: "BANK HIBANK INDONESIA", category: "bank" },
];

type RawOpenSourceBank = {
  sandi_bic?: unknown;
  name?: unknown;
  name_singkat?: unknown;
  code?: unknown;
};

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function isSyariahUnit(shortName: string, fullName: string): boolean {
  const combined = `${shortName} ${fullName}`.toUpperCase();
  return combined.includes("UUS") || combined.includes("UNIT USAHA SYARIAH");
}

/**
 * Normalisasi data mentah dari API open-source `list-bank-indonesia` menjadi
 * daftar terurut: Bank Populer -> E-Wallet -> Bank Lainnya (A-Z).
 */
export function normalizeOpenSourceBanks(raw: unknown): BankOption[] {
  if (!Array.isArray(raw)) return [];

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const popular: BankOption[] = [];
  const others: BankOption[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as RawOpenSourceBank;
    const code = cleanText(item.code, 16);
    const fullName = cleanText(item.name, 120);
    const shortName = cleanText(item.name_singkat, 60) || cleanText(fullName, 60);
    const bic = cleanText(item.sandi_bic, 24).toLowerCase();

    if (!code || !shortName) continue;

    const syariahUnit = isSyariahUnit(shortName, fullName);
    const isPopularCode = POPULAR_BANK_PRIORITY.has(code) && !syariahUnit;
    const displayName = (isPopularCode ? FRIENDLY_BANK_LABELS[code] : undefined) ?? shortName;
    const normalizedName = displayName.slice(0, 60);
    const dedupeNameKey = `${code}:${normalizedName.toLowerCase()}`;
    const id = bic ? `${code}-${bic}` : dedupeNameKey;

    if (seenIds.has(id) || seenNames.has(dedupeNameKey)) continue;
    seenIds.add(id);
    seenNames.add(dedupeNameKey);

    const bankOption: BankOption = {
      id,
      code,
      name: normalizedName,
      fullName: fullName || normalizedName,
      category: isPopularCode ? "popular" : "bank",
    };

    if (isPopularCode) {
      popular.push(bankOption);
    } else {
      others.push(bankOption);
    }
  }

  if (popular.length + others.length === 0) return [];

  popular.sort(
    (a, b) =>
      (POPULAR_BANK_PRIORITY.get(a.code) ?? Number.MAX_SAFE_INTEGER) -
      (POPULAR_BANK_PRIORITY.get(b.code) ?? Number.MAX_SAFE_INTEGER),
  );
  others.sort((a, b) => a.name.localeCompare(b.name, "id-ID"));

  return [...popular, ...EWALLET_OPTIONS, ...others];
}
