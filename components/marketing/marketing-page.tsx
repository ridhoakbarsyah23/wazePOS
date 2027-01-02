"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import dashboardPreview from "@/docs/images/dashboard.webp";
import posPreview from "@/docs/images/pos.webp";
import { FloatingWhatsAppButton, WhatsAppMark } from "@/components/marketing/floating-whatsapp-button";
import { useMarketingMotion } from "@/components/marketing/use-marketing-motion";
import { trackEvent } from "@/shared/marketing/analytics";
import { marketingFaqs } from "@/shared/marketing/marketing-content";
import {
  formatRupiahCompact,
  getMarketingPlanCards,
  getPlanFeatureComparison,
  plans,
  TRIAL_DURATION_DAYS,
  type BillingCycle,
  type PlanId,
} from "@/shared/billing/plans";

type MarketingPageProps = {
  trialUrl: string;
  whatsappGeneralUrl: string;
  whatsappTrialUrl: string;
  whatsappPricingUrl?: string;
  whatsappPricingUrls?: Record<PlanId, string>;
  instagramUrl?: string;
};

type IconName =
  | "arrow"
  | "bag"
  | "box"
  | "chart"
  | "check"
  | "chevron"
  | "clock"
  | "coffee"
  | "customer"
  | "dashboard"
  | "instagram"
  | "laundry"
  | "menu"
  | "people"
  | "receipt"
  | "restaurant"
  | "shield"
  | "store"
  | "tag"
  | "whatsapp"
  | "x";

const iconPaths: Record<IconName, React.ReactNode> = {
  arrow: (
    <>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  bag: (
    <>
      <path d="M6 8h12l1 12H5L6 8Z" />
      <path d="M9 9V6a3 3 0 0 1 6 0v3" />
    </>
  ),
  box: (
    <>
      <path d="m21 8-9 5-9-5" />
      <path d="m3 8 9-5 9 5v9l-9 5-9-5Z" />
      <path d="M12 13v9" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20H2" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  chevron: <path d="m8 10 4 4 4-4" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  coffee: (
    <>
      <path d="M4 8h13v5a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V8Z" />
      <path d="M17 10h1a3 3 0 0 1 0 6h-2" />
      <path d="M7 4v1M11 3v2" />
    </>
  ),
  customer: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  instagram: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37Z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </>
  ),
  laundry: (
    <>
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <circle cx="12" cy="13" r="5" />
      <path d="M8 6h.01M12 6h4" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  people: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <circle cx="17" cy="9" r="2" />
      <path d="M16 14a5 5 0 0 1 5 5" />
    </>
  ),
  receipt: (
    <>
      <path d="M5 3h14v19l-3-2-4 2-4-2-3 2V3Z" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
  restaurant: (
    <>
      <path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10" />
      <path d="M16 3v18M16 3c4 2 4 8 0 10" />
    </>
  ),
  shield: (
    <>
      <path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10Z" />
      <path d="m9 12 2 2 4-5" />
    </>
  ),
  store: (
    <>
      <path d="M3 10h18l-2-6H5l-2 6Z" />
      <path d="M5 10v10h14V10M9 20v-6h6v6" />
      <path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
    </>
  ),
  tag: (
    <>
      <path d="M20 13 11 22l-9-9V3h10l8 8a1.4 1.4 0 0 1 0 2Z" />
      <circle cx="7" cy="8" r="1.5" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.7A8.5 8.5 0 1 1 20.5 11.5Z" />
      <path d="M8.2 7.5c.2-.5.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.7c.1.3 0 .5-.1.7l-.6.8c-.2.2-.1.4 0 .6.8 1.4 1.8 2.4 3.2 3.1.2.1.4.1.6-.1l.8-1c.2-.2.4-.3.7-.2l1.7.8c.3.1.4.3.4.5 0 .4-.2 1.2-.5 1.6-.5.6-1.3 1-2.2 1-1.2 0-3.2-.7-5.2-2.5C7.2 12.4 6.7 10.3 7 9c.2-.7.7-1.3 1.2-1.5Z" />
    </>
  ),
  x: <path d="m6 6 12 12M18 6 6 18" />,
};

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  if (name === "whatsapp") {
    return <WhatsAppMark size={size} />;
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {iconPaths[name]}
    </svg>
  );
}

const problems = [
  {
    num: "01",
    title: "Produk dicari sambil antrean jalan",
    text: "Kasir butuh pencarian nama atau kode barang yang langsung ketemu, bukan menggulir daftar saat pelanggan menunggu.",
  },
  {
    num: "02",
    title: "Stok habis baru ketahuan di meja kasir",
    text: "Barang paling laris sering mendadak kosong karena stok tidak ikut berkurang otomatis setiap transaksi selesai.",
  },
  {
    num: "03",
    title: "Omzet dihitung ulang dari tumpukan nota",
    text: "Jam tutup toko masih tersita untuk menjumlahkan total harian, catatan pesanan, dan metode pembayaran secara manual.",
  },
  {
    num: "04",
    title: "Pemilik usaha jauh dari angka harian",
    text: "Pemilik gerai perlu tahu performa penjualan dan arus kas tanpa harus terus berdiri di samping kasir.",
  },
];

const benefits = [
  {
    icon: "clock" as const,
    title: "Transaksi lebih cepat",
    text: "Cari produk dengan ketik atau scan barcode, tambahkan catatan per item, lalu selesaikan pembayaran dari satu layar kasir.",
  },
  {
    icon: "box" as const,
    title: "Stok lebih terkendali",
    text: "Tersedia di wazePOS Bisnis untuk memantau jumlah stok, riwayat penyesuaian, dan peringatan stok menipis otomatis.",
  },
  {
    icon: "chart" as const,
    title: "Laporan langsung terbaca",
    text: "Tinjau ringkasan omzet, produk terlaris, jam paling ramai, hingga ekspor Excel tanpa rekap manual.",
  },
  {
    icon: "customer" as const,
    title: "Pelanggan tersimpan rapi",
    text: "Catat pelanggan langsung saat transaksi di kasir untuk melihat riwayat kunjungan dan total belanja.",
  },
  {
    icon: "people" as const,
    title: "Pembagian peran tim jelas",
    text: "Pisahkan akses pemilik usaha, admin gerai, dan kasir agar operasional tetap tertib saat toko ramai.",
  },
  {
    icon: "shield" as const,
    title: "Data terpusat & konsisten",
    text: "Satu sistem web untuk transaksi, katalog, arus kas, dan multi-gerai yang bisa diakses kapan saja.",
  },
];

