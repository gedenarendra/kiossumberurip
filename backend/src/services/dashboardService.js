'use strict';

const pool = require('../db/pool');

const COMPLETED_STATUS = 'completed';

const RESTOCK_CTE = `
WITH akhir AS (
  SELECT COALESCE(MAX(transaction_date), CURRENT_DATE) AS tgl
  FROM transactions
  WHERE COALESCE(status, '${COMPLETED_STATUS}') = '${COMPLETED_STATUS}'
),
harian AS (
  SELECT
    t.branch_id,
    d.product_id,
    t.transaction_date,
    SUM(d.quantity)::numeric AS q
  FROM transaction_details d
  JOIN transactions t USING (transaction_id)
  CROSS JOIN akhir
  WHERE t.transaction_date > akhir.tgl - 28
    AND COALESCE(t.status, '${COMPLETED_STATUS}') = '${COMPLETED_STATUS}'
  GROUP BY t.branch_id, d.product_id, t.transaction_date
),
pakai AS (
  SELECT
    branch_id,
    product_id,
    SUM(q) / 28.0 AS d,
    SQRT(GREATEST(SUM(q * q) - SUM(q) * SUM(q) / 28.0, 0) / 27.0) AS s
  FROM harian
  GROUP BY branch_id, product_id
),
r AS (
  SELECT
    i.branch_id,
    b.branch_name,
    i.product_id,
    p.product_name,
    p.category_name AS category,
    i.stock_qty AS stok_sekarang,
    i.minimum_stock,
    ROUND(COALESCE(u.d, 0), 2)::float8 AS rata2_permintaan_harian,
    CASE
      WHEN COALESCE(u.d, 0) > 0 THEN ROUND((i.stock_qty / u.d)::numeric, 1)::float8
      ELSE NULL
    END AS hari_cakupan_stok,
    GREATEST(
      CEIL(COALESCE(u.d, 0) * 3 + CEIL(1.65 * COALESCE(u.s, 0) * SQRT(3))),
      i.minimum_stock
    )::int AS titik_pesan,
    COALESCE(u.d, 0) AS d_raw,
    COALESCE(i.as_of_date, CURRENT_DATE) AS as_of_date
  FROM inventory i
  JOIN products p USING (product_id)
  JOIN branches b USING (branch_id)
  LEFT JOIN pakai u USING (branch_id, product_id)
  WHERE p.category_name <> 'Jasa servis'
    AND p.is_active = TRUE
    AND b.is_active = TRUE
    AND ($1::text IS NULL OR i.branch_id = $1)
)
`;

/**
 * Hitung ringkasan dasbor admin langsung dari PostgreSQL.
 */
