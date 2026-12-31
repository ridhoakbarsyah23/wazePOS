"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Receipt,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";

type CashflowSummaryEvent = {
  incomeTotal?: number;
  incomeCount?: number;
};

type DashboardMetricsProps = {
  currentSales: number;
  previousSales: number;
  currentTransactions: number;
  previousTransactions: number;
  currentAov: number;
  totalStockUnits: number;
  lowStockCount: number;
  outOfStockCount: number;
  lowStockHref: string;
  showStock?: boolean;
};

export function DashboardMetrics({
  currentSales,
  previousSales,
  currentTransactions,
  previousTransactions,
  currentAov,
  totalStockUnits,
  lowStockCount,
  outOfStockCount,
  lowStockHref,
  showStock = true,
}: DashboardMetricsProps) {
  const money = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val);

  const [liveSales, setLiveSales] = useState<number | null>(null);
  const [liveTransactions, setLiveTransactions] = useState<number | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<CashflowSummaryEvent>).detail;
      if (typeof detail?.incomeTotal === "number") setLiveSales(detail.incomeTotal);
      if (typeof detail?.incomeCount === "number") setLiveTransactions(detail.incomeCount);
    };
    window.addEventListener("wazepos:cashflow-summary", handler);
    return () => window.removeEventListener("wazepos:cashflow-summary", handler);
  }, []);

  const displaySales = liveSales ?? currentSales;
  const displayTransactions = liveTransactions ?? currentTransactions;

  const hasComparableSales = previousSales > 0;
  const salesChange = hasComparableSales
    ? Math.round(((displaySales - previousSales) / previousSales) * 100)
    : 0;
  const isSalesUp = salesChange >= 0;

  const txComparisonText =
    previousTransactions === 0
      ? displayTransactions > 0
        ? "Mulai tercatat periode ini"
        : "Belum ada transaksi"
      : `${displayTransactions - previousTransactions >= 0 ? "+" : ""}${
          displayTransactions - previousTransactions
        } struk dari periode lalu`;

  return (
    <div
      className={`dash-warung grid gap-3.5 sm:grid-cols-2 ${
        showStock ? "xl:grid-cols-4" : "xl:grid-cols-3"
      }`}
    >
      {/* 1. HERO EMERALD CARD — OMZET MASUK */}
      <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#12664b] bg-[radial-gradient(240px_140px_at_100%_0%,rgba(114,229,178,0.22),transparent_68%),linear-gradient(135deg,#073d2f_0%,#0d5842_55%,#167e5b_100%)] p-5 text-white shadow-[0_14px_32px_rgba(7,61,47,0.22)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="m-0 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#a7e3c8]">
              Omzet masuk
            </p>
            <p className="dash-money m-0 mt-2 truncate text-2xl font-bold text-white sm:text-[26px]">
              {money(displaySales)}
            </p>
          </div>
          <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/18 bg-white/12 text-[#8df0c4]">
            <Wallet className="size-4.5" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-white/15 pt-3">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              isSalesUp
                ? "bg-[#72e5b2]/20 text-[#b9f7db]"
                : "bg-rose-400/20 text-rose-200"
            }`}
          >
            {isSalesUp ? (
              <TrendingUp className="size-3" aria-hidden="true" />
            ) : (
              <TrendingDown className="size-3" aria-hidden="true" />
            )}
            <span>
              {hasComparableSales
                ? isSalesUp
                  ? `+${salesChange}%`
                  : `${salesChange}%`
                : displaySales > 0
                  ? "Baru tercatat"
                  : "Belum ada omzet"}
            </span>
          </span>
          {hasComparableSales && (
            <span className="truncate text-[11px] text-[#c7e6d9]">vs periode lalu</span>
          )}
        </div>
      </div>

      {/* 2. STRUK KELUAR */}
      <div className="dash-card flex flex-col justify-between rounded-2xl border border-line bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="m-0 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-ink-muted">
              Struk keluar
            </p>
            <p className="m-0 mt-2 flex items-baseline gap-1.5">
              <span className="dash-num font-mono text-2xl font-bold tracking-tight text-ink sm:text-[26px]">
                {displayTransactions}
              </span>
              <span className="text-xs font-bold text-ink-muted">struk</span>
            </p>
          </div>
          <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-subtle text-brand">
            <Receipt className="size-4.5" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-line-subtle pt-3">
          <span className="truncate text-xs font-semibold text-ink-muted">
            {txComparisonText}
          </span>
        </div>
      </div>

      {/* 3. BELANJA PER STRUK */}
      <div className="dash-card flex flex-col justify-between rounded-2xl border border-line bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="m-0 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-ink-muted">
              Belanja per struk
            </p>
            <p className="dash-money m-0 mt-2 truncate text-2xl font-bold text-ink sm:text-[26px]">
              {money(currentAov)}
            </p>
          </div>
          <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-subtle text-brand">
            <ShoppingBag className="size-4.5" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-line-subtle pt-3">
          <span className="truncate text-xs text-ink-muted">
            Rata-rata belanja tiap pembeli
          </span>
        </div>
      </div>

      {/* 4. KONDISI STOK */}
      {showStock && (
        <Link
          href={lowStockHref}
          aria-label={
            outOfStockCount > 0
              ? `Lihat ${outOfStockCount} produk yang stoknya habis`
              : lowStockCount > 0
                ? `Lihat ${lowStockCount} produk dengan stok menipis`
                : "Buka halaman inventori"
          }
          className="dash-card group flex cursor-pointer flex-col justify-between rounded-2xl border border-line bg-card p-5 shadow-[var(--shadow-card)] transition-all duration-200 hover:border-brand/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="m-0 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-ink-muted">
                Kondisi stok
              </p>
              <p className="m-0 mt-2 flex items-baseline gap-1.5">
                <span className="dash-num font-mono text-2xl font-bold tracking-tight text-ink sm:text-[26px]">
                  {totalStockUnits}
                </span>
                <span className="text-xs font-bold text-ink-muted">unit</span>
              </p>
            </div>
            <div
              className={`grid size-10 shrink-0 place-items-center rounded-xl border ${
                outOfStockCount > 0
                  ? "border-danger-border bg-danger-soft text-danger"
                  : lowStockCount > 0
                    ? "border-warning-border bg-warning-soft text-warning"
                    : "border-line bg-subtle text-brand"
              }`}
            >
              <Boxes className="size-4.5" aria-hidden="true" />
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 border-t border-line-subtle pt-3">
            {outOfStockCount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-soft px-2.5 py-0.5 text-[11px] font-bold text-danger">
                <AlertTriangle className="size-3" aria-hidden="true" />
                <span>{outOfStockCount} produk habis</span>
              </span>
            ) : lowStockCount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-soft px-2.5 py-0.5 text-[11px] font-bold text-warning">
                <AlertTriangle className="size-3" aria-hidden="true" />
                <span>{lowStockCount} produk menipis</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-brand-soft-border bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-deep">
                <CheckCircle2 className="size-3" aria-hidden="true" />
                <span>Semua stok aman</span>
              </span>
            )}
            <ArrowRight
              className="ml-auto size-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand"
              aria-hidden="true"
            />
          </div>
        </Link>
      )}
    </div>
  );
}
