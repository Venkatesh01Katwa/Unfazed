const express = require('express');
const { body } = require('express-validator');
const schedulingController = require('../controllers/schedulingController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

const overrideValidation = [
  body('date')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('Date must be in YYYY-MM-DD format'),
  body('type')
    .isIn(['available', 'blocked'])
    .withMessage('Override type must be available or blocked'),
  body('slots').optional().isArray().withMessage('Slots must be an array'),
];

const bookValidation = [
  body('slug').trim().notEmpty().withMessage('Therapist slug is required'),
  body('startUtc').isISO8601().withMessage('Valid start time is required'),
  body('duration')
    .isInt()
    .custom((v) => [30, 45, 60, 90].includes(Number(v)))
    .withMessage('Duration must be 30, 45, 60, or 90 minutes'),
  body('mode')
    .optional()
    .isIn(['video', 'in-person', 'audio'])
    .withMessage('Invalid session mode'),
  body('clientName')
    .trim()
    .notEmpty()
    .withMessage('Your name is required')
    .isLength({ max: 100 }),
  body('clientEmail')
    .trim()
    .isEmail()
    .withMessage('A valid email address is required')
    .normalizeEmail(),
];

const statusValidation = [
  body('status')
    .isIn(['booked', 'completed', 'cancelled', 'no-show'])
    .withMessage('Invalid session status'),
];

// Therapist-authenticated scheduling routes
router.get('/availability', authMiddleware, schedulingController.getAvailability);
router.put('/availability', authMiddleware, schedulingController.updateAvailability);
router.post(
  '/overrides',
  authMiddleware,
  overrideValidation,
  schedulingController.addOverride
);
router.delete('/overrides/:id', authMiddleware, schedulingController.deleteOverride);
router.get('/sessions', authMiddleware, schedulingController.getSessions);
router.patch(
  '/sessions/:id/status',
  authMiddleware,
  statusValidation,
  schedulingController.updateSessionStatus
);

// Public client-facing slot & booking routes
router.get('/slots/:slug', schedulingController.getPublicSlots);
router.post('/book', bookValidation, schedulingController.bookSession);

module.exports = router;