const featureGroups = [
  {
    id: "cashier",
    num: "01",
    label: "Kasir POS",
    icon: "receipt" as const,
    title: "Proses transaksi selesai dari satu layar yang tenang",
    text: "Dirancang untuk jam ramai: pencarian produk cepat, pintasan keyboard agar kasir lebih cepat, catatan pelanggan, hingga cetak struk thermal 58/80mm.",
    points: [
      { title: "Cari & scan barcode", desc: "Ketik nama produk atau pindai kode barang agar langsung masuk keranjang." },
      { title: "Tunai, QRIS & kartu EDC", desc: "Tunai dan pencatatan manual QRIS tersedia di semua paket; kartu EDC dan catatan per item tersedia di paket Bisnis." },
      { title: "Struk cetak & WhatsApp", desc: "Cetak ke printer thermal atau kirim nota digital ke pelanggan." },
    ],
    flow: ["Pilih produk", "Catat pelanggan", "Bayar", "Struk & riwayat"],
  },
  {
    id: "stock",
    num: "02",
    label: "Stok (Bisnis)",
    icon: "box" as const,
    title: "Stok barang otomatis berkurang setiap transaksi selesai",
    text: "wazePOS Bisnis menjaga stok antar gerai tetap sinkron, lengkap dengan batas peringatan minimum dan riwayat perubahan stok.",
    points: [
      { title: "Potong stok otomatis", desc: "Jumlah stok berkurang saat transaksi selesai dan kembali jika transaksi dibatalkan." },
      { title: "Peringatan stok menipis", desc: "Tandai produk yang menyentuh batas minimum sebelum habis." },
      { title: "Riwayat cek & koreksi stok", desc: "Catat restok, retur, atau barang rusak dengan catatan yang jelas." },
    ],
    flow: ["Atur batas minimum", "Penjualan kasir", "Peringatan restok", "Cek selisih stok"],
  },
  {
    id: "report",
    num: "03",
    label: "Laporan & Arus Kas",
    icon: "chart" as const,
    title: "Tutup buku lebih cepat tanpa membongkar nota",
    text: "Laporan penjualan dasar di layar tersedia di semua paket; sedangkan arus kas, pengeluaran usaha, dan ekspor Excel tersedia di wazePOS Bisnis.",
    points: [
      { title: "Produk terlaris & jam sibuk", desc: "Bantu tentukan stok bahan dan jadwal shift karyawan dari ringkasan penjualan di layar." },
      { title: "Arus kas masuk & keluar (Bisnis)", desc: "Catat belanja bahan, sewa, dan biaya operasional harian secara rapi." },
      { title: "Ekspor Excel siap pakai (Bisnis)", desc: "Unduh laporan sesuai filter tanggal, gerai, dan metode bayar." },
    ],
    flow: ["Filter periode", "Ringkasan omzet", "Cek arus kas", "Ekspor Excel"],
  },
  {
    id: "customer",
    num: "04",
    label: "Pelanggan",
    icon: "customer" as const,
    title: "Kenali pelanggan setia langsung dari riwayat belanja",
    text: "Simpan nomor telepon, catatan kebiasaan pelanggan, dan pantau frekuensi kunjungan agar pelayanan terasa lebih personal.",
    points: [
      { title: "Daftar langsung di kasir", desc: "Tambah pelanggan baru tanpa keluar dari halaman transaksi." },
      { title: "Riwayat kunjungan otomatis", desc: "Total belanja dan jumlah transaksi terhubung ke profil pelanggan." },
      { title: "Pencarian nama & nomor", desc: "Temukan profil pelanggan dalam hitungan detik." },
    ],
    flow: ["Cari / daftar pelanggan", "Transaksi tercatat", "Riwayat kunjungan"],
  },
  {
    id: "team",
    num: "05",
    label: "Tim & Gerai",
    icon: "people" as const,
    title: "Atur peran karyawan dan pantau cabang dalam satu akun",
    text: "Berikan akun kerja terpisah bagi admin dan kasir sehingga setiap transaksi tercatat atas nama petugas yang melayani.",
    points: [
      { title: "Hak akses sesuai peran", desc: "Kasir fokus melayani transaksi; pemilik usaha memegang laporan & pengaturan paket." },
      { title: "Multi-gerai terpusat (Bisnis)", desc: "Pantau hingga 5 gerai dan bandingkan performa antar cabang langsung dari dashboard." },
      { title: "Jejak kasir di setiap struk", desc: "Memudahkan rekap tutup shift dan pengecekan pembatalan transaksi." },
    ],
    flow: ["Buat akun staf", "Atur peran", "Pantau gerai"],
  },
];

const businessTypes = [
  { icon: "store" as const, title: "Toko & Warung", text: "Percepat transaksi harian dan jaga catatan barang tetap rapi tanpa buku tulis." },
  { icon: "coffee" as const, title: "Kedai Kopi", text: "Catat pesanan plus permintaan khusus per item saat antrean jam sibuk." },
  { icon: "restaurant" as const, title: "Restoran & Kafe", text: "Satukan kasir, stok bahan, pengeluaran harian, dan laporan per cabang." },
  { icon: "laundry" as const, title: "Usaha Laundry", text: "Kelola data pelanggan, riwayat pesanan, dan nota digital dengan teratur." },
  { icon: "bag" as const, title: "Minimarket", text: "Pindai barcode lebih cepat dengan pemantauan stok minimum otomatis." },
  { icon: "tag" as const, title: "Usaha Ritel", text: "Siap tumbuh ketika jumlah katalog, kasir, dan lokasi gerai bertambah." },
];

const steps = [
  {
    num: "01",
    title: "Daftar akun gratis",
    text: `Daftar dengan email atau akun Google, isi nama usaha dan gerai pertama, lalu langsung dapat uji coba gratis ${TRIAL_DURATION_DAYS} hari.`,
  },
  {
    num: "02",
    title: "Masukkan kategori & produk",
    text: "Tambahkan kategori dan daftar produk beserta harga jual, harga modal, serta kode barang (SKU) agar siap dijual di kasir.",
  },
  {
    num: "03",
    title: "Mulai terima transaksi",
    text: "Buka halaman kasir dari laptop, tablet, atau HP, cetak struk atau kirim nota lewat WhatsApp, dan pantau omzet harian secara langsung.",
  },
];

const showcaseScreens = [
  {
    id: "Kasir",
    label: "Layar Kasir",
    url: "wazepos.com/pos",
    image: posPreview,
    alt: "Tampilan layar kasir POS wazePOS dengan pencarian produk, daftar produk, dan panel pesanan",
    summary: "Cari produk, catat pelanggan, pilih pembayaran, lalu selesaikan transaksi dari satu layar.",
  },
  {
    id: "Dasbor",
    label: "Dashboard Usaha",
    url: "wazepos.com/dashboard",
    image: dashboardPreview,
    alt: "Tampilan dashboard wazePOS dengan ringkasan omzet, transaksi, stok, dan laporan penjualan",
    summary: "Pantau omzet, jumlah struk, stok menipis, produk terlaris, dan jam ramai secara langsung.",
  },
] as const;

const pricingPlans = getMarketingPlanCards();

const pricingOfferCopy: Record<
  PlanId,
  {
    kicker: string;
    compareSubtitle: string;
  }
> = {
  tumbuh: {
    kicker: "Untuk 1 gerai UMKM",
    compareSubtitle: `${formatRupiahCompact(plans.tumbuh.monthlyPrice)}/bln · ${formatRupiahCompact(plans.tumbuh.annualPrice)}/thn`,
  },
  bisnis: {
    kicker: "Termasuk 1 gerai · bisa tambah s.d. 5 gerai",
    compareSubtitle: `Mulai ${formatRupiahCompact(plans.bisnis.monthlyPrice)}/bln · ${formatRupiahCompact(plans.bisnis.annualPrice)}/thn`,
  },
};
const featureComparison = getPlanFeatureComparison();

const containerClass = "mx-auto w-full max-w-[1228px] px-5 sm:px-6";
const kickerClass =
  "inline-flex items-center gap-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#147554] before:h-[1.5px] before:w-5 before:flex-none before:bg-current before:content-['']";
const kickerLightClass =
  "inline-flex items-center gap-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#7ce4b5] before:h-[1.5px] before:w-5 before:flex-none before:bg-current before:content-['']";

