import { and, desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, ReceiptText, ShoppingCart } from "lucide-react";
import { AppHeader } from "@/components/shared/app-header";
import { PosTerminal } from "@/components/pos/pos-terminal";
import { SubscriptionLockout } from "@/components/subscription/subscription-lockout";
import { PageContainer } from "@/components/ui/page-shell";
import { db } from "@/db";
import { business, category, inventoryStock, outlet, product, sale } from "@/db/schema";
import { getWorkspaceContext, requireSession } from "@/server/auth/auth-session";
import { paymentLabel } from "@/shared/billing/payment";
import { getSubscriptionStatusDetails, hasPlanFeature, normalizePlan } from "@/shared/billing/plans";
import { normalizeReceiptSettings } from "@/shared/validation/receipt-settings";

export async function PosPageContent({
  outletSlug,
  legacyOutletId,
}: {
  outletSlug?: string;
  legacyOutletId?: string;
}) {
  const session = await requireSession();
  const { membership, currentSubscription } = await getWorkspaceContext(session.user.id);
  if (!membership) redirect("/onboarding");
  const subDetails = getSubscriptionStatusDetails(currentSubscription);

  if (!subDetails.isValid) {
    if (membership.role === "owner") redirect("/subscription?expired=1");
    return (
      <main className="min-h-dvh bg-canvas text-ink">
        <AppHeader
          businessName={membership.businessName}
          userName={session.user.name}
          role={membership.role}
          plan={normalizePlan(currentSubscription?.plan)}
        />
        <SubscriptionLockout
          businessName={membership.businessName}
          role={membership.role}
          reason={subDetails.message}
        />
      </main>
    );
  }

  const selectedPlan = normalizePlan(currentSubscription?.plan);
  const allowNonCashPayments = hasPlanFeature(selectedPlan, "allPaymentMethods");
  const canManageInventory = hasPlanFeature(selectedPlan, "inventoryStock");
  const allowSaleItemNotes = hasPlanFeature(selectedPlan, "saleItemNotes");
  const allowDarkMode = hasPlanFeature(selectedPlan, "darkMode");
  const outlets = await db
    .select({ id: outlet.id, name: outlet.name, slug: outlet.slug })
    .from(outlet)
    .where(eq(outlet.businessId, membership.businessId))
    .orderBy(outlet.name);

  if (legacyOutletId) {
    const legacyOutlet = outlets.find((item) => item.id === legacyOutletId);
    if (legacyOutlet) redirect(`/pos/${encodeURIComponent(legacyOutlet.slug)}`);
    redirect("/pos");
  }

  if (outletSlug === "all") redirect("/pos");

  const activeOutlet = outletSlug ? outlets.find((item) => item.slug === outletSlug) : outlets[0];
  if (outletSlug && !activeOutlet) notFound();
  if (!activeOutlet) redirect("/dashboard");

  const [businessRow, products, recentSales] = await Promise.all([
    db
      .select({ receiptSettings: business.receiptSettings })
      .from(business)
      .where(eq(business.id, membership.businessId))
      .limit(1),
    db
      .select({
        id: product.id,
        name: product.name,
        sku: product.sku,
        sellingPrice: product.sellingPrice,
        trackStock: product.trackStock,
        categoryName: category.name,
        stock: sql<number>`COALESCE(${inventoryStock.quantity}, 0)::int`,
      })
      .from(product)
      .leftJoin(category, eq(category.id, product.categoryId))
      .leftJoin(
        inventoryStock,
        and(eq(inventoryStock.productId, product.id), eq(inventoryStock.outletId, activeOutlet.id)),
      )
      .where(and(eq(product.businessId, membership.businessId), eq(product.isActive, true)))
      .orderBy(product.name),
    db
      .select({
        id: sale.id,
        invoiceNumber: sale.invoiceNumber,
        status: sale.status,
        total: sale.total,
        paymentMethod: sale.paymentMethod,
        createdAt: sale.createdAt,
      })
      .from(sale)
      .where(and(eq(sale.businessId, membership.businessId), eq(sale.outletId, activeOutlet.id)))
      .orderBy(desc(sale.createdAt))
      .limit(8),
  ]);

  return (
    <AppHeader
      businessName={membership.businessName}
      userName={session.user.name}
      outletName={activeOutlet.name}
      outlets={outlets}
      activeOutletId={activeOutlet.id}
      role={membership.role}
      trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
      allowDarkMode={allowDarkMode}
      plan={selectedPlan}
    >
      <PageContainer size="wide" className="space-y-4 py-4 sm:py-5">
        <header className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#083f30] text-[#72e5b2] shadow-xs dark:bg-brand dark:text-white"
            >
              <ShoppingCart className="size-4.5" />
            </span>
            <div>
              <h1 className="m-0 font-display text-2xl font-normal leading-tight tracking-[-0.015em] text-ink sm:text-[28px]">
                Kasir
              </h1>
              <p className="m-0 text-xs text-ink-muted">
                Cari produk, lampirkan member pelanggan, lalu selesaikan pembayaran.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <p className="m-0 inline-flex w-fit items-center gap-1.5 rounded-full border border-brand-soft-border bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand-deep">
              <CheckCircle2 className="size-3.5 shrink-0" />
              {canManageInventory
                ? "Stok diperbarui otomatis"
                : "Mode kasir tanpa manajemen stok"}
            </p>
          </div>
        </header>

        <PosTerminal
          key={activeOutlet.id}
          businessName={membership.businessName}
          products={products.map((item) => ({
            ...item,
            stock: Number(item.stock ?? 0),
            trackStock: canManageInventory && item.trackStock,
          }))}
          outlets={[activeOutlet]}
          initialOutletId={activeOutlet.id}
          allowCustomerLookup={hasPlanFeature(selectedPlan, "customerLookup")}
          allowNonCashPayments={allowNonCashPayments}
          allowInventory={canManageInventory}
          allowSaleItemNotes={allowSaleItemNotes}
          checkoutDisabledReason={null}
          receiptSettings={normalizeReceiptSettings(businessRow[0]?.receiptSettings)}
        />

        <details className="group overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow-card)]">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-sm font-extrabold text-ink [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <ReceiptText className="size-4 text-brand" /> Transaksi terakhir
            </span>
            <span className="text-xs font-semibold text-ink-muted group-open:hidden">
              Lihat {recentSales.length} transaksi
            </span>
            <span className="hidden text-xs font-semibold text-ink-muted group-open:inline">
              Tutup daftar
            </span>
          </summary>
          <div className="overflow-x-auto border-t border-line-subtle">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle/80 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                  <th className="px-4 py-2.5">Invoice</th>
                  <th className="px-4 py-2.5">Waktu</th>
                  <th className="px-4 py-2.5">Pembayaran</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {recentSales.map((item) => (
                  <tr
                    key={item.invoiceNumber}
                    className={`border-b border-line-subtle transition hover:bg-subtle/60 ${
                      item.status === "voided" ? "bg-danger-soft/40 opacity-75" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-bold">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/sales/${item.id}`}
                          className={`underline-offset-2 hover:underline ${
                            item.status === "voided"
                              ? "text-danger line-through"
                              : "text-brand-deep"
                          }`}
                        >
                          {item.invoiceNumber}
                        </Link>
                        {item.status === "voided" && (
                          <span className="rounded-md bg-danger-soft px-1.5 py-0.5 text-[10px] font-extrabold text-danger">
                            BATAL
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-muted">
                      {new Date(item.createdAt).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-line bg-subtle px-2.5 py-0.5 text-[11px] font-bold text-ink-secondary">
                        {paymentLabel(item.paymentMethod)}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono text-xs font-bold tabular-nums ${
                        item.status === "voided" ? "text-danger line-through" : "text-ink"
                      }`}
                    >
                      Rp {Number(item.total).toLocaleString("id-ID")}
                    </td>
                  </tr>
                ))}
                {recentSales.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-xs text-ink-muted">
                      Belum ada transaksi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </details>
      </PageContainer>
    </AppHeader>
  );
}
