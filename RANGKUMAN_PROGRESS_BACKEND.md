# Rangkuman Pengerjaan Backend — Kios Sumber Urip

**Proyek:** A26-CS188 (asisten proyek / Project Plan backend)  
**Repositori:** `kios-sumber-urip-backend`  
**Terakhir diperbarui:** 2026-12-05 (Asia/Makassar)  
**Base URL API:** `http://localhost:3000/api/v1`

Dokumen ini merangkum pekerjaan backend dari awal integrasi handoff Data Science hingga snapshot saat ini, disertai acuan kontrak data, handoff, dan Project Plan, serta rencana langkah sampai backend MVP siap integrasi frontend.

---

## 1. Acuan resmi (wajib dibaca saat lanjut kerja)

| Dokumen | Lokasi | Peran |
|---------|--------|--------|
| **Kontrak data DS → fullstack** | `handoff/for_fullstack/KONTRAK_DATA_DS_KE_FULLSTACK.md` (paket DS) | Aturan seed, endpoint usulan, empat kebijakan wajib (modal, sintetis, keamanan, diskon/fee) |
| **Manifest handoff** | `handoff/HANDOFF_MANIFEST.csv` | Daftar file, jumlah baris, dan tujuan tiap CSV/JSON |
| **Kamus kolom** | `handoff/DATA_DICTIONARY_ALL.csv` | Nama kolom CSV ↔ PostgreSQL |
| **Project Handoff Backend** | `PROJECT_HANDOFF_BACKEND_KIOS_SUMBER_URIP.md` (dokumen tim Anda) | Tahap 1–16, kriteria selesai per tahap, checklist uji, keputusan terbuka §6 |
| **Project Plan (backend)** | Dokumen course/plan Anda (A26-CS188) | Urutan deliverable: fondasi → auth → master data → POS → analitik → proxy GenAI → uji/deploy |

**Catatan:** Isi numerik handoff: **data sintetis** Jan–Okt 2026 — 3 cabang, **446** item katalog (termasuk **20** jasa `Jasa servis`), **1278** baris inventori (produk fisik × 3 cabang), **8569** transaksi historis (referensi, bukan alur POS live).

---

## 2. Apa yang sudah dibangun (kronologis singkat)

### 2.1 Bootstrap & database (Tahap 1–3 Project Handoff)

- Proyek **Express 5** + struktur modular: `src/routes`, `controllers`, `services`, `middleware`, `validators`, `utils`.
- Skema PostgreSQL: `sql/001_init.sql` (users, branches, categories, customers, products, product_costs, inventory, transaksi historis, discount rules).
- Pool koneksi: `src/db/pool.js`; health check: `GET /api/v1/health` (menghitung baris `products`).
- **Seed** dari `seed/data/` (sinkron dari `handoff/for_fullstack/seed/` via alur copy/sync): `npm run db:seed`.
- **Validasi** jumlah baris & integritas: `npm run db:validate` (target sesuai kontrak: 3 cabang, 446 produk, 1278 inventori, dll.).
- Skrip: `npm run handoff:sync`, `npm run db:seed-users` (akun uji `kasir1` / `admin`).

### 2.2 Integrasi handoff & dasbor (Tahap 4, 10, 12 — sebagian)

- Pembacaan `dashboard_data/` (CSV/JSON) untuk analitik DS.
- Endpoint (role **admin** = hak “pemilik” interim):
  - `GET /api/v1/dashboard/summary`
  - `GET /api/v1/dashboard/restock-recommendations` **dan** alias `GET /api/v1/restock-recommendations`
  - `GET /api/v1/dashboard/demand-forecast` **dan** alias `GET /api/v1/demand-forecast`
- Meta **data sintetis** lewat `src/utils/syntheticMeta.js` (`data_source: synthetic` + disclaimer).
- `GET /api/v1/discount-rules` — gabungan aturan pelanggan + batas per kategori (kasir + admin).

### 2.3 Autentikasi & cabang aktif (Tahap 5 — implementasi kode)

