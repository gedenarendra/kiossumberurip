'use strict';

const conversationService = require('../services/conversationService');
const { success } = require('../utils/response');
const { syntheticMeta } = require('../utils/syntheticMeta');

async function createConversation(req, res, next) {
  try {
    const data = await conversationService.createConversation(req.user, req.body);
    return success(res, data, { status: 201 });
  } catch (error) {
    return next(error);
  }
}

async function listConversations(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const { conversations, pagination } = await conversationService.listConversations(
      req.user,
      { page: q.page, limit: q.limit }
    );
    return success(res, conversations, {
      meta: { pagination },
    });
  } catch (error) {
    return next(error);
  }
}

async function getMessages(req, res, next) {
  try {
    const q = req.validatedQuery || req.query;
    const data = await conversationService.getMessages(
      req.user,
      req.params.conversationId,
      { limit: q.limit }
    );
    return success(res, data);
  } catch (error) {
    return next(error);
  }
}

async function sendMessage(req, res, next) {
  try {
    const idempotencyKey = req.get('idempotency-key') || null;
    const data = await conversationService.sendMessage(
      req.user,
      req.params.conversationId,
      {
        message: req.body.message,
        customerType: req.body.customerType,
        branchId: req.body.branchId,
        allowedBranchIds: req.body.allowedBranchIds,
        idempotencyKey,
      }
    );
    return success(res, data, {
      meta: syntheticMeta({ conversationId: data.conversationId }),
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteConversation(req, res, next) {
  try {
    const data = await conversationService.deleteConversation(
      req.user,
      req.params.conversationId
    );
    return success(res, data);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createConversation,
  listConversations,
  getMessages,
  sendMessage,
  deleteConversation,
};
