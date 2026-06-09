const router = require('express').Router();
const { body } = require('express-validator');
const ctrl = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/error');

router.use(authenticate, authorize('admin'));

router.get('/', ctrl.listUsers);
router.get('/:id', ctrl.getUser);
router.post('/',
  body('name').trim().notEmpty(),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }),
  body('role').isIn(['admin', 'coordinator', 'lecturer']),
  validate,
  ctrl.createUser
);
router.patch('/:id', ctrl.updateUser);
router.patch('/:id/deactivate', ctrl.deactivateUser);
router.delete('/:id', ctrl.deleteUser);

module.exports = router;
