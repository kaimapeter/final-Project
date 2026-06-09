const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const path = require('path');

const { errorHandler } = require('./middleware/error');

// Routes
const authRoutes      = require('./routes/auth');
const userRoutes      = require('./routes/users');
const entityRoutes    = require('./routes/entities');
const timetableRoutes = require('./routes/timetables');
const auditRoutes     = require('./routes/audit');

const app = express();

// ── Security Headers ─────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'", "'unsafe-inline'"],  // allow inline for simple frontend
      styleSrc:   ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc:    ["'self'", 'https://fonts.gstatic.com'],
    },
  },
  frameguard: { action: 'deny' }, // clickjacking protection
}));

// ── CORS ─────────────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.APP_URL || 'http://localhost:5000',
  credentials: true,
}));

// ── Rate Limiting ─────────────────────────────────────────────────────────────
const globalLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 200, standardHeaders: true });
const authLimit   = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { error: 'Too many attempts, try again later' } });
app.use(globalLimit);
app.use('/api/auth/login',           authLimit);
app.use('/api/auth/forgot-password', authLimit);

// ── Body Parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// ── Static Frontend ───────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, '../public')));

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',       authRoutes);
app.use('/api/users',      userRoutes);
app.use('/api',            entityRoutes);
app.use('/api/timetables', timetableRoutes);
app.use('/api/audit',      auditRoutes);

// ── Health Check ──────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: new Date() }));

// ── Catch-all: serve frontend ─────────────────────────────────────────────────
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// ── Central Error Handler ─────────────────────────────────────────────────────
app.use(errorHandler);

module.exports = app;
