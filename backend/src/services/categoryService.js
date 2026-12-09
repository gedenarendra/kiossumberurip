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
       discount_rule_source
     FROM categories
     ORDER BY category_name`
  );

  return rows.map((row) => ({
    ...row,
    name: row.category_name,
    categoryName: row.category_name,
    category: toFeDisplayCategory(row.category_name),
    isService: isServiceCategoryName(row.category_name),
    is_service: isServiceCategoryName(row.category_name),
  }));
}

module.exports = {
  listCategories,
  listPosCategories,
  SERVICE_CATEGORY_DB,
};