- `POST /api/v1/auth/login` — JWT.
- `GET /api/v1/auth/me`.
- `PATCH /api/v1/auth/active-branch` — kasir **hanya** cabang `branch_id` yang ditugaskan; admin bebas cabang aktif.
- Migrasi: `sql/002_user_active_branch.sql` → `npm run db:migrate`.

**Uji yang disarankan (jika belum dicatat):** login kasir → PATCH cabang sendiri (200) → PATCH cabang lain (403 `BRANCH_NOT_ALLOWED`).

### 2.4 Master data operasional (Tahap 6 — **lulus uji manual 2026-12-05**)

| Endpoint | Peran | Status uji |
|----------|-------|------------|
| `GET /api/v1/branches` | auth | ✓ |
| `GET /api/v1/categories` | auth | ✓ |
| `GET /api/v1/customers?customerType=rekanan` | auth | ✓ |
| `GET /api/v1/products?limit=5` | admin, cashier | ✓ (tanpa jasa) |
| `GET /api/v1/services` | admin, cashier | ✓ (~20 jasa, `SRV-*`) |
| `GET /api/v1/products/costs` | **admin saja** | Implementasi RBAC; uji 403 kasir disarankan |

**Kebijakan katalog (kontrak + POS):**

- `GET /products` mengecualikan kategori **`Jasa servis`**.
- `GET /services` hanya baris kategori **`Jasa servis`** (≈20 item).
- Response produk memakai kolom DB **`category_name`** (lihat §3 perbaikan skema).

### 2.5 Perbaikan bug sesi terakhir (products/services `DB_ERROR`)

| Gejala | Penyebab | Perbaikan |
|--------|----------|-----------|
| `DB_ERROR` generik | Query memakai kolom/index yang tidak ada di DB lama | Migrasi `sql/003_products_list_columns.sql` (`npm run db:migrate:products`) |
| `column p.category does not exist` | DB operasional memakai **`category_name`**, kode awal memakai `category` | `productService.js` diselaraskan ke `category_name`; mapping seed CSV `category` → `category_name`; `001_init.sql` untuk instal baru; opsional `sql/004_rename_products_category.sql` jika DB masih punya kolom lama `category` |
| `limit`/`offset` query | Joi tidak menstabilkan nilai ke service | Validator & controller diperketat |
| Debug development | Pesan PG tersembunyi | `errorHandler`: di non-production, `message` berisi detail PG |

---

## 3. Snapshot status per tahap (Project Handoff Backend)

Legenda: **✓** selesai menurut kriteria / uji · **△** sebagian (kode atau uji belum lengkap) · **✗** belum

| Tahap | Judul (ringkas) | Status | Catatan |
|-------|-----------------|--------|---------|
| 1 | Bootstrap Express | ✓ | `npm run dev`, health OK |
| 2 | Schema PG + pool | ✓ | Init + migrasi 002–004 sesuai kebutuhan DB |
| 3 | Seed DS + validasi | ✓ | `db:seed`, `db:validate` |
| 4 | Fondasi API modular | △ | Struktur ada; envelope masih `success` + `data` (bukan API Contract v2 penuh) |
| 5 | Auth + cabang aktif | △ | Kode lengkap; konfirmasi uji PATCH cabang kasir |
| 6 | Master data | ✓ | Uji PowerShell 2026-12-05 lulus |
| 7 | Mesin diskon | ✗ | `GET /discount-rules` ✓; **`POST /discounts/calculate` belum** |
| 8 | Inventori | ✗ | Data di DB ✓; **`GET /api/v1/inventory` belum** (stok per cabang aktif) |
| 9 | Transaksi POS | ✗ | **`POST /transactions` atomik** + kurangi stok (kecuali jasa) belum |
| 10 | Restock draft | ✗ | Baca rekomendasi ✓; endpoint draf pemesanan belum |
| 11 | Proxy FastAPI (GenAI) | ✗ | — |
| 12 | Dashboard / embed | △ | API summary/restock/forecast ✓; embed Streamlit / `stock_risk` endpoint opsional belum |
| 13–14 | Integrasi FE / hardening | ✗ | — |
| 15–16 | Uji & deploy | ✗ | — |

**Tahap terendah yang belum selesai:** **8** (inventori API), lalu **7** (kalkulasi diskon), **9** (transaksi).

