# Kios Sumber Urip — Backend API

Bagian **backend** monorepo (lihat [README di root](../README.md)). Frontend ada di [`../frontend/`](../frontend/).

API Node.js (Express + PostgreSQL) untuk POS kasir, master data, inventori multi-cabang, diskon, transaksi, dan pembacaan artefak analitik tim Data Science.

**Base URL lokal:** `http://localhost:3000/api/v1`

Panduan integrasi tim Frontend: [docs/KONTRAK_BACKEND_KE_FRONTEND.md](docs/KONTRAK_BACKEND_KE_FRONTEND.md).  
Progres & detail teknis: [docs/RANGKUMAN_PROGRESS_BACKEND.md](docs/RANGKUMAN_PROGRESS_BACKEND.md) (§5.1).

## Struktur folder

```text
├── database/migrations/   # Skema & migrasi SQL (urut 001…005)
├── data/
│   ├── seed/              # CSV seed (dari handoff DS)
│   ├── dashboard/         # CSV/JSON dasbor (dari handoff DS)
│   └── fixtures/          # Sample CSV untuk skrip opsional
├── docs/                  # Rangkuman progres & catatan proyek
├── scripts/
│   ├── db/                # Impor & validasi seed
│   └── *.js, smoke-mvp-pos.sh
└── src/
    ├── app.js, server.js
    ├── config/            # env
    ├── controllers/
    ├── db/pool.js
    ├── middleware/
    ├── routes/
    ├── services/
    ├── utils/
    └── validators/
```

## Mulai cepat (Windows)

```powershell
copy .env.example .env
# Edit DATABASE_URL dan JWT_SECRET (min. 32 karakter)

npm install
npm run dev
```

Database baru:

```powershell
npm run db:init
npm run db:seed-users
npm run handoff:sync   # butuh HANDOFF_FOR_FULLSTACK di .env
npm run db:seed
npm run db:validate
```

Migrasi bertahap (DB yang sudah ada):

```powershell
npm run db:migrate
npm run db:migrate:products
npm run db:migrate:discount-meta
```

Uji MVP POS (Git Bash, server jalan):

```powershell
npm run smoke:mvp-pos
```

## Skrip npm

| Skrip | Fungsi |
|-------|--------|
| `dev` / `start` | Server API |
| `handoff:sync` | Salin `seed/` + `dashboard_data/` dari paket DS → `data/seed`, `data/dashboard` |
| `db:init` | Jalankan `001_init.sql` |
| `db:seed` / `db:validate` | Impor & cek data seed |
| `db:seed-users` | Akun admin/kasir contoh |
| `db:migrate*` | Migrasi 002–005 |
| `smoke:mvp-pos` | Smoke HTTP auth + transaksi + RBAC |

## Lisensi

ISC — proyek akademik A26-CS188.
