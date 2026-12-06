/**
 * Lightweight sliding-window rate limiter middleware to protect auth and public endpoints.
 * Disabled automatically when NODE_ENV === 'test' unless forceInTest is true.
 */
function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 30, message, forceInTest = false } = {}) {
  const hits = new Map();

  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test' && !forceInTest) {
      return next();
    }

    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const windowStart = now - windowMs;

    const timestamps = (hits.get(key) || []).filter((ts) => ts > windowStart);
    if (timestamps.length >= max) {
      return res.status(429).json({
        success: false,
        message: message || 'Too many requests. Please try again later.',
      });
    }

    timestamps.push(now);
    hits.set(key, timestamps);
    next();
  };
}

module.exports = { createRateLimiter };
