"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  History,
  PiggyBank,
  Plus,
  RefreshCw,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { RupiahInput } from "@/components/ui/rupiah-input";
import { Select } from "@/components/ui/select";
import {
  expenseCategories,
  expenseCategoryLabels,
  type ExpenseCategory,
} from "@/shared/validation/expense";

type CashflowRecent = {
  id: string;
  amount: number;
  category: string;
  note: string | null;
  spentAt: string;
  outletId: string;
};

type CashflowSummary = {
  period: string;
  outletId: string;
  incomeTotal: number;
  incomeCount: number;
  expenseTotal: number;
  expenseCount: number;
  expenseUnavailable?: boolean;
  netTotal: number;
  recent: CashflowRecent[];
  updatedAt: string;
};

function formatMoney(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function DashboardCashflow({
  selectedPeriod,
  selectedOutletId,
  outlets,
  defaultOutletId,
  initialIncomeTotal,
  initialIncomeCount,
  initialExpenseTotal,
  initialExpenseCount,
  initialRecent,
  initialExpenseUnavailable = false,
}: {
  selectedPeriod: string;
  selectedOutletId: string;
  outlets: Array<{ id: string; name: string }>;
  defaultOutletId: string;
  initialIncomeTotal: number;
  initialIncomeCount: number;
  initialExpenseTotal: number;
  initialExpenseCount: number;
  initialRecent: CashflowRecent[];
  initialExpenseUnavailable?: boolean;
}) {
  const router = useRouter();
  const [summary, setSummary] = useState<CashflowSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formOutletId, setFormOutletId] = useState(defaultOutletId);
  const [formCategory, setFormCategory] = useState<ExpenseCategory>("belanja");
  const [formAmount, setFormAmount] = useState(0);
  const [formNote, setFormNote] = useState("");
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [maxFormDate] = useState(() =>
    new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const intervalRef = useRef<number | null>(null);
  const errorCountRef = useRef(0);
  const fetchSummaryRef = useRef<(mode?: "auto" | "manual") => Promise<void>>(async () => {});
  const hasOutlets = outlets.length > 0;

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const schedulePolling = useCallback(() => {
    stopPolling();
    const delay =
      errorCountRef.current <= 0 ? 60000 : errorCountRef.current === 1 ? 90000 : 120000;
    intervalRef.current = window.setInterval(() => {
      void fetchSummaryRef.current("auto");
    }, delay);
  }, [stopPolling]);

  const fetchSummary = useCallback(
    async (mode: "auto" | "manual" = "auto") => {
      if (mode === "manual") {
        setRefreshing(true);
        setError(null);
      }
      try {
        const params = new URLSearchParams({ period: selectedPeriod });
        if (selectedOutletId !== "all") params.set("outlet", selectedOutletId);
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 15000);
        const response = await fetch(`/api/cashflow/summary?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        window.clearTimeout(timeout);
        if (!response.ok) throw new Error("fetch-failed");
        const data = (await response.json()) as CashflowSummary;
        setSummary(data);
        window.dispatchEvent(new CustomEvent("wazepos:cashflow-summary", { detail: data }));
        errorCountRef.current = 0;
        if (mode === "auto") schedulePolling();
      } catch {
        setError("Gagal memuat arus kas terbaru.");
        errorCountRef.current += 1;
        if (mode === "auto") schedulePolling();
      } finally {
        if (mode === "manual") setRefreshing(false);
        else setLoading(false);
      }
    },
    [selectedPeriod, selectedOutletId, schedulePolling],
  );

  function handleOpenForm() {
    setFormOutletId(defaultOutletId);
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormError(
      expenseUnavailable
        ? "Fitur uang keluar belum aktif di database. Jalankan migrasi terbaru dahulu."
        : null,
    );
    setIsFormOpen(true);
  }

  useEffect(() => {
    fetchSummaryRef.current = fetchSummary;
  }, [fetchSummary]);

  useEffect(() => {
    schedulePolling();

    const handleVisibility = () => {
      if (document.hidden) {
        stopPolling();
      } else {
        void fetchSummaryRef.current("auto");
        schedulePolling();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [schedulePolling, stopPolling]);

  const incomeTotal = summary?.incomeTotal ?? initialIncomeTotal;
  const incomeCount = summary?.incomeCount ?? initialIncomeCount;
  const expenseTotal = summary?.expenseTotal ?? initialExpenseTotal;
  const expenseCount = summary?.expenseCount ?? initialExpenseCount;
  const netTotal = summary ? summary.netTotal : incomeTotal - expenseTotal;
  const recent = summary?.recent ?? initialRecent;
  const expenseUnavailable = summary?.expenseUnavailable ?? initialExpenseUnavailable;
  const expenseWriteDisabled = expenseUnavailable || !hasOutlets;
  const updatedLabel = summary ? formatTime(summary.updatedAt) : null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (expenseUnavailable) {
      setFormError("Fitur uang keluar belum aktif di database. Jalankan migrasi terbaru dahulu.");
      return;
    }
    if (!hasOutlets || formOutletId === "all" || !outlets.some((item) => item.id === formOutletId)) {
      setFormError("Belum ada gerai untuk mencatat pengeluaran.");
      return;
    }
    if (formAmount < 1) {
      setFormError("Nominal minimal Rp1.");
      return;
    }
    if (!formDate) {
      setFormError("Tanggal pengeluaran wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outletId: formOutletId,
          category: formCategory,
          amount: formAmount,
          note: formNote.trim() ? formNote.trim() : null,
          spentAt: new Date(`${formDate}T12:00:00+07:00`).toISOString(),
        }),
      });
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) {
        setFormError(data?.message ?? "Pengeluaran gagal disimpan.");
        return;
      }
      setIsFormOpen(false);
      setFormAmount(0);
      setFormNote("");
      await fetchSummary("manual");
      router.refresh();
    } catch {
      setFormError("Pengeluaran gagal disimpan. Silakan coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="dash-warung overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow-card)]">
      {/* Header Bar */}
      <div className="flex flex-col gap-3 border-b border-line-subtle px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <p className="dash-kicker m-0 font-mono">
            <span className="dash-live-dot" aria-hidden="true" />
            Arus kas realtime
          </p>
          <h2 className="m-0 mt-1 flex items-center gap-2 text-base font-extrabold text-ink">
            <Wallet className="size-4 shrink-0 text-brand" aria-hidden="true" />
            Uang masuk &amp; keluar
          </h2>
          <p className="m-0 mt-0.5 text-xs leading-5 text-ink-muted">
            {updatedLabel
              ? `Diperbarui ${updatedLabel} WIB · tiap 60 detik`
              : "Angka awal dari server · diperbarui tiap 60 detik"}
            {error ? ` · ${error}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fetchSummary("manual")}
            disabled={refreshing || loading}
          >
            <RefreshCw
              className={`size-3.5 ${refreshing ? "animate-spin text-brand" : ""}`}
              aria-hidden="true"
            />
            <span>{refreshing ? "Memuat..." : "Perbarui"}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleOpenForm}
            disabled={expenseWriteDisabled}
            title={
              expenseUnavailable
                ? "Butuh migrasi database terbaru"
                : hasOutlets
                  ? "Catat belanja atau biaya warung"
                  : "Belum ada gerai"
            }
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Catat keluar</span>
          </Button>
        </div>
      </div>

      {/* 2-Column Split: Financial Summary on Left, Expense Ledger on Right */}
      <div className="grid lg:grid-cols-[1.15fr_0.85fr]">
        <div className="grid gap-3 p-5 sm:grid-cols-3 lg:grid-cols-1 lg:border-r lg:border-line-subtle xl:grid-cols-3">
          <div className="flex flex-col justify-between rounded-xl border border-brand-soft-border bg-brand-soft/65 p-4">
            <p className="m-0 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-brand-deep">
              <ArrowUpCircle className="size-3.5" aria-hidden="true" />
              Uang masuk
            </p>
            <div className="mt-3">
              <p className="dash-money m-0 truncate text-lg font-bold text-ink sm:text-xl">
                {formatMoney(incomeTotal)}
              </p>
              <p className="m-0 mt-1 text-[11px] font-semibold text-ink-muted">
                {incomeCount} struk lunas
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-danger-border bg-danger-soft/75 p-4">
            <p className="m-0 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-danger">
              <ArrowDownCircle className="size-3.5" aria-hidden="true" />
              Uang keluar
            </p>
            <div className="mt-3">
              <p className="dash-money m-0 truncate text-lg font-bold text-ink sm:text-xl">
                {formatMoney(expenseTotal)}
              </p>
              <p className="m-0 mt-1 text-[11px] font-semibold text-ink-muted">
                {expenseCount} catatan biaya
              </p>
            </div>
          </div>

          <div
            className={`flex flex-col justify-between rounded-xl border p-4 ${
              netTotal >= 0
                ? "border-line bg-subtle"
                : "border-danger-border bg-danger-soft/75"
            }`}
          >
            <p className="m-0 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-ink-secondary">
              <PiggyBank className="size-3.5 text-brand" aria-hidden="true" />
              Kas bersih
            </p>
            <div className="mt-3">
              <p
                className={`dash-money m-0 truncate text-lg font-bold sm:text-xl ${
                  netTotal >= 0 ? "text-brand-deep" : "text-danger"
                }`}
              >
                {formatMoney(netTotal)}
              </p>
              <p className="m-0 mt-1 text-[11px] font-semibold text-ink-muted">
                Masuk - keluar
              </p>
            </div>
          </div>
        </div>

        {/* Right Side: Live Recent Expense Ledger */}
        <div className="flex flex-col border-t border-line-subtle lg:border-t-0">
          <div className="flex items-center justify-between border-b border-line-subtle bg-subtle/50 px-5 py-3">
            <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold text-ink">
              <History className="size-3.5 text-brand" aria-hidden="true" />
              Pengeluaran terbaru
            </h3>
            <Link
              href="/cashflow"
              className="text-xs font-bold text-brand-deep hover:underline"
            >
              Lihat semua
            </Link>
          </div>
          {recent.length === 0 ? (
            <div className="grid flex-1 place-items-center px-5 py-6 text-center">
              <p className="m-0 max-w-xs text-xs leading-5 text-ink-muted">
                Belum ada pengeluaran periode ini. Catat belanja kulakan atau biaya pertama.
              </p>
            </div>
          ) : (
            <ul className="m-0 max-h-56 divide-y divide-line-subtle overflow-y-auto p-0">
              {recent.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-5 py-2.5 transition-colors hover:bg-subtle/60"
                >
                  <div className="min-w-0">
                    <p className="m-0 truncate text-xs font-bold text-ink">
                      {expenseCategoryLabels[(item.category as ExpenseCategory) ?? "lainnya"] ??
                        item.category}
                    </p>
                    <p className="m-0 truncate text-[11px] text-ink-muted">
                      {item.note ? `${item.note} · ` : ""}
                      {formatTime(item.spentAt)} WIB
                    </p>
                  </div>
                  <p className="dash-money m-0 shrink-0 text-xs font-bold text-danger">
                    -{formatMoney(item.amount)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {isFormOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Catat pengeluaran"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl border border-line bg-card p-5 shadow-[var(--shadow-elevated)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="m-0 text-base font-extrabold text-ink">Catat uang keluar</h3>
                <p className="m-0 mt-0.5 text-xs text-ink-muted">
                  Belanja, gaji, sewa, dan biaya warung.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="grid size-8 cursor-pointer place-items-center rounded-lg text-ink-muted transition hover:bg-surface-hover hover:text-ink"
                aria-label="Tutup form pengeluaran"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid gap-3.5">
              <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
                Gerai
                <Select
                  value={formOutletId}
                  onChange={(e) => setFormOutletId(e.target.value)}
                  className="text-xs"
                >
                  {outlets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
                Keperluan
                <Select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as ExpenseCategory)}
                  className="text-xs"
                >
                  {expenseCategories.map((category) => (
                    <option key={category} value={category}>
                      {expenseCategoryLabels[category]}
                    </option>
                  ))}
                </Select>
              </label>

              <div className="grid gap-1.5 text-xs font-bold text-ink-secondary">
                <label htmlFor="cashflow-amount">Nominal keluar</label>
                <RupiahInput id="cashflow-amount" value={formAmount} onChange={setFormAmount} required />
              </div>

              <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
                Tanggal keluar
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  max={maxFormDate}
                  className="h-10 rounded-xl border border-line-strong bg-subtle px-3 text-xs font-semibold text-ink outline-none transition focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12"
                />
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
                Catatan (opsional)
                <input
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  maxLength={200}
                  placeholder="Contoh: kulakan beras 10 kg"
                  className="h-10 rounded-xl border border-line-strong bg-subtle px-3 text-xs font-semibold text-ink outline-none transition placeholder:font-normal placeholder:text-ink-subtle focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12"
                />
              </label>

              {formError && (
                <p className="m-0 rounded-xl border border-danger-border bg-danger-soft px-3 py-2 text-xs font-bold text-danger">
                  {formError}
                </p>
              )}

              <Button type="submit" disabled={saving} className="mt-1 h-11 w-full">
                {saving ? "Menyimpan..." : "Simpan pengeluaran"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
