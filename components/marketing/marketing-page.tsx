"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import dashboardPreview from "@/docs/images/dashboard.webp";
import posPreview from "@/docs/images/pos.webp";
import { useMarketingMotion } from "@/components/marketing/use-marketing-motion";
import { trackEvent } from "@/shared/marketing/analytics";
import { marketingFaqs } from "@/shared/marketing/marketing-content";
import {
  getMarketingPlanCards,
  getPlanFeatureComparison,
  type PlanId,
} from "@/shared/billing/plans";
import "./marketing-landing.css";

type MarketingPageProps = {
  trialUrl: string;
  whatsappGeneralUrl: string;
  whatsappTrialUrl: string;
  whatsappPricingUrls?: Record<PlanId, string>;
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
    >
      {iconPaths[name]}
    </svg>
  );
}

const problems = [
  {
    num: "01",
    title: "Produk dicari sambil antrean jalan",
    text: "Kasir butuh pencarian nama atau scan SKU yang langsung ketemu, bukan menggulir daftar saat pelanggan menunggu.",
  },
  {
    num: "02",
    title: "Stok habis baru ketahuan di meja kasir",
    text: "Barang paling laris sering mendadak kosong karena stok tidak ikut berkurang otomatis setiap transaksi selesai.",
  },
  {
    num: "03",
    title: "Omzet dihitung ulang dari tumpukan nota",
    text: "Jam tutup toko masih tersita untuk menjumlahkan total harian, diskon, dan metode pembayaran secara manual.",
  },
  {
    num: "04",
    title: "Owner jauh dari angka operasional harian",
    text: "Pemilik gerai perlu tahu performa penjualan dan arus kas tanpa harus terus berdiri di samping kasir.",
  },
];

const benefits = [
  {
    icon: "clock" as const,
    title: "Transaksi lebih cepat",
    text: "Cari produk dengan ketik atau barcode, terapkan diskon, dan selesaikan pembayaran dari satu terminal.",
  },
  {
    icon: "box" as const,
    title: "Stok lebih terkendali",
    text: "Tersedia di wazePOS Bisnis untuk memantau qty, riwayat koreksi, dan peringatan stok menipis otomatis.",
  },
  {
    icon: "chart" as const,
    title: "Laporan langsung terbaca",
    text: "Tinjau ringkasan omzet, produk terlaris, jam paling ramai, hingga ekspor Excel tanpa rekap manual.",
  },
  {
    icon: "customer" as const,
    title: "Pelanggan tersimpan rapi",
    text: "Lampirkan member langsung saat transaksi di kasir untuk melihat riwayat kunjungan dan total belanja.",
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
    text: "Dirancang untuk jam ramai: pencarian produk cepat, pintasan keyboard (F2/F9), lampiran member, hingga cetak struk thermal 58/80mm.",
    points: [
      { title: "Cari & pindai SKU", desc: "Ketik nama produk atau scan barcode langsung masuk keranjang." },
      { title: "Tunai & kartu EDC", desc: "Hitung uang pas, kembalian, hingga catatan permintaan per item." },
      { title: "Struk cetak & WhatsApp", desc: "Cetak ke printer thermal atau kirim nota digital ke pelanggan." },
    ],
    flow: ["Pilih produk", "Lampirkan member", "Bayar", "Struk & riwayat"],
  },
  {
    id: "stock",
    num: "02",
    label: "Stok (Bisnis)",
    icon: "box" as const,
    title: "Persediaan bergerak otomatis setiap struk tercetak",
    text: "wazePOS Bisnis menjaga stok antar gerai tetap sinkron, lengkap dengan batas peringatan minimum dan audit perubahan stok.",
    points: [
      { title: "Potong stok otomatis", desc: "Qty berkurang saat transaksi selesai dan kembali jika void." },
      { title: "Peringatan stok menipis", desc: "Tandai produk yang menyentuh batas minimum sebelum habis." },
      { title: "Riwayat opname & koreksi", desc: "Catat restok, retur, atau barang rusak dengan catatan jelas." },
    ],
    flow: ["Set batas minimum", "Penjualan kasir", "Peringatan restok", "Audit opname"],
  },
  {
    id: "report",
    num: "03",
    label: "Laporan & Arus Kas",
    icon: "chart" as const,
    title: "Tutup buku lebih cepat tanpa membongkar nota",
    text: "Owner langsung melihat omzet, pengeluaran warung, kas bersih, produk terlaris, dan jam ramai berdasarkan periode maupun gerai.",
    points: [
      { title: "Arus kas masuk & keluar", desc: "Catat belanja bahan, sewa, dan biaya operasional harian." },
      { title: "Produk terlaris & jam sibuk", desc: "Bantu tentukan stok bahan dan jadwal shift karyawan." },
      { title: "Ekspor Excel siap pakai", desc: "Unduh laporan sesuai filter tanggal, gerai, dan metode bayar." },
    ],
    flow: ["Filter periode", "Ringkasan omzet", "Cek arus kas", "Ekspor Excel"],
  },
  {
    id: "customer",
    num: "04",
    label: "Pelanggan",
    icon: "customer" as const,
    title: "Kenali pelanggan setia langsung dari riwayat belanja",
    text: "Simpan nomor telepon, catatan preferensi, dan pantau frekuensi kunjungan agar pelayanan terasa lebih personal.",
    points: [
      { title: "Daftar langsung di kasir", desc: "Tambah member baru tanpa keluar dari halaman transaksi." },
      { title: "Histori kunjungan otomatis", desc: "Total belanja dan jumlah transaksi terhubung ke profil member." },
      { title: "Pencarian nama & nomor", desc: "Temukan profil pelanggan dalam hitungan detik." },
    ],
    flow: ["Cari / daftar member", "Transaksi tercatat", "Riwayat kunjungan"],
  },
  {
    id: "team",
    num: "05",
    label: "Tim & Gerai",
    icon: "people" as const,
    title: "Atur peran karyawan dan pantau cabang dalam satu akun",
    text: "Berikan akun kerja terpisah bagi admin dan kasir sehingga setiap transaksi tercatat atas nama petugas yang melayani.",
    points: [
      { title: "Hak akses sesuai peran", desc: "Kasir fokus melayani transaksi; owner memegang laporan & paket." },
      { title: "Multi-gerai terpusat", desc: "Bandingkan performa antar cabang langsung dari dashboard." },
      { title: "Jejak kasir di setiap struk", desc: "Memudahkan rekonsiliasi shift dan audit pembatalan." },
    ],
    flow: ["Undang staf", "Atur peran", "Pantau gerai"],
  },
];

