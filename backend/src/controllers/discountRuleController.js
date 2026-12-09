'use strict';

const discountRuleService = require('../services/discountRuleService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function getDiscountRules(req, res, next) {
  try {
    const data = await discountRuleService.getDiscountRules();

    return success(res, data, {
      meta: syntheticMeta(),
    });
  } catch (error) {
    return next(error);
  }
}

async function updateDiscountRules(req, res, next) {
  try {
    const data = await discountRuleService.updateDiscountRules(req.body);

    return success(res, data, {
      meta: syntheticMeta(),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getDiscountRules, updateDiscountRules };
