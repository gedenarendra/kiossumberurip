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
    maxDiscountPercent: 25,
  },
  { id: 'keluarga', label: 'Keluarga', defaultName: 'Keluarga', maxDiscountPercent: 100 },
  {
    id: 'pemerintahan',
    label: 'Pemerintahan',
    defaultName: 'Instansi Pemerintahan',
    maxDiscountPercent: 25,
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
};

export const CHATBOT_QUICK_PROMPTS = [
  { label: 'Cek stok kritis', roles: ['cashier', 'admin'] },
  { label: 'Harga oli', roles: ['cashier', 'admin'] },
  { label: 'Aturan diskon rekanan', roles: ['cashier', 'admin'] },
  { label: 'Ringkasan omzet', roles: ['admin'] },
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
};
