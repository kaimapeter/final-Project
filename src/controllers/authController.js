const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const User = require('../models/User');
const { sendMail, passwordResetEmail } = require('../services/email');
const { logAction, clientIp } = require('../services/audit');

const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 24 * 60 * 60 * 1000, // 1 day
};

function issueToken(user) {
  return jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
}

// POST /api/auth/register
async function register(req, res, next) {
  try {
    const { name, email, password, role } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ error: 'Email already registered' });

    const user = new User({ name, email, role: role || 'lecturer' });
    await user.setPassword(password);
    await user.save();

    await logAction({ user: user._id, action: 'REGISTER', ip: clientIp(req) });
    res.status(201).json({ message: 'Account created', user });
  } catch (err) { next(err); }
}

// POST /api/auth/login
async function login(req, res, next) {
  try {
    const { email, password, mfaToken } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash +mfaSecret');
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    if (user.isLocked) {
      return res.status(403).json({ error: 'Account locked. Try again later.' });
    }

    const valid = await user.verifyPassword(password);
    if (!valid) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 min lockout
      }
      await user.save();
      await logAction({ user: user._id, action: 'LOGIN_FAILED', ip: clientIp(req) });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // MFA check (admins with MFA enabled)
    if (user.mfaEnabled) {
      if (!mfaToken) return res.status(200).json({ mfaRequired: true });
      const ok = speakeasy.totp.verify({
        secret: user.mfaSecret,
        encoding: 'base32',
        token: mfaToken,
        window: 1,
      });
      if (!ok) return res.status(401).json({ error: 'Invalid MFA token' });
    }

    // Reset lockout on success
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();

    const token = issueToken(user);
    res.cookie('token', token, COOKIE_OPTS);
    await logAction({ user: user._id, action: 'LOGIN', ip: clientIp(req) });
    res.json({ user });
  } catch (err) { next(err); }
}

// POST /api/auth/logout
async function logout(req, res, next) {
  try {
    await logAction({ user: req.user?._id, action: 'LOGOUT', ip: clientIp(req) });
    res.clearCookie('token');
    res.json({ message: 'Logged out' });
  } catch (err) { next(err); }
}

// GET /api/auth/me
async function me(req, res) {
  res.json({ user: req.user });
}

// POST /api/auth/forgot-password
async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email }).select('+resetTokenHash +resetTokenExpires');
    // Always respond OK to avoid email enumeration
    if (!user) return res.json({ message: 'If that email exists, a reset link was sent.' });

    const raw = user.createResetToken();
    await user.save();

    const link = `${process.env.APP_URL}/reset-password.html?token=${raw}&id=${user._id}`;
    const mail = passwordResetEmail(user.name, link);
    await sendMail({ to: user.email, ...mail });

    await logAction({ user: user._id, action: 'PASSWORD_RESET_REQUEST', ip: clientIp(req) });
    res.json({ message: 'If that email exists, a reset link was sent.' });
  } catch (err) { next(err); }
}

// POST /api/auth/reset-password
async function resetPassword(req, res, next) {
  try {
    const { id, token, password } = req.body;
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      _id: id,
      resetTokenHash: hash,
      resetTokenExpires: { $gt: Date.now() },
    }).select('+resetTokenHash +resetTokenExpires');

    if (!user) return res.status(400).json({ error: 'Invalid or expired reset link' });

    await user.setPassword(password);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();

    await logAction({ user: user._id, action: 'PASSWORD_RESET', ip: clientIp(req) });
    res.json({ message: 'Password updated. Please log in.' });
  } catch (err) { next(err); }
}

// POST /api/auth/setup-mfa  (admin only)
async function setupMfa(req, res, next) {
  try {
    const secret = speakeasy.generateSecret({ name: `TimetableSystem (${req.user.email})` });
    const user = await User.findById(req.user._id);
    user.mfaSecret = secret.base32;
    user.mfaEnabled = false; // not yet confirmed
    await user.save();
    res.json({ otpauthUrl: secret.otpauth_url, base32: secret.base32 });
  } catch (err) { next(err); }
}

// POST /api/auth/confirm-mfa
async function confirmMfa(req, res, next) {
  try {
    const { token } = req.body;
    const user = await User.findById(req.user._id).select('+mfaSecret');
    const ok = speakeasy.totp.verify({
      secret: user.mfaSecret, encoding: 'base32', token, window: 1,
    });
    if (!ok) return res.status(400).json({ error: 'MFA verification failed' });
    user.mfaEnabled = true;
    await user.save();
    await logAction({ user: user._id, action: 'MFA_ENABLED', ip: clientIp(req) });
    res.json({ message: 'MFA enabled' });
  } catch (err) { next(err); }
}

module.exports = { register, login, logout, me, forgotPassword, resetPassword, setupMfa, confirmMfa };
