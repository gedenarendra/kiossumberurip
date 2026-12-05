'use strict';

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// ==========================================
// DATABASE CONFIGURATION
// ==========================================

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

// ==========================================
// MIGRATION RUNNER
// ==========================================

async function main() {
    const args = process.argv.slice(2);
    const file = args[0];

    try {
        // 1. Validasi argumen.
        if (!file) {
            throw new Error(
                'Pemakaian: node scripts/run-migration.js <file.sql>\n' +
                'Contoh: node scripts/run-migration.js database/migrations/005_add_discount_metadata.sql'
            );
        }

        // 2. Validasi file migration.
        const sqlPath = path.resolve(file);

        if (!fs.existsSync(sqlPath)) {
            throw new Error(`File tidak ditemukan: ${sqlPath}`);
        }

        // 3. Membaca file SQL.
        const sql = fs.readFileSync(sqlPath, 'utf8');

        console.log(`Menjalankan migration: ${sqlPath}\n`);

        // 4. Menjalankan migration.
        await pool.query(sql);

        console.log('✔ Migration BERHASIL dijalankan\n');

        // ======================================
        // VERIFIKASI STRUKTUR KOLOM
        // ======================================

        const cols = await pool.query(
            `SELECT
                column_name,
                data_type
             FROM information_schema.columns
             WHERE table_schema = 'public'
               AND table_name = 'products'
               AND column_name IN (
                   'discount_percentage',
                   'discount_updated_at',
                   'discount_source'
               )
             ORDER BY column_name`
        );

        console.log('=== Kolom diskon di tabel products ===');
        console.table(cols.rows);

        // ======================================
        // VERIFIKASI DISTRIBUSI DISKON
        // ======================================

        const dist = await pool.query(
            `SELECT
                discount_source,
                COUNT(*) AS jumlah
             FROM products
             GROUP BY discount_source
             ORDER BY discount_source`
        );

        console.log('=== Distribusi discount_source ===');
        console.table(dist.rows);

        // ======================================
        // VERIFIKASI TOTAL DATA
        // ======================================

        const totals = await pool.query(
            `SELECT
                COUNT(*) AS total_produk,
                COUNT(discount_source) AS terisi,
                COUNT(*) FILTER (
                    WHERE discount_source IS NULL
                ) AS masih_null
             FROM products`
        );

        console.log('=== Pemeriksaan data produk ===');
        console.table(totals.rows);

    } catch (error) {
        console.error('\n✖ MIGRATION GAGAL:', error.message);

        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

// ==========================================
// EXECUTION
// ==========================================

main().catch((error) => {
    console.error('FATAL ERROR:', error.message);
    process.exitCode = 1;
});

