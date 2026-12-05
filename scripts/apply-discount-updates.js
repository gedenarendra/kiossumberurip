
'use strict';

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

(async () => {
  const args = process.argv.slice(2);
  const file = args[0];
  const DRY_RUN = args.includes('--dry-run');

  // Validasi argumen
  if (!file) {
    console.error(
      'Pemakaian: node scripts/apply-discount-updates.js <file.csv> [--dry-run]'
    );
    process.exitCode = 1;
    return;
  }

  // Validasi file CSV
  const csvPath = path.resolve(file);

  if (!fs.existsSync(csvPath)) {
    console.error(`File tidak ditemukan: ${csvPath}`);
    process.exitCode = 1;
    return;
  }

  // Membaca dan memproses CSV
  const csv = fs.readFileSync(csvPath, 'utf8');

  const rows = parse(csv, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  console.log(
    `Memproses ${rows.length} baris dari ${file}${
      DRY_RUN ? ' (DRY RUN)' : ''
    }\n`
  );

  const errors = [];
  const updates = [];

  // Validasi setiap baris CSV
  for (const row of rows) {
    const { product_id, discount_pct } = row;
    const pct = parseFloat(discount_pct);

    // Validasi format data
    if (
      !product_id ||
      Number.isNaN(pct) ||
      pct < 0 ||
      pct > 100
    ) {
      errors.push(
        `FORMAT SALAH: ${product_id || '(kosong)'} / ${discount_pct}`
      );
      continue;
    }

    // Mengambil data produk dan batas diskon kategori
    const query = await pool.query(
      `SELECT
         p.product_name,
         p.discount_percentage AS old_pct,
         c.standard_discount_min_pct AS min_pct,
         c.standard_discount_max_pct AS max_pct
       FROM products p
       JOIN categories c
         ON p.category_name = c.category_name
       WHERE p.product_id = $1`,
      [product_id]
    );

    // Produk tidak ditemukan
    if (query.rowCount === 0) {
      errors.push(`TIDAK ADA: product_id ${product_id}`);
      continue;
    }

    const {
      product_name,
      old_pct,
      min_pct,
      max_pct,
    } = query.rows[0];

    // Guardrail: diskon tidak boleh melebihi batas maksimum kategori
    if (pct > parseFloat(max_pct)) {
      errors.push(
        `MELEBIHI BATAS: ${product_id} (${product_name}) ` +
        `${pct}% > maks kategori ${max_pct}% — DITOLAK`
      );
      continue;
    }

    // Diskon di bawah minimum hanya menghasilkan peringatan
    if (pct > 0 && pct < parseFloat(min_pct)) {
      console.log(
        `WARN: ${product_id} (${product_name}) ${pct}% ` +
        `di bawah min kategori ${min_pct}% — tetap diproses`
      );
    }

    updates.push({
      product_id,
      product_name,
      old_pct,
      new_pct: pct,
    });
  }

  // Menampilkan ringkasan validasi
  console.log(
    `\nRingkasan: ${updates.length} valid, ${errors.length} ditolak`
  );

  if (errors.length > 0) {
    console.log('\n=== BARIS DITOLAK ===');
    errors.forEach((error) => console.log(' ✗ ' + error));
  }

  // Mode DRY RUN: hanya menampilkan hasil tanpa mengubah database
  if (DRY_RUN) {
    console.log('\n(DRY RUN — tidak ada perubahan di database)');

    if (updates.length > 0) {
      console.log('\n=== YANG AKAN DI-UPDATE ===');

      console.table(
        updates.map((item) => ({
          product_id: item.product_id,
          product_name: item.product_name,
          lama: item.old_pct,
          baru: item.new_pct,
        }))
      );
    }
  } else if (updates.length > 0) {
    // Menyimpan perubahan menggunakan transaksi database
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      for (const item of updates) {
        await client.query(
          `UPDATE products
           SET
             discount_percentage = $1,
             discount_source = 'ds_ai',
             discount_updated_at = NOW(),
             updated_at = NOW()
           WHERE product_id = $2`,
          [item.new_pct, item.product_id]
        );
      }

      await client.query('COMMIT');

      console.log(
        `\n✔ ${updates.length} produk berhasil di-update (sumber: ds_ai)`
      );
    } catch (error) {
      await client.query('ROLLBACK');

      console.error(
        '\n✗ GAGAL, perubahan di-ROLLBACK:',
        error.message
      );

      process.exitCode = 1;
    } finally {
      client.release();
    }
  } else {
    console.log('\nTidak ada baris valid untuk di-update.');
  }
})()
  .catch((error) => {
    console.error('ERROR:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
