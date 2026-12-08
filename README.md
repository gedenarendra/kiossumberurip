# Kios Sumber Urip — Monorepo Full-stack

**Proyek:** A26-CS188 · API + React

Repositori tunggal untuk tim backend dan frontend.

| Folder | Tim | Deskripsi |
|--------|-----|-----------|
| [`backend/`](backend/) | Backend | Express 5 + PostgreSQL — POS, inventori, dasbor DS, restock draft |
| [`frontend/`](frontend/) | Frontend | React (Vite) — halaman kasir, dasbor pemilik |

## Struktur repositori

Urutan mengikuti **Explorer VS Code** (folder alfabetis, lalu file alfabetis).

```text
kiossumberurip/
├── backend/                  # ← Tim Backend — sumber aktif API
│   ├── data/
│   │   ├── dashboard/        # Artefak analitik DS (JSON/CSV)
│   │   ├── fixtures/
│   │   └── seed/             # CSV master & historis
│   ├── database/
│   │   └── migrations/       # SQL skema & evolusi DB
│   ├── docs/
│   │   ├── KONTRAK_BACKEND_KE_FRONTEND.md
│   │   └── RANGKUMAN_PROGRESS_BACKEND.md
│   ├── scripts/
│   │   ├── db/                 # import.js, validate.js
│   │   ├── smoke-mvp-pos.sh
│   │   └── sync-handoff.js
│   ├── src/
│   │   ├── config/             # env.js (DATABASE_URL, JWT, CORS)
│   │   ├── controllers/
│   │   ├── db/                 # pool.js
│   │   ├── middleware/         # auth, validate, errorHandler
│   │   ├── routes/             # index.js + *.routes.js
│   │   ├── services/
│   │   ├── utils/              # response envelope, syntheticMeta
│   │   ├── validators/         # skema Joi
│   │   ├── app.js              # Express, CORS, mount /api/v1
│   │   └── server.js           # entry point
│   ├── package-lock.json
│   ├── package.json
│   └── README.md
├── data/                     # ⚠ salinan lama di root (hapus) — pakai backend/data/
├── database/                 # ⚠ salinan lama di root (hapus) — pakai backend/database/
├── frontend/                 # ← Tim Frontend (React)
│   ├── .gitignore
│   └── README.md             # (nanti: package.json, src/, public/, …)
├── scripts/                  # ⚠ salinan lama di root (hapus) — pakai backend/scripts/
├── src/                      # ⚠ salinan lama di root (hapus) — pakai backend/src/
├── .gitignore
├── package.json              # skrip root: dev:backend, smoke:backend
└── README.md                 # panduan monorepo (file ini)
```

Di mesin yang sudah dibersihkan, baris `data/`, `database/`, `scripts/`, dan `src/` di **akar** tidak muncul lagi — hanya `backend/` dan `frontend/` + file root.

### Peran folder utama

| Path | Fungsi |
|------|--------|
| `backend/src/routes` + `controllers` + `services` | Lapisan HTTP → bisnis → DB / file handoff |
| `backend/data/seed` | Sumber kebenaran master data saat `scripts/db/import.js` |
| `backend/data/dashboard` | File baca-only untuk endpoint dasbor pemilik |
| `backend/docs/KONTRAK_…` | Kontrak integrasi untuk React (auth, error, contoh JSON) |
| `frontend/` | Satu-satunya lokasi kode UI; jangan taruh React di root atau `backend/` |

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
