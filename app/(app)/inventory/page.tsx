import { and, desc, eq } from "drizzle-orm";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Filter,
  History,
  Search,
  SlidersHorizontal,
  Store,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { db } from "@/db";
import { inventoryStock, outlet, product, stockMovement } from "@/db/schema";
import { AppFooter } from "@/components/shared/app-footer";
import { AppHeader } from "@/components/shared/app-header";
import { PlanFeatureNotice } from "@/components/subscription/plan-feature-notice";
import { StockAdjustmentForm } from "@/components/inventory/stock-adjustment-form";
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
import { requireDashboardAccess } from "@/server/access/dashboard-access";
import { hasPlanFeature, normalizePlan } from "@/shared/billing/plans";
import {
  INVENTORY_PAGE_SIZE,
  getPageNumbers,
  pageDisabledClass,
  pageLinkClass,
} from "@/shared/pagination";
import { parsePageParam } from "@/server/pos/sale-filters";

const movementTypeLabels: Record<string, string> = {
  adjustment: "Penyesuaian",
  restock: "Penambahan stok",
  sale: "Penjualan",
};

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    outlet?: string;
    product?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const filters = await searchParams;
  const access = await requireDashboardAccess({ rule: "manageBusiness" });
  if (!access.ok) return access.lockout;
  const { session, membership, currentSubscription, subDetails, allowDarkMode } = access;
  const selectedPlan = normalizePlan(currentSubscription?.plan);

  if (!hasPlanFeature(selectedPlan, "inventoryStock")) {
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
          featureName="Manajemen stok"
          description="Pantau stok, atur stok awal, dan terima peringatan stok menipis tersedia di wazePOS Bisnis."
        />
      </AppHeader>
    );
  }

  const [outlets, products, stocks, movements] = await Promise.all([
    db
      .select({ id: outlet.id, name: outlet.name, slug: outlet.slug })
      .from(outlet)
      .where(eq(outlet.businessId, membership.businessId))
      .orderBy(outlet.name),
    db
      .select({ id: product.id, name: product.name })
      .from(product)
      .where(and(eq(product.businessId, membership.businessId), eq(product.isActive, true)))
      .orderBy(product.name),
    db
      .select({
        id: inventoryStock.id,
        outletId: inventoryStock.outletId,
        productId: inventoryStock.productId,
        outletName: outlet.name,
        productName: product.name,
        productIsActive: product.isActive,
        quantity: inventoryStock.quantity,
        lowStockThreshold: inventoryStock.lowStockThreshold,
      })
      .from(inventoryStock)
      .innerJoin(outlet, eq(outlet.id, inventoryStock.outletId))
      .innerJoin(product, eq(product.id, inventoryStock.productId))
      .where(eq(inventoryStock.businessId, membership.businessId))
      .orderBy(product.name),
    db
      .select({
        id: stockMovement.id,
        productName: product.name,
        outletName: outlet.name,
        type: stockMovement.type,
        quantity: stockMovement.quantity,
        note: stockMovement.note,
        createdAt: stockMovement.createdAt,
      })
      .from(stockMovement)
      .innerJoin(product, eq(product.id, stockMovement.productId))
      .innerJoin(outlet, eq(outlet.id, stockMovement.outletId))
      .where(eq(stockMovement.businessId, membership.businessId))
      .orderBy(desc(stockMovement.createdAt))
      .limit(15),
  ]);

  const selectedOutletId = outlets.some((item) => item.id === filters.outlet)
    ? filters.outlet!
    : "all";
  const selectedProductId = products.some((item) => item.id === filters.product)
    ? filters.product!
    : "";
  const showLowStockOnly = filters.status === "low";
  const productQuery = (filters.q ?? "").trim().slice(0, 80);
  const outletStocks =
    selectedOutletId === "all"
      ? stocks
      : stocks.filter((item) => item.outletId === selectedOutletId);
  const matchingStocks = productQuery
    ? outletStocks.filter((item) =>
        item.productName.toLowerCase().includes(productQuery.toLowerCase()),
      )
    : outletStocks;
  const lowStockRows = outletStocks.filter(
    (item) => Number(item.quantity) <= Number(item.lowStockThreshold),
  );
  const filteredStocks = showLowStockOnly
    ? matchingStocks.filter((item) => Number(item.quantity) <= Number(item.lowStockThreshold))
    : matchingStocks;
  const totalPages = Math.max(Math.ceil(filteredStocks.length / INVENTORY_PAGE_SIZE), 1);
  const page = Math.min(parsePageParam(filters.page), totalPages);
  const visibleStocks = filteredStocks.slice(
    (page - 1) * INVENTORY_PAGE_SIZE,
    page * INVENTORY_PAGE_SIZE,
  );
  const rangeStart = filteredStocks.length === 0 ? 0 : (page - 1) * INVENTORY_PAGE_SIZE + 1;
  const rangeEnd = rangeStart + visibleStocks.length - 1;
  const pageNumbers = getPageNumbers(page, totalPages);
  const selectedStock = stocks.find(
    (item) =>
      item.productId === selectedProductId &&
      (selectedOutletId === "all" || item.outletId === selectedOutletId),
  );
  const adjustmentOutletId =
    selectedStock?.outletId ?? (selectedOutletId === "all" ? outlets[0]?.id ?? "" : selectedOutletId);
  const adjustmentProductId = selectedStock?.productId || selectedProductId || products[0]?.id || "";
  const inventoryOutlets = [{ id: "all", name: "Semua Gerai" }, ...outlets];
  const monitoredStocks =
    selectedOutletId === "all"
      ? stocks
      : stocks.filter((item) => item.outletId === selectedOutletId);
  const totalStockQuantity = monitoredStocks.reduce((total, item) => total + Number(item.quantity), 0);
  const visibleOutletCount = selectedOutletId === "all" ? outlets.length : outlets.length > 0 ? 1 : 0;
  const activeFilterCount =
    Number(selectedOutletId !== "all") + Number(showLowStockOnly) + Number(Boolean(productQuery));

  function pageHref(targetPage: number) {
    const search = new URLSearchParams();
    if (selectedOutletId !== "all") search.set("outlet", selectedOutletId);
    if (showLowStockOnly) search.set("status", "low");
    if (productQuery) search.set("q", productQuery);
    if (targetPage > 1) search.set("page", String(targetPage));
    const queryString = search.toString();
    return queryString ? `/inventory?${queryString}` : "/inventory";
  }

  function adjustmentHref(outletId: string, productId: string) {
    const search = new URLSearchParams({ outlet: outletId, product: productId });
    return `/inventory?${search.toString()}#stock-adjustment`;
  }

  const emptyStateMessage = productQuery
    ? "Tidak ada produk yang cocok dengan kata kunci pencarian. Periksa kembali ejaan nama produk."
    : showLowStockOnly
      ? "Tidak ada stok yang mencapai batas minimum. Seluruh stok berada dalam kondisi aman."
      : "Belum ada stok produk yang tercatat. Tambahkan produk terlebih dahulu untuk mulai memantau persediaan.";

  return (
    <AppHeader
      businessName={membership.businessName}
      userName={session.user.name}
      outletName={
        selectedOutletId === "all"
          ? "Semua Gerai"
          : outlets.find((item) => item.id === selectedOutletId)?.name
      }
      outlets={inventoryOutlets}
      activeOutletId={selectedOutletId}
      role={membership.role}
      trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
      subscriptionExpiredMessage={subDetails.isExpired ? subDetails.message : null}
      allowDarkMode={allowDarkMode}
      plan={normalizePlan(currentSubscription?.plan)}
    >
      <PageContainer className="space-y-6">
        <PageHeader
          icon={<Boxes className="size-5" />}
          kicker="Manajemen Stok"
          title="Stok dan Persediaan"
          description="Pantau ketersediaan produk di setiap gerai, tangani stok yang menipis lebih awal, dan catat penyesuaian persediaan secara akurat."
          badges={
            lowStockRows.length > 0 ? (
              <Badge variant="warning">
                <AlertTriangle className="size-3.5" />
                {lowStockRows.length} produk perlu restok
              </Badge>
            ) : undefined
          }
        />

        <div className="grid gap-3.5 sm:grid-cols-3">
          <StatCard
            label="Total unit stok"
            value={totalStockQuantity.toLocaleString("id-ID")}
            subtext={`${monitoredStocks.length} produk terdaftar di ${
              visibleOutletCount === 1 ? "gerai terpilih" : `${visibleOutletCount} gerai`
            }`}
            icon={<Boxes className="size-4.5" />}
          />
          <StatCard
            label="Gerai dipantau"
            value={visibleOutletCount}
            subtext={
              selectedOutletId === "all"
                ? "Menampilkan seluruh gerai"
                : "Menampilkan gerai terpilih"
            }
            icon={<Store className="size-4.5" />}
          />
          <StatCard
            label="Perlu restok"
            value={lowStockRows.length}
            subtext={
              lowStockRows.length > 0
                ? "Segera lakukan penambahan stok"
                : "Seluruh stok dalam kondisi aman"
            }
            tone={lowStockRows.length > 0 ? "warning" : "default"}
            icon={<AlertTriangle className="size-4.5" />}
          />
        </div>

        <FilterPanel
          title="Filter stok"
          description="Saring persediaan berdasarkan gerai, batas minimum, atau nama produk."
          action={
            activeFilterCount > 0 ? (
              <Badge variant="secondary">
                <Filter className="size-3" /> {activeFilterCount} filter aktif
              </Badge>
            ) : undefined
          }
        >
          <form className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.4fr_auto] xl:items-end">
            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
              Gerai
              <Select name="outlet" defaultValue={selectedOutletId}>
                {inventoryOutlets.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
              Kondisi stok
              <Select name="status" defaultValue={showLowStockOnly ? "low" : "all"}>
                <option value="all">Semua status</option>
                <option value="low">Mencapai atau di bawah batas minimum</option>
              </Select>
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-ink-secondary">
              Cari produk
              <span className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
                <input
                  type="search"
                  name="q"
                  defaultValue={productQuery}
                  maxLength={80}
                  placeholder="Nama produk..."
                  className="h-10 w-full rounded-xl border border-line-strong bg-subtle pl-9 pr-3 text-sm font-semibold text-ink outline-none transition placeholder:font-normal placeholder:text-ink-subtle focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12"
                />
              </span>
            </label>
            <div className="flex gap-2 md:col-span-2 xl:col-span-1">
              <Button type="submit" className="flex-1 lg:flex-none">
                Terapkan filter
              </Button>
              {(showLowStockOnly || selectedOutletId !== "all" || selectedProductId || productQuery) && (
                <Button asChild variant="outline" className="flex-1 lg:flex-none">
                  <Link href="/inventory">
                    <XCircle className="size-3.5" /> Hapus filter
                  </Link>
                </Button>
              )}
            </div>
          </form>
        </FilterPanel>

        <SectionCard
          id="stock-adjustment"
          className="scroll-mt-6"
          icon={<SlidersHorizontal className="size-4.5" />}
          title="Penyesuaian stok"
          description="Perbarui jumlah stok aktual setelah penerimaan barang, stok opname, retur, atau kerusakan produk."
        >
          <StockAdjustmentForm
            key={`${adjustmentOutletId}:${adjustmentProductId}`}
            outlets={outlets}
            products={products}
            stockSettings={stocks.map((item) => ({
              outletId: item.outletId,
              productId: item.productId,
              currentQuantity: Number(item.quantity),
              lowStockThreshold: Number(item.lowStockThreshold),
            }))}
            initialOutletId={adjustmentOutletId}
            initialProductId={adjustmentProductId}
            showSelectionHint={Boolean(filters.product && selectedStock)}
          />
        </SectionCard>

        <SectionCard
          icon={<Boxes className="size-4.5" />}
          title="Daftar stok"
          description="Jumlah stok yang tersedia untuk transaksi di setiap gerai."
          action={<Badge variant="outline">{filteredStocks.length} data stok ditemukan</Badge>}
          contentClassName="p-0"
        >
          <div className="grid gap-3 p-4 md:grid-cols-2 xl:hidden">
            {visibleStocks.map((item) => {
              const isLow = Number(item.quantity) <= Number(item.lowStockThreshold);
              return (
                <article key={item.id} className="rounded-xl border border-line bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="m-0 truncate text-sm font-extrabold text-ink">
                        {item.productName}
                      </h3>
                      <p className="m-0 mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
                        <Store className="size-3.5 shrink-0 text-brand" />
                        <span className="truncate">{item.outletName}</span>
                      </p>
                    </div>
                    <Badge variant={isLow ? "warning" : "default"}>
                      {isLow ? "Perlu restok" : "Tersedia"}
                    </Badge>
                  </div>
                  <div className="mt-3.5 grid grid-cols-2 gap-3 rounded-xl bg-subtle p-3">
                    <div>
                      <p className="m-0 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                        Stok saat ini
                      </p>
                      <p className="m-0 mt-0.5 font-mono text-lg font-bold tabular-nums text-ink">
                        {item.quantity}
                      </p>
                    </div>
                    <div>
                      <p className="m-0 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                        Batas minimum
                      </p>
                      <p className="m-0 mt-0.5 font-mono text-lg font-bold tabular-nums text-ink">
                        {item.lowStockThreshold}
                      </p>
                    </div>
                  </div>
                  {item.productIsActive ? (
                    <Button asChild size="sm" variant="outline" className="mt-3 w-full">
                      <Link href={adjustmentHref(item.outletId, item.productId)}>
                        Sesuaikan stok <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  ) : (
                    <p className="m-0 mt-3 text-center text-xs font-semibold text-ink-subtle">
                      Produk nonaktif
                    </p>
                  )}
                </article>
              );
            })}
            {visibleStocks.length === 0 && (
              <div className="md:col-span-2">
                <EmptyState
                  icon={<Boxes className="size-5" />}
                  title="Data stok tidak ditemukan"
                  description={emptyStateMessage}
                />
              </div>
            )}
          </div>

          <div className="hidden xl:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produk</TableHead>
                  <TableHead>Gerai</TableHead>
                  <TableHead className="text-right">Stok saat ini</TableHead>
                  <TableHead className="text-center">Kondisi</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleStocks.map((item) => {
                  const isLow = Number(item.quantity) <= Number(item.lowStockThreshold);
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-bold text-ink">{item.productName}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                          <Store className="size-3.5 text-brand" />
                          <span>{item.outletName}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="block font-mono text-base font-bold tabular-nums text-ink">
                          {item.quantity}
                        </span>
                        <span className="block text-[10px] text-ink-muted">
                          Batas {item.lowStockThreshold}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={isLow ? "warning" : "default"}>
                          {isLow ? "Perlu restok" : "Tersedia"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {item.productIsActive ? (
                          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                            <Link href={adjustmentHref(item.outletId, item.productId)}>
                              Sesuaikan <ArrowRight className="size-3.5" />
                            </Link>
                          </Button>
                        ) : (
                          <span className="text-xs font-semibold text-ink-subtle">
                            Produk nonaktif
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {visibleStocks.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-ink-muted">
                      {emptyStateMessage}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {filteredStocks.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-line-subtle px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="m-0 text-xs text-ink-muted">
                Menampilkan{" "}
                <span className="font-bold text-ink">
                  {rangeStart}&ndash;{rangeEnd}
                </span>{" "}
                dari <span className="font-bold text-ink">{filteredStocks.length}</span> data stok
              </p>
              <nav className="flex flex-wrap items-center gap-1" aria-label="Navigasi halaman stok">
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
                {page < totalPages ? (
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

        <SectionCard
          icon={<History className="size-4.5" />}
          title="Riwayat perubahan stok"
          description="15 perubahan terbaru dari penjualan, penyesuaian manual, dan pembatalan transaksi."
          contentClassName="p-0"
        >
          <div className="grid gap-3 p-4 md:grid-cols-2 xl:hidden">
            {movements.map((item) => {
              const isPositive = Number(item.quantity) > 0;
              return (
                <article key={item.id} className="rounded-xl border border-line bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="m-0 truncate text-sm font-extrabold text-ink">
                        {item.productName}
                      </h3>
                      <p className="m-0 mt-1 truncate text-xs text-ink-muted">{item.outletName}</p>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-base font-bold tabular-nums ${
                        isPositive ? "text-brand-deep" : "text-danger"
                      }`}
                    >
                      {isPositive ? `+${item.quantity}` : item.quantity}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {movementTypeLabels[item.type] ?? "Perubahan stok"}
                    </Badge>
                    <span className="text-xs text-ink-muted">
                      {item.note ?? "Tanpa catatan tambahan"}
                    </span>
                  </div>
                  <time
                    className="mt-3 block text-[11px] text-ink-subtle"
                    dateTime={new Date(item.createdAt).toISOString()}
                  >
                    {new Date(item.createdAt).toLocaleString("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                </article>
              );
            })}
            {movements.length === 0 && (
              <div className="md:col-span-2">
                <EmptyState
                  icon={<History className="size-5" />}
                  title="Belum ada perubahan stok"
                  description="Aktivitas stok terbaru akan ditampilkan di sini."
                />
              </div>
            )}
          </div>

          <div className="hidden xl:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produk</TableHead>
                  <TableHead>Gerai</TableHead>
                  <TableHead>Jenis dan catatan</TableHead>
                  <TableHead className="text-right">Perubahan</TableHead>
                  <TableHead className="text-right">Waktu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((item) => {
                  const isPositive = Number(item.quantity) > 0;
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-bold text-ink">{item.productName}</TableCell>
                      <TableCell className="text-xs text-ink-secondary">{item.outletName}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[10px]">
                            {movementTypeLabels[item.type] ?? "Perubahan stok"}
                          </Badge>
                          <span className="text-xs text-ink-muted">
                            {item.note ?? "Tanpa catatan tambahan"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold tabular-nums">
                        <span className={isPositive ? "text-brand-deep" : "text-danger"}>
                          {isPositive ? `+${item.quantity}` : item.quantity}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-xs text-ink-muted">
                        <time dateTime={new Date(item.createdAt).toISOString()}>
                          {new Date(item.createdAt).toLocaleString("id-ID", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </time>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {movements.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-ink-muted">
                      Belum ada perubahan stok yang tercatat. Riwayat akan terisi otomatis setelah
                      ada penjualan atau penyesuaian stok.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      </PageContainer>
      <AppFooter businessName={membership.businessName} />
    </AppHeader>
  );
}
