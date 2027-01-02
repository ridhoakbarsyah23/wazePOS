"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { MoreHorizontal, Settings, UserRound } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { DashboardThemeToggle } from "@/components/dashboard/dashboard-theme-toggle";

type DashboardAccountFooterProps = {
  roleLabel: string;
  userName?: string;
  outletName: string;
  roleIcon: React.ComponentType<{ className?: string }>;
  allowDarkMode: boolean;
  showSettings: boolean;
  onNavigate?: (href: string) => void;
  tone?: "rail" | "surface";
};

export function DashboardAccountFooter({
  roleLabel,
  userName,
  outletName,
  roleIcon: RoleIcon,
  allowDarkMode,
  showSettings,
  onNavigate,
  tone = "surface",
}: DashboardAccountFooterProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const isRail = tone === "rail";

  useEffect(() => {
    if (!menuOpen) return;

    function closeOnOutsideClick(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  function handleMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;

    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [],
    );
    if (items.length === 0) return;

    event.preventDefault();
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    const nextIndex =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : event.key === "ArrowDown"
            ? (currentIndex + 1) % items.length
            : (currentIndex - 1 + items.length) % items.length;
    items[nextIndex]?.focus();
  }

  return (
    <div
      ref={menuRef}
      className={
        isRail
          ? "relative border-t border-white/10 bg-black/15 px-3 py-2.5"
          : "relative border-t border-line-subtle bg-subtle/60 p-3.5"
      }
    >
      <div className="flex items-center gap-2">
        <span
          className={
            isRail
              ? "grid size-8 shrink-0 place-items-center rounded-lg border border-white/15 bg-white/10 text-[#72e5b2]"
              : "grid size-9 shrink-0 place-items-center rounded-xl border border-brand-soft-border bg-brand-soft text-brand"
          }
        >
          <RoleIcon className="size-3.5" />
        </span>

        <div className="min-w-0 flex-1">
          <p
            className={
              isRail
                ? "m-0 truncate text-xs font-extrabold text-white"
                : "m-0 truncate text-xs font-extrabold text-ink"
            }
            title={userName ?? roleLabel}
          >
            {userName ?? roleLabel}
          </p>
          <p
            className={
              isRail
                ? "m-0 truncate text-[10.5px] text-[#a8cebe]"
                : "m-0 mt-0.5 truncate text-[11px] text-ink-muted"
            }
            title={`${roleLabel} - ${outletName}`}
          >
            {roleLabel} - {outletName}
          </p>
        </div>

        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMenuOpen((current) => !current)}
          aria-label="Buka menu akun"
          aria-haspopup="menu"
          aria-controls={menuOpen ? menuId : undefined}
          aria-expanded={menuOpen}
          className={
            isRail
              ? "grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-white/15 bg-white/8 text-[#d2ebe0] transition hover:border-white/30 hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#72e5b2]/50"
              : "grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-line bg-card text-ink-secondary transition hover:border-brand/50 hover:bg-surface-hover hover:text-brand-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          }
        >
          <MoreHorizontal className="size-4" />
        </button>
      </div>

      {menuOpen && (
        <div
          id={menuId}
          role="menu"
          aria-label="Menu akun"
          onKeyDown={handleMenuKeyDown}
          className="absolute inset-x-3.5 bottom-full z-50 mb-2 min-w-0 rounded-2xl border border-line bg-card p-1.5 text-ink shadow-[var(--shadow-elevated)]"
        >
          <Link
            href="/profile"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onNavigate?.("/profile");
            }}
            className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-bold text-ink-secondary transition hover:bg-surface-hover hover:text-brand-deep"
          >
            <UserRound className="size-4" />
            <span>Profil akun</span>
          </Link>

          {showSettings && (
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onNavigate?.("/settings");
              }}
              className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-xs font-bold text-ink-secondary transition hover:bg-surface-hover hover:text-brand-deep"
            >
              <Settings className="size-4" />
              <span>Pengaturan</span>
            </Link>
          )}

          {allowDarkMode && (
            <div className="mt-1 flex min-h-11 items-center justify-between gap-3 rounded-xl border-t border-line-subtle px-3 pt-1 text-ink-secondary transition hover:bg-surface-hover">
              <div className="min-w-0">
                <p className="m-0 text-xs font-bold">Mode tampilan</p>
                <p className="m-0 text-[10px] text-ink-muted">Gelap atau terang</p>
              </div>
              <DashboardThemeToggle enabled asMenuItem />
            </div>
          )}
        </div>
      )}

      <LogoutButton
        onOpen={() => setMenuOpen(false)}
        className={
          isRail
            ? "mt-2 min-h-8 w-full justify-center gap-1.5 rounded-lg border border-rose-300/20 bg-rose-500/10 px-3 text-xs font-bold text-rose-200 transition-colors hover:border-rose-300/35 hover:bg-rose-500/20 hover:text-white"
            : "mt-2.5 min-h-9 w-full justify-center gap-2 rounded-xl border border-danger-border bg-card px-3 text-xs font-bold text-danger transition-colors hover:bg-danger-soft"
        }
      />
    </div>
  );
}
