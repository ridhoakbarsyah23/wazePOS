export const planIds = ["tumbuh", "bisnis"] as const;

export type PlanId = (typeof planIds)[number];

export const billingCycles = ["monthly", "yearly"] as const;

export type BillingCycle = (typeof billingCycles)[number];

export const pricingVersions = ["legacy_v1", "v2_2027"] as const;

export type PricingVersion = (typeof pricingVersions)[number];

export const LEGACY_PRICING_VERSION: PricingVersion = "legacy_v1";
export const CURRENT_PRICING_VERSION: PricingVersion = "v2_2027";

/** Durasi masa trial standar untuk bisnis baru, dalam hari kalender. */
export const TRIAL_DURATION_DAYS = 14;

/** Batas maksimal total durasi trial (termasuk perpanjangan oleh admin), dalam hari kalender. */
export const TRIAL_MAX_TOTAL_DAYS = 30;

/** Jadwal pengiriman email pengingat sebelum trial berakhir (H-3 dan H-1). */
export const TRIAL_REMINDER_DAYS_BEFORE = [3, 1] as const;

export type TrialReminderStage = (typeof TRIAL_REMINDER_DAYS_BEFORE)[number];

export const MIN_OUTLET_QUOTA = 1;
export const MAX_BISNIS_OUTLETS = 5;

export type PlanLimits = {
  maxOutlets: number;
  maxStaff: number;
  maxProducts: number;
  maxCustomers: number;
};

export type PlanLimitsOverride = Partial<PlanLimits>;

export type PlanFeature =
  | "cashSales"
  | "productCatalog"
  | "inventoryStock"
  | "salesHistory"
  | "receiptPrinting"
  | "onscreenReports"
  | "staffManagement"
  | "roleBasedAccess"
  | "qrisPayments"
  | "allPaymentMethods"
  | "customerLookup"
  | "exportReports"
  | "unlimitedStaff"
  | "unlimitedProducts"
  | "multiOutlet"
  | "receiptSettings"
  | "saleItemNotes"
  | "cashflow"
  | "darkMode";

export type PlanConfig = {
  name: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  includedOutlets: number;
  extraOutletMonthlyPrice: number;
  extraOutletAnnualPrice: number;
  limits: PlanLimits;
  features: Record<PlanFeature, boolean>;
};

export const plans: Record<PlanId, PlanConfig> = {
  tumbuh: {
    name: "wazePOS Tumbuh",
    description: "Pas untuk usaha 1 gerai yang ingin kasir rapi dan laporan harian jelas.",
    monthlyPrice: 39_000,
    annualPrice: 390_000,
    includedOutlets: 1,
    extraOutletMonthlyPrice: 0,
    extraOutletAnnualPrice: 0,
    limits: {
      maxOutlets: 1,
      maxStaff: 2,
      maxProducts: 100,
      maxCustomers: 200,
    },
    features: {
      cashSales: true,
      productCatalog: true,
      inventoryStock: false,
      salesHistory: true,
      receiptPrinting: true,
      onscreenReports: true,
      staffManagement: true,
      roleBasedAccess: true,
      qrisPayments: true,
      allPaymentMethods: false,
      customerLookup: true,
      exportReports: false,
      unlimitedStaff: false,
      unlimitedProducts: false,
      multiOutlet: false,
      receiptSettings: false,
      saleItemNotes: false,
      cashflow: false,
      darkMode: false,
    },
  },
  bisnis: {
    name: "wazePOS Bisnis",
    description: "Lengkap dengan stok otomatis, arus kas, kartu EDC, dan dukungan hingga 5 gerai.",
    monthlyPrice: 99_000,
    annualPrice: 990_000,
    includedOutlets: 1,
    extraOutletMonthlyPrice: 49_000,
    extraOutletAnnualPrice: 490_000,
    limits: {
      maxOutlets: MAX_BISNIS_OUTLETS,
      maxStaff: 9999,
      maxProducts: 9999,
      maxCustomers: 9999,
    },
    features: {
      cashSales: true,
      productCatalog: true,
      inventoryStock: true,
      salesHistory: true,
      receiptPrinting: true,
      onscreenReports: true,
      staffManagement: true,
      roleBasedAccess: true,
      qrisPayments: true,
      allPaymentMethods: true,
      customerLookup: true,
      exportReports: true,
      unlimitedStaff: true,
      unlimitedProducts: true,
      multiOutlet: true,
      receiptSettings: true,
      saleItemNotes: true,
      cashflow: true,
      darkMode: true,
    },
  },
};

