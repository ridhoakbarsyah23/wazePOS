"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  LoaderCircle,
  Minus,
  Plus,
  RefreshCw,
  Store,
  UploadCloud,
  XCircle,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SenderBankCombobox } from "@/components/subscription/sender-bank-combobox";
import type { BankTransferDestination } from "@/shared/billing/bank-transfer";
import {
  calculateSubscriptionPrice,
  CURRENT_PRICING_VERSION,
  getMarketingPlanFeatures,
  LEGACY_PRICING_VERSION,
  MAX_BISNIS_OUTLETS,
  planIds,
  plans,
  type BillingCycle,
  type PlanId,
  type PricingVersion,
} from "@/shared/billing/plans";

type PendingOrder = {
  paymentId: string;
  orderId: string;
  provider: string;
  plan: PlanId;
  billingCycle: BillingCycle;
  outletCount: number;
  amount: number;
  proofUploaded: boolean;
  senderBank: string | null;
  senderAccountName: string | null;
};

type CheckoutResponse = {
  message?: string;
  paymentId?: string;
  orderId?: string;
  billingCycle?: BillingCycle;
  outletCount?: number;
  amount?: number;
  destination?: BankTransferDestination;
  proofUploaded?: boolean;
  reused?: boolean;
};

type MidtransCheckoutResponse = {
  message?: string;
  paymentId?: string;
  orderId?: string;
  billingCycle?: BillingCycle;
  outletCount?: number;
  amount?: number;
  token?: string;
  redirectUrl?: string;
  alreadyPaid?: boolean;
};

type MidtransSyncResponse = {
  status?: string;
  orderId?: string;
  synced?: boolean;
  message?: string;
};

type CancelPaymentResponse = {
  cancelled?: boolean;
  alreadyPaid?: boolean;
  message?: string;
};

function formatRupiah(value: number) {
  return `Rp ${value.toLocaleString("id-ID")}`;
}

