'use strict';

const dashboardService = require('../services/dashboardService');
const { normalizeBranchId } = require('../utils/branchCompat');
const { success } = require('../utils/response');

async function getSummary(req, res, next) {
  try {
    const payload = await dashboardService.getDashboardSummary();

    return success(res, payload, {
      meta: {
        data_source: 'database',
        periode: payload.meta?.periode,
        tanggal_data_stok: payload.meta?.tanggal_data_stok,
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function getRestockRecommendations(req, res, next) {
  try {
    const branchId = normalizeBranchId(
      req.query.branch_id || req.query.branchId
    );

    const rows = await dashboardService.getRestockRecommendations({
      branchId,
    });

    return success(res, rows, {
      meta: {
        data_source: 'database',
        filter_branch_id: branchId || null,
        count: rows.length,
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function getDemandForecast(req, res, next) {
  try {
    const rows = await dashboardService.getDemandForecast();

    return success(res, rows, {
      meta: {
        data_source: 'database',
        count: rows.length,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getSummary,
  getRestockRecommendations,
  getDemandForecast,
};