const businessTypes = [
  { icon: "store" as const, title: "Toko & Warung", text: "Percepat transaksi harian dan jaga catatan barang tetap rapi tanpa buku tulis." },
  { icon: "coffee" as const, title: "Kedai Kopi", text: "Catat pesanan plus permintaan khusus per item saat antrean jam sibuk." },
  { icon: "restaurant" as const, title: "Restoran & Kafe", text: "Satukan kasir, stok bahan, pengeluaran harian, dan laporan per cabang." },
  { icon: "laundry" as const, title: "Usaha Laundry", text: "Kelola data pelanggan, riwayat order, dan nota digital dengan teratur." },
  { icon: "bag" as const, title: "Minimarket", text: "Pindai SKU lebih cepat dengan pemantauan stok minimum otomatis." },
  { icon: "tag" as const, title: "Usaha Ritel", text: "Siap tumbuh ketika jumlah katalog, kasir, dan lokasi gerai bertambah." },
];

const steps = [
  {
    num: "01",
    title: "Daftar akun gratis",
    text: "Buat akun dan nama usaha dalam beberapa menit tanpa perlu instalasi perangkat khusus.",
  },
  {
    num: "02",
    title: "Masukkan kategori & produk",
    text: "Atur harga jual, modal, SKU, serta informasi gerai dan format struk usaha Anda.",
  },
  {
    num: "03",
    title: "Mulai terima transaksi",
    text: "Buka terminal kasir dari browser laptop atau tablet, cetak struk, dan pantau omzet realtime.",
  },
];

const showcaseScreens = [
  {
    id: "Kasir",
    label: "Terminal Kasir",
    url: "app.wazepos.id/pos",
    image: posPreview,
    alt: "Tampilan terminal kasir POS wazePOS dengan pencarian produk, daftar produk, dan panel pesanan",
    summary: "Cari produk, lampirkan member, pilih pembayaran, lalu selesaikan transaksi dari satu layar.",
  },
  {
    id: "Dasbor",
    label: "Dashboard Owner",
    url: "app.wazepos.id/dashboard",
    image: dashboardPreview,
    alt: "Tampilan dashboard wazePOS dengan ringkasan omzet, transaksi, stok, dan insight penjualan",
    summary: "Pantau omzet, jumlah struk, stok menipis, produk terlaris, dan jam ramai secara langsung.",
  },
] as const;

