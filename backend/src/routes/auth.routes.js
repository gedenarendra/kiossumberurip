'use strict';

const router = require('express').Router();

const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const {
  loginSchema,
  activeBranchSchema,
} = require('../validators/authValidator');
const authController = require('../controllers/authController');

router.post(
  '/login',
  validate({ body: loginSchema }),
  authController.login
);

router.post('/logout', authController.logout);

router.get('/me', requireAuth, authController.getMe);

router.patch(
  '/active-branch',
  requireAuth,
  validate({ body: activeBranchSchema }),
  authController.patchActiveBranch
);

module.exports = router;
