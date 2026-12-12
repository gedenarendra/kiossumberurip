# FS–AE & FE–FS API Contract (Revised v2 — 4 Intents)

Dokumen ini merupakan kontrak API yang telah dioptimalkan dan diselaraskan dengan skema PostgreSQL Sumber Urip, **Project Plan Tahap 11 (Proxy FastAPI GenAI)**, **4 Kebijakan Wajib Capstone (`KONTRAK_DATA_DS_KE_FULLSTACK.md`)**, serta batasan **4 intent AE** (`harga`, `stok`, `diskon`, `out_konten`).

---

## 0. Kepatuhan Ketentuan Capstone & Project Plan (A26-CS188)

| Ketentuan Wajib | Implementasi pada Kontrak & Alur Chatbot |
|---|---|
| **1. Harga Modal (`product_costs`) Hanya Pemilik** | Endpoint `/internal/ai/*` dan `/chat` **dilarang** mengambil atau mengembalikan `cost_price`, `totalCost`, atau `profit` (berlaku untuk `cashier` maupun `admin` di chatbot). |
| **2. Penanda Data Demonstrasi (Sintetis)** | Response endpoint `/api/v1/conversations/:id/messages` menyertakan `meta` dari `syntheticMeta.js` (`data_source: "synthetic"`) selama DB masih memakai data seed DS. |
| **3. Keamanan & Branch Lock** | `AI_SERVICE_API_KEY` & `FS_INTERNAL_API_KEY` hanya di `.env` server FS. Karyawan (`cashier`) terkunci pada `branch_id` penugasannya (`403 EMPLOYEE_LOCATION_REQUIRED` jika kosong, `allowed_branch_ids: [branch_id]`). |
| **4. Aturan Diskon & Fee Rekanan** | Perhitungan `GET /internal/ai/discount` memakai `discountCalculateService.js` (`unit_price × (1 - diskon%)`, cap `rekanan` 15%). `partner_fee_pct` adalah **biaya toko** dan **bukan diskon pelanggan**. |

---

## 1. Ruang Lingkup 4 Intent AE

| Intent | Deskripsi | Internal API yang Dipanggil AE |
|---|---|---|
| `harga` | Menanyakan harga jual produk/jasa | `GET /internal/ai/price` |
| `stok` | Menanyakan jumlah stok produk di cabang | `GET /internal/ai/stock` |
| `diskon` | Menanyakan aturan/nominal diskon produk | `GET /internal/ai/discount` |
| `out_konten` | Pertanyaan di luar cakupan 3 topik di atas (harga, stok, diskon). Chatbot akan merespons tidak dapat menjawab atau mengembalikan pesan fallback sesuai respons yang telah ditentukan di AE. | **Tidak ada** (AE langsung mengembalikan respons fallback) |

---

## 2. Frontend → Backend FS (`/api/v1/conversations`)

Mengikuti konvensi `backend/src/utils/response.js` (envelope `{ success, data, meta? }` dan format `camelCase` pada objek baru). Semua endpoint wajib menyertakan `Authorization: Bearer <USER_ACCESS_TOKEN>`.

### 2.1 Create Conversation — `POST /api/v1/conversations`

**Request Body:**
```json
{
  "title": "Cek stok oli"
}
```
> `title` bersifat **opsional** (default: `"Percakapan Baru"`, dan dapat otomatis diperbarui dari potongan pesan pertama user).

**Response — `201 Created`:**
```json
{
  "success": true,
  "data": {
    "conversationId": "7f0cab3a-8f61-4fb0-89e4-d7ccc62aff40",
    "branchId": "BR01",
    "title": "Cek stok oli",
    "createdAt": "2026-12-11T06:20:00.000Z"
  }
}
```
> Untuk `admin` yang belum memilih cabang aktif (`users.branch_id` dan `active_branch_id` masih `NULL`), `branchId` bernilai `null`. Untuk `cashier`, jika `branch_id` masih `NULL`, endpoint mengembalikan `403 EMPLOYEE_LOCATION_REQUIRED`.

### 2.2 Get Conversation List — `GET /api/v1/conversations?page=1&limit=10`

**Response — `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "conversationId": "7f0cab3a-8f61-4fb0-89e4-d7ccc62aff40",
      "branchId": "BR01",
      "title": "Cek stok oli",
      "lastMessagePreview": "Stok Yamalube Matic 0.8 L di cabang Padang Kerta...",
      "createdAt": "2026-12-11T06:20:00.000Z",
      "updatedAt": "2026-12-11T06:21:10.000Z"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1
    }
  }
}
```

