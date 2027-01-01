import { and, desc, eq } from "drizzle-orm";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  History,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { AppFooter } from "@/components/shared/app-footer";
import { AppHeader } from "@/components/shared/app-header";
import { SubscriptionPlanManager } from "@/components/subscription/subscription-plan-manager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageContainer, PageHeader, SectionCard } from "@/components/ui/page-shell";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { db } from "@/db";
import { subscriptionPayment } from "@/db/schema";
import { requireDashboardAccess } from "@/server/access/dashboard-access";
import { isMidtransConfigured, isMidtransProduction } from "@/server/billing/midtrans";
import {
  getBankTransferDestination,
  isBankTransferConfigured,
} from "@/shared/billing/bank-transfer";
import { normalizePlan, plans } from "@/shared/billing/plans";

const statusLabels = {
  trialing: "Masa trial",
  active: "Aktif",
  past_due: "Pembayaran tertunda",
  cancelled: "Dibatalkan",
} as const;

const paymentStatusLabels = {
  pending: "Menunggu verifikasi",
  paid: "Berhasil",
  failed: "Ditolak / Gagal",
  expired: "Kedaluwarsa",
  refunded: "Dikembalikan",
} as const;

export default async function SubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string; order_id?: string; expired?: string }>;
}) {
  const query = await searchParams;
  const access = await requireDashboardAccess({ rule: "ownerOnly", enforceSubscription: false });
  if (!access.ok) return access.lockout;
  const { session, membership, currentSubscription, subDetails, allowDarkMode } = access;

  const payments = await db
    .select({
      id: subscriptionPayment.id,
      orderId: subscriptionPayment.providerOrderId,
      provider: subscriptionPayment.provider,
      plan: subscriptionPayment.plan,
      amount: subscriptionPayment.amount,
      status: subscriptionPayment.status,
      proofUploaded: subscriptionPayment.transferProofData,
      verificationNote: subscriptionPayment.verificationNote,
      createdAt: subscriptionPayment.createdAt,
    })
    .from(subscriptionPayment)
    .where(eq(subscriptionPayment.businessId, membership.businessId))
    .orderBy(desc(subscriptionPayment.createdAt))
    .limit(8);

  const pendingPayment = currentSubscription
    ? (
        await db
          .select({
            id: subscriptionPayment.id,
            orderId: subscriptionPayment.providerOrderId,
            provider: subscriptionPayment.provider,
            plan: subscriptionPayment.plan,
            amount: subscriptionPayment.amount,
            proofUploaded: subscriptionPayment.transferProofData,
            senderBank: subscriptionPayment.senderBank,
            senderAccountName: subscriptionPayment.senderAccountName,
          })
          .from(subscriptionPayment)
          .where(
            and(
              eq(subscriptionPayment.subscriptionId, currentSubscription.id),
              eq(subscriptionPayment.status, "pending"),
            ),
          )
          .limit(1)
      )[0] ?? null
    : null;

  const selectedPlan = normalizePlan(currentSubscription?.plan);
  const trialIsActive =
    currentSubscription?.status === "trialing" && currentSubscription.trialEndsAt > new Date();
  const statusLabel = currentSubscription
    ? statusLabels[currentSubscription.status]
    : "Tidak tersedia";
  const destination = getBankTransferDestination();
  const midtransConfigured = isMidtransConfigured();
  const midtransMode = isMidtransProduction() ? "production" : "sandbox";

  return (
    <AppHeader
      businessName={membership.businessName}
      userName={session.user.name}
      role={membership.role}
      trialDaysRemaining={subDetails.isTrialing ? subDetails.daysRemaining : null}
      allowDarkMode={allowDarkMode}
      plan={normalizePlan(currentSubscription?.plan)}
    >
      <PageContainer size="narrow" className="space-y-6">
        {(query.expired === "1" || subDetails.isExpired) && (
          <div className="flex items-start gap-3 rounded-2xl border border-danger-border bg-danger-soft p-5 text-danger">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <div>
              <h2 className="m-0 text-sm font-extrabold">
                Masa Layanan Uji Coba (Trial) Telah Berakhir
              </h2>
              <p className="m-0 mt-1 text-xs leading-relaxed opacity-90">
                Operasional kasir, katalog produk, dan manajemen data saat ini dinonaktifkan
                sementara. Silakan pilih paket langganan di bawah ini (wazePOS Tumbuh atau wazePOS
                Bisnis) dan selesaikan pembayaran untuk mengaktifkan kembali akun Anda.
              </p>
            </div>
          </div>
        )}

        <PageHeader
          icon={<CreditCard className="size-5" />}
          kicker="Langganan & Paket"
          title="Kelola paket wazePOS"
          description="Bandingkan paket dan aktifkan langganan tahunan untuk operasional bisnis Anda."
          badges={<Badge>{plans[selectedPlan].name}</Badge>}
          actions={
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard">
                <ArrowLeft className="size-3.5" /> Kembali ke dashboard
              </Link>
            </Button>
          }
        />

        <Card className="border-brand bg-[linear-gradient(135deg,#0f6b4c,#198760)] text-white">
          <CardContent className="grid gap-5 p-6 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-[#a7ebcb]" />
              <div>
                <p className="m-0 mb-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#bce7d2]">
                  Status
                </p>
                <strong className="text-base">{statusLabel}</strong>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CalendarDays className="mt-0.5 size-5 shrink-0 text-[#a7ebcb]" />
              <div>
                <p className="m-0 mb-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#bce7d2]">
                  {currentSubscription?.status === "active" ? "Akhir Periode" : "Akhir Trial"}
                </p>
                <strong className="text-base">
                  {currentSubscription?.status === "active"
                    ? currentSubscription.currentPeriodEnd?.toLocaleDateString("id-ID", {
                        dateStyle: "medium",
                      }) ?? "-"
                    : currentSubscription?.trialEndsAt.toLocaleDateString("id-ID", {
                        dateStyle: "medium",
                      }) ?? "-"}
                </strong>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CreditCard className="mt-0.5 size-5 shrink-0 text-[#a7ebcb]" />
              <div>
                <p className="m-0 mb-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#bce7d2]">
                  Penagihan
                </p>
                <strong className="text-base">
                  {currentSubscription?.status === "active" ? "Aktif Tahunan" : "Belum diaktifkan"}
                </strong>
              </div>
            </div>
          </CardContent>
        </Card>

        <section className="space-y-4">
          {pendingPayment && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-2xl border border-brand-soft-border bg-brand-soft px-4 py-3 text-sm font-semibold text-brand-deep"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              {pendingPayment.provider === "midtrans"
                ? `Pesanan Midtrans ${pendingPayment.orderId} masih menunggu penyelesaian. Selesaikan pembayaran, cek status, atau batalkan pesanan di bawah.`
                : pendingPayment.proofUploaded
                  ? `Bukti transfer pesanan ${pendingPayment.orderId} telah diterima dan sedang menunggu verifikasi admin.`
                  : `Pesanan transfer ${pendingPayment.orderId} belum dilengkapi bukti transfer. Unggah bukti transfer di bawah atau batalkan pesanan jika ingin mengganti paket.`}
            </div>
          )}

          <SubscriptionPlanManager
            initialPlan={selectedPlan}
            canChangePlan={Boolean(trialIsActive)}
            subscriptionStatus={currentSubscription?.status ?? "missing"}
            paymentConfigured={isBankTransferConfigured()}
            midtransConfigured={midtransConfigured}
            midtransMode={midtransMode}
            paymentReturnStatus={query.payment ?? null}
            paymentReturnOrderId={query.order_id ?? null}
            destination={destination}
            initialPending={
              pendingPayment
                ? {
                    paymentId: pendingPayment.id,
                    orderId: pendingPayment.orderId,
                    provider: pendingPayment.provider,
                    plan: pendingPayment.plan,
                    amount: pendingPayment.amount,
                    proofUploaded: Boolean(pendingPayment.proofUploaded),
                    senderBank: pendingPayment.senderBank,
                    senderAccountName: pendingPayment.senderAccountName,
                  }
                : null
            }
          />

          {currentSubscription?.status === "active" && (
            <p className="m-0 rounded-2xl border border-warning-border bg-warning-soft px-4 py-3 text-sm text-warning">
              Paket aktif tidak dapat diganti langsung agar sisa masa berlangganan tetap aman.
              Kebijakan upgrade, prorata, dan perpanjangan akan ditambahkan secara terpisah.
            </p>
          )}
        </section>

        <SectionCard
          icon={<History className="size-4.5" />}
          title="Riwayat pembayaran"
          description="Delapan riwayat pembayaran langganan terbaru."
          contentClassName="p-0"
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead>
                <TableHead>Paket</TableHead>
                <TableHead>Tanggal</TableHead>
                <TableHead className="text-right">Nominal</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell className="font-mono text-xs text-ink-secondary">
                    {payment.orderId}
                    <span className="mt-0.5 block font-sans text-[11px] text-ink-muted">
                      {payment.provider === "midtrans" ? "Midtrans (Otomatis)" : "Transfer bank"}
                    </span>
                    {payment.provider !== "midtrans" &&
                      payment.status === "pending" &&
                      !payment.proofUploaded && (
                        <span className="mt-1 block font-sans font-semibold text-warning">
                          Belum ada bukti
                        </span>
                      )}
                    {payment.status === "failed" && payment.verificationNote && (
                      <span className="mt-1 block max-w-[220px] whitespace-normal font-sans text-danger">
                        {payment.verificationNote}
                      </span>
                    )}
                    {payment.status === "expired" && payment.verificationNote && (
                      <span className="mt-1 block max-w-[220px] whitespace-normal font-sans text-ink-muted">
                        {payment.verificationNote}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-bold text-ink">{plans[payment.plan].name}</TableCell>
                  <TableCell className="text-ink-muted">
                    {payment.createdAt.toLocaleDateString("id-ID", { dateStyle: "medium" })}
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold tabular-nums text-ink">
                    Rp {payment.amount.toLocaleString("id-ID")}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant={
                        payment.status === "paid"
                          ? "default"
                          : payment.status === "pending"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {payment.provider === "midtrans" && payment.status === "pending"
                        ? "Menunggu pembayaran"
                        : payment.provider !== "midtrans" &&
                            payment.status === "pending" &&
                            !payment.proofUploaded
                          ? "Menunggu bukti transfer"
                          : payment.status === "expired" &&
                              payment.verificationNote?.startsWith("Dibatalkan")
                            ? "Dibatalkan"
                            : paymentStatusLabels[payment.status]}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {payments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-ink-muted">
                    Belum ada pembayaran subscription.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </SectionCard>
      </PageContainer>
      <AppFooter businessName={membership.businessName} />
    </AppHeader>
  );
}
