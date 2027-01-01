function SkeletonBlock({ className }: { className: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-[#e7f0eb] dark:bg-[#1f1f1f] ${className}`}
    />
  );
}

export default function PlatformAdminUsersLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Memuat daftar akun...</span>
      <div className="mb-6 space-y-3">
        <SkeletonBlock className="h-9 w-48" />
        <SkeletonBlock className="h-4 w-[min(560px,95%)]" />
      </div>
      <div className="rounded-2xl border border-[#dfe8e3] bg-white p-4 dark:border-[#303030] dark:bg-[#0d0d0d] sm:p-5">
        <SkeletonBlock className="mb-4 h-11 w-full" />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <SkeletonBlock key={index} className="h-24 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