async function getDashboardSummary() {
  const [kpiRes, unitRes, categoryRes, branchMonthRes, alertsRes, stockDateRes] =
    await Promise.all([
      pool.query(`
        SELECT
          to_char(MIN(transaction_date), 'YYYY-MM-DD') AS periode_awal,
          to_char(MAX(transaction_date), 'YYYY-MM-DD') AS periode_akhir,
          COUNT(*)::int AS jumlah_transaksi,
          COALESCE(SUM(gross_amount), 0)::float8 AS omzet_kotor,
          COALESCE(SUM(discount_amount), 0)::float8 AS total_diskon,
          COALESCE(SUM(net_amount), 0)::float8 AS omzet_bersih,
          COALESCE(SUM(gross_profit), 0)::float8 AS laba_kotor,
          COALESCE(SUM(other_cost), 0)::float8 AS total_fee_rekanan
        FROM transactions
        WHERE COALESCE(status, '${COMPLETED_STATUS}') = '${COMPLETED_STATUS}'
      `),
      pool.query(`
        SELECT COALESCE(SUM(d.quantity), 0)::int AS unit_terjual
        FROM transaction_details d
        JOIN transactions t USING (transaction_id)
        WHERE COALESCE(t.status, '${COMPLETED_STATUS}') = '${COMPLETED_STATUS}'
      `),
      pool.query(`
        SELECT
          p.category_name AS category,
          COALESCE(SUM(d.subtotal), 0)::float8 AS omzet_bersih,
          COALESCE(SUM(d.quantity * d.unit_price), 0)::float8 AS omzet_kotor,
          COALESCE(SUM(d.quantity), 0)::int AS unit_terjual,
          COUNT(*)::int AS jumlah_baris
        FROM transaction_details d
        JOIN transactions t USING (transaction_id)
        JOIN products p USING (product_id)
        WHERE COALESCE(t.status, '${COMPLETED_STATUS}') = '${COMPLETED_STATUS}'
        GROUP BY p.category_name
        ORDER BY omzet_bersih DESC
      `),
      pool.query(`
        SELECT
          t.branch_id,
          b.branch_name,
          to_char(date_trunc('month', t.transaction_date), 'YYYY-MM') AS month,
          COUNT(*)::int AS jumlah_transaksi,
          COALESCE(SUM(t.net_amount), 0)::float8 AS omzet_bersih,
          COALESCE(SUM(t.gross_profit), 0)::float8 AS laba_kotor,
          COALESCE(SUM(t.discount_amount), 0)::float8 AS diskon
        FROM transactions t
        JOIN branches b ON b.branch_id = t.branch_id
        WHERE COALESCE(t.status, '${COMPLETED_STATUS}') = '${COMPLETED_STATUS}'
        GROUP BY t.branch_id, b.branch_name, date_trunc('month', t.transaction_date)
        ORDER BY t.branch_id, month
      `),
      pool.query(
        `${RESTOCK_CTE}
        SELECT
          branch_id,
          branch_name,
          product_id,
          product_name,
          category,
          stok_sekarang,
          minimum_stock,
          titik_pesan,
          CASE
            WHEN stok_sekarang <= 0 THEN 'Habis'
            WHEN stok_sekarang <= titik_pesan THEN 'Restock segera'
            ELSE 'Waspada'
          END AS status_restock,
          CASE
            WHEN stok_sekarang <= titik_pesan THEN 'Kritis'
            ELSE 'Waspada'
          END AS risiko_stok
        FROM r
        WHERE stok_sekarang <= 0 OR stok_sekarang <= titik_pesan * 1.5
        ORDER BY (stok_sekarang <= 0) DESC, (stok_sekarang <= titik_pesan) DESC, stok_sekarang ASC, branch_id, product_name`,
        [null]
      ),
      pool.query(`
        SELECT to_char(COALESCE(MAX(as_of_date), CURRENT_DATE), 'YYYY-MM-DD') AS tanggal_data_stok
        FROM inventory
      `),
    ]);

  const kpiRow = kpiRes.rows[0] || {};
  const unitTerjual = unitRes.rows[0]?.unit_terjual || 0;
  const omzetBersih = Number(kpiRow.omzet_bersih) || 0;
  const omzetKotor = Number(kpiRow.omzet_kotor) || 0;
  const totalDiskon = Number(kpiRow.total_diskon) || 0;
  const labaKotor = Number(kpiRow.laba_kotor) || 0;
  const jumlahTransaksi = Number(kpiRow.jumlah_transaksi) || 0;
  const tanggalDataStok =
    stockDateRes.rows[0]?.tanggal_data_stok ||
    new Date().toISOString().slice(0, 10);

  const penjualanPerKategori = categoryRes.rows.map((row) => ({
    ...row,
    share_omzet_pct:
      omzetBersih > 0
        ? Math.round((row.omzet_bersih / omzetBersih) * 1000) / 10
        : 0,
  }));

  const alerts = alertsRes.rows;

  return {
    meta: {
      data_source: 'database',
      periode:
        kpiRow.periode_awal && kpiRow.periode_akhir
          ? [kpiRow.periode_awal, kpiRow.periode_akhir]
          : [],
      tanggal_data_stok: tanggalDataStok,
    },
    kpi: {
      periode_awal: kpiRow.periode_awal || null,
      periode_akhir: kpiRow.periode_akhir || null,
      jumlah_transaksi: jumlahTransaksi,
      unit_terjual: unitTerjual,
      omzet_kotor: omzetKotor,
      total_diskon: totalDiskon,
      omzet_bersih: omzetBersih,
      laba_kotor: labaKotor,
      margin_laba_kotor_pct:
        omzetBersih > 0
          ? Math.round((labaKotor / omzetBersih) * 1000) / 10
          : 0,
      diskon_efektif_pct:
        omzetKotor > 0
          ? Math.round((totalDiskon / omzetKotor) * 1000) / 10
          : 0,
      rata2_nilai_transaksi:
        jumlahTransaksi > 0 ? Math.round(omzetBersih / jumlahTransaksi) : 0,
      total_fee_rekanan: Number(kpiRow.total_fee_rekanan) || 0,
      produk_stok_menipis_atau_habis: alerts.length,
      sumber_data: 'database',
    },
    penjualan_per_kategori: penjualanPerKategori,
    penjualan_per_cabang_bulan: branchMonthRes.rows,
    peringatan_stok_teratas: alerts,
  };
}

