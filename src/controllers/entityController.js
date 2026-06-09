const {
  Department, Lecturer, Course, Venue, TimeSlot, StudentGroup, AcademicSession
} = require('../models/entities');
const { logAction, clientIp } = require('../services/audit');

function makeEntityController(Model, name, populateFields = '') {
  return {
    async list(req, res, next) {
      try {
        let q = Model.find();
        if (populateFields) q = q.populate(populateFields);
        const docs = await q.sort({ createdAt: -1 });
        res.json({ [name + 's']: docs });
      } catch (err) { next(err); }
    },

    async get(req, res, next) {
      try {
        let q = Model.findById(req.params.id);
        if (populateFields) q = q.populate(populateFields);
        const doc = await q;
        if (!doc) return res.status(404).json({ error: `${name} not found` });
        res.json({ [name]: doc });
      } catch (err) { next(err); }
    },

    async create(req, res, next) {
      try {
        const doc = await Model.create(req.body);
        await logAction({ user: req.user._id, action: `${name.toUpperCase()}_CREATE`, detail: doc._id.toString(), ip: clientIp(req) });
        res.status(201).json({ [name]: doc });
      } catch (err) { next(err); }
    },

    async update(req, res, next) {
      try {
        const doc = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!doc) return res.status(404).json({ error: `${name} not found` });
        await logAction({ user: req.user._id, action: `${name.toUpperCase()}_UPDATE`, detail: doc._id.toString(), ip: clientIp(req) });
        res.json({ [name]: doc });
      } catch (err) { next(err); }
    },

    async remove(req, res, next) {
      try {
        const doc = await Model.findByIdAndDelete(req.params.id);
        if (!doc) return res.status(404).json({ error: `${name} not found` });
        await logAction({ user: req.user._id, action: `${name.toUpperCase()}_DELETE`, detail: doc._id.toString(), ip: clientIp(req) });
        res.json({ message: `${name} deleted` });
      } catch (err) { next(err); }
    },
  };
}

const departmentCtrl   = makeEntityController(Department,      'department');
const venueCtrl        = makeEntityController(Venue,           'venue');
const timeSlotCtrl     = makeEntityController(TimeSlot,        'timeSlot');
const sessionCtrl      = makeEntityController(AcademicSession, 'academicSession');
const studentGroupCtrl = makeEntityController(StudentGroup,    'studentGroup', 'department');

const lecturerCtrl = makeEntityController(Lecturer, 'lecturer', 'department user');
const courseCtrl   = makeEntityController(Course,   'course',   'department lecturer studentGroup');

// Lecturers can update their own availability and preferences
async function updateMyAvailability(req, res, next) {
  try {
    const lecturer = await Lecturer.findOne({ user: req.user._id });
    if (!lecturer) return res.status(404).json({ error: 'Lecturer profile not found' });

    const { unavailableSlots, preferences } = req.body;
    if (unavailableSlots !== undefined) lecturer.unavailableSlots = unavailableSlots;
    if (preferences !== undefined) Object.assign(lecturer.preferences, preferences);
    await lecturer.save();

    await logAction({ user: req.user._id, action: 'LECTURER_AVAILABILITY_UPDATE', ip: clientIp(req) });
    res.json({ lecturer });
  } catch (err) { next(err); }
}

// Get the lecturer profile for the currently logged-in lecturer
async function getMyProfile(req, res, next) {
  try {
    const lecturer = await Lecturer.findOne({ user: req.user._id })
      .populate('department')
      .populate('unavailableSlots');
    if (!lecturer) return res.status(404).json({ error: 'Lecturer profile not found' });
    res.json({ lecturer });
  } catch (err) { next(err); }
}

module.exports = {
  departmentCtrl, venueCtrl, timeSlotCtrl, sessionCtrl,
  studentGroupCtrl, lecturerCtrl, courseCtrl,
  updateMyAvailability, getMyProfile,
};
