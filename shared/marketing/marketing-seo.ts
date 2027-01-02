import { marketingFaqs } from "@/shared/marketing/marketing-content";
import { planIds, plans, TRIAL_DURATION_DAYS } from "@/shared/billing/plans";
import { getWhatsAppUrl, siteConfig } from "@/shared/config/site";

const organizationDescription =
  "wazePOS (wazepos.com) adalah aplikasi kasir (Point of Sale / POS) berbasis web untuk UMKM Indonesia yang menyatukan transaksi kasir, manajemen stok, arus kas, data pelanggan, cetak struk thermal 58/80mm, kirim struk WhatsApp, dan laporan penjualan dalam satu sistem.";

const softwareDescription =
  "Aplikasi kasir (POS) berbasis web untuk UMKM Indonesia seperti warung, toko, kedai kopi, restoran, laundry, minimarket, dan ritel. Berjalan langsung di browser laptop, tablet, maupun HP tanpa instalasi, mendukung struk thermal 58/80mm, struk WhatsApp, stok otomatis, arus kas, serta multi-gerai hingga 5 cabang.";

const softwareFeatures = [
  "Kasir POS berbasis web dengan pencarian produk dan scan barcode",
  "Pencatatan pembayaran tunai, QRIS manual, dan kartu debit/kredit EDC",
  "Cetak struk printer thermal 58mm/80mm dan kirim struk digital via WhatsApp",
  "Katalog produk lengkap dengan import massal Excel (.xlsx) dan CSV",
  "Manajemen stok otomatis dengan peringatan stok menipis dan riwayat penyesuaian",
  "Pencatatan arus kas masuk, pengeluaran usaha, dan laporan penjualan harian",
  "Ekspor laporan penjualan ke Excel untuk analisis bisnis",
  "Data pelanggan dan riwayat kunjungan langsung terhubung ke transaksi kasir",
  "Pembagian hak akses pemilik usaha, admin gerai, dan kasir serta dukungan multi-gerai hingga 5 cabang",
] as const;

export function getMarketingStructuredData(
  siteUrl: string,
  socialUrls: string[] = siteConfig.socialUrls,
) {
  const rootUrl = new URL("/", siteUrl).toString();
  const orgId = `${rootUrl}#organization`;
  const websiteId = `${rootUrl}#website`;
  const softwareId = `${rootUrl}#software`;
  const logoUrl = new URL("/logo.png", rootUrl).toString();
  const ogImageUrl = new URL("/opengraph-image", rootUrl).toString();

  const planOffers = planIds.flatMap((planId) => {
    const plan = plans[planId];
    return [
      {
        "@type": "Offer",
        name: `${plan.name} (Bulanan)`,
        description: plan.description,
        price: String(plan.monthlyPrice),
        priceCurrency: "IDR",
        availability: "https://schema.org/InStock",
        url: `${rootUrl}#harga`,
      },
      {
        "@type": "Offer",
        name: `${plan.name} (Tahunan)`,
        description: `${plan.description} Hemat 2 bulan dengan pembayaran tahunan.`,
        price: String(plan.annualPrice),
        priceCurrency: "IDR",
        availability: "https://schema.org/InStock",
        url: `${rootUrl}#harga`,
      },
    ];
  });

  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": orgId,
      name: "wazePOS",
      alternateName: ["wazepos.com", "wazePOS Indonesia"],
      url: rootUrl,
      logo: logoUrl,
      description: organizationDescription,
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "customer support",
          availableLanguage: ["Indonesian"],
          url: getWhatsAppUrl("general"),
        },
      ],
      ...(socialUrls.length > 0 ? { sameAs: socialUrls } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": websiteId,
      name: "wazePOS",
      alternateName: "wazepos.com",
      url: rootUrl,
      inLanguage: "id-ID",
      description: organizationDescription,
      publisher: { "@id": orgId },
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      "@id": softwareId,
      name: "wazePOS",
      alternateName: "Aplikasi Kasir Web wazePOS",
      description: softwareDescription,
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Point of Sale (POS)",
      operatingSystem: "Web, Android, iOS, Windows, macOS",
      inLanguage: "id-ID",
      url: rootUrl,
      image: ogImageUrl,
      publisher: { "@id": orgId },
      featureList: [...softwareFeatures],
      offers: [
        {
          "@type": "Offer",
          name: `Uji Coba Gratis ${TRIAL_DURATION_DAYS} Hari`,
          description: `Uji coba gratis ${TRIAL_DURATION_DAYS} hari kalender untuk mencoba wazePOS langsung di browser.`,
          price: "0",
          priceCurrency: "IDR",
          availability: "https://schema.org/InStock",
          url: new URL(siteConfig.trialUrl, rootUrl).toString(),
        },
        ...planOffers,
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: marketingFaqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    },
  ] as const;
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
