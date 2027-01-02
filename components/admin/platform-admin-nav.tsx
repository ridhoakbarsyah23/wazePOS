"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CreditCard,
  History,
  Inbox,
  LayoutDashboard,
  Loader2,
  Repeat2,
  Users,
} from "lucide-react";
import { NavigationProcessingOverlay } from "@/components/shared/navigation-processing-overlay";
import { cn } from "@/shared/utils";

const links = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Daftar akun", icon: Users, exact: false },
  { href: "/admin/businesses", label: "Daftar usaha", icon: Building2, exact: false },
  { href: "/admin/leads", label: "Leads", icon: Inbox, exact: false },
  { href: "/admin/subscriptions", label: "Langganan", icon: Repeat2, exact: false },
  { href: "/admin/payments", label: "Pembayaran", icon: CreditCard, exact: false },
  { href: "/admin/audit", label: "Audit", icon: History, exact: false },
];

export function PlatformAdminNav() {
  const pathname = usePathname() ?? "/admin";
  const router = useRouter();
  const warmedRoutes = useRef(new Set<string>());
  const [navigatingState, setNavigatingState] = useState<{
    href: string;
    label: string;
    startedAtPathname: string;
  } | null>(null);
  const [overlayReadyFor, setOverlayReadyFor] = useState<string | null>(null);

  const isNavigating = Boolean(
    navigatingState && navigatingState.startedAtPathname === pathname,
  );
  const navigatingTo = isNavigating ? navigatingState?.href ?? null : null;
  const navigatingLabel = isNavigating ? navigatingState?.label ?? null : null;
  const showOverlay = Boolean(navigatingTo && overlayReadyFor === navigatingTo);

  function warmRoute(href: string) {
    // Hindari prefetch saat hover di mode dev agar webpack tidak menumpuk kompilasi.
    if (process.env.NODE_ENV !== "production") return;
    if (warmedRoutes.current.has(href)) return;
    warmedRoutes.current.add(href);
    router.prefetch(href);
  }

  useEffect(() => {
    if (!navigatingTo) return;
    const showTimer = window.setTimeout(() => {
      setOverlayReadyFor(navigatingTo);
    }, 120);
    const clearTimer = window.setTimeout(() => {
      setNavigatingState(null);
      setOverlayReadyFor(null);
    }, 2_500);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(clearTimer);
    };
  }, [navigatingTo]);

  return (
    <>
      <NavigationProcessingOverlay
        visible={showOverlay}
        targetLabel={navigatingLabel}
        withSidebarOffset={false}
      />
      <nav aria-label="Navigasi Dashboard Admin" className="w-full min-w-0">
        <ul className="grid w-full min-w-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {links.map((link) => {
            const isActive = link.exact
              ? pathname === link.href
              : pathname === link.href || pathname.startsWith(`${link.href}/`);
            const isPendingNav = navigatingTo === link.href;
            const Icon = link.icon;
            return (
              <li key={link.href} className="min-w-0 last:odd:col-span-2 sm:last:odd:col-span-1">
                <Link
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  aria-busy={isPendingNav || undefined}
                  onPointerEnter={() => warmRoute(link.href)}
                  onFocus={() => warmRoute(link.href)}
                  onClick={(event) => {
                    if (
                      !isActive &&
                      event.button === 0 &&
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.shiftKey &&
                      !event.altKey
                    ) {
                      setNavigatingState({
                        href: link.href,
                        label: link.label,
                        startedAtPathname: pathname,
                      });
                    }
                  }}
                  className={cn(
                    "flex h-10 w-full min-w-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-xs font-extrabold transition duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#198760]/30 sm:h-9 sm:w-auto sm:min-w-[104px] sm:justify-start sm:px-3.5 motion-reduce:transition-none",
                    isActive
                      ? "border-[#0b503d] bg-gradient-to-b from-[#198760] to-[#147554] text-white shadow-[0_8px_20px_rgba(20,117,84,0.3)] hover:from-[#1ba36f] hover:to-[#147554] dark:border-[#198760] dark:shadow-none"
                      : isPendingNav
                        ? "border-[#198760] bg-[#eaf7f0] text-[#106348] dark:border-[#62d6a5] dark:bg-[#198760]/20 dark:text-[#62d6a5]"
                        : "border-[#dfe8e3] bg-white text-[#527066] hover:-translate-y-px hover:border-[#9ac3b0] hover:text-[#106348] hover:shadow-[0_8px_20px_rgba(16,65,48,0.1)] dark:border-[#303030] dark:bg-[#151515] dark:text-[#d4d4d4] dark:hover:border-[#3f3f3f] dark:hover:bg-[#202020] dark:hover:text-[#62d6a5] dark:hover:shadow-none motion-reduce:transform-none",
                  )}
                >
                  {isPendingNav ? (
                    <Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="min-w-0 truncate">{link.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