/**
 * Konfigurasi harga & batas paket lama (sebelum pembaruan 2027) untuk menjaga
 * agar pelanggan lama (`pricingVersion === "legacy_v1"`) tidak tiba-tiba
 * terkena batas atau harga baru.
 */
export const legacyPlans: Record<
  PlanId,
  {
    annualPrice: number;
    includedOutlets: number;
    limits: PlanLimits;
  }
> = {
  tumbuh: {
    annualPrice: 450_000,
    includedOutlets: 1,
    limits: {
      maxOutlets: 1,
      maxStaff: 2,
      maxProducts: 100,
      maxCustomers: 200,
    },
  },
  bisnis: {
    annualPrice: 950_000,
    includedOutlets: MAX_BISNIS_OUTLETS,
    limits: {
      maxOutlets: MAX_BISNIS_OUTLETS,
      maxStaff: 9999,
      maxProducts: 9999,
      maxCustomers: 9999,
    },
  },
};

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && planIds.includes(value as PlanId);
}

export function normalizePlan(value: unknown): PlanId {
  return isPlanId(value) ? value : "tumbuh";
}

export function isBillingCycle(value: unknown): value is BillingCycle {
  return typeof value === "string" && billingCycles.includes(value as BillingCycle);
}

export function normalizeBillingCycle(value: unknown): BillingCycle {
  return isBillingCycle(value) ? value : "yearly";
}

export function isPricingVersion(value: unknown): value is PricingVersion {
  return typeof value === "string" && pricingVersions.includes(value as PricingVersion);
}

export function normalizePricingVersion(value: unknown): PricingVersion {
  return isPricingVersion(value) ? value : CURRENT_PRICING_VERSION;
}

export function getPlanConfig(plan: unknown): PlanConfig {
  return plans[normalizePlan(plan)];
}

export function getPlanLimits(plan: unknown): PlanLimits {
  return getPlanConfig(plan).limits;
}

export function getMaxCustomers(plan: unknown): number {
  return getPlanLimits(plan).maxCustomers;
}

export function normalizeOutletCount(plan: unknown, value: unknown): number {
  const normalizedPlan = normalizePlan(plan);
  const maxOutlets = plans[normalizedPlan].limits.maxOutlets;
  if (maxOutlets <= MIN_OUTLET_QUOTA) return MIN_OUTLET_QUOTA;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return MIN_OUTLET_QUOTA;
  return Math.min(maxOutlets, Math.max(MIN_OUTLET_QUOTA, Math.trunc(parsed)));
}

export type PriceBreakdown = {
  plan: PlanId;
  billingCycle: BillingCycle;
  pricingVersion: PricingVersion;
  outletCount: number;
  includedOutlets: number;
  extraOutlets: number;
  basePrice: number;
  extraOutletUnitPrice: number;
  extraOutletsTotal: number;
  totalAmount: number;
  monthlyEquivalent: number;
};

/**
 * Menghitung nominal tagihan resmi di satu tempat berdasarkan paket, siklus
 * penagihan (bulanan/tahunan), jumlah gerai, serta versi harga (grandfathering).
 */
