"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { calculateCartTotal, calculatePayment, getQuickCashOptions } from "@/shared/pos/pos-calculations";
import { filterPosProducts, getProductStockIssue, resolveProductEntry } from "@/shared/pos/pos-product-search";
import gsap from "gsap";
import {
  clearSaleRequestId,
  createSaleRequestFingerprint,
  getOrCreateSaleRequestId,
} from "@/shared/pos/sale-idempotency";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Lock,
  Minus,
  Plus,
  QrCode,
  ScanBarcode,
  Search,
  ShoppingBasket,
  ShoppingCart,
  Store,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { RupiahInput } from "@/components/ui/rupiah-input";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import type { ReceiptSettings } from "@/shared/validation/receipt-settings";
import type { ReceiptShareData } from "@/components/marketing/whatsapp-share-button";

const ReceiptModal = dynamic(
  () => import("./receipt-modal").then((module) => module.ReceiptModal),
  { ssr: false },
);

type PosProduct = {
  id: string;
  name: string;
  sku: string | null;
  sellingPrice: number;
  categoryName: string | null;
  stock: number;
  trackStock: boolean;
};

type PosOutlet = { id: string; name: string };
type PosMember = { id: string; name: string; phone: string | null };
type CartItem = PosProduct & { lineId: string; quantity: number; note: string };

export const POS_SALE_ITEM_NOTE_MAX_LENGTH = 140;

