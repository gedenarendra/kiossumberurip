'use strict';

const pool = require('../db/pool');
const {
  FE_PARTS_CATEGORY,
  FE_SERVICE_CATEGORY,
  SERVICE_CATEGORY_DB,
  isServiceCategoryName,
  toFeDisplayCategory,
} = require('../utils/categoryCompat');

/** Dua kategori tab POS (selaras mock frontend). */
function listPosCategories() {
  return [
    {
      id: 'cat-parts',
      name: FE_PARTS_CATEGORY,
      categoryName: FE_PARTS_CATEGORY,
      isService: false,
      isActive: true,
    },
    {
      id: 'cat-service',
      name: FE_SERVICE_CATEGORY,
      categoryName: FE_SERVICE_CATEGORY,
      isService: true,
      isActive: true,
    },
  ];
}

async function listCategories() {
  const { rows } = await pool.query(
    `SELECT
       category_name,
       standard_discount_min_pct,
       standard_discount_max_pct,
       discount_rule_source,
       is_active
     FROM categories
     ORDER BY category_name`
  );

  return rows.map(formatCategoryRow);
}

function createAppError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function formatCategoryRow(row) {
  const isActive = row.is_active !== false;
  return {
    ...row,
    is_active: isActive,
    isActive,
    name: row.category_name,
    categoryName: row.category_name,
    category: toFeDisplayCategory(row.category_name),
    isService: isServiceCategoryName(row.category_name),
    is_service: isServiceCategoryName(row.category_name),
  };
}

async function createCategory({
  categoryName,
  standardDiscountMinPct = 0,
  standardDiscountMaxPct = 15,
  discountRuleSource = 'admin_panel',
}) {
  const dup = await pool.query(
    `SELECT category_name FROM categories WHERE LOWER(category_name) = LOWER($1)`,
    [categoryName]
  );
  if (dup.rows.length > 0) {
    throw createAppError(
      409,
      'CATEGORY_ALREADY_EXISTS',
      `Kategori "${categoryName}" sudah terdaftar`
    );
  }

  const { rows } = await pool.query(
    `INSERT INTO categories (
       category_name,
       standard_discount_min_pct,
       standard_discount_max_pct,
       discount_rule_source,
       is_active
     ) VALUES ($1, $2, $3, $4, TRUE)
     RETURNING category_name, standard_discount_min_pct, standard_discount_max_pct, discount_rule_source, is_active`,
    [categoryName, standardDiscountMinPct, standardDiscountMaxPct, discountRuleSource]
  );

  return formatCategoryRow(rows[0]);
}

async function updateCategory(categoryName, updates) {
  const existing = await pool.query(
    `SELECT category_name, standard_discount_min_pct, standard_discount_max_pct, discount_rule_source, is_active
     FROM categories
     WHERE category_name = $1`,
    [categoryName]
  );
  if (existing.rows.length === 0) {
    throw createAppError(404, 'CATEGORY_NOT_FOUND', `Kategori "${categoryName}" tidak ditemukan`);
  }

  const current = existing.rows[0];
  const nextMin =
    updates.standardDiscountMinPct ?? Number(current.standard_discount_min_pct ?? 0);
  const nextMax =
    updates.standardDiscountMaxPct ?? Number(current.standard_discount_max_pct ?? 0);

  if (nextMin > nextMax) {
    throw createAppError(
      400,
      'VALIDATION_ERROR',
      'standardDiscountMinPct tidak boleh lebih besar dari standardDiscountMaxPct'
    );
  }

  const nextSource = updates.discountRuleSource ?? current.discount_rule_source;
  const nextActive = updates.isActive !== undefined ? updates.isActive : current.is_active !== false;
  const { rows } = await pool.query(
    `UPDATE categories
     SET standard_discount_min_pct = $2,
         standard_discount_max_pct = $3,
         discount_rule_source = $4,
         is_active = $5,
         updated_at = NOW()
     WHERE category_name = $1
     RETURNING category_name, standard_discount_min_pct, standard_discount_max_pct, discount_rule_source, is_active`,
    [categoryName, nextMin, nextMax, nextSource, nextActive]
  );

  return formatCategoryRow(rows[0]);
}

module.exports = {
  listCategories,
  listPosCategories,
  createCategory,
  updateCategory,
  SERVICE_CATEGORY_DB,
};