### 2.3 Get Messages — `GET /api/v1/conversations/:conversationId/messages?limit=50`

**Response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "conversationId": "7f0cab3a-8f61-4fb0-89e4-d7ccc62aff40",
    "messages": [
      {
        "messageId": "a1111111-1111-1111-1111-111111111111",
        "role": "user",
        "content": "Berapa stok Yamalube Matic 0.8 L?",
        "status": "completed",
        "createdAt": "2026-12-11T06:20:05.000Z"
      },
      {
        "messageId": "b2222222-2222-2222-2222-222222222222",
        "role": "assistant",
        "content": "Stok Yamalube Matic 0.8 L di cabang Padang Kerta (BR01) saat ini 24 pcs.",
        "intent": "stok",
        "status": "completed",
        "createdAt": "2026-12-11T06:20:07.000Z"
      }
    ]
  }
}
```

### 2.4 Send Message & Receive AI Reply — `POST /api/v1/conversations/:conversationId/messages`

**Request Headers:**
```http
Authorization: Bearer <USER_ACCESS_TOKEN>
Content-Type: application/json
Idempotency-Key: <UUID_V4>
```

**Request Body:**
```json
{
  "message": "Berapa harga Yamalube Matic 0.8 L?",
  "customerType": "umum"
}
```
> `customerType` bersifat **opsional** (`umum | rekanan | keluarga | pemerintah`, default `"umum"`). Berguna bila kasir sedang melayani tipe pelanggan tertentu di POS. Hak akses cabang **tidak** boleh dikirim dari FE.

**Response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "conversationId": "7f0cab3a-8f61-4fb0-89e4-d7ccc62aff40",
    "branchId": "BR01",
    "userMessage": {
      "messageId": "c3333333-3333-3333-3333-333333333333",
      "role": "user",
      "content": "Berapa harga Yamalube Matic 0.8 L?",
      "status": "completed",
      "createdAt": "2026-12-11T06:21:00.000Z"
    },
    "assistantMessage": {
      "messageId": "d4444444-4444-4444-4444-444444444444",
      "role": "assistant",
      "content": "Harga Yamalube Matic 0.8 L adalah Rp46.500.",
      "intent": "harga",
      "status": "completed",
      "createdAt": "2026-12-11T06:21:02.000Z"
    }
  }
}
```
> Catatan: `branchId` pada response bernilai `string | null` (khusus `admin` dapat bernilai `null` bila belum memilih cabang aktif).

**Error Penting pada Endpoint Ini:**
- `400 VALIDATION_ERROR`: Pesan kosong / terlalu panjang / `customerType` tidak valid.
- `403 EMPLOYEE_LOCATION_REQUIRED`: Akun karyawan non-admin belum memiliki `branch_id` di database.
- `404 CONVERSATION_NOT_FOUND`: Percakapan tidak ditemukan atau bukan milik user.
- `409 DUPLICATE_REQUEST`: Request dengan `Idempotency-Key` yang sama masih dalam status `processing` (jika sudah `completed`, FS langsung mengembalikan respons `200 OK` sebelumnya).
- `504 AI_TIMEOUT`: AI Service tidak merespons dalam batas waktu (pesan user tetap tersimpan, `assistantMessage.status = "failed"`).

**Contoh Payload Error `504 AI_TIMEOUT` (Optimal untuk Tombol "Coba Lagi" di FE):**
```json
{
  "success": false,
  "error": {
    "code": "AI_TIMEOUT",
    "message": "Layanan AI sedang sibuk atau melewati batas waktu. Silakan coba lagi.",
    "details": {
      "conversationId": "7f0cab3a-8f61-4fb0-89e4-d7ccc62aff40",
      "userMessage": {
        "messageId": "c3333333-3333-3333-3333-333333333333",
        "role": "user",
        "content": "Berapa harga Yamalube Matic 0.8 L?",
        "status": "completed",
        "createdAt": "2026-12-11T06:21:00.000Z"
      },
      "assistantMessage": {
        "messageId": "d4444444-4444-4444-4444-444444444444",
        "role": "assistant",
        "content": "",
        "intent": null,
        "status": "failed",
        "errorCode": "AI_TIMEOUT",
        "createdAt": "2026-12-11T06:21:20.000Z"
      }
    }
  }
}
```
> Dengan menyertakan `userMessage` dan `assistantMessage` (`status: "failed"`) di `error.details`, Frontend langsung memiliki ID pesan dan teks asli tanpa perlu melakukan re-fetch `GET /messages` untuk menampilkan tombol **"Coba Lagi"**.

