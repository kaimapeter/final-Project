const { validationResult } = require('express-validator');

// runs express-validator chains, returns 400 on failure
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: 'Validation failed', details: errors.array() });
  }
  next();
}

// central error handler — never leaks stack traces to the client
function errorHandler(err, req, res, _next) {
  console.error(err); // logged server-side only

  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: 'Invalid data' });
  }
  if (err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate value' });
  }
  const status = err.status || 500;
  res.status(status).json({
    error: status === 500 ? 'Internal server error' : err.message,
  });
}

module.exports = { validate, errorHandler };
