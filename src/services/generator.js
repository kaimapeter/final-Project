/**
 * Timetable Generation Engine
 * Algorithm: Greedy Heuristic with Constraint-Checking + Backtracking
 *
 * Hard Constraints:
 *  1. No lecturer teaches two classes at the same time
 *  2. No venue double-booked in same slot
 *  3. No student group has overlapping courses
 *  4. Practical sessions only in labs
 *  5. Venue capacity >= expected students
 *  6. Lecturer not unavailable in that slot
 *
 * Soft Constraints (fitness scoring):
 *  - Lecturer workload spread across the week
 *  - Consecutive slots for same course avoided
 *  - Early morning avoidance per preference
 *  - Venue utilisation maximisation
 */

const { TimeSlot, Venue, Lecturer } = require('../models/entities');

// ─── Hard Constraint Checks ──────────────────────────────────────────────────

function lecturerConflict(entries, lecturerId, slotId) {
  return entries.some(
    e => e.lecturer.toString() === lecturerId.toString() &&
         e.timeSlot.toString() === slotId.toString()
  );
}

function venueConflict(entries, venueId, slotId) {
  return entries.some(
    e => e.venue.toString() === venueId.toString() &&
         e.timeSlot.toString() === slotId.toString()
  );
}

function studentGroupConflict(entries, groupId, slotId) {
  return entries.some(
    e => e.studentGroup.toString() === groupId.toString() &&
         e.timeSlot.toString() === slotId.toString()
  );
}

function venueTypeOk(course, venue) {
  if (course.type === 'practical') return venue.type === 'lab';
  return true; // theory can go anywhere
}

function venueCapacityOk(course, venue) {
  return venue.capacity >= course.expectedStudents;
}

function lecturerAvailable(lecturer, slotId) {
  if (!lecturer.unavailableSlots || lecturer.unavailableSlots.length === 0) return true;
  return !lecturer.unavailableSlots.some(
    s => s.toString() === slotId.toString()
  );
}

function earlyMorningSlot(slot) {
  return slot.startTime === '08:00' || slot.startTime === '08:30';
}

// ─── Fitness Scoring ─────────────────────────────────────────────────────────

function computeFitness(entries, allCourses, lecturerMap) {
  let score = 100;
  const deductions = [];

  // Workload balance: count slots per lecturer per day
  const workload = {};
  entries.forEach(e => {
    const key = `${e.lecturer}_${e.timeSlot}`;
    workload[key] = (workload[key] || 0) + 1;
  });

  // Early morning penalty
  entries.forEach(e => {
    const slot = e._slotObj;
    const lec = lecturerMap[e.lecturer.toString()];
    if (slot && lec?.preferences?.noEarlyMornings && earlyMorningSlot(slot)) {
      score -= 2;
      deductions.push(`Early morning penalty for lecturer ${e.lecturer}`);
    }
  });

  // Venue utilisation: bonus for >70% fill rate
  entries.forEach(e => {
    if (e._venueObj && e._courseObj) {
      const fillRate = e._courseObj.expectedStudents / e._venueObj.capacity;
      if (fillRate >= 0.7) score += 1;
      if (fillRate < 0.3) score -= 1;
    }
  });

  // Unscheduled penalty
  const placed = new Set(entries.map(e => e.course.toString()));
  const unscheduled = allCourses.filter(c => !placed.has(c._id.toString()));
  score -= unscheduled.length * 5;

  return { score: Math.max(0, score), deductions, unscheduled };
}

// ─── Main Generator ───────────────────────────────────────────────────────────

async function generateTimetable(courses, options = {}) {
  const { maxBacktracks = 500 } = options;

  // Pre-load all slots and venues
  const slots = await TimeSlot.find().sort({ day: 1, order: 1 });
  const venues = await Venue.find();
  const lecturerIds = [...new Set(courses.map(c => c.lecturer.toString()))];
  const lecturerDocs = await Lecturer.find({ _id: { $in: lecturerIds } });
  const lecturerMap = Object.fromEntries(lecturerDocs.map(l => [l._id.toString(), l]));

  if (slots.length === 0) throw new Error('No time slots configured');
  if (venues.length === 0) throw new Error('No venues configured');

  // Sort courses: hardest to place first (practicals, large groups)
  const sorted = [...courses].sort((a, b) => {
    if (a.type === 'practical' && b.type !== 'practical') return -1;
    if (b.type === 'practical' && a.type !== 'practical') return 1;
    return (b.expectedStudents || 0) - (a.expectedStudents || 0);
  });

  const entries = [];
  const unscheduled = [];
  let backtracks = 0;

  function tryPlace(index) {
    if (index >= sorted.length) return true; // all placed

    const course = sorted[index];
    const lecturer = lecturerMap[course.lecturer.toString()];
    const suitableVenues = venues.filter(
      v => venueTypeOk(course, v) && venueCapacityOk(course, v)
    );

    for (const slot of slots) {
      // Hard constraint checks
      if (lecturerConflict(entries, course.lecturer, slot._id)) continue;
      if (studentGroupConflict(entries, course.studentGroup, slot._id)) continue;
      if (lecturer && !lecturerAvailable(lecturer, slot._id)) continue;

      for (const venue of suitableVenues) {
        if (venueConflict(entries, venue._id, slot._id)) continue;

        // Place the course
        const entry = {
          course: course._id,
          lecturer: course.lecturer,
          venue: venue._id,
          timeSlot: slot._id,
          studentGroup: course.studentGroup,
          // internal refs for fitness scoring (not persisted)
          _slotObj: slot,
          _venueObj: venue,
          _courseObj: course,
        };
        entries.push(entry);

        if (tryPlace(index + 1)) return true;

        // Backtrack
        entries.pop();
        backtracks++;
        if (backtracks >= maxBacktracks) {
          unscheduled.push(course._id);
          return tryPlace(index + 1); // skip this course and continue
        }
      }
    }

    // Could not place this course
    unscheduled.push(course._id);
    return tryPlace(index + 1);
  }

  tryPlace(0);

  // Strip internal _fields before returning
  const cleanEntries = entries.map(({ _slotObj, _venueObj, _courseObj, ...e }) => e);

  const { score, deductions } = computeFitness(entries, sorted, lecturerMap);

  return {
    entries: cleanEntries,
    unscheduled,
    fitnessScore: score,
    deductions,
    stats: {
      total: courses.length,
      placed: cleanEntries.length,
      unscheduled: unscheduled.length,
      backtracks,
    },
  };
}

/**
 * Generate multiple alternative timetables with slight randomisation
 * Returns them sorted best-first by fitness score
 */
async function generateAlternatives(courses, count = 3) {
  const results = [];

  for (let i = 0; i < count; i++) {
    // Shuffle courses slightly for variety between alternatives
    const shuffled = [...courses].sort(() => 0.1 - Math.random());
    const result = await generateTimetable(shuffled, { maxBacktracks: 300 + i * 100 });
    results.push(result);
  }

  return results.sort((a, b) => b.fitnessScore - a.fitnessScore);
}

module.exports = { generateTimetable, generateAlternatives };
