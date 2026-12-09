'use strict';

const Joi = require('joi');
const { branchIdInput, branchIdOptional } = require('./branchSchema');

const productIdField = Joi.string().trim().max(10);
const listDraftStatusField = Joi.string()
  .valid('draft', 'approved', 'rejected', 'ordered', 'received');
const draftStatusField = Joi.string()
  .valid('draft', 'approved', 'rejected', 'ordered');

const limitField = Joi.number().integer().min(1).max(500).default(100);
const offsetField = Joi.number().integer().min(0).default(0);

const listRestockDraftsQuery = Joi.object({
  branchId: branchIdOptional,
  branch_id: branchIdOptional,
  status: listDraftStatusField.optional(),
  limit: limitField,
  offset: offsetField,
}).custom((value) => ({
  ...value,
  branchId: value.branchId || value.branch_id,
}));

const createRestockDraftBody = Joi.object({
  branchId: branchIdInput.optional(),
  branch_id: branchIdInput.optional(),
  productId: productIdField.required(),
  product_id: productIdField.optional(),
  proposedQty: Joi.number().integer().min(1).max(99999).required(),
  proposed_qty: Joi.number().integer().min(1).max(99999).optional(),
})
  .or('branchId', 'branch_id')
  .custom((value) => ({
    branchId: value.branchId || value.branch_id,
    productId: value.productId || value.product_id,
    proposedQty: value.proposedQty ?? value.proposed_qty,
  }));

const fromRecommendationsBody = Joi.object({
  branchId: branchIdInput.optional(),
  branch_id: branchIdInput.optional(),
  statusRestock: Joi.array()
    .items(Joi.string().trim().max(50))
    .min(1)
    .optional(),
  status_restock: Joi.array()
    .items(Joi.string().trim().max(50))
    .min(1)
    .optional(),
  skipExisting: Joi.boolean().default(true),
  skip_existing: Joi.boolean().optional(),
})
  .or('branchId', 'branch_id')
  .custom((value) => ({
    branchId: value.branchId || value.branch_id,
    statusRestock: value.statusRestock || value.status_restock,
    skipExisting:
      value.skipExisting !== false && value.skip_existing !== false,
  }));

const updateRestockDraftBody = Joi.object({
  proposedQty: Joi.number().integer().min(1).max(99999).optional(),
  proposed_qty: Joi.number().integer().min(1).max(99999).optional(),
  status: draftStatusField.optional(),
})
  .or('proposedQty', 'proposed_qty', 'status')
  .custom((value) => ({
    proposedQty: value.proposedQty ?? value.proposed_qty,
    status: value.status,
  }));

const draftIdParams = Joi.object({
  draftId: Joi.number().integer().min(1).required(),
});

const receiveRestockDraftBody = Joi.object({
  receivedQty: Joi.number().integer().min(1).max(99999).allow(null).optional(),
  received_qty: Joi.number().integer().min(1).max(99999).allow(null).optional(),
  note: Joi.string().trim().max(30).allow('', null).optional(),
})
  .default({ receivedQty: null, note: null })
  .custom((value) => {
    const qty = value.receivedQty ?? value.received_qty ?? null;
    const rawNote = value.note ? String(value.note).trim() : '';
    return {
      receivedQty: qty !== null ? Number(qty) : null,
      note: rawNote || null,
    };
  });

module.exports = {
  listRestockDraftsQuery,
  createRestockDraftBody,
  fromRecommendationsBody,
  updateRestockDraftBody,
  draftIdParams,
  receiveRestockDraftBody,
};
