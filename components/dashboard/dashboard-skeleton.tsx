export function DashboardSkeleton() {
  return (
    <div className="min-h-dvh bg-transparent px-4 py-6 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto w-full max-w-[1260px] animate-pulse space-y-6">
        <div className="space-y-3">
          <div className="h-9 w-56 rounded-xl bg-surface-hover" />
          <div className="h-14 rounded-2xl border border-line bg-card" />
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="h-36 rounded-2xl bg-[#0b503d]/25" />
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-36 rounded-2xl border border-line bg-card" />
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
          <div className="h-80 rounded-2xl border border-line bg-card" />
          <div className="h-80 rounded-2xl border border-line bg-card" />
        </div>
        <div className="h-56 rounded-2xl border border-line bg-card" />
      </div>
    </div>
  );
}
