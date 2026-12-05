'use strict';

const productService = require('../services/productService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function listProducts(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const { category, search } = q;
    const limit = q.limit ?? 100;
    const offset = q.offset ?? 0;

    const rows = await productService.listProducts({
      category,
      search,
      limit,
      offset,
    });

    return success(res, rows, {
      meta: syntheticMeta({ count: rows.length }),
    });
  } catch (error) {
    return next(error);
  }
}

async function listProductCosts(req, res, next) {
  try {
    const { limit, offset } = req.query;

    const rows = await productService.listProductCosts({
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
    });

    return success(res, rows, {
      meta: syntheticMeta({
        count: rows.length,
        restricted: 'owner_only',
      }),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listProducts,
  listProductCosts,
};
