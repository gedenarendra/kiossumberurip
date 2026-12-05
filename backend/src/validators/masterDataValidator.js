'use strict';

const Joi = require('joi');

const limitField = Joi.number().integer().min(1).max(500).default(100);
const offsetField = Joi.number().integer().min(0).default(0);

const listWithSearchQuery = Joi.object({
  search: Joi.string().trim().max(100).optional(),
  limit: limitField,
  offset: offsetField,
});

const listCustomersQuery = Joi.object({
  search: Joi.string().trim().max(100).optional(),
  customerType: Joi.string()
    .valid('umum', 'rekanan', 'keluarga', 'pemerintah')
    .optional(),
  customer_type: Joi.string()
    .valid('umum', 'rekanan', 'keluarga', 'pemerintah')
    .optional(),
  limit: limitField,
  offset: offsetField,
});

const listProductsQuery = Joi.object({
  search: Joi.string().trim().max(100).optional(),
  category: Joi.string().trim().max(50).optional(),
  limit: limitField,
  offset: offsetField,
});

const listInventoryQuery = Joi.object({
  branchId: Joi.string().trim().valid('BR01', 'BR02', 'BR03').optional(),
  branch_id: Joi.string().trim().valid('BR01', 'BR02', 'BR03').optional(),
  productId: Joi.string().trim().max(10).optional(),
  product_id: Joi.string().trim().max(10).optional(),
  search: Joi.string().trim().max(100).optional(),
  lowStockOnly: Joi.boolean().default(false),
  low_stock_only: Joi.boolean().optional(),
  limit: limitField,
  offset: offsetField,
}).custom((value, helpers) => {
  const branchId = value.branchId || value.branch_id;
  const productId = value.productId || value.product_id;
  const lowStockOnly =
    value.lowStockOnly === true || value.low_stock_only === true;

  if (productId && value.search) {
    return helpers.error('any.invalid', {
      message: 'Gunakan productId atau search, tidak keduanya',
    });
  }

  return {
    ...value,
    branchId,
    productId,
    lowStockOnly,
  };
});

module.exports = {
  listWithSearchQuery,
  listCustomersQuery,
  listProductsQuery,
  listInventoryQuery,
};