**Alur Komunikasi Synchronous di Frontend (Anti Race Condition & Indikator Status):**
- Endpoint ini berjalan secara **synchronous request–response** (bukan *async job / polling*).
- Saat user mengirim pesan, Frontend langsung menampilkan *optimistic bubble* pesan user dan satu *placeholder bubble* assistant berstatus `"processing"` (mis. teks *"Sedang memproses..."* / *"Thinking..."*, dapat berupa label bertahap di sisi klien selama menunggu respons HTTP) sambil **mengunci input, tombol kirim, dan quick prompt (`isSending = true`)** hingga respons diterima (`200 OK` atau error).
- Begitu respons tiba, *placeholder bubble* diganti dengan `assistantMessage` asli (`status: "completed"`, atau `status: "failed"` + tombol **"Coba Lagi"** bila `504 AI_TIMEOUT`).
- `Idempotency-Key` + `409 DUPLICATE_REQUEST` di Backend tetap dipertahankan sebagai pengaman lapis server (*safety net*) bila terjadi *network retry*.

**Alur State & Idempotency Backend FS (Wajib Diikuti):**
1. **Claim Idempotency (sebelum panggil AE):** Insert baris `user` dengan `idempotency_key` dan `status = 'processing'` (commit langsung, tanpa menahan transaksi DB).
   - Jika `(conversation_id, idempotency_key)` sudah ada:
     - Bila baris `user` masih berstatus `'processing'` → kembalikan `409 DUPLICATE_REQUEST`.
     - Bila baris `user` sudah berstatus `'completed'` → kembalikan *replay* respons `200 OK` (beserta `assistantMessage` pasangannya) tanpa memanggil AE lagi.
2. **Panggil AI Service AE (`POST /chat`):** Dilakukan di luar transaksi database.
3. **Finalisasi Status (setelah AE merespons):**
   - **Jika AE sukses:** Update baris `user` menjadi `status = 'completed'` bersamaan dengan `INSERT` baris `assistant` (`status = 'completed'`) dalam satu transaksi singkat, lalu kirim `200 OK`.
   - **Jika AE timeout/error:** Update baris `user` menjadi `status = 'completed'` (pesan user tetap tersimpan) bersamaan dengan `INSERT` baris `assistant` (`status = 'failed'`, `error_code = 'AI_TIMEOUT'`), lalu kirim `504 AI_TIMEOUT`. (Tombol **"Coba Lagi"** di FE menggunakan `Idempotency-Key` baru).

### 2.5 Delete Conversation — `DELETE /api/v1/conversations/:conversationId`

**Response — `200 OK`:**
```json
{
  "success": true,
  "data": {
    "conversationId": "7f0cab3a-8f61-4fb0-89e4-d7ccc62aff40",
    "deleted": true
  }
}
```

---

## 3. Backend FS → AI Service AE (`POST /chat`)

**Headers:**
```http
Content-Type: application/json
X-API-Key: <AI_SERVICE_API_KEY>
```

**Request Body (Optimal):**
```json
{
  "conversation_id": "7f0cab3a-8f61-4fb0-89e4-d7ccc62aff40",
  "message": "Kalau stoknya di cabang Paye berapa?",
  "user_role": "cashier",
  "branch_id": "BR01",
  "allowed_branch_ids": ["BR01"],
  "customer_type": "umum",
  "history": [
    {
      "role": "user",
      "content": "Berapa harga Yamalube Matic 0.8 L?"
    },
    {
      "role": "assistant",
      "content": "Harga Yamalube Matic 0.8 L adalah Rp46.500."
    }
  ]
}
```
> **Aturan Penentuan Scope oleh Backend FS:**
> - **`cashier` (karyawan):** `branch_id` = cabang penugasan (`users.branch_id`), `allowed_branch_ids` = `[branch_id]` (hanya 1 cabang). Jika `branch_id` karyawan masih kosong, FS menolak sebelum memanggil AE (`403 EMPLOYEE_LOCATION_REQUIRED`).
> - **`admin`:** Di database, `users.branch_id` admin bisa bernilai `NULL`. Maka `branch_id` diambil dari `activeBranchId || branchId || null` (bisa `null` jika admin belum memilih cabang aktif lewat `PATCH /auth/active-branch`), sedangkan `allowed_branch_ids` **selalu** berisi semua cabang aktif (`["BR01", "BR02", "BR03"]`).
> - `history` berisi maksimal 6–10 pesan terakhir berstatus `completed` agar AE bisa menjawab pertanyaan lanjutan (*follow-up*).
>
> **Aturan Pembatasan Lokasi Wajib di AE:**
> - Jika user tidak menyebut nama/kode cabang di pesan:
>   - Bila `branch_id` terisi (mis. `"BR01"`) → gunakan `branch_id` tersebut sebagai default.
>   - Bila `branch_id` bernilai `null` (khusus `admin` yang belum memilih cabang aktif): untuk intent `harga`/`diskon` tetap diproses normal (global); untuk intent `stok`, AE **meminta klarifikasi cabang** (menyebutkan pilihan `allowed_branch_ids`: Padang Kerta / BR01, Jalan Nenas / BR02, Paye / BR03).
> - Jika user (`cashier`) menyebut/menanyakan cabang **di luar `allowed_branch_ids`** (misal menanyakan cabang Paye/`BR03` padahal `allowed_branch_ids: ["BR01"]`) → AE **wajib menolak** dan **tidak boleh memberikan informasi** maupun memanggil `GET /internal/ai/stock` untuk cabang tersebut.
> - Jika `admin` menyebut cabang lain yang masih ada di `allowed_branch_ids` → AE boleh memproses dan memanggil `GET /internal/ai/stock` untuk cabang tersebut.

