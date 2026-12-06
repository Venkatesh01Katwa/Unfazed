const express = require('express');
const { body } = require('express-validator');
const clientController = require('../controllers/clientController');
const { authMiddleware, anyAuthMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

const intakeValidation = [
  body('slug').trim().notEmpty().withMessage('Therapist slug is required'),
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ max: 100 }),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Valid email address is required')
    .normalizeEmail(),
  body('age')
    .optional({ values: 'falsy' })
    .isInt({ min: 5, max: 120 })
    .withMessage('Age must be between 5 and 120'),
  body('presentingConcern')
    .trim()
    .notEmpty()
    .withMessage('Please share your presenting concern')
    .isLength({ max: 2000 }),
  body('consentGiven')
    .custom((val) => val === true)
    .withMessage('Digital consent checkbox must be accepted'),
];

const updateClientValidation = [
  body('status')
    .optional()
    .isIn(['active', 'inactive', 'archived'])
    .withMessage('Invalid client status'),
  body('tags').optional().isArray().withMessage('Tags must be an array'),
];

// Public client intake submission (does not expose any client data)
router.post('/intake', intakeValidation, clientController.submitIntake);

// Authenticated client portal summary (must be before /:id)
router.get('/my-portal', anyAuthMiddleware, (req, res, next) => {
  if (req.authRole !== 'client' || !req.clientUser) {
    return res.status(403).json({
      success: false,
      message: 'Client account required to view client portal',
    });
  }
  return clientController.getMyClientPortal(req, res, next);
});

// Therapist-authenticated CRM routes
router.get('/', authMiddleware, clientController.listClients);
router.get('/:id', authMiddleware, clientController.getClientDetail);
router.patch(
  '/:id',
  authMiddleware,
  updateClientValidation,
  clientController.updateClient
);
router.get('/:id/intake', authMiddleware, clientController.getClientIntake);

module.exports = router;
