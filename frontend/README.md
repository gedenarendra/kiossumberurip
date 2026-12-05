# Kios Sumber Urip — Frontend (React)

Folder ini untuk aplikasi React tim **Frontend**.

## Kontrak API backend

Wajib baca sebelum integrasi:

**[../backend/docs/KONTRAK_BACKEND_KE_FRONTEND.md](../backend/docs/KONTRAK_BACKEND_KE_FRONTEND.md)**

Ringkas: base URL lokal `http://localhost:3000/api/v1`, Bearer JWT, alur kasir §6, tangani **428** `ACTIVE_BRANCH_REQUIRED`.

## Bootstrap disarankan (Vite + React)

Jalankan dari folder `frontend/` (jangan timpa `README.md` ini tanpa backup):

```powershell
npm create vite@latest . -- --template react
npm install
```

Atau inisialisasi di subfolder lalu pindahkan isinya ke `frontend/` — pastikan `package.json` berada di `frontend/`.

## Environment

Buat `.env.local`:

```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

Contoh pemanggilan:

```javascript
const base = import.meta.env.VITE_API_BASE_URL;
const res = await fetch(`${base}/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username, password }),
});
```

## CORS

Backend default mengizinkan `http://localhost:5173`. Untuk preview port lain, minta backend menambah origin di env `CORS_ORIGINS`.

## Akun uji (backend seed)

| User | Password | Role |
|------|----------|------|
| `kasir1` | `Kasir123!` | Kasir (BR01) |
| `admin` | `Admin123!` | Admin / pemilik |

## Scope MVP integrasi (paralel, tanpa tunggu GenAI)

- Login, pilih cabang (`PATCH /auth/active-branch` + simpan token baru)
- Katalog produk & jasa, pelanggan, preview diskon, bayar, nota
- Riwayat transaksi dengan `meta.total` untuk paginasi
- (Admin) dasbor baca-only + restock draft — lihat kontrak §7

## Yang belum di backend

GenAI proxy, refund transaksi, update stok dari restock draft — jangan diandalkan di UI v1 (kontrak §10).
