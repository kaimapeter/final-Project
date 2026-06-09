const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const {
  departmentCtrl, venueCtrl, timeSlotCtrl, sessionCtrl,
  studentGroupCtrl, lecturerCtrl, courseCtrl,
  updateMyAvailability, getMyProfile,
} = require('../controllers/entityController');

router.use(authenticate);

// ── Departments ──────────────────────────────────────────────────────────────
router.get('/departments',              departmentCtrl.list);
router.get('/departments/:id',          departmentCtrl.get);
router.post('/departments',             authorize('admin'), departmentCtrl.create);
router.patch('/departments/:id',        authorize('admin'), departmentCtrl.update);
router.delete('/departments/:id',       authorize('admin'), departmentCtrl.remove);

// ── Lecturers ────────────────────────────────────────────────────────────────
router.get('/lecturers/me',             authorize('lecturer'), getMyProfile);
router.patch('/lecturers/me/availability', authorize('lecturer'), updateMyAvailability);
router.get('/lecturers',                lecturerCtrl.list);
router.get('/lecturers/:id',            lecturerCtrl.get);
router.post('/lecturers',               authorize('admin', 'coordinator'), lecturerCtrl.create);
router.patch('/lecturers/:id',          authorize('admin', 'coordinator'), lecturerCtrl.update);
router.delete('/lecturers/:id',         authorize('admin'), lecturerCtrl.remove);

// ── Courses ──────────────────────────────────────────────────────────────────
router.get('/courses',                  courseCtrl.list);
router.get('/courses/:id',              courseCtrl.get);
router.post('/courses',                 authorize('admin', 'coordinator'), courseCtrl.create);
router.patch('/courses/:id',            authorize('admin', 'coordinator'), courseCtrl.update);
router.delete('/courses/:id',           authorize('admin'), courseCtrl.remove);

// ── Venues ───────────────────────────────────────────────────────────────────
router.get('/venues',                   venueCtrl.list);
router.get('/venues/:id',               venueCtrl.get);
router.post('/venues',                  authorize('admin'), venueCtrl.create);
router.patch('/venues/:id',             authorize('admin'), venueCtrl.update);
router.delete('/venues/:id',            authorize('admin'), venueCtrl.remove);

// ── Time Slots ───────────────────────────────────────────────────────────────
router.get('/timeslots',                timeSlotCtrl.list);
router.get('/timeslots/:id',            timeSlotCtrl.get);
router.post('/timeslots',               authorize('admin'), timeSlotCtrl.create);
router.patch('/timeslots/:id',          authorize('admin'), timeSlotCtrl.update);
router.delete('/timeslots/:id',         authorize('admin'), timeSlotCtrl.remove);

// ── Student Groups ───────────────────────────────────────────────────────────
router.get('/student-groups',           studentGroupCtrl.list);
router.get('/student-groups/:id',       studentGroupCtrl.get);
router.post('/student-groups',          authorize('admin', 'coordinator'), studentGroupCtrl.create);
router.patch('/student-groups/:id',     authorize('admin', 'coordinator'), studentGroupCtrl.update);
router.delete('/student-groups/:id',    authorize('admin'), studentGroupCtrl.remove);

// ── Academic Sessions ────────────────────────────────────────────────────────
router.get('/sessions',                 sessionCtrl.list);
router.get('/sessions/:id',             sessionCtrl.get);
router.post('/sessions',                authorize('admin'), sessionCtrl.create);
router.patch('/sessions/:id',           authorize('admin'), sessionCtrl.update);
router.delete('/sessions/:id',          authorize('admin'), sessionCtrl.remove);

module.exports = router;
