"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { GoogleSsoButton } from "@/components/auth/google-sso-button";
import {
  authInputClass,
  authPrimaryButtonClass,
  PasswordField,
} from "@/components/auth/password-field";
import { authClient } from "@/shared/auth/auth-client";
import { loginSchema } from "@/shared/validation/auth";
import { AuthStatusModal, type AuthStatus } from "@/components/auth/auth-status-modal";
import type { PlanId } from "@/shared/billing/plans";

type FieldErrors = Partial<Record<"email" | "password", string>>;

export function LoginForm({
  googleSsoEnabled,
  selectedPlan,
}: {
  googleSsoEnabled: boolean;
  selectedPlan: PlanId;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [errorMessage, setErrorMessage] = useState("");
  const [loginStatus, setLoginStatus] = useState<AuthStatus>("idle");
  const [isNavigating, startNavigation] = useTransition();
  const isPending = loginStatus !== "idle" || isNavigating;

  function clearError(field: keyof FieldErrors) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setErrorMessage("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const result = loginSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    if (!result.success) {
      const errors = result.error.flatten().fieldErrors;
      const nextErrors = { email: errors.email?.[0], password: errors.password?.[0] };
      setFieldErrors(nextErrors);
      requestAnimationFrame(() => {
        document.getElementById("login-error-summary")?.focus();
      });
      return;
    }

    setLoginStatus("checking");
    try {
      const response = await authClient.signIn.email({
        email: result.data.email,
        password: result.data.password,
        rememberMe: formData.get("rememberMe") === "on",
      });

      if (response.error) {
        const code = (response.error as { code?: string }).code;
        if (response.error.status === 403 && code === "EMAIL_NOT_VERIFIED") {
          startNavigation(() => {
            router.replace(`/verify-email?email=${encodeURIComponent(result.data.email)}`);
          });
          return;
        }
        setErrorMessage("Email atau kata sandi tidak sesuai.");
        setLoginStatus("idle");
        return;
      }

      let destination = "/auth/continue";
      try {
        const destinationResponse = await fetch("/api/auth/destination", {
          method: "GET",
          cache: "no-store",
          credentials: "include",
        });
        if (destinationResponse.ok) {
          const payload = (await destinationResponse.json()) as { destination?: unknown };
          if (payload.destination === "/admin" || payload.destination === "/dashboard") {
            destination = payload.destination;
          }
        }
      } catch {
        // Server continuation akan menentukan tujuan dari sesi yang baru dibuat.
      }

      setLoginStatus("success");
      await new Promise((resolve) => setTimeout(resolve, 900));

      startNavigation(() => {
        router.replace(destination);
      });
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server. Silakan coba lagi.");
      setLoginStatus("idle");
    }
  }

  return (
    <>
      <AuthStatusModal status={loginStatus} />
      <form
        className="mt-6 grid min-w-0 gap-4"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={isPending}
      >
        {googleSsoEnabled && (
          <GoogleSsoButton flow="login" selectedPlan={selectedPlan} disabled={isPending} />
        )}

        {(fieldErrors.email || fieldErrors.password || errorMessage) && (
          <div
            id="login-error-summary"
            role="alert"
            tabIndex={-1}
            aria-labelledby="login-error-title"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200"
          >
            <p id="login-error-title" className="m-0 text-xs font-extrabold text-red-800">
              Periksa kembali data masuk Anda
            </p>
            <ul className="m-0 mt-1.5 grid list-none gap-1 p-0 text-xs font-semibold text-red-700">
              {fieldErrors.email && (
                <li>
                  <a href="#login-email" className="underline underline-offset-2 hover:text-red-800">
                    Email: {fieldErrors.email}
                  </a>
                </li>
              )}
              {fieldErrors.password && (
                <li>
                  <a
                    href="#login-password"
                    className="underline underline-offset-2 hover:text-red-800"
                  >
                    Kata sandi: {fieldErrors.password}
                  </a>
                </li>
              )}
              {!fieldErrors.email && !fieldErrors.password && errorMessage && (
                <li>{errorMessage}</li>
              )}
            </ul>
          </div>
        )}

        <div className="grid min-w-0 gap-1.5">
          <label htmlFor="login-email" className="text-xs font-bold text-[#2b3b34]">
            Email
          </label>
          <input
            id="login-email"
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
            aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
            onInput={() => clearError("email")}
          />
          {fieldErrors.email && (
            <span id="login-email-error" className="text-xs font-semibold text-red-600">
              {fieldErrors.email}
            </span>
          )}
        </div>

        <PasswordField
          id="login-password"
          name="password"
          label="Kata sandi"
          placeholder="Masukkan kata sandi"
          autoComplete="current-password"
          disabled={isPending}
          error={fieldErrors.password}
          onInput={() => clearError("password")}
        />

        <div className="flex flex-col items-start gap-2 text-xs min-[380px]:flex-row min-[380px]:items-center min-[380px]:justify-between">
          <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#4b5d55]">
            <input
              name="rememberMe"
              type="checkbox"
              defaultChecked
              disabled={isPending}
              className="size-4 accent-[#073d2f]"
            />
            Tetap masuk
          </label>
          <Link
            href="/forgot-password"
            className="font-bold text-[#147554] underline-offset-4 transition-colors hover:text-[#073d2f] hover:underline"
          >
            Lupa kata sandi?
          </Link>
        </div>

        {searchParams.get("reset") === "success" && (
          <div className="flex items-center gap-2 rounded-xl border border-[#c8e4d5] bg-[#eaf6f0] p-3.5 text-xs font-semibold text-[#0e573e]">
            <CheckCircle2 className="size-4 shrink-0 text-[#147554]" />
            <span>
              Kata sandi berhasil diperbarui! Silakan masuk dengan kata sandi baru Anda.
            </span>
          </div>
        )}

        <button className={authPrimaryButtonClass} type="submit" disabled={isPending}>
          {isPending && (
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
          )}
          {isPending ? "Memeriksa akun..." : "Masuk"}
        </button>
      </form>
    </>
  );
}
