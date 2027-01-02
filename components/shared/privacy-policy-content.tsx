import { CheckCircle2, Database, Lock, ShieldCheck, UserCheck } from "lucide-react";
import { getWhatsAppUrl } from "@/shared/config/site";
import { TRIAL_DURATION_DAYS } from "@/shared/billing/plans";

const commitments = [
  {
    icon: UserCheck,
    title: "Data 100% milik Anda",
    text: "Kami tidak pernah menjual, menyewakan, atau memakai data bisnis maupun pelanggan Anda untuk iklan.",
  },
  {
    icon: Lock,
    title: "Keamanan berlapis",
    text: "Koneksi terenkripsi HTTPS, kata sandi di-hash satu arah, isolasi data antar-usaha, dan hak akses per peran.",
  },
  {
    icon: Database,
    title: "Data aman saat ganti paket",
    text: `Saat uji coba ${TRIAL_DURATION_DAYS} hari habis atau Anda naik/turun paket, data tidak dihapus dan tetap bisa dilihat.`,
  },
  {
    icon: ShieldCheck,
    title: "Kendali penuh di tangan Anda",
    text: "Anda berhak melihat, memperbaiki, mengekspor, atau meminta penghapusan akun & data kapan saja.",
  },
] as const;

const sections: Array<{
  title: string;
  intro?: string;
  points: string[];
}> = [
  {
    title: "1. Kepemilikan Data Usaha",
    points: [
      "Seluruh data yang Anda masukkan ke wazePOS — termasuk katalog produk, stok, data pelanggan, transaksi penjualan, arus kas, dan laporan — sepenuhnya tetap menjadi milik Anda sebagai Pemilik Usaha.",
      "wazePOS hanya memproses data tersebut untuk menjalankan aplikasi kasir dan layanan pendukung yang Anda gunakan.",
    ],
  },
  {
    title: "2. Data yang Kami Kumpulkan",
    intro: "Kami hanya mengumpulkan data yang benar-benar diperlukan agar aplikasi berjalan dengan baik:",
    points: [
      "Data akun: nama, alamat email, kata sandi (disimpan dalam bentuk terenkripsi/hash, bukan teks asli), dan waktu persetujuan kebijakan ini.",
      "Data operasional usaha: nama usaha, gerai, kategori, produk, persediaan stok, transaksi kasir, arus kas, daftar pelanggan, serta akun staf yang Anda buat.",
      "Data langganan: pilihan paket, siklus penagihan, nomor order, serta informasi transfer bank bila menggunakan transfer manual. Kami tidak menyimpan nomor kartu kredit atau PIN perbankan Anda.",
      "Data teknis keamanan: informasi sesi login dan log keamanan dasar untuk mencegah akses tidak sah.",
    ],
  },
  {
    title: "3. Jaminan Keamanan & Perlindungan Data",
    intro: "Kami menerapkan langkah pengamanan teknis dan operasional berikut untuk melindungi data bisnis Anda:",
    points: [
      "Enkripsi transmisi (HTTPS/TLS) di seluruh koneksi aplikasi dan penyimpanan pada database PostgreSQL terkelola.",
      "Kata sandi dienkripsi satu arah (hashing) dan tidak pernah dapat dilihat oleh tim wazePOS. Tautan reset kata sandi hanya berlaku 60 menit sekali pakai dan otomatis mencabut sesi login lama.",
      "Isolasi data ketat antar-usaha (tenant isolation) serta pemisahan hak akses berdasarkan peran (Pemilik Usaha, Admin Gerai, dan Kasir).",
      "Pencatatan jejak audit (audit log) pada aktivitas administratif, pembatasan permintaan otomatis (rate limiting), dan perlindungan terhadap penyalahgunaan sesi.",
    ],
  },
  {
    title: "4. Data Saat Uji Coba Habis atau Perubahan Paket",
    points: [
      `Setelah masa uji coba gratis ${TRIAL_DURATION_DAYS} hari atau masa aktif langganan berakhir, data usaha Anda tidak dihapus. Anda tetap dapat masuk untuk melihat data dalam mode baca, sementara transaksi baru dikunci sampai paket diaktifkan.`,
      "Kenaikan atau penurunan paket (antara wazePOS Tumbuh dan wazePOS Bisnis) tidak pernah menghapus data produk, pelanggan, gerai, maupun riwayat transaksi yang sudah tercatat.",
    ],
  },
  {
    title: "5. Pihak Ketiga & Larangan Penjualan Data",
    points: [
      "wazePOS tidak menjual, menukar, atau membagikan data usaha dan data pelanggan Anda kepada pengiklan, broker data, atau pihak ketiga untuk kepentingan promosi.",
      "Data hanya diproses oleh penyedia infrastruktur tepercaya yang diperlukan untuk operasional layanan (hosting & database terkelola, layanan pengiriman email transaksional untuk reset sandi & pengingat trial, serta gerbang pembayaran resmi Midtrans bila Anda memilih pembayaran otomatis).",
    ],
  },
  {
    title: "6. Hak Anda atas Data (Selaras UU PDP)",
    intro: "Sebagai pemilik data, Anda memiliki hak penuh berikut:",
    points: [
      "Mengakses & meninjau seluruh data usaha Anda kapan saja melalui aplikasi.",
      "Memperbaiki data profil, produk, pelanggan, dan informasi usaha langsung di dalam wazePOS.",
      "Mengekspor laporan penjualan sesuai fitur paket yang Anda gunakan.",
      "Meminta penghapusan akun dan data usaha secara permanen melalui tim wazePOS (dengan verifikasi kepemilikan akun terlebih dahulu agar tidak ada pihak lain yang dapat menghapus data Anda tanpa izin).",
    ],
  },
  {
    title: "7. Pembaruan Kebijakan & Kontak",
    points: [
      "Jika terjadi perubahan penting pada Kebijakan Privasi yang memengaruhi hak Anda, kami akan menyampaikannya secara transparan dan memperbarui tanggal revisi di halaman ini tanpa memberlakukan aturan yang merugikan secara sepihak.",
      "Jika Anda menemukan dugaan celah keamanan, aktivitas mencurigakan pada akun, atau ingin mengajukan permintaan terkait data, segera hubungi tim wazePOS melalui WhatsApp resmi di bawah ini.",
    ],
  },
];

