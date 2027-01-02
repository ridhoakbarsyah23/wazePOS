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
  eyebrow?: string;
  title: string;
  description?: string;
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

export function AuthPageShell({
  title,
  description,
  footerText,
  footerLinkLabel,
  footerHref,
  wide = false,
  children,
}: AuthPageShellProps) {
  return (
    <main className="auth-pro-max flex min-h-dvh flex-col bg-[#faf9f5] text-[#14201c]">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Link
          href="/"
          aria-label="wazePOS — Beranda"
          className="inline-flex items-center gap-2 rounded-lg text-[18px] font-extrabold tracking-[-0.03em] text-[#14201c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#198760]"
        >
          <span className="grid size-8 place-items-center overflow-hidden rounded-lg border border-[#dce4df] bg-white shadow-xs">
            <Image src="/logo.png" alt="" width={32} height={32} sizes="32px" priority />
          </span>
          <span>
            waze<span className="text-[#198760]">POS</span>
          </span>
        </Link>

        <Link
          href="/"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-[#52645c] transition hover:text-[#147554] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#198760]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Beranda</span>
        </Link>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
        <section className={`w-full min-w-0 ${wide ? "max-w-[490px]" : "max-w-[400px]"}`}>
          <div className="rounded-2xl border border-[#dfe6e2] bg-white p-6 shadow-[0_1px_3px_rgba(15,45,34,0.04),0_12px_32px_rgba(15,45,34,0.05)] sm:p-8">
            <header className="min-w-0 text-center">
              <h1 className="auth-display m-0 text-balance text-[26px] font-normal leading-[1.15] tracking-[-0.015em] text-[#14201c] sm:text-[28px]">
                {title}
              </h1>
              {description && (
                <p className="m-0 mt-1.5 text-pretty text-sm text-[#5a6a62]">{description}</p>
              )}
            </header>

            {children}

            <p className="mb-0 mt-5 border-t border-[#ebf0ed] pt-4 text-center text-xs text-[#5a6a62]">
              {footerText}{" "}
              <Link
                href={footerHref}
                className="font-bold text-[#147554] underline-offset-4 transition hover:text-[#073d2f] hover:underline"
              >
                {footerLinkLabel}
              </Link>
            </p>
          </div>

          <p className="m-0 mt-4 text-center text-[11px] text-[#7a8a82]">
            <Link href="/privacy" className="transition hover:text-[#147554] hover:underline underline-offset-4">
              Kebijakan Privasi
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
