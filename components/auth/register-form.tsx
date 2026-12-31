"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PrivacyPolicyDialog } from "@/components/auth/privacy-policy-dialog";
import {
  authInputClass,
  authPrimaryButtonClass,
  PasswordField,
} from "@/components/auth/password-field";
import { GoogleSsoButton } from "@/components/auth/google-sso-button";
import { authClient } from "@/shared/auth/auth-client";
import { registerSchema } from "@/shared/validation/auth";
import { plans, type PlanId } from "@/shared/billing/plans";

type FieldName = "name" | "email" | "password" | "confirmPassword" | "privacyAccepted";
type FieldErrors = Partial<Record<FieldName, string>>;

export function RegisterForm({
  selectedPlan,
  googleSsoEnabled,
}: {
  selectedPlan: PlanId;
  googleSsoEnabled: boolean;
}) {
  const router = useRouter();
  const [plan, setPlan] = useState<PlanId>(selectedPlan);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [errorMessage, setErrorMessage] = useState("");
  const [isPending, setIsPending] = useState(false);

  function clearError(field: FieldName) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setErrorMessage("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const result = registerSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
      privacyAccepted: formData.get("privacyAccepted") === "on",
    });

    if (!result.success) {
      const errors = result.error.flatten().fieldErrors;
      setFieldErrors({
        name: errors.name?.[0],
        email: errors.email?.[0],
        password: errors.password?.[0],
        confirmPassword: errors.confirmPassword?.[0],
        privacyAccepted: errors.privacyAccepted?.[0],
      });
      requestAnimationFrame(() => {
        document.getElementById("register-error-summary")?.focus();
      });
      return;
    }

    setIsPending(true);
    try {
      const response = await authClient.signUp.email({
        name: result.data.name,
        email: result.data.email,
        password: result.data.password,
      });

      if (response.error) {
        setErrorMessage(
          response.error.status === 422 || response.error.status === 400
            ? "Email sudah digunakan atau data akun belum valid."
            : "Akun belum berhasil dibuat. Silakan coba lagi.",
        );
        return;
      }

      try {
        await fetch("/api/auth/privacy-consent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: result.data.email }),
        });
      } catch {
        // Best-effort consent persistence.
      }

      router.replace(`/onboarding?plan=${plan}`);
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server. Silakan coba lagi.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form
      className="mt-6 grid min-w-0 gap-4"
      onSubmit={handleSubmit}
      noValidate
      aria-busy={isPending}
    >
      {(fieldErrors.name ||
        fieldErrors.email ||
        fieldErrors.password ||
        fieldErrors.confirmPassword ||
        fieldErrors.privacyAccepted ||
        errorMessage) && (
        <div
          id="register-error-summary"
          role="alert"
          tabIndex={-1}
          aria-labelledby="register-error-title"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200"
        >
          <p id="register-error-title" className="m-0 text-xs font-extrabold text-red-800">
            Periksa kembali data akun Anda
          </p>
          <ul className="m-0 mt-1.5 grid list-none gap-1 p-0 text-xs font-semibold text-red-700">
            {fieldErrors.name && (
              <li>
                <a href="#register-name" className="underline underline-offset-2 hover:text-red-800">
                  Nama: {fieldErrors.name}
                </a>
              </li>
            )}
            {fieldErrors.email && (
              <li>
                <a href="#register-email" className="underline underline-offset-2 hover:text-red-800">
                  Email: {fieldErrors.email}
                </a>
              </li>
            )}
            {fieldErrors.password && (
              <li>
                <a
                  href="#register-password"
                  className="underline underline-offset-2 hover:text-red-800"
                >
                  Kata sandi: {fieldErrors.password}
                </a>
              </li>
            )}
            {fieldErrors.confirmPassword && (
              <li>
                <a
                  href="#register-confirm-password"
                  className="underline underline-offset-2 hover:text-red-800"
                >
                  Konfirmasi: {fieldErrors.confirmPassword}
                </a>
              </li>
            )}
            {fieldErrors.privacyAccepted && (
              <li>
                <a
                  href="#register-privacy"
                  className="underline underline-offset-2 hover:text-red-800"
                >
                  Privasi: {fieldErrors.privacyAccepted}
                </a>
              </li>
            )}
            {!fieldErrors.name &&
              !fieldErrors.email &&
              !fieldErrors.password &&
              !fieldErrors.confirmPassword &&
              !fieldErrors.privacyAccepted &&
              errorMessage && <li>{errorMessage}</li>}
          </ul>
        </div>
      )}

      {/* Segmented Trial Plan Picker */}
      <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
        <legend className="mb-1.5 px-0 text-xs font-bold text-[#2b3b34]">
          Pilih paket uji coba
        </legend>
        <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2">
          {(["tumbuh", "bisnis"] as const).map((planId) => {
            const selected = plan === planId;
            return (
              <button
                key={planId}
                type="button"
                disabled={isPending}
                aria-pressed={selected}
                onClick={() => {
                  setPlan(planId);
                  window.history.replaceState(null, "", `/register?plan=${planId}`);
                }}
                className={`relative min-w-0 cursor-pointer rounded-xl border px-3.5 py-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#198760]/18 motion-reduce:transition-none ${
                  selected
                    ? "border-[#073d2f] bg-[#eaf6f0]/65"
                    : "border-[#d8e1dc] bg-white hover:border-[#9eb7aa] hover:bg-[#faf9f5]"
                }`}
              >
                <span
                  className={`block pr-6 text-[13px] font-extrabold ${
                    selected ? "text-[#073d2f]" : "text-[#26362f]"
                  }`}
                >
                  {plans[planId].name}
                </span>
                <span className="auth-mono mt-1 block text-[11px] font-semibold text-[#5a6a62]">
                  Rp {plans[planId].annualPrice.toLocaleString("id-ID")} / tahun
                </span>
                <span
                  className={`absolute right-3 top-3 grid size-4.5 place-items-center rounded-full border ${
                    selected
                      ? "border-[#073d2f] bg-[#073d2f] text-white"
                      : "border-[#c7d4cd] text-transparent"
                  }`}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-2.5 fill-none stroke-current"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Account Inputs */}
      <div className="grid min-w-0 items-start gap-3.5 sm:grid-cols-2">
        <div className="grid min-w-0 gap-1.5">
          <label htmlFor="register-name" className="text-xs font-bold text-[#2b3b34]">
            Nama lengkap
          </label>
          <input
            id="register-name"
            className={`${authInputClass} ${
              fieldErrors.name ? "!border-red-400 !ring-4 !ring-red-100" : ""
            }`}
            name="name"
            type="text"
            autoComplete="name"
            required
            placeholder="Nama lengkap Anda"
            disabled={isPending}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "register-name-error" : undefined}
            onInput={() => clearError("name")}
          />
          {fieldErrors.name && (
            <span id="register-name-error" className="text-xs font-semibold text-red-600">
              {fieldErrors.name}
            </span>
          )}
        </div>

        <div className="grid min-w-0 gap-1.5">
          <label htmlFor="register-email" className="text-xs font-bold text-[#2b3b34]">
            Email
          </label>
          <input
            id="register-email"
            className={`${authInputClass} ${
              fieldErrors.email ? "!border-red-400 !ring-4 !ring-red-100" : ""
            }`}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            placeholder="nama@email.com"
            disabled={isPending}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
            onInput={() => clearError("email")}
          />
          {fieldErrors.email && (
            <span id="register-email-error" className="text-xs font-semibold text-red-600">
              {fieldErrors.email}
            </span>
          )}
        </div>

        <PasswordField
          id="register-password"
          name="password"
          label="Kata sandi"
          placeholder="Minimal 8 karakter"
          autoComplete="new-password"
          disabled={isPending}
          error={fieldErrors.password}
          onInput={() => clearError("password")}
        />
        <PasswordField
          id="register-confirm-password"
          name="confirmPassword"
          label="Konfirmasi kata sandi"
          placeholder="Ulangi kata sandi"
          autoComplete="new-password"
          disabled={isPending}
          error={fieldErrors.confirmPassword}
          onInput={() => clearError("confirmPassword")}
        />
      </div>

      {/* Privacy Policy Consent */}
      <div className="grid gap-1.5">
        <div
          className={`flex min-h-11 items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-5 text-[#495b53] ${
            privacyAccepted
              ? "border-[#c2dfd1] bg-[#eaf6f0]/50"
              : "border-[#e1e6e2] bg-[#faf9f5]"
          }`}
        >
          <input
            id="register-privacy"
            name="privacyAccepted"
            type="checkbox"
            checked={privacyAccepted}
            disabled={isPending}
            aria-invalid={Boolean(fieldErrors.privacyAccepted)}
            aria-describedby={fieldErrors.privacyAccepted ? "register-privacy-error" : undefined}
            readOnly
            onClick={(e) => {
              if (!privacyAccepted) {
                e.preventDefault();
                setPrivacyOpen(true);
              }
            }}
            className="mt-0.5 size-4 shrink-0 accent-[#073d2f]"
          />
          <p className="m-0">
            <label htmlFor="register-privacy" className="cursor-pointer font-medium">
              Saya telah membaca dan menyetujui
            </label>{" "}
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setPrivacyOpen(true)}
              className="cursor-pointer rounded-sm font-bold text-[#147554] underline underline-offset-2 hover:text-[#073d2f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198760]"
            >
              Kebijakan Privasi
            </button>{" "}
            wazePOS.{" "}
            {!privacyAccepted && (
              <span className="text-[#6c7b74]">(Buka dan baca hingga akhir untuk mencentang)</span>
            )}
          </p>
        </div>
        {fieldErrors.privacyAccepted && (
          <span id="register-privacy-error" className="text-xs font-semibold text-red-600">
            {fieldErrors.privacyAccepted}
          </span>
        )}
      </div>

      {/* Submit + Google SSO */}
      <div className={`grid items-start gap-2.5 ${googleSsoEnabled ? "sm:grid-cols-2" : ""}`}>
        <button
          className={authPrimaryButtonClass}
          type="submit"
          disabled={isPending || !privacyAccepted}
        >
          {isPending && (
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
          )}
          {isPending ? "Membuat akun..." : "Buat akun"}
        </button>
        {googleSsoEnabled && (
          <GoogleSsoButton
            flow="register"
            selectedPlan={plan}
            disabled={isPending}
            privacyAccepted={privacyAccepted}
            showEmailDivider={false}
            onRequestPrivacyDialog={() => setPrivacyOpen(true)}
          />
        )}
      </div>

      {privacyOpen && (
        <PrivacyPolicyDialog
          onClose={() => setPrivacyOpen(false)}
          onScrolledToBottom={() => {
            if (!privacyAccepted) {
              setPrivacyAccepted(true);
              clearError("privacyAccepted");
            }
          }}
        />
      )}
    </form>
  );
}