**Expected Response from AE — `200 OK`:**
```json
{
  "answer": "Maaf, Anda hanya dapat mengakses informasi stok untuk cabang yang ditugaskan (Padang Kerta / BR01).",
  "intent": "out_konten",
  "generation": "guardrail_branch_restricted",
  "validated": true
}
```
- Nilai `intent`: `"harga" | "stok" | "diskon" | "out_konten"`.

---

## 4. AI Service AE → Backend FS Internal Data API

Semua endpoint wajib menyertakan header `X-API-Key: <FS_INTERNAL_API_KEY>`.

### 4.1 Product Price — `GET /internal/ai/price?product_id=OLI-0001`

**Response — `200 OK`:**
```json
{
  "product_id": "OLI-0001",
  "product_name": "Yamalube Matic 0.8 L",
  "category_name": "Oli",
  "selling_price": 46500,
  "currency": "IDR",
  "is_active": true
}
```
> Menyertakan `product_name` dan `category_name` agar AE tidak perlu lookup ulang, tanpa mengekspos `product_costs.cost_price`.

### 4.2 Product Stock — `GET /internal/ai/stock?product_id=OLI-0001&branch_id=BR01`

**Headers (Wajib):**
```http
X-API-Key: <FS_INTERNAL_API_KEY>
X-Allowed-Branches: BR01
```
> **Validasi Lapis Kedua di FS (Wajib):** Header `X-Allowed-Branches` (comma-separated, disalin AE dari `allowed_branch_ids` pada `POST /chat`) **wajib** disertakan pada endpoint `/internal/ai/stock`. Jika header ini kosong/tidak valid, FS menolak dengan `400 VALIDATION_ERROR`; jika `branch_id` tidak ada di dalam `X-Allowed-Branches`, FS menolak dengan `403 BRANCH_NOT_ALLOWED`.

**Response — `200 OK` (Produk Fisik):**
```json
{
  "product_id": "OLI-0001",
  "product_name": "Yamalube Matic 0.8 L",
  "branch_id": "BR01",
  "branch_name": "Padang Kerta",
  "is_service": false,
  "stock_qty": 24,
  "minimum_stock": 5,
  "as_of_date": "2026-12-11"
}
```

**Response — `200 OK` (Produk Jasa / `Jasa servis`, ID `SRV-*`):**
```json
{
  "product_id": "SRV-0001",
  "product_name": "Ganti Oli Mesin",
  "branch_id": "BR01",
  "branch_name": "Padang Kerta",
  "is_service": true,
  "stock_qty": null,
  "minimum_stock": null,
  "as_of_date": "2026-12-11"
}
```

**Response — `403 Forbidden` (jika `X-Allowed-Branches` dikirim & `branch_id` tidak diizinkan):**
```json
{
  "success": false,
  "error": {
    "code": "BRANCH_NOT_ALLOWED",
    "message": "Cabang tidak termasuk dalam hak akses pengguna"
  }
}
```

### 4.3 Product Discount — `GET /internal/ai/discount?product_id=OLI-0001&customer_type=rekanan`

Nilai dihitung oleh FS menggunakan logika `discountCalculateService.js` (`products` + `categories` + `discount_rules` + cap `REKANAN_MAX_DISCOUNT_PCT = 15`).

