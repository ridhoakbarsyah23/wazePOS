import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

type AuthAsidePoint = {
  num: string;
  label: string;
  detail: string;
};

type AuthPageShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  footerText: string;
  footerLinkLabel: string;
  footerHref: string;
  asideEyebrow?: string;
  asideTitle?: string;
  asideDescription?: string;
  asidePoints?: AuthAsidePoint[];
  wide?: boolean;
  children: ReactNode;
};

const defaultAsidePoints: AuthAsidePoint[] = [
  {
    num: "01",
    label: "Transaksi cepat",
    detail: "Cari SKU, lampirkan member, dan cetak struk 58/80mm dari browser.",
  },
  {
    num: "02",
    label: "Stok & arus kas",
    detail: "Persediaan bergerak otomatis dan pengeluaran harian tercatat rapi.",
  },
  {
    num: "03",
    label: "Laporan owner",
    detail: "Omzet, produk terlaris, dan performa cabang langsung terbaca.",
  },
];

export function AuthPageShell({
  eyebrow,
  title,
  description,
  footerText,
  footerLinkLabel,
  footerHref,
  asideEyebrow = "Aplikasi Kasir Web",
  asideTitle = "Operasional lebih rapi, keputusan lebih pasti.",
  asideDescription = "Satu ruang kerja untuk melayani transaksi kasir, memantau stok, dan membaca laporan harian tanpa rekap manual.",
  asidePoints = defaultAsidePoints,
  wide = false,
  children,
}: AuthPageShellProps) {
  return (
    <main className="auth-pro-max min-h-dvh bg-[#faf9f5] text-[#14201c] lg:grid lg:grid-cols-[440px_minmax(0,1fr)] xl:grid-cols-[480px_minmax(0,1fr)]">
      {/* Left Architectural Brand Rail (Desktop >= 1024px) */}
      <aside className="hidden flex-col justify-between border-r border-[#0e523f] bg-[#073d2f] px-10 py-10 text-white lg:flex xl:px-12 xl:py-12">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/#beranda"
            className="inline-flex w-fit items-center gap-2.5 rounded-lg text-xl font-extrabold tracking-[-0.03em] text-white outline-none focus-visible:ring-2 focus-visible:ring-[#7ce4b5]"
          >
            <span className="grid size-9 place-items-center overflow-hidden rounded-[9px] border border-white/15 bg-white">
              <Image src="/logo.png" alt="" width={36} height={36} sizes="36px" priority />
            </span>
            <span>
              waze<span className="text-[#7ce4b5]">POS</span>
            </span>
          </Link>
        </div>

        <div className="my-auto py-10">
          <span className="auth-mono inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#7ce4b5]">
            <span aria-hidden="true" className="h-[1.5px] w-5 bg-[#7ce4b5]" />
            {asideEyebrow}
          </span>
          <h2 className="auth-display mt-4 mb-3 text-[34px] font-normal leading-[1.1] tracking-[-0.015em] text-white xl:text-[38px]">
            {asideTitle}
          </h2>
          <p className="m-0 max-w-[36ch] text-sm leading-7 text-[#bdd8cc]">
            {asideDescription}
          </p>

          <dl className="m-0 mt-9 divide-y divide-white/14 border-y border-white/14">
            {asidePoints.map((point) => (
              <div
                key={point.num}
                className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 py-4"
              >
                <dt className="auth-mono text-[11px] font-bold text-[#7ce4b5] pt-0.5">
                  {point.num}
                </dt>
                <dd className="m-0">
                  <strong className="block text-[13.5px] font-bold text-white">
                    {point.label}
                  </strong>
                  <span className="mt-0.5 block text-xs leading-5 text-[#b5d2c5]">
                    {point.detail}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-white/12 pt-5 text-xs text-[#9ec0b1]">
          <span className="auth-mono text-[11px]">wazePOS · Jual. Pantau. Tumbuh.</span>
          <Link
            href="/privacy"
            className="font-semibold text-[#c8e3d6] transition hover:text-white hover:underline underline-offset-4"
          >
            Privasi
          </Link>
        </div>
      </aside>

      {/* Right Workspace Column */}
      <div className="flex min-h-dvh min-w-0 flex-col">
        {/* Top Utility Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-[#e4eae6] bg-[#faf9f5]/90 px-5 py-4 sm:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <Link
              href="/#beranda"
              className="inline-flex min-h-9 items-center gap-2 rounded-lg text-xs font-bold text-[#4a5c54] transition hover:text-[#147554] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#198760]"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
          </div>

          <Link
            href="/#beranda"
            aria-label="wazePOS — Beranda"
            className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.03em] text-[#14201c] lg:hidden"
          >
            <span className="grid size-7 place-items-center overflow-hidden rounded-md border border-[#dde5e0] bg-white">
              <Image src="/logo.png" alt="" width={28} height={28} sizes="28px" />
            </span>
            <span>
              waze<span className="text-[#198760]">POS</span>
            </span>
          </Link>

          <p className="m-0 hidden text-xs font-medium text-[#5a6a62] sm:block">
            {footerText}{" "}
            <Link
              href={footerHref}
              className="font-bold text-[#147554] underline decoration-[#a5ceb9] underline-offset-4 transition hover:text-[#073d2f]"
            >
              {footerLinkLabel}
            </Link>
          </p>
        </header>

        {/* Centered Editorial Form Area */}
        <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8 sm:py-10 lg:px-12">
          <section
            className={`w-full min-w-0 ${wide ? "max-w-[580px]" : "max-w-[440px]"}`}
          >
            <div className="rounded-2xl border border-[#dfe6e2] bg-white p-6 shadow-[0_1px_3px_rgba(15,45,34,0.04),0_12px_32px_rgba(15,45,34,0.04)] sm:p-8 lg:border-[#e3e9e5] lg:p-9">
              <header className="min-w-0">
                <span className="auth-mono inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#147554]">
                  <span aria-hidden="true" className="h-[1.5px] w-4 bg-[#147554]" />
                  <span>{eyebrow}</span>
                </span>
                <h1 className="auth-display mt-3 mb-2 text-balance text-[28px] font-normal leading-[1.12] tracking-[-0.015em] text-[#14201c] sm:text-[32px]">
                  {title}
                </h1>
                <p className="m-0 max-w-[46ch] text-pretty text-sm leading-6 text-[#5a6a62]">
                  {description}
                </p>
              </header>

              {children}

              <p className="mb-0 mt-6 border-t border-[#ebf0ed] pt-5 text-center text-xs leading-5 text-[#5a6a62] sm:text-sm">
                {footerText}{" "}
                <Link
                  href={footerHref}
                  className="font-bold text-[#147554] underline decoration-[#a5ceb9] underline-offset-4 transition hover:text-[#073d2f]"
                >
                  {footerLinkLabel}
                </Link>
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
