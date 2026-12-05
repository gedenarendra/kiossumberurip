'use strict';

const pool = require('../db/pool');
const handoffData = require('./handoffDataService');

const SERVICE_CATEGORY = 'Jasa servis';
const DEFAULT_STATUS_RESTOCK = ['Habis', 'Restock segera', 'Waspada'];

function clampLimit(limit, fallback = 100) {
  const n = Number(limit);
  const base = Number.isFinite(n) ? n : fallback;
  return Math.min(Math.max(base, 1), 500);
}

function clampOffset(offset) {
  const n = Number(offset);
  const base = Number.isFinite(n) ? n : 0;
  return Math.max(base, 0);
}

function appError(status, code, message, details) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  if (details !== undefined) {
    err.details = details;
  }
  return err;
}

function mapRow(row) {
  return {
    draft_id: row.draft_id,
    draftId: row.draft_id,
    branch_id: row.branch_id,
    branchId: row.branch_id,
    product_id: row.product_id,
    productId: row.product_id,
    product_name: row.product_name,
    productName: row.product_name,
    proposed_qty: row.proposed_qty,
    proposedQty: row.proposed_qty,
    status: row.status,
    created_by: row.created_by,
    createdBy: row.created_by,
    created_at: row.created_at,
    createdAt: row.created_at,
    updated_at: row.updated_at,
    updatedAt: row.updated_at,
  };
}

async function assertRestockableProduct(productId) {
  const { rows } = await pool.query(
    `SELECT product_id, category_name
     FROM products
     WHERE product_id = $1 AND is_active = TRUE`,
    [productId]
  );

  if (rows.length === 0) {
    throw appError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan');
  }

  if (rows[0].category_name === SERVICE_CATEGORY) {
    throw appError(
      400,
      'NOT_RESTOCKABLE',
      'Jasa servis tidak memiliki stok fisik untuk restock'
    );
  }
}

async function findOpenDraft(branchId, productId) {
  const { rows } = await pool.query(
    `SELECT draft_id
     FROM restock_drafts
     WHERE branch_id = $1
       AND product_id = $2
       AND status = 'draft'`,
    [branchId, productId]
  );

  return rows[0] || null;
}

