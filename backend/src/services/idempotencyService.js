'use strict';

const pool = require('../db/pool');

function createDuplicateError() {
  const err = new Error('Permintaan dengan Idempotency-Key ini sedang diproses.');
  err.status = 409;
  err.code = 'DUPLICATE_REQUEST';
  return err;
}

/**
 * Menjalankan operasi mutasi secara idempoten berdasarkan (scope, userId, key).
 * Mengembalikan { status, body, replayed }.
 */
async function runIdempotent({ scope, userId, key, execute }) {
  const cleanKey = typeof key === 'string' ? key.trim() : '';
  if (!cleanKey || !userId) {
    const out = await execute();
    return { ...out, replayed: false };
  }

  // Bersihkan key yang sudah kedaluwarsa untuk user & key ini bila ada.
  await pool.query(
    `DELETE FROM idempotency_keys
     WHERE scope = $1 AND user_id = $2 AND idempotency_key = $3 AND expires_at < NOW()`,
    [scope, userId, cleanKey]
  );

  const claimRes = await pool.query(
    `INSERT INTO idempotency_keys (scope, user_id, idempotency_key, status)
     VALUES ($1, $2, $3, 'processing')
     ON CONFLICT (scope, user_id, idempotency_key) DO NOTHING
     RETURNING idempotency_key`,
    [scope, userId, cleanKey]
  );

  if (claimRes.rowCount === 0) {
    const existingRes = await pool.query(
      `SELECT status, response_status, response_body
       FROM idempotency_keys
       WHERE scope = $1 AND user_id = $2 AND idempotency_key = $3
       LIMIT 1`,
      [scope, userId, cleanKey]
    );

    const existing = existingRes.rows[0];
    if (existing?.status === 'completed' && existing.response_body) {
      return {
        status: existing.response_status || 200,
        body: existing.response_body,
        replayed: true,
      };
    }

    throw createDuplicateError();
  }

  try {
    const out = await execute();
    await pool.query(
      `UPDATE idempotency_keys
       SET status = 'completed', response_status = $4, response_body = $5::jsonb
       WHERE scope = $1 AND user_id = $2 AND idempotency_key = $3`,
      [scope, userId, cleanKey, out.status || 200, JSON.stringify(out.body)]
    );
    return { ...out, replayed: false };
  } catch (err) {
    await pool
      .query(
        `DELETE FROM idempotency_keys
         WHERE scope = $1 AND user_id = $2 AND idempotency_key = $3`,
        [scope, userId, cleanKey]
      )
      .catch(() => {});
    throw err;
  }
}

module.exports = { runIdempotent };