---

## 4. Checklist kontrak `KONTRAK_DATA_DS_KE_FULLSTACK.md`

### 4.1 Empat aturan wajib

| # | Aturan | Status di repo |
|---|--------|----------------|
| 1 | `product_costs` / harga modal **hanya pemilik** | △ Role `admin`; route `/products/costs` ditolak untuk `cashier` — **audit uji 403** |
| 2 | Penanda data demonstrasi | △ `syntheticMeta` di banyak response; kolom `is_synthetic` / `data_source` di DB belum seragam di semua tabel |
| 3 | Paket sensitif tidak bocor | △ `.env` jangan di-commit; OWNER_ONLY tidak di response kasir |
| 4 | Harga akhir = `unit_price × (1 − diskon%)`; diskon ≤ `products.discount_percentage`; `partner_fee_pct` **bukan** diskon | ✗ Belum terbukti end-to-end sampai **`POST /discounts/calculate`** dan **`POST /transactions`** |

### 4.2 Urutan impor seed (kontrak)

`branches` → `products` → `customers` → `inventory_current` → `transactions` → `transaction_details` → aturan diskon → `product_costs` — diimplementasi di `seed/import.js` (dengan mapping kolom, mis. `category` → `category_name`).

### 4.3 Endpoint usulan kontrak

| Endpoint kontrak | Implementasi |
|------------------|--------------|
| `GET /dashboard/summary` | ✓ (admin) |
| `GET /restock-recommendations?branch_id=` | ✓ + alias `/dashboard/...` |
| `GET /demand-forecast` | ✓ + alias |
| `GET /products` | ✓ dari PostgreSQL (bukan CSV langsung) |
| `GET /discount-rules` | ✓ |

---

## 5. Endpoint yang terdaftar saat ini (`src/routes/index.js`)

**Publik / health**

- `GET /api/v1/health`

**Auth** (`/api/v1/auth`)

- `POST /login`
- `GET /me`
- `PATCH /active-branch`

**Master & operasional**

- `GET /api/v1/branches`, `/categories`, `/customers`, `/products`, `/services`, `/discount-rules`
- `GET /api/v1/products/costs` (admin)

**Dasbor & analitik (admin)**

- `GET /api/v1/dashboard/summary`, `/dashboard/restock-recommendations`, `/dashboard/demand-forecast`
- `GET /api/v1/restock-recommendations`, `/demand-forecast` (alias)

**Belum ada (prioritas MVP)**

- `GET /api/v1/inventory`
- `POST /api/v1/discounts/calculate`
- `POST /api/v1/transactions`
- Proxy FastAPI, restock draft, dll. (Project Plan tahap lanjutan)

---

## 6. Langkah selanjutnya hingga backend MVP selesai

Urutan disarankan selaras **Project Handoff §7** dan **Project Plan backend** (POS inti dulu, GenAI/deploy belakangan).

### 6.1 Tahap 8 — Inventori

**Tujuan:** Kasir/admin melihat stok **cabang aktif** (`active_branch_id` dari JWT atau query eksplisit untuk admin).

**Kriteria selesai (indikatif):**

- `GET /api/v1/inventory` dengan filter cabang (kasir: paksa cabang sendiri / cabang aktif).
- Join `inventory` + `products`; **tidak** mengekspos `product_costs`.
- Jasa servis: boleh tidak muncul atau stok N/A (non-stok fisik).
- Response + `meta` sintetis; uji PowerShell dengan token kasir.

### 6.2 Tahap 7 — Kalkulasi diskon

**Tujuan:** `POST /api/v1/discounts/calculate` — validasi terhadap `discount_rules`, `categories`, `products.discount_percentage`, perilaku **rekanan** (batas umum hingga ~15% sesu handoff/plan).

**Kriteria:** Body berisi item keranjang + `customer_type` / `customer_id`; return harga per baris, diskon%, subtotal; tolak diskon di atas batas; `partner_fee_pct` dipisahkan sebagai biaya toko, bukan diskon line item.

### 6.3 Tahap 9 — Transaksi POS