const btnBase =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-transparent font-bold leading-none whitespace-nowrap transition-colors duration-200 focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-[#198760]";
const btnPrimary = `${btnBase} bg-[#073d2f] text-white hover:bg-[#147554]`;
const btnSecondary = `${btnBase} border-[#cdd7d1] bg-white text-[#14201c] hover:border-[#147554] hover:bg-[#f6faf8] hover:text-[#073d2f]`;
const btnLight = `${btnBase} bg-white text-[#073d2f] hover:bg-[#eaf6f0]`;
const btnOutlineLight = `${btnBase} border-white/30 bg-white/8 text-white hover:border-white/55 hover:bg-white/15`;

function TrackedLink({
  href,
  event,
  className,
  children,
  external = false,
}: {
  href: string;
  event: Parameters<typeof trackEvent>[0];
  className: string;
  children: React.ReactNode;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={() => trackEvent(event, { destination: href })}
      {...(external && href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
    >
      {children}
    </a>
  );
}

function scrollToHomeTop(event: React.MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return;
  }
  event.preventDefault();
  if (window.location.hash || window.location.pathname !== "/") {
    window.history.replaceState(null, "", "/");
  }
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
}

const CLOSED_FAQ_PANEL_STYLE = {
  height: 0,
  opacity: 0,
  display: "none",
} as const;

const OPEN_FAQ_ICON_STYLE = {
  transform: "rotate(180deg)",
} as const;

function FaqAccordionItem({
  index,
  question,
  answer,
  isOpen,
  onToggle,
}: {
  index: number;
  question: string;
  answer: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const [initiallyOpen] = useState(isOpen);
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLSpanElement>(null);
  const prevIsOpenRef = useRef(isOpen);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const content = contentRef.current;
    const icon = iconRef.current;
    if (!panel || !content || !icon) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isInitialSync = prevIsOpenRef.current === isOpen;
    prevIsOpenRef.current = isOpen;

    timelineRef.current?.kill();
    timelineRef.current = null;
    gsap.killTweensOf([panel, content, icon]);

    if (isInitialSync || prefersReducedMotion) {
      if (isOpen) {
        gsap.set(panel, { display: "block", height: "auto", opacity: 1 });
        gsap.set(content, { y: 0, opacity: 1 });
        gsap.set(icon, { rotation: 180 });
      } else {
        gsap.set(panel, { display: "none", height: 0, opacity: 0 });
        gsap.set(content, { y: -6, opacity: 0 });
        gsap.set(icon, { rotation: 0 });
      }
      if (!isInitialSync) {
        ScrollTrigger.refresh();
      }
      return;
    }

    if (isOpen) {
      gsap.set(panel, { display: "block" });
      const currentHeight = panel.offsetHeight;
      gsap.set(panel, { height: "auto" });
      const targetHeight = panel.scrollHeight;

      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set(panel, { height: "auto" });
          ScrollTrigger.refresh();
        },
      });
      tl.fromTo(
        panel,
        { height: currentHeight },
        {
          height: targetHeight,
          opacity: 1,
          duration: 0.38,
          ease: "power2.out",
        },
        0,
      )
        .fromTo(
          content,
          { y: -6, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.32,
            ease: "power2.out",
          },
          0.04,
        )
        .to(
          icon,
          {
            rotation: 180,
            duration: 0.34,
            ease: "power2.out",
          },
          0,
        );
      timelineRef.current = tl;
    } else {
      gsap.set(panel, { height: panel.offsetHeight });

      const tl = gsap.timeline({
        onComplete: () => {
          gsap.set(panel, { display: "none" });
          ScrollTrigger.refresh();
        },
      });
      tl.to(
        content,
        {
          y: -4,
          opacity: 0,
          duration: 0.2,
          ease: "power2.in",
        },
        0,
      )
        .to(
          panel,
          {
            height: 0,
            opacity: 0,
            duration: 0.32,
            ease: "power2.inOut",
          },
          0,
        )
        .to(
          icon,
          {
            rotation: 0,
            duration: 0.3,
            ease: "power2.inOut",
          },
          0,
        );
      timelineRef.current = tl;
    }
  }, [isOpen]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const content = contentRef.current;
    const icon = iconRef.current;
    return () => {
      timelineRef.current?.kill();
      timelineRef.current = null;
      gsap.getTweensOf([panel, content, icon]).forEach((tween) => tween.kill());
    };
  }, []);

  return (
    <article className="py-1" data-reveal>
      <h3 className="m-0">
        <button
          id={`faq-question-${index}`}
          type="button"
          className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-[16px] font-extrabold text-[#14201c] transition-colors hover:text-[#147554]"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-controls={`faq-answer-${index}`}
        >
          <span>{question}</span>
          <span
            ref={iconRef}
            style={initiallyOpen ? OPEN_FAQ_ICON_STYLE : undefined}
            className={`grid size-7 shrink-0 place-items-center rounded-full border border-[#dce4df] text-[#147554] transition-colors duration-200 ${
              isOpen ? "bg-[#eaf6f0]" : "bg-[#faf9f5]"
            }`}
            aria-hidden="true"
          >
            <Icon name="chevron" size={16} />
          </span>
        </button>
      </h3>
      <div
        ref={panelRef}
        id={`faq-answer-${index}`}
        style={initiallyOpen ? undefined : CLOSED_FAQ_PANEL_STYLE}
        className="overflow-hidden"
        role="region"
        aria-labelledby={`faq-question-${index}`}
        aria-hidden={!isOpen}
      >
        <div ref={contentRef} className="pb-4 pr-8">
          <p className="m-0 text-sm leading-[1.7] text-[#5a6a62]">{answer}</p>
        </div>
      </div>
    </article>
  );
}

function Brand() {
  return (
    <Link
      href="/"
      onClick={scrollToHomeTop}
      className="inline-flex items-center gap-2.5 rounded-lg text-[20px] font-extrabold tracking-[-0.03em] text-[#14201c] focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-[#198760]"
      aria-label="wazePOS - kembali ke beranda"
    >
      <span className="grid size-8 place-items-center overflow-hidden rounded-[8px] border border-[#dce4df] bg-white shadow-[0_4px_12px_rgba(7,61,47,0.12)]">
        <Image src="/logo.png" alt="" width={32} height={32} priority />
      </span>
      <span>
        waze<span className="text-[#198760]">POS</span>
      </span>
    </Link>
  );
}

