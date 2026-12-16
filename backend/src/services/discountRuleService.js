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
    by_customer_type: rules.rows.map((row) => ({
      ...row,
      default_pct_of_limit: Number(row.default_pct_of_limit ?? 0),
      max_pct_of_limit: Number(row.max_pct_of_limit ?? 0),
    })),
    limit_by_category: limits.rows.map((row) => ({
      ...row,
      batas_standar_min_pct: Number(row.batas_standar_min_pct ?? 0),
      batas_standar_maks_pct: Number(row.batas_standar_maks_pct ?? 0),
    })),
    data_source: 'synthetic',
  };
}

/**
 * Perbarui aturan diskon per tipe pelanggan di tabel discount_rules.
 * Catatan pemetaan FE -> DB: `partsPercent`/`servicePercent` dari frontend dipetakan ke
 * `default_pct_of_limit` pada baris `discount_rules` tanpa mengubah batas kategori di `categories`.
 */
async function updateDiscountRules({ isActive, rules = [] } = {}) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (isActive !== undefined && rules.length === 0) {
      await client.query(
        `UPDATE discount_rules
         SET rule_status = $1,
             updated_at = NOW()`,
        [isActive ? 'active' : 'inactive']
      );
    }

    for (const rule of rules) {
      const sets = ['updated_at = NOW()'];
      const params = [rule.customerType];

      if (rule.mode !== undefined) {
        params.push(rule.mode);
        sets.push(`mode = $${params.length}`);
      }
      if (rule.defaultPctOfLimit !== undefined) {
        params.push(rule.defaultPctOfLimit);
        sets.push(`default_pct_of_limit = $${params.length}`);
      }
      if (rule.maxPctOfLimit !== undefined) {
        params.push(rule.maxPctOfLimit);
        sets.push(`max_pct_of_limit = $${params.length}`);
      }
      if (rule.ruleStatus !== undefined) {
        params.push(rule.ruleStatus);
        sets.push(`rule_status = $${params.length}`);
      } else if (isActive !== undefined) {
        params.push(isActive ? 'active' : 'inactive');
        sets.push(`rule_status = $${params.length}`);
      }
      if (rule.note !== undefined) {
        params.push(rule.note);
        sets.push(`note = $${params.length}`);
      }

      await client.query(
        `UPDATE discount_rules
         SET ${sets.join(', ')}
         WHERE customer_type = $1`,
        params
      );
    }

    if (isActive !== undefined && rules.length > 0) {
      await client.query(
        `UPDATE discount_rules
         SET rule_status = $1,
             updated_at = NOW()`,
        [isActive ? 'active' : 'inactive']
      );
    }

    await client.query('COMMIT');
    return getDiscountRules();
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { getDiscountRules, updateDiscountRules };
