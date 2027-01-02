"use client";

import { ArrowRight, CheckCircle2, Circle, FileSpreadsheet, X } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

const dismissListeners = new Set<() => void>();

function getDismissStorageKey(businessId?: string) {
  return `wazepos:onboarding-dismissed:${businessId || "default"}`;
}

function subscribeDismiss(onStoreChange: () => void) {
  dismissListeners.add(onStoreChange);
  const handleStorage = () => onStoreChange();
  window.addEventListener("storage", handleStorage);
  return () => {
    dismissListeners.delete(onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function readDismissedSnapshot(businessId?: string) {
  try {
    return window.localStorage.getItem(getDismissStorageKey(businessId)) === "1";
  } catch {
    return false;
  }
}

export function DashboardOnboardingChecklist({
  businessId,
  hasCategories,
  hasProducts,
  hasSales,
  outletSlug,
}: {
  businessId?: string;
  hasCategories: boolean;
  hasProducts: boolean;
  hasSales: boolean;
  outletSlug: string;
}) {
  const isDismissed = useSyncExternalStore(
    subscribeDismiss,
    () => readDismissedSnapshot(businessId),
    () => false,
  );

  if (isDismissed || (hasCategories && hasProducts && hasSales)) return null;

  const progress =
    ((1 + (hasCategories ? 1 : 0) + (hasProducts ? 1 : 0) + (hasSales ? 1 : 0)) / 4) * 100;

  function handleDismiss() {
    try {
      window.localStorage.setItem(getDismissStorageKey(businessId), "1");
    } catch {
      // Abaikan jika browser membatasi akses localStorage
    }
    dismissListeners.forEach((listener) => listener());
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-brand-soft-border bg-card shadow-[var(--shadow-card)]">
      <div className="flex items-start justify-between gap-3 border-b border-line-subtle bg-brand-soft/45 px-5 py-4 sm:items-center">
        <div className="min-w-0">
          <h2 className="m-0 text-sm font-extrabold tracking-tight text-ink">
            Langkah Memulai wazePOS
          </h2>
          <p className="m-0 mt-0.5 text-xs text-ink-muted">
            Selesaikan langkah berikut agar toko Anda siap beroperasi.
          </p>
          <div className="mt-2 flex items-center gap-2 sm:hidden">
            <span className="text-[11px] font-extrabold text-brand-deep">
              {Math.round(progress)}% Selesai
            </span>
            <div className="relative flex h-1.5 w-24 overflow-hidden rounded-full bg-line">
              <div
                className="absolute h-full rounded-full bg-brand transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden items-center gap-3 sm:flex">
            <span className="text-[11px] font-extrabold text-brand-deep">
              {Math.round(progress)}% Selesai
            </span>
            <div className="relative flex h-2 w-24 overflow-hidden rounded-full bg-line">
              <div
                className="absolute h-full rounded-full bg-brand transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup panduan memulai"
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-subtle transition hover:bg-surface-hover hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-px bg-line-subtle sm:grid-cols-2 xl:grid-cols-4">
        {/* Step 1: Profil */}
        <div className="bg-card p-5">
          <div className="flex items-start gap-3">
            <div className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
              <CheckCircle2 className="size-4" />
            </div>
            <div>
              <h3 className="m-0 text-xs font-extrabold text-ink">1. Profil Usaha</h3>
              <p className="m-0 mt-1 text-[11px] leading-relaxed text-ink-muted">
                Toko Anda sudah berhasil dibuat dan siap dikonfigurasi.
              </p>
            </div>
          </div>
        </div>

        {/* Step 2: Tambah Kategori */}
        <div className="bg-card p-5">
          <div className="flex items-start gap-3">
            <div
              className={`grid size-6 shrink-0 place-items-center rounded-full ${
                hasCategories ? "bg-brand-soft text-brand" : "bg-subtle text-ink-subtle"
              }`}
            >
              {hasCategories ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
            </div>
            <div>
              <h3 className="m-0 text-xs font-extrabold text-ink">2. Tambah Kategori</h3>
              <p className="m-0 mt-1 text-[11px] leading-relaxed text-ink-muted">
                Buat kategori menu agar produk mudah dicari dan laporan lebih rapi.
              </p>
              {!hasCategories && (
                <Link
                  href="/categories"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-brand-hover"
                >
                  Tambah <ArrowRight className="size-3" />
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Step 3: Tambah Produk */}
        <div className="bg-card p-5">
          <div className="flex items-start gap-3">
            <div
              className={`grid size-6 shrink-0 place-items-center rounded-full ${
                hasProducts ? "bg-brand-soft text-brand" : "bg-subtle text-ink-subtle"
              }`}
            >
              {hasProducts ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
            </div>
            <div>
              <h3 className="m-0 text-xs font-extrabold text-ink">3. Tambah Produk</h3>
              <p className="m-0 mt-1 text-[11px] leading-relaxed text-ink-muted">
                Tambah manual atau impor banyak produk sekaligus dari Excel/CSV.
              </p>
              {!hasProducts && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {hasCategories && (
                    <Link
                      href="/products?add=1"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-brand-hover"
                    >
                      Tambah <ArrowRight className="size-3" />
                    </Link>
                  )}
                  <Link
                    href="/products?import=1"
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors ${
                      hasCategories
                        ? "border border-line-strong bg-card text-ink hover:border-brand hover:bg-brand-soft/60 hover:text-brand-deep"
                        : "bg-brand text-white hover:bg-brand-hover"
                    }`}
                  >
                    <FileSpreadsheet className="size-3" />
                    Import Excel/CSV
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 4: Lakukan Transaksi */}
        <div className="bg-card p-5">
          <div className="flex items-start gap-3">
            <div
              className={`grid size-6 shrink-0 place-items-center rounded-full ${
                hasSales ? "bg-brand-soft text-brand" : "bg-subtle text-ink-subtle"
              }`}
            >
              {hasSales ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
            </div>
            <div>
              <h3 className="m-0 text-xs font-extrabold text-ink">4. Transaksi Kasir</h3>
              <p className="m-0 mt-1 text-[11px] leading-relaxed text-ink-muted">
                Coba lakukan 1 transaksi penjualan pertama Anda.
              </p>
              {!hasSales && hasProducts && (
                <Link
                  href={`/pos/${outletSlug}`}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-card px-3 py-1.5 text-[11px] font-bold text-ink transition-colors hover:border-brand hover:bg-brand-soft/60 hover:text-brand-deep"
                >
                  Buka Kasir <ArrowRight className="size-3" />
                </Link>
              )}
              {!hasSales && !hasProducts && (
                <p className="m-0 mt-3 text-[10px] font-semibold italic text-ink-subtle">
                  (Tambah produk dulu)
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
