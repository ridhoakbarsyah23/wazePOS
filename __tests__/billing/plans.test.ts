import { describe, expect, it } from "vitest";
import {
  addBillingCyclePeriod,
  calculateSubscriptionPrice,
  formatPlanAnnualPrice,
  formatPlanMonthlyPrice,
  getEffectivePlanLimits,
  getMarketingPlanCards,
  getPlanFeatureComparison,
  hasPlanFeature,
  LEGACY_PRICING_VERSION,
  plans,
  TRIAL_DURATION_DAYS,
  TRIAL_MAX_TOTAL_DAYS,
  TRIAL_REMINDER_DAYS_BEFORE,
} from "@/shared/billing/plans";

describe("hak fitur & konfigurasi harga paket", () => {
  it("menampilkan nama paket dan harga bulanan/tahunan resmi sesuai spesifikasi", () => {
    expect(plans.tumbuh.name).toBe("wazePOS Tumbuh");
    expect(plans.bisnis.name).toBe("wazePOS Bisnis");

    expect(plans.tumbuh.monthlyPrice).toBe(39_000);
    expect(plans.tumbuh.annualPrice).toBe(390_000);

    expect(plans.bisnis.monthlyPrice).toBe(99_000);
    expect(plans.bisnis.annualPrice).toBe(990_000);
    expect(plans.bisnis.includedOutlets).toBe(1);
    expect(plans.bisnis.extraOutletMonthlyPrice).toBe(49_000);
    expect(plans.bisnis.extraOutletAnnualPrice).toBe(490_000);
    expect(plans.bisnis.limits.maxOutlets).toBe(5);
  });

  it("menyimpan konfigurasi uji coba 14 hari, batas perpanjangan 30 hari, dan pengingat H-3/H-1", () => {
    expect(TRIAL_DURATION_DAYS).toBe(14);
    expect(TRIAL_MAX_TOTAL_DAYS).toBe(30);
    expect(TRIAL_REMINDER_DAYS_BEFORE).toEqual([3, 1]);
  });

  it("menghitung harga tagihan per gerai untuk siklus bulanan dan tahunan", () => {
    expect(calculateSubscriptionPrice({ plan: "tumbuh", billingCycle: "monthly" }).totalAmount).toBe(39_000);
    expect(calculateSubscriptionPrice({ plan: "tumbuh", billingCycle: "yearly" }).totalAmount).toBe(390_000);

    // Tumbuh selalu dibatasi 1 gerai meski input outletCount > 1.
    const tumbuhForced = calculateSubscriptionPrice({ plan: "tumbuh", billingCycle: "monthly", outletCount: 4 });
    expect(tumbuhForced.outletCount).toBe(1);
    expect(tumbuhForced.totalAmount).toBe(39_000);

    // Bisnis: 1 gerai dasar + gerai tambahan (maks. 5 gerai).
    expect(calculateSubscriptionPrice({ plan: "bisnis", billingCycle: "monthly", outletCount: 1 }).totalAmount).toBe(99_000);
    expect(calculateSubscriptionPrice({ plan: "bisnis", billingCycle: "monthly", outletCount: 3 }).totalAmount).toBe(197_000);
    expect(calculateSubscriptionPrice({ plan: "bisnis", billingCycle: "monthly", outletCount: 5 }).totalAmount).toBe(295_000);
    expect(calculateSubscriptionPrice({ plan: "bisnis", billingCycle: "yearly", outletCount: 1 }).totalAmount).toBe(990_000);
    expect(calculateSubscriptionPrice({ plan: "bisnis", billingCycle: "yearly", outletCount: 3 }).totalAmount).toBe(1_970_000);
    expect(calculateSubscriptionPrice({ plan: "bisnis", billingCycle: "yearly", outletCount: 5 }).totalAmount).toBe(2_950_000);

    // Clamping maksimal 5 gerai.
    const bisnisClamped = calculateSubscriptionPrice({ plan: "bisnis", billingCycle: "yearly", outletCount: 9 });
    expect(bisnisClamped.outletCount).toBe(5);
    expect(bisnisClamped.totalAmount).toBe(2_950_000);
  });

  it("melindungi harga & kuota pelanggan lama (grandfathering legacy_v1)", () => {
    const legacyBisnisPrice = calculateSubscriptionPrice({
      plan: "bisnis",
      billingCycle: "yearly",
      outletCount: 5,
      pricingVersion: LEGACY_PRICING_VERSION,
    });
    expect(legacyBisnisPrice.totalAmount).toBe(950_000);
    expect(legacyBisnisPrice.extraOutletsTotal).toBe(0);

    const legacyBisnisLimits = getEffectivePlanLimits({
      plan: "bisnis",
      status: "active",
      trialEndsAt: new Date(),
      pricingVersion: LEGACY_PRICING_VERSION,
      outletQuota: 1,
    });
    expect(legacyBisnisLimits.maxOutlets).toBe(5);

    const newBisnis2Outlets = getEffectivePlanLimits({
      plan: "bisnis",
      status: "active",
      trialEndsAt: new Date(),
      pricingVersion: "v2_2027",
      outletQuota: 2,
    });
    expect(newBisnis2Outlets.maxOutlets).toBe(2);

    const customOverrideLimits = getEffectivePlanLimits({
      plan: "tumbuh",
      status: "active",
      trialEndsAt: new Date(),
      customLimits: { maxProducts: 250 },
    });
    expect(customOverrideLimits.maxProducts).toBe(250);
    expect(customOverrideLimits.maxOutlets).toBe(1);
  });

  it("menghitung akhir periode langganan bulanan (+1 bulan) dan tahunan (+1 tahun)", () => {
    const start = new Date("2027-01-15T10:00:00.000Z");
    expect(addBillingCyclePeriod(start, "monthly").toISOString()).toBe("2027-02-15T10:00:00.000Z");
    expect(addBillingCyclePeriod(start, "yearly").toISOString()).toBe("2028-01-15T10:00:00.000Z");
  });

  it("mengaktifkan QRIS (pencatatan manual) dan laporan penjualan dasar untuk Tumbuh & Bisnis", () => {
    expect(hasPlanFeature("tumbuh", "qrisPayments")).toBe(true);
    expect(hasPlanFeature("bisnis", "qrisPayments")).toBe(true);
    expect(hasPlanFeature("tumbuh", "onscreenReports")).toBe(true);
    expect(hasPlanFeature("bisnis", "onscreenReports")).toBe(true);

    const items = getPlanFeatureComparison().flatMap((group) => group.items);
    const qris = items.find((item) => item.name === "Pembayaran QRIS (pencatatan manual)");
    const reports = items.find((item) => item.name === "Laporan penjualan dasar di layar");

    expect(qris?.availability).toEqual({ tumbuh: true, bisnis: true });
    expect(reports?.availability).toEqual({ tumbuh: true, bisnis: true });
  });

  it("mode gelap, struk kustom, stok, arus kas, kartu EDC, dan ekspor Excel tetap khusus Bisnis", () => {
    expect(hasPlanFeature("tumbuh", "darkMode")).toBe(false);
    expect(hasPlanFeature("bisnis", "darkMode")).toBe(true);
    expect(hasPlanFeature("tumbuh", "receiptSettings")).toBe(false);
    expect(hasPlanFeature("bisnis", "receiptSettings")).toBe(true);
    expect(hasPlanFeature("tumbuh", "multiOutlet")).toBe(false);
    expect(hasPlanFeature("bisnis", "multiOutlet")).toBe(true);
    expect(hasPlanFeature("tumbuh", "inventoryStock")).toBe(false);
    expect(hasPlanFeature("bisnis", "inventoryStock")).toBe(true);
    expect(hasPlanFeature("tumbuh", "allPaymentMethods")).toBe(false);
    expect(hasPlanFeature("bisnis", "allPaymentMethods")).toBe(true);
    expect(hasPlanFeature("tumbuh", "exportReports")).toBe(false);
    expect(hasPlanFeature("bisnis", "exportReports")).toBe(true);
    expect(hasPlanFeature("tumbuh", "cashflow")).toBe(false);
    expect(hasPlanFeature("bisnis", "cashflow")).toBe(true);

    const items = getPlanFeatureComparison().flatMap((group) => group.items);
    expect(items.find((item) => item.name === "Mode gelap dashboard")?.availability).toEqual({
      tumbuh: false,
      bisnis: true,
    });
    expect(items.find((item) => item.name === "Atur tampilan & catatan struk")?.availability).toEqual({
      tumbuh: false,
      bisnis: true,
    });
    expect(items.find((item) => item.name === "Pembayaran kartu debit & kredit (EDC)")?.availability).toEqual({
      tumbuh: false,
      bisnis: true,
    });
    expect(items.find((item) => item.name === "Ekspor laporan Excel")?.availability).toEqual({
      tumbuh: false,
      bisnis: true,
    });
    expect(items.find((item) => item.name === "Arus kas uang masuk & keluar")?.availability).toEqual({
      tumbuh: false,
      bisnis: true,
    });
  });

  it("menyediakan batas Tumbuh: 1 gerai, 2 akun, 100 produk, 200 pelanggan, serta staf & member kasir", () => {
    expect(plans.tumbuh.limits).toEqual({
      maxOutlets: 1,
      maxStaff: 2,
      maxProducts: 100,
      maxCustomers: 200,
    });
    expect(hasPlanFeature("tumbuh", "staffManagement")).toBe(true);
    expect(hasPlanFeature("tumbuh", "roleBasedAccess")).toBe(true);
    expect(hasPlanFeature("tumbuh", "customerLookup")).toBe(true);
  });

  it("membentuk kartu pemasaran dengan harga bulanan, tahunan, gerai tambahan, QRIS, dan laporan dasar", () => {
    const cards = Object.fromEntries(getMarketingPlanCards().map((plan) => [plan.id, plan]));

    expect(cards.tumbuh.monthlyPrice).toBe(formatPlanMonthlyPrice("tumbuh"));
    expect(cards.tumbuh.annualPrice).toBe(formatPlanAnnualPrice("tumbuh"));
    expect(cards.bisnis.monthlyPrice).toBe(formatPlanMonthlyPrice("bisnis"));
    expect(cards.bisnis.annualPrice).toBe(formatPlanAnnualPrice("bisnis"));
    expect(cards.tumbuh.extraOutletNote).toBeNull();
    expect(cards.bisnis.extraOutletNote).toContain("Rp49.000/bulan");
    expect(cards.bisnis.extraOutletNote).toContain("Rp490.000/tahun");
    expect(cards.tumbuh.features).toContain("Pembayaran kasir tunai & QRIS (pencatatan manual)");
    expect(cards.tumbuh.features).toContain("Laporan penjualan dasar di layar");
    expect(cards.bisnis.features).toContain("Pembayaran tunai, QRIS (pencatatan manual), kartu debit & kredit EDC");
  });
});
