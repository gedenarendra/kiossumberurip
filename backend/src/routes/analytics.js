'use strict';
// Rumus mengikuti pages/1_Eksplorasi_Interaktif.py
const pool = require('../db/pool');

const FACT = `
WITH f AS (
  SELECT d.quantity, d.subtotal, d.discount, d.profit, d.quantity * d.unit_price AS gross,
         t.transaction_id, t.transaction_date AS tgl,
         COALESCE(t.customer_type_snapshot, 'umum') AS tipe,
         p.product_name, p.category_name AS kategori, d.discount_pct_applied > p.discount_percentage AS lewat, b.branch_name AS cabang
  FROM transaction_details d
  JOIN transactions t USING (transaction_id)
  JOIN products p USING (product_id)
  JOIN branches b ON b.branch_id = t.branch_id
  WHERE COALESCE(t.status, 'completed') = 'completed'
    AND ($1::date IS NULL OR t.transaction_date >= $1)
    AND ($2::date IS NULL OR t.transaction_date <= $2)
    AND ($3::text IS NULL OR t.branch_id = $3)
    AND ($4::text IS NULL OR p.category_name = $4)
    AND ($5::text IS NULL OR COALESCE(t.customer_type_snapshot, 'umum') = $5)
)`;

const QUERIES = {
  margin: `SELECT kategori label, COALESCE(SUM(profit) * 100.0 / NULLIF(SUM(subtotal), 0), 0)::float8 nilai
        FROM f GROUP BY 1 ORDER BY 2 DESC`,
  lewat: `SELECT COUNT(*) FILTER (WHERE lewat)::int jumlah FROM f`,
  kpi: `SELECT SUM(subtotal)::float8 omzet, SUM(profit)::float8 laba, SUM(discount)::float8 diskon,
        SUM(gross)::float8 gross, COUNT(DISTINCT transaction_id)::int transaksi FROM f`,
  mingguan: `SELECT to_char(date_trunc('week', tgl), 'YYYY-MM-DD') label,
        SUM(subtotal)::float8 omzet, SUM(profit)::float8 laba FROM f GROUP BY 1 ORDER BY 1`,
  hari: `SELECT dow, AVG(n)::float8 nilai FROM (SELECT tgl, EXTRACT(ISODOW FROM tgl)::int dow,
        COUNT(DISTINCT transaction_id) n FROM f GROUP BY 1, 2) x GROUP BY 1 ORDER BY 1`,
  kategori: `SELECT kategori label, SUM(subtotal)::float8 nilai FROM f GROUP BY 1 ORDER BY 2 DESC`,
  produk: `SELECT product_name label, SUM(subtotal)::float8 nilai FROM f GROUP BY 1 ORDER BY 2 DESC LIMIT 10`,
  diskon: `SELECT tipe label, COALESCE(SUM(discount) * 100.0 / NULLIF(SUM(gross), 0), 0)::float8 nilai
        FROM f GROUP BY 1 ORDER BY 2 DESC`,
};

// Reorder point: jendela 28 hari, lead time 3 hari, z = 1,65 (notebook 04)
const STOK = `
WITH akhir AS (SELECT MAX(transaction_date) tgl FROM transactions),
harian AS (
  SELECT t.branch_id, d.product_id, t.transaction_date, SUM(d.quantity)::numeric q
  FROM transaction_details d JOIN transactions t USING (transaction_id), akhir
  WHERE t.transaction_date > akhir.tgl - 28 AND COALESCE(t.status, 'completed') = 'completed'
  GROUP BY 1, 2, 3),
pakai AS (
  SELECT branch_id, product_id, SUM(q) / 28 d,
         SQRT(GREATEST(SUM(q * q) - SUM(q) * SUM(q) / 28, 0) / 27) s
  FROM harian GROUP BY 1, 2),
r AS (
  SELECT b.branch_name cabang, p.product_name produk, i.stock_qty stok,
         COALESCE(u.d, 0) d,
         GREATEST(CEIL(COALESCE(u.d, 0) * 3 + CEIL(1.65 * COALESCE(u.s, 0) * SQRT(3))), i.minimum_stock) rop
  FROM inventory i JOIN products p USING (product_id) JOIN branches b USING (branch_id)
  LEFT JOIN pakai u USING (branch_id, product_id)
  WHERE p.category_name <> 'Jasa servis' AND p.is_active AND ($1::text IS NULL OR i.branch_id = $1))
SELECT cabang, produk, stok, rop::int,
  CASE WHEN stok <= 0 THEN 'Habis' WHEN stok <= rop THEN 'Restock segera' ELSE 'Waspada' END status,
  GREATEST(CEIL(rop + d * 7 - stok), 0)::int pesan
FROM r WHERE stok <= 0 OR stok <= rop * 1.5
ORDER BY (stok <= 0) DESC, (stok <= rop) DESC, cabang, produk`;

// Prediksi = rata-rata 4 minggu sebelumnya (model terbaik di notebook 04)
const PREDIKSI = `
WITH w AS (
  SELECT date_trunc('week', t.transaction_date)::date minggu, SUM(d.quantity)::float8 aktual
  FROM transaction_details d JOIN transactions t USING (transaction_id) JOIN products p USING (product_id)
  WHERE p.category_name <> 'Jasa servis' AND COALESCE(t.status, 'completed') = 'completed'
    AND ($1::text IS NULL OR t.branch_id = $1)
    AND t.transaction_date < date_trunc('week', (SELECT MAX(transaction_date) + 1 FROM transactions))
  GROUP BY 1),
x AS (SELECT * FROM w UNION ALL SELECT MAX(minggu) + 7, NULL FROM w HAVING COUNT(*) > 0)
SELECT to_char(minggu, 'YYYY-MM-DD') label, aktual,
  AVG(aktual) OVER (ORDER BY minggu ROWS BETWEEN 4 PRECEDING AND 1 PRECEDING)::float8 prediksi
FROM x ORDER BY minggu`;

module.exports = async function getAnalytics(req, res, next) {
  try {
    const { from, to, branch, category, type } = req.query;
    const params = [from || null, to || null, branch || null, category || null, type || null];
    const entries = await Promise.all(
      Object.entries(QUERIES).map(async ([key, sql]) => [key, (await pool.query(`${FACT} ${sql}`, params)).rows])
    );
    const cabang = (await pool.query('SELECT branch_id id, branch_name nama FROM branches ORDER BY 1')).rows;
    const opsi = (await pool.query(`SELECT ARRAY(SELECT category_name FROM categories ORDER BY 1) kategori,
      ARRAY(SELECT DISTINCT COALESCE(customer_type_snapshot, 'umum') FROM transactions ORDER BY 1) tipe`)).rows[0];
    const stok = (await pool.query(STOK, [params[2]])).rows;
    const prediksi = (await pool.query(PREDIKSI, [params[2]])).rows;
    res.json({ success: true, data: { ...Object.fromEntries(entries), cabang, opsi, stok, prediksi } });
  } catch (error) {
    next(error);
  }
};
