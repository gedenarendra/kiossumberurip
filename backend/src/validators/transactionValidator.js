'use strict';

const Joi = require('joi');
const { branchIdOptional } = require('./branchSchema');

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

const createTransactionSchema = Joi.object({
  customerType: customerTypeField,
  customer_type: customerTypeField,
  customerId: Joi.string().trim().max(10).optional(),
  customer_id: Joi.string().trim().max(10).optional(),
  branchId: branchIdOptional,
  branch_id: branchIdOptional,
  items: Joi.array().items(cartItemSchema).min(1).max(200).required(),
  paymentMethod: Joi.string().valid('cash', 'qris', 'transfer').required(),
  payment_method: Joi.string().valid('cash', 'qris', 'transfer').optional(),
  paymentAmount: Joi.number().integer().min(0).required(),
  payment_amount: Joi.number().integer().min(0).optional(),
  discountReason: Joi.string().trim().max(100).optional(),
  discount_reason: Joi.string().trim().max(100).optional(),
}).custom((value) => ({
  customerType: value.customerType || value.customer_type,
  customerId: value.customerId || value.customer_id,
  branchId: value.branchId || value.branch_id,
  items: value.items,
  paymentMethod: value.paymentMethod || value.payment_method,
  paymentAmount: value.paymentAmount ?? value.payment_amount,
  discountReason: value.discountReason || value.discount_reason,
}));

const transactionIdParamSchema = Joi.object({
  transactionId: Joi.string().trim().max(30).required(),
});

const isoDateField = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .optional();

const listTransactionsQuery = Joi.object({
  branchId: branchIdOptional,
  branch_id: branchIdOptional,
  dateFrom: isoDateField,
  date_from: isoDateField,
  dateTo: isoDateField,
  date_to: isoDateField,
  customerId: Joi.string().trim().max(10).optional(),
  customer_id: Joi.string().trim().max(10).optional(),
  search: Joi.string().trim().max(30).optional(),
  limit: Joi.number().integer().min(1).max(200).default(50),
  offset: Joi.number().integer().min(0).default(0),
}).custom((value) => ({
  branchId: value.branchId || value.branch_id,
  dateFrom: value.dateFrom || value.date_from,
  dateTo: value.dateTo || value.date_to,
  customerId: value.customerId || value.customer_id,
  search: value.search,
  limit: value.limit,
  offset: value.offset,
}));

const cancelTransactionBody = Joi.object({
  reason: Joi.string().trim().max(100).allow('', null).optional(),
  cancelReason: Joi.string().trim().max(100).allow('', null).optional(),
})
  .default({ reason: null })
  .custom((value) => {
    const raw = value.reason || value.cancelReason || '';
    const trimmed = String(raw).trim();
    return {
      reason: trimmed || null,
    };
  });

module.exports = {
  createTransactionSchema,
  transactionIdParamSchema,
  listTransactionsQuery,
  cancelTransactionBody,
};
