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
 * Normalisasi input cabang (BR0x atau 1–3 / "1"–"3") ke BR01|BR02|BR03.
 * @returns {string|null}
 */
function normalizeBranchId(raw) {
  if (raw === undefined || raw === null || raw === '') return null;

  const asString = String(raw).trim();
  if (BRANCH_IDS.has(asString)) return asString;

  const asNum = Number(asString);
  if (Number.isInteger(asNum) && BRANCH_NUMERIC_TO_CODE[asNum]) {
    return BRANCH_NUMERIC_TO_CODE[asNum];
  }

  return null;
}

function branchCodeToNumeric(branchId) {
  if (!branchId) return null;
  return BRANCH_CODE_TO_NUMERIC[branchId] ?? null;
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

function resolveEffectiveBranchForUser(user) {
  if (!user) return null;
  const active =
    user.activeBranchId || user.active_branch_id || null;
  const home = user.branchId || user.branch_id || null;
  return active || home || null;
}

module.exports = {
  BRANCH_IDS,
  BRANCH_NUMERIC_TO_CODE,
  BRANCH_CODE_TO_NUMERIC,
  normalizeBranchId,
  branchCodeToNumeric,
  enrichBranchFields,
  resolveEffectiveBranchForUser,
};
