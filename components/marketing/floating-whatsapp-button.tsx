"use client";

import { useEffect, useId, useRef, useState } from "react";
import { trackEvent } from "@/shared/marketing/analytics";
import { TRIAL_DURATION_DAYS } from "@/shared/billing/plans";

export type FloatingWhatsAppButtonProps = {
  generalUrl: string;
  trialUrl: string;
  pricingUrl: string;
  hidden?: boolean;
};

export function WhatsAppMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M12 3a9 9 0 0 0-7.79 13.5L3 21l4.65-1.22A9 9 0 1 0 12 3Z"
        stroke="currentColor"
        strokeWidth="1.95"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        fill="currentColor"
        d="M15.85 14.37c-.21-.1-1.24-.61-1.43-.68-.19-.07-.33-.1-.47.1-.14.21-.54.68-.66.82-.12.14-.24.16-.45.05-.21-.1-.88-.32-1.68-1.03-.62-.55-1.04-1.23-1.16-1.44-.12-.21-.01-.32.09-.42.09-.09.21-.24.31-.36.1-.12.14-.21.21-.35.07-.14.03-.26-.02-.36-.05-.1-.47-1.13-.64-1.55-.17-.4-.34-.35-.47-.36h-.4c-.14 0-.36.05-.55.26-.19.21-.72.7-.72 1.71 0 1.01.74 1.98.84 2.12.1.14 1.45 2.22 3.52 3.11.49.21.88.34 1.18.43.5.16.95.14 1.31.08.4-.06 1.24-.51 1.41-1 .17-.49.17-.91.12-1-.05-.09-.19-.14-.4-.25Z"
      />
    </svg>
  );
}

function CloseIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

function ArrowRightIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export function FloatingWhatsAppButton({
  generalUrl,
  trialUrl,
  pricingUrl,
  hidden = false,
}: FloatingWhatsAppButtonProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const titleId = useId();

  const isVisibleOpen = open && !hidden;

  useEffect(() => {
    if (!isVisibleOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (target instanceof Node && !rootRef.current?.contains(target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isVisibleOpen]);

  const quickTopics = [
    {
      id: "pricing",
      title: "Tanya Paket & Harga",
      description: "Bandingkan paket Tumbuh & Bisnis sesuai kebutuhan gerai",
      href: pricingUrl,
    },
    {
      id: "trial",
      title: `Bantuan Uji Coba ${TRIAL_DURATION_DAYS} Hari`,
      description: "Panduan daftar, input produk, & mulai transaksi kasir",
      href: trialUrl,
    },
    {
      id: "general",
      title: "Konsultasi Umum & Perangkat",
      description: "Cek printer struk 58/80mm, alur usaha, atau pertanyaan lain",
      href: generalUrl,
    },
  ] as const;

  return (
    <div
      ref={rootRef}
      className={`fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex flex-col items-end transition-opacity duration-200 sm:right-[max(1.5rem,env(safe-area-inset-right))] sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))] ${
        hidden ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      aria-hidden={hidden || undefined}
    >
      {isVisibleOpen && (
        <div
          id={panelId}
          role="dialog"
          aria-labelledby={titleId}
          className="mb-3 w-[min(calc(100vw-2rem),340px)] overflow-hidden rounded-2xl border border-[#cdd7d1] bg-white shadow-[0_20px_50px_rgba(7,61,47,0.22),0_4px_14px_rgba(7,61,47,0.08)]"
        >
          <div className="flex items-start justify-between gap-3 bg-[#073d2f] px-4 py-3.5 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#198760] text-white ring-1 ring-white/20">
                <WhatsAppMark size={20} />
              </span>
              <div className="min-w-0">
                <h2 id={titleId} className="m-0 text-[15px] font-extrabold leading-tight text-white">
                  Chat Tim wazePOS
                </h2>
                <p className="m-0 mt-1 flex items-center gap-1.5 text-xs text-[#cfe5db]">
                  <span className="size-2 shrink-0 rounded-full bg-[#7ce4b5]" aria-hidden="true" />
                  <span>Balas cepat via WhatsApp</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label="Tutup panel WhatsApp"
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-white/75 transition-colors hover:bg-white/12 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7ce4b5]"
            >
              <CloseIcon size={16} />
            </button>
          </div>

          <div className="p-3">
            <p className="m-0 mb-2.5 px-1 text-xs font-medium text-[#5a6a62]">
              Pilih topik agar kami bisa langsung membantu:
            </p>
            <div className="grid gap-2">
              {quickTopics.map((topic) => (
                <a
                  key={topic.id}
                  href={topic.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackEvent("click_whatsapp", {
                      source: "floating_widget",
                      topic: topic.id,
                      destination: topic.href,
                    });
                    setOpen(false);
                  }}
                  className="group flex min-h-[54px] items-center justify-between gap-3 rounded-xl border border-[#e1e6e2] bg-[#faf9f5] px-3.5 py-2.5 text-left transition-colors hover:border-[#198760]/45 hover:bg-[#eaf6f0]/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#198760]"
                >
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-bold leading-snug text-[#14201c] group-hover:text-[#073d2f]">
                      {topic.title}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-[#5a6a62]">
                      {topic.description}
                    </span>
                  </span>
                  <span
                    className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-[#147554] ring-1 ring-[#dce4df] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:bg-[#147554] group-hover:text-white group-hover:ring-[#147554] motion-reduce:transform-none"
                    aria-hidden="true"
                  >
                    <ArrowRightIcon size={14} />
                  </span>
                </a>
              ))}
            </div>
          </div>

          <div className="border-t border-[#eef2ef] bg-[#faf9f5] px-4 py-2.5 text-[11px] text-[#64756d]">
            Langsung terhubung ke WhatsApp resmi wazePOS.
          </div>
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        tabIndex={hidden ? -1 : 0}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={isVisibleOpen}
        aria-haspopup="dialog"
        aria-controls={isVisibleOpen ? panelId : undefined}
        aria-label={isVisibleOpen ? "Tutup menu WhatsApp" : "Chat tim wazePOS via WhatsApp"}
        title={isVisibleOpen ? "Tutup menu WhatsApp" : "Chat tim wazePOS via WhatsApp"}
        className={`inline-flex size-[52px] cursor-pointer items-center justify-center rounded-full border border-white/25 text-sm font-bold text-white shadow-[0_12px_28px_rgba(7,61,47,0.28),0_2px_6px_rgba(7,61,47,0.14)] ring-1 ring-[#073d2f]/10 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97] focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-[#198760] motion-reduce:transform-none sm:h-[50px] sm:w-auto sm:gap-2.5 sm:px-4 sm:pr-5 ${
          isVisibleOpen
            ? "bg-[#073d2f] hover:bg-[#0b4f3c]"
            : "bg-[#147554] hover:bg-[#0f6045]"
        }`}
      >
        {isVisibleOpen ? (
          <>
            <CloseIcon size={20} />
            <span className="hidden sm:inline">Tutup</span>
          </>
        ) : (
          <>
            <WhatsAppMark size={25} />
            <span className="hidden sm:inline">Chat WhatsApp</span>
          </>
        )}
      </button>
    </div>
  );
}
