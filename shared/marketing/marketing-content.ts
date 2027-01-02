import {
  formatRupiahCompact,
  plans,
  TRIAL_DURATION_DAYS,
} from "@/shared/billing/plans";

export const marketingFaqs = [
  {
    question: "Apa itu wazePOS?",
    answer:
      "wazePOS adalah aplikasi kasir berbasis web yang membantu Anda mengelola transaksi, produk, stok, pelanggan, dan laporan penjualan dalam satu tempat.",
  },
  {
    question: "Apakah wazePOS cocok untuk usaha kecil atau warung?",
    answer:
      "Ya. wazePOS dirancang agar mudah dipakai untuk toko, warung, kedai kopi, restoran, usaha laundry, minimarket, maupun usaha ritel yang sedang berkembang.",
  },
  {
    question: "Apa perbedaan wazePOS Tumbuh dan wazePOS Bisnis?",
    answer:
      `wazePOS Tumbuh mendukung 1 gerai, maksimal ${plans.tumbuh.limits.maxStaff} akun (termasuk pemilik usaha), hingga ${plans.tumbuh.limits.maxProducts} produk aktif, ${plans.tumbuh.limits.maxCustomers} pelanggan, pembayaran tunai & QRIS (pencatatan manual), laporan penjualan dasar di layar, riwayat transaksi, serta cetak struk. wazePOS Bisnis menambahkan manajemen stok otomatis, arus kas masuk & keluar usaha, pembayaran kartu debit dan kredit (EDC), catatan per item di struk, ekspor laporan Excel, atur tampilan & catatan struk, serta opsi gerai tambahan hingga ${plans.bisnis.limits.maxOutlets} gerai.`,
  },
  {
    question: "Berapa harga paket wazePOS?",
    answer:
      `wazePOS Tumbuh tersedia seharga ${formatRupiahCompact(plans.tumbuh.monthlyPrice)}/bulan atau ${formatRupiahCompact(plans.tumbuh.annualPrice)}/tahun. wazePOS Bisnis (1 gerai) tersedia seharga ${formatRupiahCompact(plans.bisnis.monthlyPrice)}/bulan atau ${formatRupiahCompact(plans.bisnis.annualPrice)}/tahun, dengan opsi gerai tambahan ${formatRupiahCompact(plans.bisnis.extraOutletMonthlyPrice)}/bulan atau ${formatRupiahCompact(plans.bisnis.extraOutletAnnualPrice)}/tahun per gerai hingga maksimal total ${plans.bisnis.limits.maxOutlets} gerai.`,
  },
  {
    question: "Apakah bisa coba gratis dulu sebelum berlangganan?",
    answer:
      `Ya. Setiap akun baru langsung mendapatkan uji coba gratis selama ${TRIAL_DURATION_DAYS} hari kalender. Setelah masa uji coba berakhir, seluruh data Anda tetap dapat dilihat, sementara transaksi baru dikunci sementara sampai paket langganan diaktifkan.`,
  },
  {
    question: "Apakah perlu instal aplikasi atau beli perangkat khusus?",
    answer:
      "Tidak perlu. wazePOS berjalan langsung lewat browser di laptop, komputer, tablet, maupun HP. Anda bisa mencetak struk dengan printer thermal 58 mm atau 80 mm, atau kirim nota langsung ke pelanggan lewat WhatsApp jika belum punya printer.",
  },
  {
    question: "Bagaimana wazePOS menjaga keamanan data usaha saya?",
    answer:
      "Data Anda dikirim melalui koneksi aman (HTTPS), dipisahkan khusus untuk usaha Anda, dan tidak pernah dijual ke pihak ketiga. Selain itu, naik atau turun paket tidak akan menghapus data transaksi, produk, maupun pelanggan Anda.",
  },
  {
    question: "Kalau ada kendala, bagaimana cara menghubungi tim wazePOS?",
    answer:
      "Anda bisa langsung klik tombol WhatsApp di halaman ini untuk berkonsultasi soal pilihan paket, perangkat kasir, atau bantuan penggunaan sehari-hari.",
  },
] as const;
