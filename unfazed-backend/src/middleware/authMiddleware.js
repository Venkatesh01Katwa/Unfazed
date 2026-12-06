const jwt = require('jsonwebtoken');
const Therapist = require('../models/Therapist');
const User = require('../models/User');

const COOKIE_NAME = 'unfazed_token';

/**
 * Verifies JWT from HTTP-only cookie (or Authorization Bearer header fallback)
 * and attaches req.therapist (for therapist accounts) or req.clientUser (for client accounts),
 * plus req.authRole ('therapist' | 'client').
 */
const anyAuthMiddleware = async (req, res, next) => {
  try {
    let token = req.cookies?.[COOKIE_NAME];

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const role = decoded.role || 'therapist';

    if (role === 'client') {
      const clientUser = await User.findById(decoded.id).select('-passwordHash');
      if (!clientUser) {
        return res.status(401).json({
          success: false,
          message: 'Account no longer exists. Please log in again.',
        });
      }
      req.authRole = 'client';
      req.clientUser = clientUser;
      return next();
    }

    const therapist = await Therapist.findById(decoded.id).select('-passwordHash');
    if (!therapist) {
      return res.status(401).json({
        success: false,
        message: 'Account no longer exists. Please log in again.',
      });
    }

    req.authRole = 'therapist';
    req.therapist = therapist;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Session invalid or expired. Please log in again.',
      });
    }
    next(error);
  }
};

/**
 * Restricts route access strictly to authenticated therapists.
 */
const authMiddleware = async (req, res, next) => {
  await anyAuthMiddleware(req, res, (err) => {
    if (err) return next(err);
    if (req.authRole !== 'therapist' || !req.therapist) {
      return res.status(403).json({
        success: false,
        message: 'Therapist account required for this action.',
      });
    }
    next();
  });
};

module.exports = { authMiddleware, anyAuthMiddleware, COOKIE_NAME };
