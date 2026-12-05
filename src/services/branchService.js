
'use strict';

const pool = require('../db/pool');

async function listBranches() {
  const { rows } = await pool.query(
    `SELECT
       branch_id,
       branch_name,
       address,
       phone,
       is_active
     FROM branches
     WHERE is_active = TRUE
     ORDER BY branch_id`
  );

  return rows.map((row) => ({
    branchId: row.branch_id,
    branch_id: row.branch_id,
    branch_name: row.branch_name,
    address: row.address,
    phone: row.phone,
    is_active: row.is_active,
  }));
}

module.exports = { listBranches };
