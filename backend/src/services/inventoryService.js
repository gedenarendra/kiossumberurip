'use strict';

const pool = require('../db/pool');
const {
  resolveProductsCategoryFilter,
  applyCategoryFilterToClauses,
  toFeDisplayCategory,
  isServiceCategoryName,
} = require('../utils/categoryCompat');
const { enrichBranchFields } = require('../utils/branchCompat');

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

/**
 * Stok per cabang untuk produk fisik (bukan Jasa servis). Tanpa harga modal.
 * @param {string|null} branchId - null = semua cabang (admin saja).
 */
async function listInventory({
  branchId = null,
  productId = null,
  category,
  search,
  lowStockOnly = false,
  limit = 100,
  offset = 0,
} = {}) {
  const clauses = ['p.is_active = TRUE'];
  const params = [];

  const categoryFilter = resolveProductsCategoryFilter(category, {
    includeServices: false,
  });
  applyCategoryFilterToClauses(categoryFilter, clauses, params);

  if (branchId) {
    params.push(branchId);
    clauses.push(`i.branch_id = $${params.length}`);
  }

  if (productId) {
    params.push(productId);
    clauses.push(`p.product_id = $${params.length}`);
  } else if (search) {
    params.push(`%${search}%`);
    clauses.push(
      `(p.product_name ILIKE $${params.length} OR p.product_id ILIKE $${params.length})`
    );
  }

  if (lowStockOnly) {
    clauses.push('i.stock_qty <= i.minimum_stock');
  }

  params.push(clampLimit(limit));
  const limitIdx = params.length;

  params.push(clampOffset(offset));
  const offsetIdx = params.length;

  const sql = `
    SELECT
      i.branch_id,
      i.product_id,
      i.stock_qty,
      i.minimum_stock,
      to_char(i.as_of_date, 'YYYY-MM-DD') AS as_of_date,
      i.updated_at,
      p.product_name,
      p.category_name,
      p.brand,
      p.selling_price,
      p.discount_percentage,
      p.is_synthetic
    FROM inventory i
    INNER JOIN products p ON p.product_id = i.product_id
    WHERE ${clauses.join(' AND ')}
    ORDER BY i.branch_id, i.product_id
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;

  const { rows } = await pool.query(sql, params);

  return rows.map((row) => {
    const branch = enrichBranchFields(row.branch_id);
    const categoryName = row.category_name;

    return {
      ...branch,
      product_id: row.product_id,
      productId: row.product_id,
      product_name: row.product_name,
      category_name: categoryName,
      categoryName,
      category: toFeDisplayCategory(categoryName),
      isService: isServiceCategoryName(categoryName),
      brand: row.brand,
      stock_qty: row.stock_qty,
      stockQty: row.stock_qty,
      minimum_stock: row.minimum_stock,
      minimumStock: row.minimum_stock,
      is_low_stock: row.stock_qty <= row.minimum_stock,
      isLowStock: row.stock_qty <= row.minimum_stock,
      tracks_inventory: true,
      as_of_date: row.as_of_date,
      updated_at: row.updated_at,
      selling_price: row.selling_price,
      discount_percentage: row.discount_percentage,
      data_source: row.is_synthetic ? 'synthetic' : 'operational',
    };
  });
}

function formatInventoryRow(row) {
  const branch = enrichBranchFields(row.branch_id);
  const categoryName = row.category_name;

  return {
    ...branch,
    product_id: row.product_id,
    productId: row.product_id,
    product_name: row.product_name,
    category_name: categoryName,
    categoryName,
    category: toFeDisplayCategory(categoryName),
    isService: isServiceCategoryName(categoryName),
    brand: row.brand,
    stock_qty: row.stock_qty,
    stockQty: row.stock_qty,
    minimum_stock: row.minimum_stock,
    minimumStock: row.minimum_stock,
    is_low_stock: row.stock_qty <= row.minimum_stock,
    isLowStock: row.stock_qty <= row.minimum_stock,
    tracks_inventory: true,
    as_of_date: row.as_of_date,
    updated_at: row.updated_at,
    selling_price: row.selling_price,
    discount_percentage: row.discount_percentage,
    data_source: row.is_synthetic ? 'synthetic' : 'operational',
  };
}

function createServiceError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

/**
 * Penyesuaian stok fisik manual per cabang (admin only) dengan log stock_movements.
 */
async function adjustInventory({
  branchId,
  productId,
  delta,
  stockQty,
  reason = 'adjustment',
  note = null,
  user = null,
}) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const productResult = await client.query(
      `SELECT product_id, product_name, category_name, brand, selling_price, discount_percentage, is_synthetic
       FROM products
       WHERE product_id = $1 AND is_active = TRUE`,
      [productId]
    );

    if (productResult.rows.length === 0) {
      throw createServiceError(
        404,
        'PRODUCT_NOT_FOUND',
        `Produk ${productId} tidak ditemukan atau nonaktif`
      );
    }

    const product = productResult.rows[0];
    if (isServiceCategoryName(product.category_name)) {
      throw createServiceError(
        400,
        'SERVICE_PRODUCT_NO_STOCK',
        `Produk jasa ${productId} tidak memiliki stok fisik`
      );
    }

    const invResult = await client.query(
      `SELECT branch_id, product_id, stock_qty, minimum_stock,
              to_char(as_of_date, 'YYYY-MM-DD') AS as_of_date, updated_at
       FROM inventory
       WHERE branch_id = $1 AND product_id = $2
       FOR UPDATE`,
      [branchId, productId]
    );

    if (invResult.rows.length === 0) {
      throw createServiceError(
        404,
        'INVENTORY_NOT_FOUND',
        `Inventori ${productId} di cabang ${branchId} tidak ditemukan`
      );
    }

    const inv = invResult.rows[0];
    const currentQty = Number(inv.stock_qty);
    const nextQty = delta !== undefined ? currentQty + Number(delta) : Number(stockQty);

    if (!Number.isInteger(nextQty) || nextQty < 0) {
      throw createServiceError(
        409,
        'INSUFFICIENT_STOCK',
        `Stok ${productId} di cabang ${branchId} tidak boleh kurang dari 0 (saat ini: ${currentQty})`
      );
    }

    const qtyChange = nextQty - currentQty;
    let updatedInv = inv;

    if (qtyChange !== 0) {
      const updateResult = await client.query(
        `UPDATE inventory
         SET stock_qty = $1, updated_at = NOW()
         WHERE branch_id = $2 AND product_id = $3
         RETURNING branch_id, product_id, stock_qty, minimum_stock,
                   to_char(as_of_date, 'YYYY-MM-DD') AS as_of_date, updated_at`,
        [nextQty, branchId, productId]
      );
      updatedInv = updateResult.rows[0];

      const referenceId = note
        ? String(note).slice(0, 30)
        : (user?.userId ? String(user.userId).slice(0, 30) : null);

      await client.query(
        `INSERT INTO stock_movements (branch_id, product_id, qty_change, reason, reference_type, reference_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [branchId, productId, qtyChange, reason, 'manual_adjust', referenceId]
      );
    }

    await client.query('COMMIT');

    return {
      ...formatInventoryRow({
        ...updatedInv,
        product_name: product.product_name,
        category_name: product.category_name,
        brand: product.brand,
        selling_price: product.selling_price,
        discount_percentage: product.discount_percentage,
        is_synthetic: product.is_synthetic,
      }),
      previousStockQty: currentQty,
      qtyChange,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { listInventory, adjustInventory };
