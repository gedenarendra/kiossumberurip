export const NAV_ROUTES = [
  { to: '/pos', label: 'Kasir (POS)', key: 'pos', roles: ['cashier', 'admin'] },
  {
    to: '/transactions',
    label: 'Riwayat Nota',
    key: 'transactions',
    roles: ['cashier', 'admin'],
  },
  {
    to: '/admin/dashboard',
    label: 'Dasbor Analitik',
    key: 'dashboard',
    roles: ['admin'],
  },
  {
    to: '/admin/analytics',
    label: 'Analitik Lanjutan',
    key: 'analytics',
    roles: ['admin'],
  },
  {
    to: '/admin/inventory',
    label: 'Inventaris 3 Cabang',
    key: 'inventory',
    roles: ['admin'],
  },
  {
    to: '/admin/master',
    label: 'Master Data',
    key: 'master',
    roles: ['admin'],
  },
  {
    to: '/admin/restock',
    label: 'Draf Restock',
    key: 'restock',
    roles: ['admin'],
  },
];

export const PAYMENT_METHODS = ['Tunai', 'QRIS', 'Transfer'];

export const CUSTOMER_TYPES = [
  { id: 'umum', label: 'Umum', defaultName: 'Pelanggan Umum', maxDiscountPercent: 0 },
  {
    id: 'rekanan',
    label: 'Mitra Rekanan',
    defaultName: 'Mitra Bengkel Rekanan',
    maxDiscountPercent: 100,
  },
  { id: 'keluarga', label: 'Keluarga', defaultName: 'Keluarga', maxDiscountPercent: 100 },
  {
    id: 'pemerintahan',
    label: 'Pemerintahan',
    defaultName: 'Instansi Pemerintahan',
    maxDiscountPercent: 100,
  },
];

export const DISCOUNT_CUSTOMER_TYPES = CUSTOMER_TYPES.filter((t) => t.id !== 'umum');

export const RISK_FILTERS = ['Semua', 'kritis', 'waspada', 'aman'];

export const MASTER_TABS = [
  { id: 'catalog', label: 'Katalog' },
  { id: 'branches', label: 'Cabang' },
  { id: 'categories', label: 'Kategori' },
  { id: 'discount', label: 'Aturan Diskon' },
];

export const RESTOCK_STATUS_STYLES = {
  Draft: 'border-stone-300 bg-stone-100 text-zinc-700',
  Diajukan: 'border-amber-200 bg-amber-50 text-amber-800',
  Diterima: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  draft: 'border-stone-300 bg-stone-100 text-zinc-700',
  approved: 'border-sky-200 bg-sky-50 text-sky-800',
  ordered: 'border-amber-200 bg-amber-50 text-amber-800',
  rejected: 'border-red-200 bg-red-50 text-red-700',
  received: 'border-emerald-200 bg-emerald-50 text-emerald-700',
};

export const CHATBOT_QUICK_PROMPTS = [
  { label: 'stok', roles: ['cashier', 'admin'] },
  { label: 'harga', roles: ['cashier', 'admin'] },
  { label: 'diskon', roles: ['cashier', 'admin'] },
];

export const HTTP_STATUS_MESSAGES = {
  400: 'Data yang dikirim tidak valid. Periksa kembali isian Anda.',
  401: 'Sesi Anda telah berakhir. Silakan login kembali.',
  403: 'Anda tidak memiliki izin untuk mengakses fitur ini.',
  404: 'Data yang diminta tidak ditemukan.',
  409: 'Terjadi konflik data atau stok cabang tidak mencukupi.',
  422: 'Data tidak dapat diproses oleh server.',
  500: 'Terjadi kesalahan pada server. Silakan coba lagi.',
  502: 'Layanan AI sedang tidak tersedia. Silakan coba beberapa saat lagi.',
  504: 'Layanan AI sedang sibuk atau melewati batas waktu. Silakan coba lagi.',
};

export const DEFAULT_DISCOUNT_RULE = {
  isActive: true,
  ratesByType: {
    rekanan: { partsPercent: 10, servicePercent: 0 },
    keluarga: { partsPercent: 15, servicePercent: 10 },
    pemerintahan: { partsPercent: 5, servicePercent: 5 },
  },
};

export const CUSTOMER_TYPE_DESCRIPTIONS = {
  umum: 'Pelanggan reguler tanpa potongan harga khusus.',
  rekanan: 'Bengkel mitra dan pelanggan langganan usaha.',
  keluarga: 'Anggota keluarga pemilik dan kerabat dekat.',
  pemerintahan: 'Kendaraan dinas instansi dan lembaga pemerintah.',
};

export const GUIDE_ITEMS_BY_ROLE = {
  cashier: [
    {
      title: 'Cabang Otomatis Terkunci:',
      description:
        'Akun kasir otomatis terhubung ke cabang tempat Anda bertugas sehingga stok selalu terpotong dari cabang yang benar.',
    },
    {
      title: 'Catat Transaksi POS:',
      description:
        'Pilih suku cadang atau jasa servis, isi nama pelanggan, pilih metode bayar (Tunai, QRIS, atau Transfer) serta uang bayar, lalu simpan dan cetak nota.',
    },
    {
      title: 'Riwayat Nota:',
      description:
        'Cari, periksa detail, dan cetak ulang nota transaksi cabang pada menu Riwayat Nota.',
    },
    {
      title: 'Tanya Asisten:',
      description:
        'Gunakan tombol Tanya Asisten di pojok kanan bawah untuk mengecek stok cabang, harga produk, atau aturan diskon pelanggan.',
    },
  ],
  admin: [
    {
      title: 'Pilih Cabang Aktif:',
      description:
        'Gunakan pemilih cabang di bar atas untuk berpindah konteks data antar cabang sebelum melihat laporan atau mencatat transaksi.',
    },
    {
      title: 'Dasbor & Analitik Lanjutan:',
      description:
        'Pantau ringkasan omzet, tren penjualan per kategori/produk, stok kritis, serta prediksi permintaan di Dasbor Analitik dan Analitik Lanjutan.',
    },
    {
      title: 'Inventaris 3 Cabang & Draf Restock:',
      description:
        'Awasi status risiko stok (kritis, waspada, aman), sesuaikan stok cabang, serta buat dan terima Draf Restock pemasok.',
    },
    {
      title: 'Master Data:',
      description:
        'Kelola katalog suku cadang & jasa, data cabang, kategori produk, dan aturan diskon pelanggan.',
    },
    {
      title: 'Kasir (POS) & Riwayat Nota:',
      description:
        'Catat transaksi POS, import penjualan massal dari Excel (.xlsx), cetak ulang nota, atau batalkan transaksi di Riwayat Nota.',
    },
    {
      title: 'Tanya Asisten:',
      description:
        'Gunakan tombol Tanya Asisten di pojok kanan bawah untuk mengecek stok cabang aktif, harga produk, atau aturan diskon.',
    },
  ],
};
