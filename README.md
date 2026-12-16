# Smart Workshop POS & Multi-Branch Inventory — Kios Sumber Urip

**Tim Capstone:** `A26-CS188` | **Program:** Asah 2026 led by Dicoding supported by GoTo  
**Mitra UMKM:** Kios Sumber Urip (Kabupaten Karangasem, Bali — 3 Cabang: Padang Kerta `BR01`, Jalan Nenas `BR02`, Paye `BR03`)  
**Akses Aplikasi / Dashboard:** [https://kiossumberurip.my.id](https://kiossumberurip.my.id) _(Produksi/Staging)_ · `http://localhost:5173` _(Lokal)_

Repositori ini merupakan aplikasi web **Full-Stack** untuk operasional **Kasir (POS), Manajemen Stok 3 Cabang, Analitik Pemilik, dan Asisten Chatbot** pada bengkel Kios Sumber Urip, dibangun menggunakan **React (Vite + Tailwind CSS)** di sisi frontend, **Express 5 + PostgreSQL (Neon)** di sisi backend, serta terintegrasi dengan layanan **AI Engine (FastAPI)**.

> **Transparansi Sumber Data (`data_source = synthetic`):**  
> Data historis transaksi dan stok awal pada sistem ini berasal dari dataset simulasi sintetis (`handoff/for_fullstack`) untuk periode simulasi 10 bulan yang telah dimigrasikan ke PostgreSQL. Setiap transaksi baru, penyesuaian stok, master data, dan riwayat chat dari aplikasi langsung tersimpan permanen di PostgreSQL.

---

## 1. Tim Pengembang (`A26-CS188`)

| Nama & ID Peserta                                      | Learning Path           | Peran pada Proyek                                                                                                                                                   |
| ------------------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **I Gede Narendra Yasa** (`fs298b6y0745`)              | AI Full-Stack Developer | Antarmuka Frontend React (POS Kasir, Riwayat & Import Nota, Inventaris, Restock, Master Data, Analitik, dan Widget Chatbot)                                         |
| **Raihan** (`fs747b6y1496`)                            | AI Full-Stack Developer | Backend REST API Express.js (`/api/v1/...`), skema & migrasi PostgreSQL (Neon), validasi Joi, autentikasi `HttpOnly` cookie, RBAC, dan proxy integrasi ke AI Engine |
| **I Gusti Ngurah Abre Pramana** (`ds014b6y0751`)       | Data Science Specialist | Perluasan dataset, EDA, pemodelan forecasting & risiko stok, serta penyediaan artefak data analitik                                                                 |
| **Putu Ayu Dinda Pramiswari** (`ds014b6x1449`)         | Data Science Specialist | Standardisasi katalog, aturan diskon, validasi integritas dataset, dan kamus data                                                                                   |
| **Arga Nesha Guntara Waruwu** (`ae014b6y0235`)         | Next-Gen AI Engineer    | Layanan REST API FastAPI AI Engine & pipeline RAG                                                                                                                   |
| **Cornelius Caesar Hendrik Pasaribu** (`ae014b6y0387`) | Next-Gen AI Engineer    | Model klasifikasi 4 intent & pengujian guardrails chatbot                                                                                                           |

---

## 2. Akses Aplikasi & Peta Halaman

### A. URL Akses

- **Aplikasi Web / Dashboard (Live):** [https://kiossumberurip.my.id](https://kiossumberurip.my.id)
- **Aplikasi Web / Dashboard (Lokal):** `http://localhost:5173`
- **Backend REST API (Lokal):** `http://localhost:3000/api/v1` · Health Check: `GET /api/v1/health`

### B. Rute Halaman & Hak Akses Pengguna

| Rute URL           | Halaman             | Akses Role      | Fungsi Utama                                                                                                            |
| ------------------ | ------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `/login`           | Masuk Sistem        | Publik          | Login pengguna menggunakan autentikasi JWT (`HttpOnly` cookie)                                                          |
| `/pos`             | Kasir (POS)         | Kasir, Admin    | Pencarian produk/jasa, keranjang belanja, kalkulasi diskon otomatis/negosiasi, cetak nota                               |
| `/transactions`    | Riwayat Transaksi   | Kasir, Admin    | Daftar nota per cabang, detail & cetak ulang struk, pembatalan nota (Admin), dan import penjualan `.xlsx` (Admin)       |
| `/admin/dashboard` | Dasbor Utama        | Admin / Pemilik | Ringkasan KPI omzet & laba kotor, ringkasan performa cabang, dan daftar risiko stok kritis                              |
| `/admin/analytics` | Analitik Lanjutan   | Admin / Pemilik | Filter tanggal/cabang/kategori/pelanggan, tren mingguan, margin per kategori, pola hari, dan prediksi stok              |
| `/admin/inventory` | Inventaris 3 Cabang | Admin / Pemilik | Pemantauan stok fisik tiap cabang, filter status risiko (`Aman`, `Waspada`, `Kritis`), serta penyesuaian stok manual    |
| `/admin/restock`   | Draf Restock        | Admin / Pemilik | Pembuatan draf pengadaan stok (`draft` → `approved` → `ordered` → `received`) yang otomatis menambah stok saat diterima |
| `/admin/master`    | Master Data         | Admin / Pemilik | Pengelolaan Katalog Produk & Jasa, Cabang, Kategori, serta Aturan Diskon per tipe pelanggan                             |

> **Pembatasan Lokasi & Data Sensitif:**
>
> - **Kasir** otomatis terkunci pada cabang penugasannya dan tidak dapat mengakses data harga modal (`cost_price`) maupun halaman Admin.
> - **Admin / Pemilik** dapat berpindah cabang aktif melalui pemilih lokasi di navbar dan melihat informasi modal, laba kotor, serta laporan keuangan lintas cabang.

---

## 3. Fitur Utama Aplikasi

1. **Kasir (POS) & Aturan Diskon Terstruktur:**
   - Perhitungan total, diskon, dan kembalian divalidasi langsung di server PostgreSQL (`POST /api/v1/discounts/calculate` & `POST /api/v1/transactions`).
   - Mendukung 4 tipe pelanggan sesuai database `discount_rules`:
     - **Umum** (`mode: negosiasi`, default `0%`, opsional tawar-menawar maks. batas produk)
     - **Mitra Rekanan** (`mode: otomatis`, `100%` × batas diskon produk, maks. `15%`; komisi mitra `5%` dicatat terpisah sebagai biaya toko `other_cost`)
     - **Keluarga** (`mode: otomatis`, `100%` × batas diskon produk)
     - **Pemerintahan** (`mode: negosiasi`, saran awal `75%` × batas diskon produk, dapat disesuaikan `0%`–batas produk)
   - Dilengkapi proteksi `Idempotency-Key` pada pembuatan transaksi dan konfirmasi import untuk mencegah nota ganda.

2. **Riwayat Transaksi, Pembatalan, & Import Excel (`.xlsx`):**
   - Pembatalan transaksi oleh Admin (`POST /api/v1/transactions/:transactionId/cancel`) otomatis mengembalikan stok cabang dan mencatat log di `stock_movements`.
   - Import data penjualan dari file `.xlsx` (maks. 5 MB) dengan tahap _preview_ validasi sebelum disimpan ke database.

3. **Inventaris Multi-Cabang & Alur Restock:**
   - Penyesuaian stok fisik manual (_stock opname_) melalui `POST /api/v1/inventory/adjust` langsung tercatat di `stock_movements`.
   - Penerimaan draf restock (`POST /api/v1/restock-drafts/:draftId/receive`) menambah stok cabang secara atomik.

4. **Dasbor & Analitik Real-Time PostgreSQL:**
   - Seluruh angka KPI, tren pemasukan & keuntungan mingguan, margin per kategori, pola hari ramai, dan perhitungan _Reorder Point_ (ROP) dihitung langsung dari tabel `transactions`, `transaction_details`, `products`, `branches`, dan `inventory`.

5. **Asisten Chatbot Terintegrasi AI Engine:**
   - Tersedia sebagai widget mengambang di halaman aplikasi untuk menjawab pertanyaan seputar **harga produk/jasa**, **stok cabang**, dan **aturan diskon**.
   - Dilengkapi saran cepat 2 tahap untuk cek diskon (pilih tipe pelanggan lalu nama produk), riwayat percakapan tersimpan per pengguna (`conversations` & `messages`), serta pengiriman hingga 8 pesan terakhir sebagai konteks ke AI Engine.
   - AI Engine mengakses fakta katalog, harga, stok, dan diskon secara _read-only_ melalui endpoint internal `/api/v1/internal/ai/*` (terproteksi `X-API-Key`, tanpa mengekspos harga modal).

---

## 4. Arsitektur & Keamanan Singkat

- **Autentikasi & Sesi:** Menggunakan JWT yang dikirim melalui cookie **`HttpOnly`** (`ksu_auth_token`, dengan fallback header `Authorization: Bearer`) serta endpoint `POST /api/v1/auth/logout`.
- **CORS & Header Bisnis:** Backend mengaktifkan `credentials: true` dengan whitelist `CORS_ORIGINS` dan mengizinkan header `Content-Type`, `Authorization`, `X-Branch-Id`, dan `Idempotency-Key`.
- **Perlindungan Data Sensitif:** Kolom harga modal (`product_costs.cost_price`) tidak pernah dikirim ke peran Kasir maupun ke AI Engine.

---

## 5. Cara Menjalankan Proyek (Lokal)

### Prasyarat

- **Node.js** v20+ dan **npm**
- Instans **PostgreSQL** (misalnya **Neon**)

### A. Menjalankan Backend (`backend/`)

1. Masuk ke folder `backend` dan salin template environment:
   ```bash
   cd backend
   cp .env.example .env
   ```
2. Isi variabel wajib di `backend/.env`:
   - `DATABASE_URL` — connection string PostgreSQL / Neon
   - `JWT_SECRET` — string acak minimal 32 karakter
   - `CORS_ORIGINS` — URL frontend (contoh lokal: `http://localhost:5173`)
   - `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`, `AI_SERVICE_TIMEOUT_MS=35000`, `FS_INTERNAL_API_KEY` _(untuk integrasi Chatbot AI Engine)_
3. Pasang dependensi, jalankan migrasi database, lalu hidupkan server:
   ```bash
   npm install
   npm run db:migrate:all
   npm run dev
   ```
   Backend berjalan di `http://localhost:3000` (prefix API: `/api/v1`).

### B. Menjalankan Frontend (`frontend/`)

1. Masuk ke folder `frontend` dan atur environment:
   ```bash
   cd frontend
   cp .env.example .env
   ```
   Pastikan isi `frontend/.env`:
   ```dotenv
   VITE_API_BASE_URL=http://localhost:3000/api/v1
   ```
2. Pasang dependensi dan jalankan aplikasi:
   ```bash
   npm install
   npm run dev
   ```
   Buka browser di **`http://localhost:5173`**.

---

## 6. Struktur Repositori

```text
kiossumberurip/
├── README.md                         Dokumentasi utama monorepo Full-Stack (dokumen ini)
├── package.json                      Skrip root (dev:backend, smoke:backend)
├── backend/
│   ├── .env.example                  Template konfigurasi environment backend
│   ├── database/migrations/          13 skrip migrasi SQL (001_init.sql s.d. 013_align_discount_rules_ds.sql)
│   ├── docs/
│   │   ├── KONTRAK_BACKEND_KE_FRONTEND.md
│   │   ├── KONTRAK_INTEGRASI_FS_AE.md
│   │   ├── ENDPOINT_INTERNAL_AI_UNTUK_AE.md
│   │   └── RANGKUMAN_PROGRESS_BACKEND.md
│   ├── scripts/                      Skrip migrasi DB, seed data, dan smoke test
│   └── src/
│       ├── app.js                    Konfigurasi Express, Helmet, CORS, dan mount /api/v1
│       ├── server.js                 Entry point server HTTP
│       ├── config/env.js             Loader & validasi variabel environment
│       ├── db/pool.js                Pool koneksi PostgreSQL
│       ├── middleware/               auth (JWT + HttpOnly cookie), internalAuth, validate, errorHandler
│       ├── routes/                   Definisi endpoint /api/v1/* dan /api/v1/internal/ai/*
│       ├── controllers/              Handler HTTP request/response
│       ├── services/                 Logika bisnis (transaksi, stok, diskon, analitik, chatbot, idempotency)
│       ├── validators/               Skema validasi input Joi
│       └── utils/                    Helper response, branchCompat, categoryCompat, syntheticMeta
└── frontend/
    ├── .env.example                  Template konfigurasi environment frontend
    ├── index.html                    Entry HTML Vite
    ├── vite.config.js                Konfigurasi Vite & Vitest
    ├── src/
    │   ├── App.jsx                   Router halaman & proteksi rute
    │   ├── lib/api.js                Instance Axios (withCredentials, X-Branch-Id, error interceptor)
    │   ├── data/appConfig.js         Konfigurasi UI, tipe pelanggan, dan prompt chatbot
    │   ├── context/                  AuthContext, StoreContext, dan ToastContext
    │   ├── hooks/                    Custom hooks (analytics, chatbot, pos, transactions, ui)
    │   ├── services/                 API client, mappers, dan helper bisnis frontend
    │   ├── components/               Komponen UI (chatbot, pos, transactions, master, analytics, layout, common)
    │   └── pages/                    8 halaman utama aplikasi
    └── testing/                      Unit & integration test (Vitest + Testing Library)
```

---

## 7. Pengujian & Verifikasi

- **Frontend Unit & Integration Test:**
  ```bash
  npm --prefix frontend run test
  ```
  Mencakup 13 berkas uji (`auth`, `pos`, `transactions`, `admin-dashboard`, `admin-analytics`, `admin-inventory`, `admin-restock`, `admin-master`, `chatbot`, `api-interceptors`, `backend-integration`, `hooks`, dan `security-validation`).
- **Build Produksi Frontend:**
  ```bash
  npm --prefix frontend run build
  ```
- **Dokumentasi Tambahan:**
  - Kontrak API Backend ↔ Frontend: [`backend/docs/KONTRAK_BACKEND_KE_FRONTEND.md`](backend/docs/KONTRAK_BACKEND_KE_FRONTEND.md)
  - Kontrak Endpoint Internal AE: [`backend/docs/ENDPOINT_INTERNAL_AI_UNTUK_AE.md`](backend/docs/ENDPOINT_INTERNAL_AI_UNTUK_AE.md)
  - Panduan Smoke Test E2E: [`frontend/testing/SMOKE_TEST_E2E.md`](frontend/testing/SMOKE_TEST_E2E.md)
