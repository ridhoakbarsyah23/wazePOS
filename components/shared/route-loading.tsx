import { NavigationProcessingOverlay } from "@/components/shared/navigation-processing-overlay";

type RouteLoadingProps = {
  label: string;
  variant: "pos" | "reports" | "management" | "inventory";
};

function SidebarSkeleton() {
  return (
    <aside className="hidden w-[264px] shrink-0 border-r border-white/10 bg-[var(--rail-bg)] lg:block">
      <div className="border-b border-white/10 p-4">
        <div className="h-9 w-36 rounded-xl bg-white/12" />
      </div>
      <div className="space-y-5 p-4">
        {Array.from({ length: 3 }).map((_, groupIndex) => (
          <div key={groupIndex} className="space-y-2">
            <div className="h-2.5 w-20 rounded-full bg-white/10" />
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
                <div className="size-7 rounded-lg bg-white/12" />
                <div
                  className="h-3.5 rounded-full bg-white/12"
                  style={{ width: `${84 + ((groupIndex + index) % 3) * 18}px` }}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </aside>
  );
}

function PageHeadingSkeleton() {
  return (
    <div className="flex items-start gap-3.5 pb-2">
      <div className="size-11 shrink-0 rounded-2xl bg-surface-hover" />
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="h-3 w-28 rounded-full bg-surface-hover" />
        <div className="h-8 w-[min(300px,75%)] rounded-xl bg-surface-hover" />
        <div className="h-3.5 w-[min(480px,95%)] rounded-full bg-surface-hover" />
      </div>
    </div>
  );
}

function ContentSkeleton({ variant }: Pick<RouteLoadingProps, "variant">) {
  if (variant === "pos") {
    return (
      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_420px]">
        <div className="h-[560px] rounded-2xl border border-line bg-card" />
        <div className="h-[560px] rounded-2xl border border-line bg-card" />
      </div>
    );
  }

  if (variant === "reports") {
    return (
      <div className="mt-6 space-y-6">
        <div className="h-36 rounded-2xl border border-line bg-card" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-28 rounded-2xl border border-line bg-card" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-72 rounded-2xl border border-line bg-card" />
          <div className="h-72 rounded-2xl border border-line bg-card" />
        </div>
      </div>
    );
  }

  if (variant === "inventory") {
    return (
      <div className="mt-6 space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-28 rounded-2xl border border-line bg-card" />
          ))}
        </div>
        <div className="h-72 rounded-2xl border border-line bg-card" />
        <div className="h-80 rounded-2xl border border-line bg-card" />
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="h-24 rounded-2xl border border-line bg-card" />
      <div className="h-[420px] rounded-2xl border border-line bg-card" />
    </div>
  );
}

export function RouteLoading({ label, variant }: RouteLoadingProps) {
  return (
    <main
      className="relative flex min-h-dvh bg-canvas text-ink"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Sedang memproses data halaman {label}...</span>
      <div className="flex w-full animate-pulse">
        <SidebarSkeleton />
        <div className="min-w-0 flex-1">
          <div className="h-15 border-b border-line bg-card px-6 py-3">
            <div className="ml-auto h-8 w-36 rounded-xl bg-surface-hover" />
          </div>
          <section className="mx-auto w-full max-w-[1260px] px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
            <PageHeadingSkeleton />
            <ContentSkeleton variant={variant} />
          </section>
        </div>
      </div>
      <NavigationProcessingOverlay
        visible
        targetLabel={label}
        withSidebarOffset
        portal={false}
      />
    </main>
  );
}
