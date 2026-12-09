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

const dbCustomerTypeField = Joi.string().valid(
  'umum',
  'rekanan',
  'keluarga',
  'pemerintah',
  'pemerintahan'
);

const discountRuleItemSchema = Joi.object({
  customerType: dbCustomerTypeField.optional(),
  customer_type: dbCustomerTypeField.optional(),
  mode: Joi.string().valid('negosiasi', 'otomatis').optional(),
  defaultPctOfLimit: Joi.number().integer().min(0).max(100).optional(),
  default_pct_of_limit: Joi.number().integer().min(0).max(100).optional(),
  maxPctOfLimit: Joi.number().integer().min(0).max(100).optional(),
  max_pct_of_limit: Joi.number().integer().min(0).max(100).optional(),
  ruleStatus: Joi.string().valid('active', 'inactive').optional(),
  rule_status: Joi.string().valid('active', 'inactive').optional(),
  note: Joi.string().trim().max(255).allow('', null).optional(),
}).custom((value, helpers) => {
  const rawType = value.customerType || value.customer_type;
  if (!rawType) {
    return helpers.message('customerType wajib diisi pada setiap rule');
  }
  const customerType = rawType === 'pemerintahan' ? 'pemerintah' : rawType;
  return {
    customerType,
    mode: value.mode,
    defaultPctOfLimit: value.defaultPctOfLimit ?? value.default_pct_of_limit,
    maxPctOfLimit: value.maxPctOfLimit ?? value.max_pct_of_limit,
    ruleStatus: value.ruleStatus || value.rule_status,
    note: value.note !== undefined ? (value.note ? value.note.trim() : null) : undefined,
  };
});

const rateEntrySchema = Joi.object({
  partsPercent: Joi.number().min(0).max(100).required(),
  servicePercent: Joi.number().min(0).max(100).required(),
});

const updateDiscountRulesSchema = Joi.object({
  isActive: Joi.boolean().optional(),
  ratesByType: Joi.object()
    .pattern(dbCustomerTypeField, rateEntrySchema)
    .optional(),
  rules: Joi.array().items(discountRuleItemSchema).min(1).optional(),
})
  .or('isActive', 'ratesByType', 'rules')
  .custom((value) => {
    if (Array.isArray(value.rules)) {
      return {
        isActive: value.isActive,
        rules: value.rules,
      };
    }

    const rules = [];
    if (value.ratesByType) {
      for (const [rawType, entry] of Object.entries(value.ratesByType)) {
        const customerType = rawType === 'pemerintahan' ? 'pemerintah' : rawType;
        const pct = Math.round(
          Math.max(Number(entry.partsPercent ?? 0), Number(entry.servicePercent ?? 0))
        );
        rules.push({
          customerType,
          defaultPctOfLimit: Math.min(100, Math.max(0, pct)),
          ruleStatus:
            value.isActive === undefined
              ? undefined
              : value.isActive
                ? 'active'
                : 'inactive',
        });
      }
    }

    return {
      isActive: value.isActive,
      rules,
    };
  });

module.exports = { calculateDiscountSchema, updateDiscountRulesSchema };