**Tujuan:** `POST /api/v1/transactions` dalam **satu transaksi DB**: header + details, update `inventory.stock_qty` untuk produk fisik, **tanpa** mengurangi stok untuk `Jasa servis`.

**Kriteria:** Idempotensi/nomor transaksi sesuai keputusan §6 handoff; konsistensi `net_amount`, `profit`; role kasir terikat cabang; meta sintetis.

### 6.4 Tahap 5 — Tutup verifikasi

- Uji resmi `PATCH /auth/active-branch` untuk kasir vs admin.
- Dokumentasikan token refresh setelah PATCH (JWT baru dengan `activeBranchId`).

### 6.5 Tahap 4 / integrasi frontend (paralel jika perlu)

- Sepakati envelope JSON: tetap `success` + `data` + `meta` **atau** migrasi ke API Contract v2 (`status`, `message`, `data`).
- Dokumentasikan alias path restock/forecast untuk tim React.

### 6.6 Tahap 10–12 — Analitik lanjutan

- Restock **draft** (bukan hanya baca CSV).
- Endpoint opsional `stock_risk_classification` jika FE butuh.
- Embed / auth Streamlit (keputusan tim).

### 6.7 Tahap 11 — Proxy FastAPI (GenAI)

- Routing intent ke backend inventory/transaksi setelah POS inti stabil.
- Mapping alias dari paket `for_genai/` (bukan scope kontrak DS fullstack, tapi Project Plan).

### 6.8 Tahap 15–16 — Uji & deploy

- Kumpulan skenario uji (kasir cabang BR01, admin lintas cabang, 403 modal).
- Environment production: `NODE_ENV=production`, sembunyikan detail DB di error.
- Deploy + `DATABASE_URL` aman.

---

## 7. Perintah operasional (Windows, dari root repo)

```cmd
cd C:\Projects\kios-sumber-urip-backend
npm install
npm run handoff:sync
npm run db:migrate
npm run db:migrate:products
npm run db:seed
npm run db:validate
npm run db:seed-users
npm run dev
```

**Tes cepat master data (PowerShell):**

```powershell
$k = Invoke-RestMethod -Uri "http://localhost:3000/api/v1/auth/login" -Method POST -ContentType "application/json" -Body '{"username":"kasir1","password":"Kasir123!"}'
$h = @{ Authorization = "Bearer $($k.data.token)" }
Invoke-RestMethod -Uri "http://localhost:3000/api/v1/products?limit=5" -Headers $h
Invoke-RestMethod -Uri "http://localhost:3000/api/v1/services" -Headers $h
```

---

## 8. Keputusan interim (sampai tim memutuskan final)

| Topik | Interim |
|-------|---------|
| Pemilik vs admin | Tidak ada role `owner`; **`admin`** = hak pemilik untuk modal & dasbor DS |
| ID master | Mengikuti seed: `BR01`, `OLI-0001`, `CUS-0001`, `SRV-0001`, … |
| Kolom kategori produk | **`category_name`** di PostgreSQL (bukan `category`) |
| Kasir & cabang | `users.branch_id` tetap; `active_branch_id` untuk sesi POS |

**Masih wajib konfirmasi tim:** format nomor transaksi live, metode bayar/refund, lead time final, kebijakan commit CSV seed ke repo publik.

---

## 9. Prompt lanjut untuk sesi AI / developer berikutnya

> Lanjutkan Backend Kios Sumber Urip (A26-CS188). Baca `RANGKUMAN_PROGRESS_BACKEND.md`, `KONTRAK_DATA_DS_KE_FULLSTACK.md`, dan `PROJECT_HANDOFF_BACKEND_KIOS_SUMBER_URIP.md`. Verifikasi health + `db:validate`. Kerjakan **Tahap 8** (`GET /inventory`), lalu **Tahap 7** (`POST /discounts/calculate`), lalu **Tahap 9** (`POST /transactions`). Ikuti aturan jasa non-stok dan RBAC modal. Berikan instruksi CMD Windows + contoh request/response per tahap.

---

*Dokumen living — perbarui §3 dan tanggal header setiap kali satu tahap dinyatakan selesai dengan bukti uji.*