async function listDrafts({ branchId, status, limit = 100, offset = 0 } = {}) {
  const clauses = [];
  const params = [];

  if (branchId) {
    params.push(branchId);
    clauses.push(`d.branch_id = $${params.length}`);
  }

  if (status) {
    params.push(status);
    clauses.push(`d.status = $${params.length}`);
  }

  params.push(clampLimit(limit));
  const limitIdx = params.length;

  params.push(clampOffset(offset));
  const offsetIdx = params.length;

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const sql = `
    SELECT
      d.draft_id,
      d.branch_id,
      d.product_id,
      d.proposed_qty,
      d.status,
      d.created_by,
      d.created_at,
      d.updated_at,
      p.product_name
    FROM restock_drafts d
    INNER JOIN products p ON p.product_id = d.product_id
    ${where}
    ORDER BY d.updated_at DESC, d.draft_id DESC
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;

  const { rows } = await pool.query(sql, params);
  return rows.map(mapRow);
}

async function getDraftById(draftId) {
  const { rows } = await pool.query(
    `SELECT
       d.draft_id,
       d.branch_id,
       d.product_id,
       d.proposed_qty,
       d.status,
       d.created_by,
       d.created_at,
       d.updated_at,
       p.product_name
     FROM restock_drafts d
     INNER JOIN products p ON p.product_id = d.product_id
     WHERE d.draft_id = $1`,
    [draftId]
  );

  return rows[0] ? mapRow(rows[0]) : null;
}

async function createDraft({
  branchId,
  productId,
  proposedQty,
  createdBy,
  skipIfOpen = true,
}) {
  await assertRestockableProduct(productId);

  if (skipIfOpen) {
    const existing = await findOpenDraft(branchId, productId);
    if (existing) {
      throw appError(
        409,
        'DRAFT_ALREADY_OPEN',
        'Sudah ada draf restock berstatus draft untuk cabang dan produk ini',
        { draftId: existing.draft_id }
      );
    }
  }

  const { rows } = await pool.query(
    `INSERT INTO restock_drafts (
       branch_id,
       product_id,
       proposed_qty,
       status,
       created_by
     )
     VALUES ($1, $2, $3, 'draft', $4)
     RETURNING draft_id`,
    [branchId, productId, proposedQty, createdBy]
  );

  return getDraftById(rows[0].draft_id);
}

function parseRecommendedQty(row) {
  const raw = row.saran_jumlah_pesan;
  const n = Number.parseInt(String(raw || '').trim(), 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

async function createFromRecommendations({
  branchId,
  statusRestock,
  createdBy,
  skipExisting = true,
}) {
  const filters = new Set(
    (statusRestock && statusRestock.length
      ? statusRestock
      : DEFAULT_STATUS_RESTOCK
    ).map((s) => String(s).trim())
  );

  const recommendations = handoffData.getRestockRecommendations({ branchId });
  const matched = recommendations.filter((row) =>
    filters.has(String(row.status_restock || '').trim())
  );

  const created = [];
  const skipped = [];

  for (const row of matched) {
    const productId = String(row.product_id || '').trim();
    if (!productId) {
      skipped.push({ productId: null, reason: 'missing_product_id' });
      continue;
    }

    try {
      if (skipExisting) {
        const existing = await findOpenDraft(branchId, productId);
        if (existing) {
          skipped.push({
            productId,
            reason: 'draft_exists',
            draftId: existing.draft_id,
          });
          continue;
        }
      }

      const draft = await createDraft({
        branchId,
        productId,
        proposedQty: parseRecommendedQty(row),
        createdBy,
        skipIfOpen: false,
      });
      created.push(draft);
    } catch (err) {
      skipped.push({
        productId,
        reason: err.code || 'error',
        message: err.message,
      });
    }
  }

  return {
    created,
    skipped,
    source: 'restock_recommendation.csv',
    filter_branch_id: branchId,
    filter_status_restock: [...filters],
  };
}

async function updateDraft(draftId, { proposedQty, status }) {
  const current = await getDraftById(draftId);
  if (!current) {
    throw appError(404, 'DRAFT_NOT_FOUND', 'Draf restock tidak ditemukan');
  }

  if (current.status !== 'draft') {
    throw appError(
      409,
      'DRAFT_NOT_EDITABLE',
      'Hanya draf berstatus draft yang dapat diubah'
    );
  }

  const nextQty = proposedQty !== undefined ? proposedQty : current.proposed_qty;
  const nextStatus = status !== undefined ? status : current.status;

  if (nextStatus === current.status && nextQty === current.proposed_qty) {
    return current;
  }

  await pool.query(
    `UPDATE restock_drafts
     SET proposed_qty = $2,
         status = $3,
         updated_at = NOW()
     WHERE draft_id = $1`,
    [draftId, nextQty, nextStatus]
  );

  return getDraftById(draftId);
}

async function deleteDraft(draftId) {
  const current = await getDraftById(draftId);
  if (!current) {
    throw appError(404, 'DRAFT_NOT_FOUND', 'Draf restock tidak ditemukan');
  }

  if (current.status !== 'draft') {
    throw appError(
      409,
      'DRAFT_NOT_DELETABLE',
      'Hanya draf berstatus draft yang dapat dihapus'
    );
  }

  await pool.query(`DELETE FROM restock_drafts WHERE draft_id = $1`, [draftId]);
  return { draftId, deleted: true };
}

module.exports = {
  listDrafts,
  getDraftById,
  createDraft,
  createFromRecommendations,
  updateDraft,
  deleteDraft,
};
