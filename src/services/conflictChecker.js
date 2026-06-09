/**
 * conflictChecker.js
 * Standalone conflict detection used by both the generation engine
 * and the manual-edit API endpoint.  Returns structured conflict
 * objects so the frontend can display meaningful error messages.
 */

const { TimeSlot, Venue, Lecturer } = require('../models/entities');
const { Timetable }                  = require('../models/Timetable');

/**
 * Check a proposed new entry against an existing timetable.
 *
 * @param {Object} proposed   – { course, lecturer, venue, timeSlot, studentGroup }
 * @param {Array}  entries    – existing timetable entries to check against
 * @param {string} excludeIdx – index to skip (for edits; undefined for new entries)
 * @returns {Array} conflicts  – empty = no conflicts
 */
function checkEntryConflicts(proposed, entries, excludeIdx) {
  const conflicts = [];
  const others = entries.filter((_, i) => i !== Number(excludeIdx));

  const slotId    = proposed.timeSlot?.toString()     || proposed.timeSlot;
  const lecId     = proposed.lecturer?.toString()     || proposed.lecturer;
  const venueId   = proposed.venue?.toString()        || proposed.venue;
  const groupId   = proposed.studentGroup?.toString() || proposed.studentGroup;

  others.forEach((e, i) => {
    const eSlot  = e.timeSlot?.toString()     || e.timeSlot;
    const eLec   = e.lecturer?.toString()     || e.lecturer;
    const eVenue = e.venue?.toString()        || e.venue;
    const eGroup = e.studentGroup?.toString() || e.studentGroup;

    if (eSlot !== slotId) return; // different slot – no conflict possible

    if (eLec === lecId) {
      conflicts.push({
        type: 'LECTURER_DOUBLE_BOOKED',
        message: `Lecturer is already teaching another class in this time slot (entry ${i})`,
        entryIndex: i,
      });
    }
    if (eVenue === venueId) {
      conflicts.push({
        type: 'VENUE_DOUBLE_BOOKED',
        message: `Venue is already occupied in this time slot (entry ${i})`,
        entryIndex: i,
      });
    }
    if (eGroup === groupId) {
      conflicts.push({
        type: 'STUDENT_GROUP_OVERLAP',
        message: `Student group already has a class in this time slot (entry ${i})`,
        entryIndex: i,
      });
    }
  });

  return conflicts;
}

/**
 * Validate an entire timetable's entries for internal conflicts.
 * Used to audit an existing timetable or verify after bulk import.
 *
 * @param {Array} entries  – populated timetable entries
 * @returns {Object}       – { valid, conflicts[] }
 */
function auditTimetable(entries) {
  const conflicts = [];

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const slotA  = e.timeSlot?._id?.toString() || e.timeSlot?.toString();
    const lecA   = e.lecturer?._id?.toString() || e.lecturer?.toString();
    const venueA = e.venue?._id?.toString()    || e.venue?.toString();
    const grpA   = e.studentGroup?._id?.toString() || e.studentGroup?.toString();

    for (let j = i + 1; j < entries.length; j++) {
      const f = entries[j];
      const slotB  = f.timeSlot?._id?.toString() || f.timeSlot?.toString();
      const lecB   = f.lecturer?._id?.toString() || f.lecturer?.toString();
      const venueB = f.venue?._id?.toString()    || f.venue?.toString();
      const grpB   = f.studentGroup?._id?.toString() || f.studentGroup?.toString();

      if (slotA !== slotB) continue;

      if (lecA === lecB) {
        conflicts.push({
          type: 'LECTURER_DOUBLE_BOOKED',
          entries: [i, j],
          detail: `Lecturer conflict between entry ${i} and ${j} in slot ${slotA}`,
        });
      }
      if (venueA === venueB) {
        conflicts.push({
          type: 'VENUE_DOUBLE_BOOKED',
          entries: [i, j],
          detail: `Venue conflict between entry ${i} and ${j} in slot ${slotA}`,
        });
      }
      if (grpA === grpB) {
        conflicts.push({
          type: 'STUDENT_GROUP_OVERLAP',
          entries: [i, j],
          detail: `Student group conflict between entry ${i} and ${j} in slot ${slotA}`,
        });
      }
    }
  }

  return { valid: conflicts.length === 0, conflictCount: conflicts.length, conflicts };
}

/**
 * Full timetable audit controller helper —
 * loads a timetable by ID, runs auditTimetable, returns result.
 */
async function auditById(timetableId) {
  const tt = await Timetable.findById(timetableId)
    .populate('entries.timeSlot', '_id day startTime')
    .populate('entries.lecturer', '_id name')
    .populate('entries.venue', '_id name')
    .populate('entries.studentGroup', '_id name');

  if (!tt) throw Object.assign(new Error('Timetable not found'), { status: 404 });
  return auditTimetable(tt.entries);
}

module.exports = { checkEntryConflicts, auditTimetable, auditById };