export function calculateSubscriptionPrice(input: {
  plan: unknown;
  billingCycle?: unknown;
  outletCount?: unknown;
  pricingVersion?: unknown;
}): PriceBreakdown {
  const plan = normalizePlan(input.plan);
  const billingCycle = normalizeBillingCycle(input.billingCycle);
  const pricingVersion = normalizePricingVersion(input.pricingVersion);
  const config = plans[plan];

  if (pricingVersion === LEGACY_PRICING_VERSION && billingCycle === "yearly") {
    const legacy = legacyPlans[plan];
    const outletCount =
      plan === "bisnis"
        ? normalizeOutletCount(plan, input.outletCount ?? legacy.includedOutlets)
        : MIN_OUTLET_QUOTA;
    return {
      plan,
      billingCycle: "yearly",
      pricingVersion: LEGACY_PRICING_VERSION,
      outletCount,
      includedOutlets: legacy.includedOutlets,
      extraOutlets: 0,
      basePrice: legacy.annualPrice,
      extraOutletUnitPrice: 0,
      extraOutletsTotal: 0,
      totalAmount: legacy.annualPrice,
      monthlyEquivalent: Math.round(legacy.annualPrice / 12),
    };
  }

  const outletCount = normalizeOutletCount(plan, input.outletCount ?? config.includedOutlets);
  const extraOutlets = Math.max(0, outletCount - config.includedOutlets);
  const basePrice = billingCycle === "monthly" ? config.monthlyPrice : config.annualPrice;
  const extraOutletUnitPrice =
    billingCycle === "monthly" ? config.extraOutletMonthlyPrice : config.extraOutletAnnualPrice;
  const extraOutletsTotal = extraOutlets * extraOutletUnitPrice;
  const totalAmount = basePrice + extraOutletsTotal;
  const monthlyEquivalent =
    billingCycle === "monthly" ? totalAmount : Math.round(totalAmount / 12);

  return {
    plan,
    billingCycle,
    pricingVersion: CURRENT_PRICING_VERSION,
    outletCount,
    includedOutlets: config.includedOutlets,
    extraOutlets,
    basePrice,
    extraOutletUnitPrice,
    extraOutletsTotal,
    totalAmount,
    monthlyEquivalent,
  };
}

/**
 * Menghitung batas efektif untuk subscription tertentu, termasuk kuota gerai
 * yang dibayar pada paket Bisnis dan perlindungan (grandfathering) pelanggan lama.
 */
export function getEffectivePlanLimits(subscription: SubscriptionData): PlanLimits {
  const plan = normalizePlan(subscription?.plan);
  const base =
    subscription?.pricingVersion === LEGACY_PRICING_VERSION
      ? { ...legacyPlans[plan].limits }
      : { ...plans[plan].limits };

  let maxOutlets = base.maxOutlets;

  if (plan === "bisnis") {
    if (subscription?.pricingVersion === LEGACY_PRICING_VERSION) {
      maxOutlets = legacyPlans.bisnis.limits.maxOutlets;
    } else if (subscription?.status === "trialing") {
      // Selama trial Bisnis, pengguna boleh mencoba multi-gerai hingga batas maksimal paket.
      maxOutlets = plans.bisnis.limits.maxOutlets;
    } else if (typeof subscription?.outletQuota === "number") {
      maxOutlets = normalizeOutletCount("bisnis", subscription.outletQuota);
    } else {
      maxOutlets = plans.bisnis.includedOutlets;
    }
  }

  const overrides = subscription?.customLimits ?? null;
  return {
    maxOutlets:
      typeof overrides?.maxOutlets === "number" && overrides.maxOutlets > 0
        ? Math.trunc(overrides.maxOutlets)
        : maxOutlets,
    maxStaff:
      typeof overrides?.maxStaff === "number" && overrides.maxStaff > 0
        ? Math.trunc(overrides.maxStaff)
        : base.maxStaff,
    maxProducts:
      typeof overrides?.maxProducts === "number" && overrides.maxProducts > 0
        ? Math.trunc(overrides.maxProducts)
        : base.maxProducts,
    maxCustomers:
      typeof overrides?.maxCustomers === "number" && overrides.maxCustomers > 0
        ? Math.trunc(overrides.maxCustomers)
        : base.maxCustomers,
  };
}

