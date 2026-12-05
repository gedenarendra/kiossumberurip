'use strict';

const Joi = require('joi');

const customerTypeField = Joi.string()
  .valid(
    'umum',
    'rekanan',
    'keluarga',
    'pemerintah',
    'general',
    'partner'
  )
  .optional();

const cartItemSchema = Joi.object({
  productId: Joi.string().trim().max(10).required(),
  product_id: Joi.string().trim().max(10).optional(),
  quantity: Joi.number().integer().min(1).max(999).required(),
  requestedDiscountPct: Joi.number().min(0).max(100).optional(),
  requested_discount_pct: Joi.number().min(0).max(100).optional(),
})
  .custom((value) => ({
    productId: value.productId || value.product_id,
    quantity: value.quantity,
    requestedDiscountPct:
      value.requestedDiscountPct ?? value.requested_discount_pct,
  }));

const calculateDiscountSchema = Joi.object({
  customerType: customerTypeField,
  customer_type: customerTypeField,
  customerId: Joi.string().trim().max(10).optional(),
  customer_id: Joi.string().trim().max(10).optional(),
  items: Joi.array().items(cartItemSchema).min(1).max(200).required(),
}).custom((value) => ({
  customerType: value.customerType || value.customer_type,
  customerId: value.customerId || value.customer_id,
  items: value.items,
}));

module.exports = { calculateDiscountSchema };
