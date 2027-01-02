import type { Metadata } from "next";
import { MarketingPage } from "@/components/marketing/marketing-page";
import { getMarketingStructuredData, serializeJsonLd } from "@/shared/marketing/marketing-seo";
import { getPlanWhatsAppUrl, getWhatsAppUrl, siteConfig } from "@/shared/config/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    title: "wazePOS — Aplikasi Kasir (POS) Berbasis Web untuk UMKM Indonesia",
    description:
      "wazePOS (wazepos.com) adalah aplikasi kasir berbasis web untuk UMKM: transaksi cepat, stok otomatis, arus kas, pelanggan, struk thermal 58/80mm & WhatsApp, serta laporan harian.",
    type: "website",
    locale: "id_ID",
    siteName: "wazePOS",
    url: "/",
  },
};

export default function Home() {
  const structuredData = getMarketingStructuredData(siteConfig.siteUrl);

  return (
    <>
      {structuredData.map((data) => (
        <script
          key={data["@type"]}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
        />
      ))}
      <MarketingPage
        trialUrl={siteConfig.trialUrl}
        whatsappGeneralUrl={getWhatsAppUrl("general")}
        whatsappTrialUrl={getWhatsAppUrl("trial")}
        whatsappPricingUrl={getWhatsAppUrl("pricing")}
        whatsappPricingUrls={{
          tumbuh: getPlanWhatsAppUrl("tumbuh"),
          bisnis: getPlanWhatsAppUrl("bisnis"),
        }}
        instagramUrl={siteConfig.instagramUrl}
      />
    </>
  );
}