export function MarketingPage({
  trialUrl,
  whatsappGeneralUrl,
  whatsappTrialUrl,
  whatsappPricingUrl,
  whatsappPricingUrls,
  instagramUrl = "https://www.instagram.com/wazepos/",
}: MarketingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [heroScreen, setHeroScreen] = useState<"Kasir" | "Dasbor">("Kasir");
  const [activeFeature, setActiveFeature] = useState(featureGroups[0]);
  const [activeShowcase, setActiveShowcase] = useState<string>(showcaseScreens[0].id);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showMobileComparison, setShowMobileComparison] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);

  useMarketingMotion({
    root: pageRef,
    feature: activeFeature.id,
    showcase: activeShowcase,
    comparisonOpen: showMobileComparison,
  });

  useEffect(() => {
    const updateHeader = () => setScrolled(window.scrollY > 12);
    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });
    return () => window.removeEventListener("scroll", updateHeader);
  }, []);

  const closeMenu = () => setMenuOpen(false);
  const currentHeroScreen =
    showcaseScreens.find((item) => item.id === heroScreen) ?? showcaseScreens[0];
  const currentShowcase =
    showcaseScreens.find((item) => item.id === activeShowcase) ?? showcaseScreens[0];

  return (
    <div
      ref={pageRef}
      className="marketing-page overflow-x-clip bg-[#faf9f5] font-sans text-[#14201c]"
    >
      <a
        className="fixed left-4 -top-20 z-[999] rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-[#14201c] shadow-[0_8px_24px_rgba(16,65,48,0.12)] focus:top-3"
        href="#konten"
      >
        Lewati ke konten
      </a>

      {/* =================================================================== */}
      {/* HEADER                                                              */}
      {/* =================================================================== */}
      <header
        className={`fixed inset-x-0 top-0 z-50 h-[72px] border-b backdrop-blur-md transition-colors duration-200 ${
          scrolled
            ? "border-[#e1e6e2] bg-[#faf9f5]/95 shadow-[0_4px_20px_rgba(15,45,34,0.05)]"
            : "border-transparent bg-[#faf9f5]/85"
        }`}
      >
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#198760]/10" aria-hidden="true">
          <div className="site-progress-bar h-full w-full origin-left bg-[#198760] motion-reduce:scale-x-100" />
        </div>

        <div className={`${containerClass} flex h-full items-center justify-between gap-6`}>
          <Brand />

          <nav
            className={`${
              menuOpen
                ? "fixed inset-x-4 top-[82px] z-50 flex flex-col gap-1 rounded-2xl border border-[#e1e6e2] bg-white p-4 shadow-[0_24px_60px_rgba(7,61,47,0.18)]"
                : "hidden"
            } lg:static lg:z-auto lg:flex lg:flex-row lg:items-center lg:gap-7 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
            aria-label="Navigasi utama"
          >
            <Link
              href="/"
              onClick={(event) => {
                closeMenu();
                scrollToHomeTop(event);
              }}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#3c4d46] transition-colors hover:bg-[#f3f2ec] hover:text-[#073d2f] lg:px-0 lg:py-1 lg:hover:bg-transparent lg:hover:text-[#147554]"
            >
              Beranda
            </Link>
            <a
              href="#fitur"
              onClick={closeMenu}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#3c4d46] transition-colors hover:bg-[#f3f2ec] hover:text-[#073d2f] lg:px-0 lg:py-1 lg:hover:bg-transparent lg:hover:text-[#147554]"
            >
              Fitur
            </a>
            <a
              href="#cara-kerja"
              onClick={closeMenu}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#3c4d46] transition-colors hover:bg-[#f3f2ec] hover:text-[#073d2f] lg:px-0 lg:py-1 lg:hover:bg-transparent lg:hover:text-[#147554]"
            >
              Cara Kerja
            </a>
            <a
              href="#harga"
              onClick={() => {
                closeMenu();
                trackEvent("click_pricing");
              }}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#3c4d46] transition-colors hover:bg-[#f3f2ec] hover:text-[#073d2f] lg:px-0 lg:py-1 lg:hover:bg-transparent lg:hover:text-[#147554]"
            >
              Harga
            </a>
            <a
              href="#faq"
              onClick={closeMenu}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#3c4d46] transition-colors hover:bg-[#f3f2ec] hover:text-[#073d2f] lg:px-0 lg:py-1 lg:hover:bg-transparent lg:hover:text-[#147554]"
            >
              FAQ
            </a>

            <div className="mt-3 grid gap-2 border-t border-[#e1e6e2] pt-3 lg:hidden">
              <Link
                href="/login"
                className={`${btnSecondary} min-h-[44px] w-full px-4 text-sm`}
                onClick={closeMenu}
              >
                Masuk
              </Link>
              <TrackedLink
                href={trialUrl}
                event="click_try_free"
                className={`${btnPrimary} min-h-[44px] w-full px-4 text-sm`}
              >
                Uji Coba Gratis <Icon name="arrow" size={16} />
              </TrackedLink>
            </div>
          </nav>

          <button
            className={`${
              menuOpen ? "fixed inset-0 z-40 bg-[#073d2f]/25 backdrop-blur-[2px]" : "hidden"
            } lg:hidden`}
            type="button"
            aria-label="Tutup menu navigasi"
            tabIndex={menuOpen ? 0 : -1}
            onClick={closeMenu}
          />

          <div className="hidden items-center gap-4 lg:flex">
            <Link
              href="/login"
              className="px-2 py-2 text-sm font-bold text-[#14201c] transition-colors hover:text-[#147554]"
            >
              Masuk
            </Link>
            <TrackedLink
              href={trialUrl}
              event="click_try_free"
              className={`${btnPrimary} min-h-[40px] px-4 text-[13px]`}
            >
              Uji Coba Gratis
            </TrackedLink>
          </div>

          <button
            type="button"
            className="grid size-10 cursor-pointer place-items-center rounded-[10px] border border-[#cdd7d1] bg-white text-[#14201c] lg:hidden"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={menuOpen}
          >
            <Icon name={menuOpen ? "x" : "menu"} size={20} />
          </button>
        </div>
      </header>

      <main id="konten">
        {/* ================================================================= */}
        {/* 1. BERANDA (HERO)                                                 */}
        {/* ================================================================= */}
        <section className="relative pt-[112px] pb-0 lg:pt-[132px]" id="beranda">
          <div
            className={`${containerClass} grid items-center gap-10 pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-14 lg:pb-20`}
          >
            <div className="hero-copy min-w-0">
              <span className={kickerClass}>Aplikasi Kasir Web untuk UMKM</span>
              <h1 className="mt-4 mb-5 text-balance font-display text-[38px] font-normal leading-[1.08] tracking-[-0.02em] text-[#14201c] sm:text-[48px] lg:text-[56px]">
                Kasir rapi, <span className="text-[#147554]">tutup buku tanpa drama.</span>
              </h1>
              <p className="m-0 max-w-[52ch] text-[16px] leading-[1.7] text-[#5a6a62] sm:text-[17px]">
                wazePOS menyatukan transaksi kasir, stok barang, arus kas, pelanggan, dan laporan
                harian dalam satu meja kerja — agar Anda tidak lagi membongkar nota satu per satu.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <TrackedLink
                  href={trialUrl}
                  event="click_try_free"
                  className={`${btnPrimary} min-h-[50px] px-6 text-[15px]`}
                >
                  Coba Gratis {TRIAL_DURATION_DAYS} Hari <Icon name="arrow" size={18} />
                </TrackedLink>
                <a
                  href="#demo"
                  className={`${btnSecondary} min-h-[50px] px-6 text-[15px]`}
                  onClick={() => trackEvent("click_demo", { source: "hero" })}
                >
                  <Icon name="dashboard" size={18} /> Lihat Tampilan Aplikasi
                </a>
              </div>

              <ul className="m-0 mt-7 flex list-none flex-wrap gap-x-5 gap-y-2.5 p-0 text-[13px] font-semibold text-[#3c4d46]">
                <li className="inline-flex items-center gap-1.5 [&_svg]:text-[#147554]">
                  <Icon name="check" size={15} /> Jalan langsung di browser
                </li>
                <li className="inline-flex items-center gap-1.5 [&_svg]:text-[#147554]">
                  <Icon name="check" size={15} /> Mendukung struk 58/80mm
                </li>
                <li className="inline-flex items-center gap-1.5 [&_svg]:text-[#147554]">
                  <Icon name="check" size={15} /> Uji coba gratis {TRIAL_DURATION_DAYS} hari
                </li>
              </ul>
            </div>

            <div className="hero-visual min-w-0">
              <div className="overflow-hidden rounded-2xl border border-[#cdd7d1] bg-white shadow-[0_24px_60px_rgba(7,61,47,0.12)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e1e6e2] bg-[#f7f9f7] px-4 py-3">
                  <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tabular-nums text-[#5a6a62]">
                    <span className="size-2 rounded-full bg-[#198760]" aria-hidden="true" />
                    {currentHeroScreen.url}
                  </span>
                  <div
                    className="inline-flex rounded-lg border border-[#dce4df] bg-white p-0.5"
                    role="tablist"
                    aria-label="Pilih tampilan pratinjau"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={heroScreen === "Kasir"}
                      className={`cursor-pointer rounded-md px-3 py-1 text-xs font-bold transition-colors ${
                        heroScreen === "Kasir"
                          ? "bg-[#073d2f] text-white"
                          : "text-[#5a6a62] hover:text-[#14201c]"
                      }`}
                      onClick={() => setHeroScreen("Kasir")}
                    >
                      Kasir
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={heroScreen === "Dasbor"}
                      className={`cursor-pointer rounded-md px-3 py-1 text-xs font-bold transition-colors ${
                        heroScreen === "Dasbor"
                          ? "bg-[#073d2f] text-white"
                          : "text-[#5a6a62] hover:text-[#14201c]"
                      }`}
                      onClick={() => setHeroScreen("Dasbor")}
                    >
                      Dashboard
                    </button>
                  </div>
                </div>
                <div className="bg-[#f3f5f4]">
                  <Image
                    src={currentHeroScreen.image}
                    alt={currentHeroScreen.alt}
                    width={1418}
                    height={802}
                    priority
                    className="h-auto w-full object-cover"
                    sizes="(min-width: 1024px) 52vw, 94vw"
                  />
                </div>
                <div className="flex flex-col gap-1 border-t border-[#e1e6e2] bg-white px-4 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <strong className="shrink-0 font-extrabold text-[#14201c]">
                    {currentHeroScreen.label}
                  </strong>
                  <span className="text-[#5a6a62]">{currentHeroScreen.summary}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Swiss Fact Strip */}
          <div className="border-y border-[#e1e6e2] bg-white">
            <dl className={`${containerClass} m-0 grid divide-y divide-[#e1e6e2] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x`}>
              <div className="py-5 sm:px-5 lg:first:pl-0 lg:last:pr-0">
                <dt className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#147554]">
                  01 · Kasir Cepat
                </dt>
                <dd className="m-0 mt-1.5 text-[13.5px] leading-relaxed text-[#3c4d46]">
                  Cari nama atau barcode, catat pelanggan, dan terima tunai, QRIS (pencatatan manual), atau kartu EDC.
                </dd>
              </div>
              <div className="py-5 sm:px-5 lg:first:pl-0 lg:last:pr-0">
                <dt className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#147554]">
                  02 · Stok Bisnis
                </dt>
                <dd className="m-0 mt-1.5 text-[13.5px] leading-relaxed text-[#3c4d46]">
                  Jumlah stok berkurang otomatis tiap transaksi dengan peringatan batas minimum.
                </dd>
              </div>
              <div className="py-5 sm:px-5 lg:first:pl-0 lg:last:pr-0">
                <dt className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#147554]">
                  03 · Laporan &amp; Kas
                </dt>
                <dd className="m-0 mt-1.5 text-[13.5px] leading-relaxed text-[#3c4d46]">
                  Omzet, pengeluaran, kas bersih, dan ekspor Excel dalam satu layar.
                </dd>
              </div>
              <div className="py-5 sm:px-5 lg:first:pl-0 lg:last:pr-0">
                <dt className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#147554]">
                  04 · Cocok Untuk
                </dt>
                <dd className="m-0 mt-1.5 text-[13.5px] leading-relaxed text-[#3c4d46]">
                  Warung, kedai kopi, restoran, laundry, hingga ritel multi-cabang.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 2. MASALAH OPERASIONAL                                            */}
        {/* ================================================================= */}
        <section className="bg-[#f3f2ec] py-20 lg:py-24">
          <div
            className={`${containerClass} grid items-start gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14`}
          >
            <div className="lg:sticky lg:top-[104px]" data-reveal>
              <span className={kickerClass}>Akar masalah di lapangan</span>
              <h2 className="mt-3.5 mb-4 text-balance font-display text-[32px] font-normal leading-[1.12] tracking-[-0.015em] text-[#14201c] sm:text-[40px]">
                Masalahnya bukan jualan.{" "}
                <span className="text-[#147554]">Masalahnya ingat semua.</span>
              </h2>
              <p className="m-0 max-w-[44ch] text-[15px] leading-[1.7] text-[#5a6a62]">
                Harga berubah, stok menipis, pelanggan minta struk, pemilik usaha butuh angka
                harian. wazePOS merapikan bagian operasional yang biasanya cuma ditahan di kepala.
              </p>
            </div>

            <div
              className="grid overflow-hidden rounded-2xl border border-[#cdd7d1] bg-[#e1e6e2] gap-px sm:grid-cols-2"
              data-reveal
            >
              {problems.map((item) => (
                <article className="bg-white p-6 sm:p-7" key={item.num}>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#147554]">
                    {item.num}
                  </span>
                  <h3 className="mt-3 mb-2 text-[17px] font-extrabold leading-snug text-[#14201c]">
                    {item.title}
                  </h3>
                  <p className="m-0 text-sm leading-relaxed text-[#5a6a62]">{item.text}</p>
                </article>
              ))}
              <div className="flex items-start gap-3.5 bg-[#073d2f] p-6 text-white sm:col-span-2 sm:items-center sm:p-7">
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/12 text-[#7ce4b5]"
                  aria-hidden="true"
                >
                  <Icon name="arrow" size={16} />
                </span>
                <p className="m-0 text-sm leading-relaxed text-[#d7ece2]">
                  Satu alur kerja utuh: pilih produk, terima pembayaran, cetak struk, stok bergerak,
                  dan laporan harian langsung terbaca. Itu janji{" "}
                  <strong className="font-extrabold text-white">wazePOS</strong>.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 3. MANFAAT UTAMA                                                  */}
        {/* ================================================================= */}
        <section className="bg-white py-20 lg:py-24">
          <div className={containerClass}>
            <div className="max-w-[660px]" data-reveal>
              <span className={kickerClass}>Kenapa pemilik usaha pindah</span>
              <h2 className="mt-3.5 mb-3.5 text-balance font-display text-[32px] font-normal leading-[1.12] tracking-[-0.015em] text-[#14201c] sm:text-[40px]">
                Lebih sedikit menebak.{" "}
                <span className="text-[#147554]">Lebih cepat mengambil keputusan.</span>
              </h2>
              <p className="m-0 text-[15px] leading-[1.7] text-[#5a6a62]">
                Setiap bagian dibangun dari kejadian kasir sehari-hari: antrean ramai, stok
                menipis, pelanggan datang, hingga rekap tutup toko.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {benefits.map((item) => (
                <article
                  className="rounded-2xl border border-[#e1e6e2] bg-[#faf9f5] p-6 transition-colors duration-200 hover:border-[#b9cec3] hover:bg-white"
                  key={item.title}
                  data-reveal
                >
                  <span className="grid size-10 place-items-center rounded-xl border border-[#d6e8de] bg-[#eaf6f0] text-[#147554]">
                    <Icon name={item.icon} size={19} />
                  </span>
                  <h3 className="mt-4 mb-2 text-[17px] font-extrabold text-[#14201c]">
                    {item.title}
                  </h3>
                  <p className="m-0 text-sm leading-relaxed text-[#5a6a62]">{item.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 4. FITUR (#fitur)                                                 */}
        {/* ================================================================= */}
        <section className="bg-[#faf9f5] py-20 lg:py-24" id="fitur" data-motion="fitur">
          <div className={containerClass}>
            <div className="max-w-[660px]" data-reveal>
              <span className={kickerClass}>Meja kasir, versi rapi</span>
              <h2 className="mt-3.5 mb-3.5 text-balance font-display text-[32px] font-normal leading-[1.12] tracking-[-0.015em] text-[#14201c] sm:text-[40px]">
                Layar yang tetap tenang{" "}
                <span className="text-[#147554]">ketika toko sedang ramai.</span>
              </h2>
              <p className="m-0 text-[15px] leading-[1.7] text-[#5a6a62]">
                Fokusnya bukan menumpuk tombol, melainkan alur kerja yang membuat transaksi, stok,
                dan laporan tetap terkendali.
              </p>
            </div>

            <div
              className="mt-10 grid overflow-hidden rounded-2xl border border-[#cdd7d1] bg-white shadow-[0_14px_40px_rgba(7,61,47,0.06)] lg:grid-cols-[260px_minmax(0,1fr)]"
              data-reveal
            >
              <div
                className="flex gap-1.5 overflow-x-auto border-b border-[#e1e6e2] bg-[#f7f9f7] p-3 lg:flex-col lg:border-r lg:border-b-0 lg:p-4"
                role="tablist"
                aria-label="Kategori fitur"
              >
                {featureGroups.map((feature) => {
                  const isActive = activeFeature.id === feature.id;
                  return (
                    <button
                      key={feature.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-3 text-left text-[13.5px] font-bold transition-colors ${
                        isActive
                          ? "bg-[#073d2f] text-white shadow-[0_6px_18px_rgba(7,61,47,0.18)]"
                          : "text-[#3c4d46] hover:bg-white hover:text-[#073d2f]"
                      }`}
                      onClick={() => {
                        setActiveFeature(feature);
                        trackEvent("click_feature", { feature: feature.id });
                      }}
                    >
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isActive ? "text-[#7ce4b5]" : "text-[#7a8981]"
                        }`}
                      >
                        {feature.num}
                      </span>
                      <Icon name={feature.icon} size={17} />
                      <span>{feature.label}</span>
                    </button>
                  );
                })}
              </div>

              <div
                className="lp-feature-stage flex flex-col justify-between p-6 sm:p-8 lg:p-10"
                role="tabpanel"
                key={activeFeature.id}
              >
                <div className="panel-swap">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#d6e8de] bg-[#eaf6f0] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#147554]">
                    <Icon name={activeFeature.icon} size={15} />
                    {activeFeature.num} / {activeFeature.label}
                  </span>
                  <h3 className="mt-4 mb-3 text-balance font-display text-[26px] font-normal leading-[1.18] tracking-[-0.015em] text-[#14201c] sm:text-[30px]">
                    {activeFeature.title}
                  </h3>
                  <p className="m-0 max-w-[60ch] text-[15px] leading-[1.7] text-[#5a6a62]">
                    {activeFeature.text}
                  </p>
                </div>

                <ul className="panel-swap m-0 mt-7 grid list-none gap-4 border-y border-[#e1e6e2] py-6 p-0 sm:grid-cols-3">
                  {activeFeature.points.map((point) => (
                    <li key={point.title} className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-[#14201c]">
                        <span
                          className="grid size-5 shrink-0 place-items-center rounded-full bg-[#eaf6f0] text-[#147554]"
                          aria-hidden="true"
                        >
                          <Icon name="check" size={12} />
                        </span>
                        <span>{point.title}</span>
                      </div>
                      <p className="m-0 mt-2 text-[13px] leading-relaxed text-[#5a6a62]">
                        {point.desc}
                      </p>
                    </li>
                  ))}
                </ul>

                <div className="panel-swap mt-6 flex flex-wrap items-center justify-between gap-4">
                  <div
                    className="flex flex-wrap items-center gap-2 font-mono text-xs font-semibold text-[#3c4d46]"
                    aria-label="Alur fitur"
                  >
                    {activeFeature.flow.map((step, index) => (
                      <Fragment key={step}>
                        <span className="rounded-lg border border-[#e1e6e2] bg-[#faf9f5] px-2.5 py-1">
                          {step}
                        </span>
                        {index < activeFeature.flow.length - 1 && (
                          <i className="not-italic text-[#7a8981]" aria-hidden="true">
                            →
                          </i>
                        )}
                      </Fragment>
                    ))}
                  </div>
                  <TrackedLink
                    href={whatsappGeneralUrl}
                    event="click_whatsapp"
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#147554] underline decoration-[#a5ceb9] underline-offset-4 transition-colors hover:text-[#073d2f]"
                    external
                  >
                    Konsultasikan kebutuhan Anda <Icon name="arrow" size={16} />
                  </TrackedLink>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 5. JENIS USAHA                                                    */}
        {/* ================================================================= */}
        <section className="bg-white py-20 lg:py-24">
          <div className={containerClass}>
            <div className="max-w-[660px]" data-reveal>
              <span className={kickerClass}>Dari satu gerai sampai banyak cabang</span>
              <h2 className="mt-3.5 mb-3.5 text-balance font-display text-[32px] font-normal leading-[1.12] tracking-[-0.015em] text-[#14201c] sm:text-[40px]">
                Satu kasir untuk <span className="text-[#147554]">beragam jenis usaha.</span>
              </h2>
              <p className="m-0 text-[15px] leading-[1.7] text-[#5a6a62]">
                Skalanya boleh berbeda, tapi alurnya sama: barang keluar, uang masuk, data rapi.
              </p>
            </div>

            <div
              className="mt-10 grid overflow-hidden rounded-2xl border border-[#e1e6e2] bg-[#e1e6e2] gap-px sm:grid-cols-2 lg:grid-cols-3"
              data-reveal
            >
              {businessTypes.map((item) => (
                <article
                  className="flex items-start gap-4 bg-white p-6 transition-colors hover:bg-[#faf9f5]"
                  key={item.title}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#d6e8de] bg-[#eaf6f0] text-[#147554]">
                    <Icon name={item.icon} size={19} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="m-0 text-[16px] font-extrabold text-[#14201c]">{item.title}</h3>
                    <p className="m-0 mt-1.5 text-sm leading-relaxed text-[#5a6a62]">{item.text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 6. CARA KERJA (#cara-kerja)                                       */}
        {/* ================================================================= */}
        <section
          className="bg-[#073d2f] py-20 text-white lg:py-24"
          id="cara-kerja"
          data-motion="cara-kerja"
        >
          <div className={containerClass}>
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end" data-reveal>
              <div className="max-w-[620px]">
                <span className={kickerLightClass}>Siap pakai dalam hitungan menit</span>
                <h2 className="mt-3.5 mb-3.5 text-balance font-display text-[32px] font-normal leading-[1.12] tracking-[-0.015em] text-white sm:text-[40px]">
                  Mulai berjualan dalam <span className="text-[#7ce4b5]">tiga langkah.</span>
                </h2>
                <p className="m-0 text-[15px] leading-[1.7] text-[#bdd8cc]">
                  Tanpa instalasi rumit. Cukup buka lewat browser di laptop, tablet, atau HP —
                  langsung siap jualan, baik dengan printer struk maupun nota WhatsApp.
                </p>
              </div>
              <TrackedLink
                href={trialUrl}
                event="click_try_free"
                className={`${btnLight} min-h-[50px] px-6 text-[15px]`}
              >
                Coba Gratis {TRIAL_DURATION_DAYS} Hari <Icon name="arrow" size={17} />
              </TrackedLink>
            </div>

            <div className="mt-12 grid gap-6 border-t border-white/15 pt-10 md:grid-cols-3">
              {steps.map((step) => (
                <article
                  className="rounded-2xl border border-white/12 bg-white/5 p-6 sm:p-7"
                  key={step.num}
                  data-reveal
                >
                  <span className="block font-display text-[38px] leading-none text-[#7ce4b5]">
                    {step.num}
                  </span>
                  <h3 className="mt-4 mb-2 text-[18px] font-extrabold text-white">{step.title}</h3>
                  <p className="m-0 text-sm leading-relaxed text-[#bdd8cc]">{step.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 7. PRATINJAU PRODUK (#demo)                                       */}
        {/* ================================================================= */}
        <section className="bg-[#faf9f5] py-20 lg:py-24" id="demo">
          <div className={containerClass}>
            <div className="max-w-[660px]" data-reveal>
              <span className={kickerClass}>Tampilan asli aplikasi</span>
              <h2 className="mt-3.5 mb-0 text-balance font-display text-[32px] font-normal leading-[1.12] tracking-[-0.015em] text-[#14201c] sm:text-[40px]">
                Bukan ilustrasi pajangan.{" "}
                <span className="text-[#147554]">Ini layar kerja sebenarnya.</span>
              </h2>
            </div>

            <div
              className="mt-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"
              data-reveal
            >
              <div
                className="inline-flex rounded-xl border border-[#cdd7d1] bg-white p-1"
                role="tablist"
                aria-label="Pratinjau halaman produk"
              >
                {showcaseScreens.map((screen, index) => (
                  <button
                    key={screen.id}
                    id={`showcase-tab-${index}`}
                    type="button"
                    role="tab"
                    aria-selected={activeShowcase === screen.id}
                    aria-controls="showcase-panel"
                    className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
                      activeShowcase === screen.id
                        ? "bg-[#073d2f] text-white"
                        : "text-[#5a6a62] hover:text-[#14201c]"
                    }`}
                    onClick={() => {
                      setActiveShowcase(screen.id);
                      trackEvent("click_demo", { screen: screen.id });
                    }}
                  >
                    {screen.label}
                  </button>
                ))}
              </div>
              <p className="m-0 max-w-[48ch] text-sm leading-relaxed text-[#5a6a62]">
                {currentShowcase.summary}
              </p>
            </div>

            <div
              id="showcase-panel"
              role="tabpanel"
              aria-labelledby={`showcase-tab-${showcaseScreens.findIndex((s) => s.id === activeShowcase)}`}
              className="showcase-frame mt-6 overflow-hidden rounded-2xl border border-[#cdd7d1] bg-white shadow-[0_24px_60px_rgba(7,61,47,0.1)]"
              data-reveal
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#e1e6e2] bg-[#f7f9f7] px-4 py-3">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tabular-nums text-[#5a6a62]">
                  <span className="size-2 rounded-full bg-[#198760]" aria-hidden="true" />
                  {currentShowcase.url}
                </span>
                <span className="font-mono text-[11px] font-bold tracking-[0.08em] text-[#7a8981]">
                  PRATINJAU PRODUK
                </span>
              </div>
              <div className="product-shot bg-[#f3f5f4]" key={currentShowcase.id}>
                <Image
                  src={currentShowcase.image}
                  alt={currentShowcase.alt}
                  width={1418}
                  height={802}
                  className="h-auto w-full object-cover"
                  sizes="(min-width: 1180px) 1140px, 94vw"
                />
              </div>
              <div className="flex flex-col gap-1 border-t border-[#e1e6e2] bg-white px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                <strong className="font-extrabold text-[#14201c]">{currentShowcase.label}</strong>
                <span className="text-[#5a6a62]">{currentShowcase.summary}</span>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 8. HARGA (#harga)                                                 */}
        {/* ================================================================= */}
        <section className="bg-[#f3f2ec] py-20 lg:py-24" id="harga" data-motion="harga">
          <div className={containerClass}>
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end" data-reveal>
              <div className="max-w-[660px]">
                <span className={kickerClass}>Harga terbuka &amp; transparan</span>
                <h2 className="mt-3.5 mb-3.5 text-balance font-display text-[32px] font-normal leading-[1.12] tracking-[-0.015em] text-[#14201c] sm:text-[40px]">
                  Dua paket. <span className="text-[#147554]">Sesuai skala usaha Anda.</span>
                </h2>
                <p className="m-0 text-[15px] leading-[1.7] text-[#5a6a62]">
                  wazePOS Tumbuh untuk satu gerai lengkap dengan laporan penjualan dasar &amp; QRIS
                  pencatatan manual. wazePOS Bisnis untuk multi-gerai (maks. 5 gerai), arus kas
                  langsung tercatat, manajemen stok, kartu EDC, catatan item, dan ekspor Excel.
                </p>
              </div>

              <div
                role="group"
                aria-label="Pilih siklus penagihan harga"
                className="inline-flex shrink-0 rounded-xl border border-[#cdd7d1] bg-white p-1 shadow-[0_6px_18px_rgba(7,61,47,0.05)]"
              >
                <button
                  type="button"
                  aria-pressed={billingCycle === "monthly"}
                  onClick={() => {
                    setBillingCycle("monthly");
                    trackEvent("click_pricing", { cycle: "monthly" });
                  }}
                  className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-extrabold transition-colors ${
                    billingCycle === "monthly"
                      ? "bg-[#073d2f] text-white"
                      : "text-[#5a6a62] hover:text-[#14201c]"
                  }`}
                >
                  Bulanan
                </button>
                <button
                  type="button"
                  aria-pressed={billingCycle === "yearly"}
                  onClick={() => {
                    setBillingCycle("yearly");
                    trackEvent("click_pricing", { cycle: "yearly" });
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold transition-colors ${
                    billingCycle === "yearly"
                      ? "bg-[#073d2f] text-white"
                      : "text-[#5a6a62] hover:text-[#14201c]"
                  }`}
                >
                  <span>Tahunan</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      billingCycle === "yearly"
                        ? "bg-[#7ce4b5]/20 text-[#7ce4b5]"
                        : "bg-[#eaf6f0] text-[#147554]"
                    }`}
                  >
                    Hemat 2 bln
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              {pricingPlans.map((plan) => {
                const offer = pricingOfferCopy[plan.id];
                const featured = plan.popular;
                const displayPrice =
                  billingCycle === "monthly" ? plan.monthlyPrice : plan.annualPrice;
                const cycleUnit = billingCycle === "monthly" ? "/bulan" : "/tahun";
                const alternateNote =
                  billingCycle === "monthly"
                    ? `Atau ${plan.annualPrice}/tahun (hemat 2 bulan)`
                    : `Atau ${plan.monthlyPrice}/bulan`;
                const planTrialHref = trialUrl.includes("?")
                  ? `${trialUrl}&plan=${plan.id}`
                  : `${trialUrl}?plan=${plan.id}`;
                return (
                  <article
                    key={plan.id}
                    data-reveal
                    className={`flex flex-col justify-between rounded-2xl border p-7 sm:p-8 ${
                      featured
                        ? "border-[#0b4f3c] bg-[#073d2f] text-white shadow-[0_24px_60px_rgba(7,61,47,0.22)]"
                        : "border-[#cdd7d1] bg-white text-[#14201c] shadow-[0_10px_30px_rgba(7,61,47,0.05)]"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <span
                            className={`font-mono text-[11px] font-bold uppercase tracking-[0.12em] ${
                              featured ? "text-[#7ce4b5]" : "text-[#147554]"
                            }`}
                          >
                            {offer.kicker}
                          </span>
                          <h3
                            className={`mt-2 mb-0 font-display text-[28px] font-normal leading-tight ${
                              featured ? "text-white" : "text-[#14201c]"
                            }`}
                          >
                            {plan.name}
                          </h3>
                        </div>
                        {featured && (
                          <span className="shrink-0 rounded-full border border-[#7ce4b5]/30 bg-[#7ce4b5]/15 px-3 py-1 text-xs font-bold text-[#7ce4b5]">
                            Paling Populer
                          </span>
                        )}
                      </div>

                      <p
                        className={`m-0 mt-3 text-sm leading-relaxed ${
                          featured ? "text-[#bdd8cc]" : "text-[#5a6a62]"
                        }`}
                      >
                        {plan.description}
                      </p>

                      <div
                        className={`mt-6 border-y py-5 ${
                          featured ? "border-white/15" : "border-[#e1e6e2]"
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          <strong
                            className={`text-[32px] font-extrabold leading-none tracking-[-0.03em] tabular-nums ${
                              featured ? "text-white" : "text-[#14201c]"
                            }`}
                          >
                            {displayPrice}
                          </strong>
                          <span
                            className={`text-sm font-semibold ${
                              featured ? "text-[#bdd8cc]" : "text-[#5a6a62]"
                            }`}
                          >
                            {cycleUnit}
                            {plan.id === "bisnis" ? " · 1 gerai" : ""}
                          </span>
                        </div>
                        <p
                          className={`m-0 mt-2 text-[13px] font-semibold ${
                            featured ? "text-[#7ce4b5]" : "text-[#147554]"
                          }`}
                        >
                          {alternateNote} · Uji coba gratis {TRIAL_DURATION_DAYS} hari
                        </p>
                        {plan.extraOutletNote && (
                          <p
                            className={`m-0 mt-2 rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                              featured
                                ? "border-white/15 bg-white/8 text-[#d7ece2]"
                                : "border-[#e1e6e2] bg-[#faf9f5] text-[#3c4d46]"
                            }`}
                          >
                            {plan.extraOutletNote}
                          </p>
                        )}
                      </div>

                      <ul className="m-0 my-6 grid list-none gap-3 p-0">
                        {plan.features.map((feature) => (
                          <li
                            key={feature}
                            className={`flex items-start gap-2.5 text-sm leading-relaxed ${
                              featured ? "text-[#d7ece2]" : "text-[#3c4d46]"
                            }`}
                          >
                            <span
                              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${
                                featured
                                  ? "bg-[#7ce4b5]/18 text-[#7ce4b5]"
                                  : "bg-[#eaf6f0] text-[#147554]"
                              }`}
                              aria-hidden="true"
                            >
                              <Icon name="check" size={12} />
                            </span>
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2.5">
                      <TrackedLink
                        href={planTrialHref}
                        event="click_try_free"
                        className={`${
                          featured ? btnLight : btnPrimary
                        } min-h-[50px] w-full px-6 text-[15px]`}
                      >
                        Uji Coba Gratis {TRIAL_DURATION_DAYS} Hari <Icon name="arrow" size={16} />
                      </TrackedLink>
                      <TrackedLink
                        href={whatsappPricingUrls?.[plan.id] ?? whatsappGeneralUrl}
                        event="click_whatsapp"
                        className={`inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-bold transition-colors ${
                          featured
                            ? "text-[#bdd8cc] hover:text-white"
                            : "text-[#5a6a62] hover:text-[#147554]"
                        }`}
                        external
                      >
                        <Icon name="whatsapp" size={15} /> Konsultasi {plan.name} via WhatsApp
                      </TrackedLink>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Comparison Table */}
            <div
              className="mt-10 overflow-hidden rounded-2xl border border-[#cdd7d1] bg-white"
              data-reveal
            >
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e1e6e2] bg-[#f7f9f7] px-5 py-6 sm:px-7">
                <div>
                  <span className={kickerClass}>Perbandingan detail</span>
                  <h3 className="mt-2 mb-0 font-display text-[22px] font-normal text-[#14201c]">
                    Pilih fitur sesuai skala usaha Anda.
                  </h3>
                </div>
                <p className="m-0 max-w-[44ch] text-sm leading-relaxed text-[#5a6a62]">
                  Semua paket mendapat masa uji coba gratis {TRIAL_DURATION_DAYS} hari agar tim Anda
                  bisa mencoba langsung alur kasir sebelum berlangganan.
                </p>
              </div>

              <button
                type="button"
                className="flex w-full cursor-pointer items-center justify-between border-t border-[#e1e6e2] bg-white px-5 py-4 text-sm font-bold text-[#14201c] md:hidden"
                aria-expanded={showMobileComparison}
                aria-controls="pricing-comparison-body"
                onClick={() => {
                  const nextValue = !showMobileComparison;
                  setShowMobileComparison(nextValue);
                  trackEvent("click_pricing", {
                    action: "toggle_comparison",
                    expanded: nextValue,
                  });
                }}
              >
                <span>
                  {showMobileComparison ? "Tutup Perbandingan Fitur" : "Lihat Perbandingan Fitur"}
                </span>
                <span
                  className={`transition-transform duration-200 ${
                    showMobileComparison ? "rotate-180" : ""
                  }`}
                >
                  <Icon name="chevron" size={18} />
                </span>
              </button>

              <div
                id="pricing-comparison-body"
                className={showMobileComparison ? "block" : "hidden md:block"}
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#e1e6e2] bg-[#faf9f5] text-left">
                        <th scope="col" className="px-6 py-4 font-extrabold text-[#14201c]">
                          Fitur
                        </th>
                        <th
                          scope="col"
                          className="w-[190px] px-5 py-4 text-center font-extrabold text-[#14201c]"
                        >
                          Tumbuh
                          <small className="mt-1 block font-mono text-[11px] font-semibold text-[#5a6a62]">
                            {pricingOfferCopy.tumbuh.compareSubtitle}
                          </small>
                        </th>
                        <th
                          scope="col"
                          className="w-[190px] bg-[#eaf6f0]/70 px-5 py-4 text-center font-extrabold text-[#073d2f]"
                        >
                          Bisnis
                          <small className="mt-1 block font-mono text-[11px] font-semibold text-[#147554]">
                            {pricingOfferCopy.bisnis.compareSubtitle}
                          </small>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {featureComparison.map((group) => (
                        <Fragment key={group.category}>
                          <tr className="border-b border-[#e1e6e2] bg-[#f7f9f7]">
                            <th
                              colSpan={3}
                              scope="colgroup"
                              className="px-6 py-2.5 text-left font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#5a6a62]"
                            >
                              {group.category}
                            </th>
                          </tr>
                          {group.items.map((item) => (
                            <tr className="border-b border-[#eef2ef] last:border-b-0" key={item.name}>
                              <th scope="row" className="px-6 py-3.5 text-left font-semibold text-[#14201c]">
                                {item.name}
                              </th>
                              <td
                                className="px-5 py-3.5 text-center"
                                aria-label={
                                  item.values?.tumbuh ??
                                  (item.availability.tumbuh ? "Termasuk" : "Tidak tersedia")
                                }
                              >
                                {item.availability.tumbuh ? (
                                  <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#147554]">
                                    <Icon name="check" size={15} /> {item.values?.tumbuh ?? "Termasuk"}
                                  </span>
                                ) : item.values?.tumbuh ? (
                                  <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#5a6a62]">
                                    {item.values.tumbuh}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[13px] text-[#9ba7a0]">
                                    <Icon name="x" size={14} /> —
                                  </span>
                                )}
                              </td>
                              <td
                                className="bg-[#eaf6f0]/40 px-5 py-3.5 text-center"
                                aria-label={
                                  item.values?.bisnis ??
                                  (item.availability.bisnis ? "Termasuk" : "Tidak tersedia")
                                }
                              >
                                {item.availability.bisnis ? (
                                  <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#147554]">
                                    <Icon name="check" size={15} /> {item.values?.bisnis ?? "Termasuk"}
                                  </span>
                                ) : item.values?.bisnis ? (
                                  <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#5a6a62]">
                                    {item.values.bisnis}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[13px] text-[#9ba7a0]">
                                    <Icon name="x" size={14} /> —
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <p
              className="m-0 mt-6 flex items-start gap-2.5 text-[13px] leading-relaxed text-[#5a6a62] [&_svg]:mt-0.5 [&_svg]:text-[#147554]"
              data-reveal
            >
              <Icon name="shield" size={16} />
              <span>
                Semua akun baru mendapatkan uji coba gratis {TRIAL_DURATION_DAYS} hari kalender.
                Setelah uji coba berakhir, data tetap bisa dilihat dan transaksi baru dikunci sampai
                paket diaktifkan.
              </span>
            </p>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 9. FAQ (#faq)                                                     */}
        {/* ================================================================= */}
        <section className="bg-white py-20 lg:py-24" id="faq" data-motion="faq">
          <div
            className={`${containerClass} grid items-start gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14`}
          >
            <div className="lg:sticky lg:top-[104px]" data-reveal>
              <span className={kickerClass}>Pertanyaan umum</span>
              <h2 className="mt-3.5 mb-3.5 text-balance font-display text-[32px] font-normal leading-[1.12] tracking-[-0.015em] text-[#14201c] sm:text-[40px]">
                Temukan jawaban yang <span className="text-[#147554]">Anda perlukan.</span>
              </h2>
              <p className="m-0 mb-5 text-[15px] leading-[1.7] text-[#5a6a62]">
                Masih bingung pilih paket, cara pakai di perangkat Anda, atau kecocokan printer
                struk?
              </p>
              <TrackedLink
                href={whatsappGeneralUrl}
                event="click_whatsapp"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#147554] underline decoration-[#a5ceb9] underline-offset-4 transition-colors hover:text-[#073d2f]"
                external
              >
                Hubungi tim kami via WhatsApp <Icon name="arrow" size={16} />
              </TrackedLink>
            </div>

            <div className="divide-y divide-[#e1e6e2] border-y border-[#e1e6e2]">
              {marketingFaqs.map((faq, index) => (
                <FaqAccordionItem
                  key={faq.question}
                  index={index}
                  question={faq.question}
                  answer={faq.answer}
                  isOpen={openFaq === index}
                  onToggle={() => setOpenFaq(openFaq === index ? null : index)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* FINAL CTA                                                         */}
        {/* ================================================================= */}
        <section className="bg-[linear-gradient(135deg,#073d2f_0%,#0b4f3c_55%,#147554_100%)] py-11 text-white lg:py-13">
          <div
            className={`${containerClass} flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center`}
            data-reveal
          >
            <div>
              <h2 className="m-0 text-balance font-display text-[26px] font-normal leading-[1.15] tracking-[-0.015em] text-white sm:text-[32px]">
                Mulai pakai wazePOS hari ini.
              </h2>
              <p className="m-0 mt-2 text-sm text-[#cfe5db]">
                Gratis uji coba {TRIAL_DURATION_DAYS} hari · langsung jalan di browser.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
              <TrackedLink
                href={trialUrl}
                event="click_try_free"
                className={`${btnLight} min-h-[46px] px-5 text-sm`}
              >
                Uji Coba Gratis {TRIAL_DURATION_DAYS} Hari <Icon name="arrow" size={16} />
              </TrackedLink>
              <TrackedLink
                href={whatsappTrialUrl}
                event="click_whatsapp"
                className={`${btnOutlineLight} min-h-[46px] px-5 text-sm`}
                external
              >
                <Icon name="whatsapp" size={17} /> WhatsApp
              </TrackedLink>
            </div>
          </div>
        </section>
      </main>

      {/* =================================================================== */}
      {/* FOOTER                                                              */}
      {/* =================================================================== */}
      <footer className="border-t border-[#e1e6e2] bg-[#faf9f5] py-8 text-sm text-[#5a6a62]">
        <div className={containerClass}>
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Brand />
              <span className="hidden text-[#cdd7d1] sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-[#64756d]">Kasir web untuk UMKM</span>
            </div>
            <nav aria-label="Navigasi footer" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[#3c4d46]">
              <a href="#fitur" className="transition-colors hover:text-[#147554]">
                Fitur
              </a>
              <a href="#harga" className="transition-colors hover:text-[#147554]">
                Harga
              </a>
              <a href="#faq" className="transition-colors hover:text-[#147554]">
                FAQ
              </a>
              <Link href="/privacy" className="transition-colors hover:text-[#147554]">
                Privasi
              </Link>
              <Link href="/login" className="transition-colors hover:text-[#147554]">
                Masuk
              </Link>
              <TrackedLink
                href={whatsappGeneralUrl}
                event="click_whatsapp"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[#147554]"
                external
              >
                <Icon name="whatsapp" size={14} />
                <span>WhatsApp</span>
              </TrackedLink>
              {instagramUrl && (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer me"
                  aria-label="Instagram resmi wazePOS (@wazepos)"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#147554]"
                >
                  <Icon name="instagram" size={14} />
                  <span>Instagram</span>
                </a>
              )}
            </nav>
          </div>
          <div className="mt-5 flex flex-col justify-between gap-1 border-t border-[#e8edea] pt-4 text-xs text-[#7a8981] sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} wazePOS</span>
            <span>wazepos.com</span>
          </div>
        </div>
      </footer>

      <FloatingWhatsAppButton
        generalUrl={whatsappGeneralUrl}
        trialUrl={whatsappTrialUrl}
        pricingUrl={whatsappPricingUrl ?? whatsappPricingUrls?.tumbuh ?? whatsappGeneralUrl}
        hidden={menuOpen}
      />
    </div>
  );
}
