
'use strict';

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const pool = require('../db/pool');
const env = require('../config/env');

const BRANCH_IDS = new Set(['BR01', 'BR02', 'BR03']);

function buildTokenPayload(user) {
  const activeBranchId =
    user.active_branch_id ||
    user.activeBranchId ||
    null;

  return {
    sub: user.user_id,
    username: user.username,
    role: user.role,
    branchId: user.branch_id || null,
    activeBranchId,
  };
}

function signAccessToken(payload) {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function publicUser(row) {
  const activeBranchId = row.active_branch_id || null;

  return {
    user_id: row.user_id,
    username: row.username,
    full_name: row.full_name,
    role: row.role,
    branch_id: row.branch_id,
    branchId: row.branch_id,
    active_branch_id: activeBranchId,
    activeBranchId,
  };
}

async function fetchUserById(userId) {
  const { rows } = await pool.query(
    `SELECT
       user_id,
       username,
       full_name,
       role,
       branch_id,
       active_branch_id,
       is_active
     FROM users
     WHERE user_id = $1
     LIMIT 1`,
    [userId]
  );

  return rows[0] || null;
}

async function assertBranchAllowed(branchId) {
  if (!BRANCH_IDS.has(branchId)) {
    throw Object.assign(new Error('Cabang tidak valid'), {
      status: 400,
      code: 'INVALID_BRANCH',
    });
  }

  const { rows } = await pool.query(
    `SELECT branch_id
     FROM branches
     WHERE branch_id = $1 AND is_active = TRUE
     LIMIT 1`,
    [branchId]
  );

  if (!rows[0]) {
    throw Object.assign(new Error('Cabang tidak ditemukan atau tidak aktif'), {
      status: 404,
      code: 'BRANCH_NOT_FOUND',
    });
  }
}

async function login({ username, password }) {
  const { rows } = await pool.query(
    `SELECT
       user_id,
       username,
       password_hash,
       full_name,
       role,
       branch_id,
       active_branch_id,
       is_active
     FROM users
     WHERE username = $1
     LIMIT 1`,
    [username]
  );

  const user = rows[0];

  if (!user) {
    throw Object.assign(new Error('Username atau password salah'), {
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
  }

  const match = await bcrypt.compare(password, user.password_hash);

  if (!match) {
    throw Object.assign(new Error('Username atau password salah'), {
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
  }

  if (!user.is_active) {
    throw Object.assign(new Error('Akun tidak aktif'), {
      status: 403,
      code: 'ACCOUNT_DISABLED',
    });
  }

  const token = signAccessToken(buildTokenPayload(user));

  return {
    token,
    user: publicUser(user),
  };
}

async function setActiveBranch(userId, branchId) {
  await assertBranchAllowed(branchId);

  const user = await fetchUserById(userId);

  if (!user || !user.is_active) {
    throw Object.assign(new Error('Pengguna tidak ditemukan'), {
      status: 404,
      code: 'USER_NOT_FOUND',
    });
  }

  if (user.role === 'cashier') {
    if (!user.branch_id) {
      throw Object.assign(
        new Error('Akun kasir belum ditetapkan ke cabang. Hubungi admin.'),
        {
          status: 403,
          code: 'CASHIER_NO_HOME_BRANCH',
        }
      );
    }

    if (user.branch_id !== branchId) {
      throw Object.assign(
        new Error('Kasir hanya dapat memilih cabang yang ditugaskan'),
        {
          status: 403,
          code: 'BRANCH_NOT_ALLOWED',
        }
      );
    }
  }

  const { rows } = await pool.query(
    `UPDATE users
     SET active_branch_id = $2,
         updated_at = NOW()
     WHERE user_id = $1
     RETURNING
       user_id,
       username,
       full_name,
       role,
       branch_id,
       active_branch_id`,
    [userId, branchId]
  );

  const updated = rows[0];
  const token = signAccessToken(buildTokenPayload(updated));

  return {
    token,
    user: publicUser(updated),
    activeBranchId: branchId,
  };
}

async function getProfile(userId) {
  const user = await fetchUserById(userId);

  if (!user || !user.is_active) {
    throw Object.assign(new Error('Pengguna tidak ditemukan'), {
      status: 404,
      code: 'USER_NOT_FOUND',
    });
  }

  return publicUser(user);
}

module.exports = {
  login,
  setActiveBranch,
  getProfile,
};
