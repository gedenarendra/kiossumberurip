# Kontrak API: Backend → Tim Frontend (React)

**Status:** MVP POS **siap integrasi** (tahap backend 5–10). Data operasional dan historis dari seed DS adalah **SINTETIS** (Jan–Okt 2026). Tampilkan penanda demonstrasi di UI selama backend masih memakai data tersebut.

**Repositori backend:** `kios-sumber-urip-backend`  
**Base URL lokal:** `http://localhost:3000/api/v1`  
**Terakhir selaras API:** 2026-12-05 (Asia/Jakarta)

---

## Dokumen terkait (baca bersama)

| Dokumen | Peran |
|---------|--------|
| **KONTRAK_DATA_DS_KE_FULLSTACK.md** (`handoff/for_fullstack/` di paket DS) | Aturan modal, diskon/fee, label sintetis, sumber CSV dasbor |
| [RANGKUMAN_PROGRESS_BACKEND.md](./RANGKUMAN_PROGRESS_BACKEND.md) | Riwayat implementasi, checklist tahap, §5.1 ringkas |
| `scripts/smoke-mvp-pos.sh` | Regression HTTP auth + POS + RBAC (jalankan sebelum demo integrasi) |

---

## 1. Menjalankan API (lokal)

```powershell
copy .env.example .env
# DATABASE_URL, JWT_SECRET (min. 32 karakter)
npm install
npm run dev
```

- **Health:** `GET /api/v1/health` (tanpa auth).
- **CORS:** default mengizinkan `http://localhost:5173` (Vite). Tambah origin production di env `CORS_ORIGINS` (pisah koma).
- **Akun uji:** `kasir1` / `Kasir123!` (cabang home BR01), `admin` / `Admin123!` (lintas cabang).

---

## 2. Autentikasi

| Item | Aturan |
|------|--------|
| Header | `Authorization: Bearer <accessToken>` pada semua endpoint kecuali login & health |
| Login | `POST /auth/login` body `{ "username", "password" }` → `data.token` + profil user |
| Profil | `GET /auth/me` |
| Cabang aktif | `PATCH /auth/active-branch` body `{ "branchId": "BR01" }` → **token baru** di `data.token` (ganti token di client) |

### Peran di JWT (`role`)

| `role` | Makna di UI | Catatan |
|--------|-------------|---------|
| `cashier` | Kasir | Hanya cabang `branchId` (home) dan/atau `activeBranchId`; tidak boleh `/products/costs`, dasbor admin, restock draft |
| `admin` | Pemilik (interim) | Semua endpoint kasir + modal + dasbor + restock draft |

Kasir **boleh** transaksi tanpa PATCH cabang jika `branchId` home sudah ada di JWT; PATCH tetap disarankan agar kasir multi-sesi konsisten memakai `activeBranchId`.

---

## 3. Format response (kontrak envelope)

### Sukses

```json
{
  "success": true,
  "data": { },
  "meta": {
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip.",
    "...": "field tambahan per endpoint"
  }
}
```

`meta` tidak selalu ada; pada endpoint dasbor, inventori, transaksi, dan master operasional yang mengikat data seed/operasi, backend menyertakan `data_source` + `disclaimer`.

### Error

```json
{
  "success": false,
  "error": {
    "code": "KODE_MACHINE",
    "message": "Pesan manusia (Bahasa Indonesia)",
    "details": { }
  }
}
```

**Validasi body/query (Joi):** HTTP **400**, `code`: `VALIDATION_ERROR`, `error.details`: array `{ field, message }`.

### Konvensi nama field

- API menerima **camelCase** atau **snake_case** pada banyak body/query (contoh: `branchId` / `branch_id`).
- Response cenderung **camelCase** pada objek baru (transaksi, restock); beberapa field ganda (`branch_id` + `branchId` pada draf) untuk kompatibilitas.
- **Cabang:** input `branchId` boleh **kode operasional** (`BR01`–`BR03`) atau **numerik mock** (`1`–`3`, string/number). Server menormalisasi ke `BR0x`. Respons cabang/auth/inventori menyertakan `branchId`, `branch_id`, `branchNumericId`, `defaultBranchId` (mapping `1↔BR01`, `2↔BR02`, `3↔BR03`).

### JSON & uang

- UTF-8; uang = **bilangan bulat Rupiah** (tanpa desimal di response POS).
- Tanggal transaksi live: zona **Asia/Jakarta** (`YYYY-MM-DD` di header transaksi).

---

## 4. Aturan wajib frontend

