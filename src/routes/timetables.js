const router = require('express').Router();
const { body } = require('express-validator');
const ctrl        = require('../controllers/timetableController');
const { exportTimetable } = require('../services/exportService');
const { auditById }       = require('../services/conflictChecker');
const { authenticate, authorize } = require('../middleware/auth');
const { validate }                = require('../middleware/error');

router.use(authenticate);

// Generation
router.post('/generate',
  authorize('admin', 'coordinator'),
  body('sessionId').notEmpty().withMessage('sessionId is required'),
  validate,
  ctrl.generate
);

// CRUD
router.get('/',              ctrl.listTimetables);
router.get('/:id',           ctrl.getTimetable);
router.get('/:id/report',    ctrl.report);

// Manual entry edit
router.patch('/:id/entries/:entryIndex',
  authorize('admin', 'coordinator'),
  ctrl.updateEntry
);

// Publish & Delete
router.patch('/:id/publish', authorize('admin'), ctrl.publishTimetable);
router.delete('/:id',        authorize('admin'), ctrl.deleteTimetable);

// Export  GET /api/timetables/:id/export?format=csv|html|txt
router.get('/:id/export', exportTimetable);

// Conflict audit  GET /api/timetables/:id/conflicts
router.get('/:id/conflicts', async (req, res, next) => {
  try {
    const result = await auditById(req.params.id);
    res.json(result);
  } catch (err) { next(err); }
});

module.exports = router;
