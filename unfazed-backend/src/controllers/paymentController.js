const { addDays } = require('date-fns');
const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const Client = require('../models/Client');
const ClientPackage = require('../models/ClientPackage');
const Package = require('../models/Package');
const Payment = require('../models/Payment');
const Session = require('../models/Session');
const Therapist = require('../models/Therapist');
const invoiceService = require('../services/invoiceService');
const notificationService = require('../services/notificationService');
const razorpayService = require('../services/razorpayService');

function formatValidationErrors(req) {
  const result = validationResult(req);
  if (result.isEmpty()) return null;
  return result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));
}

function calculateFees(amountPaise) {
  const feePercent = Math.max(
    0,
    Number(process.env.PLATFORM_FEE_PERCENT ?? 5)
  );
  const platformFee = Math.round((amountPaise * feePercent) / 100);
  const netAmount = Math.max(0, amountPaise - platformFee);
  return { platformFee, netAmount };
}

/**
 * Idempotently marks a payment as paid and credits a ClientPackage if applicable.
 */
async function finalizePaidPayment(payment, razorpayPaymentId, razorpaySignature = '') {
  if (payment.status === 'paid') {
    return payment;
  }

  payment.status = 'paid';
  payment.razorpayPaymentId = razorpayPaymentId || payment.razorpayPaymentId;
  if (razorpaySignature) {
    payment.razorpaySignature = razorpaySignature;
  }
  payment.paidAt = new Date();
  if (!payment.invoiceNumber) {
    payment.invoiceNumber = `INV-${Date.now()}-${payment._id
      .toString()
      .slice(-4)
      .toUpperCase()}`;
  }

  if (payment.packageId && !payment.clientPackageId) {
    const pkg = await Package.findById(payment.packageId).lean();
    if (pkg) {
      try {
        const clientPkg = await ClientPackage.create({
          therapistId: payment.therapistId,
          clientId: payment.clientId,
          packageId: pkg._id,
          totalSessions: pkg.sessionCount,
          remainingSessions: pkg.sessionCount,
          expiresAt: addDays(new Date(), pkg.validityDays || 90),
          status: 'active',
          paymentId: payment._id,
        });
        payment.clientPackageId = clientPkg._id;
      } catch (err) {
        // Ignore duplicate key error if concurrent webhook/verify raced
        if (err.code !== 11000) throw err;
        const existingPkg = await ClientPackage.findOne({
          paymentId: payment._id,
        }).lean();
        if (existingPkg) payment.clientPackageId = existingPkg._id;
      }
    }
  }

  await payment.save();

  Client.findById(payment.clientId)
    .select('name email phone')
    .lean()
    .then((c) => {
      if (!c) return;
      return notificationService.notify('payment_received', {
        clientName: c.name,
        clientEmail: c.email,
        clientPhone: c.phone,
      });
    })
    .catch(() => {});

  return payment;
}

/**
 * POST /api/payments/create-order
 */
exports.createOrder = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const { slug, sessionId, packageId, clientName, clientEmail } = req.body;
    const therapist = await Therapist.findOne({
      slug: String(slug).toLowerCase().trim(),
      isProfilePublished: true,
    });

    if (!therapist) {
      return res.status(404).json({
        success: false,
        message: 'Therapist not found',
      });
    }

    let amountPaise = 0;
    let client = null;
    let resolvedSessionId = null;
    let resolvedPackageId = null;

    if (packageId) {
      if (!mongoose.Types.ObjectId.isValid(packageId)) {
        return res.status(400).json({ success: false, message: 'Invalid package ID' });
      }
      const pkg = await Package.findOne({
        _id: packageId,
        therapistId: therapist._id,
        isActive: true,
      }).lean();
      if (!pkg) {
        return res.status(404).json({ success: false, message: 'Package not found' });
      }
      if (!clientEmail || !clientName) {
        return res.status(400).json({
          success: false,
          message: 'Client name and email are required to purchase a package',
        });
      }
      amountPaise = pkg.totalPrice;
      resolvedPackageId = pkg._id;
      client = await Client.findOneAndUpdate(
        { therapistId: therapist._id, email: clientEmail.toLowerCase().trim() },
        {
          $setOnInsert: {
            therapistId: therapist._id,
            email: clientEmail.toLowerCase().trim(),
            status: 'active',
          },
          $set: { name: clientName.trim() },
        },
        { upsert: true, returnDocument: 'after' }
      );
    } else if (sessionId) {
      if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return res.status(400).json({ success: false, message: 'Invalid session ID' });
      }
      const session = await Session.findOne({
        _id: sessionId,
        therapistId: therapist._id,
      }).lean();
      if (!session) {
        return res.status(404).json({ success: false, message: 'Session not found' });
      }
      const basePrice = typeof therapist.sessionPrice === 'number' ? therapist.sessionPrice : 150000;
      amountPaise = Math.round((basePrice * session.duration) / 60);
      resolvedSessionId = session._id;
      client = await Client.findById(session.clientId).lean();
    } else {
      return res.status(400).json({
        success: false,
        message: 'Either sessionId or packageId is required',
      });
    }

    if (amountPaise <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Payment amount must be greater than zero',
      });
    }

    const order = await razorpayService.createOrder({
      amountPaise,
      currency: 'INR',
      receipt: `rcpt_${Date.now()}`,
      notes: {
        therapistId: therapist._id.toString(),
        clientId: client._id.toString(),
      },
    });

    const { platformFee, netAmount } = calculateFees(amountPaise);
    const payment = await Payment.create({
      therapistId: therapist._id,
      clientId: client._id,
      sessionId: resolvedSessionId,
      packageId: resolvedPackageId,
      razorpayOrderId: order.id,
      amount: amountPaise,
      platformFee,
      netAmount,
      currency: 'INR',
      status: 'created',
    });

    return res.status(201).json({
      success: true,
      data: {
        paymentId: payment._id,
        orderId: order.id,
        amount: amountPaise,
        currency: 'INR',
        keyId: process.env.RAZORPAY_KEY_ID || '',
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/payments/verify
 */
exports.verifyPayment = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
    const payment = await Payment.findOne({ razorpayOrderId });
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment order not found',
      });
    }

    const isValid = razorpayService.verifyPaymentSignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });

    if (!isValid) {
      if (payment.status === 'created') {
        payment.status = 'failed';
        await payment.save();
      }
      return res.status(400).json({
        success: false,
        message: 'Invalid payment signature',
      });
    }

    const updated = await finalizePaidPayment(
      payment,
      razorpayPaymentId,
      razorpaySignature
    );

    return res.json({
      success: true,
      data: { payment: updated },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/payments/webhook
 * Expects raw Buffer body (express.raw) for exact HMAC verification.
 */
exports.handleWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(JSON.stringify(req.body || {}));

    const isValid = razorpayService.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid webhook signature',
      });
    }

    const event = JSON.parse(rawBody.toString('utf8'));
    const eventType = event?.event;
    const paymentEntity = event?.payload?.payment?.entity;
    const orderId = paymentEntity?.order_id;
    const razorpayPaymentId = paymentEntity?.id;

    if (!orderId) {
      return res.json({ success: true, received: true });
    }

    const payment = await Payment.findOne({ razorpayOrderId: orderId });
    if (!payment) {
      return res.json({ success: true, received: true });
    }

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      await finalizePaidPayment(payment, razorpayPaymentId);
    } else if (eventType === 'payment.failed' && payment.status === 'created') {
      payment.status = 'failed';
      payment.razorpayPaymentId = razorpayPaymentId || payment.razorpayPaymentId;
      await payment.save();
    }

    return res.json({ success: true, received: true });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/payments
 */
