'use strict';

const transactionService = require('../services/transactionService');
const { success, error } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');
const { BRANCH_IDS, normalizeBranchId } = require('../utils/branchCompat');

function resolveBranchScope(user, queryBranchId, type = 'read') {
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
        message:
          type === 'write'
            ? 'Kasir hanya dapat transaksi di cabang yang diizinkan'
            : 'Kasir hanya dapat melihat transaksi cabang yang diizinkan',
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

function resolveBranchForTransaction(user, bodyBranchId) {
  const requested = normalizeBranchId(bodyBranchId);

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

    if (requested && requested !== effectiveBranch) {
      return {
        ok: false,
        status: 403,
        code: 'BRANCH_NOT_ALLOWED',
        message: 'Kasir hanya dapat transaksi di cabang yang diizinkan',
      };
    }

    return { ok: true, branchId: effectiveBranch };
  }

  const branchId =
    requested ||
    normalizeBranchId(user.activeBranchId) ||
    normalizeBranchId(user.branchId);

  if (!branchId) {
    return {
      ok: false,
      status: 400,
      code: 'BRANCH_REQUIRED',
      message: 'branchId wajib untuk admin jika cabang aktif belum dipilih',
    };
  }

  if (!BRANCH_IDS.has(branchId)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_BRANCH',
      message: 'branchId tidak valid',
    };
  }

  return { ok: true, branchId };
}

function receiptBranchScope(user) {
  if (user.role === 'cashier') {
    return (
      normalizeBranchId(user.activeBranchId) ||
      normalizeBranchId(user.branchId) ||
      null
    );
  }
  return null;
}

async function createTransaction(req, res, next) {
  try {
    const body = req.body;
    const scope = resolveBranchForTransaction(req.user, body.branchId);

    if (!scope.ok) {
      return error(res, {
        status: scope.status,
        code: scope.code,
        message: scope.message,
      });
    }

    const result = await transactionService.createTransaction({
      user: req.user,
      branchId: scope.branchId,
      customerType: body.customerType,
      customerId: body.customerId,
      items: body.items,
      paymentMethod: body.paymentMethod,
      paymentAmount: body.paymentAmount,
      discountReason: body.discountReason,
    });

    return success(res, result, {
      status: 201,
      meta: syntheticMeta({
        transactionId: result.transactionId,
        branchId: result.branchId,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function listTransactions(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const scope = resolveBranchScope(req.user, q.branchId, 'read');

    if (!scope.ok) {
      return error(res, {
        status: scope.status,
        code: scope.code,
        message: scope.message,
      });
    }

    const result = await transactionService.listTransactions({
      branchId: scope.branchId,
      dateFrom: q.dateFrom,
      dateTo: q.dateTo,
      customerId: q.customerId,
      search: q.search,
      limit: q.limit,
      offset: q.offset,
    });

    return success(res, result.items, {
      meta: syntheticMeta({
        total: result.total,
        count: result.items.length,
        branchId: scope.branchId,
        scope: scope.branchId ? 'single_branch' : 'all_branches',
        offset: q.offset,
        limit: q.limit,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

async function getTransaction(req, res, next) {
  try {
    const { transactionId } = req.params;
    const branchScope =
      req.user.role === 'cashier'
        ? normalizeBranchId(req.user.activeBranchId) ||
          normalizeBranchId(req.user.branchId) ||
          null
        : null;

    const detail = await transactionService.getTransactionById(transactionId, {
      branchScope,
      includeFinancials: req.user.role === 'admin',
    });

    return success(res, detail, {
      meta: syntheticMeta({ transactionId }),
    });
  } catch (err) {
    return next(err);
  }
}

async function getReceipt(req, res, next) {
  try {
    const { transactionId } = req.params;
    const branchScope = receiptBranchScope(req.user);

    const receipt = await transactionService.getReceipt(transactionId, {
      branchScope,
    });

    return success(res, receipt, {
      meta: syntheticMeta({ transactionId }),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createTransaction,
  listTransactions,
  getTransaction,
  getReceipt,
};
