
'use strict';

const pool = require('../db/pool');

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

  return rows;
}

module.exports = { listCategories };
