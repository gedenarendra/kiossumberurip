'use strict';

const pool = require('../db/pool');

async function getDiscountRules() {
  const [rules, limits] = await Promise.all([
    pool.query(
      `SELECT
         customer_type,
         mode,
         default_pct_of_limit,
         max_pct_of_limit,
         note,
         rule_status
       FROM discount_rules
       ORDER BY customer_type`
    ),
    pool.query(
      `SELECT
         category_name AS category,
         standard_discount_min_pct AS batas_standar_min_pct,
         standard_discount_max_pct AS batas_standar_maks_pct,
         discount_rule_source AS sumber_aturan
       FROM categories
       ORDER BY category_name`
    ),
  ]);

  return {
    by_customer_type: rules.rows,
    limit_by_category: limits.rows,
    data_source: 'synthetic',
  };
}

module.exports = { getDiscountRules };
