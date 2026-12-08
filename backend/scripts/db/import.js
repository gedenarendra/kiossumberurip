'use strict';

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const { Pool } = require('pg');

// ==========================================
// KONFIGURASI DATABASE
// ==========================================

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

const DATA_DIR = path.join(__dirname, '..', '..', 'data', 'seed');
const BATCH = 500;

// ==========================================
// DAFTAR FILE IMPOR
// Urutan: tabel induk terlebih dahulu (FK-safe)
// ==========================================

const FILES = [
    { table: 'branches', file: 'branches.csv' },
    { table: 'customers', file: 'customers.csv' },
    { table: 'categories', file: 'discount_limit_by_category.csv' },
    { table: 'products', file: 'products.csv' },
    { table: 'product_costs', file: 'product_costs_OWNER_ONLY.csv' },
    { table: 'inventory', file: 'inventory_current.csv' },
    { table: 'discount_rules', file: 'discount_rules_by_customer_type.csv' },
    { table: 'transactions', file: 'transactions_history.csv' },
    { table: 'transaction_details', file: 'transaction_details_history.csv' },
];

// ==========================================
// PEMETAAN KOLOM CSV KE KOLOM DATABASE
// Mapping dibuat khusus untuk setiap tabel.
// Kolom yang tidak tercantum digunakan apa adanya.
// ==========================================

const TABLE_COLUMN_MAP = {
  products: {
    category: 'category_name',
  },
  categories: {
    category: 'category_name',
    batas_standar_min_pct: 'standard_discount_min_pct',
    batas_standar_maks_pct: 'standard_discount_max_pct',
    sumber_aturan: 'discount_rule_source',
    catatan: 'note',
  },
  discount_rules: {
    mode_diskon: 'mode',
    default_pct_dari_batas: 'default_pct_of_limit',
    maks_pct_dari_batas: 'max_pct_of_limit',
    pemakaian_batas_pct: 'limit_usage_pct',
    baris_berdiskon_pct: 'discounted_lines_pct',
    status_aturan: 'rule_status',
    catatan: 'note',
  },
  transaction_details: {
    discount_percentage_applied: 'discount_pct_applied',
  },
  transactions: {
    customer_type: 'customer_type_snapshot',
  },
};

// ==========================================
// KONFIGURASI TIPE DATA
// ==========================================

// Kolom angka bulat (uang menggunakan integer Rupiah).
const NUMERIC_COLS = new Set([
    'selling_price',
    'cost_price',
    'minimum_stock',
    'stock_qty',
    'total_items',
    'gross_amount',
    'discount_amount',
    'net_amount',
    'total_cost',
    'other_cost',
    'gross_profit',
    'payment_amount',
    'change_amount',
    'quantity',
    'unit_price',
    'discount',
    'subtotal',
    'cost_subtotal',
    'profit',
]);

// Kolom persentase (mendukung angka desimal).
const PERCENT_COLS = new Set([
    'discount_percentage',
    'discount_pct_applied',
    'partner_fee_pct',
    'standard_discount_min_pct',
    'standard_discount_max_pct',
    'default_pct_of_limit',
    'max_pct_of_limit',
]);

// ==========================================
// HELPER FUNCTIONS
// ==========================================

// Mengubah nilai kosong menjadi NULL.
function toNull(value) {
    if (value === undefined || value === null) {
        return null;
    }

    const str = String(value).trim();

    if (
        str === '' ||
        str.toUpperCase() === 'NULL' ||
        str === '-'
    ) {
        return null;
    }

    return str;
}

// Mengonversi nilai CSV sesuai tipe kolom.
function coerce(column, value) {
    const str = toNull(value);

    if (str === null) {
        return null;
    }

    if (NUMERIC_COLS.has(column)) {
        const number = parseInt(
            str.replace(/[^\d.-]/g, ''),
            10
        );

        return Number.isNaN(number) ? null : number;
    }

    if (PERCENT_COLS.has(column)) {
        const number = parseFloat(
            str.replace(/[^\d.-]/g, '')
        );

        return Number.isNaN(number) ? null : number;
    }

    return str;
}

// ==========================================
// MEMBACA FILE CSV
// ==========================================

function readCsv(file) {
    return new Promise((resolve, reject) => {
        const rows = [];

        fs.createReadStream(path.join(DATA_DIR, file))
            .pipe(csv())
            .on('data', (row) => rows.push(row))
            .on('end', () => resolve(rows))
            .on('error', reject);
    });
}

// ==========================================
// RESET DATABASE
// Urutan: tabel anak terlebih dahulu
// ==========================================

