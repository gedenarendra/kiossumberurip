'use strict';

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const pool = require('../db/pool');
const env = require('../config/env');
const {
  BRANCH_IDS,
  normalizeBranchId,
  branchCodeToNumeric,
  enrichBranchFields,
  resolveLockedBranchForUser,
} = require('../utils/branchCompat');

function buildTokenPayload(user) {
  const lockedBranchId = resolveLockedBranchForUser(user);
  const homeBranchId =
    lockedBranchId || normalizeBranchId(user.branch_id || user.branchId);
  const activeBranchId =
    lockedBranchId ||
    normalizeBranchId(user.active_branch_id || user.activeBranchId);

  return {
    sub: user.user_id,
    username: user.username,
    role: user.role,
    branchId: homeBranchId,
    activeBranchId,
  };
}

function signAccessToken(payload) {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function publicUser(row) {
  const lockedBranchId = resolveLockedBranchForUser(row);
  const homeBranchId = lockedBranchId || normalizeBranchId(row.branch_id);
  const activeBranchId =
    lockedBranchId || normalizeBranchId(row.active_branch_id);
  const homeNumeric = branchCodeToNumeric(homeBranchId);
  const activeNumeric = branchCodeToNumeric(activeBranchId);
  const homeFields = enrichBranchFields(homeBranchId);
  const activeFields = enrichBranchFields(activeBranchId);

  return {
    user_id: row.user_id,
    id: row.user_id,
    username: row.username,
    full_name: row.full_name,
    role: row.role,
    branch_id: homeBranchId,
    branchId: homeBranchId,
    branchNumericId: homeNumeric,
    defaultBranchId: homeNumeric,
    active_branch_id: activeBranchId,
    activeBranchId,
    activeBranchNumericId: activeNumeric,
    home_branch: homeFields,
    active_branch: activeFields,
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
  const normalized = normalizeBranchId(branchId);

  if (!normalized || !BRANCH_IDS.has(normalized)) {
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
    [normalized]
  );

  if (!rows[0]) {
    throw Object.assign(new Error('Cabang tidak ditemukan atau tidak aktif'), {
      status: 404,
      code: 'BRANCH_NOT_FOUND',
    });
  }

  return normalized;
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

  let user = rows[0];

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

  if (user.role !== 'admin') {
    const lockedBranchId = resolveLockedBranchForUser(user);
    if (!lockedBranchId) {
      throw Object.assign(
        new Error('Akun karyawan belum ditetapkan ke lokasi. Hubungi admin.'),
        {
          status: 403,
          code: 'EMPLOYEE_LOCATION_REQUIRED',
        }
      );
    }

    if (normalizeBranchId(user.active_branch_id) !== lockedBranchId) {
      const updated = await pool.query(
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
           active_branch_id,
           is_active`,
        [user.user_id, lockedBranchId]
      );
      if (updated.rows[0]) {
        user = updated.rows[0];
      }
    }
  }

  const token = signAccessToken(buildTokenPayload(user));

  return {
    token,
    user: publicUser(user),
  };
}

async function setActiveBranch(userId, branchId) {
  const normalizedBranchId = await assertBranchAllowed(branchId);

  const user = await fetchUserById(userId);

  if (!user || !user.is_active) {
    throw Object.assign(new Error('Pengguna tidak ditemukan'), {
      status: 404,
      code: 'USER_NOT_FOUND',
    });
  }

  if (user.role !== 'admin') {
    const lockedBranchId = resolveLockedBranchForUser(user);
    if (!lockedBranchId) {
      throw Object.assign(
        new Error('Akun karyawan belum ditetapkan ke lokasi. Hubungi admin.'),
        {
          status: 403,
          code: 'EMPLOYEE_LOCATION_REQUIRED',
        }
      );
    }

    if (lockedBranchId !== normalizedBranchId) {
      throw Object.assign(
        new Error('Karyawan hanya dapat mengakses lokasi yang ditugaskan'),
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
    [userId, normalizedBranchId]
  );

  const updated = rows[0];
  const token = signAccessToken(buildTokenPayload(updated));

  return {
    token,
    user: publicUser(updated),
    activeBranchId: normalizedBranchId,
    activeBranchNumericId: branchCodeToNumeric(normalizedBranchId),
    ...enrichBranchFields(normalizedBranchId),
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