1. **Jangan** kirim total tagihan atau diskon final dari klien sebagai kebenaran pada `POST /transactions`. Gunakan `POST /discounts/calculate` untuk preview; server menghitung ulang saat bayar.
2. **Jangan** menampilkan harga modal / profit ke kasir — gunakan `GET /transactions/:id` tanpa mengandalkan field yang hanya ada untuk admin (`totalCost`, `profit`, dll.).
3. **Jangan** panggil `GET /products/costs` dari sesi kasir (akan **403**).
4. Tampilkan **"Data demonstrasi (sintetis)"** (atau setara) bila `meta.data_source === "synthetic"` atau di halaman dasbor/historis seed.
5. Katalog: `GET /products` **tanpa** kategori `Jasa servis` bila `category` kosong/`Semua`; layanan lewat `GET /services` atau `GET /products?category=Jasa`.
   - Query `category` (alias `categoryName`): **`Suku Cadang`** = semua produk fisik (semua kategori DS kecuali `Jasa servis`); **`Jasa`** = hanya `Jasa servis`; **`Ban motor`**, **`Oli`**, dll. = filter tepat satu kategori DS.
   - Field respons `category` = label POS (`Suku Cadang` / `Jasa`); `categoryName` = nama kategori di database.
   - Tab kategori POS: `GET /categories?view=pos` → dua baris (`Suku Cadang`, `Jasa`). Default `/categories` tetap sembilan kategori DS + field `category` / `isService`.
   - **Inventori:** baris stok memakai field `category` / `categoryName` / `isService` yang sama; filter `GET /inventory?category=` mengikuti aturan di atas (hanya produk ber-stok, tanpa baris jasa).
6. Fee rekanan (`partnerFeeAmount` / `partner_fee_pct`) adalah **biaya toko**, bukan diskon pelanggan — jangan kurangi `amountDue` dengan fee tersebut.
7. Restock draft **tidak** mengubah stok inventori; hanya workflow persiapan pemesanan (status di PostgreSQL).

---

## 5. Peta endpoint (ringkas)

### Publik

| Method | Path | Auth |
|--------|------|------|
| GET | `/health` | Tidak |

### Auth — `/auth`

| Method | Path | Role |
|--------|------|------|
| POST | `/login` | Publik |
| GET | `/me` | Auth |
| PATCH | `/active-branch` | Auth |

### Master (semua butuh auth)

| Method | Path | Kasir | Admin |
|--------|------|:-----:|:-----:|
| GET | `/branches` | ✓ | ✓ |
| POST / PATCH | `/branches`, `/branches/:branchId` | ✗ | ✓ |
| GET | `/categories` | ✓ | ✓ |
| POST / PATCH | `/categories`, `/categories/:categoryName` | ✗ | ✓ |
| GET | `/customers?customerType=&search=&limit=&offset=` | ✓ | ✓ |
| GET | `/products?search=&category=&limit=&offset=` | ✓ | ✓ |
| POST / PATCH | `/products`, `/products/:productId` | ✗ | ✓ |
| GET | `/services?…` | ✓ | ✓ |
| GET | `/discount-rules` | ✓ | ✓ |
| PUT / PATCH | `/discount-rules` | ✗ | ✓ |
| GET | `/products/costs` | ✗ | ✓ |

### Operasional kasir

| Method | Path | Catatan |
|--------|------|---------|
| GET | `/inventory` | Query: `category` / `categoryName` (sama aturan seperti `/products`), `search`, `productId` (eksak), `lowStockOnly`, `limit`, `offset`; `branchId` numerik atau `BR0x` (kasir: cabang efektif; admin opsional) |
| POST | `/inventory/adjust` | **Admin saja** — penyesuaian stok manual (`branchId`, `productId`, `delta` atau `stockQty`, opsional `reason`, `note`); mencatat log `stock_movements` |
| GET | `/catalog/bootstrap` | Satu panggilan: profil, cabang, kategori POS+master, produk, layanan, inventori cabang aktif; query `productLimit`, `inventoryLimit`, `includeInventory` (default true) |
| POST | `/discounts/calculate` | Preview keranjang |
| POST | `/transactions` | Bayar (201) |
| GET | `/transactions` | Riwayat; `meta.total` untuk paginasi |
| GET | `/transactions/:transactionId` | Detail; financials hanya bermakna untuk admin |
| GET | `/transactions/:transactionId/receipt` | Nota ringkas |
| POST | `/transactions/:transactionId/cancel` | **Admin saja** (juga alias `PATCH`); void transaksi + kembalikan stok fisik + log `stock_movements` |

### Dasbor pemilik (admin)

| Method | Path | Sumber |
|--------|------|--------|
| GET | `/dashboard/summary` | JSON handoff |
| GET | `/dashboard/restock-recommendations?branch_id=` | CSV handoff |
| GET | `/dashboard/demand-forecast` | CSV handoff |
| GET | `/restock-recommendations`, `/demand-forecast` | Alias path di atas |

