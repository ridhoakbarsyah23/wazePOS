import { and, desc, eq, sql } from "drizzle-orm";
import {
  Banknote,
  CalendarDays,
  CreditCard,
  ExternalLink,
  History,
  QrCode,
  ReceiptText,
  RotateCcw,
  Search,
  Store,
  UserRound,
  UserRoundCheck,
} from "lucide-react";
import Link from "next/link";
import { AppFooter } from "@/components/shared/app-footer";
import { AppHeader } from "@/components/shared/app-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  FilterPanel,
  PageContainer,
  PageHeader,
  SectionCard,
  StatCard,
} from "@/components/ui/page-shell";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { db } from "@/db";
import { customer, outlet, sale, user } from "@/db/schema";
import { requireDashboardAccess } from "@/server/access/dashboard-access";
import { normalizePlan } from "@/shared/billing/plans";
import {
  TRANSACTIONS_PAGE_SIZE,
  getPageNumbers,
  pageDisabledClass,
  pageLinkClass,
} from "@/shared/pagination";
import { formatReportRange, paymentLabel } from "@/server/pos/reporting";
import {
  buildSaleFilterConditions,
  buildSaleFilterQuery,
  parseSaleFilterParams,
} from "@/server/pos/sale-filters";

function paymentIcon(method: string) {
  if (method === "cash") return <Banknote className="size-3.5 text-brand" />;
  if (method === "qris") return <QrCode className="size-3.5 text-brand" />;
  return <CreditCard className="size-3.5 text-brand" />;
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    outlet?: string;
    from?: string;
    to?: string;
    payment?: string;
    status?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const access = await requireDashboardAccess();
  if (!access.ok) return access.lockout;
  const { session, membership, currentSubscription, subDetails, allowDarkMode } = access;

  const params = await searchParams;
  const saleFilters = parseSaleFilterParams(params);
  const { fromKey, toKey, paymentMethod, transactionStatus, invoiceQuery, currentPage } =
    saleFilters;

  const outlets = await db
    .select({ id: outlet.id, name: outlet.name, slug: outlet.slug })
    .from(outlet)
    .where(eq(outlet.businessId, membership.businessId))
    .orderBy(outlet.name);
  const activeOutlet = outlets.find((item) => item.id === params.outlet) ?? null;

  const filterConditions = buildSaleFilterConditions(saleFilters, {
    businessId: membership.businessId,
    outletId: activeOutlet?.id ?? null,
    cashierId: membership.role === "cashier" ? session.user.id : null,
  });

  const summary = await db
    .select({
      count: sql<number>`count(*)::int`,
      completedTotal: sql<number>`coalesce(sum(case when ${sale.status} = 'completed' then ${sale.total} else 0 end), 0)::int`,
      voidedCount: sql<number>`count(*) filter (where ${sale.status} = 'voided')::int`,
    })
    .from(sale)
    .where(and(...filterConditions));

  const resultCount = Number(summary[0]?.count ?? 0);
  const completedTotal = Number(summary[0]?.completedTotal ?? 0);
  const voidedCount = Number(summary[0]?.voidedCount ?? 0);

  const totalPages = Math.max(Math.ceil(resultCount / TRANSACTIONS_PAGE_SIZE), 1);
  const page = Math.min(currentPage, totalPages);
  const hasNext = page < totalPages;
  const pageRows = await db
    .select({
      id: sale.id,
      invoiceNumber: sale.invoiceNumber,
      status: sale.status,
      total: sale.total,
      paymentMethod: sale.paymentMethod,
      createdAt: sale.createdAt,
      outletName: outlet.name,
      cashierName: user.name,
      customerName: customer.name,
    })
    .from(sale)
    .innerJoin(outlet, eq(outlet.id, sale.outletId))
    .innerJoin(user, eq(user.id, sale.cashierId))
    .leftJoin(customer, eq(customer.id, sale.customerId))
    .where(and(...filterConditions))
    .orderBy(desc(sale.createdAt), desc(sale.id))
    .limit(TRANSACTIONS_PAGE_SIZE)
    .offset((page - 1) * TRANSACTIONS_PAGE_SIZE);
  const rangeStart = resultCount === 0 ? 0 : (page - 1) * TRANSACTIONS_PAGE_SIZE + 1;
  const rangeEnd = rangeStart + pageRows.length - 1;

  function pageHref(targetPage: number) {
    const search = buildSaleFilterQuery(saleFilters, { outletId: activeOutlet?.id ?? null });
    if (targetPage > 1) search.set("page", String(targetPage));
    const queryString = search.toString();
    return queryString ? `/transactions?${queryString}` : "/transactions";
  }

  const pageNumbers = getPageNumbers(page, totalPages);
  const headerOutlets = [{ id: "all", name: "Semua Gerai" }, ...outlets];

  return (
    <AppHeader
      businessName={membership.businessName}
      userName={session.user.name}
      outletName={activeOutlet?.name ?? "Semua Gerai"}
      outlets={headerOutlets}
      activeOutletId={activeOutlet?.id ?? "all"}
      role={membership.role}
      trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
      subscriptionExpiredMessage={subDetails.isExpired ? subDetails.message : null}
      allowDarkMode={allowDarkMode}
      plan={normalizePlan(currentSubscription?.plan)}
    >
      <PageContainer className="space-y-6">
        <PageHeader
          icon={<History className="size-5" />}
          kicker="Riwayat Transaksi"
          title="Semua transaksi"
          description={
            membership.role === "cashier"
              ? "Lihat transaksi yang Anda proses dan buka kembali detail struknya."
              : "Periksa transaksi seluruh gerai dan buka detail struk kapan saja."
          }
          actions={
            <Badge variant="outline" className="text-xs">
              <CalendarDays className="size-3.5 text-brand" />
              Periode {formatReportRange(fromKey, toKey)}
            </Badge>
          }
        />

        <div className="grid gap-3.5 sm:grid-cols-3">
          <StatCard
            label="Ditemukan"
            value={resultCount}
            subtext="Total struk sesuai filter"
            icon={<ReceiptText className="size-4.5" />}
          />
          <StatCard
            label="Nilai selesai"
            value={`Rp ${completedTotal.toLocaleString("id-ID")}`}
            subtext="Transaksi berstatus selesai"
            tone="brand"
            icon={<Banknote className="size-4.5" />}
          />
          <StatCard
            label="Dibatalkan"
            value={voidedCount}
            subtext={voidedCount > 0 ? "Stok otomatis dikembalikan" : "Tidak ada pembatalan"}
            tone={voidedCount > 0 ? "danger" : "default"}
            icon={<RotateCcw className="size-4.5" />}
          />
        </div>

        <FilterPanel
          title="Cari transaksi"
          description="Gunakan filter periode, gerai, atau nomor invoice untuk menemukan struk lebih cepat."
          action={
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold text-ink-muted transition hover:bg-surface-hover hover:text-brand-deep"
            >
              <RotateCcw className="size-3.5" /> Reset
            </Link>
          }
        >
          <form
            action="/transactions"
            method="get"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end"
          >
            <label className="relative grid gap-1.5 text-xs font-bold text-ink-secondary sm:col-span-2 lg:col-span-2">
              Nomor invoice
              <Search className="pointer-events-none absolute bottom-3 left-3 size-4 text-ink-subtle" />
              <input
                name="q"
                defaultValue={invoiceQuery}
                maxLength={80}
                placeholder="Cari invoice..."
                className="h-10 rounded-xl border border-line-strong bg-subtle pl-9 pr-3 text-sm text-ink outline-none transition placeholder:text-ink-subtle focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
              <span className="flex items-center gap-1.5">
                <CalendarDays aria-hidden="true" className="size-3.5 text-brand" /> Dari
              </span>
              <span className="relative block">
                <input
                  type="date"
                  name="from"
                  defaultValue={fromKey}
                  className="date-picker-modern h-10 w-full rounded-xl border border-line-strong bg-subtle px-3 pr-10 text-sm font-semibold text-ink outline-none transition focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12"
                />
                <CalendarDays
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-brand"
                />
              </span>
            </label>

            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
              <span className="flex items-center gap-1.5">
                <CalendarDays aria-hidden="true" className="size-3.5 text-brand" /> Sampai
              </span>
              <span className="relative block">
                <input
                  type="date"
                  name="to"
                  defaultValue={toKey}
                  className="date-picker-modern h-10 w-full rounded-xl border border-line-strong bg-subtle px-3 pr-10 text-sm font-semibold text-ink outline-none transition focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12"
                />
                <CalendarDays
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-brand"
                />
              </span>
            </label>

            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
              Status
              <Select name="status" defaultValue={transactionStatus ?? "all"}>
                <option value="all">Semua status</option>
                <option value="completed">Selesai</option>
                <option value="voided">Dibatalkan</option>
              </Select>
            </label>

            <Button type="submit">Tampilkan</Button>

            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary sm:col-span-1 lg:col-span-3">
              Gerai
              <Select name="outlet" defaultValue={activeOutlet?.id ?? "all"}>
                <option value="all">Semua gerai</option>
                {outlets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </label>

            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary sm:col-span-1 lg:col-span-3">
              Pembayaran
              <Select name="payment" defaultValue={paymentMethod ?? "all"}>
                <option value="all">Semua metode</option>
                <option value="cash">Tunai</option>
                <option value="qris">QRIS</option>
                <option value="debit">Kartu debit</option>
                <option value="credit">Kartu kredit</option>
              </Select>
            </label>
          </form>
        </FilterPanel>

        <SectionCard
          icon={<ReceiptText className="size-4.5" />}
          title="Daftar transaksi"
          description="Klik detail untuk meninjau struk, mencetak ulang, atau membagikan via WhatsApp."
          action={
            <Badge variant="outline">
              {resultCount > 0 ? `Halaman ${page} dari ${totalPages}` : "Belum ada transaksi"}
            </Badge>
          }
          contentClassName="p-0"
        >
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Gerai &amp; kasir</TableHead>
                  <TableHead>Pembayaran</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs font-bold text-ink">
                      {item.invoiceNumber}
                    </TableCell>
                    <TableCell className="text-xs text-ink-muted">
                      {new Date(item.createdAt).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                        <Store className="size-3 text-brand" /> {item.outletName}
                      </span>
                      <span className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-muted">
                        <UserRound className="size-3" /> {item.cashierName}
                      </span>
                      {item.customerName && (
                        <span className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-brand-deep">
                          <UserRoundCheck className="size-3" /> {item.customerName}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                        {paymentIcon(item.paymentMethod)} {paymentLabel(item.paymentMethod)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={item.status === "completed" ? "default" : "destructive"}>
                        {item.status === "completed" ? "Selesai" : "Dibatalkan"}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono font-bold tabular-nums ${
                        item.status === "voided" ? "text-danger line-through" : "text-ink"
                      }`}
                    >
                      Rp {Number(item.total).toLocaleString("id-ID")}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/sales/${item.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-brand-deep hover:underline"
                      >
                        Detail <ExternalLink className="size-3" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="divide-y divide-line-subtle md:hidden">
            {pageRows.map((item) => (
              <Link
                key={item.id}
                href={`/sales/${item.id}`}
                className="block p-4 transition-colors active:bg-surface-hover"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="block truncate font-mono text-xs font-bold text-ink">
                      {item.invoiceNumber}
                    </span>
                    <span className="mt-1 block text-[11px] text-ink-muted">
                      {new Date(item.createdAt).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                  <strong
                    className={`font-mono text-sm tabular-nums ${
                      item.status === "voided" ? "text-danger line-through" : "text-ink"
                    }`}
                  >
                    Rp {Number(item.total).toLocaleString("id-ID")}
                  </strong>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 text-xs">
                  <span className="truncate text-ink-muted">
                    {item.outletName} · {paymentLabel(item.paymentMethod)}
                  </span>
                  <span
                    className={
                      item.status === "completed"
                        ? "font-bold text-brand-deep"
                        : "font-bold text-danger"
                    }
                  >
                    {item.status === "completed" ? "Selesai" : "Dibatalkan"}
                  </span>
                </div>
                {item.customerName && (
                  <p className="m-0 mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-brand-deep">
                    <UserRoundCheck className="size-3 shrink-0" /> Member: {item.customerName}
                  </p>
                )}
              </Link>
            ))}
          </div>

          {pageRows.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-line-subtle px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="m-0 text-xs text-ink-muted">
                Menampilkan{" "}
                <span className="font-bold text-ink">
                  {rangeStart}&ndash;{rangeEnd}
                </span>{" "}
                dari <span className="font-bold text-ink">{resultCount}</span> transaksi
              </p>
              <nav className="flex flex-wrap items-center gap-1" aria-label="Navigasi halaman">
                {page > 1 ? (
                  <Link href={pageHref(page - 1)} className={pageLinkClass}>
                    Sebelumnya
                  </Link>
                ) : (
                  <span aria-disabled className={pageDisabledClass}>
                    Sebelumnya
                  </span>
                )}
                {pageNumbers.map((item, index) =>
                  item === "ellipsis" ? (
                    <span key={`ellipsis-${index}`} className="px-1 text-xs text-ink-subtle">
                      &hellip;
                    </span>
                  ) : item === page ? (
                    <span
                      key={item}
                      aria-current="page"
                      className="grid size-8 place-items-center rounded-lg bg-brand-soft text-xs font-bold text-brand-deep"
                    >
                      {item}
                    </span>
                  ) : (
                    <Link
                      key={item}
                      href={pageHref(item)}
                      className="grid size-8 place-items-center rounded-lg text-xs font-semibold text-ink-muted transition hover:bg-surface-hover hover:text-brand-deep"
                    >
                      {item}
                    </Link>
                  ),
                )}
                {hasNext ? (
                  <Link href={pageHref(page + 1)} className={pageLinkClass}>
                    Berikutnya
                  </Link>
                ) : (
                  <span aria-disabled className={pageDisabledClass}>
                    Berikutnya
                  </span>
                )}
              </nav>
            </div>
          )}

          {pageRows.length === 0 && (
            <div className="p-6">
              <EmptyState
                icon={<ReceiptText className="size-5" />}
                title="Transaksi tidak ditemukan"
                description="Ubah periode atau filter pencarian untuk melihat transaksi lainnya."
              />
            </div>
          )}
        </SectionCard>
      </PageContainer>
      <AppFooter businessName={membership.businessName} />
    </AppHeader>
  );
}
