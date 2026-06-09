const { Course } = require('../models/entities');
const { Timetable } = require('../models/Timetable');
const { generateAlternatives } = require('../services/generator');
const { logAction, clientIp } = require('../services/audit');

// POST /api/timetables/generate
async function generate(req, res, next) {
  try {
    const { sessionId, departmentId } = req.body;
    if (!sessionId) return res.status(400).json({ error: 'sessionId required' });

    // Build course filter
    const filter = { };
    if (departmentId) filter.department = departmentId;

    const courses = await Course.find(filter)
      .populate('lecturer')
      .populate('studentGroup');

    if (courses.length === 0) {
      return res.status(400).json({ error: 'No courses found for the given filters' });
    }

    const startTime = Date.now();
    const alternatives = await generateAlternatives(courses, 3);
    const elapsed = Date.now() - startTime;

    // Persist all three alternatives, versioned
    const saved = [];
    for (let i = 0; i < alternatives.length; i++) {
      const alt = alternatives[i];
      const doc = await Timetable.create({
        session: sessionId,
        department: departmentId || null,
        version: i + 1,
        fitnessScore: alt.fitnessScore,
        entries: alt.entries,
        unscheduled: alt.unscheduled,
        generatedBy: req.user._id,
      });
      saved.push({ _id: doc._id, version: doc.version, fitnessScore: doc.fitnessScore, stats: alt.stats });
    }

    await logAction({
      user: req.user._id,
      action: 'TIMETABLE_GENERATE',
      detail: `session=${sessionId} department=${departmentId || 'all'} courses=${courses.length} elapsed=${elapsed}ms`,
      ip: clientIp(req),
    });

    res.status(201).json({
      message: 'Generation complete',
      elapsed,
      alternatives: saved,
    });
  } catch (err) { next(err); }
}

// GET /api/timetables
async function listTimetables(req, res, next) {
  try {
    const { sessionId, departmentId } = req.query;
    const filter = {};
    if (sessionId) filter.session = sessionId;
    if (departmentId) filter.department = departmentId;

    const timetables = await Timetable.find(filter)
      .select('-entries') // entries loaded on demand
      .populate('session', 'name')
      .populate('department', 'name code')
      .sort({ fitnessScore: -1, createdAt: -1 });

    res.json({ timetables });
  } catch (err) { next(err); }
}

// GET /api/timetables/:id
async function getTimetable(req, res, next) {
  try {
    const tt = await Timetable.findById(req.params.id)
      .populate('session')
      .populate('department')
      .populate('entries.course', 'code title type credits')
      .populate('entries.lecturer', 'name email')
      .populate('entries.venue', 'name type capacity')
      .populate('entries.timeSlot', 'day startTime endTime order')
      .populate('entries.studentGroup', 'name size')
      .populate('unscheduled', 'code title');

    if (!tt) return res.status(404).json({ error: 'Timetable not found' });
    res.json({ timetable: tt });
  } catch (err) { next(err); }
}

// PATCH /api/timetables/:id/entries/:entryIndex  - manual adjustment
async function updateEntry(req, res, next) {
  try {
    const tt = await Timetable.findById(req.params.id);
    if (!tt) return res.status(404).json({ error: 'Timetable not found' });

    const idx = parseInt(req.params.entryIndex, 10);
    if (isNaN(idx) || idx < 0 || idx >= tt.entries.length) {
      return res.status(400).json({ error: 'Invalid entry index' });
    }

    // conflict check on the proposed change
    const { venueId, timeSlotId } = req.body;
    const proposed = { ...tt.entries[idx], venue: venueId || tt.entries[idx].venue, timeSlot: timeSlotId || tt.entries[idx].timeSlot };
    const otherEntries = tt.entries.filter((_, i) => i !== idx);

    const venueClash = otherEntries.some(
      e => e.venue.toString() === proposed.venue.toString() && e.timeSlot.toString() === proposed.timeSlot.toString()
    );
    const lecturerClash = otherEntries.some(
      e => e.lecturer.toString() === proposed.lecturer.toString() && e.timeSlot.toString() === proposed.timeSlot.toString()
    );
    const groupClash = otherEntries.some(
      e => e.studentGroup.toString() === proposed.studentGroup.toString() && e.timeSlot.toString() === proposed.timeSlot.toString()
    );

    if (venueClash)    return res.status(409).json({ error: 'Venue already booked in this slot' });
    if (lecturerClash) return res.status(409).json({ error: 'Lecturer already teaching in this slot' });
    if (groupClash)    return res.status(409).json({ error: 'Student group already has class in this slot' });

    Object.assign(tt.entries[idx], req.body);
    await tt.save();

    await logAction({ user: req.user._id, action: 'TIMETABLE_ENTRY_UPDATE', detail: req.params.id, ip: clientIp(req) });
    res.json({ entry: tt.entries[idx] });
  } catch (err) { next(err); }
}

// PATCH /api/timetables/:id/publish
async function publishTimetable(req, res, next) {
  try {
    const tt = await Timetable.findByIdAndUpdate(req.params.id, { isPublished: true }, { new: true });
    if (!tt) return res.status(404).json({ error: 'Timetable not found' });
    await logAction({ user: req.user._id, action: 'TIMETABLE_PUBLISH', detail: req.params.id, ip: clientIp(req) });
    res.json({ message: 'Timetable published', timetable: tt });
  } catch (err) { next(err); }
}

// DELETE /api/timetables/:id
async function deleteTimetable(req, res, next) {
  try {
    const tt = await Timetable.findByIdAndDelete(req.params.id);
    if (!tt) return res.status(404).json({ error: 'Timetable not found' });
    await logAction({ user: req.user._id, action: 'TIMETABLE_DELETE', detail: req.params.id, ip: clientIp(req) });
    res.json({ message: 'Timetable deleted' });
  } catch (err) { next(err); }
}

// GET /api/timetables/:id/report  - workload + venue utilisation summary
async function report(req, res, next) {
  try {
    const tt = await Timetable.findById(req.params.id)
      .populate('entries.course', 'type credits')
      .populate('entries.lecturer', 'name')
      .populate('entries.venue', 'name capacity')
      .populate('entries.studentGroup', 'name size');

    if (!tt) return res.status(404).json({ error: 'Timetable not found' });

    // Lecturer workload
    const workload = {};
    tt.entries.forEach(e => {
      const key = e.lecturer?.name || e.lecturer?.toString();
      workload[key] = (workload[key] || 0) + 1;
    });

    // Venue utilisation
    const venueUsage = {};
    tt.entries.forEach(e => {
      const name = e.venue?.name || e.venue?.toString();
      if (!venueUsage[name]) venueUsage[name] = { count: 0, capacity: e.venue?.capacity };
      venueUsage[name].count += 1;
    });

    res.json({
      totalEntries: tt.entries.length,
      unscheduled: tt.unscheduled.length,
      fitnessScore: tt.fitnessScore,
      lecturerWorkload: workload,
      venueUsage,
    });
  } catch (err) { next(err); }
}

module.exports = { generate, listTimetables, getTimetable, updateEntry, publishTimetable, deleteTimetable, report };
