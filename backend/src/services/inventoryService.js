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

module.exports = { listInventory };
