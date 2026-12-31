import Link from "next/link";

export function AppFooter({ businessName }: { businessName?: string }) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-line bg-card/70 text-ink">
      <div className="mx-auto flex w-full max-w-[1220px] flex-col items-center justify-between gap-2 px-4 py-4 sm:flex-row sm:px-6 lg:px-8">
        <p className="m-0 flex flex-wrap items-center justify-center gap-1.5 text-xs text-ink-muted">
          <span className="font-extrabold tracking-tight text-ink">
            waze<span className="text-brand">POS</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>© {currentYear}</span>
          {businessName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-ink-secondary">{businessName}</span>
            </>
          )}
        </p>

        <nav
          aria-label="Navigasi footer"
          className="flex flex-wrap items-center justify-center gap-1 text-xs font-semibold text-ink-muted"
        >
          <Link
            href="/dashboard"
            className="rounded-lg px-2.5 py-1 transition-colors hover:bg-surface-hover hover:text-brand-deep"
          >
            Dashboard
          </Link>
          <Link
            href="/pos"
            className="rounded-lg px-2.5 py-1 transition-colors hover:bg-surface-hover hover:text-brand-deep"
          >
            Kasir
          </Link>
          <Link
            href="/privacy"
            className="rounded-lg px-2.5 py-1 transition-colors hover:bg-surface-hover hover:text-brand-deep"
          >
            Privasi
          </Link>
        </nav>
      </div>
    </footer>
  );
}