**Response — `200 OK`:**
```json
{
  "product_id": "OLI-0001",
  "product_name": "Yamalube Matic 0.8 L",
  "customer_type": "rekanan",
  "mode": "negosiasi",
  "default_discount_pct": 5,
  "maximum_discount_pct": 15,
  "selling_price": 46500,
  "estimated_price_after_default_discount": 44175,
  "estimated_price_after_max_discount": 39525,
  "currency": "IDR"
}
```
> **Optimasi Penting:** FS mengembalikan hasil kalkulasi harga setelah diskon (`estimated_price_after_*`) dan `mode` (`otomatis` / `negosiasi`) sehingga LLM tidak berhitung sendiri dan terhindar dari kesalahan aritmatika.

### 4.4 Product Catalog — `GET /internal/ai/catalog?updated_since=2026-12-10T00:00:00Z`

**Response — `200 OK`:**
```json
{
  "products": [
    {
      "product_id": "OLI-0001",
      "product_name": "Yamalube Matic 0.8 L",
      "category_name": "Oli",
      "subcategory": "Oli Matic",
      "brand": "Yamalube",
      "size_spec": "0.8 L",
      "is_active": true
    }
  ],
  "total": 1,
  "last_updated": "2026-12-11T06:20:00.000Z"
}
```
> Field disesuaikan dengan kolom aktual tabel `products` (tanpa `aliases` dan tanpa `cost_price`). AE cukup melakukan *sync* berkala menggunakan `updated_since` dan menyimpannya di *in-memory cache*.

---

## 5. Pemetaan Tabel Existing & Skema Baru (`011_chatbot_conversations.sql`)

### 5.1 Pemetaan Tabel Existing ke Endpoint Integrasi
Seluruh endpoint Internal API (`AE → FS`) membaca langsung dari tabel yang **sudah ada** di PostgreSQL saat ini tanpa perlu mengubah struktur tabel master:

| Endpoint | Tabel Existing yang Digunakan | Kolom Kunci |
|---|---|---|
| `GET /internal/ai/price` | `products` | `product_id`, `product_name`, `category_name`, `selling_price`, `is_active` |
| `GET /internal/ai/stock` | `inventory`, `products`, `branches` | `branch_id`, `branch_name`, `product_id`, `stock_qty`, `minimum_stock`, `as_of_date` |
| `GET /internal/ai/discount` | `products`, `categories`, `discount_rules` | `discount_percentage`, `standard_discount_max_pct`, `mode`, `default_pct_of_limit`, `max_pct_of_limit` |
| `GET /internal/ai/catalog` | `products` | `product_id`, `product_name`, `category_name`, `subcategory`, `brand`, `size_spec`, `is_active`, `updated_at` |
| **Dilarang diakses AE/Chatbot** | `product_costs`, `transactions`, `transaction_details` | `cost_price`, `total_cost`, `gross_profit`, `profit` |

### 5.2 Migrasi Baru (`011_chatbot_conversations.sql`)
Tabel `ai_interaction_logs` yang sudah ada saat ini hanya menyimpan log tanya-jawab tunggal tanpa sesi percakapan, status `processing`/`failed`, maupun `idempotency_key`. Oleh karena itu, migrasi baru menambahkan `conversations` dan `messages` (dengan `user_id INTEGER` mengikuti `users.user_id` dan `branch_id VARCHAR` mengikuti `branches.branch_id`):

```sql
CREATE TABLE conversations (
    conversation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    branch_id       VARCHAR(10) REFERENCES branches(branch_id),
    title           VARCHAR(150) NOT NULL DEFAULT 'Percakapan Baru',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_conversations_user_updated ON conversations(user_id, updated_at DESC);

CREATE TABLE messages (
    message_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id     UUID NOT NULL REFERENCES conversations(conversation_id) ON DELETE CASCADE,
    reply_to_message_id UUID REFERENCES messages(message_id) ON DELETE SET NULL,
    role                VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
    content             TEXT NOT NULL,
    intent              VARCHAR(50) CHECK (intent IS NULL OR intent IN ('harga', 'stok', 'diskon', 'out_konten')),
    generation          VARCHAR(50),
    validated           BOOLEAN,
    status              VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('processing', 'completed', 'failed')),
    idempotency_key     VARCHAR(100),
    error_code          VARCHAR(50),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_messages_conversation_created ON messages(conversation_id, created_at ASC);
CREATE UNIQUE INDEX uq_messages_idempotency
    ON messages(conversation_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;
```
> Index unik parsial `uq_messages_idempotency` pada `(conversation_id, idempotency_key)` menjamin *retry* dengan `Idempotency-Key` yang sama tidak akan memicu pemanggilan ganda ke AE.
