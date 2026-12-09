'use strict';

const pool = require('../db/pool');
const { enrichBranchFields } = require('../utils/branchCompat');

async function listBranches({ includeInactive = false } = {}) {
  const { rows } = await pool.query(
    `SELECT
       branch_id,
       branch_name,
       address,
       phone,
       is_active
     FROM branches
     ${includeInactive ? '' : 'WHERE is_active = TRUE'}
     ORDER BY branch_id`
  );

  return rows.map((row) => ({
    ...enrichBranchFields(row.branch_id),
    branch_name: row.branch_name,
    address: row.address,
    phone: row.phone,
    is_active: row.is_active,
  }));
}

const { isServiceCategoryName } = require('../utils/categoryCompat');

function createAppError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function formatBranchRow(row) {
  return {
    ...enrichBranchFields(row.branch_id),
    branch_name: row.branch_name,
    branchName: row.branch_name,
    address: row.address,
    phone: row.phone,
    is_active: row.is_active,
    isActive: row.is_active,
  };
}

async function generateNextBranchId(client) {
  const { rows } = await client.query(
    `SELECT branch_id FROM branches WHERE branch_id ~ '^BR[0-9]+$'`
  );
  let maxNum = 0;
  for (const r of rows) {
    const n = Number(r.branch_id.slice(2));
    if (Number.isInteger(n) && n > maxNum) maxNum = n;
  }
  return `BR${String(maxNum + 1).padStart(2, '0')}`;
}

async function createBranch({ branchId, branchName, address, phone = null }) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(91827364)');

    const resolvedId = branchId || (await generateNextBranchId(client));

    const dupName = await client.query(
      `SELECT branch_id FROM branches WHERE LOWER(branch_name) = LOWER($1)`,
      [branchName]
    );
    if (dupName.rows.length > 0) {
      throw createAppError(
        409,
        'BRANCH_ALREADY_EXISTS',
        `Cabang "${branchName}" sudah terdaftar`
      );
    }

    let insertRes;
    try {
      insertRes = await client.query(
        `INSERT INTO branches (branch_id, branch_name, address, phone, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         RETURNING branch_id, branch_name, address, phone, is_active`,
        [resolvedId, branchName, address, phone]
      );
    } catch (pgErr) {
      if (pgErr.code === '23505') {
        throw createAppError(
          409,
          'BRANCH_ALREADY_EXISTS',
          `Cabang ${resolvedId} sudah terdaftar`
        );
      }
      throw pgErr;
    }

    // Inisialisasi inventory awal (stock_qty = 0) untuk seluruh produk fisik aktif.
    await client.query(
      `INSERT INTO inventory (branch_id, product_id, stock_qty, minimum_stock)
       SELECT $1, product_id, 0, minimum_stock
       FROM products
       WHERE is_active = TRUE AND category_name <> $2
       ON CONFLICT (branch_id, product_id) DO NOTHING`,
      [resolvedId, 'Jasa servis']
    );

    await client.query('COMMIT');
    return formatBranchRow(insertRes.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function updateBranch(branchId, updates) {
  const normalizedId = require('../utils/branchCompat').normalizeBranchId(branchId) || branchId;

  const existing = await pool.query(
    `SELECT branch_id, branch_name, address, phone, is_active
     FROM branches
     WHERE branch_id = $1`,
    [normalizedId]
  );
  if (existing.rows.length === 0) {
    throw createAppError(404, 'BRANCH_NOT_FOUND', `Cabang ${normalizedId} tidak ditemukan`);
  }

  const sets = ['updated_at = NOW()'];
  const params = [normalizedId];
  const map = {
    branchName: 'branch_name',
    address: 'address',
    phone: 'phone',
    isActive: 'is_active',
  };

  for (const [key, col] of Object.entries(map)) {
    if (updates[key] !== undefined) {
      params.push(updates[key]);
      sets.push(`${col} = $${params.length}`);
    }
  }

  if (params.length === 1) {
    return formatBranchRow(existing.rows[0]);
  }

  const { rows } = await pool.query(
    `UPDATE branches SET ${sets.join(', ')} WHERE branch_id = $1
     RETURNING branch_id, branch_name, address, phone, is_active`,
    params
  );

  return formatBranchRow(rows[0]);
}

module.exports = { listBranches, createBranch, updateBranch };
