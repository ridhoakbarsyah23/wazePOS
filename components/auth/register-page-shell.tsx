import type { ReactNode } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { TRIAL_DURATION_DAYS } from "@/shared/billing/plans";

export function RegisterPageShell({ children }: { children: ReactNode }) {
  return (
    <AuthPageShell
      title="Buat akun wazePOS"
      description={`Uji coba gratis ${TRIAL_DURATION_DAYS} hari.`}
      footerText="Sudah punya akun?"
      footerLinkLabel="Masuk"
      footerHref="/login"
      wide
    >
      {children}
    </AuthPageShell>
  );
}
