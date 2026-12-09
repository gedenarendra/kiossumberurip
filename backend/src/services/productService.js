'use strict';

const pool = require('../db/pool');
const {
  SERVICE_CATEGORY_DB,
  resolveProductsCategoryFilter,
  applyCategoryFilterToClauses,
  toFeDisplayCategory,
  isServiceCategoryName,
} = require('../utils/categoryCompat');

const SERVICE_CATEGORY = SERVICE_CATEGORY_DB;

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
 * Daftar produk tanpa harga modal (aman untuk kasir & admin).
 * Kolom DB: category_name (bukan category).
 */
async function listProducts({
  category,
  search,
  limit = 100,
  offset = 0,
  includeServices = false,
} = {}) {
  const clauses = ['p.is_active = TRUE'];
  const params = [];

  const categoryFilter = resolveProductsCategoryFilter(category, {
    includeServices,
  });
  applyCategoryFilterToClauses(categoryFilter, clauses, params);

  if (search) {
    params.push(`%${search}%`);
    clauses.push(
      `(p.product_name ILIKE $${params.length} OR p.product_id ILIKE $${params.length})`
    );
  }

  params.push(clampLimit(limit));
  const limitIdx = params.length;

  params.push(clampOffset(offset));
  const offsetIdx = params.length;

  const sql = `
    SELECT
      p.product_id,
      p.product_name,
      p.category_name,
      p.subcategory,
      p.brand,
      p.size_spec,
      p.selling_price,
      p.discount_percentage,
      p.minimum_stock,
      p.is_synthetic,
      p.selling_price_source,
      p.discount_rule_source
    FROM products p
    WHERE ${clauses.join(' AND ')}
    ORDER BY p.product_id
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;

  const { rows } = await pool.query(sql, params);

  return rows.map((row) => ({
    ...row,
    categoryName: row.category_name,
    category: toFeDisplayCategory(row.category_name),
    isService: isServiceCategoryName(row.category_name),
    data_source: row.is_synthetic ? 'synthetic' : 'operational',
  }));
}

/** Harga modal — hanya peran pemilik (admin). */
async function listProductCosts({ limit = 500, offset = 0 } = {}) {
  const { rows } = await pool.query(
    `SELECT
       c.product_id,
       p.product_name,
       c.cost_price
     FROM product_costs c
     JOIN products p ON p.product_id = c.product_id
     ORDER BY c.product_id
     LIMIT $1 OFFSET $2`,
    [clampLimit(limit, 500), clampOffset(offset)]
  );

  return rows.map((row) => ({
    ...row,
    data_source: 'synthetic',
  }));
}

/**
 * Katalog jasa (SRV-*, non-stok) untuk POS.
 */
async function listServices({ search, limit = 100, offset = 0 } = {}) {
  const rows = await listProducts({
    category: SERVICE_CATEGORY,
    search,
    limit,
    offset,
  });

  return rows.map((row) => ({
    ...row,
    is_service: true,
    isService: true,
    tracks_inventory: false,
  }));
}

module.exports = {
  listProducts,
  listProductCosts,
  listServices,
  SERVICE_CATEGORY,
};
