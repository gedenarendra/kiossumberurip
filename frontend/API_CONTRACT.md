# Kontrak Endpoint API: Backend → Frontend

**Base URL Lokal:** `http://localhost:3000/api/v1` (atau `VITE_API_BASE_URL` di frontend)  
**Sumber Implementasi:** `backend/src/`

---

## 0. Konvensi Global

* **Auth Header:** `Authorization: Bearer <token>` (wajib pada seluruh endpoint kecuali `GET /health` dan `POST /auth/login`).
* **Format Request Body:** Selalu gunakan **`camelCase`** agar lolos validasi Joi pada field wajib.
* **Format Uang & Tanggal:** Uang dalam bilangan bulat Rupiah; tanggal transaksi (`transactionDate`) berformat `YYYY-MM-DD` (zona waktu `Asia/Jakarta`).

### Envelope Sukses
```json
{
  "success": true,
  "data": {},
  "meta": {
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```
> `meta` tidak selalu hadir di semua endpoint. Pada endpoint list/operasional dapat menyertakan field tambahan seperti `count`, `total`, `limit`, `offset`, dan `branchId`.

### Envelope Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Pesan error dalam Bahasa Indonesia",
    "details": [
      { "field": "items", "message": "..." }
    ]
  }
}
```
> **Catatan integrasi `frontend/src/lib/api.js`:** Sesuaikan `normalizeApiError` agar membaca `data?.error?.message`, `data?.error?.code`, dan `data?.error?.details`.

### Kode Error Umum
| HTTP | `error.code` | Penanganan UI |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` / `PAYMENT_INSUFFICIENT` / `BRANCH_REQUIRED` | Tampilkan `details[]` / minta input ulang |
| `401` | `UNAUTHORIZED` / `TOKEN_INVALID` | Hapus token, arahkan ke halaman login |
| `403` | `FORBIDDEN` / `BRANCH_NOT_ALLOWED` | Sembunyikan menu / tampilkan pesan akses ditolak |
| `404` | `PRODUCT_NOT_FOUND` / `CUSTOMER_NOT_FOUND` / `DRAFT_NOT_FOUND` | Tampilkan toast error |
| `409` | `INSUFFICIENT_STOCK` / `INVENTORY_NOT_FOUND` / `DRAFT_ALREADY_OPEN` / `DRAFT_NOT_EDITABLE` | Refresh stok / tampilkan peringatan |
| `422` | `DISCOUNT_EXCEEDS_LIMIT` / `DISCOUNT_EXCEEDS_PRODUCT_LIMIT` | Batasi / beri peringatan input diskon |
| `428` | `ACTIVE_BRANCH_REQUIRED` | Arahkan pilih cabang via `PATCH /auth/active-branch` |

---

## 1. Publik & Auth

