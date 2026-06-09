const router = require('express').Router();
const { body } = require('express-validator');
const ctrl = require('../controllers/authController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/error');

const passwordRules = body('password')
  .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
  .matches(/[A-Z]/).withMessage('Must contain an uppercase letter')
  .matches(/[0-9]/).withMessage('Must contain a number');

router.post('/register',
  body('name').trim().notEmpty(),
  body('email').isEmail().normalizeEmail(),
  passwordRules,
  validate,
  ctrl.register
);

router.post('/login',
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  validate,
  ctrl.login
);

router.post('/logout', authenticate, ctrl.logout);
router.get('/me', authenticate, ctrl.me);

router.post('/forgot-password',
  body('email').isEmail().normalizeEmail(),
  validate,
  ctrl.forgotPassword
);

router.post('/reset-password',
  body('id').notEmpty(),
  body('token').notEmpty(),
  passwordRules,
  validate,
  ctrl.resetPassword
);

// MFA — admin only
router.post('/setup-mfa', authenticate, authorize('admin'), ctrl.setupMfa);
router.post('/confirm-mfa', authenticate, authorize('admin'), ctrl.confirmMfa);

module.exports = router;
