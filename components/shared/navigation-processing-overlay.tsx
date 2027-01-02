"use client";

import { createPortal } from "react-dom";
import { Loader2 } from "lucide-react";

type NavigationProcessingOverlayProps = {
  visible: boolean;
  targetLabel?: string | null;
  /** Offset kiri untuk sidebar desktop (264px) pada workspace utama. */
  withSidebarOffset?: boolean;
  /**
   * Render melalui portal ke `document.body` agar `position: fixed` tidak
   * terpotong oleh ancestor yang memakai `backdrop-blur` / `transform` (mis. header admin).
   */
  portal?: boolean;
};

/**
 * Overlay animasi "Sedang memproses Data" saat pengguna mengeklik menu navigasi
 * agar langsung terlihat bahwa tombol sudah diklik dan sedang diproses sistem.
 */
export function NavigationProcessingOverlay({
  visible,
  targetLabel,
  withSidebarOffset = true,
  portal = true,
}: NavigationProcessingOverlayProps) {
  if (!visible) return null;

  const overlay = (
    <div
      className={`pointer-events-none fixed inset-0 z-[90] flex items-center justify-center bg-[#073d2f]/14 px-4 backdrop-blur-[1.5px] animate-in fade-in duration-100 motion-reduce:animate-none dark:bg-black/35 ${
        withSidebarOffset ? "lg:left-[264px]" : ""
      }`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex w-full max-w-[300px] flex-col items-center gap-3.5 rounded-2xl border border-line bg-card px-7 py-6 text-center shadow-[0_20px_50px_rgba(7,61,47,0.18)] dark:border-[#2a2a2a] dark:bg-[#141414] dark:shadow-[0_20px_50px_rgba(0,0,0,0.55)]">
        <div className="relative flex size-13 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl bg-brand/20 animate-ping motion-reduce:animate-none"
          />
          <span className="relative flex size-13 items-center justify-center rounded-2xl border border-brand-soft-border bg-brand-soft text-brand">
            <Loader2 className="size-6 animate-spin motion-reduce:animate-none" strokeWidth={2.3} />
          </span>
        </div>

        <div className="space-y-1">
          <p className="m-0 text-sm font-extrabold tracking-tight text-ink">
            Sedang memproses Data
          </p>
          <p className="m-0 text-xs font-medium text-ink-muted">
            {targetLabel ? `Membuka halaman ${targetLabel}...` : "Mohon tunggu sebentar..."}
          </p>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
          <div className="h-full w-full animate-nav-progress rounded-full bg-linear-to-r from-[#62d6a5] via-[#23a473] to-[#147554]" />
        </div>
      </div>
    </div>
  );

  if (portal && typeof document !== "undefined") {
    return createPortal(overlay, document.body);
  }

  return overlay;
}
