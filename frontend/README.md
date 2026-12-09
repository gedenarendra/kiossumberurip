# Kios Sumber Urip — Sistem Kasir (POS) & Inventaris Bengkel

Aplikasi web Point of Sale (POS), manajemen inventaris multi-cabang (3 cabang), draf restock pemasok, serta asisten chatbot lokal untuk operasional bengkel **Kios Sumber Urip**.

## Teknologi Utama

- **React 19** + **Vite**
- **Tailwind CSS v4**
- **React Router v7**
- **Axios** (HTTP client & interceptor autentikasi)
- **Lucide React** (ikon UI)
- **Vitest** + **React Testing Library** (pengujian unit & integrasi)

## Menjalankan Proyek

```bash
# Install dependensi
npm install

# Jalankan mode pengembangan (pastikan VITE_USE_MOCK_API=true di .env untuk mode simulasi lokal)
npm run dev

# Jalankan seluruh test suite
npm test

# Jalankan test dalam mode watch
npm run test:watch

# Build produksi
npm run build
```

## Struktur Folder

```text
kiosUrip/
├── src/
│   ├── App.jsx                          # Definisi routing utama dan guard akses peran (RBAC)
│   ├── main.jsx                         # Entry point aplikasi React
│   ├── index.css                        # Konfigurasi tema Tailwind CSS v4 & design tokens
│   │
│   ├── components/                      # Komponen UI terkelompok berdasarkan fokus
│   │   ├── analytics/                   # Komponen visual analitik lanjutan
│   │   │   ├── AnalyticsPrimitives.jsx  # Komponen kartu KPI, tooltip, badge margin, & skeleton
│   │   │   ├── SalesAnalyticsTab.jsx    # Tab Penjualan (KPI, tren mingguan, kategori, pola harian)
│   │   │   └── StockForecast.jsx        # Tabel rekomendasi restock & grafik prediksi permintaan
│   │   ├── ChatbotWidget.jsx            # Panel asisten chatbot lokal mengambang
│   │   ├── ReceiptModal.jsx             # Modal pratinjau & cetak ulang nota transaksi
│   │   ├── common/                      # Komponen UI umum lintas halaman
│   │   │   ├── EmptyState.jsx           # Tampilan status kosong yang konsisten
│   │   │   ├── ErrorBoundary.jsx        # Penangkap error runtime React
│   │   │   ├── PageHeader.jsx           # Header standar tiap halaman
│   │   │   ├── PaginationBar.jsx        # Navigasi halaman tabel/daftar (limit 7 item)
│   │   │   ├── ProtectedRoute.jsx       # Guard autentikasi & otorisasi berbasis role
│   │   │   └── SearchInput.jsx          # Input pencarian standar
│   │   ├── layout/                      # Kerangka utama (app shell) & navigasi
│   │   │   ├── GuideModal.jsx           # Modal panduan singkat & tombol Reset Data Simulasi
│   │   │   ├── Layout.jsx               # Sidebar, topbar, pemilih cabang aktif, & area konten
│   │   │   └── SidebarNav.jsx           # Daftar tautan navigasi desktop & mobile
│   │   ├── master/                      # Tab manajemen Master Data (Admin)
│   │   │   ├── MasterBranchesTab.jsx    # CRUD & status aktif cabang
│   │   │   ├── MasterCatalogTab.jsx     # CRUD katalog suku cadang & jasa
│   │   │   ├── MasterCategoriesTab.jsx  # Tambah & toggle status kategori
│   │   │   └── MasterDiscountTab.jsx    # Aturan diskon terpisah Suku Cadang & Jasa per tipe pelanggan
│   │   └── pos/                         # Sub-komponen halaman Kasir (POS)
│   │       ├── PosCartPanel.jsx         # Keranjang aktif, pemilih 4 tipe pelanggan, pembayaran, & checkout
│   │       └── PosCatalogPanel.jsx      # Pencarian, filter kategori, grid item, & paginasi katalog POS
│   │
│   ├── context/                         # Manajemen state global & persistensi storage
│   │   ├── auth/
│   │   │   ├── AuthContext.jsx          # State sesi login, user, dan manajemen cabang aktif
│   │   │   └── authStorage.js           # Helper baca/tulis/hapus sesi & cabang di localStorage
│   │   ├── store/
│   │   │   ├── StoreContext.jsx         # State global katalog, stok, transaksi, restock, POS, & chat
│   │   │   └── storeStorage.js          # Helper persistensi data simulasi & kunci localStorage
│   │   └── toast/
│   │       ├── ToastContext.jsx         # State & API notifikasi toast (useToast)
│   │       └── ToastList.jsx            # Tampilan UI daftar notifikasi toast
│   │
│   ├── data/                            # Konstanta konfigurasi & data awal simulasi
│   │   ├── appConfig.js                 # Rute navigasi, metode bayar, tipe & batas diskon pelanggan
│   │   └── mockData.js                  # Data awal cabang, user demo, katalog, transaksi, & draf restock
│   │
│   ├── hooks/                           # React custom hooks (use*) untuk state & side-effect UI
│   │   ├── analytics/
│   │   │   └── useAdminAnalytics.js     # Fetch, filter, dan olah data analitik lanjutan
│   │   ├── pos/
│   │   │   └── usePosBackendSync.js     # Sinkronisasi pencarian produk & kalkulasi diskon backend POS
│   │   └── ui/
│   │       ├── useModalFocus.js         # Custom hook aksesibilitas focus-trap & Escape modal
│   │       └── usePagination.js         # Custom hook paginasi client-side untuk tabel & daftar
│   │
│   ├── services/                        # Logika bisnis murni, API client, & mapper (non-React)
│   │   ├── api/
│   │   │   ├── backendMappers.js        # Pemetaan payload & response backend
│   │   │   └── backendServices.js       # Seluruh pemanggilan endpoint apiClient
│   │   ├── auth/
│   │   │   ├── authService.js           # Autentikasi mock/API, logout, & pindah cabang aktif
│   │   │   └── sessionHelpers.js        # Sanitasi sesi tersimpan, cabang default, & menu per role
│   │   ├── catalog/
│   │   │   ├── categoryBranchService.js # CRUD kategori & cabang operasional
│   │   │   ├── discountService.js       # Validasi aturan & batas diskon per tipe pelanggan
│   │   │   ├── itemService.js           # Normalisasi & CRUD item katalog
│   │   │   └── stockService.js          # Status risiko stok, filter inventaris, & penyesuaian stok
│   │   ├── chatbot/
│   │   │   └── chatbotService.js        # Generator balasan asisten lokal & pembatasan akses RBAC
│   │   ├── restock/
│   │   │   └── restockService.js        # Pembuatan & pembaruan status draf restock pemasok
│   │   ├── store/
│   │   │   └── storeActions.js          # Orkestrasi aksi mock-vs-API untuk StoreContext
│   │   └── transaction/
│   │       ├── analyticsService.js      # Agregasi & format data analitik lanjutan
│   │       ├── cartService.js           # Filter katalog POS, keranjang, & kalkulasi diskon/total
│   │       ├── dashboardService.js      # Ringkasan omzet, rata-rata nota, & breakdown 3 cabang
│   │       └── transactionService.js    # Filter nota, proses transaksi, & pembatalan + pulih stok
│   │
│   ├── lib/                             # Utilitas teknis & konfigurasi HTTP client
│   │   ├── api.js                       # Instance Axios, token header, & handler 401/428
│   │   ├── csv.js                       # Helper serialisasi & download CSV aman (anti-formula injection)
│   │   └── utils.js                     # Helper className (cn), formatRupiah, tanggal, & badge stok
│   │
│   └── pages/                           # Halaman utama per rute aplikasi
│       ├── AdminDashboardPage.jsx       # Dasbor analitik omzet & stok per cabang (Admin)
│       ├── AdminInventoryPage.jsx       # Pemantauan & penyesuaian stok fisik 3 cabang (Admin)
│       ├── AdminMasterPage.jsx          # Halaman tab Master Data (Admin)
│       ├── AdminRestockPage.jsx         # Pengajuan & penerimaan draf restock pemasok (Admin)
│       ├── LoginPage.jsx                # Halaman masuk & pengisian akun demo
│       ├── PosPage.jsx                  # Halaman kasir transaksi POS
│       └── TransactionsPage.jsx         # Riwayat nota, cetak ulang, & pembatalan transaksi (Admin)
│
└── testing/                             # Suite pengujian unit, integrasi, & keamanan
    ├── setup.js                         # Setup global Vitest & cleanup jsdom/localStorage
    ├── testUtils.jsx                    # Helper renderApp & seedSession untuk pengujian
    ├── hooks.test.js                    # Unit test fungsi logika bisnis di src/hooks/
    ├── auth.test.jsx                    # Pengujian login, logout, & RBAC rute
    ├── pos.test.jsx                     # Pengujian alur kasir POS, diskon pelanggan, & stok
    ├── transactions.test.jsx            # Pengujian riwayat nota, filter, & pembatalan transaksi
    ├── admin-dashboard.test.jsx         # Pengujian metrik dasbor analitik admin
    ├── admin-inventory.test.jsx         # Pengujian filter risiko stok & paginasi inventaris
    ├── admin-master.test.jsx            # Pengujian CRUD master data, aturan diskon, & paginasi
    ├── admin-restock.test.jsx           # Pengujian pembuatan & penerimaan draf restock
    ├── chatbot.test.jsx                 # Pengujian asisten chatbot, RBAC omzet, & persistensi chat
    └── security-validation.test.jsx     # Pengujian XSS, SQL injection, storage tampering, & ErrorBoundary
```

## Prinsip Pemisahan Tanggung Jawab (_Separation of Concerns_)

- **`pages/`**: Mengatur komposisi halaman dan rute tanpa menyimpan detail UI berulang.
- **`components/`**: Komponen UI murni yang dikelompokkan berdasarkan domain (`common`, `layout`, `master`, `pos`).
- **`context/`**: Menyimpan state global React dan terpisah dari helper `localStorage` (`*Storage.js`) serta tampilan toast (`ToastList.jsx`).
- **`hooks/`**: Menyimpan React custom hooks (`use*`) untuk sinkronisasi side-effect dan state UI.
- **`services/`**: Menampung API calls, mapper, serta aturan bisnis murni (non-React) agar mudah diuji langsung lewat unit test.
- **`data/`**: Menyimpan seluruh konfigurasi statis dan mock data awal di satu tempat.