async function resetTables() {
    const order = [
        'transaction_details',
        'transactions',
        'discount_rules',
        'inventory',
        'product_costs',
        'products',
        'categories',
        'customers',
        'branches',
    ];

    for (const table of order) {
        await pool.query(`TRUNCATE TABLE "${table}" CASCADE`);

        console.log(`[RESET] ${table} dikosongkan`);
    }
}

// ==========================================
// IMPOR DATA KE SATU TABEL
// ==========================================

async function importTable({ table, file }) {
    const raw = await readCsv(file);

    if (raw.length === 0) {
        console.log(`[SKIP] ${table}: file kosong`);
        return 0;
    }

    // 1. Rename header CSV sesuai mapping tabel.
    const colMap = TABLE_COLUMN_MAP[table] || {};

    const rows = raw.map((row) => {
        const output = {};

        for (const [key, value] of Object.entries(row)) {
            output[colMap[key] || key] = value;
        }

        return output;
    });

    // 2. Mengambil daftar kolom aktual dari database.
    const { rows: columns } = await pool.query(
        `SELECT column_name
         FROM information_schema.columns
         WHERE table_schema = 'public'
         AND table_name = $1`,
        [table]
    );

    const dbColumns = new Set(
        columns.map((column) => column.column_name)
    );

    // 3. Menentukan kolom CSV yang tersedia di database.
    const header = Object.keys(rows[0]);

    const useCols = header.filter((column) =>
        dbColumns.has(column.toLowerCase())
    );

    const skipped = header.filter((column) =>
        !dbColumns.has(column.toLowerCase())
    );

    if (skipped.length > 0) {
        console.log(
            `[INFO] ${table}: kolom CSV diabaikan: ${skipped.join(', ')}`
        );
    }

    if (useCols.length === 0) {
        console.log(`[SKIP] ${table}: tidak ada kolom yang cocok`);
        return 0;
    }

    // 4. Membuat query INSERT secara dinamis.
    const colList = useCols
        .map((column) => `"${column.toLowerCase()}"`)
        .join(', ');

    const placeholders = useCols
        .map((_, index) => `$${index + 1}`)
        .join(', ');

    const insertSql = `
        INSERT INTO "${table}" (${colList})
        VALUES (${placeholders})
    `;

    let inserted = 0;
    let failed = 0;

    const failedRows = [];

    // 5. Memproses data berdasarkan batch.
    for (let i = 0; i < rows.length; i += BATCH) {
        const batch = rows.slice(i, i + BATCH);
        const client = await pool.connect();

        try {
            await client.query('BEGIN');

            for (const row of batch) {
                try {
                    // SAVEPOINT untuk mengisolasi kegagalan setiap baris.
                    await client.query('SAVEPOINT row_insert');

                    const values = useCols.map((column) =>
                        coerce(column, row[column])
                    );

                    await client.query(insertSql, values);

                    await client.query('RELEASE SAVEPOINT row_insert');

                    inserted++;
                } catch (error) {
                    await client.query(
                        'ROLLBACK TO SAVEPOINT row_insert'
                    );

                    failed++;

                    if (failedRows.length < 5) {
                        const id = row[useCols[0]] || '?';

                        failedRows.push(
                            `${id} -> ${error.message}`
                        );
                    }
                }
            }

            await client.query('COMMIT');
        } catch (error) {
            await client.query('ROLLBACK').catch(() => {});

            console.error(`[ERROR] ${table}: ${error.message}`);
        } finally {
            client.release();
        }
    }

    // 6. Menampilkan hasil impor tabel.
    const status = failed === 0 ? 'OK' : 'GAGAL';

    console.log(
        `[${status}] ${table}: ${inserted} masuk, ` +
        `${failed} gagal (total ${rows.length})`
    );

    for (const failedRow of failedRows) {
        console.log(`Contoh gagal: ${failedRow}`);
    }

    return inserted;
}

// ==========================================
// PROGRAM UTAMA (MAIN)
// ==========================================

(async () => {
    try {
        console.log('===== MULAI IMPOR SEED =====');

        // Mengosongkan tabel sebelum impor.
        await resetTables();

        // Menyimpan ringkasan hasil impor.
        const summary = {};

        // Mengimpor seluruh file sesuai urutan.
        for (const item of FILES) {
            summary[item.table] = await importTable(item);
        }

        // Menampilkan ringkasan hasil impor.
        console.log('\n===== RINGKASAN IMPOR =====');

        for (const [table, total] of Object.entries(summary)) {
            console.log(`${table.padEnd(22)}: ${total} baris`);
        }

        console.log('\n===== IMPOR SELESAI =====');
    } catch (error) {
        console.error('FATAL:', error);

        process.exitCode = 1;
    } finally {
        await pool.end();
    }
})();
