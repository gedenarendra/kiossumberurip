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
  includeInactive = false,
} = {}) {
  const clauses = [];
  if (!includeInactive) {
    clauses.push('p.is_active = TRUE');
  }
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
      p.is_active,
      p.is_synthetic,
      p.selling_price_source,
      p.discount_rule_source
    FROM products p
    ${clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''}
    ORDER BY p.product_id
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;

  const { rows } = await pool.query(sql, params);

  return rows.map((row) => ({
    ...row,
    isActive: row.is_active,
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
async function listServices({ search, limit = 100, offset = 0, includeInactive = false } = {}) {
  const rows = await listProducts({
    category: SERVICE_CATEGORY,
    search,
    limit,
    offset,
    includeInactive,
  });

  return rows.map((row) => ({
    ...row,
    is_service: true,
    isService: true,
    tracks_inventory: false,
  }));
}

function createAppError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function formatProductRow(row) {
  const categoryName = row.category_name;
  return {
    product_id: row.product_id,
    productId: row.product_id,
    product_name: row.product_name,
    productName: row.product_name,
    category_name: categoryName,
    categoryName,
    category: toFeDisplayCategory(categoryName),
    is_service: isServiceCategoryName(categoryName),
    isService: isServiceCategoryName(categoryName),
    subcategory: row.subcategory,
    brand: row.brand,
    size_spec: row.size_spec,
    selling_price: row.selling_price,
    sellingPrice: row.selling_price,
    discount_percentage: row.discount_percentage,
    minimum_stock: row.minimum_stock,
    minimumStock: row.minimum_stock,
    is_active: row.is_active,
    isActive: row.is_active,
    is_synthetic: row.is_synthetic,
    selling_price_source: row.selling_price_source,
    discount_rule_source: row.discount_rule_source,
    data_source: row.is_synthetic ? 'synthetic' : 'operational',
  };
}

/**
 * Tambah produk atau jasa baru. Untuk produk fisik, otomatis inisialisasi baris inventory di semua cabang aktif.
 */
async function createProduct(payload) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const dup = await client.query(
      `SELECT product_id FROM products WHERE product_id = $1`,
      [payload.productId]
    );
    if (dup.rows.length > 0) {
      throw createAppError(
        409,
        'PRODUCT_ALREADY_EXISTS',
        `Produk ${payload.productId} sudah terdaftar`
      );
    }

    const catCheck = await client.query(
      `SELECT category_name FROM categories WHERE category_name = $1`,
      [payload.categoryName]
    );
    if (catCheck.rows.length === 0) {
      throw createAppError(
        404,
        'CATEGORY_NOT_FOUND',
        `Kategori "${payload.categoryName}" tidak ditemukan`
      );
    }

    const insertRes = await client.query(
      `INSERT INTO products (
         product_id,
         product_name,
         category_name,
         subcategory,
         brand,
         size_spec,
         selling_price,
         discount_percentage,
         minimum_stock,
         is_active,
         is_synthetic,
         selling_price_source,
         discount_rule_source
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, FALSE, 'admin_panel', 'admin_panel')
       RETURNING *`,
      [
        payload.productId,
        payload.productName,
        payload.categoryName,
        payload.subcategory,
        payload.brand,
        payload.sizeSpec,
        payload.sellingPrice,
        payload.discountPercentage,
        isServiceCategoryName(payload.categoryName) ? 0 : payload.minimumStock,
        payload.isActive,
      ]
    );

    const created = insertRes.rows[0];

    await client.query(
      `INSERT INTO product_costs (product_id, cost_price, cost_source)
       VALUES ($1, $2, 'admin_panel')
       ON CONFLICT (product_id) DO UPDATE
       SET cost_price = EXCLUDED.cost_price,
           cost_source = EXCLUDED.cost_source,
           updated_at = NOW()`,
      [payload.productId, Number(payload.costPrice || 0)]
    );

    if (!isServiceCategoryName(payload.categoryName)) {
      await client.query(
        `INSERT INTO inventory (branch_id, product_id, stock_qty, minimum_stock)
         SELECT branch_id, $1, $2, $3
         FROM branches
         WHERE is_active = TRUE
         ON CONFLICT (branch_id, product_id) DO NOTHING`,
        [payload.productId, payload.initialStock, payload.minimumStock]
      );
    }

    await client.query('COMMIT');
    return formatProductRow(created);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Perbarui produk atau jasa yang ada (plus sinkronisasi product_costs & minimum_stock).
 */
async function updateProduct(productId, updates) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const existingRes = await client.query(
      `SELECT * FROM products WHERE product_id = $1 FOR UPDATE`,
      [productId]
    );
    if (existingRes.rows.length === 0) {
      throw createAppError(404, 'PRODUCT_NOT_FOUND', `Produk ${productId} tidak ditemukan`);
    }

    const current = existingRes.rows[0];
    if (updates.categoryName !== undefined) {
      const catCheck = await client.query(
        `SELECT category_name FROM categories WHERE category_name = $1`,
        [updates.categoryName]
      );
      if (catCheck.rows.length === 0) {
        throw createAppError(
          404,
          'CATEGORY_NOT_FOUND',
          `Kategori "${updates.categoryName}" tidak ditemukan`
        );
      }
    }

    const sets = ['updated_at = NOW()'];
    const params = [productId];
    const fieldMap = {
      productName: 'product_name',
      categoryName: 'category_name',
      subcategory: 'subcategory',
      brand: 'brand',
      sizeSpec: 'size_spec',
      sellingPrice: 'selling_price',
      discountPercentage: 'discount_percentage',
      minimumStock: 'minimum_stock',
      isActive: 'is_active',
    };

    for (const [key, col] of Object.entries(fieldMap)) {
      if (updates[key] !== undefined) {
        params.push(updates[key]);
        sets.push(`${col} = $${params.length}`);
      }
    }

    let updatedRow = current;
    if (params.length > 1) {
      const updateRes = await client.query(
        `UPDATE products SET ${sets.join(', ')} WHERE product_id = $1 RETURNING *`,
        params
      );
      updatedRow = updateRes.rows[0];
    }

    if (updates.costPrice !== undefined) {
      await client.query(
        `INSERT INTO product_costs (product_id, cost_price, cost_source)
         VALUES ($1, $2, 'admin_panel')
         ON CONFLICT (product_id) DO UPDATE
         SET cost_price = EXCLUDED.cost_price,
             cost_source = EXCLUDED.cost_source,
             updated_at = NOW()`,
        [productId, updates.costPrice]
      );
    }

    if (
      updates.minimumStock !== undefined &&
      !isServiceCategoryName(updatedRow.category_name)
    ) {
      await client.query(
        `UPDATE inventory
         SET minimum_stock = $2, updated_at = NOW()
         WHERE product_id = $1`,
        [productId, updates.minimumStock]
      );
    }

    await client.query('COMMIT');
    return formatProductRow(updatedRow);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  listProducts,
  listProductCosts,
  listServices,
  createProduct,
  updateProduct,
  SERVICE_CATEGORY,
};
