"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Info, LoaderCircle, Mail, MailCheck } from "lucide-react";
import { authInputClass, authPrimaryButtonClass } from "@/components/auth/password-field";
import { authClient } from "@/shared/auth/auth-client";
import { forgotPasswordSchema } from "@/shared/validation/auth";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    const result = forgotPasswordSchema.safeParse({ email });
    if (!result.success) {
      setErrorMessage("Masukkan alamat email yang valid.");
      return;
    }

    setIsPending(true);
    try {
      const { error } = await authClient.requestPasswordReset({
        email: result.data.email,
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        setErrorMessage("Permintaan gagal. Silakan tunggu sebentar lalu coba lagi.");
        return;
      }

      setSubmittedEmail(result.data.email);
      setIsSubmitted(true);
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server. Silakan periksa koneksi Anda.");
    } finally {
      setIsPending(false);
    }
  }

  function handleUseAnotherEmail() {
    setIsSubmitted(false);
    setErrorMessage("");
    requestAnimationFrame(() => {
      document.getElementById("forgot-email")?.focus();
    });
  }

  return (
    <div className="mt-6 min-w-0">
      {isSubmitted ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-2xl border border-[#c8e5d6] bg-[#eef8f2] p-4 sm:p-5"
          >
            <div className="flex items-start gap-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#d6f0e2] text-[#147554]">
                <MailCheck className="size-4.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="m-0 text-sm font-extrabold text-[#0d4d38]">
                  Tautan Reset Terkirim
                </p>
                <p className="m-0 mt-1.5 text-xs leading-relaxed text-[#25634d]">
                  Jika email{" "}
                  <strong className="break-all font-bold text-[#0b3f2e]">
                    {submittedEmail}
                  </strong>{" "}
                  terdaftar, tautan atur ulang kata sandi telah dikirim. Periksa kotak masuk
                  atau folder spam Anda.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#e3eae6] bg-[#f8faf9] p-3.5 sm:p-4">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 size-4 shrink-0 text-[#147554]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="m-0 text-xs font-bold text-[#24362f]">Tips Akun Karyawan</p>
                <p className="m-0 mt-1 text-xs leading-relaxed text-[#5a6a62]">
                  Jika Anda staf kasir atau admin gerai, Pemilik Toko (Owner) juga dapat
                  mereset kata sandi Anda langsung dari menu Karyawan.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-2.5 pt-1">
            <Link href="/login" className={authPrimaryButtonClass}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Kembali ke Halaman Masuk</span>
            </Link>
            <button
              type="button"
              onClick={handleUseAnotherEmail}
              className="flex h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-[#cfdcd5] bg-white px-4 text-sm font-bold text-[#263c33] transition-colors duration-150 hover:border-[#94c5ad] hover:bg-[#f6fbf8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#198760]/15"
            >
              Gunakan email lain
            </button>
          </div>
        </div>
      ) : (
        <form
          className="grid min-w-0 gap-4"
          onSubmit={handleSubmit}
          noValidate
          aria-busy={isPending}
        >
          <div className="grid min-w-0 gap-1.5">
            <label htmlFor="forgot-email" className="text-xs font-bold text-[#2b3b34]">
              Alamat Email Terdaftar
            </label>
            <div className="relative min-w-0">
              <input
                id="forgot-email"
                className={`${authInputClass} pl-10 ${
                  errorMessage ? "!border-red-400 !ring-4 !ring-red-100" : ""
                }`}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                placeholder="nama@email.com"
                value={email}
                aria-invalid={Boolean(errorMessage)}
                aria-describedby={errorMessage ? "forgot-email-error" : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage("");
                }}
                disabled={isPending}
              />
              <Mail
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#82928a]"
              />
            </div>
          </div>

          {errorMessage && (
            <p
              id="forgot-email-error"
              className="m-0 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-semibold text-red-700"
              role="alert"
            >
              {errorMessage}
            </p>
          )}

          <button
            className={authPrimaryButtonClass}
            type="submit"
            disabled={isPending || !email.trim()}
          >
            {isPending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            {isPending ? "Mengirim tautan..." : "Kirim Instruksi Reset"}
          </button>
        </form>
      )}
    </div>
  );
}