### Restock draft (admin)

| Method | Path |
|--------|------|
| GET | `/restock-drafts?branchId=&status=` |
| POST | `/restock-drafts` |
| POST | `/restock-drafts/from-recommendations` |
| PATCH | `/restock-drafts/:draftId` |
| POST | `/restock-drafts/:draftId/receive` (tandai `received` + tambah `inventory.stock_qty` + log `stock_movements`) |
| DELETE | `/restock-drafts/:draftId` (hanya `status === "draft"`) |

---

## 6. Alur MVP — halaman kasir (wajib)

Urutan yang disarankan untuk React:

1. **Login** → simpan `token`.
2. Jika multi-cabang / UX memilih cabang: **PATCH active-branch** → simpan **token baru**.
3. **Katalog:** `GET /products`, `GET /services`, `GET /customers` (filter tipe jika perlu) — **atau** `GET /catalog/bootstrap` untuk muat awal POS (produk + layanan + stok cabang aktif + `stockByBranch` dengan kunci numerik dan `BR0x`).
4. **Stok cabang:** `GET /inventory?search=…` atau `?productId=ACC-0001` atau `?category=Suku Cadang`. Tangani **428** → arahkan pilih cabang (PATCH).
5. **Keranjang:** `POST /discounts/calculate` dengan `customerType` atau `customerId` + `items[]`.
6. **Bayar:** `POST /transactions` (field pembayaran + items sama seperti preview).
7. **Nota:** `GET /transactions/:id/receipt` atau detail.
8. **Riwayat:** `GET /transactions?limit=50&offset=0` — gunakan `meta.total`, `meta.limit`, `meta.offset`.

### Contoh — preview diskon

`POST /discounts/calculate`

```json
{
  "customerType": "umum",
  "items": [
    { "productId": "ACC-0001", "quantity": 2, "requestedDiscountPct": 5 }
  ]
}
```

Gunakan `data.totals.amountDue` sebagai tagihan pelanggan. `data.totals.partnerFeeAmount` hanya relevan untuk tipe rekanan (informasi toko).

### Contoh — transaksi

`POST /transactions`

```json
{
  "customerType": "umum",
  "items": [
    { "productId": "ACC-0001", "quantity": 1 }
  ],
  "paymentMethod": "cash",
  "paymentAmount": 50000
}
```

ID transaksi live: pola `TRX-{BRxx}-{YYYYMMDD}-{seq}` (contoh `TRX-BR01-20261205-006`). Riwayat juga berisi transaksi **seed** historis (format berbeda) — gunakan paginasi, jangan asumsikan hanya transaksi hari ini.

---

## 7. Alur MVP — dasbor pemilik (admin)

1. Login `admin`.
2. Optional: `PATCH /auth/active-branch` untuk filter mental cabang (banyak endpoint admin boleh `branchId` di query).
3. Ringkasan: `GET /dashboard/summary`.
4. Rekomendasi restock: `GET /restock-recommendations?branch_id=BR02`.
5. Forecast: `GET /demand-forecast`.
6. Stok rendah (tanpa CSV): `GET /inventory?lowStockOnly=true&branchId=BR02`.
7. Draft pemesanan:
   - `POST /restock-drafts/from-recommendations` body `{ "branchId": "BR02", "statusRestock": ["Habis"] }`
   - Edit: `PATCH /restock-drafts/:draftId` `{ "proposedQty": 12, "status": "approved" }`

Status draf: `draft` → `approved` | `rejected` | `ordered`. Hanya `draft` yang bisa dihapus atau diedit qty/status.

---

## 8. Kode error — tangani di UI

