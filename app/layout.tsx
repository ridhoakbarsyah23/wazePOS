import type { Metadata, Viewport } from "next";
import { Calistoga, Inter, JetBrains_Mono, Manrope } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/shared/pwa-register";
import { siteConfig } from "@/shared/config/site";

const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-manrope",
  fallback: ["Segoe UI", "Arial", "sans-serif"],
});

// Self-host via next/font agar tidak render-blocking + lolos CSP font-src 'self'.
const calistoga = Calistoga({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-calistoga",
  fallback: ["Georgia", "serif"],
});

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
  fallback: ["Segoe UI", "Arial", "sans-serif"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains-mono",
  fallback: ["ui-monospace", "SFMono-Regular", "monospace"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: "wazePOS — Aplikasi Kasir (POS) Berbasis Web untuk UMKM Indonesia",
  description:
    "wazePOS (wazepos.com) adalah aplikasi kasir berbasis web untuk UMKM Indonesia: kelola transaksi kasir, stok barang, arus kas, pelanggan, struk thermal 58/80mm & WhatsApp, hingga laporan multi-gerai. Uji coba gratis 14 hari.",
  keywords: [
    "wazePOS",
    "wazepos.com",
    "aplikasi kasir",
    "aplikasi kasir web",
    "aplikasi kasir UMKM",
    "aplikasi POS Indonesia",
    "software kasir",
    "aplikasi toko",
    "aplikasi kasir restoran",
    "aplikasi kasir coffee shop",
  ],
  openGraph: {
    title: "wazePOS — Aplikasi Kasir (POS) Berbasis Web untuk UMKM Indonesia",
    description:
      "wazePOS (wazepos.com) menyatukan transaksi kasir, stok barang, arus kas, pelanggan, struk thermal 58/80mm & WhatsApp, dan laporan bisnis dalam satu aplikasi web.",
    type: "website",
    locale: "id_ID",
    siteName: "wazePOS",
  },
  twitter: { card: "summary_large_image" },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/pwa-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/pwa-192.png", sizes: "192x192", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "wazePOS",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-visual",
  themeColor: "#146b4f",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${manrope.variable} ${calistoga.variable} ${inter.variable} ${jetbrainsMono.variable}`} data-scroll-behavior="smooth">
      <body className="antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
