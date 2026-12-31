import type { ReactNode } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

const registerAsidePoints = [
  {
    num: "01",
    label: "Uji coba gratis 7 hari",
    detail: "Coba alur kasir, katalog produk, dan laporan sebelum memilih berlangganan.",
  },
  {
    num: "02",
    label: "Siap pakai di browser",
    detail: "Tanpa instalasi rumit — langsung jalan di laptop, tablet, dan printer thermal.",
  },
  {
    num: "03",
    label: "Skala sesuai kebutuhan",
    detail: "Mulai dari satu gerai di Tumbuh hingga multi-cabang & arus kas di Bisnis.",
  },
];

export function RegisterPageShell({ children }: { children: ReactNode }) {
  return (
    <AuthPageShell
      eyebrow="Mulai uji coba gratis"
      title="Buat akun wazePOS"
      description="Pilih paket uji coba dan lengkapi data akun usaha Anda."
      footerText="Sudah punya akun?"
      footerLinkLabel="Masuk"
      footerHref="/login"
      asideEyebrow="Pendaftaran Usaha"
      asideTitle="Mulai kelola usaha dengan lebih rapi."
      asideDescription="Siapkan katalog, buka kasir, dan pantau penjualan harian tanpa perlu berpindah-pindah catatan."
      asidePoints={registerAsidePoints}
      wide
    >
      {children}
    </AuthPageShell>
  );
}
