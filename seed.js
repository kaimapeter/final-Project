/**
 * seed.js – Populates the database with realistic sample data for testing.
 * Run: node seed.js
 * WARNING: Drops all existing scheduling data before seeding.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const argon2   = require('argon2');

const { Department, Lecturer, Course, Venue, TimeSlot, StudentGroup, AcademicSession } = require('./src/models/entities');
const { Timetable, AuditLog } = require('./src/models/Timetable');
const User = require('./src/models/User');

// ── Sample Data ───────────────────────────────────────────────────────────────

const DEPARTMENTS = [
  { name: 'Computer Science',      code: 'CS'   },
  { name: 'Electrical Engineering',code: 'EE'   },
  { name: 'Business Administration',code: 'BA'  },
  { name: 'Mathematics',           code: 'MTH'  },
];

const VENUES_DATA = [
  { name: 'Room A101',   capacity: 40,  type: 'classroom', equipment: ['Projector','Whiteboard'] },
  { name: 'Room A102',   capacity: 40,  type: 'classroom', equipment: ['Projector','Whiteboard'] },
  { name: 'Room B201',   capacity: 60,  type: 'classroom', equipment: ['Projector','Smart Board'] },
  { name: 'Room B202',   capacity: 60,  type: 'classroom', equipment: ['Projector'] },
  { name: 'CS Lab 1',    capacity: 30,  type: 'lab',       equipment: ['Computers','Projector','Linux'] },
  { name: 'CS Lab 2',    capacity: 30,  type: 'lab',       equipment: ['Computers','Projector','Windows'] },
  { name: 'EE Lab 1',    capacity: 25,  type: 'lab',       equipment: ['Oscilloscopes','Multimeters'] },
  { name: 'Main Hall',   capacity: 200, type: 'hall',      equipment: ['PA System','Projector'] },
  { name: 'Seminar Room',capacity: 20,  type: 'classroom', equipment: ['Whiteboard'] },
];

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday'];
const HOURS = ['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00'];

const USERS_DATA = [
  { name: 'System Administrator', email: 'admin@university.edu',      password: 'Admin@1234',      role: 'admin'       },
  { name: 'CS Coordinator',       email: 'cs.coord@university.edu',   password: 'Coord@1234',      role: 'coordinator' },
  { name: 'EE Coordinator',       email: 'ee.coord@university.edu',   password: 'Coord@1234',      role: 'coordinator' },
  { name: 'Dr. James Owusu',      email: 'j.owusu@university.edu',    password: 'Lecturer@1234',   role: 'lecturer'    },
  { name: 'Dr. Abena Mensah',     email: 'a.mensah@university.edu',   password: 'Lecturer@1234',   role: 'lecturer'    },
  { name: 'Prof. Kofi Asante',    email: 'k.asante@university.edu',   password: 'Lecturer@1234',   role: 'lecturer'    },
  { name: 'Dr. Ama Boateng',      email: 'a.boateng@university.edu',  password: 'Lecturer@1234',   role: 'lecturer'    },
  { name: 'Mr. Yaw Darko',        email: 'y.darko@university.edu',    password: 'Lecturer@1234',   role: 'lecturer'    },
  { name: 'Dr. Efua Hammond',     email: 'e.hammond@university.edu',  password: 'Lecturer@1234',   role: 'lecturer'    },
];

// ── Main Seed Function ────────────────────────────────────────────────────────

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✓ Connected to MongoDB');

  // Clear all collections
  console.log('  Clearing existing data…');
  await Promise.all([
    User.deleteMany({}), Department.deleteMany({}), Lecturer.deleteMany({}),
    Course.deleteMany({}), Venue.deleteMany({}), TimeSlot.deleteMany({}),
    StudentGroup.deleteMany({}), AcademicSession.deleteMany({}),
    Timetable.deleteMany({}), AuditLog.deleteMany({}),
  ]);
  console.log('✓ Collections cleared');

  // ── Departments ──────────────────────────────────────────────────────────────
  const depts = await Department.insertMany(DEPARTMENTS);
  const deptMap = Object.fromEntries(depts.map(d => [d.code, d]));
  console.log(`✓ ${depts.length} departments created`);

  // ── Academic Session ─────────────────────────────────────────────────────────
  const session = await AcademicSession.create({
    name: '2024/2025 Semester 1',
    startDate: new Date('2024-09-01'),
    endDate:   new Date('2024-12-20'),
    isActive:  true,
  });
  console.log('✓ Academic session created');

  // ── Time Slots ───────────────────────────────────────────────────────────────
  const slotDocs = [];
  let order = 1;
  for (const day of DAYS) {
    for (let i = 0; i < HOURS.length - 1; i++) {
      slotDocs.push({ day, startTime: HOURS[i], endTime: HOURS[i + 1], order: order++ });
    }
  }
  const slots = await TimeSlot.insertMany(slotDocs);
  console.log(`✓ ${slots.length} time slots created`);

  // Build a slot lookup: day+startTime → slot
  const slotLookup = {};
  slots.forEach(s => { slotLookup[`${s.day}_${s.startTime}`] = s; });

  // ── Venues ───────────────────────────────────────────────────────────────────
  const venues = await Venue.insertMany(VENUES_DATA);
  console.log(`✓ ${venues.length} venues created`);

  // ── Users ────────────────────────────────────────────────────────────────────
  const createdUsers = [];
  for (const u of USERS_DATA) {
    const user = new User({
      name:  u.name,
      email: u.email,
      role:  u.role,
      department: u.role === 'coordinator'
        ? (u.email.startsWith('cs') ? deptMap['CS']._id : deptMap['EE']._id)
        : undefined,
    });
    await user.setPassword(u.password);
    await user.save();
    createdUsers.push(user);
  }
  console.log(`✓ ${createdUsers.length} users created`);

  // ── Lecturers ────────────────────────────────────────────────────────────────
  const lecturerUserData = [
    { name: 'Dr. James Owusu',   email: 'j.owusu@university.edu',   dept: 'CS',  quals: ['PhD Computer Science','MSc Software Engineering'], noEarly: true  },
    { name: 'Dr. Abena Mensah',  email: 'a.mensah@university.edu',  dept: 'CS',  quals: ['PhD Artificial Intelligence'],                      noEarly: false },
    { name: 'Prof. Kofi Asante', email: 'k.asante@university.edu',  dept: 'EE',  quals: ['PhD Electrical Engineering','BEng Electronics'],    noEarly: true  },
    { name: 'Dr. Ama Boateng',   email: 'a.boateng@university.edu', dept: 'EE',  quals: ['PhD Power Systems'],                                noEarly: false },
    { name: 'Mr. Yaw Darko',     email: 'y.darko@university.edu',   dept: 'BA',  quals: ['MBA','ACCA'],                                       noEarly: false },
    { name: 'Dr. Efua Hammond',  email: 'e.hammond@university.edu', dept: 'MTH', quals: ['PhD Mathematics'],                                  noEarly: true  },
  ];

  const lecturers = [];
  for (const ld of lecturerUserData) {
    const user = createdUsers.find(u => u.email === ld.email);
    // Mark Mon 08:00 as unavailable for those who prefer no early mornings
    const unavailable = ld.noEarly
      ? slots.filter(s => s.startTime === '08:00').map(s => s._id)
      : [];

    const lec = await Lecturer.create({
      name: ld.name, email: ld.email,
      department: deptMap[ld.dept]._id,
      qualifications: ld.quals,
      unavailableSlots: unavailable,
      preferences: { noEarlyMornings: ld.noEarly, maxHoursPerDay: 6 },
      user: user?._id,
    });
    lecturers.push(lec);
  }
  console.log(`✓ ${lecturers.length} lecturers created`);

  const lecMap = Object.fromEntries(lecturers.map(l => [l.email, l]));

  // ── Student Groups ───────────────────────────────────────────────────────────
  const groupsData = [
    { name: 'CS Year 1 A',  dept: 'CS',  size: 35 },
    { name: 'CS Year 1 B',  dept: 'CS',  size: 33 },
    { name: 'CS Year 2 A',  dept: 'CS',  size: 30 },
    { name: 'CS Year 2 B',  dept: 'CS',  size: 28 },
    { name: 'CS Year 3',    dept: 'CS',  size: 25 },
    { name: 'EE Year 1 A',  dept: 'EE',  size: 32 },
    { name: 'EE Year 2',    dept: 'EE',  size: 28 },
    { name: 'BA Year 1',    dept: 'BA',  size: 50 },
    { name: 'BA Year 2',    dept: 'BA',  size: 45 },
    { name: 'MTH Year 1',   dept: 'MTH', size: 40 },
  ];

  const groups = await StudentGroup.insertMany(
    groupsData.map(g => ({ ...g, department: deptMap[g.dept]._id }))
  );
  const groupMap = Object.fromEntries(groups.map(g => [g.name, g]));
  console.log(`✓ ${groups.length} student groups created`);

  // ── Courses ──────────────────────────────────────────────────────────────────
  const coursesData = [
    // CS Year 1
    { code:'CS101', title:'Intro to Programming',         credits:3, type:'theory',    dept:'CS',  lec:'j.owusu@university.edu',   group:'CS Year 1 A', students:35 },
    { code:'CS101L',title:'Intro to Programming Lab',     credits:1, type:'practical', dept:'CS',  lec:'j.owusu@university.edu',   group:'CS Year 1 A', students:35 },
    { code:'CS102', title:'Intro to Programming',         credits:3, type:'theory',    dept:'CS',  lec:'j.owusu@university.edu',   group:'CS Year 1 B', students:33 },
    { code:'CS103', title:'Discrete Mathematics',         credits:3, type:'theory',    dept:'CS',  lec:'e.hammond@university.edu', group:'CS Year 1 A', students:35 },
    { code:'CS104', title:'Discrete Mathematics',         credits:3, type:'theory',    dept:'CS',  lec:'e.hammond@university.edu', group:'CS Year 1 B', students:33 },
    // CS Year 2
    { code:'CS201', title:'Data Structures & Algorithms', credits:3, type:'theory',    dept:'CS',  lec:'a.mensah@university.edu',  group:'CS Year 2 A', students:30 },
    { code:'CS201L',title:'Data Structures Lab',          credits:1, type:'practical', dept:'CS',  lec:'a.mensah@university.edu',  group:'CS Year 2 A', students:30 },
    { code:'CS202', title:'Database Systems',             credits:3, type:'theory',    dept:'CS',  lec:'j.owusu@university.edu',   group:'CS Year 2 B', students:28 },
    { code:'CS202L',title:'Database Systems Lab',         credits:1, type:'practical', dept:'CS',  lec:'j.owusu@university.edu',   group:'CS Year 2 B', students:28 },
    { code:'CS203', title:'Computer Networks',            credits:3, type:'theory',    dept:'CS',  lec:'a.mensah@university.edu',  group:'CS Year 2 B', students:28 },
    // CS Year 3
    { code:'CS301', title:'Artificial Intelligence',      credits:3, type:'theory',    dept:'CS',  lec:'a.mensah@university.edu',  group:'CS Year 3',   students:25 },
    { code:'CS302', title:'Software Engineering',         credits:3, type:'theory',    dept:'CS',  lec:'j.owusu@university.edu',   group:'CS Year 3',   students:25 },
    { code:'CS302L',title:'Software Engineering Lab',     credits:1, type:'practical', dept:'CS',  lec:'j.owusu@university.edu',   group:'CS Year 3',   students:25 },
    // EE
    { code:'EE101', title:'Circuit Theory',               credits:3, type:'theory',    dept:'EE',  lec:'k.asante@university.edu',  group:'EE Year 1 A', students:32 },
    { code:'EE101L',title:'Circuit Theory Lab',           credits:1, type:'practical', dept:'EE',  lec:'k.asante@university.edu',  group:'EE Year 1 A', students:32 },
    { code:'EE201', title:'Power Systems',                credits:3, type:'theory',    dept:'EE',  lec:'a.boateng@university.edu', group:'EE Year 2',   students:28 },
    { code:'EE201L',title:'Power Systems Lab',            credits:1, type:'practical', dept:'EE',  lec:'a.boateng@university.edu', group:'EE Year 2',   students:28 },
    // BA
    { code:'BA101', title:'Principles of Management',     credits:3, type:'theory',    dept:'BA',  lec:'y.darko@university.edu',   group:'BA Year 1',   students:50 },
    { code:'BA102', title:'Financial Accounting',         credits:3, type:'theory',    dept:'BA',  lec:'y.darko@university.edu',   group:'BA Year 1',   students:50 },
    { code:'BA201', title:'Marketing Management',         credits:3, type:'theory',    dept:'BA',  lec:'y.darko@university.edu',   group:'BA Year 2',   students:45 },
    // MTH
    { code:'MTH101',title:'Calculus I',                   credits:3, type:'theory',    dept:'MTH', lec:'e.hammond@university.edu', group:'MTH Year 1',  students:40 },
    { code:'MTH102',title:'Linear Algebra',               credits:3, type:'theory',    dept:'MTH', lec:'e.hammond@university.edu', group:'MTH Year 1',  students:40 },
  ];

  const courses = await Course.insertMany(
    coursesData.map(c => ({
      code: c.code, title: c.title, credits: c.credits, type: c.type,
      expectedStudents: c.students,
      department:   deptMap[c.dept]._id,
      lecturer:     lecMap[c.lec]._id,
      studentGroup: groupMap[c.group]._id,
    }))
  );
  console.log(`✓ ${courses.length} courses created`);

  // ── Summary ──────────────────────────────────────────────────────────────────
  console.log('\n════════════════════════════════════════');
  console.log('  Seed Complete!');
  console.log('════════════════════════════════════════');
  console.log('\nLogin credentials:');
  USERS_DATA.forEach(u => {
    console.log(`  ${u.role.padEnd(12)} │ ${u.email.padEnd(35)} │ ${u.password}`);
  });
  console.log('\nNext steps:');
  console.log('  1. Start server: npm run dev');
  console.log('  2. Open: http://localhost:5000');
  console.log('  3. Log in as admin@university.edu');
  console.log('  4. Go to Generate → select session → click Generate\n');

  await mongoose.disconnect();
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
