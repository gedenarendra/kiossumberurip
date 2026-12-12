'use strict';

const Joi = require('joi');

const conversationIdParamSchema = Joi.object({
  conversationId: Joi.string().uuid().required(),
});

const createConversationBody = Joi.object({
  title: Joi.string().trim().max(150).allow('', null).optional(),
})
  .default({})
  .custom((value) => ({
    title: value?.title ? String(value.title).trim() : '',
  }));

const listConversationsQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(10),
});

const getMessagesQuery = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(50),
});

const branchIdOptional = Joi.string().trim().uppercase().pattern(/^BR\d{2}$/).allow(null).optional();

const sendMessageBody = Joi.object({
  message: Joi.string().trim().min(1).max(2000).required(),
  branchId: branchIdOptional,
  branch_id: branchIdOptional,
  allowedBranchIds: Joi.array().items(Joi.string().trim().uppercase().pattern(/^BR\d{2}$/)).min(1).max(10).optional(),
  allowed_branch_ids: Joi.array().items(Joi.string().trim().uppercase().pattern(/^BR\d{2}$/)).min(1).max(10).optional(),
  customerType: Joi.string()
    .trim()
    .lowercase()
    .valid('umum', 'rekanan', 'keluarga', 'pemerintah', 'pemerintahan', 'general', 'partner')
    .default('umum'),
  customer_type: Joi.string()
    .trim()
    .lowercase()
    .valid('umum', 'rekanan', 'keluarga', 'pemerintah', 'pemerintahan', 'general', 'partner')
    .optional(),
}).custom((value) => {
  const rawType = value.customerType || value.customer_type || 'umum';
  const normalizedType =
    rawType === 'pemerintahan'
      ? 'pemerintah'
      : rawType === 'general'
        ? 'umum'
        : rawType === 'partner'
          ? 'rekanan'
          : rawType;
  const branchId = value.branchId !== undefined ? value.branchId : value.branch_id;
  const allowedBranchIds = value.allowedBranchIds || value.allowed_branch_ids || null;
  return {
    message: value.message.trim(),
    customerType: normalizedType,
    ...(branchId !== undefined ? { branchId } : {}),
    ...(allowedBranchIds ? { allowedBranchIds } : {}),
  };
});

module.exports = {
  conversationIdParamSchema,
  createConversationBody,
  listConversationsQuery,
  getMessagesQuery,
  sendMessageBody,
};
