import Link from "next/link";
import {
  BarChart3,
  CheckCircle2,
  Package,
  Settings2,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Warehouse,
} from "lucide-react";
import { DashboardSalesChart } from "@/components/dashboard/dashboard-sales-chart";

type SalesPoint = {
  key: string;
  label: string;
  revenue: number;
  transactions: number;
};

const actions = [
  {
    href: "/products",
    label: "Produk",
    description: "Atur katalog dan harga",
    icon: Package,
  },
  {
    href: "/inventory",
    label: "Stok",
    description: "Pantau dan koreksi stok",
    icon: Warehouse,
  },
  {
    href: "/reports",
    label: "Laporan",
    description: "Tinjau performa usaha",
    icon: BarChart3,
  },
  {
    href: "/settings",
    label: "Pengaturan",
    description: "Kelola usaha, gerai, dan kategori",
    icon: Settings2,
  },
] as const;

export function DashboardOverview({
  chartPoints,
  periodLabel,
  currentTransactions,
  selectedOutletId,
  selectedOutletSlug,
  showSalesChart = true,
  showReportsAction = true,
  showInventoryAction = true,
}: {
  chartPoints: SalesPoint[];
  periodLabel: string;
  currentTransactions: number;
  selectedOutletId: string;
  selectedOutletSlug?: string;
  showSalesChart?: boolean;
  showReportsAction?: boolean;
  showInventoryAction?: boolean;
}) {
  const cashierHref = selectedOutletSlug
    ? `/pos/${encodeURIComponent(selectedOutletSlug)}`
    : selectedOutletId === "all"
      ? "/pos"
      : `/pos?outlet=${encodeURIComponent(selectedOutletId)}`;

  const visibleActions = actions.filter(
    (action) =>
      (showReportsAction || action.href !== "/reports") &&
      (showInventoryAction || action.href !== "/inventory"),
  );

  return (
    <section
      className={`dash-warung grid min-w-0 gap-4 ${
        showSalesChart ? "xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]" : "grid-cols-1"
      }`}
    >
      {showSalesChart && (
        <div className="dash-card min-w-0 rounded-2xl border border-line bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex flex-col gap-3 border-b border-line-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="dash-kicker m-0">Catatan omzet</p>
              <h2 className="m-0 mt-1 flex items-center gap-2 text-base font-extrabold text-ink">
                <TrendingUp className="size-4 shrink-0 text-brand" aria-hidden="true" />
                Tren {periodLabel.toLowerCase()}
              </h2>
              <p className="m-0 mt-0.5 text-xs leading-5 text-ink-muted">
                Pilih batang grafik untuk melihat rincian tiap struk.
              </p>
            </div>
            <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-line bg-subtle px-3 py-1 text-xs font-bold text-ink">
              <CheckCircle2 className="size-3.5 text-brand" aria-hidden="true" />
              <span className="dash-num">{currentTransactions} struk</span>
            </span>
          </div>
          <div className="pt-4">
            <DashboardSalesChart points={chartPoints} />
          </div>
        </div>
      )}

      <aside className="dash-card rounded-2xl border border-line bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex items-start gap-2.5 border-b border-line-subtle pb-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-brand-soft-border bg-brand-soft text-brand">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="m-0 text-sm font-extrabold text-ink">Langkah berikutnya</h2>
            <p className="m-0 mt-0.5 text-xs leading-5 text-ink-muted">
              Lanjut kerja tanpa cari menu.
            </p>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
          <Link
            href={cashierHref}
            className="group flex min-h-18 cursor-pointer items-center gap-3 rounded-xl border border-brand bg-brand p-3.5 text-white shadow-[0_3px_12px_rgba(25,135,96,0.22)] transition-colors duration-150 hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/15 text-white">
              <ShoppingCart className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <strong className="block text-sm font-extrabold">Buka kasir</strong>
              <span className="block text-xs text-white/80">Mulai transaksi baru</span>
            </span>
          </Link>

          {visibleActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="group flex min-h-[4.25rem] cursor-pointer items-center gap-3 rounded-xl border border-line bg-card p-3 transition-colors duration-150 hover:border-brand/50 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-brand-soft-border bg-brand-soft text-brand">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <strong className="block text-sm font-bold text-ink">{action.label}</strong>
                  <span className="block truncate text-xs leading-5 text-ink-muted">
                    {action.description}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </aside>
    </section>
  );
}
