# Kios Sumber Urip — Monorepo Full-stack

**Proyek:** A26-CS188 · API + React

Repositori tunggal untuk tim backend dan frontend.

| Folder | Tim | Deskripsi |
|--------|-----|-----------|
| [`backend/`](backend/) | Backend | Express 5 + PostgreSQL — POS, inventori, dasbor DS, restock draft |
| [`frontend/`](frontend/) | Frontend | React (Vite) — halaman kasir, dasbor pemilik |

## Mulai cepat — backend

```powershell
cd backend
copy .env.example .env
# Isi DATABASE_URL dan JWT_SECRET (min. 32 karakter)
npm install
npm run dev
```

API: `http://localhost:3000/api/v1` · Health: `GET /api/v1/health`

## Mulai cepat — frontend

Tim FE mengisi folder `frontend/` (lihat [frontend/README.md](frontend/README.md)).

Set env Vite, contoh:

```
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

## Integrasi tim FE ↔ BE

Kontrak API: [backend/docs/KONTRAK_BACKEND_KE_FRONTEND.md](backend/docs/KONTRAK_BACKEND_KE_FRONTEND.md)

Data sintetis DS: paket `handoff/for_fullstack/` (kontrak DS) — sinkron lewat `npm run handoff:sync` di `backend/`.

## Verifikasi backend (sebelum demo integrasi)

```powershell
cd backend
npm run smoke:mvp-pos
```

## Catatan struktur (pengembang)

Jika di **akar repo** masih ada folder lama `data/`, `database/`, `scripts/`, `src/` (salinan sebelum restrukturisasi), tutup proses yang mengunci file lalu hapus manual — **sumber aktif hanya di `backend/`**.

Script bantu salin: `backend/scripts/restructure-monorepo.ps1` (opsional).
