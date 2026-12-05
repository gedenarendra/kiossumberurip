
'use strict';

const pool = require('../db/pool');

/**
 * Daftar pelanggan untuk POS. partner_fee_pct = biaya toko (bukan diskon pelanggan).
 */
async function listCustomers({
  customerType,
  search,
  limit = 100,
  offset = 0,
} = {}) {
  const clauses = ['c.is_active = TRUE'];
  const params = [];

  if (customerType) {
    params.push(customerType);
    clauses.push(`c.customer_type = $${params.length}`);
  }

  if (search) {
    params.push(`%${search}%`);
    clauses.push(
      `(c.customer_name ILIKE $${params.length} OR c.customer_id ILIKE $${params.length} OR COALESCE(c.phone, '') ILIKE $${params.length})`
    );
  }

  params.push(Math.min(Math.max(limit, 1), 500));
  const limitIdx = params.length;

  params.push(Math.max(offset, 0));
  const offsetIdx = params.length;

  const sql = `
    SELECT
      c.customer_id,
      c.customer_type,
      c.customer_name,
      c.phone,
      c.preferred_branch_id,
      c.partner_fee_pct,
      c.data_source,
      c.is_active
    FROM customers c
    WHERE ${clauses.join(' AND ')}
    ORDER BY c.customer_id
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;

  const { rows } = await pool.query(sql, params);

  return rows.map((row) => ({
    customerId: row.customer_id,
    customer_id: row.customer_id,
    customerType: row.customer_type,
    customer_type: row.customer_type,
    customer_name: row.customer_name,
    phone: row.phone,
    preferred_branch_id: row.preferred_branch_id,
    preferredBranchId: row.preferred_branch_id,
    /** Biaya toko untuk rekanan — bukan diskon tagihan pelanggan. */
    partner_fee_pct: row.partner_fee_pct
      ? Number(row.partner_fee_pct)
      : 0,
    data_source: row.data_source || 'synthetic',
    is_active: row.is_active,
  }));
}

module.exports = { listCustomers };
