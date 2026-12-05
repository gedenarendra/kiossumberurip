'use strict';

const { Router } = require('express');

const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  listRestockDraftsQuery,
  createRestockDraftBody,
  fromRecommendationsBody,
  updateRestockDraftBody,
  draftIdParams,
} = require('../validators/restockDraftValidator');
const restockDraftController = require('../controllers/restockDraftController');

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get(
  '/',
  validate({ query: listRestockDraftsQuery }),
  restockDraftController.listDrafts
);

router.post(
  '/',
  validate({ body: createRestockDraftBody }),
  restockDraftController.createDraft
);

router.post(
  '/from-recommendations',
  validate({ body: fromRecommendationsBody }),
  restockDraftController.createFromRecommendations
);

router.patch(
  '/:draftId',
  validate({ params: draftIdParams, body: updateRestockDraftBody }),
  restockDraftController.updateDraft
);

router.delete(
  '/:draftId',
  validate({ params: draftIdParams }),
  restockDraftController.deleteDraft
);

module.exports = router;
