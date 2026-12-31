"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  Crown,
  RotateCw,
  ShoppingCart,
  Store,
} from "lucide-react";
import { DashboardClock } from "@/components/dashboard/dashboard-clock";
import { Button } from "@/components/ui/button";
import { isPlanId, plans } from "@/shared/billing/plans";

export type PeriodKey = "today" | "7d" | "30d";

export function DashboardHeader({
  userName,
  businessName,
  activeOutletName,
  outlets,
  selectedOutletId,
  selectedOutletSlug,
  selectedPeriod,
  trialDaysRemaining,
  currentPlan = "tumbuh",
  showOutletFilter = true,
}: {
  userName: string;
  businessName: string;
  activeOutletName: string;
  outlets: Array<{ id: string; name: string; slug?: string }>;
  selectedOutletId: string;
  selectedOutletSlug?: string;
  selectedPeriod: PeriodKey;
  trialDaysRemaining?: number | null;
  currentPlan?: string;
  showOutletFilter?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  function navigateFilter(newPeriod: PeriodKey, newOutletId: string) {
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("period", newPeriod);
      if (newOutletId !== "all") {
        params.set("outlet", newOutletId);
      } else {
        params.delete("outlet");
      }
      router.push(`/dashboard?${params.toString()}`);
    });
  }

  function handleRefresh() {
    startTransition(() => {
      router.refresh();
    });
  }

  const cashierHref = selectedOutletSlug
    ? `/pos/${encodeURIComponent(selectedOutletSlug)}`
    : selectedOutletId !== "all"
      ? `/pos?outlet=${encodeURIComponent(selectedOutletId)}`
      : "/pos";
  const planLabel = isPlanId(currentPlan) ? plans[currentPlan].name : currentPlan.toUpperCase();

  return (
    <header className="dash-warung space-y-4">
      {/* Open Editorial Top Row */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="dash-kicker font-mono">
              <span className="dash-live-dot" aria-hidden="true" />
              Buku kas harian
            </span>
            <DashboardClock />
          </div>

          <h1 className="m-0 truncate font-display text-[30px] font-normal leading-[1.12] tracking-[-0.015em] text-ink sm:text-[38px]">
            Halo, {userName}
          </h1>

          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-ink-muted sm:text-sm">
            <span className="inline-flex items-center gap-1.5 font-bold text-ink">
              <Store className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
              <span>{businessName}</span>
            </span>
            <span aria-hidden="true" className="text-ink-subtle">
              ·
            </span>
            <span>{selectedOutletId === "all" ? "Semua gerai" : activeOutletName}</span>
            <span aria-hidden="true" className="text-ink-subtle">
              ·
            </span>
            {trialDaysRemaining !== null && trialDaysRemaining !== undefined ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-soft px-2.5 py-0.5 text-xs font-bold text-warning">
                <Crown className="size-3" aria-hidden="true" />
                <span>
                  Trial {planLabel} · sisa {trialDaysRemaining} hari
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-brand-soft-border bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand-deep">
                <CheckCircle2 className="size-3" aria-hidden="true" />
                <span>{planLabel} aktif</span>
              </span>
            )}
          </div>
        </div>

        {/* Action Cluster */}
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={handleRefresh}
            className="h-10 text-xs"
            title="Perbarui data terbaru"
          >
            <RotateCw
              className={`size-3.5 ${isPending ? "animate-spin text-brand" : ""}`}
              aria-hidden="true"
            />
            <span>{isPending ? "Memuat..." : "Perbarui"}</span>
          </Button>

          <Button asChild className="h-10 text-xs sm:px-5">
            <Link href={cashierHref}>
              <ShoppingCart className="size-4" aria-hidden="true" />
              <span>Buka Kasir POS</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Sleek Floating Command Toolbar: Period + Outlet */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-card p-2 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between sm:px-3">
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="sr-only">Pilih periode laporan</legend>
          <div
            role="radiogroup"
            aria-label="Pilih periode laporan"
            className="inline-flex w-full items-center gap-1 rounded-xl bg-subtle p-1 sm:w-auto"
          >
            {(
              [
                { key: "today", label: "Hari ini" },
                { key: "7d", label: "7 hari" },
                { key: "30d", label: "30 hari" },
              ] as const
            ).map((option) => {
              const active = selectedPeriod === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={isPending}
                  onClick={() => navigateFilter(option.key, selectedOutletId)}
                  className={`flex-1 shrink-0 cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-wait disabled:opacity-60 sm:flex-none ${
                    active
                      ? "bg-[#083f30] text-white shadow-xs dark:bg-brand"
                      : "text-ink-muted hover:bg-card hover:text-ink"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {showOutletFilter && (
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <label
              htmlFor="dashboard-outlet-filter"
              className="hidden shrink-0 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-ink-subtle md:inline"
            >
              Gerai
            </label>
            <div className="relative min-w-0 flex-1 sm:flex-none">
              <select
                id="dashboard-outlet-filter"
                value={selectedOutletId}
                disabled={isPending}
                onChange={(e) => navigateFilter(selectedPeriod, e.target.value)}
                className="h-9 w-full cursor-pointer appearance-none rounded-xl border border-line bg-subtle pl-9 pr-8 text-xs font-bold text-ink transition-colors duration-150 hover:border-brand/50 focus:border-brand focus:bg-card focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-wait disabled:opacity-60 sm:w-auto"
              >
                <option value="all">Semua gerai</option>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <Store
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-brand"
                aria-hidden="true"
              />
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-subtle"
                aria-hidden="true"
              />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
