'use strict';

const inventoryService = require('../services/inventoryService');
const { success, error } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');
const {
  BRANCH_IDS,
  normalizeBranchId,
  enrichBranchFields,
} = require('../utils/branchCompat');

function resolveBranchScope(user, queryBranchId) {
  const branchFromQuery = normalizeBranchId(queryBranchId);

  if (user.role === 'cashier') {
    const activeBranchId = normalizeBranchId(user.activeBranchId);
    const homeBranchId = normalizeBranchId(user.branchId);

    if (!activeBranchId && !homeBranchId) {
      return {
        ok: false,
        status: 428,
        code: 'ACTIVE_BRANCH_REQUIRED',
        message:
          'Cabang aktif belum dipilih. Gunakan PATCH /api/v1/auth/active-branch',
      };
    }

    const effectiveBranch = activeBranchId || homeBranchId;

    if (branchFromQuery && branchFromQuery !== effectiveBranch) {
      return {
        ok: false,
        status: 403,
        code: 'BRANCH_NOT_ALLOWED',
        message: 'Kasir hanya dapat melihat inventori cabang yang diizinkan',
      };
    }

    return { ok: true, branchId: effectiveBranch };
  }

  if (branchFromQuery) {
    if (!BRANCH_IDS.has(branchFromQuery)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_BRANCH',
        message: 'branchId tidak valid',
      };
    }
    return { ok: true, branchId: branchFromQuery };
  }

  return { ok: true, branchId: null };
}

async function listInventory(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const scope = resolveBranchScope(req.user, q.branchId);

    if (!scope.ok) {
      return error(res, {
        status: scope.status,
        code: scope.code,
        message: scope.message,
      });
    }

    const rows = await inventoryService.listInventory({
      branchId: scope.branchId,
      productId: q.productId,
      category: q.category,
      search: q.search,
      lowStockOnly: q.lowStockOnly,
      limit: q.limit,
      offset: q.offset,
    });

    const branchMeta = scope.branchId
      ? enrichBranchFields(scope.branchId)
      : { branchId: null, branchNumericId: null };

    return success(res, rows, {
      meta: syntheticMeta({
        count: rows.length,
        branchId: branchMeta.branchId,
        branchNumericId: branchMeta.branchNumericId,
        scope: scope.branchId ? 'single_branch' : 'all_branches',
      }),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listInventory };