### `GET /health`
* **Auth:** Publik
* **Response (200):**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "database": "connected",
    "server_time": "2026-12-08T14:30:00.000Z",
    "products": 120
  }
}
```

### `POST /auth/login`
* **Auth:** Publik
* **Request Body:**
```json
{
  "username": "kasir1",
  "password": "Kasir123!"
}
```
* **Response (200):**
```json
{
  "success": true,
  "data": {
    "token": "<jwt_token>",
    "user": {
      "user_id": 2,
      "username": "kasir1",
      "full_name": "Kasir 1",
      "role": "cashier",
      "branch_id": "BR01",
      "branchId": "BR01",
      "active_branch_id": "BR01",
      "activeBranchId": "BR01"
    }
  }
}
```

### `GET /auth/me`
* **Auth:** `admin`, `cashier`
* **Response (200):**
```json
{
  "success": true,
  "data": {
    "user_id": 2,
    "username": "kasir1",
    "full_name": "Kasir 1",
    "role": "cashier",
    "branch_id": "BR01",
    "branchId": "BR01",
    "active_branch_id": "BR01",
    "activeBranchId": "BR01"
  }
}
```

### `PATCH /auth/active-branch`
* **Auth:** `admin`, `cashier` *(kasir hanya boleh memilih `branch_id` miliknya)*
* **Request Body:**
```json
{
  "branchId": "BR01"
}
```
* **Response (200):** *(Simpan `data.token` baru menggantikan token lama di client)*
```json
{
  "success": true,
  "data": {
    "token": "<new_jwt_token>",
    "user": {
      "user_id": 2,
      "username": "kasir1",
      "full_name": "Kasir 1",
      "role": "cashier",
      "branch_id": "BR01",
      "branchId": "BR01",
      "active_branch_id": "BR01",
      "activeBranchId": "BR01"
    },
    "activeBranchId": "BR01"
  }
}
```

---

## 2. Master Data

### `GET /branches`
* **Auth:** `admin`, `cashier`
* **Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "branchId": "BR01",
      "branch_id": "BR01",
      "branch_name": "Padang Kerta",
      "address": "Jl. Padang Kerta...",
      "phone": "0812...",
      "is_active": true
    }
  ],
  "meta": {
    "count": 3,
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `GET /categories`
* **Auth:** `admin`, `cashier`
* **Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "category_name": "Oli",
      "standard_discount_min_pct": "0.00",
      "standard_discount_max_pct": "10.00",
      "discount_rule_source": "..."
    }
  ],
  "meta": {
    "count": 6,
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `GET /customers`
* **Auth:** `admin`, `cashier`
* **Query Params:**
  * `search` *(opsional)*
  * `customerType` *(opsional: `umum` | `rekanan` | `keluarga` | `pemerintah`)*
  * `limit` *(opsional, 1–500, default `100`)*
  * `offset` *(opsional, default `0`)*
* **Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "customerId": "CUS-0001",
      "customer_id": "CUS-0001",
      "customerType": "rekanan",
      "customer_type": "rekanan",
      "customer_name": "Bengkel Maju",
      "phone": "0812...",
      "preferred_branch_id": "BR01",
      "preferredBranchId": "BR01",
      "partner_fee_pct": 0.05,
      "data_source": "synthetic",
      "is_active": true
    }
  ],
  "meta": {
    "count": 10,
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `GET /products`
* **Auth:** `admin`, `cashier`
* **Query Params:**
  * `category` *(opsional, max 50 karakter)* — filter exact match sesuai `category_name` dari `GET /categories` (contoh: `Oli`, `Ban motor`, `Spare part mobil`). Tanpa `category`, kategori `Jasa servis` dikecualikan; jika `category=Jasa servis` dikirim eksplisit, item jasa akan dikembalikan.
  * `search` *(opsional, max 100 karakter)* — cari berdasarkan `product_name` atau `product_id` (`ILIKE`)
  * `limit` *(1–500, default `100`)*
  * `offset` *(default `0`)*
* **Contoh Request:**
```http
GET /api/v1/products?category=Ban%20motor&limit=50&offset=0
Authorization: Bearer <accessToken>
```
* **Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "product_id": "ACC-0001",
      "product_name": "Busi NGK",
      "category_name": "Aksesoris",
      "category": "Aksesoris",
      "subcategory": "...",
      "brand": "NGK",
      "size_spec": "...",
      "selling_price": 25000,
      "discount_percentage": "5.00",
      "minimum_stock": 5,
      "is_synthetic": true,
      "selling_price_source": "...",
      "discount_rule_source": "...",
      "data_source": "synthetic"
    }
  ],
  "meta": {
    "count": 100,
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `GET /products/costs`
* **Auth:** `admin` only (`403` jika diakses oleh `cashier`)
* **Query Params:** `limit` (default `500`), `offset` (default `0`)
* **Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "product_id": "ACC-0001",
      "product_name": "Busi NGK",
      "cost_price": 18000,
      "data_source": "synthetic"
    }
  ],
  "meta": {
    "count": 100,
    "restricted": "owner_only",
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `GET /services`
* **Auth:** `admin`, `cashier`
* **Query Params:** `search`, `limit` (1–500, default `100`), `offset` (default `0`)
* **Response (200):** Sama seperti `GET /products`, ditambah field:
```json
{
  "is_service": true,
  "isService": true,
  "tracks_inventory": false
}
```

### `GET /discount-rules`
* **Auth:** `admin`, `cashier`
* **Response (200):**
```json
{
  "success": true,
  "data": {
    "by_customer_type": [
      {
        "customer_type": "umum",
        "mode": "negosiasi",
        "default_pct_of_limit": 0,
        "max_pct_of_limit": 100,
        "note": "...",
        "rule_status": "active"
      }
    ],
    "limit_by_category": [
      {
        "category": "Oli",
        "batas_standar_min_pct": "0.00",
        "batas_standar_maks_pct": "10.00",
        "sumber_aturan": "..."
      }
    ],
    "data_source": "synthetic"
  }
}
```

---

## 3. Operasional Kasir / POS

### `GET /inventory`
* **Auth:** `admin`, `cashier` *(kasir wajib punya cabang efektif, jika tidak → `428 ACTIVE_BRANCH_REQUIRED`)*
* **Query Params:**
  * `branchId` *(opsional untuk admin; kasir `403` jika lintas cabang)*
  * `productId` *(opsional; **tidak** bisa digabung dengan `search` → `400`)*
  * `search` *(opsional)*
  * `lowStockOnly` *(boolean, default `false`)*
  * `limit` *(1–500, default `100`)*
  * `offset` *(default `0`)*
* **Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "branch_id": "BR01",
      "branchId": "BR01",
      "product_id": "ACC-0001",
      "productId": "ACC-0001",
      "product_name": "Busi NGK",
      "category_name": "Aksesoris",
      "category": "Aksesoris",
      "brand": "NGK",
      "stock_qty": 12,
      "stockQty": 12,
      "minimum_stock": 5,
      "minimumStock": 5,
      "is_low_stock": false,
      "isLowStock": false,
      "tracks_inventory": true,
      "as_of_date": "2026-10-31T00:00:00.000Z",
      "updated_at": "...",
      "selling_price": 25000,
      "discount_percentage": "5.00",
      "data_source": "synthetic"
    }
  ],
  "meta": {
    "count": 50,
    "branchId": "BR01",
    "scope": "single_branch",
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `POST /discounts/calculate`
* **Auth:** `admin`, `cashier`
* **Request Body:**
```json
{
  "customerType": "umum",
  "customerId": "CUS-0001",
  "items": [
    {
      "productId": "ACC-0001",
      "quantity": 2,
      "requestedDiscountPct": 5
    }
  ]
}
```
> `customerType`, `customerId`, dan `requestedDiscountPct` bersifat opsional. Jika `customerId` diisi, tipe pelanggan diambil dari DB pelanggan.
* **Response (200):**
```json
{
  "success": true,
  "data": {
    "customerId": "CUS-0001",
    "customerType": "umum",
    "customerName": "Budi",
    "discountMode": "negosiasi",
    "items": [
      {
        "productId": "ACC-0001",
        "productName": "Busi NGK",
        "categoryName": "Aksesoris",
        "quantity": 2,
        "unitPrice": 25000,
        "lineGross": 50000,
        "discountPctApplied": 5,
        "discountAmount": 2500,
        "lineNet": 47500,
        "maxAllowedDiscountPct": 10,
        "productMaxDiscountPct": 5
      }
    ],
    "totals": {
      "grossAmount": 50000,
      "totalDiscountAmount": 2500,
      "netAmount": 47500,
      "partnerFeePct": 0,
      "partnerFeeAmount": 0,
      "amountDue": 47500
    },
    "pricingNote": "amountDue = harga setelah diskon baris. partnerFeeAmount adalah biaya toko (other_cost), bukan diskon pelanggan.",
    "data_source": "synthetic"
  }
}
```

### `POST /transactions`
* **Auth:** `admin`, `cashier`
* **Request Body:**
```json
{
  "branchId": "BR01",
  "customerType": "umum",
  "customerId": "CUS-0001",
  "items": [
    {
      "productId": "ACC-0001",
      "quantity": 2,
      "requestedDiscountPct": 5
    }
  ],
  "paymentMethod": "cash",
  "paymentAmount": 50000,
  "discountReason": "Pelanggan tetap"
}
```
> `branchId` wajib bagi `admin` jika belum set `activeBranchId`; `customerType`, `customerId`, `requestedDiscountPct`, `discountReason` opsional; `paymentMethod`: `'cash' | 'qris' | 'transfer'`.
* **Response (201):**
```json
{
  "success": true,
  "data": {
    "transactionId": "TRX-BR01-20261208-001",
    "branchId": "BR01",
    "transactionDate": "2026-12-08",
    "transactionType": "retail",
    "customerId": "CUS-0001",
    "customerType": "umum",
    "customerName": "Budi",
    "discountMode": "negosiasi",
    "items": [
      {
        "productId": "ACC-0001",
        "productName": "Busi NGK",
        "categoryName": "Aksesoris",
        "quantity": 2,
        "unitPrice": 25000,
        "lineGross": 50000,
        "discountPctApplied": 5,
        "discountAmount": 2500,
        "lineNet": 47500,
        "maxAllowedDiscountPct": 10,
        "productMaxDiscountPct": 5,
        "detailId": "DTL-000001",
        "costSubtotal": 36000,
        "profit": 11500
      }
    ],
    "totals": {
      "grossAmount": 50000,
      "totalDiscountAmount": 2500,
      "netAmount": 47500,
      "totalCost": 36000,
      "partnerFeeAmount": 0,
      "grossProfit": 11500,
      "amountDue": 47500,
      "paymentAmount": 50000,
      "changeAmount": 2500
    },
    "paymentMethod": "cash",
    "status": "completed",
    "data_source": "synthetic"
  },
  "meta": {
    "transactionId": "TRX-BR01-20261208-001",
    "branchId": "BR01",
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `GET /transactions`
* **Auth:** `admin`, `cashier`
* **Query Params:** `branchId` (admin), `dateFrom` (`YYYY-MM-DD`), `dateTo` (`YYYY-MM-DD`), `customerId`, `search`, `limit` (1–200, default `50`), `offset` (default `0`)
* **Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "transactionId": "TRX-BR01-20261208-001",
      "branchId": "BR01",
      "branchName": "Padang Kerta",
      "transactionDate": "2026-12-08",
      "transactionType": "retail",
      "customerType": "umum",
      "customerId": "CUS-0001",
      "customerName": "Budi",
      "totalItems": 2,
      "grossAmount": 50000,
      "discountAmount": 2500,
      "netAmount": 47500,
      "paymentMethod": "cash",
      "paymentAmount": 50000,
      "changeAmount": 2500,
      "status": "completed",
      "data_source": "synthetic",
      "createdAt": "..."
    }
  ],
  "meta": {
    "total": 8570,
    "count": 50,
    "branchId": "BR01",
    "scope": "single_branch",
    "offset": 0,
    "limit": 50,
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `GET /transactions/:transactionId`
* **Auth:** `admin`, `cashier`
* **Response (200):**
```json
{
  "success": true,
  "data": {
    "transactionId": "TRX-BR01-20261208-001",
    "branchId": "BR01",
    "branchName": "Padang Kerta",
    "transactionDate": "2026-12-08",
    "customerId": "CUS-0001",
    "customerName": "Budi",
    "customerType": "umum",
    "transactionType": "retail",
    "paymentMethod": "cash",
    "paymentAmount": 50000,
    "changeAmount": 2500,
    "status": "completed",
    "discountReason": null,
    "totals": {
      "grossAmount": 50000,
      "discountAmount": 2500,
      "netAmount": 47500,
      "partnerFeeAmount": 0,
      "amountDue": 47500,
      "totalCost": 36000,
      "grossProfit": 11500
    },
    "items": [
      {
        "detailId": "DTL-000001",
        "productId": "ACC-0001",
        "productName": "Busi NGK",
        "categoryName": "Aksesoris",
        "quantity": 2,
        "unitPrice": 25000,
        "discountAmount": 2500,
        "discountPctApplied": 5,
        "lineNet": 47500,
        "costSubtotal": 36000,
        "profit": 11500
      }
    ],
    "createdAt": "...",
    "data_source": "synthetic"
  },
  "meta": {
    "transactionId": "TRX-BR01-20261208-001",
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```
> Field `totalCost`, `grossProfit`, `createdBy`, `costSubtotal`, dan `profit` hanya dikembalikan jika role `admin`.

### `GET /transactions/:transactionId/receipt`
* **Auth:** `admin`, `cashier`
* **Response (200):** Sama seperti detail transaksi di atas, tanpa field modal/profit (`totalCost`, `grossProfit`, `costSubtotal`, `profit`, `discountReason`, `createdBy`).

---

## 4. Dashboard Analitik (Admin Only)

### `GET /dashboard/summary`
* **Auth:** `admin`
* **Response (200):** `data` berisi objek dari `dashboard_summary.json` dengan key utama:
  * `meta`
  * `kpi`
  * `penjualan_per_kategori`
  * `penjualan_per_cabang_bulan`
  * `produk_teratas`
  * `diskon_per_jenis_pelanggan_kategori`
  * `margin_per_kategori`
  * `ringkasan_restock`
  * `peringatan_stok_teratas`
  * `prediksi_permintaan_mingguan`
  * `perbandingan_model_prediksi`
  * `perbandingan_model_risiko_stok`

### `GET /dashboard/restock-recommendations` *(alias: `GET /restock-recommendations`)*
* **Auth:** `admin`
* **Query Params:** `branch_id` atau `branchId` *(opsional)*
* **Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "branch_id": "BR02",
      "branch_name": "Jalan Nenas",
      "product_id": "BNC-0002",
      "product_name": "GT Radial 175/65R14",
      "category": "Ban mobil",
      "stok_sekarang": "0",
      "minimum_stock": "1",
      "rata2_permintaan_harian": "0.07",
      "hari_cakupan_stok": "0.0",
      "titik_pesan": "3",
      "status_restock": "Habis",
      "saran_jumlah_pesan": "4",
      "risiko_stok": "Kritis",
      "asumsi_lead_time_hari": "3",
      "tanggal_data_stok": "2026-10-31",
      "data_source": "synthetic",
      "prediksi_risiko_periode_depan": "Aman",
      "prob_kritis_pct": "24.6",
      "model_klasifikasi": "Gradient Boosting"
    }
  ],
  "meta": {
    "filter_branch_id": "BR02",
    "count": 45,
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `GET /dashboard/demand-forecast` *(alias: `GET /demand-forecast`)*
* **Auth:** `admin`
* **Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "branch_id": "BR01",
      "category": "Aki",
      "week_start": "2026-10-26",
      "forecast_units": "18.5",
      "model": "Rata-rata 4 minggu",
      "branch_name": "Padang Kerta"
    }
  ],
  "meta": {
    "count": 120,
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

---

## 5. Restock Drafts (Admin Only)

### `GET /restock-drafts`
* **Auth:** `admin`
* **Query Params:** `branchId`, `status` (`draft` | `approved` | `rejected` | `ordered`), `limit` (1–500, default `100`), `offset` (default `0`)
* **Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "draft_id": 1,
      "draftId": 1,
      "branch_id": "BR02",
      "branchId": "BR02",
      "product_id": "BNC-0002",
      "productId": "BNC-0002",
      "product_name": "GT Radial 175/65R14",
      "productName": "GT Radial 175/65R14",
      "proposed_qty": 4,
      "proposedQty": 4,
      "status": "draft",
      "created_by": 1,
      "createdBy": 1,
      "created_at": "...",
      "createdAt": "...",
      "updated_at": "...",
      "updatedAt": "..."
    }
  ],
  "meta": {
    "count": 1,
    "branchId": null,
    "status": null,
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `POST /restock-drafts`
* **Auth:** `admin`
* **Request Body:**
```json
{
  "branchId": "BR02",
  "productId": "BNC-0002",
  "proposedQty": 10
}
```
* **Response (201):** `data` berisi 1 objek draf seperti item pada `GET /restock-drafts`.

### `POST /restock-drafts/from-recommendations`
* **Auth:** `admin`
* **Request Body:**
```json
{
  "branchId": "BR02",
  "statusRestock": ["Habis"],
  "skipExisting": true
}
```
> `statusRestock` dan `skipExisting` bersifat opsional.
* **Response (201):**
```json
{
  "success": true,
  "data": {
    "created": [
      {
        "draft_id": 1,
        "draftId": 1,
        "branch_id": "BR02",
        "branchId": "BR02",
        "product_id": "BNC-0002",
        "productId": "BNC-0002",
        "product_name": "GT Radial 175/65R14",
        "productName": "GT Radial 175/65R14",
        "proposed_qty": 4,
        "proposedQty": 4,
        "status": "draft"
      }
    ],
    "skipped": [],
    "source": "restock_recommendation.csv",
    "filter_branch_id": "BR02",
    "filter_status_restock": ["Habis"]
  },
  "meta": {
    "created_count": 1,
    "skipped_count": 0,
    "branchId": "BR02",
    "data_source": "synthetic",
    "disclaimer": "Data demonstrasi (sintetis) — bukan data operasional nyata Sumber Urip."
  }
}
```

### `PATCH /restock-drafts/:draftId`
* **Auth:** `admin` *(hanya bisa diubah jika status saat ini `draft`)*
* **Request Body:** *(minimal salah satu field)*
```json
{
  "proposedQty": 12,
  "status": "approved"
}
```
* **Response (200):** `data` berisi objek draf yang telah diperbarui.

### `DELETE /restock-drafts/:draftId`
* **Auth:** `admin` *(hanya bisa dihapus jika status saat ini `draft`)*
* **Response (200):**
```json
{
  "success": true,
  "data": {
    "draftId": 1,
    "deleted": true
  }
}
```
