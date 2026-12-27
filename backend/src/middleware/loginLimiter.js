const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const WINDOW_MINUTES = 15;
const MAX_FAILED_LOGINS = 10;

// Stops password guessing: after too many wrong passwords the account cannot be
// tried again from the same address until the window ends.
function createLoginLimiter({ limit = MAX_FAILED_LOGINS, windowMs = WINDOW_MINUTES * 60 * 1000 } = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Behind one proxy or network many people share an address, so the email is part
    // of the key: one person's mistakes do not lock out the others.
    keyGenerator: (req) => {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      return `${ipKeyGenerator(req.ip)}|${email.slice(0, 254)}`;
    },
    // Only wrong passwords count, not successful logins or server errors
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => res.statusCode !== 401,
    message: { error: 'Too many failed logins. Please try again in 15 minutes.' },
  });
}

module.exports = { createLoginLimiter, MAX_FAILED_LOGINS };