export function PrivacyPolicyContent() {
  const whatsappUrl = getWhatsAppUrl("general");

  return (
    <>
      <p className="mt-3 max-w-[64ch] text-pretty text-sm leading-7 text-[#556961]">
        Kami menulis Kebijakan Privasi ini dengan bahasa yang ringkas dan jelas agar Anda tahu
        persis bagaimana data usaha Anda disimpan, dilindungi, dan tetap sepenuhnya menjadi milik
        Anda. Terakhir diperbarui: <strong>Januari 2027</strong>.
      </p>

      {/* Ringkasan Janji Perlindungan Data */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {commitments.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="flex items-start gap-3 rounded-2xl border border-[#cde5d9] bg-[#f2faf6] p-4"
            >
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-white text-[#147554] shadow-xs">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="m-0 text-sm font-extrabold text-[#14201c]">{item.title}</h2>
                <p className="m-0 mt-1 text-xs leading-5 text-[#495b53]">{item.text}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Rincian Kebijakan */}
      <div className="mt-6 grid gap-3">
        {sections.map((section, index) => (
          <section
            key={section.title}
            aria-labelledby={`privacy-section-${index}`}
            className="rounded-2xl border border-[#dceae3] bg-white p-5 shadow-[0_6px_20px_rgba(18,77,56,0.04)]"
          >
            <h2
              id={`privacy-section-${index}`}
              className="m-0 text-[15px] font-extrabold tracking-tight text-[#14201c]"
            >
              {section.title}
            </h2>
            {section.intro && (
              <p className="m-0 mt-2 text-sm leading-6 text-[#4f5e57]">{section.intro}</p>
            )}
            <ul className="m-0 mt-2.5 grid list-none gap-2 p-0">
              {section.points.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2.5 text-sm leading-6 text-[#4f5e57]"
                >
                  <CheckCircle2
                    className="mt-1 size-4 shrink-0 text-[#198760]"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-[#dceae3] bg-white p-4 text-sm text-[#4f5e57]">
        Punya pertanyaan atau ingin mengajukan permintaan akses/penghapusan data? Hubungi tim
        wazePOS langsung melalui{" "}
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="font-bold text-[#147554] underline decoration-[#9bcab2] underline-offset-4 hover:text-[#0d5e42]"
        >
          WhatsApp resmi wazePOS
        </a>
        .
      </div>
    </>
  );
}
