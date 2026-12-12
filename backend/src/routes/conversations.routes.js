'use strict';

const { Router } = require('express');

const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  conversationIdParamSchema,
  createConversationBody,
  listConversationsQuery,
  getMessagesQuery,
  sendMessageBody,
} = require('../validators/conversationValidator');
const conversationController = require('../controllers/conversationController');

const router = Router();

router.use(requireAuth, requireRole('admin', 'cashier'));

router.post(
  '/',
  validate({ body: createConversationBody }),
  conversationController.createConversation
);

router.get(
  '/',
  validate({ query: listConversationsQuery }),
  conversationController.listConversations
);

router.get(
  '/:conversationId/messages',
  validate({ params: conversationIdParamSchema, query: getMessagesQuery }),
  conversationController.getMessages
);

router.post(
  '/:conversationId/messages',
  validate({ params: conversationIdParamSchema, body: sendMessageBody }),
  conversationController.sendMessage
);

router.delete(
  '/:conversationId',
  validate({ params: conversationIdParamSchema }),
  conversationController.deleteConversation
);

module.exports = router;