function createCartLineId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `line-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
}

const money = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

const PAYMENT_METHODS = [
  { id: "cash", label: "Tunai", icon: Banknote, hint: "Uang tunai & kembalian" },
  { id: "qris", label: "QRIS", icon: QrCode, hint: "Pencatatan manual QRIS (pastikan dana sudah masuk)" },
  { id: "debit", label: "Debit", icon: CreditCard, hint: "Kartu debit via mesin EDC" },
  { id: "credit", label: "Kredit", icon: CreditCard, hint: "Kartu kredit via mesin EDC" },
] as const;

export function PosTerminal({
  products,
  outlets,
  initialOutletId,
  allowCustomerLookup = false,
  allowQrisPayment = true,
  allowNonCashPayments,
  allowInventory = true,
  allowSaleItemNotes = false,
  checkoutDisabledReason,
  businessName = "wazePOS Store",
  receiptSettings,
}: {
  products: PosProduct[];
  outlets: PosOutlet[];
  initialOutletId: string;
  allowCustomerLookup?: boolean;
  /** Pencatatan manual QRIS tersedia di paket Tumbuh & Bisnis. */
  allowQrisPayment?: boolean;
  allowNonCashPayments: boolean;
  allowInventory?: boolean;
  /** wazePOS Bisnis: kasir bisa mengisi catatan per item (mis. less sugar). Tumbuh: tampil terkunci. */
  allowSaleItemNotes?: boolean;
  checkoutDisabledReason: string | null;
  businessName?: string;
  receiptSettings?: ReceiptSettings | null;
}) {
  const router = useRouter();
  const outletId = initialOutletId;
  const searchInputRef = useRef<HTMLInputElement>(null);
  const barcodeBufferRef = useRef<string>("");
  const lastKeyTimeRef = useRef<number>(0);
  const addedFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quantityFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const removalTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Semua");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "qris" | "debit" | "credit">("cash");
  const [paidAmount, setPaidAmount] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<(ReceiptShareData & { cashierName?: string }) | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState<{
    productId: string;
    productName: string;
    sequence: number;
  } | null>(null);
  const [quantityFeedback, setQuantityFeedback] = useState<{
    productId: string;
    direction: "increase" | "decrease";
    sequence: number;
  } | null>(null);
  const [removingItemIds, setRemovingItemIds] = useState<string[]>([]);
  const [selectedMember, setSelectedMember] = useState<PosMember | null>(null);
  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState<PosMember[]>([]);
  const [memberSearching, setMemberSearching] = useState(false);
  const [memberMessage, setMemberMessage] = useState<string | null>(null);
  const [memberLoadFailed, setMemberLoadFailed] = useState(false);
  const [memberList, setMemberList] = useState<PosMember[]>([]);
  const [memberListLoading, setMemberListLoading] = useState(false);
  const [memberListError, setMemberListError] = useState(false);
  const [showNewMemberForm, setShowNewMemberForm] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberPhone, setNewMemberPhone] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [creatingMember, setCreatingMember] = useState(false);
  const memberSearchAbortRef = useRef<AbortController | null>(null);

  const categories = useMemo(
    () => ["Semua", ...Array.from(new Set(products.map((item) => item.categoryName ?? "Umum"))).sort()],
    [products],
  );

  const filteredProducts = filterPosProducts(products, search, categoryFilter);

  const total = calculateCartTotal(cart);
  const { paid, change, shortfall } = calculatePayment(total, paymentMethod, paidAmount);

  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  useEffect(() => () => {
    if (addedFeedbackTimerRef.current) clearTimeout(addedFeedbackTimerRef.current);
    if (quantityFeedbackTimerRef.current) clearTimeout(quantityFeedbackTimerRef.current);
    removalTimersRef.current.forEach((timer) => clearTimeout(timer));
    removalTimersRef.current.clear();
    memberSearchAbortRef.current?.abort();
  }, []);

  const quickCashOptions = getQuickCashOptions(total);

  useEffect(() => {
    if (!allowCustomerLookup) return;
    const trimmed = memberQuery.trim();
    if (trimmed.length < 2) return;
    const timer = setTimeout(async () => {
      setMemberSearching(true);
      memberSearchAbortRef.current?.abort();
      const controller = new AbortController();
      memberSearchAbortRef.current = controller;
      try {
        const response = await fetch(`/api/customers?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("lookup-failed");
        const data = (await response.json()) as { customers?: PosMember[] };
        const results = Array.isArray(data.customers) ? data.customers.slice(0, 6) : [];
        setMemberResults(results);
        setMemberMessage(results.length > 0 ? null : `Member dengan kata kunci "${trimmed}" tidak ditemukan.`);
        setMemberLoadFailed(false);
      } catch (error) {
        if ((error as Error)?.name !== "AbortError") {
          setMemberLoadFailed(true);
          setMemberResults([]);
        }
      } finally {
        setMemberSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [memberQuery, allowCustomerLookup]);

  const selectMember = useCallback((member: PosMember) => {
    setSelectedMember(member);
    setMemberQuery("");
    setMemberResults([]);
    setMemberMessage(null);
    setMemberLoadFailed(false);
    setShowNewMemberForm(false);
  }, []);

  const loadMemberList = useCallback(async () => {
    setMemberListLoading(true);
    try {
      const response = await fetch("/api/customers");
      if (!response.ok) throw new Error("load-failed");
      const data = (await response.json()) as { customers?: PosMember[] };
      setMemberList(Array.isArray(data.customers) ? data.customers.slice(0, 30) : []);
      setMemberListError(false);
    } catch {
      setMemberListError(true);
    } finally {
      setMemberListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!allowCustomerLookup) return;
    const timer = setTimeout(() => {
      void loadMemberList();
    }, 0);
    return () => clearTimeout(timer);
  }, [allowCustomerLookup, loadMemberList]);

  async function submitNewMember(event: React.FormEvent) {
    event.preventDefault();
    if (creatingMember) return;
    setCreatingMember(true);
    try {
      const response = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newMemberName,
          phone: newMemberPhone.trim() || undefined,
          email: newMemberEmail.trim() || undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMemberMessage(result.message ?? "Member baru gagal disimpan.");
        return;
      }
      const created = result.customer as PosMember | undefined;
      if (created) {
        setSelectedMember({ id: created.id, name: created.name, phone: created.phone ?? null });
        setMemberList((current) =>
          [{ id: created.id, name: created.name, phone: created.phone ?? null }, ...current].slice(0, 30),
        );
      }
      setShowNewMemberForm(false);
      setNewMemberName("");
      setNewMemberPhone("");
      setNewMemberEmail("");
      setMemberMessage(null);
    } catch {
      setMemberMessage("Tidak dapat terhubung ke server.");
    } finally {
      setCreatingMember(false);
    }
  }

  const showAddedFeedback = useCallback((product: PosProduct) => {
    if (addedFeedbackTimerRef.current) clearTimeout(addedFeedbackTimerRef.current);
    setAddedFeedback((current) => ({
      productId: product.id,
      productName: product.name,
      sequence: (current?.sequence ?? 0) + 1,
    }));
    addedFeedbackTimerRef.current = setTimeout(() => setAddedFeedback(null), 900);
  }, []);

  const addProduct = useCallback((product: PosProduct, event?: React.MouseEvent) => {
    const quantityInCart = cart
      .filter((item) => item.id === product.id)
      .reduce((sum, item) => sum + item.quantity, 0);
    const stockIssue = getProductStockIssue(product, quantityInCart);
    if (stockIssue === "out-of-stock") {
      setMessage({ type: "error", text: `Stok produk ${product.name} sudah habis.` });
      return false;
    }
    if (stockIssue === "stock-limit") {
      setMessage({ type: "error", text: `Jumlah ${product.name} di keranjang sudah mencapai stok tersedia.` });
      return false;
    }

    setCart((current) => {
      const existing = current.find((item) => item.id === product.id && item.note.trim() === "");
      if (existing) {
        return current.map((item) => (item.lineId === existing.lineId ? { ...item, quantity: item.quantity + 1 } : item));
      }
      return [...current, { ...product, lineId: createCartLineId(), quantity: 1, note: "" }];
    });
    
    if (event) {
      const button = event.currentTarget;
      const cartIcon = document.getElementById("pos-cart-icon");
      if (button && cartIcon) {
        const buttonRect = button.getBoundingClientRect();
        const cartRect = cartIcon.getBoundingClientRect();
        
        const flyingDot = document.createElement("div");
        flyingDot.className = "fixed z-[100] grid size-8 place-items-center rounded-full bg-[#198760] text-xs font-bold text-white shadow-lg pointer-events-none";
        flyingDot.innerText = "+1";
        flyingDot.style.left = `${buttonRect.left + buttonRect.width / 2 - 16}px`;
        flyingDot.style.top = `${buttonRect.top + buttonRect.height / 2 - 16}px`;
        document.body.appendChild(flyingDot);
        
        gsap.to(flyingDot, {
          x: cartRect.left + cartRect.width / 2 - (buttonRect.left + buttonRect.width / 2),
          y: cartRect.top + cartRect.height / 2 - (buttonRect.top + buttonRect.height / 2),
          scale: 0.3,
          opacity: 0,
          duration: 0.55,
          ease: "power2.inOut",
          onComplete: () => {
            flyingDot.remove();
          }
        });
      }
    }

    showAddedFeedback(product);
    setMessage(null);
    return true;
  }, [cart, showAddedFeedback]);

  const addProductFromEntry = useCallback((rawValue: string) => {
    const resolved = resolveProductEntry(products, rawValue);
    if (!resolved) {
      const resultCount = filterPosProducts(products, rawValue, "Semua").length;
      setMessage({
        type: "error",
        text:
          resultCount > 1
            ? `Ditemukan ${resultCount} produk. Ketik SKU lengkap atau perjelas pencarian.`
            : `Produk dengan kode atau pencarian "${rawValue.trim()}" tidak ditemukan.`,
      });
      return;
    }

    if (addProduct(resolved.product)) {
      setSearch("");
      setCategoryFilter("Semua");
      setMessage({
        type: "success",
        text: `${resolved.match === "code" ? "SKU dipindai" : "Produk ditambahkan"}: ${resolved.product.name} (+1)`,
      });
    }
  }, [addProduct, products]);

  function removeCartItem(lineId: string) {
    if (removingItemIds.includes(lineId)) return;
    setRemovingItemIds((current) => [...current, lineId]);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => {
      setCart((current) => current.filter((item) => item.lineId !== lineId));
      setRemovingItemIds((current) => current.filter((itemId) => itemId !== lineId));
      removalTimersRef.current.delete(timer);
    }, reduceMotion ? 0 : 220);
    removalTimersRef.current.add(timer);
  }

  function updateQuantity(lineId: string, quantity: number) {
    const currentItem = cart.find((item) => item.lineId === lineId);
    if (!currentItem || removingItemIds.includes(lineId)) return;
    if (quantity <= 0) {
      removeCartItem(lineId);
      return;
    }

    const direction = quantity > currentItem.quantity ? "increase" : "decrease";
    if (quantityFeedbackTimerRef.current) clearTimeout(quantityFeedbackTimerRef.current);
    setQuantityFeedback((current) => ({
      productId: lineId,
      direction,
      sequence: (current?.sequence ?? 0) + 1,
    }));
    quantityFeedbackTimerRef.current = setTimeout(() => setQuantityFeedback(null), 360);
    setCart((current) => current.map((item) => (item.lineId === lineId ? { ...item, quantity } : item)));
  }

  function updateLineNote(lineId: string, note: string) {
    const nextNote = note.slice(0, POS_SALE_ITEM_NOTE_MAX_LENGTH);
    setCart((current) => current.map((item) => (item.lineId === lineId ? { ...item, note: nextNote } : item)));
  }

  function clearCart() {
    setCart([]);
    setPaidAmount("");
    setSelectedMember(null);
    setMemberQuery("");
    setMemberResults([]);
    setMemberMessage(null);
    setShowNewMemberForm(false);
    setNewMemberName("");
    setNewMemberPhone("");
    setNewMemberEmail("");
    setMessage({ type: "success", text: "Pesanan berhasil dikosongkan." });
  }

  async function completeSale() {
    if (!outletId || cart.length === 0) {
      setMessage({ type: "error", text: "Pilih gerai dan tambahkan produk ke keranjang." });
      return;
    }
    if (checkoutDisabledReason) {
      setMessage({ type: "error", text: checkoutDisabledReason });
      return;
    }
    if (paymentMethod !== "cash" && paid < total) {
      // Tidak pernah seharusnya terjadi (non-tunai otomatis dianggap lunas),
      // tapi tetap dijaga agar total selalu tertutup.
      setMessage({ type: "error", text: "Pembayaran masih kurang dari total transaksi." });
      return;
    }
    if (paid < total) {
      setMessage({ type: "error", text: "Pembayaran masih kurang dari total transaksi." });
      return;
    }
    setIsSubmitting(true);
    setMessage(null);
    const salePayload = {
      outletId,
      customerId: selectedMember?.id ?? null,
      paymentMethod,
      paidAmount: paid,
      items: cart.map((item) => ({
        productId: item.id,
        quantity: item.quantity,
        ...(allowSaleItemNotes && item.note.trim()
          ? { note: item.note.trim().slice(0, POS_SALE_ITEM_NOTE_MAX_LENGTH) }
          : {}),
      })),
    };
    const fingerprint = createSaleRequestFingerprint(salePayload);
    const clientRequestId = getOrCreateSaleRequestId(sessionStorage, fingerprint);
    try {
      const response = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...salePayload,
          clientRequestId,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage({ type: "error", text: result.message ?? "Transaksi gagal." });
        return;
      }
      const completedItems = cart.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.sellingPrice,
        subtotal: item.sellingPrice * item.quantity,
        ...(allowSaleItemNotes && item.note.trim() ? { note: item.note.trim() } : {}),
      }));
      const activeOutletName = outlets.find((o) => o.id === outletId)?.name ?? "Kasir";

      setCompletedReceipt({
        businessName,
        outletName: activeOutletName,
        invoiceNumber: result.invoiceNumber,
        createdAt: new Date(),
        items: completedItems,
        subtotal: total,
        total: result.total ?? total,
        paidAmount: paid,
        changeAmount: result.changeAmount ?? (paid - total),
        paymentMethod,
        customerName: selectedMember?.name ?? null,
        saleId: result.saleId,
      });
      clearSaleRequestId(sessionStorage, clientRequestId);
      setShowReceiptModal(true);
      setSelectedMember(null);

      setMessage({
        type: "success",
        text:
          paymentMethod === "cash"
            ? `Transaksi berhasil. Kembalian ${money(result.changeAmount)}.`
            : paymentMethod === "qris"
              ? "Transaksi QRIS (pencatatan manual) berhasil dicatat (Lunas)."
              : `Transaksi ${paymentMethod === "debit" ? "kartu debit" : "kartu kredit"} berhasil (Lunas).`,
      });
      setInvoiceId(result.saleId);
      setCart([]);
      setPaidAmount("");
      router.refresh();
    } catch {
      setMessage({ type: "error", text: "Tidak dapat terhubung ke server." });
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const activeEl = document.activeElement;
      const isInputActive =
        activeEl?.tagName === "INPUT" ||
        activeEl?.tagName === "TEXTAREA" ||
        activeEl?.tagName === "SELECT";

      if (showReceiptModal && e.key !== "Escape") return;

      // F2: Focus Search Bar
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      // /: Focus Search Bar when not already typing in an input
      if (e.key === "/" && !isInputActive) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      // F4: Switch Payment Method
      if (e.key === "F4") {
        e.preventDefault();
        setPaymentMethod((prev) => {
          const enabled: Array<"cash" | "qris" | "debit" | "credit"> = [
            "cash",
            ...(allowQrisPayment ? (["qris"] as const) : []),
            ...(allowNonCashPayments ? (["debit", "credit"] as const) : []),
          ];
          const idx = enabled.indexOf(prev);
          return enabled[(idx + 1) % enabled.length] ?? "cash";
        });
        return;
      }

      // F9: Quick Exact Cash
      if (e.key === "F9") {
        e.preventDefault();
        if (cart.length > 0) {
          setPaymentMethod("cash");
          setPaidAmount(String(total));
        }
        return;
      }

      // Space: Exact Cash (if in cash mode and not typing in an input)
      if (e.key === " " && !isInputActive && cart.length > 0) {
        e.preventDefault();
        if (paymentMethod === "cash") {
          setPaidAmount(String(total));
        }
        return;
      }

      // Escape: Close receipt modal or clear search, but never erase an order silently.
      if (e.key === "Escape") {
        if (showReceiptModal) {
          e.preventDefault();
          setShowReceiptModal(false);
          return;
        }
        if (search.length > 0) {
          e.preventDefault();
          setSearch("");
          return;
        }
        if (cart.length > 0) {
          e.preventDefault();
          setMessage({
            type: "error",
            text: "Pesanan tidak dikosongkan. Gunakan tombol Kosongkan agar tidak terhapus tanpa sengaja.",
          });
          return;
        }
      }

      // Hardware Barcode Scanner logic (rapid key stream ending with Enter)
      const now = Date.now();
      if (e.key === "Enter") {
        if (isInputActive) {
          barcodeBufferRef.current = "";
          return;
        }

        const scannedCode = barcodeBufferRef.current.trim();
        barcodeBufferRef.current = "";

        if (scannedCode.length >= 2) {
          e.preventDefault();
          addProductFromEntry(scannedCode);
        }
        return;
      }

      // Buffer karakter scanner hanya ketika kasir tidak sedang mengisi input lain.
      if (!isInputActive && e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (now - lastKeyTimeRef.current > 150) {
          barcodeBufferRef.current = "";
        }
        barcodeBufferRef.current += e.key;
        lastKeyTimeRef.current = now;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [products, cart, total, allowQrisPayment, allowNonCashPayments, paymentMethod, showReceiptModal, search, addProductFromEntry]);

  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const activeOutletName = outlets.find((outlet) => outlet.id === outletId)?.name ?? "Gerai";

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start">
      <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow-card)]">
        <div className="border-b border-line-subtle p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="pos-product-search" className="mb-1.5 block text-xs font-bold text-[#44534c]">
                Cari atau pindai produk
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#78857f]" />
                <input
                  id="pos-product-search"
                  ref={searchInputRef}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter") return;
                    event.preventDefault();
                    event.stopPropagation();
                    addProductFromEntry(event.currentTarget.value);
                  }}
                  placeholder="Nama produk atau SKU"
                  aria-label="Cari produk berdasarkan nama atau SKU"
                  className="h-11 w-full rounded-xl border border-line-strong bg-subtle pl-10 pr-16 text-sm text-ink outline-none transition placeholder:text-ink-subtle focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-accent/12"
                />
                <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-[#dbe5df] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#6c7a73]">F2</kbd>
              </div>
            </div>
            <div className="flex h-11 items-center gap-2 rounded-xl border border-line bg-subtle px-3.5 text-sm text-ink-secondary sm:min-w-48">
              <Store className="size-4 text-brand" />
              <span className="truncate font-bold">{activeOutletName}</span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-4">
            <div className="flex min-w-0 gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category}
                  onClick={() => setCategoryFilter(category)}
                  className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all ${
                    categoryFilter === category
                      ? "border-[#083f30] bg-[#083f30] text-white shadow-xs dark:border-brand dark:bg-brand"
                      : "border-line bg-card text-ink-secondary hover:border-brand/50 hover:text-brand-deep"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
            <div className="hidden shrink-0 items-center gap-1.5 text-xs font-semibold text-[#6c7a73] sm:flex">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#198760] opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-[#198760]" />
              </span>
              <ScanBarcode className="size-3.5" /> Scanner siap
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between text-xs text-[#6c7a73]">
            <span className="font-semibold">{filteredProducts.length} produk</span>
            {search && <span className="rounded-full bg-[#eaf5ef] px-2.5 py-1 font-semibold text-[#126b4b]">Hasil: “{search}”</span>}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {filteredProducts.map((product) => {
              const unavailable = allowInventory && product.trackStock && product.stock < 1;
              const quantityInCart = cart
                .filter((item) => item.id === product.id)
                .reduce((sum, item) => sum + item.quantity, 0);
              const isJustAdded = addedFeedback?.productId === product.id;
              return (
                <button
                  type="button"
                  disabled={unavailable}
                  key={product.id}
                  onClick={(e) => addProduct(product, e)}
                  className={`group flex min-h-32 cursor-pointer flex-col justify-between rounded-xl border p-3.5 text-left transition-all duration-150 disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-55 ${
                    quantityInCart > 0
                      ? "border-brand bg-brand-soft/40 ring-1 ring-brand/25 shadow-[var(--shadow-card)]"
                      : "border-line bg-card hover:border-brand/55 hover:bg-subtle hover:shadow-[var(--shadow-card-hover)]"
                  } relative overflow-hidden transition-[transform,border-color,background-color,box-shadow] duration-150 enabled:hover:-translate-y-px enabled:hover:shadow-[0_7px_18px_rgb(22_86_62/8%)] enabled:active:scale-[0.985] motion-reduce:transform-none motion-reduce:transition-none ${isJustAdded ? "border-[#54a985] bg-[#f1f8f4]" : ""}`}
                >
                  {isJustAdded && (
                    <span
                      key={addedFeedback.sequence}
                      className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-[#187c59] px-[7px] py-1 text-[10px] font-bold leading-none text-white shadow-[0_4px_12px_rgb(24_124_89/18%)] animate-pos-added motion-reduce:animate-none"
                      aria-hidden="true"
                    >
                      <ShoppingCart className="size-3.5" /> Ditambahkan
                    </span>
                  )}
                  <span className="inline-block rounded-md bg-[#f0f5f2] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#6c7a73]">{product.categoryName ?? "Umum"}</span>
                  <strong className="mt-2 block min-h-10 text-sm leading-5 text-[#17211d]">{product.name}</strong>
                  <div className="mt-2 flex items-end justify-between gap-3">
                    <div>
                      <span className="block font-mono text-sm font-bold tabular-nums text-brand-deep">{money(product.sellingPrice)}</span>
                      <span className={`mt-0.5 block text-xs ${unavailable ? "font-semibold text-rose-600" : "text-[#78857f]"}`}>
                        {allowInventory && product.trackStock ? (unavailable ? "Stok habis" : `Stok ${product.stock}`) : "Tanpa stok"}
                      </span>
                    </div>
                    {quantityInCart > 0 && (
                      <span
                        key={isJustAdded ? addedFeedback.sequence : 0}
                        className={`grid size-7 place-items-center rounded-full bg-[#198760] text-xs font-bold text-white shadow-[0_2px_8px_rgba(25,135,96,.35)] ${isJustAdded ? "animate-pos-qty-pulse motion-reduce:animate-none" : ""}`}
                        aria-label={`${quantityInCart} di keranjang`}
                      >
                        {quantityInCart}
                      </span>
                    )}
                    {quantityInCart === 0 && (
                      <span
                        className="grid size-7 place-items-center rounded-full border border-[#cbd8d1] text-[#198760] transition-colors group-hover:border-[#7fb59e] group-hover:bg-[#eaf5ef]"
                        aria-hidden="true"
                      >
                        <Plus className="size-3.5" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {filteredProducts.length === 0 && (
            <div className="grid min-h-56 place-items-center rounded-2xl border-2 border-dashed border-[#dfe8e3] bg-[#fbfdfc] text-center">
              <div>
                <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-emerald-50 text-[#198760]">
                  <Search className="size-5" />
                </span>
                <p className="mt-2.5 text-sm font-bold text-[#44534c]">Produk tidak ditemukan</p>
                <p className="mt-1 text-xs text-[#78857f]">Coba nama, kategori, atau SKU lain.</p>
              </div>
            </div>
          )}
        </div>

        <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[#edf2ee] bg-[#fafbfa] px-4 py-2.5 text-[11px] text-[#78857f] sm:px-5">
          <span><kbd className="rounded-md border border-[#dbe5df] bg-white px-1.5 py-0.5 font-mono font-semibold text-[#44534c]">F2</kbd> cari</span>
          <span><kbd className="rounded-md border border-[#dbe5df] bg-white px-1.5 py-0.5 font-mono font-semibold text-[#44534c]">F9</kbd> uang pas</span>
          <span><kbd className="rounded-md border border-[#dbe5df] bg-white px-1.5 py-0.5 font-mono font-semibold text-[#44534c]">Esc</kbd> hapus pencarian</span>
        </footer>
      </section>

      <aside className="overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow-card)] xl:sticky xl:top-20">
        <div className="flex items-center justify-between border-b border-white/10 bg-[linear-gradient(135deg,#073d2f_0%,#0f5c44_100%)] px-4 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            <span className="relative grid size-9 place-items-center rounded-xl border border-white/15 bg-white/12 text-[#72e5b2]">
              <ShoppingCart className="size-4" id="pos-cart-icon" />
              {cartItemCount > 0 && (
                <span className="absolute -right-1 -top-1 grid min-w-4.5 place-items-center rounded-full border-2 border-[#083f30] bg-amber-400 px-1 text-[9px] font-black text-[#5b3a00]">
                  {cartItemCount}
                </span>
              )}
            </span>
            <div>
              <h2 className="m-0 text-base font-extrabold text-white">Pesanan</h2>
              <p
                key={addedFeedback?.sequence ?? 0}
                className={`m-0 mt-0.5 text-xs text-[#b9decd] ${addedFeedback ? "animate-pos-count-pulse motion-reduce:animate-none" : ""}`}
              >
                {cartItemCount} item dipilih
              </p>
            </div>
          </div>
          {cart.length > 0 && (
            <ConfirmationDialog
              title="Kosongkan seluruh pesanan?"
              description={`Semua ${cartItemCount} item akan dihapus dari pesanan. Tindakan ini tidak dapat dibatalkan.`}
              confirmLabel="Kosongkan pesanan"
              onConfirm={clearCart}
              trigger={
                <button
                  type="button"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-300/25 bg-rose-500/15 px-2.5 py-1.5 text-xs font-bold text-rose-100 transition hover:bg-rose-500/25 hover:text-white"
                >
                  <Trash2 className="size-3.5" /> Kosongkan
                </button>
              }
            />
          )}
        </div>

        {addedFeedback && (
          <div
            key={addedFeedback.sequence}
            className="mx-4 mt-2.5 flex items-center gap-2 border-l-2 border-[#187c59] bg-[#edf7f2] px-2.5 py-2 text-xs leading-[1.35] text-[#126b4b] animate-pos-notice motion-reduce:animate-none"
            role="status"
            aria-live="polite"
          >
            <CheckCircle2 className="size-4 shrink-0" />
            <span className="truncate"><strong>{addedFeedback.productName}</strong> ditambahkan ke pesanan</span>
          </div>
        )}

        <div className="max-h-[320px] overflow-y-auto px-4">
          {cart.map((item) => {
            const isJustAdded = addedFeedback?.productId === item.id;
            const quantityChange = quantityFeedback?.productId === item.lineId ? quantityFeedback : null;
            const isRemoving = removingItemIds.includes(item.lineId);
            const quantityInThisLine = item.quantity;
            const quantitySameProduct = cart
              .filter((line) => line.id === item.id)
              .reduce((sum, line) => sum + line.quantity, 0);
            const stockCapped = allowInventory && item.trackStock && quantitySameProduct >= item.stock;
            return (
            <div
              key={`${item.lineId}:${isJustAdded ? addedFeedback.sequence : 0}`}
              className={`border-b border-[#edf1ef] py-3.5 ${isJustAdded ? "animate-pos-item-in motion-reduce:animate-none" : ""} ${isRemoving ? "pointer-events-none overflow-hidden origin-top-right animate-pos-item-out motion-reduce:animate-none" : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <strong className="block truncate text-sm text-[#17211d]">{item.name}</strong>
                  <p className="mt-0.5 text-xs text-[#78857f]">{money(item.sellingPrice)} / item</p>
                </div>
                <strong className="shrink-0 text-sm text-[#17211d]">{money(item.sellingPrice * item.quantity)}</strong>
              </div>
              <div className="mt-2.5 grid gap-2">
                <label className="grid gap-1 text-xs font-bold text-[#44534c]">
                  <span className="flex items-center justify-between">
                    <span>Catatan item</span>
                    {!allowSaleItemNotes && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#f0f5f2] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#627069]">
                        <Lock className="size-3" /> Bisnis
                      </span>
                    )}
                  </span>
                  <input
                    type="text"
                    value={item.note}
                    disabled={!allowSaleItemNotes || isRemoving || isSubmitting}
                    onChange={(event) => updateLineNote(item.lineId, event.target.value)}
                    placeholder={allowSaleItemNotes ? "Mis. less sugar, pedas level 2" : "Upgrade ke Bisnis untuk catat permintaan"}
                    maxLength={POS_SALE_ITEM_NOTE_MAX_LENGTH}
                    aria-label={`Catatan untuk ${item.name}`}
                    className="h-9 w-full rounded-xl border border-[#dbe5df] bg-[#f8faf9] px-3 text-xs font-medium text-[#17211d] outline-none transition placeholder:text-[#96a19b] focus:border-[#198760] focus:bg-white focus:ring-2 focus:ring-[#198760]/10 disabled:cursor-not-allowed disabled:bg-[#f1f4f2] disabled:text-[#96a19b]"
                  />
                </label>
                <p className="m-0 text-[11px] leading-4 text-[#78857f]">
                  {allowSaleItemNotes
                    ? `${item.note.trim().length}/${POS_SALE_ITEM_NOTE_MAX_LENGTH} karakter, tampil di struk.`
                    : "Catatan per item khusus wazePOS Bisnis."}
                </p>
              </div>
              <div className="mt-2.5 flex items-center">
                <div className="flex items-center rounded-xl border border-[#dbe5df] bg-white">
                  <button
                    type="button"
                    aria-label={`Kurangi ${item.name}`}
                    onClick={() => updateQuantity(item.lineId, item.quantity - 1)}
                    disabled={isRemoving}
                    className="grid size-8 place-items-center rounded-l-xl text-[#44534c] transition-[color,background-color,transform] duration-150 hover:bg-[#f2f5f3] enabled:active:scale-[0.86] disabled:opacity-35 motion-reduce:transition-none"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span
                    key={quantityChange?.sequence ?? 0}
                    className={`min-w-9 border-x border-[#dbe5df] text-center text-sm font-bold leading-8 ${
                      quantityChange?.direction === "increase"
                        ? "animate-pos-qty-inc motion-reduce:animate-none"
                        : quantityChange?.direction === "decrease"
                          ? "animate-pos-qty-dec motion-reduce:animate-none"
                          : ""
                    }`}
                  >
                    {quantityInThisLine}
                  </span>
                  <button
                    type="button"
                    aria-label={`Tambah ${item.name}`}
                    onClick={() => updateQuantity(item.lineId, item.quantity + 1)}
                    disabled={isRemoving || stockCapped}
                    className="grid size-8 place-items-center rounded-r-xl text-[#126b4b] transition-[color,background-color,transform] duration-150 hover:bg-[#f2f5f3] enabled:active:scale-[0.86] disabled:opacity-35 motion-reduce:transition-none"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={`Hapus ${item.name} dari pesanan`}
                  title={`Hapus ${item.name}`}
                  disabled={isRemoving}
                  onClick={() => removeCartItem(item.lineId)}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-1 py-1 text-xs text-[#78857f] transition-[color,background-color,transform] duration-150 hover:text-rose-600 enabled:active:scale-[0.86] disabled:pointer-events-none motion-reduce:transition-none"
                >
                  <Trash2 className="size-3.5" /> Hapus
                </button>
              </div>
            </div>
            );
          })}

          {cart.length === 0 && (
            <div className="grid min-h-44 place-items-center text-center">
              <div>
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-50 text-[#198760]">
                  <ShoppingBasket className="size-6" />
                </span>
                <p className="mt-2.5 text-sm font-bold text-[#44534c]">Pesanan masih kosong</p>
                <p className="mt-1 max-w-52 text-xs leading-5 text-[#78857f]">Pilih produk di sebelah kiri atau pindai SKU.</p>
              </div>
            </div>
          )}
        </div>

        {allowCustomerLookup && (
          <div className="border-t border-[#edf2ee] bg-white px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="m-0 flex items-center gap-1.5 text-xs font-bold text-[#44534c]">
                <UserRound className="size-4 text-[#198760]" /> Member pelanggan
                <span className="font-medium text-[#82928a]">(opsional)</span>
              </p>
              <button
                type="button"
                onClick={() => setShowNewMemberForm((current) => !current)}
                disabled={isSubmitting}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#198760] transition hover:bg-[#f1f8f4] disabled:opacity-50"
              >
                <Plus className="size-3.5" /> Member baru
              </button>
            </div>

            {selectedMember && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#cae8d9] bg-[#f1f8f4] px-3 py-2.5">
                <div className="min-w-0">
                  <strong className="block truncate text-sm text-[#106348]">{selectedMember.name}</strong>
                  <p className="m-0 truncate text-xs text-[#4d7a67]">{selectedMember.phone ?? "Tanpa nomor telepon"}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Hapus member ${selectedMember.name} dari transaksi`}
                  onClick={() => setSelectedMember(null)}
                  disabled={isSubmitting}
                  className="grid size-7 shrink-0 place-items-center rounded-lg text-[#106348] transition hover:bg-[#dcf1e6] disabled:opacity-50"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}

            {showNewMemberForm && !selectedMember && (
              <form onSubmit={submitNewMember} className="mt-2.5 rounded-xl border border-[#dce9e2] bg-[#f7faf8] p-3">
                <p className="m-0 text-xs font-bold text-[#405148]">Daftarkan member baru</p>
                <div className="mt-2 grid gap-2">
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={(event) => setNewMemberName(event.target.value)}
                    maxLength={100}
                    required
                    placeholder="Nama member *"
                    aria-label="Nama member baru"
                    autoComplete="off"
                    disabled={creatingMember}
                    className="h-9 w-full rounded-lg border border-[#dbe5df] bg-white px-3 text-sm text-[#17211d] outline-none transition placeholder:text-[#96a19b] focus:border-[#198760] focus:ring-2 focus:ring-[#198760]/10 disabled:opacity-60"
                  />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={newMemberPhone}
                    onChange={(event) => setNewMemberPhone(event.target.value)}
                    placeholder="Nomor telepon (opsional)"
                    aria-label="Nomor telepon member baru"
                    autoComplete="off"
                    disabled={creatingMember}
                    className="h-9 w-full rounded-lg border border-[#dbe5df] bg-white px-3 text-sm text-[#17211d] outline-none transition placeholder:text-[#96a19b] focus:border-[#198760] focus:ring-2 focus:ring-[#198760]/10 disabled:opacity-60"
                  />
                  <input
                    type="email"
                    value={newMemberEmail}
                    onChange={(event) => setNewMemberEmail(event.target.value)}
                    maxLength={200}
                    placeholder="Email (opsional)"
                    aria-label="Email member baru"
                    autoComplete="off"
                    disabled={creatingMember}
                    className="h-9 w-full rounded-lg border border-[#dbe5df] bg-white px-3 text-sm text-[#17211d] outline-none transition placeholder:text-[#96a19b] focus:border-[#198760] focus:ring-2 focus:ring-[#198760]/10 disabled:opacity-60"
                  />
                </div>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="submit"
                    disabled={creatingMember || newMemberName.trim().length === 0}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#198760] px-3 text-xs font-bold text-white transition hover:bg-[#147554] disabled:cursor-not-allowed disabled:from-[#c8d0cc] disabled:to-[#c8d0cc]"
                  >
                    {creatingMember ? "Menyimpan..." : "Simpan & pilih"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewMemberForm(false);
                      setNewMemberName("");
                      setNewMemberPhone("");
                      setNewMemberEmail("");
                      setMemberMessage(null);
                    }}
                    disabled={creatingMember}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-[#dbe5df] bg-white px-3 text-xs font-bold text-[#52645c] transition hover:bg-[#f2f5f3] disabled:opacity-50"
                  >
                    Batal
                  </button>
                </div>
              </form>
            )}

            {!selectedMember && (
              <>
                <div className="relative mt-2.5">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8a9b92]" />
                  <input
                    type="text"
                    value={memberQuery}
                    onChange={(event) => {
                      const value = event.target.value;
                      setMemberQuery(value);
                      if (value.trim().length < 2) {
                        setMemberResults([]);
                        setMemberMessage(null);
                      }
                    }}
                    placeholder="Cari nama atau nomor telepon..."
                    aria-label="Cari member pelanggan berdasarkan nama atau nomor telepon"
                    autoComplete="off"
                    disabled={isSubmitting || memberLoadFailed}
                    className="h-10 w-full rounded-xl border border-[#dbe5df] bg-white pl-9 pr-16 text-sm text-[#17211d] outline-none transition placeholder:text-[#96a19b] focus:border-[#198760] focus:ring-2 focus:ring-[#198760]/10 disabled:opacity-60"
                  />
                  {memberSearching && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[#78857f]">Mencari&hellip;</span>
                  )}
                </div>

                <div className="mt-2 max-h-44 overflow-y-auto rounded-xl border border-[#e5ede8]">
                  {memberQuery.trim().length >= 2 ? (
                    memberResults.length > 0 ? (
                      memberResults.map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => selectMember(member)}
                          className="flex w-full items-center justify-between gap-3 border-b border-[#eef4f0] px-3 py-2 text-left transition last:border-b-0 hover:bg-[#f1f8f4]"
                        >
                          <span className="min-w-0">
                            <strong className="block truncate text-sm text-[#17211d]">{member.name}</strong>
                            <span className="block truncate text-xs text-[#78857f]">{member.phone ?? "Tanpa nomor telepon"}</span>
                          </span>
                          <CheckCircle2 className="size-4 shrink-0 text-[#198760]" />
                        </button>
                      ))
                    ) : (
                      <p className="m-0 px-3 py-3 text-xs leading-5 text-[#78857f]">
                        {memberSearching ? "Mencari member..." : memberMessage ?? "Ketik minimal 2 karakter untuk mencari."}
                      </p>
                    )
                  ) : memberListLoading ? (
                    <p className="m-0 px-3 py-3 text-xs text-[#78857f]">Memuat daftar member...</p>
                  ) : memberListError ? (
                    <p className="m-0 px-3 py-3 text-xs leading-5 text-amber-900">
                      Daftar member tidak dapat dimuat. Gunakan pencarian atau lanjutkan tanpa member.
                    </p>
                  ) : memberList.length > 0 ? (
                    memberList.map((member) => (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => selectMember(member)}
                        className="flex w-full items-center justify-between gap-3 border-b border-[#eef4f0] px-3 py-2 text-left transition last:border-b-0 hover:bg-[#f1f8f4]"
                      >
                        <span className="min-w-0">
                          <strong className="block truncate text-sm text-[#17211d]">{member.name}</strong>
                          <span className="block truncate text-xs text-[#78857f]">{member.phone ?? "Tanpa nomor telepon"}</span>
                        </span>
                        <CheckCircle2 className="size-4 shrink-0 text-[#198760]" />
                      </button>
                    ))
                  ) : (
                    <p className="m-0 px-3 py-3 text-xs leading-5 text-[#78857f]">
                      Belum ada member terdaftar. Klik “Member baru” untuk mendaftarkan.
                    </p>
                  )}
                </div>

                {memberQuery.trim().length >= 2 && memberResults.length > 0 && (
                  <p className="m-0 mt-1.5 text-[11px] leading-4 text-[#82928a]">
                    Menampilkan maksimal 6 hasil pencarian. Perjelas kata kunci jika member tidak terlihat.
                  </p>
                )}

                {memberLoadFailed && (
                  <p className="m-0 mt-2 text-xs leading-5 text-amber-900">
                    Pencarian member tidak tersedia saat ini. Transaksi tetap dapat dilanjutkan tanpa member.
                  </p>
                )}
              </>
            )}

            {!selectedMember && !showNewMemberForm && (
              <p className="m-0 mt-2 text-[11px] leading-4 text-[#82928a]">
                Transaksi dengan member tercatat otomatis pada pelanggan terkait di menu Pelanggan.
              </p>
            )}
          </div>
        )}

        <div className="border-t border-line bg-subtle/50 p-4">
          <div className="flex items-end justify-between gap-4">
            <span className="text-sm font-semibold text-ink-muted">Total</span>
            <strong className="font-mono text-2xl font-bold tracking-[-0.02em] tabular-nums text-ink">{money(total)}</strong>
          </div>

          <div className="mt-4 rounded-2xl border border-[#e5ede8] bg-white p-3">
            <p className="mb-2 text-xs font-bold text-[#44534c]">Metode pembayaran</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PAYMENT_METHODS.map((method) => {
                const Icon = method.icon;
                const isSelected = paymentMethod === method.id;
                const isLocked =
                  (method.id === "qris" && !allowQrisPayment) ||
                  ((method.id === "debit" || method.id === "credit") && !allowNonCashPayments);
                return (
                  <button
                    key={method.id}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isLocked}
                    title={isLocked ? "Tersedia di paket lebih tinggi" : method.hint}
                    onClick={() => {
                      setPaymentMethod(method.id);
                      setMessage(null);
                    }}
                    className={`flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-bold transition-all active:scale-95 ${
                      isSelected
                        ? "border-[#198760] bg-[#edf7f2] text-[#126b4b] shadow-[0_2px_10px_rgba(25,135,96,.18)]"
                        : isLocked
                          ? "cursor-not-allowed border-[#e5ede8] bg-[#f6f7f6] text-[#a4ada8]"
                          : "border-[#dbe5df] bg-white text-[#596861] hover:border-[#7fb59e] hover:text-[#126b4b]"
                    }`}
                  >
                    <Icon className="size-4.5" />
                    {method.label}
                    {isLocked && <span aria-hidden="true" className="text-[8px] font-extrabold uppercase tracking-wide">🔒 Paket</span>}
                  </button>
                );
              })}
            </div>

            {paymentMethod === "qris" && (
              <div className="mt-3 flex gap-2 rounded-xl border-l-4 border-[#198760] bg-[#f4f8f6] px-3 py-2.5 text-xs leading-5 text-[#44534c]">
                <QrCode className="mt-0.5 size-4 shrink-0 text-[#198760]" />
                <span>
                  Pencatatan manual QRIS: pastikan dana sebesar <strong className="whitespace-nowrap">{money(total)}</strong> sudah masuk ke QRIS gerai sebelum menyelesaikan transaksi.
                </span>
              </div>
            )}

            {(paymentMethod === "debit" || paymentMethod === "credit") && (
              <div className="mt-3 flex gap-2 rounded-xl border-l-4 border-[#198760] bg-[#f4f8f6] px-3 py-2.5 text-xs leading-5 text-[#44534c]">
                <CreditCard className="mt-0.5 size-4 shrink-0 text-[#198760]" />
                Proses {paymentMethod === "debit" ? "kartu debit" : "kartu kredit"} di mesin EDC sebesar <strong className="whitespace-nowrap">{money(total)}</strong>.
              </div>
            )}
          </div>

          {paymentMethod === "cash" && (
            <div className="mt-3 rounded-2xl border border-[#e5ede8] bg-white p-3">

            <p className="flex items-center gap-1.5 text-xs font-bold text-[#44534c]">
              <Banknote className="size-4 text-[#198760]" /> Uang diterima
            </p>

            <label className="mt-2 grid gap-1.5 text-xs font-bold text-[#44534c]">
              <RupiahInput
                value={Number(paidAmount) || 0}
                onChange={(value) => setPaidAmount(String(value))}
                onEmpty={() => setPaidAmount("")}
                max={2_000_000_000}
                className="h-11 w-full rounded-xl border border-[#cbd6d0] bg-white pl-10 pr-3 text-base font-bold text-[#17211d] outline-none transition focus:border-[#198760] focus:ring-2 focus:ring-[#198760]/10"
              />
            </label>

            {total > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {quickCashOptions.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setPaidAmount(String(amount))}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                      Number(paidAmount) === amount
                        ? "border-[#198760] bg-[#198760] text-white shadow-[0_2px_8px_rgba(25,135,96,.3)]"
                        : "border-[#dbe5df] bg-white text-[#44534c] hover:border-[#198760] hover:text-[#198760]"
                    }`}
                  >
                    {amount === total ? "Uang pas" : money(amount)}
                  </button>
                ))}
              </div>
            )}

            {paid > 0 && (
              <div className={`mt-3 flex items-center justify-between rounded-xl border-l-4 px-3 py-2.5 text-sm font-semibold ${paid >= total ? "border-[#198760] bg-[#f1f8f4] text-[#126b4b]" : "border-amber-500 bg-amber-50 text-amber-900"}`}>
                <span className="flex items-center gap-1.5">
                  <Banknote className="size-4" />
                  {paid >= total ? "Kembalian" : "Kurang"}
                </span>
                <strong className="text-base">{money(paid >= total ? change : shortfall)}</strong>
              </div>
            )}
            </div>
          )}  

          {checkoutDisabledReason && (
            <p className="m-0 mt-3 rounded-xl border-l-4 border-amber-500 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">
              {checkoutDisabledReason}
            </p>
          )}

          {message && (
            <p className={`m-0 mt-3 flex items-start gap-2 rounded-xl border-l-4 px-3 py-2.5 text-xs leading-5 ${message.type === "success" ? "border-[#198760] bg-[#f1f8f4] text-[#126b4b]" : "border-amber-500 bg-amber-50 text-amber-900"}`} role="status">
              {message.type === "success" ? <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" /> : <AlertCircle className="mt-0.5 size-3.5 shrink-0" />}
              <span>{message.text}</span>
            </p>
          )}

          {invoiceId && (
            <a href={`/sales/${invoiceId}`} className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-[#b8cbc1] bg-white py-2 text-xs font-bold text-[#126b4b] transition hover:bg-[#f4f8f6]">
              Lihat struk terakhir <ArrowRight className="size-3.5" />
            </a>
          )}

          <button
            type="button"
            disabled={isSubmitting || cart.length === 0 || Boolean(checkoutDisabledReason)}
            onClick={completeSale}
            className="mt-3 h-12 w-full cursor-pointer rounded-xl bg-brand px-4 text-sm font-extrabold text-white shadow-[0_4px_14px_rgba(25,135,96,0.28)] transition hover:bg-brand-hover hover:shadow-[0_6px_18px_rgba(25,135,96,0.34)] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-line-strong disabled:text-ink-subtle disabled:shadow-none"
          >
            {isSubmitting
              ? "Menyimpan transaksi..."
              : paymentMethod === "cash"
                  ? `Bayar tunai · ${money(total)}`
                  : paymentMethod === "qris"
                    ? `Catat QRIS lunas · ${money(total)}`
                    : `Selesaikan transaksi · ${money(total)}`}
          </button>
        </div>
      </aside>

      {showReceiptModal && (
        <ReceiptModal
          isOpen
          onClose={() => {
            setShowReceiptModal(false);
            searchInputRef.current?.focus();
          }}
          receipt={completedReceipt}
          receiptSettings={receiptSettings}
        />
      )}
    </div>
  );

}
