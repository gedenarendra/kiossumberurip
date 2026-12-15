# Dokumentasi Endpoint Internal Backend (FS) untuk AI Engine (AE)

Dokumen ini merangkum seluruh endpoint internal pada Fullstack Backend (`FS`) yang dapat diakses oleh AI Engine (`AE`) untuk mengambil data produk, harga, stok, diskon, dan katalog dari PostgreSQL secara **read-only** tanpa mengekspos data sensitif (`product_costs` / `cost_price`, `users`, atau `transactions`).

---

## 1. Base URL & Autentikasi

- **Base Prefix:** `/api/v1/internal/ai` (terpasang di `routes/index.js` di bawah prefix `/api/v1`)
- **Header Wajib (semua endpoint):**
  - `X-API-Key: <FS_INTERNAL_API_KEY>` (dicocokkan dengan `env.FS_INTERNAL_API_KEY` menggunakan `crypto.timingSafeEqual`)
- **Error Autentikasi:**
  - `401 UNAUTHORIZED` — `X-API-Key` kosong atau tidak cocok.
  - `503 INTERNAL_API_UNCONFIGURED` — `FS_INTERNAL_API_KEY` belum diset di `.env` backend.

---

## 2. Daftar Endpoint

### 2.1 `GET /api/v1/internal/ai/price`

Mengambil harga jual produk/jasa berdasarkan `product_id` (tanpa harga modal).

- **Query Parameters:**
  - `product_id` _(wajib, string max 10 karakter)_
- **Response `200 OK`:**
  ```json
  {
    "product_id": "OLI-0001",
    "product_name": "Federal Oil Matic 1 L",
    "category_name": "Oli",
    "selling_price": 52500,
    "currency": "IDR",
    "is_active": true
  }
  ```
- **Error:**
  - `400 VALIDATION_ERROR` — `product_id` tidak dikirim atau > 10 karakter.
  - `404 PRODUCT_NOT_FOUND` — `product_id` tidak ditemukan di tabel `products`.

---

### 2.2 `GET /api/v1/internal/ai/stock`

Mengambil jumlah stok fisik produk di cabang tertentu. Untuk produk kategori jasa (`Jasa servis`), `stock_qty` dan `minimum_stock` bernilai `null` dan `is_service: true`.

- **Header Tambahan Wajib:**
  - `X-Allowed-Branches` _(wajib, daftar kode cabang dipisah koma, mis. `BR01` atau `BR01,BR02,BR03`)_
- **Query Parameters:**
  - `product_id` _(wajib, string max 10 karakter)_
  - `branch_id` _(wajib, kode cabang mis. `BR01`–`BR03` atau ID numerik yang dinormalisasi)_
- **Response `200 OK` (Produk Fisik):**
  ```json
  {
    "product_id": "ACC-0002",
    "product_name": "Aki GS Astra",
    "branch_id": "BR01",
    "branch_name": "Kios Pusat",
    "is_service": false,
    "stock_qty": 5,
    "minimum_stock": 3,
    "as_of_date": "2026-12-11"
  }
  ```
- **Response `200 OK` (Jasa Servis):**
  ```json
  {
    "product_id": "SRV-0001",
    "product_name": "Jasa Ganti Oli",
    "branch_id": "BR01",
    "branch_name": "Kios Pusat",
    "is_service": true,
    "stock_qty": null,
    "minimum_stock": null,
    "as_of_date": "2026-12-11"
  }
  ```
- **Error:**
  - `400 VALIDATION_ERROR` — query tidak valid atau header `X-Allowed-Branches` kosong/tidak valid.
  - `403 BRANCH_NOT_ALLOWED` — `branch_id` yang diminta tidak termasuk dalam `X-Allowed-Branches`.
  - `404 PRODUCT_NOT_FOUND` / `404 BRANCH_NOT_FOUND` / `404 INVENTORY_NOT_FOUND`.

---

### 2.3 `GET /api/v1/internal/ai/discount`

Menghitung aturan diskon dan estimasi harga setelah diskon menggunakan `discountCalculateService` berdasarkan tipe pelanggan.

- **Query Parameters:**
  - `product_id` _(wajib, string max 10 karakter)_
  - `customer_type` _(opsional, default `'umum'`)_ — nilai valid: `umum | rekanan | keluarga | pemerintah | pemerintahan | general | partner`
- **Response `200 OK`:**
  ```json
  {
    "product_id": "ACC-0002",
    "product_name": "Aki GS Astra",
    "customer_type": "rekanan",
    "mode": "otomatis",
    "default_discount_pct": 8,
    "maximum_discount_pct": 8,
    "selling_price": 38500,
    "estimated_price_after_default_discount": 35420,
    "estimated_price_after_max_discount": 35420,
    "currency": "IDR"
  }
  ```
  _(Menggunakan rumus pengali `discount_rules.default_pct_of_limit / 100 × product.discount_percentage`, dengan cap kategori & cap 15% untuk `rekanan`. Jika aturan diskon berstatus nonaktif, `mode` bernilai `'inactive'` dan persentase diskon bernilai `0`.)_
