'use strict';

const Joi = require('joi');
const { branchIdRequired } = require('./branchSchema');

const productIdField = Joi.string().trim().max(10).required();

const internalPriceQuery = Joi.object({
  product_id: productIdField,
});

const internalStockQuery = Joi.object({
  product_id: productIdField,
  branch_id: branchIdRequired,
});

const internalDiscountQuery = Joi.object({
  product_id: productIdField,
  customer_type: Joi.string()
    .trim()
    .lowercase()
    .valid('umum', 'rekanan', 'keluarga', 'pemerintah', 'pemerintahan', 'general', 'partner')
    .default('umum'),
});

const internalCatalogQuery = Joi.object({
  updated_since: Joi.date().iso().optional(),
});

module.exports = {
  internalPriceQuery,
  internalStockQuery,
  internalDiscountQuery,
  internalCatalogQuery,
};
