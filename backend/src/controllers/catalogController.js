'use strict';

const catalogService = require('../services/catalogService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function getBootstrap(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;

    const payload = await catalogService.getCatalogBootstrap(req.user, {
      productLimit: q.productLimit,
      inventoryLimit: q.inventoryLimit,
      includeInventory: q.includeInventory !== false,
      includeInactive: req.user?.role === 'admin' && Boolean(q.includeInactive),
    });

    return success(res, payload, {
      meta: syntheticMeta({
        bootstrap: true,
        productCount: payload.products.length,
        serviceCount: payload.services.length,
        inventoryCount: payload.inventory.length,
        activeBranchId: payload.activeBranch.effectiveBranchId,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getBootstrap };
