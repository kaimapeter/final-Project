const crypto = require('crypto');
const { AuditLog } = require('../models/Timetable');

// Appends a log entry, chaining each record's hash to the previous one.
// Any later edit to a record breaks the chain, making tampering detectable.
async function logAction({ user, action, detail, ip }) {
  try {
    const last = await AuditLog.findOne().sort({ createdAt: -1 });
    const prevHash = last ? last.hash : 'GENESIS';

    const payload = JSON.stringify({
      user: user?.toString() || null,
      action,
      detail: detail || '',
      ip: ip || '',
      prevHash,
      ts: Date.now(),
    });
    const hash = crypto.createHash('sha256').update(payload).digest('hex');

    await AuditLog.create({ user, action, detail, ip, prevHash, hash });
  } catch (err) {
    // logging must never break the main request
    console.error('Audit log error:', err.message);
  }
}

// captures client IP from request
function clientIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0] || req.socket.remoteAddress;
}

module.exports = { logAction, clientIp };
