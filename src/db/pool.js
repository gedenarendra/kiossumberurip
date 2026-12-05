
'use strict';

const { Pool } = require('pg');
const env = require('../config/env');

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
});

// Pemeriksaan koneksi database saat startup.
pool.query('SELECT 1').catch((error) => {
  console.error(
    'FATAL: tidak bisa konek ke database:',
    error.message
  );

  process.exit(1);
});

module.exports = pool;
