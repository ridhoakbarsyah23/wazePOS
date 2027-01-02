"use client";

import { useEffect, useRef, useState, type UIEvent } from "react";
import { Check, X } from "lucide-react";
import { PrivacyPolicyContent } from "@/components/shared/privacy-policy-content";

export function PrivacyPolicyDialog({
  onClose,
  onScrolledToBottom,
}: {
  onClose: () => void;
  onScrolledToBottom?: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reachedBottom, setReachedBottom] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    // Beri toleransi 24px dari bawah
    if (target.scrollHeight - target.scrollTop - target.clientHeight < 24) {
      setReachedBottom(true);
      onScrolledToBottom?.();
    }
  };

  function handleAcceptAndClose() {
    setReachedBottom(true);
    onScrolledToBottom?.();
    dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="register-privacy-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) {
          event.currentTarget.close();
        }
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-[#dce7e1] bg-white p-0 text-[#15211d] shadow-2xl backdrop:bg-[#09271d]/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[calc(100dvh-2rem-2px)] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#dce7e1] px-5 py-4 sm:px-6">
          <div>
            <h2 id="register-privacy-title" className="m-0 text-lg font-extrabold">
              Kebijakan Privasi
            </h2>
            <p className="m-0 mt-0.5 text-xs text-[#627069]">
              Ringkas, transparan, dan data Anda 100% milik Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Tutup kebijakan privasi"
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-[#556961] hover:bg-[#f0faf5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198760]"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div
          className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-6"
          onScroll={handleScroll}
        >
          <PrivacyPolicyContent />
        </div>

        <footer className="flex shrink-0 flex-col gap-2 border-t border-[#dce7e1] bg-[#faf9f5] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="m-0 text-xs text-[#556961]">
            {reachedBottom
              ? "Terima kasih telah membaca Kebijakan Privasi."
              : "Anda dapat meninjau ringkasan di atas lalu klik setuju."}
          </p>
          <button
            type="button"
            onClick={handleAcceptAndClose}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#073d2f] px-4 text-xs font-bold text-white transition hover:bg-[#147554] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#198760]/20"
          >
            <Check className="size-4" aria-hidden="true" />
            <span>Saya Memahami &amp; Setuju</span>
          </button>
        </footer>
      </div>
    </dialog>
  );
}
