const mongoose = require('mongoose');
const { Schema } = mongoose;

// a single scheduled class
const entrySchema = new Schema(
  {
    course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
    lecturer: { type: Schema.Types.ObjectId, ref: 'Lecturer', required: true },
    venue: { type: Schema.Types.ObjectId, ref: 'Venue', required: true },
    timeSlot: { type: Schema.Types.ObjectId, ref: 'TimeSlot', required: true },
    studentGroup: { type: Schema.Types.ObjectId, ref: 'StudentGroup', required: true },
  },
  { _id: false }
);

const timetableSchema = new Schema(
  {
    session: { type: Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department' }, // null = institution-wide
    version: { type: Number, default: 1 },
    fitnessScore: { type: Number, default: 0 },
    entries: [entrySchema],
    unscheduled: [{ type: Schema.Types.ObjectId, ref: 'Course' }], // couldn't place
    generatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    isPublished: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const auditLogSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true },
    detail: { type: String },
    ip: { type: String },
    // hash chaining for tamper-evidence
    prevHash: { type: String },
    hash: { type: String },
  },
  { timestamps: true }
);

module.exports = {
  Timetable: mongoose.model('Timetable', timetableSchema),
  AuditLog: mongoose.model('AuditLog', auditLogSchema),
};
