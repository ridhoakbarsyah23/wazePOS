"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  ChevronDown,
  Contact,
  Crown,
  History,
  LayoutDashboard,
  Loader2,
  Menu,
  Package,
  Settings,
  Shield,
  ShoppingCart,
  Store,
  Tag,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { DashboardAccountFooter } from "@/components/dashboard/dashboard-account-footer";
import { NavigationProcessingOverlay } from "@/components/shared/navigation-processing-overlay";
import { Button } from "@/components/ui/button";
import { hasPlanFeature, type PlanFeature } from "@/shared/billing/plans";

export type AppHeaderProps = {
  businessName: string;
  userName?: string;
  outletName?: string;
  outlets?: { id: string; name: string; slug?: string }[];
  activeOutletId?: string;
  role?: "owner" | "admin" | "cashier";
  trialDaysRemaining?: number | null;
  /** Bila diisi, tampilkan banner mode lihat data (trial/langganan berakhir, transaksi baru terkunci). */
  subscriptionExpiredMessage?: string | null;
  allowDarkMode?: boolean;
  plan?: string;
  children?: React.ReactNode;
};

type NavGroupKey = "operations" | "catalog" | "finance" | "workspace";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: NavGroupKey;
  roles: Array<"owner" | "admin" | "cashier">;
  planFeature?: PlanFeature;
  badge: string | null;
};

const navGroups: Array<{ key: NavGroupKey; label: string }> = [
  { key: "operations", label: "Operasional" },
  { key: "catalog", label: "Katalog & Stok" },
  { key: "finance", label: "Keuangan & Pelanggan" },
  { key: "workspace", label: "Bisnis" },
];

const navItems: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    group: "operations",
    roles: ["owner", "admin"],
    badge: null,
  },
  {
    href: "/pos",
    label: "Kasir POS",
    icon: ShoppingCart,
    group: "operations",
    roles: ["owner", "admin", "cashier"],
    badge: "Terminal",
  },
  {
    href: "/transactions",
    label: "Riwayat",
    icon: History,
    group: "operations",
    roles: ["owner", "admin", "cashier"],
    badge: null,
  },
  {
    href: "/products",
    label: "Produk",
    icon: Package,
    group: "catalog",
    roles: ["owner", "admin"],
    badge: null,
  },
  {
    href: "/categories",
    label: "Kategori",
    icon: Tag,
    group: "catalog",
    roles: ["owner", "admin"],
    badge: null,
  },
  {
    href: "/inventory",
    label: "Stok",
    icon: Boxes,
    group: "catalog",
    roles: ["owner", "admin"],
    planFeature: "inventoryStock",
    badge: null,
  },
  {
    href: "/cashflow",
    label: "Arus Kas",
    icon: Wallet,
    group: "finance",
    roles: ["owner", "admin"],
    planFeature: "cashflow",
    badge: "Bisnis",
  },
  {
    href: "/reports",
    label: "Laporan",
    icon: BarChart3,
    group: "finance",
    roles: ["owner", "admin"],
    planFeature: "onscreenReports",
    badge: null,
  },
  {
    href: "/customers",
    label: "Pelanggan",
    icon: Contact,
    group: "finance",
    roles: ["owner", "admin"],
    planFeature: "customerLookup",
    badge: null,
  },
  {
    href: "/staff",
    label: "Karyawan",
    icon: Users,
    group: "workspace",
    roles: ["owner", "admin"],
    planFeature: "staffManagement",
    badge: null,
  },
  {
    href: "/subscription",
    label: "Paket",
    icon: Crown,
    group: "workspace",
    roles: ["owner"],
    badge: null,
  },
  {
    href: "/settings",
    label: "Pengaturan",
    icon: Settings,
    group: "workspace",
    roles: ["owner", "admin"],
    badge: null,
  },
];

function isPlainLeftClick(event: React.MouseEvent<HTMLAnchorElement>) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

