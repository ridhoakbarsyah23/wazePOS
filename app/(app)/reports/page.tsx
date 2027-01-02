import { and, desc, eq, sql } from "drizzle-orm";
import {
  Ban,
  Banknote,
  BarChart3,
  CalendarDays,
  CreditCard,
  ExternalLink,
  FileSpreadsheet,
  QrCode,
  Receipt,
  RotateCcw,
  Search,
  Store,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { db } from "@/db";
import { outlet, sale, saleItem } from "@/db/schema";
import { AppFooter } from "@/components/shared/app-footer";
import { AppHeader } from "@/components/shared/app-header";
import { PlanFeatureNotice } from "@/components/subscription/plan-feature-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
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
import { requireDashboardAccess } from "@/server/access/dashboard-access";
import {
  REPORTS_PAGE_SIZE,
  getPageNumbers,
  pageDisabledClass,
  pageLinkClass,
} from "@/shared/pagination";
import { hasPlanFeature, normalizePlan } from "@/shared/billing/plans";
import { formatReportRange } from "@/server/pos/reporting";
import {
  buildSaleFilterConditions,
  buildSaleFilterQuery,
  parseSaleFilterParams,
} from "@/server/pos/sale-filters";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    outlet?: string;
    date?: string;
    from?: string;
    to?: string;
    payment?: string;
    status?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const access = await requireDashboardAccess({ rule: "manageBusiness" });
  if (!access.ok) return access.lockout;
  const { session, membership, currentSubscription, subDetails, allowDarkMode } = access;
  const selectedPlan = normalizePlan(currentSubscription?.plan);

  if (!hasPlanFeature(selectedPlan, "onscreenReports")) {
    return (
      <AppHeader
        businessName={membership.businessName}
        userName={session.user.name}
        role={membership.role}
        trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
        allowDarkMode={allowDarkMode}
        plan={selectedPlan}
      >
        <PlanFeatureNotice
          businessName={membership.businessName}
          role={membership.role}
          featureName="Laporan penjualan di layar"
          description="Ringkasan omzet, produk terlaris, dan laporan penjualan di layar tersedia di wazePOS Bisnis."
        />
      </AppHeader>
    );
  }

  const params = await searchParams;
  const saleFilters = parseSaleFilterParams(params);
  const {
    fromKey,
    toKey,
    paymentMethod,
    transactionStatus: reportStatus,
    invoiceQuery,
    currentPage,
  } = saleFilters;

  const outlets = await db
    .select({ id: outlet.id, name: outlet.name, slug: outlet.slug })
    .from(outlet)
    .where(eq(outlet.businessId, membership.businessId))
    .orderBy(outlet.name);
  const requestedOutletId = params.outlet;
  const activeOutlet = outlets.find((item) => item.id === requestedOutletId) ?? null;
  const reportOutlets = [{ id: "all", name: "Semua Gerai" }, ...outlets];
  const reportFilters = buildSaleFilterConditions(saleFilters, {
    businessId: membership.businessId,
    outletId: activeOutlet?.id ?? null,
  });

  const [completedSummary, topProducts, itemTotals, paymentRows, voidedSales] = await Promise.all([
    db
      .select({
        revenue: sql<number>`coalesce(sum(${sale.total}), 0)::int`,
        discount: sql<number>`coalesce(sum(${sale.discount}), 0)::int`,
        transactions: sql<number>`count(*)::int`,
      })
      .from(sale)
      .where(and(...reportFilters, eq(sale.status, "completed"))),

    db
      .select({
        productName: saleItem.productName,
        quantity: sql<number>`sum(${saleItem.quantity})::int`,
        revenue: sql<number>`sum(${saleItem.subtotal})::int`,
      })
      .from(saleItem)
      .innerJoin(sale, eq(sale.id, saleItem.saleId))
      .where(and(...reportFilters, eq(sale.status, "completed")))
      .groupBy(saleItem.productName)
      .orderBy(desc(sql`sum(${saleItem.quantity})`))
      .limit(8),

    db
      .select({ quantity: sql<number>`coalesce(sum(${saleItem.quantity}), 0)::int` })
      .from(saleItem)
      .innerJoin(sale, eq(sale.id, saleItem.saleId))
      .where(and(...reportFilters, eq(sale.status, "completed"))),

    db
      .select({
        paymentMethod: sale.paymentMethod,
        total: sql<number>`coalesce(sum(${sale.total}), 0)::int`,
      })
      .from(sale)
      .where(and(...reportFilters, eq(sale.status, "completed")))
      .groupBy(sale.paymentMethod),

    db
      .select({
        id: sale.id,
        invoiceNumber: sale.invoiceNumber,
        total: sale.total,
        paymentMethod: sale.paymentMethod,
        outletName: outlet.name,
        createdAt: sale.createdAt,
        voidedAt: sale.voidedAt,
      })
      .from(sale)
      .innerJoin(outlet, eq(outlet.id, sale.outletId))
      .where(and(...reportFilters, eq(sale.status, "voided")))
      .orderBy(desc(sql`coalesce(${sale.voidedAt}, ${sale.createdAt})`))
      .limit(100),
  ]);

  const total = Number(completedSummary[0]?.revenue ?? 0);
  const totalDiscount = Number(completedSummary[0]?.discount ?? 0);
  const totalTransactions = Number(completedSummary[0]?.transactions ?? 0);
  const totalItemsSold = Number(itemTotals[0]?.quantity ?? 0);
  const averageTransaction = totalTransactions > 0 ? Math.round(total / totalTransactions) : 0;

  const totalPages = Math.max(Math.ceil(totalTransactions / REPORTS_PAGE_SIZE), 1);
  const page = Math.min(currentPage, totalPages);
  const hasNext = page < totalPages;

  const pageRows = await db
    .select({
      id: sale.id,
      invoiceNumber: sale.invoiceNumber,
      total: sale.total,
      paymentMethod: sale.paymentMethod,
      outletName: outlet.name,
      createdAt: sale.createdAt,
    })
    .from(sale)
    .innerJoin(outlet, eq(outlet.id, sale.outletId))
    .where(and(...reportFilters, eq(sale.status, "completed")))
    .orderBy(desc(sale.createdAt))
    .limit(REPORTS_PAGE_SIZE)
    .offset((page - 1) * REPORTS_PAGE_SIZE);

  const rangeStart = totalTransactions === 0 ? 0 : (page - 1) * REPORTS_PAGE_SIZE + 1;
  const rangeEnd = rangeStart + pageRows.length - 1;

  function pageHref(targetPage: number) {
    const search = buildSaleFilterQuery(saleFilters, { outletId: activeOutlet?.id ?? null });
    if (targetPage > 1) search.set("page", String(targetPage));
    const queryString = search.toString();
    return queryString ? `/reports?${queryString}` : "/reports";
  }

  const pageNumbers = getPageNumbers(page, totalPages);
  const paymentTotals = Object.fromEntries(
    paymentRows.map((item) => [item.paymentMethod, Number(item.total)]),
  );
  const canExportReports = hasPlanFeature(currentSubscription?.plan, "exportReports");
  const exportParams = buildSaleFilterQuery(saleFilters, { outletId: activeOutlet?.id ?? null });
  const selectedPeriodLabel = formatReportRange(fromKey, toKey);

  function getPaymentIcon(method: string) {
    switch (method.toLowerCase()) {
      case "cash":
      case "tunai":
        return <Banknote className="size-4 text-brand" />;
      case "qris":
        return <QrCode className="size-4 text-brand" />;
      default:
        return <CreditCard className="size-4 text-brand" />;
    }
  }

  return (
    <AppHeader
      businessName={membership.businessName}
      userName={session.user.name}
      outletName={activeOutlet?.name ?? "Semua Gerai"}
      outlets={reportOutlets}
      activeOutletId={activeOutlet?.id ?? "all"}
      role={membership.role}
      trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
      subscriptionExpiredMessage={subDetails.isExpired ? subDetails.message : null}
      allowDarkMode={allowDarkMode}
      plan={normalizePlan(currentSubscription?.plan)}
    >
      <PageContainer className="space-y-6">
        <PageHeader
          icon={<BarChart3 className="size-5" />}
          kicker="Analitik & Laporan"
          title="Laporan Penjualan"
          description={`Periode ${selectedPeriodLabel}`}
          actions={
            canExportReports ? (
              <Button asChild size="sm">
                <a href={`/api/reports/export?${exportParams.toString()}`} download>
                  <FileSpreadsheet className="size-4" /> Ekspor Excel
                </a>
              </Button>
            ) : membership.role === "owner" ? (
              <Button asChild variant="secondary" size="sm">
                <Link href="/subscription">Ekspor Excel tersedia di wazePOS Bisnis</Link>
              </Button>
            ) : (
              <Badge variant="secondary">Ekspor Excel tersedia di wazePOS Bisnis</Badge>
            )
          }
        />

        <FilterPanel
          title="Filter laporan"
          description="Pilih periode dan rincian transaksi yang ingin ditampilkan. Ekspor Excel mengikuti seluruh filter aktif."
          action={
            <Link
              href="/reports"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold text-ink-muted transition hover:bg-surface-hover hover:text-brand-deep"
            >
              <RotateCcw className="size-3.5" /> Reset
            </Link>
          }
        >
          <form
            action="/reports"
            method="get"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end"
          >
            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="size-3.5 text-brand" /> Dari tanggal
              </span>
              <input
                type="date"
                name="from"
                defaultValue={fromKey}
                className="h-10 rounded-xl border border-line-strong bg-subtle px-3 text-sm font-semibold text-ink outline-none transition focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
              Sampai tanggal
              <input
                type="date"
                name="to"
                defaultValue={toKey}
                className="h-10 rounded-xl border border-line-strong bg-subtle px-3 text-sm font-semibold text-ink outline-none transition focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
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
            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
              Pembayaran
              <Select name="payment" defaultValue={paymentMethod ?? "all"}>
                <option value="all">Semua metode</option>
                <option value="cash">Tunai</option>
                <option value="qris">QRIS</option>
                <option value="debit">Kartu debit</option>
                <option value="credit">Kartu kredit</option>
              </Select>
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
              Status
              <Select name="status" defaultValue={reportStatus ?? "all"}>
                <option value="all">Semua status</option>
                <option value="completed">Selesai</option>
                <option value="voided">Dibatalkan</option>
              </Select>
            </label>
            <Button type="submit">Terapkan filter</Button>

            <label className="relative grid gap-1.5 text-xs font-bold text-ink-secondary sm:col-span-2 lg:col-span-6">
              Cari nomor invoice
              <Search className="pointer-events-none absolute bottom-3 left-3 size-4 text-ink-subtle" />
              <input
                name="q"
                defaultValue={invoiceQuery}
                maxLength={80}
                placeholder="Contoh: INV-2026"
                className="h-10 rounded-xl border border-line-strong bg-subtle pl-9 pr-3 text-sm text-ink outline-none transition placeholder:text-ink-subtle focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12"
              />
            </label>
          </form>
        </FilterPanel>

        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Omzet Bersih"
            value={`Rp ${total.toLocaleString("id-ID")}`}
            subtext="Total penerimaan transaksi sukses"
            tone="brand"
            icon={<Wallet className="size-4.5" />}
          />
          <StatCard
            label="Transaksi Berhasil"
            value={totalTransactions}
            subtext="Struk penjualan selesai tercatat"
            icon={<Receipt className="size-4.5" />}
          />
          <StatCard
            label="Rata-rata Transaksi"
            value={`Rp ${averageTransaction.toLocaleString("id-ID")}`}
            subtext="Nilai rata-rata setiap transaksi"
            icon={<TrendingUp className="size-4.5" />}
          />
          <StatCard
            label="Total Diskon"
            value={`Rp ${totalDiscount.toLocaleString("id-ID")}`}
            subtext="Potongan pada transaksi berhasil"
            tone="warning"
            icon={<Receipt className="size-4.5" />}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard
            icon={<TrendingUp className="size-4" />}
            title="Produk Terlaris"
            description={`Peringkat dari ${totalItemsSold.toLocaleString("id-ID")} item yang terjual.`}
            contentClassName="p-0"
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10 text-center">#</TableHead>
                  <TableHead>Menu</TableHead>
                  <TableHead className="text-center">Qty</TableHead>
                  <TableHead className="text-right">Total Nilai</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topProducts.map((item, idx) => (
                  <TableRow key={item.productName}>
                    <TableCell className="text-center font-mono text-xs font-bold text-ink-muted">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="text-sm font-bold text-ink">
                      {item.productName}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className="font-mono text-xs">
                        {item.quantity} item
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold tabular-nums text-brand-deep">
                      Rp {Number(item.revenue).toLocaleString("id-ID")}
                    </TableCell>
                  </TableRow>
                ))}
                {topProducts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-ink-muted">
                      Belum ada penjualan produk untuk filter ini.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </SectionCard>

          <SectionCard
            icon={<CreditCard className="size-4" />}
            title="Metode Pembayaran"
            description="Rincian omzet berdasarkan kanal pembayaran pelanggan."
          >
            <div className="space-y-3">
              {Object.entries(paymentTotals).map(([method, amount]) => {
                const percentage = total > 0 ? Math.round((amount / total) * 100) : 0;
                return (
                  <div
                    key={method}
                    className="rounded-xl border border-line-subtle bg-subtle/60 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-8 place-items-center rounded-lg border border-line bg-card">
                          {getPaymentIcon(method)}
                        </span>
                        <div>
                          <strong className="text-sm uppercase text-ink">{method}</strong>
                          <p className="m-0 text-[11px] text-ink-muted">{percentage}% dari omzet</p>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold tabular-nums text-brand-deep">
                        Rp {amount.toLocaleString("id-ID")}
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface-hover">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              {Object.keys(paymentTotals).length === 0 && (
                <p className="py-6 text-center text-sm text-ink-muted">
                  Belum ada pembayaran yang sesuai dengan filter.
                </p>
              )}
            </div>
          </SectionCard>
        </div>

        <SectionCard
          icon={<Receipt className="size-4.5" />}
          title="Transaksi Berhasil"
          description="Klik nomor invoice untuk melihat rincian nota dan opsi cetak thermal atau kirim WhatsApp."
          action={
            <Badge variant="outline">
              {totalTransactions > 0 ? `Halaman ${page} dari ${totalPages}` : "Belum ada transaksi"}
            </Badge>
          }
          contentClassName="p-0"
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No. Invoice</TableHead>
                <TableHead>Gerai</TableHead>
                <TableHead>Tanggal &amp; Waktu</TableHead>
                <TableHead>Metode</TableHead>
                <TableHead className="text-right">Total Pembayaran</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Link
                      href={`/sales/${item.id}`}
                      className="inline-flex items-center gap-1 font-mono text-xs font-bold text-brand-deep hover:underline"
                    >
                      <span>{item.invoiceNumber}</span>
                      <ExternalLink className="size-3" />
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                      <Store className="size-3 text-brand" />
                      <span>{item.outletName}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-ink-muted">
                    {new Date(item.createdAt).toLocaleString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {item.paymentMethod}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold tabular-nums text-ink">
                    Rp {Number(item.total).toLocaleString("id-ID")}
                  </TableCell>
                </TableRow>
              ))}
              {pageRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-ink-muted">
                    Belum ada transaksi berhasil yang sesuai dengan filter.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          {pageRows.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-line-subtle px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="m-0 text-xs text-ink-muted">
                Menampilkan{" "}
                <span className="font-bold text-ink">
                  {rangeStart}&ndash;{rangeEnd}
                </span>{" "}
                dari <span className="font-bold text-ink">{totalTransactions}</span> transaksi
                berhasil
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
        </SectionCard>

        {voidedSales.length > 0 && (
          <SectionCard
            className="border-danger-border"
            headerClassName="bg-danger-soft/50 border-danger-border/60"
            icon={<Ban className="size-4.5 text-danger" />}
            title={<span className="text-danger">Transaksi Dibatalkan</span>}
            description="Transaksi berikut telah dibatalkan oleh pengelola, stok barang otomatis dikembalikan, dan tidak dihitung ke omzet."
            contentClassName="p-0"
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>No. Invoice</TableHead>
                  <TableHead>Gerai</TableHead>
                  <TableHead>Waktu Pembatalan</TableHead>
                  <TableHead>Metode</TableHead>
                  <TableHead className="text-right">Nominal Dibatalkan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {voidedSales.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/sales/${item.id}`}
                          className="font-mono text-xs font-bold text-danger line-through hover:underline"
                        >
                          {item.invoiceNumber}
                        </Link>
                        <Badge variant="destructive" className="text-[10px]">
                          BATAL
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-ink-secondary">{item.outletName}</TableCell>
                    <TableCell className="text-xs text-ink-muted">
                      {new Date(item.voidedAt ?? item.createdAt).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs uppercase text-ink-muted">
                        {item.paymentMethod}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold tabular-nums text-danger line-through">
                      Rp {Number(item.total).toLocaleString("id-ID")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        )}
      </PageContainer>
      <AppFooter businessName={membership.businessName} />
    </AppHeader>
  );
}
