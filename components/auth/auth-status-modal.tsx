"use client";

import { CheckCircle2, Loader2 } from "lucide-react";

export type AuthStatus = "idle" | "checking" | "success";

export function AuthStatusModal({
  status,
  message = "Memeriksa akun...",
}: {
  status: AuthStatus;
  message?: string;
}) {
  if (status === "idle") return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#073d2f]/25 px-4 backdrop-blur-xs animate-in fade-in duration-150 motion-reduce:animate-none"
      aria-live="assertive"
      role="status"
    >
      <div className="flex w-full max-w-xs flex-col items-center gap-4 rounded-2xl border border-[#dce6e0] bg-white px-7 py-8 text-center shadow-[0_20px_50px_rgba(7,61,47,0.16)]">
        <div
          className={`flex size-14 items-center justify-center rounded-2xl ${
            status === "checking"
              ? "bg-[#eaf6f0] text-[#147554]"
              : "bg-[#073d2f] text-[#7ce4b5]"
          }`}
        >
          {status === "checking" ? (
            <Loader2 className="size-6 animate-spin" strokeWidth={2.2} />
          ) : (
            <CheckCircle2 className="size-7" strokeWidth={2.2} />
          )}
        </div>
        <div className="grid gap-1">
          <h3 className="m-0 text-base font-extrabold tracking-tight text-[#14201c]">
            {status === "checking" ? message : "Berhasil Masuk"}
          </h3>
          <p className="m-0 text-xs font-medium text-[#5a6a62]">
            {status === "checking" ? "Mohon tunggu sebentar..." : "Mengarahkan ke ruang kerja..."}
          </p>
        </div>
      </div>
    </div>
  );
}
