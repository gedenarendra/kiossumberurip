require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const CHECKS = [
  ['branches',            'SELECT COUNT(*) FROM branches',              3],
  ['customers',           'SELECT COUNT(*) FROM customers',            23],
  ['categories',          'SELECT COUNT(*) FROM categories',            9],
  ['products',            'SELECT COUNT(*) FROM products',            446],
  ['product_costs',       'SELECT COUNT(*) FROM product_costs',       446],
  ['inventory',           'SELECT COUNT(*) FROM inventory',          1278],
  ['discount_rules',      'SELECT COUNT(*) FROM discount_rules',        4],
  ['transactions',        'SELECT COUNT(*) FROM transactions',       8569],
  ['transaction_details', 'SELECT COUNT(*) FROM transaction_details', 17709],
];

const INTEGRITY = [
  ['detail tanpa header',
   `SELECT COUNT(*) FROM transaction_details d LEFT JOIN transactions t ON d.transaction_id = t.transaction_id WHERE t.transaction_id IS NULL`, 0],
  ['header tanpa detail',
   `SELECT COUNT(*) FROM transactions t LEFT JOIN transaction_details d ON d.transaction_id = t.transaction_id WHERE d.detail_id IS NULL`, 0],
  ['stok negatif',
   `SELECT COUNT(*) FROM inventory WHERE stock_qty < 0`, 0],
  ['modal > harga jual',
   `SELECT COUNT(*) FROM product_costs c JOIN products p ON c.product_id = p.product_id WHERE c.cost_price > p.selling_price`, 0],
  ['diskon detail > 25%',
   `SELECT COUNT(*) FROM transaction_details WHERE discount_pct_applied > 25`, 0],
  ['subtotal tak konsisten',
   `SELECT COUNT(*) FROM transaction_details WHERE subtotal <> (unit_price * quantity - discount)`, 0],
  ['profit tak konsisten',
   `SELECT COUNT(*) FROM transaction_details WHERE profit <> subtotal - cost_subtotal`, 0],
  ['net_amount tak konsisten',
   `SELECT COUNT(*) FROM transactions WHERE net_amount <> gross_amount - discount_amount`, 0],
  ['gross_profit tak konsisten',
   `SELECT COUNT(*) FROM transactions WHERE gross_profit <> net_amount - total_cost - other_cost`, 0],
];

(async () => {
  let gagal = 0;
  console.log('===== JUMLAH BARIS =====');
  for (const [label, sql, expected] of CHECKS) {
    const { rows } = await pool.query(sql);
    const got = Number(rows[0].count);
    const ok = got === expected;
    if (!ok) gagal++;
    console.log(`${ok ? 'OK  ' : 'CATATAN'} ${label.padEnd(22)} harap=${expected} dapat=${got}`);
  }
  console.log('\n===== INTEGRITAS =====');
  for (const [label, sql, expected] of INTEGRITY) {
    const { rows } = await pool.query(sql);
    const got = Number(rows[0].count);
    const ok = got === expected;
    if (!ok) gagal++;
    console.log(`${ok ? 'OK  ' : 'PERIKSA'} ${label.padEnd(25)} harap=${expected} dapat=${got}`);
  }
  console.log(gagal === 0 ? '\nSEMUA VALIDASI LULUS ✔' : `\n${gagal} item perlu diperiksa`);
  await pool.end();
  process.exitCode = 0;
})();