- **Error:**
  - `400 VALIDATION_ERROR` — parameter tidak valid.
  - `404 PRODUCT_NOT_FOUND` — produk tidak ditemukan atau nonaktif.

---

### 2.4 `GET /api/v1/internal/ai/catalog`

Mengambil daftar katalog produk & jasa untuk sinkronisasi in-memory cache AE (tanpa `cost_price`).

- **Query Parameters:**
  - `updated_since` _(opsional, ISO-8601 timestamp, mis. `2026-12-01T00:00:00Z`)_
- **Response `200 OK`:**
  ```json
  {
    "products": [
      {
        "product_id": "ACC-0002",
        "product_name": "Aki GS Astra",
        "category_name": "Aki",
        "subcategory": "Aki Kering",
        "brand": "GS Astra",
        "size_spec": "12V 5Ah",
        "is_active": true
      }
    ],
    "total": 446,
    "last_updated": "2026-12-11T08:00:00.000Z"
  }
  ```

---

### 2.5 `GET /api/v1/internal/ai/products`

Mengambil daftar ringkas seluruh produk & jasa aktif (hanya `product_id` dan `product_name`) untuk pencocokan nama produk di AE.

- **Query Parameters:** Tidak ada.
- **Response `200 OK`:**
  ```json
  {
    "products": [
      {
        "product_id": "ACC-0002",
        "product_name": "Aki GS Astra"
      }
    ],
    "total": 446
  }
  ```

---

### 2.6 `GET /api/v1/internal/ai/discount-rules`

Mengambil seluruh aturan diskon per tipe pelanggan (`discount_rules`) dan batas diskon standar per kategori tanpa perlu mengirim `product_id`.

- **Query Parameters:** Tidak ada.
- **Response `200 OK`:**
  ```json
  {
    "by_customer_type": [
      {
        "customer_type": "rekanan",
        "mode": "otomatis",
        "default_pct_of_limit": 100,
        "max_pct_of_limit": 100,
        "note": "Pengali 100% dari batas diskon produk",
        "rule_status": "active"
      }
    ],
    "limit_by_category": [
      {
        "category": "Oli",
        "batas_standar_min_pct": 0,
        "batas_standar_maks_pct": 15,
        "sumber_aturan": "admin_panel"
      }
    ]
  }
  ```

---

## 3. Kontrak Request FS → AE (`POST {AI_SERVICE_URL}/chat`)

Setiap kali user mengirim pesan di chat, backend FS meneruskan permintaan ke AE melalui `aiClientService.requestAiReply`:

- **Method & Path:** `POST {AI_SERVICE_URL}/chat`
- **Headers:**
  - `Content-Type: application/json`
  - `X-API-Key: <AI_SERVICE_API_KEY>`
- **Request Body:**

  ```json
  {
    "message": "Kalau di cabang BR02 stoknya berapa?",
    "branch_id": "BR01",
    "allowed_branch_ids": ["BR01", "BR02", "BR03"],
    "customer_type": "umum",
    "history": [
      { "role": "user", "content": "Berapa harga Federal Oil Matic 1 L?" },
      {
        "role": "assistant",
        "content": "Harga Federal Oil Matic 1 L adalah Rp 52.500."
      }
    ]
  }
  ```

  - `branch_id`: kode cabang aktif (`BR01`–`BR03`) atau `null`.
  - `allowed_branch_ids`: daftar cabang yang boleh diakses user (`BR01`–`BR03`, 1–3 item).
  - `customer_type`: `umum | rekanan | keluarga | pemerintah`.
  - `history`: maksimal **8 pesan terbaru** berstatus `completed` dari percakapan yang sama (`[{ role: "user" | "assistant", content: string }]`, diurutkan kronologis dari terlama ke terbaru). _(Schema `ChatRequest` di AE harus mengizinkan field `history` ini.)_

- **Validasi & Mapping Respons AE ke DB FS:**
  - `data_mode` wajib bernilai `"backend"` (jika `"mock"`, FS menolak dengan `502 AI_NON_FACTUAL_MODE`).
  - `status` (string) dan `success` (boolean) wajib ada; jika `status === "unavailable"`, FS mengembalikan `503 AI_DATA_UNAVAILABLE`.
  - `answer` _(wajib string non-kosong)_ → disimpan sebagai `content` pesan `assistant`.
  - `intent`: `tanya_harga` → `harga`, `cek_stok` → `stok`, `tanya_diskon` → `diskon`, `lainnya` → `out_konten`.

---

## 4. Catatan Keamanan & Keselarasan Data

- Seluruh endpoint `/api/v1/internal/ai/*` mengembalikan JSON objek langsung (tanpa pembungkus `{ success, data }` seperti endpoint FE lainnya, sedangkan error tetap memakai `{ success: false, error: { code, message } }`).
- Kolom harga modal (`cost_price` dari tabel `product_costs`) **tidak pernah** disertakan dalam respons endpoint mana pun.
- RBAC akses cabang pada `/api/v1/internal/ai/stock` ditegakkan melalui header `X-Allowed-Branches` yang berasal dari scope user pada sesi chat.
