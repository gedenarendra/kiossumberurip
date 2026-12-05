'use strict';

const fs = require('fs');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const pool = require('../src/db/pool');

async function main() {
  const rel = process.argv[2];

  if (!rel) {
    console.error('Usage: node scripts/run-sql-file.js <path-to-sql>');
    process.exit(1);
  }

  const file = path.isAbsolute(rel)
    ? rel
    : path.join(__dirname, '..', rel);

  const sql = fs.readFileSync(file, 'utf8');

  await pool.query(sql);
  console.log(`OK: ${rel}`);
  await pool.end();
}

main().catch((err) => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