function SidebarNavLinks({
  visibleNav,
  pathname,
  navigatingTo,
  activeOutletId,
  activeOutletSlug,
  onNavigate,
  onWarm,
  onItemClick,
}: {
  visibleNav: NavItem[];
  pathname: string;
  navigatingTo: string | null;
  activeOutletId?: string;
  activeOutletSlug?: string;
  onNavigate: (href: string, label?: string) => void;
  onWarm: (href: string) => void;
  onItemClick?: () => void;
}) {
  const groupedSections = navGroups
    .map((group) => ({
      ...group,
      items: visibleNav.filter((item) => item.group === group.key),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <nav className="space-y-2.5 px-2.5 py-2.5" aria-label="Navigasi Menu">
      {groupedSections.map((section) => (
        <div key={section.key} className="space-y-0.5">
          <p className="m-0 px-2.5 pb-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#7ab59c]">
            {section.label}
          </p>
          <div className="space-y-0.5">
            {section.items.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));
              const isPendingNav = navigatingTo === item.href;
              const Icon = item.icon;
              const itemHref =
                item.href === "/pos" && activeOutletSlug
                  ? `/pos/${encodeURIComponent(activeOutletSlug)}`
                  : activeOutletId && activeOutletId !== "all"
                    ? `${item.href}?outlet=${encodeURIComponent(activeOutletId)}`
                    : item.href;

              return (
                <Link
                  key={item.href}
                  href={itemHref}
                  onPointerEnter={() => onWarm(itemHref)}
                  onFocus={() => onWarm(itemHref)}
                  onClick={(event) => {
                    if (!isActive && isPlainLeftClick(event)) {
                      onNavigate(item.href, item.label);
                    }
                    if (onItemClick) onItemClick();
                  }}
                  aria-current={isActive ? "page" : undefined}
                  aria-busy={isPendingNav || undefined}
                  className={`group relative flex items-center justify-between rounded-lg px-2 py-1.5 text-[12.5px] font-bold transition-all duration-150 ${
                    isActive
                      ? "bg-white text-[#073d2f] shadow-[0_4px_14px_rgba(0,0,0,0.18)] dark:bg-[#198760] dark:text-white"
                      : isPendingNav
                        ? "bg-white/16 text-white ring-1 ring-[#62d6a5]/60"
                        : "text-[#d2ebe0] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-md transition-colors duration-150 ${
                        isActive
                          ? "bg-[#eaf7f0] text-[#147554] dark:bg-white/18 dark:text-white"
                          : isPendingNav
                            ? "bg-[#62d6a5]/25 text-[#8ce3bc]"
                            : "bg-white/8 text-[#8ce3bc] group-hover:bg-white/14 group-hover:text-white"
                      }`}
                    >
                      {isPendingNav ? (
                        <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
                      ) : (
                        <Icon className="size-3.5" />
                      )}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>

                  {isPendingNav ? (
                    <span className="shrink-0 font-mono text-[9px] font-bold uppercase tracking-wider text-[#8ce3bc]">
                      Memproses
                    </span>
                  ) : item.badge ? (
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider ${
                        isActive
                          ? "bg-[#eaf7f0] text-[#106348] dark:bg-white/18 dark:text-white"
                          : "border border-white/15 bg-white/10 text-[#a8ebd0]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function AppHeader({
  businessName,
  userName,
  outletName,
  outlets = [],
  activeOutletId,
  role = "owner",
  trialDaysRemaining,
  subscriptionExpiredMessage,
  allowDarkMode = false,
  plan,
  children,
}: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileOpenAt, setMobileOpenAt] = useState(pathname);
  const [navigatingState, setNavigatingState] = useState<{
    href: string;
    label: string | null;
    startedAtRoute: string;
  } | null>(null);
  const [overlayReadyFor, setOverlayReadyFor] = useState<string | null>(null);
  const warmedRoutes = useRef(new Set<string>());
  const currentRoute = `${pathname}?${searchParams.toString()}`;
  const isNavigating = Boolean(
    navigatingState &&
      navigatingState.startedAtRoute === currentRoute &&
      pathname !== navigatingState.href &&
      !(navigatingState.href !== "/dashboard" && pathname.startsWith(navigatingState.href)),
  );
  const navigatingTo = isNavigating ? navigatingState?.href ?? null : null;
  const navigatingLabel = isNavigating ? navigatingState?.label ?? null : null;
  const showOverlay = Boolean(navigatingTo && overlayReadyFor === navigatingTo);

  if (mobileOpen && mobileOpenAt !== pathname) {
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!navigatingTo) return;
    // Tampilkan overlay hanya jika transisi >120ms agar halaman cepat langsung berpindah tanpa kedip.
    const showTimer = window.setTimeout(() => {
      setOverlayReadyFor(navigatingTo);
    }, 120);
    // Pengaman singkat bila server mengarahkan balik ke halaman yang sama.
    const clearTimer = window.setTimeout(() => {
      setNavigatingState(null);
      setOverlayReadyFor(null);
    }, 2_500);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(clearTimer);
    };
  }, [navigatingTo]);

  const visibleNav = navItems.filter(
    (item) =>
      item.roles.includes(role) &&
      (!item.planFeature || !plan || hasPlanFeature(plan, item.planFeature)),
  );
  const activeOutletSlug = outlets.find((item) => item.id === activeOutletId)?.slug;
  const cashierHref = activeOutletSlug
    ? `/pos/${encodeURIComponent(activeOutletSlug)}`
    : activeOutletId && activeOutletId !== "all"
      ? `/pos?outlet=${encodeURIComponent(activeOutletId)}`
      : "/pos";
  const isOnPos = pathname === "/pos" || pathname.startsWith("/pos/");
  const activeNav = visibleNav.find(
    (item) =>
      pathname === item.href ||
      (item.href !== "/dashboard" && pathname.startsWith(item.href)),
  );
  const currentSectionLabel =
    activeNav?.label ??
    (pathname.startsWith("/profile")
      ? "Profil Akun"
      : pathname.startsWith("/sales")
        ? "Detail Struk"
        : "Ruang Kerja");
  const ActiveSectionIcon = activeNav?.icon ?? Store;
  const homeHref = role === "cashier" ? cashierHref : "/dashboard";
  const userInitial = (userName ?? businessName).trim().charAt(0).toUpperCase() || "W";

  function handleNavigate(href: string, label?: string) {
    const matchedNav = visibleNav.find(
      (item) => href === item.href || (item.href !== "/dashboard" && href.startsWith(item.href)),
    );
    const resolvedLabel =
      label ??
      matchedNav?.label ??
      (href.startsWith("/profile")
        ? "Profil Akun"
        : href.startsWith("/subscription")
          ? "Paket"
          : href.startsWith("/pos")
            ? "Kasir POS"
            : null);
    setNavigatingState({ href, label: resolvedLabel, startedAtRoute: currentRoute });
  }

  function warmRoute(href: string) {
    // Di mode dev (`next dev --webpack`), prefetch saat hover memicu antrean
    // kompilasi paralel dan justru memperlambat route yang diklik.
    if (process.env.NODE_ENV !== "production") return;
    if (!href || warmedRoutes.current.has(href)) return;
    warmedRoutes.current.add(href);
    router.prefetch(href);
  }

  function openMobileDrawer() {
    setMobileOpen(true);
    setMobileOpenAt(pathname);
  }

  function changeOutlet(nextOutletId: string) {
    const nextOutlet = outlets.find((item) => item.id === nextOutletId);
    const targetOutletLabel = nextOutlet ? nextOutlet.name : "Semua Gerai";
    if (pathname === "/pos" || pathname.startsWith("/pos/")) {
      const targetHref = nextOutlet?.slug ? `/pos/${encodeURIComponent(nextOutlet.slug)}` : "/pos";
      handleNavigate(targetHref, `Kasir · ${targetOutletLabel}`);
      router.push(targetHref);
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    if (nextOutletId && nextOutletId !== "all") {
      params.set("outlet", nextOutletId);
    } else {
      params.delete("outlet");
    }
    const query = params.toString();
    const targetHref = query ? `${pathname}?${query}` : pathname;
    handleNavigate(targetHref, targetOutletLabel);
    router.push(targetHref);
  }

  const roleLabel = {
    owner: "Pemilik Usaha",
    admin: "Admin Gerai",
    cashier: "Kasir",
  }[role];

  const roleIcon = {
    owner: Crown,
    admin: Shield,
    cashier: User,
  }[role];
  const RoleIcon = roleIcon;

  return (
    <div
      data-dashboard-shell
      className="flex min-h-dvh flex-col bg-canvas text-ink dark:bg-[#050505] dark:text-[#f5f5f5] lg:flex-row"
    >
      {/* Top Animated Route Progress Bar */}
      {navigatingTo && (
        <div className="pointer-events-none fixed left-0 right-0 top-0 z-[100] h-[2.5px] overflow-hidden bg-transparent">
          <div className="h-full w-full animate-nav-progress bg-linear-to-r from-[#62d6a5] via-[#23a473] to-[#147554] shadow-[0_0_10px_rgba(35,164,115,0.8)]" />
        </div>
      )}

      {/* Animated "Sedang memproses Data" Overlay saat pindah halaman */}
      <NavigationProcessingOverlay
        visible={showOverlay}
        targetLabel={navigatingLabel}
        withSidebarOffset
      />

      {/* 1. DESKTOP SIGNATURE DARK-EMERALD SIDEBAR RAIL (>= 1024px) */}
      <aside className="z-40 hidden border-r border-white/10 bg-[radial-gradient(260px_200px_at_0%_0%,rgba(98,214,165,0.18),transparent_72%),linear-gradient(180deg,var(--rail-bg)_0%,var(--rail-bg-deep)_100%)] text-[var(--rail-ink)] lg:fixed lg:inset-y-0 lg:flex lg:w-[264px] lg:flex-col">
        {/* Brand Header */}
        <div className="border-b border-white/10 px-3.5 py-2.5">
          <Link
            href={homeHref}
            className="flex items-center gap-2.5 rounded-xl outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#62d6a5]/50"
            aria-label="Beranda wazePOS"
          >
            <span className="relative size-8 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-white shadow-sm">
              <Image src="/logo.png" alt="Logo wazePOS" fill sizes="32px" className="object-cover" />
            </span>
            <div className="min-w-0">
              <span className="block text-[17px] font-extrabold leading-tight tracking-[-0.03em] text-white">
                waze<span className="text-[#72e5b2]">POS</span>
              </span>
              <span className="block truncate text-[11px] font-semibold text-[#b6d6c7]">
                {businessName}
              </span>
            </div>
          </Link>

          {/* Outlet Switcher inside Dark Rail */}
          {outlets.length > 1 && (
            <div className="mt-2.5">
              <label
                htmlFor="sidebar-outlet-switcher"
                className="mb-1 flex items-center gap-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#8bc9ae]"
              >
                <Store className="size-3 text-[#72e5b2]" aria-hidden="true" /> Gerai Aktif
              </label>
              <div className="relative">
                <select
                  id="sidebar-outlet-switcher"
                  value={activeOutletId ?? "all"}
                  onChange={(e) => changeOutlet(e.target.value)}
                  className="h-8 w-full cursor-pointer appearance-none rounded-lg border border-white/15 bg-white/10 pl-2.5 pr-7 text-xs font-bold text-white outline-none transition hover:border-white/30 focus:border-[#72e5b2] focus:bg-white/14"
                >
                  <option value="all" className="bg-[#083f30] text-white">
                    Semua Gerai
                  </option>
                  {outlets.map((item) => (
                    <option key={item.id} value={item.id} className="bg-[#083f30] text-white">
                      {item.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-[#b6d6c7]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Nav Area (compact so standard desktop viewports need no scroll; scrollbar hidden if very short) */}
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <SidebarNavLinks
            visibleNav={visibleNav}
            pathname={pathname}
            navigatingTo={navigatingTo}
            activeOutletId={activeOutletId}
            activeOutletSlug={activeOutletSlug}
            onNavigate={handleNavigate}
            onWarm={warmRoute}
          />

          {/* Trial Alert Card in Desktop Rail */}
          {typeof trialDaysRemaining === "number" && trialDaysRemaining > 0 && (
            <div className="mx-2.5 mb-2 rounded-lg border border-amber-300/25 bg-amber-400/12 px-2.5 py-2 text-amber-100">
              <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-amber-200">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-amber-300" aria-hidden="true" />
                  Trial · sisa {trialDaysRemaining} hari
                </span>
                {role === "owner" && (
                  <Link
                    href="/subscription"
                    className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-amber-200 underline-offset-2 hover:underline"
                  >
                    <span>Pilih</span>
                    <ArrowRight className="size-3" />
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>

        <DashboardAccountFooter
          roleLabel={roleLabel}
          userName={userName}
          outletName={outletName ?? "Gerai Utama"}
          roleIcon={RoleIcon}
          allowDarkMode={allowDarkMode}
          showSettings={role !== "cashier"}
          onNavigate={handleNavigate}
          tone="rail"
        />
      </aside>

      {/* 2. MOBILE DARK-EMERALD TOP NAV BAR (< 1024px) */}
      <header className="sticky top-0 z-30 flex h-15 items-center justify-between border-b border-white/10 bg-[var(--rail-bg)] px-3.5 text-white shadow-sm lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => openMobileDrawer()}
            className="size-9 text-white hover:bg-white/12 hover:text-white"
            aria-label="Buka menu navigasi"
          >
            <Menu className="size-5 text-[#72e5b2]" />
          </Button>

          <Link href={homeHref} className="flex min-w-0 items-center gap-2">
            <span className="relative size-8 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-white">
              <Image src="/logo.png" alt="Logo wazePOS" fill sizes="32px" className="object-cover" />
            </span>
            <div className="min-w-0">
              <span className="block text-sm font-extrabold leading-tight tracking-[-0.03em] text-white">
                waze<span className="text-[#72e5b2]">POS</span>
              </span>
              <span className="block truncate text-[11px] font-semibold text-[#b6d6c7]">
                {businessName}
              </span>
            </div>
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={cashierHref}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-extrabold text-[#073d2f] shadow-xs transition hover:bg-[#eaf7f0]"
          >
            <ShoppingCart className="size-3.5 text-[#198760]" />
            <span>Kasir</span>
          </Link>
        </div>
      </header>

      {/* Mobile Trial Top Warning Bar */}
      {typeof trialDaysRemaining === "number" && trialDaysRemaining > 0 && (
        <aside className="flex items-center justify-between border-b border-warning-border bg-warning-soft px-4 py-1.5 text-[11px] font-semibold text-warning lg:hidden">
          <div className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />
            <span>Trial sisa {trialDaysRemaining} hari</span>
          </div>
          {role === "owner" && (
            <Link href="/subscription" className="font-extrabold underline underline-offset-2">
              Upgrade
            </Link>
          )}
        </aside>
      )}

      {/* 3. MOBILE DARK-EMERALD SLIDE-OVER DRAWER SHEET */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex animate-in fade-in duration-200 lg:hidden">
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs transition-opacity"
            aria-hidden="true"
          />

          <div className="relative flex w-72 max-w-[85vw] flex-col bg-[linear-gradient(180deg,var(--rail-bg)_0%,var(--rail-bg-deep)_100%)] text-white shadow-2xl animate-in slide-in-from-left duration-250">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="relative size-8 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-white">
                  <Image src="/logo.png" alt="Logo wazePOS" fill sizes="32px" className="object-cover" />
                </span>
                <div className="min-w-0">
                  <span className="block text-base font-extrabold leading-tight tracking-tight text-white">
                    waze<span className="text-[#72e5b2]">POS</span>
                  </span>
                  <span className="block truncate text-[11px] text-[#b6d6c7]">
                    {businessName}
                  </span>
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                className="size-8 text-[#b6d6c7] hover:bg-white/10 hover:text-white"
                aria-label="Tutup menu"
              >
                <X className="size-4.5" />
              </Button>
            </div>

            {outlets.length > 1 && (
              <div className="border-b border-white/10 px-4 py-3">
                <label
                  htmlFor="mobile-outlet-switcher"
                  className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#8bc9ae]"
                >
                  Gerai
                </label>
                <div className="relative">
                  <select
                    id="mobile-outlet-switcher"
                    value={activeOutletId ?? "all"}
                    onChange={(e) => {
                      changeOutlet(e.target.value);
                      setMobileOpen(false);
                    }}
                    className="h-9 w-full cursor-pointer appearance-none rounded-xl border border-white/15 bg-white/10 pl-3 pr-8 text-xs font-bold text-white outline-none"
                  >
                    <option value="all" className="bg-[#083f30] text-white">
                      Semua Gerai
                    </option>
                    {outlets.map((item) => (
                      <option key={item.id} value={item.id} className="bg-[#083f30] text-white">
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#b6d6c7]"
                  />
                </div>
              </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <SidebarNavLinks
                visibleNav={visibleNav}
                pathname={pathname}
                navigatingTo={navigatingTo}
                activeOutletId={activeOutletId}
                activeOutletSlug={activeOutletSlug}
                onNavigate={handleNavigate}
                onWarm={warmRoute}
                onItemClick={() => setMobileOpen(false)}
              />
            </div>

            <DashboardAccountFooter
              roleLabel={roleLabel}
              userName={userName}
              outletName={outletName ?? "Gerai Utama"}
              roleIcon={RoleIcon}
              allowDarkMode={allowDarkMode}
              showSettings={role !== "cashier"}
              onNavigate={(href) => {
                setMobileOpen(false);
                handleNavigate(href);
              }}
              tone="rail"
            />
          </div>
        </div>
      )}

      {/* 4. MAIN WORKSPACE COLUMN (Desktop Topbar + Content) */}
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col lg:pl-[264px]">
        {/* Integrated Desktop Sticky Topbar */}
        <div className="sticky top-0 z-30 hidden h-15 items-center justify-between gap-4 border-b border-line bg-card/85 px-6 backdrop-blur-md lg:flex lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-ink">
              <span className="grid size-7 place-items-center rounded-lg border border-brand-soft-border bg-brand-soft text-brand">
                <ActiveSectionIcon className="size-3.5" aria-hidden="true" />
              </span>
              <span className="truncate">{currentSectionLabel}</span>
            </span>
            {outletName && (
              <>
                <span aria-hidden="true" className="text-line-strong">
                  /
                </span>
                <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-line bg-subtle px-2.5 py-1 text-[11px] font-semibold text-ink-secondary">
                  <Store className="size-3 shrink-0 text-brand" aria-hidden="true" />
                  <span className="truncate">{outletName}</span>
                </span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {typeof trialDaysRemaining === "number" && trialDaysRemaining > 0 && role === "owner" && (
              <Link
                href="/subscription"
                className="inline-flex items-center gap-1.5 rounded-full border border-warning-border bg-warning-soft px-3 py-1 text-[11px] font-bold text-warning transition hover:opacity-90"
              >
                <Crown className="size-3" aria-hidden="true" />
                <span>Trial {trialDaysRemaining} hari</span>
              </Link>
            )}

            {!isOnPos && (
              <Button asChild size="sm" className="h-8.5 rounded-xl px-3.5 text-xs">
                <Link
                  href={cashierHref}
                  onClick={(event) => {
                    if (isPlainLeftClick(event)) handleNavigate("/pos", "Kasir POS");
                  }}
                >
                  <ShoppingCart className="size-3.5" aria-hidden="true" />
                  <span>Buka Kasir</span>
                </Link>
              </Button>
            )}

            <Link
              href="/profile"
              onClick={(event) => {
                if (!pathname.startsWith("/profile") && isPlainLeftClick(event)) {
                  handleNavigate("/profile", "Profil Akun");
                }
              }}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-subtle py-1 pl-1 pr-3 text-xs font-bold text-ink transition hover:border-brand/50 hover:bg-brand-soft/60"
              title="Buka profil akun"
            >
              <span className="grid size-6 place-items-center rounded-full bg-brand text-[11px] font-extrabold text-white">
                {userInitial}
              </span>
              <span className="max-w-32 truncate">{userName ?? roleLabel}</span>
            </Link>
          </div>
        </div>

        {subscriptionExpiredMessage && !pathname.startsWith("/subscription") && (
          <div
            role="status"
            className="border-b border-warning-border bg-warning-soft px-4 py-3 text-warning lg:px-8"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-xs leading-relaxed">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="m-0 font-extrabold">
                    Mode lihat data — masa uji coba atau langganan telah berakhir
                  </p>
                  <p className="m-0 mt-0.5 opacity-90">
                    {subscriptionExpiredMessage}{" "}
                    {role !== "owner" &&
                      "Hubungi Pemilik Usaha untuk mengaktifkan paket agar transaksi baru dapat dilanjutkan."}
                  </p>
                </div>
              </div>
              {role === "owner" && (
                <Button asChild size="sm" className="h-8 shrink-0 rounded-lg px-3.5 text-xs">
                  <Link href="/subscription">
                    Aktifkan Paket <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        )}

        {children}
      </div>
    </div>
  );
}

export { AppHeader as AppShell };