| HTTP | `error.code` | Kapan | Saran UI |
|------|----------------|-------|----------|
| 401 | `UNAUTHORIZED` / `TOKEN_INVALID` | Token hilang/kadaluarsa | Logout, ke login |
| 403 | `FORBIDDEN` | Role salah (mis. kasir buka costs/draf) | Sembunyikan menu |
| 403 | `BRANCH_NOT_ALLOWED` | Kasir lintas cabang | Pesan cabang tidak diizinkan |
| 400 | `VALIDATION_ERROR` | Body/query salah | Tampilkan `details[]` |
| 400 | `PAYMENT_INSUFFICIENT` | `paymentAmount` < tagihan | Minta nominal ulang |
| 400 | `BRANCH_REQUIRED` | Admin transaksi tanpa cabang | Pilih cabang |
| 428 | `ACTIVE_BRANCH_REQUIRED` | Kasir tanpa cabang efektif | Modal pilih cabang → PATCH |
| 404 | `PRODUCT_NOT_FOUND`, `CUSTOMER_NOT_FOUND`, `DRAFT_NOT_FOUND`, … | Resource tidak ada | Toast + rollback |
| 409 | `INSUFFICIENT_STOCK` | Stok kurang | Kurangi qty / refresh inventori |
| 409 | `INVENTORY_NOT_FOUND` | Produk tidak ada di cabang | Hapus dari keranjang |
| 409 | `DRAFT_ALREADY_OPEN` | Draf duplikat produk+cabang | Buka draf existing |
| 409 | `DRAFT_NOT_EDITABLE` | Ubah draf non-draft | Read-only |
| 422 | `DISCOUNT_EXCEEDS_LIMIT` | Diskon nego terlalu tinggi | Clamp / warning di input |
| 422 | `DISCOUNT_RULE_NOT_FOUND` / `DISCOUNT_RULE_INACTIVE` | Konfigurasi diskon | Hubungi admin |

---

## 9. Query & paginasi yang sering dipakai

| Endpoint | Query | Default limit |
|----------|-------|---------------|
| `/products` | `category` (eksak `category_name`), `search`, `limit`, `offset` | 100; max 500 |
| `/services`, `/customers` | `search`, `limit`, `offset` | 100 |
| `/inventory` | `branchId`, `category`, `categoryName`, `productId`, `search`, `lowStockOnly`, `limit`, `offset` | 100; max 500 |
| `/catalog/bootstrap` | `productLimit`, `inventoryLimit`, `includeInventory` | produk/inventori default 100; max 500 |
| `/transactions` | `branchId` (admin), `dateFrom`, `dateTo`, `search`, `customerId`, `limit`, `offset` | 50; max 200 |
| `/restock-drafts` | `branchId`, `status`, `limit`, `offset` | 100 |

**Catatan:** `productId` di inventori **tidak** bisa digabung dengan `search` (400).

### Contoh — filter produk per kategori

`GET /api/v1/products?category=Ban%20motor&limit=50&offset=0`

```json
{
  "success": true,
  "data": [
    {
      "product_id": "BNM-0001",
      "product_name": "IRC NF 59 70/90-14 Tubetype",
      "category_name": "Ban motor",
      "category": "Ban motor",
      "subcategory": "ban luar tubetype",
      "brand": "IRC",
      "size_spec": "70/90-14",
      "selling_price": 192000,
      "discount_percentage": "12.00",
      "minimum_stock": 3,
      "is_synthetic": true,
      "selling_price_source": "pricelist_irc_het_2026-06-15 (transkripsi foto)",
      "discount_rule_source": "owner_info",
      "data_source": "synthetic"
    }
  ],
  "meta": {
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip.",
    "count": 1
  }
}
```

---

## 10. Belum tersedia (jangan diandalkan di UI v1)

| Fitur | Keterangan |
|-------|------------|
| Proxy **GenAI** / FastAPI | Tahap 11 — chatbot belum di backend |
| `GET …/stock_risk_classification` | CSV DS ada; endpoint belum |
| Embed **Streamlit** | Keputusan tim / tahap 12 |
| Restock → **update stok** otomatis | Lewat `POST /restock-drafts/:draftId/receive` (status `ordered`/`approved` → `received` otomatis menambah `inventory.stock_qty`) |
| Deploy staging URL tetap | Setelah tahap 15–16; sementara `localhost` |

---

## 11. Verifikasi sebelum merge integrasi

Dari root backend (server menyala):

```powershell
npm run smoke:mvp-pos
```

Skrip memeriksa antara lain: list transaksi kasir, 403 lintas cabang, 403 costs, inventori `productId`, restock from-recommendations, 403 kasir pada restock-drafts.

---

## 12. Hal yang masih perlu konfirmasi lintas tim

| Topik | Tim | Dampak FE |
|-------|-----|-----------|
| URL API staging & `CORS_ORIGINS` | Backend + DevOps | Env Vite `VITE_API_BASE` |
| Apakah historis seed ditampilkan penuh di kasir | Product | UX riwayat transaksi |
| Workflow restock setelah `ordered` | Pemilik + backend | Layar "barang datang" (belum ada API) |
| Chatbot wajib di capstone | GenAI + FE | Tunggu tahap 11 atau mock |
| Copy disclaimer sintetis | DS + pemilik | Footer dasbor |

---

## 13. Kontak teknis

Perubahan breaking API harus disertai update file ini dan entri di [RANGKUMAN_PROGRESS_BACKEND.md](./RANGKUMAN_PROGRESS_BACKEND.md). Usulkan perubahan kontrak lewat PR backend + ping channel tim fullstack.