const pricingPlans = getMarketingPlanCards();

const pricingOfferCopy: Record<
  PlanId,
  {
    kicker: string;
    headline: string;
    note: string;
    cta: string;
    compareSubtitle: string;
  }
> = {
  tumbuh: {
    kicker: "Untuk 1 gerai UMKM",
    headline: "Harga Spesial UMKM",
    note: "Gratis uji coba 7 hari & konsultasi — tanya promo terbaru via WhatsApp",
    cta: "Tanya Harga wazePOS Tumbuh",
    compareSubtitle: "1 Gerai · UMKM",
  },
  bisnis: {
    kicker: "Untuk usaha berkembang",
    headline: "Penawaran Khusus Bisnis",
    note: "Termasuk pendampingan setup & harga terbaik untuk multi-gerai",
    cta: "Dapatkan Penawaran Bisnis",
    compareSubtitle: "Hingga 5 Gerai",
  },
};
const featureComparison = getPlanFeatureComparison();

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

function Brand() {
  return (
    <a href="#beranda" className="lp-brand" aria-label="wazePOS - kembali ke beranda">
      <span className="lp-brand-mark">
        <Image src="/logo.png" alt="" width={32} height={32} priority />
      </span>
      <span>
        waze<span className="lp-brand-accent">POS</span>
      </span>
    </a>
  );
}

