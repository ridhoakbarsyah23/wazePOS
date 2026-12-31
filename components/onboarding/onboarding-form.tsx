"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { businessTypes, onboardingSchema } from "@/shared/validation/onboarding";
import { plans, type PlanId } from "@/shared/billing/plans";

export function OnboardingForm({ selectedPlan }: { selectedPlan: PlanId }) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    const formData = new FormData(event.currentTarget);
    const result = onboardingSchema.safeParse({
      businessName: formData.get("businessName"),
      businessType: formData.get("businessType"),
      outletName: formData.get("outletName"),
      address: formData.get("address") || undefined,
      plan: selectedPlan,
      privacyAccepted: formData.get("privacyAccepted") === "on",
    });

    if (!result.success) {
      setErrorMessage(result.error.issues[0]?.message ?? "Periksa kembali data usaha Anda.");
      return;
    }

    setIsPending(true);
    const response = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(result.data),
    });
    const payload = (await response.json()) as { message?: string };

    if (!response.ok) {
      setErrorMessage(payload.message ?? "Profil usaha belum berhasil disimpan.");
      setIsPending(false);
      return;
    }

    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 grid gap-5" noValidate>
      <div className="flex items-center justify-between gap-4 rounded-xl border border-[#cfe3d9] bg-[#f1fbf6] px-4 py-3 text-sm">
        <span className="text-[#627069]">Uji coba paket</span>
        <strong className="text-[#106348]">{plans[selectedPlan].name}</strong>
      </div>
      <label className="grid gap-2 text-sm font-bold text-[#34443d]">Nama usaha<input className="h-12 rounded-xl border border-[#dbe5df] bg-[#fbfdfc] px-4 outline-none transition focus:border-[#23a473] focus:ring-4 focus:ring-[#23a473]/10" name="businessName" required maxLength={100} placeholder="Contoh: Toko Maju Bersama" disabled={isPending} /></label>
      <label className="grid gap-2 text-sm font-bold text-[#34443d]">Jenis usaha<select className="h-12 rounded-xl border border-[#dbe5df] bg-[#fbfdfc] px-4 outline-none transition focus:border-[#23a473] focus:ring-4 focus:ring-[#23a473]/10" name="businessType" required defaultValue="" disabled={isPending}><option value="" disabled>Pilih jenis usaha</option>{businessTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
      <label className="grid gap-2 text-sm font-bold text-[#34443d]">Nama gerai pertama<input className="h-12 rounded-xl border border-[#dbe5df] bg-[#fbfdfc] px-4 outline-none transition focus:border-[#23a473] focus:ring-4 focus:ring-[#23a473]/10" name="outletName" required maxLength={100} placeholder="Contoh: Gerai Utama" disabled={isPending} /></label>
      <label className="grid gap-2 text-sm font-bold text-[#34443d]">Alamat <span className="font-normal text-[#7b8982]">(opsional)</span><textarea className="min-h-24 resize-y rounded-xl border border-[#dbe5df] bg-[#fbfdfc] px-4 py-3 outline-none transition focus:border-[#23a473] focus:ring-4 focus:ring-[#23a473]/10" name="address" maxLength={300} placeholder="Alamat gerai" disabled={isPending} /></label>
      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#dbe5df] bg-[#fbfdfc] px-4 py-3 text-sm font-semibold leading-6 text-[#34443d]">
        <input
          type="checkbox"
          name="privacyAccepted"
          checked={privacyAccepted}
          disabled={isPending}
          onChange={(event) => setPrivacyAccepted(event.target.checked)}
          className="mt-1 size-4 shrink-0 accent-[#198760]"
        />
        <span>
          Saya telah membaca dan menyetujui{" "}
          <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-bold text-[#198760] underline underline-offset-2">
            Kebijakan Privasi
          </Link>{" "}
          wazePOS.
        </span>
      </label>
      {errorMessage && <p className="m-0 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{errorMessage}</p>}
      <button
        className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-linear-to-br from-[#198760] to-[#106348] px-6 py-3.5 text-[15px] font-bold text-white shadow-[0_10px_24px_rgba(25,135,96,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_13px_29px_rgba(25,135,96,0.3)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#198760]/25 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0"
        type="submit"
        disabled={isPending || !privacyAccepted}
      >
        {isPending ? "Menyiapkan usaha..." : "Simpan dan buka dashboard"}
      </button>
    </form>
  );
}