/**
 * Rekomendasi restock berbasis ROP 28 hari (lead time 3 hari, z = 1.65) dari PostgreSQL.
 */
async function getRestockRecommendations({ branchId } = {}) {
  const normalizedBranch = branchId
    ? String(branchId).trim().toUpperCase()
    : null;

  const { rows } = await pool.query(
    `${RESTOCK_CTE}
    SELECT
      branch_id,
      branch_name,
      product_id,
      product_name,
      category,
      stok_sekarang,
      minimum_stock,
      rata2_permintaan_harian,
      hari_cakupan_stok,
      titik_pesan,
      CASE
        WHEN stok_sekarang <= 0 THEN 'Habis'
        WHEN stok_sekarang <= titik_pesan THEN 'Restock segera'
        ELSE 'Waspada'
      END AS status_restock,
      GREATEST(CEIL(titik_pesan + d_raw * 7 - stok_sekarang), 0)::int AS saran_jumlah_pesan,
      CASE
        WHEN stok_sekarang <= titik_pesan THEN 'Kritis'
        ELSE 'Waspada'
      END AS risiko_stok,
      3 AS asumsi_lead_time_hari,
      to_char(as_of_date, 'YYYY-MM-DD') AS tanggal_data_stok,
      'database'::text AS data_source
    FROM r
    WHERE stok_sekarang <= 0 OR stok_sekarang <= titik_pesan * 1.5
    ORDER BY (stok_sekarang <= 0) DESC, (stok_sekarang <= titik_pesan) DESC, branch_id, product_name`,
    [normalizedBranch]
  );

  return rows;
}

/**
 * Prediksi permintaan mingguan per cabang & kategori (rata-rata 4 minggu terakhir).
 */
async function getDemandForecast() {
  const { rows } = await pool.query(`
    WITH max_date AS (
      SELECT COALESCE(MAX(transaction_date), CURRENT_DATE) AS tgl
      FROM transactions
      WHERE COALESCE(status, '${COMPLETED_STATUS}') = '${COMPLETED_STATUS}'
    ),
    target_week AS (
      SELECT date_trunc('week', tgl + 7)::date AS week_start
      FROM max_date
    ),
    weekly AS (
      SELECT
        t.branch_id,
        p.category_name AS category,
        date_trunc('week', t.transaction_date)::date AS minggu,
        SUM(d.quantity)::numeric AS qty
      FROM transaction_details d
      JOIN transactions t USING (transaction_id)
      JOIN products p USING (product_id)
      CROSS JOIN max_date
      WHERE COALESCE(t.status, '${COMPLETED_STATUS}') = '${COMPLETED_STATUS}'
        AND t.transaction_date >= date_trunc('week', max_date.tgl)::date - 28
        AND t.transaction_date < date_trunc('week', max_date.tgl + 1)::date
      GROUP BY t.branch_id, p.category_name, date_trunc('week', t.transaction_date)
    )
    SELECT
      w.branch_id,
      w.category,
      to_char(tw.week_start, 'YYYY-MM-DD') AS week_start,
      ROUND(AVG(w.qty), 1)::float8 AS forecast_units,
      'Rata-rata 4 minggu'::text AS model,
      b.branch_name
    FROM weekly w
    JOIN branches b ON b.branch_id = w.branch_id
    CROSS JOIN target_week tw
    GROUP BY w.branch_id, b.branch_name, w.category, tw.week_start
    ORDER BY w.branch_id, w.category
  `);

  return rows;
}

module.exports = {
  getDashboardSummary,
  getRestockRecommendations,
  getDemandForecast,
};
