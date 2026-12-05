'use strict';

const transactionService = require('../services/transactionService');
const { success, error } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

const BRANCH_IDS = new Set(['BR01', 'BR02', 'BR03']);

function resolveBranchForTransaction(user, bodyBranchId) {
  const requested =
    bodyBranchId !== undefined && bodyBranchId !== null && bodyBranchId !== ''
      ? bodyBranchId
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

  const branchId = requested || user.activeBranchId || user.branchId;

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
    return user.activeBranchId || user.branchId || null;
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

module.exports = { createTransaction, getReceipt };
