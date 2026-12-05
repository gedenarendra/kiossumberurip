'use strict';

const discountCalculateService = require('../services/discountCalculateService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function calculateDiscounts(req, res, next) {
  try {
    const body = req.body;

    const result = await discountCalculateService.calculateDiscounts({
      customerType: body.customerType,
      customerId: body.customerId,
      items: body.items,
    });

    return success(res, result, {
      meta: syntheticMeta({
        customerType: result.customerType,
        itemCount: result.items.length,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { calculateDiscounts };
