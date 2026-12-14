'use strict';

/** Id cabang mock FE (numerik) ↔ kode operasional DB. */
const BRANCH_NUMERIC_TO_CODE = Object.freeze({
  1: 'BR01',
  2: 'BR02',
  3: 'BR03',
});

const BRANCH_CODE_TO_NUMERIC = Object.freeze({
  BR01: 1,
  BR02: 2,
  BR03: 3,
});

const BRANCH_IDS = new Set(['BR01', 'BR02', 'BR03']);

/**
 * Normalisasi input cabang (BR0x atau 1, 2, 3, ... / "1", "2", ...) ke BR0x.
 * @returns {string|null}
 */
function normalizeBranchId(raw) {
  if (raw === undefined || raw === null || raw === '') return null;

  const asString = String(raw).trim();
  if (/^BR\d{2,8}$/i.test(asString)) {
    return asString.toUpperCase();
  }

  const asNum = Number(asString);
  if (Number.isInteger(asNum) && asNum >= 1 && asNum <= 99999999) {
    if (BRANCH_NUMERIC_TO_CODE[asNum]) {
      return BRANCH_NUMERIC_TO_CODE[asNum];
    }
    return `BR${String(asNum).padStart(2, '0')}`;
  }

  return null;
}

function branchCodeToNumeric(branchId) {
  if (!branchId) return null;
  if (BRANCH_CODE_TO_NUMERIC[branchId] !== undefined) {
    return BRANCH_CODE_TO_NUMERIC[branchId];
  }
  const match = /^BR(\d+)$/i.exec(String(branchId));
  return match ? Number(match[1]) : null;
}

/** Field ganda untuk respons API (mock + operasional). */
function enrichBranchFields(branchId) {
  const normalized = branchId ? normalizeBranchId(branchId) : null;
  const branchNumericId = branchCodeToNumeric(normalized);

  return {
    branch_id: normalized,
    branchId: normalized,
    branchNumericId,
    defaultBranchId: branchNumericId,
  };
}

function resolveLockedBranchForUser(user) {
  if (!user || user.role === 'admin') return null;
  return normalizeBranchId(user.branchId || user.branch_id);
}

function resolveEffectiveBranchForUser(user) {
  if (!user) return null;
  const locked = resolveLockedBranchForUser(user);
  if (locked) return locked;

  const active =
    user.activeBranchId || user.active_branch_id || null;
  const home = user.branchId || user.branch_id || null;
  return normalizeBranchId(active) || normalizeBranchId(home) || null;
}

function resolveBranchScopeForUser(
  user,
  requestedBranchId,
  { requireForAdmin = false, write = false } = {}
) {
  const requested = normalizeBranchId(requestedBranchId);

  if (user.role !== 'admin') {
    const lockedBranch = resolveLockedBranchForUser(user);
    if (!lockedBranch) {
      return {
        ok: false,
        status: 403,
        code: 'EMPLOYEE_LOCATION_REQUIRED',
        message: 'Akun karyawan belum ditetapkan ke lokasi. Hubungi admin.',
      };
    }

    if (
      requestedBranchId !== undefined &&
      requestedBranchId !== null &&
      String(requestedBranchId).trim() !== '' &&
      requested !== lockedBranch
    ) {
      return {
        ok: false,
        status: 403,
        code: 'BRANCH_NOT_ALLOWED',
        message: write
          ? 'Karyawan hanya dapat melakukan transaksi di lokasi yang ditugaskan'
          : 'Karyawan hanya dapat mengakses data lokasi yang ditugaskan',
      };
    }

    return { ok: true, branchId: lockedBranch };
  }

  if (
    requestedBranchId !== undefined &&
    requestedBranchId !== null &&
    String(requestedBranchId).trim() !== ''
  ) {
    if (!requested || !BRANCH_IDS.has(requested)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_BRANCH',
        message: 'branchId tidak valid',
      };
    }
    return { ok: true, branchId: requested };
  }

  if (requireForAdmin) {
    const fallback =
      normalizeBranchId(user.activeBranchId || user.active_branch_id) ||
      normalizeBranchId(user.branchId || user.branch_id);
    if (!fallback) {
      return {
        ok: false,
        status: 428,
        code: 'ACTIVE_BRANCH_REQUIRED',
        message: 'Cabang aktif belum dipilih. Pilih cabang atau kirim header X-Branch-Id.',
      };
    }
    return { ok: true, branchId: fallback };
  }

  return { ok: true, branchId: null };
}

module.exports = {
  BRANCH_IDS,
  BRANCH_NUMERIC_TO_CODE,
  BRANCH_CODE_TO_NUMERIC,
  normalizeBranchId,
  branchCodeToNumeric,
  enrichBranchFields,
  resolveLockedBranchForUser,
  resolveEffectiveBranchForUser,
  resolveBranchScopeForUser,
};
