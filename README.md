# TimetableIQ — Automated Academic Timetable Generation System

A full-stack web application that automatically generates conflict-free academic timetables for tertiary institutions using a **constraint-based greedy heuristic algorithm with backtracking**.

---

## Table of Contents

1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Quick Start](#quick-start)
5. [Configuration](#configuration)
6. [Seeding Sample Data](#seeding-sample-data)
7. [API Reference](#api-reference)
8. [Generation Algorithm](#generation-algorithm)
9. [Security Architecture](#security-architecture)
10. [Role-Based Access Control](#role-based-access-control)
11. [Postman Collection](#postman-collection)
12. [Deployment](#deployment)
13. [Troubleshooting](#troubleshooting)

---

## Features

### Core
- ⚡ **Automated timetable generation** — greedy heuristic + backtracking solver
- 🔄 **3 ranked alternative timetables** per generation run (best-first by fitness score)
- 🚫 **Hard constraints** — no double-booked lecturers, venues, or student groups; practicals → labs only; lecturer unavailability respected
- ✨ **Soft constraints** — workload balance, early-morning avoidance, venue utilisation maximisation
- 📊 **Multiple views** — weekly grid, lecturer-wise, venue-wise, department-wise
- ✏️ **Manual adjustments** with live conflict checking
- 📤 **Export** — print-ready HTML (browser PDF), CSV, plain text

### Data Management
- Full CRUD for: Departments, Lecturers, Courses, Venues, Time Slots, Student Groups, Academic Sessions
- Lecturers can self-manage their unavailable slots and scheduling preferences
- Version-controlled timetables with publish workflow

### Security
- Argon2id password hashing
- HTTP-only cookie JWT sessions
- RBAC with 3 roles (Admin, Coordinator, Lecturer)
- Account lockout after 5 failed attempts (15-minute lockout)
- Password reset via time-limited secure email link (30 min expiry)
- Optional TOTP-based MFA for admin accounts
- Tamper-evident hash-chained audit logs
- Helmet security headers (XSS, clickjacking, CSP)
- Rate limiting on auth endpoints (20 req / 15 min)
- Parameterised queries via Mongoose (SQL-injection safe)
- Input validation on all routes (express-validator)

---

## Tech Stack

| Layer         | Technology                              |
|---------------|-----------------------------------------|
| Runtime       | Node.js 18+                             |
| Framework     | Express.js 4                            |
| Database      | MongoDB + Mongoose 8                    |
| Auth          | JWT (jsonwebtoken) + HTTP-only cookies  |
| Passwords     | Argon2id (argon2)                       |
| MFA           | TOTP (speakeasy)                        |
| Email         | Nodemailer                              |
| Security      | Helmet, express-rate-limit, csurf       |
| Validation    | express-validator                       |
| Frontend      | Vanilla HTML + CSS + JS (no framework)  |
| Dev           | nodemon                                 |

---

## Project Structure

```
timetable-system/
├── server.js                    # Entry point
├── seed.js                      # Database seeder
├── .env.example                 # Environment template
├── TimetableIQ.postman_collection.json
│
├── src/
│   ├── app.js                   # Express app + middleware setup
│   ├── config/
│   │   └── db.js                # MongoDB connection
│   ├── models/
│   │   ├── User.js              # User + lockout + MFA + reset token
│   │   ├── entities.js          # Department, Lecturer, Course, Venue,
│   │   │                        #   TimeSlot, StudentGroup, AcademicSession
│   │   └── Timetable.js         # Timetable + AuditLog
│   ├── middleware/
│   │   ├── auth.js              # authenticate + authorize RBAC
│   │   └── error.js             # validate + centralised errorHandler
│   ├── routes/
│   │   ├── auth.js
│   │   ├── users.js
│   │   ├── entities.js
│   │   ├── timetables.js        # + /export + /conflicts
│   │   └── audit.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── entityController.js
│   │   └── timetableController.js
│   └── services/
│       ├── generator.js         # Core generation engine
│       ├── conflictChecker.js   # Conflict detection + audit
│       ├── exportService.js     # CSV / HTML / TXT export
│       ├── audit.js             # Hash-chained audit logger
│       └── email.js             # Nodemailer wrapper
│
└── public/                      # Static frontend
    ├── index.html               # Login
    ├── dashboard.html
    ├── generate.html
    ├── timetables.html          # Viewer + weekly grid
    ├── courses.html
    ├── lecturers.html
    ├── venues.html
    ├── departments.html
    ├── timeslots.html           # Seed defaults button
    ├── sessions.html
    ├── student-groups.html
    ├── users.html               # Admin user management
    ├── audit.html               # Paginated audit log viewer
    ├── my-profile.html          # Lecturer availability self-service
    ├── forgot-password.html
    ├── reset-password.html
    ├── css/
    │   └── style.css            # Full design system (dark theme)
    └── js/
        ├── api.js               # Fetch wrapper, Auth, Toast, Modal utils
        └── sidebar.js           # Shared sidebar renderer
```

---

## Quick Start

### Prerequisites
- Node.js 18+
- MongoDB 6+ running locally or a MongoDB Atlas URI

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env — set MONGO_URI and JWT_SECRET at minimum

# 3. Seed sample data (optional but recommended)
node seed.js

# 4. Start development server
npm run dev

# 5. Open in browser
open http://localhost:5000
```

---

## Configuration

Edit `.env`:

```env
PORT=5000
NODE_ENV=development

# MongoDB connection string
MONGO_URI=mongodb://127.0.0.1:27017/timetable_system

# JWT secret — use a long random string in production
# Generate one: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
JWT_SECRET=your_long_random_secret_here
JWT_EXPIRES_IN=1d

# SMTP (leave as-is for development — emails are logged to console)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your_smtp_user
SMTP_PASS=your_smtp_password
SMTP_FROM=TimetableIQ <noreply@yourdomain.com>

# Used in password-reset emails
APP_URL=http://localhost:5000
```

> **Production**: set `NODE_ENV=production`, use a real SMTP provider (SendGrid, Mailgun, SES), and set a strong `JWT_SECRET`.

---

## Seeding Sample Data

```bash
node seed.js
```

Creates:
- 4 departments (CS, EE, BA, MTH)
- 1 active academic session
- 45 time slots (Mon–Fri, 08:00–17:00, hourly)
- 9 venues (classrooms, labs, hall)
- 9 users across all roles
- 6 lecturer profiles with preferences
- 10 student groups
- 22 courses (theory + practical)

**Login credentials after seeding:**

| Role        | Email                          | Password       |
|-------------|--------------------------------|----------------|
| Admin       | admin@university.edu           | Admin@1234     |
| Coordinator | cs.coord@university.edu        | Coord@1234     |
| Coordinator | ee.coord@university.edu        | Coord@1234     |
| Lecturer    | j.owusu@university.edu         | Lecturer@1234  |
| Lecturer    | a.mensah@university.edu        | Lecturer@1234  |
| Lecturer    | k.asante@university.edu        | Lecturer@1234  |

---

## API Reference

All endpoints are prefixed with `/api`. Authentication uses HTTP-only cookie sessions.

### Authentication

| Method | Path                        | Auth | Description                        |
|--------|-----------------------------|------|------------------------------------|
| POST   | `/auth/register`            | –    | Register new account               |
| POST   | `/auth/login`               | –    | Login (returns session cookie)     |
| POST   | `/auth/logout`              | ✓    | Clear session                      |
| GET    | `/auth/me`                  | ✓    | Get current user                   |
| POST   | `/auth/forgot-password`     | –    | Send reset email                   |
| POST   | `/auth/reset-password`      | –    | Reset with token                   |
| POST   | `/auth/setup-mfa`           | Admin| Get TOTP QR / secret               |
| POST   | `/auth/confirm-mfa`         | Admin| Verify and enable MFA              |

### Users (Admin only)

| Method | Path                        | Description                        |
|--------|-----------------------------|------------------------------------|
| GET    | `/users`                    | List users (filter: role, active)  |
| POST   | `/users`                    | Create user                        |
| GET    | `/users/:id`                | Get user                           |
| PATCH  | `/users/:id`                | Update user                        |
| PATCH  | `/users/:id/deactivate`     | Deactivate account                 |
| DELETE | `/users/:id`                | Delete user                        |

### Entities (standard CRUD pattern)

| Prefix             | Roles allowed               |
|--------------------|-----------------------------|
| `/departments`     | Read: all · Write: Admin    |
| `/lecturers`       | Read: all · Write: Admin/Co |
| `/courses`         | Read: all · Write: Admin/Co |
| `/venues`          | Read: all · Write: Admin    |
| `/timeslots`       | Read: all · Write: Admin    |
| `/student-groups`  | Read: all · Write: Admin/Co |
| `/sessions`        | Read: all · Write: Admin    |

Each supports `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id`.

Special lecturer routes:
- `GET /lecturers/me` — get own profile (Lecturer)
- `PATCH /lecturers/me/availability` — update availability (Lecturer)

### Timetables

| Method | Path                              | Auth        | Description                    |
|--------|-----------------------------------|-------------|--------------------------------|
| POST   | `/timetables/generate`            | Admin/Co    | Generate 3 alternatives        |
| GET    | `/timetables`                     | All         | List timetables                |
| GET    | `/timetables/:id`                 | All         | Full timetable with entries    |
| GET    | `/timetables/:id/report`          | All         | Workload + utilisation report  |
| GET    | `/timetables/:id/export`          | All         | Export (format=csv\|html\|txt) |
| GET    | `/timetables/:id/conflicts`       | All         | Conflict audit                 |
| PATCH  | `/timetables/:id/entries/:index`  | Admin/Co    | Manual entry adjustment        |
| PATCH  | `/timetables/:id/publish`         | Admin       | Publish timetable              |
| DELETE | `/timetables/:id`                 | Admin       | Delete timetable               |

### Audit

| Method | Path           | Auth  | Description                          |
|--------|----------------|-------|--------------------------------------|
| GET    | `/audit`       | Admin | Paginated logs (filter: action, user)|

---

## Generation Algorithm

The engine lives in `src/services/generator.js`.

### Algorithm: Greedy Heuristic + Backtracking

```
1. Pre-sort courses: practicals first, then by student count (desc)
   → hardest-to-place courses get first pick of slots/venues

2. For each course:
   a. Iterate over all time slots (Mon→Fri, 08:00→17:00)
   b. Skip slot if:
      - Lecturer already teaching (hard constraint)
      - Student group already has class (hard constraint)
      - Lecturer marked unavailable (hard constraint)
   c. Iterate over suitable venues:
      - Venue type matches course type (practical → lab only)
      - Venue capacity >= expected students
      - Venue not already booked in slot
   d. If valid placement found → place and recurse to next course
   e. If placement fails → backtrack, try next slot/venue combination
   f. If max backtracks exceeded → mark course unscheduled, continue

3. Compute fitness score:
   + Bonus for venue fill rate >= 70%
   - Penalty for each early-morning slot for a lecturer with noEarlyMornings
   - Penalty (-5) per unscheduled course
   - Penalty for venue fill rate < 30%

4. Run 3 times with slight shuffle randomisation → return sorted by score
```

### Constraints Summary

**Hard (always enforced):**
- No lecturer teaches two classes simultaneously
- No venue double-booked in same slot
- No student group has overlapping courses
- Practical sessions assigned only to lab venues
- Venue capacity >= course expected students
- Lecturer unavailability periods respected

**Soft (fitness scoring):**
- Avoid early morning slots for lecturers who prefer this
- Maximise venue utilisation (fill rate bonus)
- Penalise under-utilised venues (fill rate < 30%)

---

## Security Architecture

```
Browser ──HTTPS──► Express
                     │
                ┌────▼────────────────────────────┐
                │  Helmet (CSP, X-Frame, HSTS)     │
                │  Rate Limiter (auth: 20/15min)   │
                │  CORS (same-origin)              │
                │  Cookie Parser                   │
                └────┬────────────────────────────┘
                     │
              ┌──────▼──────────┐
              │  authenticate   │  Verifies JWT from HTTP-only cookie
              │  middleware     │  Checks user.isActive
              └──────┬──────────┘
                     │
              ┌──────▼──────────┐
              │  authorize()    │  Role check: admin / coordinator / lecturer
              └──────┬──────────┘
                     │
              ┌──────▼──────────┐
              │  Controller     │  Business logic
              │  + Audit Log    │  Hash-chained tamper-evident log
              └─────────────────┘
```

**Password storage:** Argon2id with default work factors — resistant to GPU cracking.

**Session:** Short-lived JWT (1 day) in `httpOnly; Secure; SameSite=Strict` cookie — not accessible via JavaScript.

**Reset tokens:** Raw token sent by email. Only SHA-256 hash stored in DB. Expires in 30 minutes.

**Audit logs:** Each entry stores `prevHash = SHA-256(previous entry)`. Modifying any historical record breaks the chain, making tampering detectable.

---

## Role-Based Access Control

| Feature                     | Admin | Coordinator | Lecturer |
|-----------------------------|:-----:|:-----------:|:--------:|
| View timetables             |  ✓   |     ✓      |   ✓     |
| Generate timetables         |  ✓   |     ✓      |         |
| Manual timetable edits      |  ✓   |     ✓      |         |
| Publish timetables          |  ✓   |             |         |
| Delete timetables           |  ✓   |             |         |
| Manage departments/venues   |  ✓   |             |         |
| Manage time slots           |  ✓   |             |         |
| Manage academic sessions    |  ✓   |             |         |
| Manage lecturers/courses    |  ✓   |     ✓      |         |
| Manage student groups       |  ✓   |     ✓      |         |
| Update own availability     |       |             |   ✓     |
| Manage user accounts        |  ✓   |             |         |
| View audit logs             |  ✓   |             |         |
| Setup/confirm MFA           |  ✓   |             |         |

---

## Postman Collection

Import `TimetableIQ.postman_collection.json` into Postman.

1. Set collection variable `baseUrl` to `http://localhost:5000`
2. Run **Login (Admin)** — the session cookie is stored automatically
3. Run **List Sessions** — the `sessionId` variable is auto-populated by the test script
4. Run **Generate Timetables (Institution-wide)** — `timetableId` is auto-saved
5. Run remaining requests in order

The **Security Tests** folder includes:
- Unauthenticated access (expects 401)
- Insufficient role (expects 403)
- SQL injection attempt (expects safe handling)
- XSS attempt
- Rate limit / brute force (expects 429 after threshold)

---

## Deployment

### Environment Checklist

```bash
NODE_ENV=production
JWT_SECRET=<64+ char random hex>
MONGO_URI=<Atlas connection string>
SMTP_HOST=<real SMTP provider>
APP_URL=https://yourdomain.com
```

### With PM2

```bash
npm install -g pm2
pm2 start server.js --name timetableiq
pm2 save
pm2 startup
```

### With Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
EXPOSE 5000
CMD ["node", "server.js"]
```

### Nginx Reverse Proxy

```nginx
server {
    listen 443 ssl;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## Troubleshooting

**argon2 build error on install:**
```bash
npm install --ignore-scripts
# Then install build tools if needed:
# sudo apt-get install build-essential python3
# npm rebuild argon2
```

**MongoDB connection refused:**
```bash
# Start MongoDB locally
sudo systemctl start mongod
# Or use Docker:
docker run -d -p 27017:27017 --name mongo mongo:6
```

**No courses found during generation:**
Make sure you have:
1. At least one academic session
2. Time slots configured (use Seed Defaults on /timeslots.html)
3. Venues configured
4. Courses linked to lecturers and student groups

**Email not sending:**
In development, emails are logged to the console instead of sending (when SMTP_HOST is not configured). Check the terminal output for the reset link.

---

## License

MIT — built for educational and institutional use.
