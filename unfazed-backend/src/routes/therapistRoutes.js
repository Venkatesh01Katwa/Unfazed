const express = require('express');
const { body } = require('express-validator');
const therapistController = require('../controllers/therapistController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

const ALLOWED_MODES = ['in-person', 'video', 'audio'];
const ALLOWED_DURATIONS = [30, 45, 60, 90];

const updateProfileValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('slug')
    .optional()
    .trim()
    .matches(/^[a-zA-Z0-9-\s]+$/)
    .withMessage('Slug can only contain letters, numbers, and hyphens')
    .isLength({ min: 2, max: 60 })
    .withMessage('Slug must be between 2 and 60 characters'),
  body('location')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Location cannot exceed 100 characters'),
  body('bio')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Bio cannot exceed 2000 characters'),
  body('profilePhoto')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ require_protocol: true })
    .withMessage('Profile photo must be a valid URL (https://...)'),
  body('sessionPrice')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Session price must be a non-negative integer (in paise)'),
  body('bufferTime')
    .optional()
    .isInt({ min: 0, max: 120 })
    .withMessage('Buffer time must be between 0 and 120 minutes'),
  body('sessionModes')
    .optional()
    .isArray({ min: 1 })
    .withMessage('Select at least one session mode')
    .custom((modes) => modes.every((m) => ALLOWED_MODES.includes(m)))
    .withMessage('Invalid session mode'),
  body('sessionDurations')
    .optional()
    .isArray({ min: 1 })
    .withMessage('Select at least one session duration')
    .custom((durations) =>
      durations.every((d) => ALLOWED_DURATIONS.includes(Number(d)))
    )
    .withMessage('Session durations must be 30, 45, 60, or 90 minutes'),
  body('isProfilePublished')
    .optional()
    .isBoolean()
    .withMessage('Publish status must be a boolean'),
];

// Authenticated therapist endpoints
router.get('/profile', authMiddleware, therapistController.getProfile);
router.put(
  '/profile',
  authMiddleware,
  updateProfileValidation,
  therapistController.updateProfile
);
router.get('/subscription', authMiddleware, therapistController.getSubscription);
router.put('/subscription', authMiddleware, therapistController.updateSubscription);

// Public branded link & directory endpoints
router.get('/public', therapistController.listPublicProfiles);
router.get('/public/:slug', therapistController.getPublicProfile);

module.exports = router;
