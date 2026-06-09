const mongoose = require('mongoose');
const { Schema } = mongoose;

const departmentSchema = new Schema(
  { name: { type: String, required: true }, code: { type: String, required: true, unique: true } },
  { timestamps: true }
);

const lecturerSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    qualifications: [String],
    // unavailable slots reference TimeSlot ids; preferences free-form
    unavailableSlots: [{ type: Schema.Types.ObjectId, ref: 'TimeSlot' }],
    preferences: {
      noEarlyMornings: { type: Boolean, default: false }, // avoid 8 AM
      preferredDays: [String],
      maxHoursPerDay: { type: Number, default: 6 },
    },
    // optional link to a login account
    user: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const courseSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    credits: { type: Number, default: 3 },
    type: { type: String, enum: ['theory', 'practical'], default: 'theory' },
    duration: { type: Number, default: 1 }, // in slots
    department: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    lecturer: { type: Schema.Types.ObjectId, ref: 'Lecturer', required: true },
    studentGroup: { type: Schema.Types.ObjectId, ref: 'StudentGroup', required: true },
    expectedStudents: { type: Number, default: 30 },
  },
  { timestamps: true }
);

const venueSchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    capacity: { type: Number, required: true },
    type: { type: String, enum: ['classroom', 'lab', 'hall'], default: 'classroom' },
    equipment: [String],
  },
  { timestamps: true }
);

const timeSlotSchema = new Schema(
  {
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      required: true,
    },
    startTime: { type: String, required: true }, // "08:00"
    endTime: { type: String, required: true }, // "09:00"
    order: { type: Number, required: true }, // sequence within a day
  },
  { timestamps: true }
);

const studentGroupSchema = new Schema(
  {
    name: { type: String, required: true }, // e.g. "CS Level 200"
    department: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    size: { type: Number, default: 30 },
  },
  { timestamps: true }
);

const academicSessionSchema = new Schema(
  {
    name: { type: String, required: true }, // "2024/2025 Semester 1"
    startDate: Date,
    endDate: Date,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = {
  Department: mongoose.model('Department', departmentSchema),
  Lecturer: mongoose.model('Lecturer', lecturerSchema),
  Course: mongoose.model('Course', courseSchema),
  Venue: mongoose.model('Venue', venueSchema),
  TimeSlot: mongoose.model('TimeSlot', timeSlotSchema),
  StudentGroup: mongoose.model('StudentGroup', studentGroupSchema),
  AcademicSession: mongoose.model('AcademicSession', academicSessionSchema),
};
