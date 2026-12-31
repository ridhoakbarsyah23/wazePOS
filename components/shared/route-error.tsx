"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type RouteErrorProps = {
  error: Error & { digest?: string };
  retry: () => void;
  pageName: string;
  description: string;
};

export function RouteError({ error, retry, pageName, description }: RouteErrorProps) {
  useEffect(() => {
    console.error(`Gagal memuat ${pageName}`, error);
  }, [error, pageName]);

  return (
    <main className="flex min-h-dvh flex-col bg-canvas text-ink">
      <header className="border-b border-line bg-card px-5 py-4">
        <Link href="/dashboard" className="text-lg font-extrabold tracking-tight text-ink">
          waze<span className="text-brand">POS</span>
        </Link>
      </header>
      <div className="grid flex-1 place-items-center p-5 sm:p-8">
        <section className="w-full max-w-lg rounded-2xl border border-warning-border bg-card p-7 text-center shadow-[var(--shadow-card)] sm:p-9">
          <div className="mx-auto grid size-13 place-items-center rounded-2xl border border-warning-border bg-warning-soft text-warning">
            <AlertTriangle className="size-6" />
          </div>
          <p className="mt-5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-warning">
            Data belum dapat ditampilkan
          </p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-[-0.025em] text-ink">
            Kendala pada {pageName}
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-sm leading-6 text-ink-muted">{description}</p>
          <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
            <Button type="button" onClick={() => retry()}>
              <RefreshCw className="size-4" /> Coba Lagi
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard">Kembali ke Dashboard</Link>
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
