# Staging E2E Smoke Test Checklist

Panduan verifikasi manual/staging untuk menguji integrasi frontend terhadap server backend nyata (`VITE_API_BASE_URL`, default `http://localhost:3000/api/v1`).

## Prasyarat
1. Server backend staging berjalan dan dapat diakses oleh browser.
2. File `.env` mengarah ke base URL backend staging (`VITE_API_BASE_URL=...`).
3. Jalankan aplikasi frontend:
   ```bash
   npm run dev
   ```

---

## 1. Autentikasi & Sesi (`LoginPage`, `AuthContext`)
- [ ] Buka `/login`, masukkan kredensial akun **Admin** dan **Kasir/Karyawan**.
- [ ] Pastikan request `POST /auth/login` mengembalikan `200 OK` dan mengarahkan ke dashboard/POS sesuai role.
- [ ] Cek DevTools → **Network**:
  - Header `Authorization: Bearer <token>` terkirim (jika masih memakai token storage), **atau** cookie `HttpOnly` terset otomatis oleh backend (`withCredentials: true`).
- [ ] Refresh halaman (`F5`) dan pastikan sesi tetap aktif (`GET /auth/me` tidak mengembalikan `401`).

## 2. Ganti Cabang Admin (`Layout` → `AuthContext` → `StoreContext`)
- [ ] Login sebagai **Admin**.
- [ ] Ubah cabang aktif di dropdown header (misal dari Cabang A ke Cabang B).
- [ ] Pastikan request `GET` data cabang (`items`, `transactions`, `restock-drafts`, `dashboard/summary`) terkirim dengan header `X-Branch-Id` yang sesuai cabang baru.
- [ ] Verifikasi daftar stok, transaksi, dan metrik dashboard langsung ter-render ulang sesuai cabang yang dipilih.

## 3. Checkout Nota & Idempotency (`PosPage`)
- [ ] Buka `/pos`, tambahkan minimal 1 barang ke keranjang, isi nama pelanggan, lalu klik **Buat Nota / Proses Pembayaran** 2 kali dengan cepat.
- [ ] Cek DevTools → **Network**:
  - Tombol terkunci (`disabled`) selama `isSubmitting` berjalan.
  - Request `POST /transactions` membawa header `Idempotency-Key` yang sama untuk transaksi tersebut.
  - Di database/riwayat transaksi hanya terbentuk **1 nota** (tidak duplikat).
- [ ] Buka halaman **Analitik Lanjutan** dengan rentang tanggal hari ini dan pastikan nota baru terdeteksi pada ringkasan penjualan.

## 4. Import Penjualan Excel `.xlsx` (`TransactionsPage`)
- [ ] Buka `/transactions`, klik tombol **Import Excel**, lalu pilih file `.xlsx` valid.
- [ ] Pastikan `POST /transactions/import` mengembalikan `200`/`201` dengan `multipart/form-data` tanpa error CORS atau ukuran payload.
- [ ] Verifikasi riwayat transaksi ter-refresh dan menampilkan data hasil import.

## 5. Manajemen Restock & Lock Per-Aksi (`AdminRestockPage`)
- [ ] Buat draf restock baru, lalu klik **Setujui**, **Pesan**, **Tandai Diterima**, atau **Hapus**.
- [ ] Pastikan tombol aksi terkunci sementara saat request berjalan dan status draf serta stok cabang ter-update setelah respons sukses.

## 6. Verifikasi Migrasi Cookie HttpOnly (Jika Backend Sudah Siap)
- [ ] Saat backend sudah mengirim `Set-Cookie: ...; HttpOnly; SameSite=Lax` (atau `None; Secure` untuk lintas domain) dan mengaktifkan `CORS` `Access-Control-Allow-Credentials: true`:
  - Uji login & refresh tanpa menyimpan token di `localStorage` (`authStorage.js`).
  - Pastikan request `withCredentials: true` di `src/lib/api.js` tetap terautentikasi di semua endpoint.
