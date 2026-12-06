const { validationResult } = require('express-validator');
const Therapist = require('../models/Therapist');
const Session = require('../models/Session');
const schedulingService = require('../services/schedulingService');
const notificationService = require('../services/notificationService');

function formatValidationErrors(req) {
  const result = validationResult(req);
  if (result.isEmpty()) return null;
  return result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));
}

/**
 * GET /api/scheduling/availability
 */
exports.getAvailability = async (req, res, next) => {
  try {
    const availability = await schedulingService.getOrCreateAvailability(
      req.therapist._id
    );
    return res.json({
      success: true,
      data: {
        availability,
        bufferTime: req.therapist.bufferTime,
        sessionDurations: req.therapist.sessionDurations,
        timezone: req.therapist.timezone,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/scheduling/availability
 */
exports.updateAvailability = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const { weeklySchedule, bufferTime, sessionDurations, timezone } = req.body;
    const availability = await schedulingService.getOrCreateAvailability(
      req.therapist._id
    );

    if (weeklySchedule) {
      availability.weeklySchedule = weeklySchedule;
      await availability.save();
    }

    const therapistUpdates = {};
    if (bufferTime !== undefined) therapistUpdates.bufferTime = Number(bufferTime);
    if (Array.isArray(sessionDurations) && sessionDurations.length > 0) {
      therapistUpdates.sessionDurations = sessionDurations.map(Number);
    }
    if (timezone) therapistUpdates.timezone = timezone.trim();

    if (Object.keys(therapistUpdates).length > 0) {
      await Therapist.findByIdAndUpdate(req.therapist._id, therapistUpdates);
    }

    return res.json({
      success: true,
      data: {
        availability,
        bufferTime:
          therapistUpdates.bufferTime ?? req.therapist.bufferTime,
        sessionDurations:
          therapistUpdates.sessionDurations ?? req.therapist.sessionDurations,
        timezone: therapistUpdates.timezone ?? req.therapist.timezone,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/scheduling/overrides
 */
exports.addOverride = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const { date, type, slots = [], note = '' } = req.body;
    const availability = await schedulingService.getOrCreateAvailability(
      req.therapist._id
    );

    // Replace existing override on the same date if any
    availability.overrides = availability.overrides.filter(
      (o) => o.date !== date
    );
    availability.overrides.push({ date, type, slots, note });
    availability.overrides.sort((a, b) => a.date.localeCompare(b.date));

    await availability.save();

    return res.status(201).json({
      success: true,
      data: { availability },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/scheduling/overrides/:id
 */
exports.deleteOverride = async (req, res, next) => {
  try {
    const availability = await schedulingService.getOrCreateAvailability(
      req.therapist._id
    );
    availability.overrides = availability.overrides.filter(
      (o) => o._id.toString() !== req.params.id
    );
    await availability.save();

    return res.json({
      success: true,
      data: { availability },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/scheduling/slots/:slug?date=YYYY-MM-DD&duration=60&timezone=Asia/Kolkata
 */
exports.getPublicSlots = async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim();
    const { date, duration = '60', timezone } = req.query;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
      return res.status(400).json({
        success: false,
        message: 'Valid date query parameter (YYYY-MM-DD) is required',
      });
    }

    const durationMinutes = Number(duration);
    if (![30, 45, 60, 90].includes(durationMinutes)) {
      return res.status(400).json({
        success: false,
        message: 'Duration must be 30, 45, 60, or 90 minutes',
      });
    }

    const therapist = await Therapist.findOne({
      slug,
      isProfilePublished: true,
    });
    if (!therapist) {
      return res.status(404).json({
        success: false,
        message: 'Therapist not found',
      });
    }

    const slots = await schedulingService.getAvailableSlots({
      therapist,
      dateStr: String(date),
      durationMinutes,
      clientTimezone: timezone ? String(timezone) : therapist.timezone,
    });

    return res.json({
      success: true,
      data: {
        date: String(date),
        duration: durationMinutes,
        timezone: timezone ? String(timezone) : therapist.timezone,
        slots,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/scheduling/book
 */
exports.bookSession = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const {
      slug,
      startUtc,
      duration,
      mode,
      clientTimezone,
      clientName,
      clientEmail,
      clientPhone,
      notes,
    } = req.body;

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

    const { session, client } = await schedulingService.createBooking({
      therapist,
      startUtc,
      duration: Number(duration),
      mode,
      clientTimezone,
      clientName,
      clientEmail,
      clientPhone,
      notes,
    });

    notificationService
      .notify('booking_confirmed', {
        clientName: client.name,
        clientEmail: client.email,
        clientPhone: client.phone,
        therapistName: therapist.name,
        dateTime: session.dateTime.toISOString(),
      })
      .catch(() => {});

    return res.status(201).json({
      success: true,
      data: {
        booking: {
          id: session._id,
          therapistName: therapist.name,
          therapistSlug: therapist.slug,
          dateTime: session.dateTime,
          endTime: session.endTime,
          duration: session.duration,
          mode: session.mode,
          status: session.status,
          clientName: client.name,
          clientEmail: client.email,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/scheduling/sessions
 */
exports.getSessions = async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = { therapistId: req.therapist._id };
    if (status && ['booked', 'completed', 'cancelled', 'no-show'].includes(status)) {
      query.status = status;
    }

    const sessions = await Session.find(query)
      .populate('clientId', 'name email phone')
      .sort({ dateTime: 1 })
      .lean();

    return res.json({
      success: true,
      data: { sessions },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/scheduling/sessions/:id/status
 */
exports.updateSessionStatus = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const { status } = req.body;
    const session = await Session.findOne({
      _id: req.params.id,
      therapistId: req.therapist._id,
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found',
      });
    }

    session.status = status;
    if (status === 'cancelled') {
      session.cancelledAt = new Date();
    }
    await session.save();

    return res.json({
      success: true,
      data: { session },
    });
  } catch (error) {
    next(error);
  }
};