export function hasPlanFeature(plan: unknown, feature: PlanFeature | string): boolean {
  const config = getPlanConfig(plan);
  if (feature in config.features) {
    return config.features[feature as PlanFeature];
  }
  // Backwards compatibility for legacy feature flags
  if (feature === "nonCashPayments") return config.features.allPaymentMethods;
  return false;
}

export function formatRupiahCompact(amount: number): string {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`;
}

export function formatPlanMonthlyPrice(plan: unknown): string {
  return formatRupiahCompact(getPlanConfig(plan).monthlyPrice);
}

export function formatPlanAnnualPrice(plan: unknown): string {
  return formatRupiahCompact(getPlanConfig(plan).annualPrice);
}

export function formatExtraOutletPrice(plan: unknown, billingCycle: BillingCycle): string {
  const config = getPlanConfig(plan);
  const amount =
    billingCycle === "monthly" ? config.extraOutletMonthlyPrice : config.extraOutletAnnualPrice;
  return formatRupiahCompact(amount);
}

export type MarketingPlanCard = {
  id: PlanId;
  name: string;
  description: string;
  price: string;
  monthlyPrice: string;
  annualPrice: string;
  priceNote: string;
  extraOutletNote: string | null;
  features: string[];
  cta: string;
  popular: boolean;
};

export type PlanFeatureComparisonGroup = {
  category: string;
  items: Array<{
    name: string;
    detail: string;
    availability: Record<PlanId, boolean>;
    values?: Record<PlanId, string>;
  }>;
};

function formatOutletLimit(plan: PlanId): string {
  const config = plans[plan];
  if (config.features.multiOutlet) {
    return `Termasuk ${config.includedOutlets} gerai (bisa tambah s.d. ${config.limits.maxOutlets} gerai)`;
  }
  return `Maksimal ${config.limits.maxOutlets} gerai aktif`;
}

function formatStaffLimit(plan: PlanId): string {
  const config = plans[plan];
  if (config.features.unlimitedStaff) return "Akun staf kasir & admin tanpa batas";
  return `Maksimal ${config.limits.maxStaff} akun (termasuk pemilik usaha)`;
}

function formatProductLimit(plan: PlanId): string {
  const config = plans[plan];
  if (config.features.unlimitedProducts) return "Katalog produk tanpa batas";
  return `Hingga ${config.limits.maxProducts} produk aktif`;
}

function formatCustomerLimit(plan: PlanId): string {
  const maxCustomers = plans[plan].limits.maxCustomers;
  if (maxCustomers >= 9999) return "Daftar pelanggan tanpa batas";
  return `Kelola hingga ${maxCustomers} pelanggan`;
}

export function getMarketingPlanFeatures(plan: PlanId): string[] {
  const config = plans[plan];

  if (plan === "bisnis") {
    return [
      `Seluruh fitur ${plans.tumbuh.name}`,
      ...(config.features.qrisPayments && config.features.allPaymentMethods
        ? ["Pembayaran tunai, QRIS (pencatatan manual), kartu debit & kredit EDC"]
        : config.features.allPaymentMethods
          ? ["Pembayaran tunai, kartu debit & kredit EDC"]
          : []),
      ...(config.features.inventoryStock ? ["Manajemen stok & peringatan stok menipis"] : []),
      ...(config.features.cashflow ? ["Arus kas masuk & keluar usaha"] : []),
      ...(config.features.saleItemNotes ? ["Catatan per item di struk (mis. tanpa es, pedas level 2)"] : []),
      ...(config.features.exportReports ? ["Ekspor laporan penjualan Excel"] : []),
      ...(config.features.receiptSettings ? ["Atur tampilan & catatan struk"] : []),
      ...(config.features.darkMode ? ["Mode gelap untuk dashboard"] : []),
      formatOutletLimit(plan),
      formatStaffLimit(plan),
      formatProductLimit(plan),
      formatCustomerLimit(plan),
    ];
  }

  return [
    formatOutletLimit(plan),
    formatStaffLimit(plan),
    formatProductLimit(plan),
    ...(config.features.cashSales && config.features.qrisPayments
      ? ["Pembayaran kasir tunai & QRIS (pencatatan manual)"]
      : config.features.cashSales
        ? ["Pembayaran kasir tunai"]
        : []),
    ...(config.features.inventoryStock ? ["Stok otomatis & peringatan stok menipis"] : []),
    ...(config.features.onscreenReports ? ["Laporan penjualan dasar di layar"] : []),
    ...(config.features.receiptPrinting ? ["Cetak struk kasir standar 58 mm / 80 mm"] : []),
    ...(config.features.customerLookup ? [formatCustomerLimit(plan), "Catat & cari pelanggan di kasir"] : []),
  ];
}

export function getMarketingPlanCards(): MarketingPlanCard[] {
  return planIds.map((id) => {
    const config = plans[id];
    const hasExtraOutlet = config.extraOutletMonthlyPrice > 0 && config.extraOutletAnnualPrice > 0;
    return {
      id,
      name: config.name,
      description: config.description,
      price: formatPlanAnnualPrice(id),
      monthlyPrice: formatPlanMonthlyPrice(id),
      annualPrice: formatPlanAnnualPrice(id),
      priceNote: `${formatPlanMonthlyPrice(id)}/bulan atau ${formatPlanAnnualPrice(id)}/tahun (hemat 2 bulan)`,
      extraOutletNote: hasExtraOutlet
        ? `Gerai tambahan ${formatRupiahCompact(config.extraOutletMonthlyPrice)}/bulan atau ${formatRupiahCompact(config.extraOutletAnnualPrice)}/tahun per gerai (maks. ${config.limits.maxOutlets} gerai)`
        : null,
      features: getMarketingPlanFeatures(id),
      cta: `Pilih ${config.name}`,
      popular: id === "bisnis",
    };
  });
}

export function getPlanFeatureComparison(): PlanFeatureComparisonGroup[] {
  const availability = (feature: PlanFeature): Record<PlanId, boolean> => ({
    tumbuh: hasPlanFeature("tumbuh", feature),
    bisnis: hasPlanFeature("bisnis", feature),
  });
  const businessOnlyAvailability = (feature: PlanFeature): Record<PlanId, boolean> => ({
    tumbuh: false,
    bisnis: hasPlanFeature("bisnis", feature),
  });

  return [
    {
      category: "Operasional inti",
      items: [
        { name: "Kasir transaksi tunai", detail: "Melayani transaksi kasir harian dan menghitung kembalian.", availability: availability("cashSales") },
        {
          name: "Katalog produk, kategori, & kode barang (SKU)",
          detail: `Hingga ${plans.tumbuh.limits.maxProducts} produk di ${plans.tumbuh.name}, tanpa batas di ${plans.bisnis.name}.`,
          availability: availability("productCatalog"),
          values: {
            tumbuh: `Maks. ${plans.tumbuh.limits.maxProducts} produk`,
            bisnis: "Tanpa batas",
          },
        },
        {
          name: "Data pelanggan di kasir",
          detail: `Kelola hingga ${plans.tumbuh.limits.maxCustomers} pelanggan di ${plans.tumbuh.name}, tanpa batas di ${plans.bisnis.name}, termasuk catat dan cari pelanggan saat transaksi.`,
          availability: availability("customerLookup"),
          values: {
            tumbuh: `Maks. ${plans.tumbuh.limits.maxCustomers} pelanggan`,
            bisnis: "Tanpa batas",
          },
        },
        {
          name: "Riwayat transaksi & cetak struk",
          detail: "Mencetak struk thermal 58mm / 80mm untuk pelanggan.",
          availability: {
            tumbuh: hasPlanFeature("tumbuh", "salesHistory") && hasPlanFeature("tumbuh", "receiptPrinting"),
            bisnis: hasPlanFeature("bisnis", "salesHistory") && hasPlanFeature("bisnis", "receiptPrinting"),
          },
        },
        {
          name: "Manajemen staf & tim kasir",
          detail: `Maksimal ${plans.tumbuh.limits.maxStaff} akun (termasuk pemilik usaha) pada ${plans.tumbuh.name}, staf tanpa batas pada ${plans.bisnis.name}.`,
          availability: availability("staffManagement"),
          values: {
            tumbuh: `Maks. ${plans.tumbuh.limits.maxStaff} akun`,
            bisnis: "Tanpa batas",
          },
        },
        { name: "Pembagian hak akses (Pemilik, Admin, Kasir)", detail: "Akses khusus kasir dan admin sesuai tanggung jawab operasional.", availability: availability("roleBasedAccess") },
        { name: "Stok otomatis & peringatan stok", detail: "Memantau ketersediaan barang tanpa pencatatan berulang.", availability: availability("inventoryStock") },
        {
          name: "Catatan per item di struk",
          detail: "Catat permintaan per produk di kasir, mis. tanpa es atau pedas level 2, dan tampil di struk.",
          availability: businessOnlyAvailability("saleItemNotes"),
        },
      ],
    },
    {
      category: "Metode pembayaran & laporan",
      items: [
        {
          name: "Pembayaran QRIS (pencatatan manual)",
          detail: "Catat transaksi pembayaran QRIS setelah dana diverifikasi masuk oleh kasir.",
          availability: availability("qrisPayments"),
        },
        {
          name: "Laporan penjualan dasar di layar",
          detail: "Melihat performa omzet, jumlah transaksi, metode pembayaran, dan produk terlaris langsung di layar.",
          availability: availability("onscreenReports"),
        },
        { name: "Pembayaran kartu debit & kredit (EDC)", detail: "Menerima kartu debit dan kredit untuk pembayaran pelanggan.", availability: businessOnlyAvailability("allPaymentMethods") },
        { name: "Arus kas uang masuk & keluar", detail: "Catat belanja, gaji, sewa, dan biaya usaha lalu pantau saldo bersih secara langsung.", availability: businessOnlyAvailability("cashflow") },
        { name: "Ekspor laporan Excel", detail: "Mengunduh laporan penjualan sesuai filter untuk analisis lanjutan.", availability: businessOnlyAvailability("exportReports") },
      ],
    },
    {
      category: "Tim & kapasitas usaha",
      items: [
        {
          name: "Multi-gerai / cabang usaha",
          detail: `${plans.tumbuh.limits.maxOutlets} gerai pada ${plans.tumbuh.name}; ${plans.bisnis.name} termasuk 1 gerai dengan opsi tambah hingga ${plans.bisnis.limits.maxOutlets} gerai (${formatRupiahCompact(plans.bisnis.extraOutletMonthlyPrice)}/bln atau ${formatRupiahCompact(plans.bisnis.extraOutletAnnualPrice)}/thn per gerai).`,
          availability: businessOnlyAvailability("multiOutlet"),
          values: {
            tumbuh: `${plans.tumbuh.limits.maxOutlets} gerai`,
            bisnis: `1–${plans.bisnis.limits.maxOutlets} gerai`,
          },
        },
      ],
    },
    {
      category: "Tampilan & kenyamanan",
      items: [
        { name: "Mode gelap dashboard", detail: "Mengurangi silau saat menggunakan aplikasi di lingkungan minim cahaya.", availability: businessOnlyAvailability("darkMode") },
        { name: "Atur tampilan & catatan struk", detail: "Atur catatan kepala/penutup dan informasi yang tampil pada struk usaha.", availability: businessOnlyAvailability("receiptSettings") },
      ],
    },
  ];
}

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "cancelled";

export type SubscriptionData = {
  status: SubscriptionStatus;
  trialStartedAt?: Date | string | null;
  trialEndsAt: Date | string;
  currentPeriodEnd?: Date | string | null;
  plan?: string | null;
  billingCycle?: BillingCycle | null;
  outletQuota?: number | null;
  pricingVersion?: PricingVersion | null;
  customLimits?: PlanLimitsOverride | null;
} | null;

export type SubscriptionDetails = {
  isValid: boolean;
  isReadOnly: boolean;
  isTrialing: boolean;
  isActive: boolean;
  isExpired: boolean;
  daysRemaining: number;
  message: string;
};

export function addBillingCyclePeriod(startDate: Date, billingCycle: BillingCycle): Date {
  const periodEnd = new Date(startDate);
  if (billingCycle === "monthly") {
    periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
  } else {
    periodEnd.setUTCFullYear(periodEnd.getUTCFullYear() + 1);
  }
  return periodEnd;
}

export function getSubscriptionStatusDetails(subscription: SubscriptionData): SubscriptionDetails {
  if (!subscription) {
    return {
      isValid: false,
      isReadOnly: true,
      isTrialing: false,
      isActive: false,
      isExpired: true,
      daysRemaining: 0,
      message: "Profil langganan tidak ditemukan.",
    };
  }

  const now = Date.now();

  if (subscription.status === "active") {
    if (subscription.currentPeriodEnd) {
      const endMs = new Date(subscription.currentPeriodEnd).getTime();
      if (endMs <= now) {
        return {
          isValid: false,
          isReadOnly: true,
          isTrialing: false,
          isActive: false,
          isExpired: true,
          daysRemaining: 0,
          message: "Masa aktif paket langganan Anda telah berakhir.",
        };
      }
      const days = Math.ceil((endMs - now) / (1000 * 60 * 60 * 24));
      return {
        isValid: true,
        isReadOnly: false,
        isTrialing: false,
        isActive: true,
        isExpired: false,
        daysRemaining: days,
        message: `Paket aktif hingga ${new Date(subscription.currentPeriodEnd).toLocaleDateString("id-ID")}.`,
      };
    }

    return {
      isValid: true,
      isReadOnly: false,
      isTrialing: false,
      isActive: true,
      isExpired: false,
      daysRemaining: 365,
      message: "Paket langganan aktif.",
    };
  }

  if (subscription.status === "trialing") {
    const trialEndMs = new Date(subscription.trialEndsAt).getTime();
    if (trialEndMs <= now) {
      return {
        isValid: false,
        isReadOnly: true,
        isTrialing: false,
        isActive: false,
        isExpired: true,
        daysRemaining: 0,
        message: `Masa uji coba (trial) gratis ${TRIAL_DURATION_DAYS} hari Anda telah berakhir. Data tetap dapat dilihat, namun transaksi baru dikunci hingga paket diaktifkan.`,
      };
    }

    const days = Math.max(1, Math.ceil((trialEndMs - now) / (1000 * 60 * 60 * 24)));
    return {
      isValid: true,
      isReadOnly: false,
      isTrialing: true,
      isActive: false,
      isExpired: false,
      daysRemaining: days,
      message: `Masa uji coba gratis tersisa ${days} hari.`,
    };
  }

  return {
    isValid: false,
    isReadOnly: true,
    isTrialing: false,
    isActive: false,
    isExpired: true,
    daysRemaining: 0,
    message: subscription.status === "past_due"
      ? "Pembayaran langganan tertunda."
      : "Langganan telah dibatalkan.",
  };
}