export function MarketingPage({
  trialUrl,
  whatsappGeneralUrl,
  whatsappTrialUrl,
  whatsappPricingUrls,
}: MarketingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [heroScreen, setHeroScreen] = useState<"Kasir" | "Dasbor">("Kasir");
  const [activeFeature, setActiveFeature] = useState(featureGroups[0]);
  const [activeShowcase, setActiveShowcase] = useState<string>(showcaseScreens[0].id);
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
    <div ref={pageRef} className="marketing-page lp-root">
      <a className="skip-link" href="#konten">
        Lewati ke konten
      </a>

      {/* =================================================================== */}
      {/* HEADER                                                              */}
      {/* =================================================================== */}
      <header className={scrolled ? "lp-header is-scrolled" : "lp-header"}>
        <div className="lp-header-progress" aria-hidden="true">
          <div className="site-progress-bar lp-header-progress-bar" />
        </div>
        <div className="lp-container lp-nav-wrap">
          <Brand />

          <nav className={menuOpen ? "lp-nav is-open" : "lp-nav"} aria-label="Navigasi utama">
            <a href="#beranda" onClick={closeMenu}>
              Beranda
            </a>
            <a href="#fitur" onClick={closeMenu}>
              Fitur
            </a>
            <a href="#cara-kerja" onClick={closeMenu}>
              Cara Kerja
            </a>
            <a
              href="#harga"
              onClick={() => {
                closeMenu();
                trackEvent("click_pricing");
              }}
            >
              Harga
            </a>
            <a href="#faq" onClick={closeMenu}>
              FAQ
            </a>

            <div className="lp-nav-mobile-actions">
              <Link href="/login" className="lp-btn lp-btn--secondary lp-btn--full" onClick={closeMenu}>
                Masuk
              </Link>
              <TrackedLink
                href={trialUrl}
                event="click_try_free"
                className="lp-btn lp-btn--primary lp-btn--full"
              >
                Uji Coba Gratis <Icon name="arrow" size={16} />
              </TrackedLink>
            </div>
          </nav>

          <button
            className={menuOpen ? "lp-menu-backdrop is-open" : "lp-menu-backdrop"}
            type="button"
            aria-label="Tutup menu navigasi"
            tabIndex={menuOpen ? 0 : -1}
            onClick={closeMenu}
          />

          <div className="lp-nav-actions">
            <Link href="/login" className="lp-nav-login">
              Masuk
            </Link>
            <TrackedLink
              href={trialUrl}
              event="click_try_free"
              className="lp-btn lp-btn--primary lp-btn--sm"
            >
              Uji Coba Gratis
            </TrackedLink>
          </div>

          <button
            type="button"
            className="lp-menu-btn"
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
        <section className="lp-hero" id="beranda">
          <div className="lp-container lp-hero-grid">
            <div className="hero-copy lp-hero-copy">
              <span className="lp-kicker">Aplikasi Kasir Web untuk UMKM</span>
              <h1 className="lp-display lp-hero-title">
                Kasir rapi, <span>tutup buku tanpa drama.</span>
              </h1>
              <p className="lp-hero-lede">
                wazePOS menyatukan transaksi kasir, stok barang, arus kas, pelanggan, dan laporan
                harian dalam satu meja kerja — agar owner tidak lagi membongkar nota satu per satu.
              </p>

              <div className="lp-hero-actions">
                <TrackedLink
                  href={trialUrl}
                  event="click_try_free"
                  className="lp-btn lp-btn--primary lp-btn--lg"
                >
                  Mulai Uji Coba Gratis <Icon name="arrow" size={18} />
                </TrackedLink>
                <a
                  href="#demo"
                  className="lp-btn lp-btn--secondary lp-btn--lg"
                  onClick={() => trackEvent("click_demo", { source: "hero" })}
                >
                  <Icon name="dashboard" size={18} /> Lihat Tampilan Aplikasi
                </a>
              </div>

              <ul className="lp-hero-meta">
                <li>
                  <Icon name="check" size={15} /> Jalan langsung di browser
                </li>
                <li>
                  <Icon name="check" size={15} /> Mendukung struk 58/80mm
                </li>
                <li>
                  <Icon name="check" size={15} /> Uji coba gratis tersedia
                </li>
              </ul>
            </div>

            <div className="hero-visual lp-hero-visual">
              <div className="lp-browser">
                <div className="lp-browser-bar">
                  <span className="lp-browser-url lp-mono">
                    <span className="lp-browser-dot" aria-hidden="true" />
                    {currentHeroScreen.url}
                  </span>
                  <div className="lp-browser-switch" role="tablist" aria-label="Pilih tampilan pratinjau">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={heroScreen === "Kasir"}
                      className={heroScreen === "Kasir" ? "is-active" : ""}
                      onClick={() => setHeroScreen("Kasir")}
                    >
                      Kasir
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={heroScreen === "Dasbor"}
                      className={heroScreen === "Dasbor" ? "is-active" : ""}
                      onClick={() => setHeroScreen("Dasbor")}
                    >
                      Dashboard
                    </button>
                  </div>
                </div>
                <div className="lp-browser-screen">
                  <Image
                    src={currentHeroScreen.image}
                    alt={currentHeroScreen.alt}
                    width={1418}
                    height={802}
                    priority
                    sizes="(min-width: 1024px) 52vw, 94vw"
                  />
                </div>
                <div className="lp-browser-foot">
                  <strong>{currentHeroScreen.label}</strong>
                  <span>{currentHeroScreen.summary}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Swiss Fact Strip */}
          <div className="lp-fact-strip">
            <dl className="lp-container lp-fact-grid">
              <div className="lp-fact-item">
                <dt>01 · Kasir Cepat</dt>
                <dd>Cari SKU, lampirkan member, dan bayar tunai atau kartu EDC.</dd>
              </div>
              <div className="lp-fact-item">
                <dt>02 · Stok Bisnis</dt>
                <dd>Qty bergerak otomatis tiap transaksi dengan peringatan minimum.</dd>
              </div>
              <div className="lp-fact-item">
                <dt>03 · Laporan &amp; Kas</dt>
                <dd>Omzet, pengeluaran, kas bersih, dan ekspor Excel dalam satu layar.</dd>
              </div>
              <div className="lp-fact-item">
                <dt>04 · Cocok Untuk</dt>
                <dd>Warung, kedai kopi, restoran, laundry, hingga ritel multi-cabang.</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 2. MASALAH OPERASIONAL                                            */}
        {/* ================================================================= */}
        <section className="lp-section lp-section--stone">
          <div className="lp-container lp-problem-layout">
            <div className="lp-problem-intro" data-reveal>
              <span className="lp-kicker">Akar masalah di lapangan</span>
              <h2 className="lp-display">
                Masalahnya bukan jualan. <span>Masalahnya ingat semua.</span>
              </h2>
              <p>
                Harga berubah, stok menipis, pelanggan minta struk, owner butuh angka harian.
                wazePOS merapikan bagian operasional yang biasanya cuma ditahan di kepala.
              </p>
            </div>

            <div className="lp-problem-matrix" data-reveal>
              {problems.map((item) => (
                <article className="lp-problem-cell" key={item.num}>
                  <span className="lp-problem-num lp-mono">{item.num}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
              <div className="lp-problem-bridge">
                <span className="lp-problem-bridge-icon" aria-hidden="true">
                  <Icon name="arrow" size={16} />
                </span>
                <p>
                  Satu alur kerja utuh: pilih produk, terima pembayaran, cetak struk, stok bergerak,
                  dan laporan owner langsung terbaca. Itu janji <strong>wazePOS</strong>.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 3. MANFAAT UTAMA                                                  */}
        {/* ================================================================= */}
        <section className="lp-section lp-section--white">
          <div className="lp-container">
            <div className="lp-section-head" data-reveal>
              <span className="lp-kicker">Kenapa pemilik usaha pindah</span>
              <h2 className="lp-display">
                Lebih sedikit menebak. <span>Lebih cepat mengambil keputusan.</span>
              </h2>
              <p>
                Setiap bagian dibangun dari kejadian kasir sehari-hari: antrean ramai, stok
                menipis, member datang, hingga rekap tutup toko.
              </p>
            </div>

            <div className="lp-benefits-grid">
              {benefits.map((item) => (
                <article className="lp-benefit-item" key={item.title} data-reveal>
                  <span className="lp-benefit-icon">
                    <Icon name={item.icon} size={19} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 4. FITUR (#fitur)                                                 */}
        {/* ================================================================= */}
        <section className="lp-section lp-section--paper" id="fitur" data-motion="fitur">
          <div className="lp-container">
            <div className="lp-section-head" data-reveal>
              <span className="lp-kicker">Meja kasir, versi rapi</span>
              <h2 className="lp-display">
                Layar yang tetap tenang <span>ketika toko sedang ramai.</span>
              </h2>
              <p>
                Fokusnya bukan menumpuk tombol, melainkan alur kerja yang membuat transaksi, stok,
                dan laporan tetap terkendali.
              </p>
            </div>

            <div className="lp-feature-shell" data-reveal>
              <div className="lp-feature-rail" role="tablist" aria-label="Kategori fitur">
                {featureGroups.map((feature) => {
                  const isActive = activeFeature.id === feature.id;
                  return (
                    <button
                      key={feature.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={isActive ? "lp-feature-tab is-active" : "lp-feature-tab"}
                      onClick={() => {
                        setActiveFeature(feature);
                        trackEvent("click_feature", { feature: feature.id });
                      }}
                    >
                      <span className="lp-feature-tab-num lp-mono">{feature.num}</span>
                      <Icon name={feature.icon} size={17} />
                      <span>{feature.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="lp-feature-stage" role="tabpanel" key={activeFeature.id}>
                <div className="lp-feature-stage-top panel-swap">
                  <span className="lp-feature-tag lp-mono">
                    <Icon name={activeFeature.icon} size={15} />
                    {activeFeature.num} / {activeFeature.label}
                  </span>
                  <h3 className="lp-display">{activeFeature.title}</h3>
                  <p>{activeFeature.text}</p>
                </div>

                <ul className="lp-feature-points panel-swap">
                  {activeFeature.points.map((point) => (
                    <li key={point.title}>
                      <div className="lp-feature-point-head">
                        <span className="lp-feature-point-check" aria-hidden="true">
                          <Icon name="check" size={12} />
                        </span>
                        <span>{point.title}</span>
                      </div>
                      <p className="lp-feature-point-desc">{point.desc}</p>
                    </li>
                  ))}
                </ul>

                <div className="lp-feature-foot panel-swap">
                  <div className="lp-feature-flow" aria-label="Alur fitur">
                    {activeFeature.flow.map((step, index) => (
                      <Fragment key={step}>
                        <span>{step}</span>
                        {index < activeFeature.flow.length - 1 && <i aria-hidden="true">→</i>}
                      </Fragment>
                    ))}
                  </div>
                  <TrackedLink
                    href={whatsappGeneralUrl}
                    event="click_whatsapp"
                    className="lp-text-link"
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
        <section className="lp-section lp-section--white">
          <div className="lp-container">
            <div className="lp-section-head" data-reveal>
              <span className="lp-kicker">Dari satu gerai sampai banyak cabang</span>
              <h2 className="lp-display">
                Satu kasir untuk <span>beragam jenis usaha.</span>
              </h2>
              <p>Skalanya boleh berbeda, tapi alurnya sama: barang keluar, uang masuk, data rapi.</p>
            </div>

            <div className="lp-directory-grid" data-reveal>
              {businessTypes.map((item) => (
                <article className="lp-directory-row" key={item.title}>
                  <span className="lp-directory-icon">
                    <Icon name={item.icon} size={19} />
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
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
          className="lp-section lp-section--emerald"
          id="cara-kerja"
          data-motion="cara-kerja"
        >
          <div className="lp-container">
            <div className="lp-steps-head" data-reveal>
              <div className="lp-section-head">
                <span className="lp-kicker lp-kicker--light">Jumat daftar, Senin jalan</span>
                <h2 className="lp-display">
                  Mulai berjualan dalam <span>tiga langkah.</span>
                </h2>
                <p>
                  Tanpa instalasi rumit. Browser terbuka, printer thermal tersambung, kasir siap
                  dipakai.
                </p>
              </div>
              <TrackedLink
                href={trialUrl}
                event="click_try_free"
                className="lp-btn lp-btn--light lp-btn--lg"
              >
                Mulai Uji Coba Gratis <Icon name="arrow" size={17} />
              </TrackedLink>
            </div>

            <div className="lp-steps-grid">
              {steps.map((step) => (
                <article className="lp-step-col" key={step.num} data-reveal>
                  <span className="lp-step-num lp-display">{step.num}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 7. PRATINJAU PRODUK (#demo)                                       */}
        {/* ================================================================= */}
        <section className="lp-section lp-section--paper" id="demo">
          <div className="lp-container">
            <div className="lp-section-head" data-reveal>
              <span className="lp-kicker">Tampilan asli aplikasi</span>
              <h2 className="lp-display">
                Bukan ilustrasi pajangan. <span>Ini layar kerja sebenarnya.</span>
              </h2>
            </div>

            <div className="lp-showcase-bar" data-reveal>
              <div className="lp-showcase-tabs" role="tablist" aria-label="Pratinjau halaman produk">
                {showcaseScreens.map((screen, index) => (
                  <button
                    key={screen.id}
                    id={`showcase-tab-${index}`}
                    type="button"
                    role="tab"
                    aria-selected={activeShowcase === screen.id}
                    aria-controls="showcase-panel"
                    className={
                      activeShowcase === screen.id
                        ? "lp-showcase-tab is-active"
                        : "lp-showcase-tab"
                    }
                    onClick={() => {
                      setActiveShowcase(screen.id);
                      trackEvent("click_demo", { screen: screen.id });
                    }}
                  >
                    {screen.label}
                  </button>
                ))}
              </div>
              <p className="lp-showcase-note">{currentShowcase.summary}</p>
            </div>

            <div
              id="showcase-panel"
              role="tabpanel"
              aria-labelledby={`showcase-tab-${showcaseScreens.findIndex((s) => s.id === activeShowcase)}`}
              className="lp-showcase-stage showcase-frame"
              data-reveal
            >
              <div className="lp-browser-bar">
                <span className="lp-browser-url lp-mono">
                  <span className="lp-browser-dot" aria-hidden="true" />
                  {currentShowcase.url}
                </span>
                <span className="lp-mono" style={{ fontSize: 11, color: "var(--lp-subtle)" }}>
                  PRATINJAU PRODUK
                </span>
              </div>
              <div className="product-shot" key={currentShowcase.id}>
                <Image
                  src={currentShowcase.image}
                  alt={currentShowcase.alt}
                  width={1418}
                  height={802}
                  sizes="(min-width: 1180px) 1140px, 94vw"
                />
              </div>
              <div className="lp-showcase-caption">
                <strong>{currentShowcase.label}</strong>
                <span>{currentShowcase.summary}</span>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 8. HARGA (#harga)                                                 */}
        {/* ================================================================= */}
        <section className="lp-section lp-section--stone" id="harga" data-motion="harga">
          <div className="lp-container">
            <div className="lp-section-head" data-reveal>
              <span className="lp-kicker">Penawaran fleksibel untuk UMKM</span>
              <h2 className="lp-display">
                Dua paket. <span>Sesuai skala usaha Anda.</span>
              </h2>
              <p>
                wazePOS Tumbuh untuk satu gerai yang ingin operasional rapi. wazePOS Bisnis untuk
                multi-gerai, arus kas realtime, manajemen stok, kartu EDC, catatan item, dan ekspor
                Excel.
              </p>
            </div>

            <div className="lp-pricing-grid">
              {pricingPlans.map((plan) => {
                const offer = pricingOfferCopy[plan.id];
                return (
                  <article
                    key={plan.id}
                    data-reveal
                    className={
                      plan.popular ? "lp-plan-card lp-plan-card--featured" : "lp-plan-card"
                    }
                  >
                    <div className="lp-plan-top">
                      <div>
                        <span className="lp-plan-kicker lp-mono">{offer.kicker}</span>
                        <h3 className="lp-display">{plan.name}</h3>
                      </div>
                      {plan.popular && <span className="lp-plan-badge">Paling Populer</span>}
                    </div>

                    <p className="lp-plan-desc">{plan.description}</p>

                    <div className="lp-plan-price-row">
                      <div className="lp-plan-price">
                        <strong>{offer.headline}</strong>
                      </div>
                      <p className="lp-plan-note">{offer.note}</p>
                    </div>

                    <ul className="lp-plan-list">
                      {plan.features.map((feature) => (
                        <li key={feature}>
                          <span className="lp-plan-check" aria-hidden="true">
                            <Icon name="check" size={12} />
                          </span>
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <TrackedLink
                      href={whatsappPricingUrls?.[plan.id] ?? whatsappGeneralUrl}
                      event="click_whatsapp"
                      className={
                        plan.popular
                          ? "lp-btn lp-btn--light lp-btn--lg lp-btn--full"
                          : "lp-btn lp-btn--primary lp-btn--lg lp-btn--full"
                      }
                      external
                    >
                      <Icon name="whatsapp" size={18} /> {offer.cta} <Icon name="arrow" size={16} />
                    </TrackedLink>
                  </article>
                );
              })}
            </div>

            {/* Comparison Table */}
            <div className="lp-compare" data-reveal>
              <div className="lp-compare-head">
                <div>
                  <span className="lp-kicker">Perbandingan detail</span>
                  <h3 className="lp-display">Pilih fitur sesuai skala usaha Anda.</h3>
                </div>
                <p>
                  Semua paket mendapat masa uji coba gratis agar tim Anda bisa mencoba langsung alur
                  kasir sebelum berlangganan.
                </p>
              </div>

              <button
                type="button"
                className={showMobileComparison ? "lp-compare-toggle is-open" : "lp-compare-toggle"}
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
                <Icon name="chevron" size={18} />
              </button>

              <div
                id="pricing-comparison-body"
                className={showMobileComparison ? "lp-compare-body is-open" : "lp-compare-body"}
              >
                <div className="lp-compare-wrap">
                  <table className="lp-compare-table">
                    <thead>
                      <tr>
                        <th scope="col">Fitur</th>
                        <th scope="col" style={{ width: 190 }}>
                          Tumbuh
                          <small className="lp-mono">{pricingOfferCopy.tumbuh.compareSubtitle}</small>
                        </th>
                        <th scope="col" className="lp-compare-col-featured" style={{ width: 190 }}>
                          Bisnis
                          <small className="lp-mono">{pricingOfferCopy.bisnis.compareSubtitle}</small>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {featureComparison.map((group) => (
                        <Fragment key={group.category}>
                          <tr className="lp-compare-group">
                            <th colSpan={3} scope="colgroup">
                              {group.category}
                            </th>
                          </tr>
                          {group.items.map((item) => (
                            <tr className="lp-compare-row" key={item.name}>
                              <th scope="row">{item.name}</th>
                              <td aria-label={item.availability.tumbuh ? "Termasuk" : "Tidak tersedia"}>
                                {item.availability.tumbuh ? (
                                  <span className="lp-compare-yes">
                                    <Icon name="check" size={15} /> Termasuk
                                  </span>
                                ) : (
                                  <span className="lp-compare-no">
                                    <Icon name="x" size={14} /> —
                                  </span>
                                )}
                              </td>
                              <td
                                className="lp-compare-col-featured"
                                aria-label={item.availability.bisnis ? "Termasuk" : "Tidak tersedia"}
                              >
                                {item.availability.bisnis ? (
                                  <span className="lp-compare-yes">
                                    <Icon name="check" size={15} /> Termasuk
                                  </span>
                                ) : (
                                  <span className="lp-compare-no">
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

            <p className="lp-pricing-note" data-reveal>
              <Icon name="shield" size={16} />
              <span>
                Dapatkan penawaran harga terbaik, uji coba gratis 7 hari, dan rekomendasi paket
                sesuai kebutuhan gerai Anda langsung via WhatsApp.
              </span>
            </p>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 9. FAQ (#faq)                                                     */}
        {/* ================================================================= */}
        <section className="lp-section lp-section--white" id="faq" data-motion="faq">
          <div className="lp-container lp-faq-layout">
            <div className="lp-faq-intro" data-reveal>
              <span className="lp-kicker">Pertanyaan umum</span>
              <h2 className="lp-display">
                Temukan jawaban yang <span>Anda perlukan.</span>
              </h2>
              <p>
                Masih ada pertanyaan seputar migrasi data, perangkat printer, atau pilihan paket
                untuk usaha Anda?
              </p>
              <TrackedLink
                href={whatsappGeneralUrl}
                event="click_whatsapp"
                className="lp-text-link"
                external
              >
                Hubungi tim kami via WhatsApp <Icon name="arrow" size={16} />
              </TrackedLink>
            </div>

            <div className="lp-faq-list">
              {marketingFaqs.map((faq, index) => {
                const isOpen = openFaq === index;
                return (
                  <article
                    className={isOpen ? "lp-faq-item is-open" : "lp-faq-item"}
                    data-reveal
                    key={faq.question}
                  >
                    <h3>
                      <button
                        id={`faq-question-${index}`}
                        type="button"
                        className="lp-faq-trigger"
                        onClick={() => setOpenFaq(isOpen ? null : index)}
                        aria-expanded={isOpen}
                        aria-controls={`faq-answer-${index}`}
                      >
                        <span>{faq.question}</span>
                        <span className="lp-faq-icon" aria-hidden="true">
                          <Icon name="chevron" size={16} />
                        </span>
                      </button>
                    </h3>
                    <div
                      id={`faq-answer-${index}`}
                      className="lp-faq-panel"
                      role="region"
                      aria-labelledby={`faq-question-${index}`}
                      aria-hidden={!isOpen}
                    >
                      <p>{faq.answer}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* FINAL CTA                                                         */}
        {/* ================================================================= */}
        <section className="lp-cta-band">
          <div className="lp-container lp-cta-inner" data-reveal>
            <div className="lp-cta-copy">
              <span className="lp-kicker lp-kicker--light">Mulai hari ini</span>
              <h2 className="lp-display">Siap merapikan meja kasir dan laporan bisnis Anda?</h2>
              <p>
                Tinggalkan rekap manual dan kelola transaksi, stok, arus kas, serta laporan gerai
                dalam satu tempat bersama wazePOS.
              </p>
            </div>
            <div className="lp-cta-actions">
              <TrackedLink
                href={trialUrl}
                event="click_try_free"
                className="lp-btn lp-btn--light lp-btn--lg lp-btn--full"
              >
                Mulai Uji Coba Gratis <Icon name="arrow" size={17} />
              </TrackedLink>
              <TrackedLink
                href={whatsappTrialUrl}
                event="click_whatsapp"
                className="lp-btn lp-btn--outline-light lp-btn--lg lp-btn--full"
                external
              >
                <Icon name="whatsapp" size={18} /> Konsultasi via WhatsApp
              </TrackedLink>
            </div>
          </div>
        </section>
      </main>

      {/* =================================================================== */}
      {/* FOOTER                                                              */}
      {/* =================================================================== */}
      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer-top">
            <div>
              <Brand />
              <p className="lp-footer-tagline">
                Aplikasi kasir praktis untuk transaksi, operasional, dan pertumbuhan bisnis. Jual.
                Pantau. Tumbuh.
              </p>
            </div>
            <nav aria-label="Navigasi footer" className="lp-footer-links">
              <a href="#fitur">Fitur</a>
              <a href="#cara-kerja">Cara Kerja</a>
              <a href="#harga">Harga</a>
              <a href="#faq">FAQ</a>
              <Link href="/privacy">Privasi</Link>
              <Link href="/login">Masuk</Link>
              <TrackedLink href={whatsappGeneralUrl} event="click_whatsapp" className="" external>
                WhatsApp
              </TrackedLink>
            </nav>
          </div>
          <div className="lp-footer-bottom">
            <span>© {new Date().getFullYear()} wazePOS. Hak cipta dilindungi.</span>
            <span>Mendukung pertumbuhan bisnis di Indonesia.</span>
          </div>
        </div>
      </footer>

      <TrackedLink
        href={whatsappGeneralUrl}
        event="click_whatsapp"
        className="lp-whatsapp-fab"
        external
      >
        <Icon name="whatsapp" size={20} />
        <span>Hubungi kami</span>
      </TrackedLink>
    </div>
  );
}
