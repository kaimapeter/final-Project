const router = require('express').Router();
const { AuditLog } = require('../models/Timetable');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate, authorize('admin'));

router.get('/', async (req, res, next) => {
  try {
    const { limit = 100, skip = 0, action, userId } = req.query;
    const filter = {};
    if (action) filter.action = new RegExp(action, 'i');
    if (userId) filter.user = userId;

    const logs = await AuditLog.find(filter)
      .populate('user', 'name email role')
      .sort({ createdAt: -1 })
      .skip(Number(skip))
      .limit(Math.min(Number(limit), 500));

    const total = await AuditLog.countDocuments(filter);
    res.json({ total, logs });
  } catch (err) { next(err); }
});

module.exports = router;
