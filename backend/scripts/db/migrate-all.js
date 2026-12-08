'use strict';

/**
 * Menjalankan seluruh migrasi secara berurutan dari DB kosong.
 * Dipakai saat menyiapkan database baru (Neon/Supabase/staging).
 *
 *   npm run db:migrate:all
 *
 * Semua file di database/migrations diurutkan berdasarkan nama, jadi migrasi
 * baru (mis. 008_*.sql) otomatis ikut tanpa mengubah skrip ini.
 */

const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const pool = require('../../src/db/pool');

const MIGRATION_DIR = path.join(__dirname, '..', '..', 'database', 'migrations');

async function main() {
  const files = fs
    .readdirSync(MIGRATION_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    throw new Error(`Tidak ada file .sql di ${MIGRATION_DIR}`);
  }

  console.log(`Menjalankan ${files.length} migrasi...\n`);

  for (const file of files) {
    const sql = fs.readFileSync(path.join(MIGRATION_DIR, file), 'utf8');

    try {
      await pool.query(sql);
      console.log(`OK   ${file}`);
    } catch (error) {
      console.error(`GAGAL ${file}: ${error.message}`);
      throw error;
    }
  }

  console.log('\nSemua migrasi selesai.');
}

main()
  .catch((error) => {
    console.error('\nMigrasi berhenti:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
