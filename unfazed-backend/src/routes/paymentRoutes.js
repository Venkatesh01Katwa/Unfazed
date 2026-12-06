const express = require('express');
const { body } = require('express-validator');
const paymentController = require('../controllers/paymentController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { requireEntitlement } = require('../middleware/entitlementMiddleware');

const router = express.Router();

const createOrderValidation = [
  body('slug').trim().notEmpty().withMessage('Therapist slug is required'),
];

const verifyValidation = [
  body('razorpayOrderId').trim().notEmpty().withMessage('Order ID is required'),
  body('razorpayPaymentId').trim().notEmpty().withMessage('Payment ID is required'),
  body('razorpaySignature').trim().notEmpty().withMessage('Signature is required'),
];

const createPackageValidation = [
  body('name').trim().notEmpty().withMessage('Package name is required').isLength({ max: 100 }),
  body('sessionCount')
    .isInt()
    .custom((v) => [3, 6, 12].includes(Number(v)))
    .withMessage('Session count must be 3, 6, or 12'),
  body('pricePerSession')
    .isInt({ min: 100 })
    .withMessage('Price per session must be at least 100 paise'),
  body('validityDays')
    .optional()
    .isInt({ min: 1, max: 365 })
    .withMessage('Validity must be between 1 and 365 days'),
];

// Public / client checkout routes (webhook is mounted with express.raw in app.js)
router.post('/create-order', createOrderValidation, paymentController.createOrder);
router.post('/verify', verifyValidation, paymentController.verifyPayment);
router.get('/public-packages/:slug', paymentController.getPublicPackages);

// Therapist-authenticated routes
router.get('/', authMiddleware, paymentController.listPayments);
router.get('/:id/invoice', authMiddleware, paymentController.downloadInvoice);
router.get('/packages', authMiddleware, paymentController.listPackages);
router.post(
  '/packages',
  authMiddleware,
  requireEntitlement('packageCreation'),
  createPackageValidation,
  paymentController.createPackage
);
router.get(
  '/client-packages/:clientId',
  authMiddleware,
  paymentController.getClientPackages
);

module.exports = router;