exports.listPayments = async (req, res, next) => {
  try {
    const payments = await Payment.find({ therapistId: req.therapist._id })
      .populate('clientId', 'name email')
      .populate('packageId', 'name sessionCount')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: { payments },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/payments/:id/invoice
 */
exports.downloadInvoice = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    const payment = await Payment.findOne({
      _id: req.params.id,
      therapistId: req.therapist._id,
    })
      .populate('clientId', 'name email')
      .populate('packageId', 'name sessionCount')
      .lean();

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    if (payment.status !== 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Invoice is only available for paid transactions',
      });
    }

    const description = payment.packageId
      ? `${payment.packageId.name} (${payment.packageId.sessionCount} sessions)`
      : 'Individual Therapy Session';

    const pdfBuffer = await invoiceService.generateInvoicePdf({
      payment,
      therapist: req.therapist,
      client: payment.clientId,
      description,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${payment.invoiceNumber || 'invoice'}.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/payments/packages
 */
exports.listPackages = async (req, res, next) => {
  try {
    const packages = await Package.find({ therapistId: req.therapist._id })
      .sort({ sessionCount: 1 })
      .lean();
    return res.json({ success: true, data: { packages } });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/payments/public-packages/:slug
 */
exports.getPublicPackages = async (req, res, next) => {
  try {
    const therapist = await Therapist.findOne({
      slug: String(req.params.slug || '').toLowerCase().trim(),
      isProfilePublished: true,
    })
      .select('_id')
      .lean();

    if (!therapist) {
      return res.status(404).json({ success: false, message: 'Therapist not found' });
    }

    const packages = await Package.find({
      therapistId: therapist._id,
      isActive: true,
    })
      .select('name sessionCount pricePerSession totalPrice validityDays')
      .sort({ sessionCount: 1 })
      .lean();

    return res.json({ success: true, data: { packages } });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/payments/packages
 */
exports.createPackage = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const { name, sessionCount, pricePerSession, validityDays = 90 } = req.body;
    const count = Number(sessionCount);
    const perSession = Number(pricePerSession);

    const pkg = await Package.create({
      therapistId: req.therapist._id,
      name: name.trim(),
      sessionCount: count,
      pricePerSession: perSession,
      totalPrice: count * perSession,
      validityDays: Number(validityDays),
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      data: { package: pkg },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/payments/client-packages/:clientId
 * Returns client packages and updates any past-due expiry status.
 */
exports.getClientPackages = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.clientId)) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    // Mark expired packages atomically
    await ClientPackage.updateMany(
      {
        therapistId: req.therapist._id,
        clientId: req.params.clientId,
        status: 'active',
        expiresAt: { $lt: new Date() },
      },
      { $set: { status: 'expired' } }
    );

    const clientPackages = await ClientPackage.find({
      therapistId: req.therapist._id,
      clientId: req.params.clientId,
    })
      .populate('packageId', 'name sessionCount')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: { clientPackages },
    });
  } catch (error) {
    next(error);
  }
};
