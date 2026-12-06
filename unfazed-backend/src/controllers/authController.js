const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const Therapist = require('../models/Therapist');
const User = require('../models/User');
const { generateUniqueSlug } = require('../utils/generateSlug');
const { COOKIE_NAME } = require('../middleware/authMiddleware');

const BCRYPT_ROUNDS = 12;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function signToken(account, role = 'therapist') {
  return jwt.sign(
    { id: account._id.toString(), email: account.email, role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: SEVEN_DAYS_MS,
    path: '/',
  };
}

function sanitizeTherapist(doc) {
  return {
    id: doc._id,
    role: 'therapist',
    email: doc.email,
    name: doc.name,
    slug: doc.slug,
    phone: doc.phone,
    location: doc.location,
    bio: doc.bio,
    profilePhoto: doc.profilePhoto,
    qualifications: doc.qualifications,
    specializations: doc.specializations,
    languages: doc.languages,
    sessionModes: doc.sessionModes,
    sessionDurations: doc.sessionDurations,
    sessionPrice: doc.sessionPrice,
    bufferTime: doc.bufferTime,
    timezone: doc.timezone,
    subscriptionTier: doc.subscriptionTier,
    isProfilePublished: doc.isProfilePublished,
    createdAt: doc.createdAt,
  };
}

function sanitizeClientUser(doc) {
  return {
    id: doc._id,
    role: 'client',
    email: doc.email,
    name: doc.name,
    phone: doc.phone,
    createdAt: doc.createdAt,
  };
}

function formatValidationErrors(req) {
  const result = validationResult(req);
  if (result.isEmpty()) return null;
  return result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));
}

/**
 * POST /api/auth/register
 * Supports role: 'therapist' (default) or 'client'.
 */
exports.register = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const { name, email, password, role = 'therapist', phone = '' } = req.body;
    const normalizedEmail = email.toLowerCase().trim();
    const accountRole = role === 'client' ? 'client' : 'therapist';

    const [existingTherapist, existingUser] = await Promise.all([
      Therapist.findOne({ email: normalizedEmail }).select('_id').lean(),
      User.findOne({ email: normalizedEmail }).select('_id').lean(),
    ]);

    if (existingTherapist || existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
        errors: [{ field: 'email', message: 'Email is already registered' }],
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    if (accountRole === 'client') {
      const clientUser = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        phone: String(phone || '').trim(),
      });
      const token = signToken(clientUser, 'client');
      res.cookie(COOKIE_NAME, token, getCookieOptions());

      return res.status(201).json({
        success: true,
        data: {
          role: 'client',
          user: sanitizeClientUser(clientUser),
        },
      });
    }

    const slug = await generateUniqueSlug(name);
    const therapist = await Therapist.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      slug,
    });

    const token = signToken(therapist, 'therapist');
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return res.status(201).json({
      success: true,
      data: {
        role: 'therapist',
        therapist: sanitizeTherapist(therapist),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/login
 * Supports role: 'therapist' (default) or 'client'.
 */
exports.login = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const { email, password, role } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    if (role === 'client') {
      const clientUser = await User.findOne({ email: normalizedEmail }).select(
        '+passwordHash'
      );
      if (!clientUser || !(await bcrypt.compare(password, clientUser.passwordHash))) {
        return res.status(401).json({
          success: false,
          message: 'Invalid email or password',
        });
      }

      const token = signToken(clientUser, 'client');
      res.cookie(COOKIE_NAME, token, getCookieOptions());

      return res.json({
        success: true,
        data: {
          role: 'client',
          user: sanitizeClientUser(clientUser),
        },
      });
    }

    const therapist = await Therapist.findOne({ email: normalizedEmail }).select(
      '+passwordHash'
    );
    if (!therapist || !(await bcrypt.compare(password, therapist.passwordHash))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const token = signToken(therapist, 'therapist');
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return res.json({
      success: true,
      data: {
        role: 'therapist',
        therapist: sanitizeTherapist(therapist),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/logout
 */
exports.logout = (req, res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
  });

  return res.json({
    success: true,
    data: { message: 'Logged out successfully' },
  });
};

/**
 * GET /api/auth/me
 */
exports.getMe = (req, res) => {
  if (req.authRole === 'client' && req.clientUser) {
    return res.json({
      success: true,
      data: {
        role: 'client',
        user: sanitizeClientUser(req.clientUser),
      },
    });
  }

  return res.json({
    success: true,
    data: {
      role: 'therapist',
      therapist: sanitizeTherapist(req.therapist),
    },
  });
};