export function SubscriptionPlanManager({
  initialPlan,
  initialBillingCycle = "yearly",
  initialOutletCount = 1,
  currentOutletCount = 1,
  pricingVersion = CURRENT_PRICING_VERSION,
  canChangePlan,
  subscriptionStatus,
  paymentConfigured,
  midtransConfigured = false,
  midtransMode = "sandbox",
  paymentReturnStatus = null,
  paymentReturnOrderId = null,
  destination,
  initialPending,
}: {
  initialPlan: PlanId;
  initialBillingCycle?: BillingCycle;
  initialOutletCount?: number;
  currentOutletCount?: number;
  pricingVersion?: PricingVersion;
  canChangePlan: boolean;
  subscriptionStatus: "trialing" | "active" | "past_due" | "cancelled" | "missing";
  paymentConfigured: boolean;
  midtransConfigured?: boolean;
  midtransMode?: "production" | "sandbox";
  paymentReturnStatus?: string | null;
  paymentReturnOrderId?: string | null;
  destination: BankTransferDestination;
  initialPending: PendingOrder | null;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoSyncedRef = useRef(false);
  const [activePlan, setActivePlan] = useState(initialPlan);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialBillingCycle);
  const [bisnisOutlets, setBisnisOutlets] = useState<number>(
    Math.min(MAX_BISNIS_OUTLETS, Math.max(1, initialOutletCount)),
  );
  const [pendingPlan, setPendingPlan] = useState<PlanId | null>(null);
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [midtransPending, setMidtransPending] = useState(false);
  const [syncPending, setSyncPending] = useState(false);
  const [cancelPending, setCancelPending] = useState(false);
  const isPaidActive = subscriptionStatus === "active";
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    paymentReturnStatus === "error" && !isPaidActive
      ? {
          type: "error",
          text: "Pembayaran di Midtrans dibatalkan atau gagal. Anda dapat mencoba kembali kapan saja.",
        }
      : null,
  );
  const [pendingOrder, setPendingOrder] = useState<PendingOrder | null>(initialPending);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [senderBank, setSenderBank] = useState(initialPending?.senderBank ?? "");
  const [senderAccountName, setSenderAccountName] = useState(initialPending?.senderAccountName ?? "");
  const [uploadPending, setUploadPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState(false);

  async function syncMidtransStatus(orderId?: string) {
    if (!midtransConfigured || syncPending) return;
    setSyncPending(true);
    try {
      const response = await fetch("/api/subscription/midtrans/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderId ? { orderId } : {}),
      });
      const payload = (await response.json()) as MidtransSyncResponse;
      if (!response.ok) {
        setMessage({
          type: "error",
          text: payload.message ?? "Status pembayaran Midtrans belum berhasil diperiksa.",
        });
        return;
      }

      if (payload.status === "paid" || payload.status === "expired" || payload.status === "failed") {
        setPendingOrder(null);
      }

      setMessage({
        type: payload.status === "failed" || payload.status === "expired" ? "error" : "success",
        text: payload.message ?? "Status pembayaran diperbarui.",
      });
      router.refresh();
    } catch {
      setMessage({ type: "error", text: "Tidak dapat terhubung ke server." });
    } finally {
      setSyncPending(false);
    }
  }

  useEffect(() => {
    if (autoSyncedRef.current) return;
    if (!midtransConfigured || isPaidActive) return;
    if (paymentReturnStatus !== "finish" && paymentReturnStatus !== "pending") return;

    const targetOrderId =
      paymentReturnOrderId ??
      (initialPending?.provider === "midtrans" ? initialPending.orderId : undefined);
    if (!targetOrderId) return;

    autoSyncedRef.current = true;
    let active = true;

    void fetch("/api/subscription/midtrans/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: targetOrderId }),
    })
      .then(async (response) => {
        const payload = (await response.json()) as MidtransSyncResponse;
        if (!active) return;
        if (!response.ok) {
          setMessage({
            type: "error",
            text: payload.message ?? "Status pembayaran Midtrans belum berhasil diperiksa.",
          });
          return;
        }
        if (
          payload.status === "paid" ||
          payload.status === "expired" ||
          payload.status === "failed"
        ) {
          setPendingOrder(null);
        }
        setMessage({
          type: payload.status === "failed" || payload.status === "expired" ? "error" : "success",
          text: payload.message ?? "Status pembayaran diperbarui.",
        });
        router.refresh();
      })
      .catch(() => {
        if (active) {
          setMessage({ type: "error", text: "Tidak dapat terhubung ke server." });
        }
      });

    return () => {
      active = false;
    };
  }, [initialPending, isPaidActive, midtransConfigured, paymentReturnOrderId, paymentReturnStatus, router]);

  async function changePlan(plan: PlanId) {
    if (subscriptionStatus === "active" || plan === activePlan) return;
    setActivePlan(plan);

    if (canChangePlan) {
      setPendingPlan(plan);
      setMessage(null);

      try {
        const response = await fetch("/api/subscription", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan }),
        });
        const payload = (await response.json()) as { message?: string; plan?: PlanId };
        if (!response.ok) {
          setMessage({ type: "error", text: payload.message ?? "Paket belum berhasil diperbarui." });
          return;
        }

        setMessage({ type: "success", text: payload.message ?? "Paket berhasil diperbarui." });
        router.refresh();
      } catch {
        setMessage({ type: "error", text: "Tidak dapat terhubung ke server." });
      } finally {
        setPendingPlan(null);
      }
    }
  }

  function resolvePricingVersionForSelection(planId: PlanId, cycle: BillingCycle): PricingVersion {
    if (
      pricingVersion === LEGACY_PRICING_VERSION &&
      cycle === "yearly" &&
      planId === initialPlan
    ) {
      return LEGACY_PRICING_VERSION;
    }
    return CURRENT_PRICING_VERSION;
  }

  async function startMidtransCheckout() {
    if (!midtransConfigured || subscriptionStatus === "active") return;
    setMidtransPending(true);
    setMessage(null);
    const requestedOutletCount = activePlan === "bisnis" ? bisnisOutlets : 1;
    const expectedPrice = calculateSubscriptionPrice({
      plan: activePlan,
      billingCycle,
      outletCount: requestedOutletCount,
      pricingVersion: resolvePricingVersionForSelection(activePlan, billingCycle),
    });
    try {
      const response = await fetch("/api/subscription/midtrans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: activePlan,
          billingCycle,
          outletCount: requestedOutletCount,
        }),
      });
      const payload = (await response.json()) as MidtransCheckoutResponse;
      if (!response.ok) {
        setMessage({
          type: "error",
          text: payload.message ?? "Transaksi Midtrans belum berhasil dibuat.",
        });
        return;
      }

      if (payload.alreadyPaid) {
        setPendingOrder(null);
        setMessage({
          type: "success",
          text: payload.message ?? "Pembayaran sebelumnya sudah berhasil. Paket Anda aktif.",
        });
        router.refresh();
        return;
      }

      if (!payload.redirectUrl || !payload.paymentId || !payload.orderId) {
        setMessage({ type: "error", text: "Tautan pembayaran Midtrans tidak valid." });
        return;
      }

      setPendingOrder({
        paymentId: payload.paymentId,
        orderId: payload.orderId,
        provider: "midtrans",
        plan: activePlan,
        billingCycle: payload.billingCycle ?? billingCycle,
        outletCount: payload.outletCount ?? expectedPrice.outletCount,
        amount: payload.amount ?? expectedPrice.totalAmount,
        proofUploaded: false,
        senderBank: null,
        senderAccountName: null,
      });
      setMessage({
        type: "success",
        text: "Mengalihkan Anda ke halaman pembayaran resmi Midtrans...",
      });
      window.location.assign(payload.redirectUrl);
    } catch {
      setMessage({ type: "error", text: "Tidak dapat terhubung ke server." });
    } finally {
      setMidtransPending(false);
    }
  }

  async function startCheckout() {
    if (!paymentConfigured || subscriptionStatus === "active") return;
    setCheckoutPending(true);
    setMessage(null);
    const requestedOutletCount = activePlan === "bisnis" ? bisnisOutlets : 1;
    const expectedPrice = calculateSubscriptionPrice({
      plan: activePlan,
      billingCycle,
      outletCount: requestedOutletCount,
      pricingVersion: resolvePricingVersionForSelection(activePlan, billingCycle),
    });
    try {
      const response = await fetch("/api/subscription/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: activePlan,
          billingCycle,
          outletCount: requestedOutletCount,
        }),
      });
      const payload = (await response.json()) as CheckoutResponse;
      if (!response.ok || !payload.paymentId || !payload.orderId) {
        setMessage({ type: "error", text: payload.message ?? "Pesanan transfer belum berhasil dibuat." });
        return;
      }
      setPendingOrder({
        paymentId: payload.paymentId,
        orderId: payload.orderId,
        provider: "bank_transfer",
        plan: activePlan,
        billingCycle: payload.billingCycle ?? billingCycle,
        outletCount: payload.outletCount ?? expectedPrice.outletCount,
        amount: payload.amount ?? expectedPrice.totalAmount,
        proofUploaded: payload.proofUploaded ?? false,
        senderBank: null,
        senderAccountName: null,
      });
      setProofPreview(null);
      setMessage({
        type: "success",
        text: payload.reused
          ? "Pesanan transfer yang masih menunggu ditemukan dan ditampilkan kembali."
          : "Pesanan transfer dibuat. Silakan transfer lalu unggah bukti pembayaran.",
      });
      router.refresh();
    } catch {
      setMessage({ type: "error", text: "Tidak dapat terhubung ke server." });
    } finally {
      setCheckoutPending(false);
    }
  }

  function handleProofFile(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage({ type: "error", text: "Bukti transfer harus berupa gambar JPG, PNG, atau WebP." });
      return;
    }
    if (file.size > 4_000_000) {
      setMessage({ type: "error", text: "Ukuran bukti transfer maksimal 4 MB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setProofPreview(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => setMessage({ type: "error", text: "Bukti transfer tidak dapat dibaca." });
    reader.readAsDataURL(file);
  }

  async function uploadProof() {
    if (!pendingOrder) return;
    if (senderBank.trim().length < 2 || senderAccountName.trim().length < 2) {
      setMessage({ type: "error", text: "Lengkapi bank pengirim dan nama pemilik rekening." });
      return;
    }
    if (!proofPreview) {
      setMessage({ type: "error", text: "Pilih file bukti transfer terlebih dahulu." });
      return;
    }
    setUploadPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/subscription/payments/proof", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: pendingOrder.paymentId,
          senderBank: senderBank.trim(),
          senderAccountName: senderAccountName.trim(),
          proofDataUrl: proofPreview,
        }),
      });
      const payload = (await response.json()) as { message?: string };
      if (!response.ok) {
        setMessage({ type: "error", text: payload.message ?? "Bukti transfer belum berhasil diunggah." });
        return;
      }
      setPendingOrder({
        ...pendingOrder,
        proofUploaded: true,
        senderBank: senderBank.trim(),
        senderAccountName: senderAccountName.trim(),
      });
      setMessage({
        type: "success",
        text: payload.message ?? "Bukti transfer diterima dan menunggu verifikasi admin.",
      });
      router.refresh();
    } catch {
      setMessage({ type: "error", text: "Tidak dapat terhubung ke server." });
    } finally {
      setUploadPending(false);
    }
  }

  async function copyAccountNumber() {
    try {
      await navigator.clipboard.writeText(destination.accountNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage({ type: "error", text: "Nomor rekening tidak dapat disalin otomatis." });
    }
  }

  async function copyOrderId(orderId: string) {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopiedOrderId(true);
      window.setTimeout(() => setCopiedOrderId(false), 2000);
    } catch {
      setMessage({ type: "error", text: "Nomor order tidak dapat disalin otomatis." });
    }
  }

  async function cancelPendingOrder() {
    if (!pendingOrder || cancelPending) return;
    setCancelPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/subscription/payments/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId: pendingOrder.paymentId }),
      });
      const payload = (await response.json()) as CancelPaymentResponse;

      if (payload.alreadyPaid) {
        setPendingOrder(null);
        setProofPreview(null);
        setSenderBank("");
        setSenderAccountName("");
        setMessage({
          type: "success",
          text:
            payload.message ??
            "Pembayaran ini sudah berhasil di Midtrans dan paket langganan Anda kini aktif.",
        });
        router.refresh();
        return;
      }

      if (!response.ok || !payload.cancelled) {
        setMessage({
          type: "error",
          text: payload.message ?? "Pesanan pembayaran belum berhasil dibatalkan.",
        });
        return;
      }

      setPendingOrder(null);
      setProofPreview(null);
      setSenderBank("");
      setSenderAccountName("");
      setMessage({
        type: "success",
        text:
          payload.message ??
          "Pesanan pembayaran berhasil dibatalkan. Anda kini dapat memilih paket atau metode pembayaran lain.",
      });
      router.refresh();
    } catch {
      setMessage({ type: "error", text: "Tidak dapat terhubung ke server." });
    } finally {
      setCancelPending(false);
    }
  }

  const showProofPanel = pendingOrder && pendingOrder.provider === "bank_transfer";
  const showMidtransPendingPanel =
    pendingOrder && pendingOrder.provider === "midtrans" && midtransConfigured;
  const busy =
    Boolean(pendingPlan) ||
    checkoutPending ||
    midtransPending ||
    syncPending ||
    cancelPending;

  return (
    <div>
      {message && (
        <div
          role={message.type === "error" ? "alert" : "status"}
          className={`mb-5 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold ${
            message.type === "success"
              ? "border-[#cae8d9] bg-[#eaf7f0] text-[#106348]"
              : "border-[#f3c8c4] bg-[#fff2f1] text-[#a4382f]"
          }`}
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          {message.text}
        </div>
      )}

      {!isPaidActive && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#dfe8e3] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="m-0 text-sm font-extrabold text-[#15211d]">Siklus penagihan</p>
            <p className="m-0 mt-0.5 text-xs text-[#627069]">
              Pilih bayar per bulan atau tahunan (hemat 2 bulan biaya langganan).
            </p>
          </div>
          <div
            role="group"
            aria-label="Pilih siklus penagihan"
            className="inline-flex rounded-xl border border-[#d6e2dc] bg-[#f7faf8] p-1"
          >
            <button
              type="button"
              disabled={busy}
              aria-pressed={billingCycle === "monthly"}
              onClick={() => setBillingCycle("monthly")}
              className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-extrabold transition ${
                billingCycle === "monthly"
                  ? "bg-[#073d2f] text-white shadow-xs"
                  : "text-[#52645c] hover:text-[#15211d]"
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              disabled={busy}
              aria-pressed={billingCycle === "yearly"}
              onClick={() => setBillingCycle("yearly")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold transition ${
                billingCycle === "yearly"
                  ? "bg-[#073d2f] text-white shadow-xs"
                  : "text-[#52645c] hover:text-[#15211d]"
              }`}
            >
              <span>Tahunan</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  billingCycle === "yearly"
                    ? "bg-[#7ce4b5]/20 text-[#7ce4b5]"
                    : "bg-[#eaf7f0] text-[#147554]"
                }`}
              >
                Hemat 2 bln
              </span>
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {planIds.map((planId) => {
          const plan = plans[planId];
          const active = activePlan === planId;
          const pending = pendingPlan === planId;
          const outletCountForPlan = planId === "bisnis" ? bisnisOutlets : 1;
          const effectiveVersion = resolvePricingVersionForSelection(planId, billingCycle);
          const breakdown = calculateSubscriptionPrice({
            plan: planId,
            billingCycle,
            outletCount: outletCountForPlan,
            pricingVersion: effectiveVersion,
          });
          const features = getMarketingPlanFeatures(planId);
          return (
            <Card key={planId} className={active ? "border-[#63b792] ring-4 ring-[#198760]/8" : ""}>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <span
                    className={`grid size-11 place-items-center rounded-xl ${
                      active ? "bg-[#198760] text-white" : "bg-[#eaf7f0] text-[#198760]"
                    }`}
                  >
                    <Crown className="size-5" />
                  </span>
                  {active && (
                    <Badge>
                      <Check className="size-3.5" />
                      {isPaidActive ? "Paket Aktif" : "Paket Dipilih"}
                    </Badge>
                  )}
                </div>
                <CardTitle className="mt-3">{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="pt-5">
                <div className="mb-5">
                  <p className="m-0">
                    <strong className="text-2xl tracking-[-0.8px]">
                      {formatRupiah(breakdown.totalAmount)}
                    </strong>
                    <span className="text-xs text-[#627069]">
                      {billingCycle === "monthly" ? " / bulan" : " / tahun"}
                    </span>
                  </p>
                  {effectiveVersion === LEGACY_PRICING_VERSION ? (
                    <p className="m-0 mt-1 text-xs font-semibold text-[#106348]">
                      Harga khusus pelanggan lama dipertahankan.
                    </p>
                  ) : planId === "bisnis" && breakdown.extraOutlets > 0 ? (
                    <p className="m-0 mt-1 text-xs text-[#52645c]">
                      1 gerai dasar ({formatRupiah(breakdown.basePrice)}) +{" "}
                      {breakdown.extraOutlets} gerai tambahan (
                      {formatRupiah(breakdown.extraOutletsTotal)})
                    </p>
                  ) : (
                    <p className="m-0 mt-1 text-xs text-[#627069]">
                      {billingCycle === "monthly"
                        ? `Atau ${formatRupiah(plan.annualPrice)} / tahun (hemat 2 bulan)`
                        : `Setara ${formatRupiah(breakdown.monthlyEquivalent)} / bulan`}
                    </p>
                  )}
                </div>

                {planId === "bisnis" && !isPaidActive && effectiveVersion !== LEGACY_PRICING_VERSION && (
                  <div className="mb-5 rounded-xl border border-[#dce8e1] bg-[#f7faf8] p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="m-0 flex items-center gap-1.5 text-xs font-extrabold text-[#15211d]">
                          <Store className="size-3.5 text-[#198760]" /> Jumlah gerai ({bisnisOutlets}/{MAX_BISNIS_OUTLETS})
                        </p>
                        <p className="m-0 mt-0.5 text-[11px] text-[#627069]">
                          Gerai tambahan +{formatRupiah(breakdown.extraOutletUnitPrice)}/
                          {billingCycle === "monthly" ? "bln" : "thn"} per gerai
                        </p>
                      </div>
                      <div className="flex items-center rounded-lg border border-[#cddbd3] bg-white">
                        <button
                          type="button"
                          aria-label="Kurangi jumlah gerai"
                          disabled={busy || bisnisOutlets <= 1}
                          onClick={() => setBisnisOutlets((prev) => Math.max(1, prev - 1))}
                          className="grid size-8 cursor-pointer place-items-center text-[#34443d] transition hover:bg-[#eef6f2] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="min-w-8 border-x border-[#e1eae5] text-center text-xs font-extrabold text-[#15211d]">
                          {bisnisOutlets}
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah jumlah gerai"
                          disabled={busy || bisnisOutlets >= MAX_BISNIS_OUTLETS}
                          onClick={() =>
                            setBisnisOutlets((prev) => Math.min(MAX_BISNIS_OUTLETS, prev + 1))
                          }
                          className="grid size-8 cursor-pointer place-items-center text-[#198760] transition hover:bg-[#eef6f2] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                    </div>
                    {currentOutletCount > bisnisOutlets && (
                      <p className="m-0 mt-2 text-[11px] font-semibold text-amber-800">
                        Usaha Anda saat ini memiliki {currentOutletCount} gerai. Data gerai lama tetap aman, tetapi penambahan gerai baru dibatasi sesuai kuota yang dipilih.
                      </p>
                    )}
                  </div>
                )}

                <ul className="mb-6 space-y-3">
                  {features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm text-[#42534c]">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#eaf7f0] text-[#198760]">
                        <Check className="size-3" />
                      </span>
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full"
                  variant={active ? "secondary" : "default"}
                  disabled={active || isPaidActive || busy}
                  onClick={() => void changePlan(planId)}
                >
                  {pending ? (
                    <LoaderCircle className="animate-spin" />
                  ) : active ? (
                    <Check />
                  ) : (
                    <Crown />
                  )}
                  {pending
                    ? "Mengganti paket..."
                    : active
                    ? "Paket ini dipilih"
                    : isPaidActive
                    ? "Paket aktif tidak dapat diubah"
                    : `Pilih ${plan.name}`}
                </Button>
                {active && !isPaidActive && midtransConfigured && (
                  <Button
                    className="mt-2 w-full"
                    disabled={busy}
                    onClick={() => void startMidtransCheckout()}
                  >
                    {midtransPending ? (
                      <LoaderCircle className="animate-spin" />
                    ) : (
                      <Zap />
                    )}
                    {midtransPending
                      ? "Menyiapkan Midtrans..."
                      : `Bayar otomatis ${plan.name} (Midtrans)`}
                  </Button>
                )}
                {active && !isPaidActive && (
                  <Button
                    className="mt-2 w-full"
                    variant={midtransConfigured ? "outline" : "default"}
                    disabled={!paymentConfigured || busy}
                    onClick={() => void startCheckout()}
                  >
                    {checkoutPending ? (
                      <LoaderCircle className="animate-spin" />
                    ) : (
                      <CreditCard />
                    )}
                    {checkoutPending
                      ? "Membuat pesanan transfer..."
                      : paymentConfigured
                      ? `Buat pesanan transfer ${plan.name}`
                      : "Rekening pembayaran belum dikonfigurasi"}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {showMidtransPendingPanel && !isPaidActive && (
        <Card className="mt-5">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Pembayaran otomatis via Midtrans</CardTitle>
              <Badge variant={midtransMode === "production" ? "default" : "warning"}>
                {midtransMode === "production" ? "Midtrans Live" : "Midtrans Sandbox"}
              </Badge>
            </div>
            <CardDescription>
              Pesanan {pendingOrder.orderId} ({plans[pendingOrder.plan].name} ·{" "}
              {pendingOrder.billingCycle === "monthly" ? "Bulanan" : "Tahunan"} ·{" "}
              {pendingOrder.outletCount} Gerai) sebesar {formatRupiah(pendingOrder.amount)} sedang
              menunggu pembayaran. Paket akan aktif otomatis begitu pembayaran diterima Midtrans.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void syncMidtransStatus(pendingOrder.orderId)}
            >
              {syncPending ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
              {syncPending ? "Memeriksa status..." : "Cek status pembayaran"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void startMidtransCheckout()}
            >
              {midtransPending ? <LoaderCircle className="animate-spin" /> : <ExternalLink />}
              Buat sesi pembayaran baru
            </Button>
            <ConfirmationDialog
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                >
                  {cancelPending ? <LoaderCircle className="animate-spin" /> : <XCircle />}
                  {cancelPending ? "Membatalkan..." : "Batalkan pesanan"}
                </Button>
              }
              title="Batalkan sesi pembayaran Midtrans?"
              description={`Pesanan ${pendingOrder.orderId} untuk ${plans[pendingOrder.plan].name} (${formatRupiah(pendingOrder.amount)}) akan dibatalkan bila belum dibayar. Setelah itu Anda dapat memilih paket atau metode pembayaran lain.`}
              confirmLabel="Ya, batalkan pesanan"
              disabled={busy}
              onConfirm={() => void cancelPendingOrder()}
            />
          </CardContent>
        </Card>
      )}

      {showProofPanel && !isPaidActive && (
        <Card className="mt-5">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Pembayaran via transfer bank</CardTitle>
              <Badge variant="secondary">
                {plans[pendingOrder.plan].name} ·{" "}
                {pendingOrder.billingCycle === "monthly" ? "Bulanan" : "Tahunan"} ·{" "}
                {pendingOrder.outletCount} Gerai
              </Badge>
            </div>
            <CardDescription>
              Transfer tepat {formatRupiah(pendingOrder.amount)} ke rekening resmi, lalu unggah
              bukti agar admin dapat memverifikasi dan mengaktifkan paket.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-[#dfe8e3] bg-[#f9fcfa] p-4">
              <p className="m-0 text-xs font-bold uppercase tracking-[0.08em] text-[#627069]">
                Rekening tujuan
              </p>
              <p className="mt-2 text-lg font-extrabold text-[#15211d]">
                {destination.bank} {destination.accountNumber}
              </p>
              <p className="m-0 mt-1 text-sm text-[#42534c]">a.n. {destination.accountName}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void copyAccountNumber()}
                >
                  <Copy /> {copied ? "Tersalin" : "Salin nomor rekening"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void copyOrderId(pendingOrder.orderId)}
                  title="Salin nomor order untuk dicantumkan di berita transfer"
                >
                  <Copy />
                  {copiedOrderId ? "Order tersalin" : `Order ${pendingOrder.orderId}`}
                </Button>
                {pendingOrder.proofUploaded && <Badge>Bukti diterima</Badge>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sender-bank">Bank pengirim</Label>
                <SenderBankCombobox
                  id="sender-bank"
                  value={senderBank}
                  onChange={setSenderBank}
                  disabled={uploadPending || busy}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sender-account-name">Nama pemilik rekening pengirim</Label>
                <Input
                  id="sender-account-name"
                  value={senderAccountName}
                  maxLength={120}
                  disabled={uploadPending || busy}
                  placeholder="Contoh: Nama Usaha Anda"
                  onChange={(event) => setSenderAccountName(event.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="transfer-proof">Bukti transfer (JPG/PNG/WebP, maks 4 MB)</Label>
              <input
                ref={fileInputRef}
                id="transfer-proof"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => handleProofFile(event.target.files?.[0])}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadCloud /> Pilih gambar
                </Button>
                {proofPreview && (
                  <span className="text-xs font-semibold text-[#106348]">
                    Gambar siap diunggah
                  </span>
                )}
              </div>
              {proofPreview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={proofPreview}
                  alt="Pratinjau bukti transfer"
                  className="mt-2 max-h-64 rounded-xl border border-[#dfe8e3] object-contain"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                className="w-full sm:w-auto"
                disabled={uploadPending || busy}
                onClick={() => void uploadProof()}
              >
                {uploadPending ? <LoaderCircle className="animate-spin" /> : <UploadCloud />}
                {uploadPending
                  ? "Mengunggah bukti..."
                  : pendingOrder.proofUploaded
                  ? "Perbarui bukti transfer"
                  : "Unggah bukti transfer"}
              </Button>

              {!pendingOrder.proofUploaded && (
                <ConfirmationDialog
                  trigger={
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 sm:w-auto"
                      disabled={uploadPending || busy}
                    >
                      {cancelPending ? <LoaderCircle className="animate-spin" /> : <XCircle />}
                      {cancelPending ? "Membatalkan..." : "Batalkan pesanan"}
                    </Button>
                  }
                  title="Batalkan pesanan transfer bank?"
                  description={`Pesanan ${pendingOrder.orderId} untuk ${plans[pendingOrder.plan].name} (${formatRupiah(pendingOrder.amount)}) akan dibatalkan. Setelah dibatalkan, Anda dapat memilih paket atau metode pembayaran lain.`}
                  confirmLabel="Ya, batalkan pesanan"
                  disabled={uploadPending || busy}
                  onConfirm={() => void cancelPendingOrder()}
                />
              )}
            </div>

            {pendingOrder.proofUploaded && (
              <p className="m-0 text-xs text-[#627069]">
                Bukti transfer sudah dikirim dan sedang menunggu verifikasi admin, sehingga pesanan
                tidak dapat dibatalkan sendiri. Hubungi admin bila ada kesalahan nominal atau paket.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
