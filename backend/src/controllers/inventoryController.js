'use strict';

const inventoryService = require('../services/inventoryService');
const { success, error } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

const BRANCH_IDS = new Set(['BR01', 'BR02', 'BR03']);

function resolveBranchScope(user, queryBranchId) {
  const branchFromQuery =
    queryBranchId !== undefined && queryBranchId !== null && queryBranchId !== ''
      ? queryBranchId
      : null;

  if (user.role === 'cashier') {
    const activeBranchId = user.activeBranchId || null;
    const homeBranchId = user.branchId || null;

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
      search: q.search,
      lowStockOnly: q.lowStockOnly,
      limit: q.limit,
      offset: q.offset,
    });

    return success(res, rows, {
      meta: syntheticMeta({
        count: rows.length,
        branchId: scope.branchId,
        scope: scope.branchId ? 'single_branch' : 'all_branches',
      }),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listInventory };
