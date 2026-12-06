const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const Client = require('../models/Client');
const Payment = require('../models/Payment');
const Session = require('../models/Session');
const SessionNote = require('../models/SessionNote');
const Therapist = require('../models/Therapist');
const ClientPackage = require('../models/ClientPackage');
const { canAccess } = require('../services/entitlementService');
const { serializeClientNote } = require('../services/noteService');

function formatValidationErrors(req) {
  const result = validationResult(req);
  if (result.isEmpty()) return null;
  return result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));
}

/**
 * GET /api/clients
 * Lists clients owned by the authenticated therapist with search, filter, and sort.
 */
exports.listClients = async (req, res, next) => {
  try {
    const therapistId = req.therapist._id;
    const {
      search = '',
      status = '',
      tag = '',
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = req.query;

    const query = { therapistId };

    if (status && ['active', 'inactive', 'archived'].includes(status)) {
      query.status = status;
    }

    if (tag && String(tag).trim()) {
      query.tags = String(tag).trim();
    }

    if (search && String(search).trim()) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [{ name: regex }, { email: regex }];
    }

    const clients = await Client.find(query).lean();

    // Aggregate session counts and last session date for these clients
    const clientIds = clients.map((c) => c._id);
    const sessionStats = await Session.aggregate([
      {
        $match: {
          therapistId,
          clientId: { $in: clientIds },
        },
      },
      {
        $group: {
          _id: '$clientId',
          sessionCount: { $sum: 1 },
          lastSessionDate: { $max: '$dateTime' },
        },
      },
    ]);

    const statsMap = new Map(
      sessionStats.map((s) => [s._id.toString(), s])
    );

    const enriched = clients.map((c) => {
      const stat = statsMap.get(c._id.toString());
      return {
        ...c,
        sessionCount: stat?.sessionCount || 0,
        lastSessionDate: stat?.lastSessionDate || null,
        consentGiven: Boolean(c.consent?.given),
      };
    });

    const dir = sortOrder === 'asc' ? 1 : -1;
    enriched.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name) * dir;
      }
      if (sortBy === 'lastSession') {
        const aTime = a.lastSessionDate ? new Date(a.lastSessionDate).getTime() : 0;
        const bTime = b.lastSessionDate ? new Date(b.lastSessionDate).getTime() : 0;
        return (aTime - bTime) * dir;
      }
      return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir;
    });

    return res.json({
      success: true,
      data: { clients: enriched },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/clients/:id
 * Returns a single client owned by req.therapist, with session/payment/note history.
 */
exports.getClientDetail = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: 'Client not found',
      });
    }

    const client = await Client.findOne({
      _id: req.params.id,
      therapistId: req.therapist._id,
    }).lean();

    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Client not found',
      });
    }

    const [sessions, payments, notes] = await Promise.all([
      Session.find({
        therapistId: req.therapist._id,
        clientId: client._id,
      })
        .sort({ dateTime: -1 })
        .lean(),
      Payment.find({
        therapistId: req.therapist._id,
        clientId: client._id,
      })
        .sort({ createdAt: -1 })
        .lean(),
      SessionNote.find({
        therapistId: req.therapist._id,
        clientId: client._id,
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return res.json({
      success: true,
      data: {
        client,
        sessions,
        payments,
        notes,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/clients/:id
 * Updates status or tags on a client owned by req.therapist.
 */
exports.updateClient = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: 'Client not found',
      });
    }

    const updates = {};
    if (req.body.status) updates.status = req.body.status;
    if (Array.isArray(req.body.tags)) {
      updates.tags = req.body.tags.map((t) => String(t).trim()).filter(Boolean);
    }

    const client = await Client.findOneAndUpdate(
      { _id: req.params.id, therapistId: req.therapist._id },
      { $set: updates },
      { returnDocument: 'after' }
    ).lean();

    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Client not found',
      });
    }

    return res.json({
      success: true,
      data: { client },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/clients/:id/intake
 * Therapist-only endpoint to inspect a client's intake & consent record.
 */
exports.getClientIntake = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: 'Client not found',
      });
    }

    const client = await Client.findOne({
      _id: req.params.id,
      therapistId: req.therapist._id,
    })
      .select('name email intake consent')
      .lean();

    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Client not found',
      });
    }

    return res.json({
      success: true,
      data: {
        intake: client.intake || null,
        consent: client.consent || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/clients/intake
 * Public client-facing intake + digital consent submission scoped by therapist slug + client email.
 * Never returns sensitive client records in the response.
 */
exports.submitIntake = async (req, res, next) => {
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
      name,
      email,
      phone,
      age,
      gender,
      occupation,
      city,
      presentingConcern,
      history,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelationship,
      consentGiven,
    } = req.body;

    if (consentGiven !== true) {
      return res.status(400).json({
        success: false,
        message: 'Digital consent is required before submitting intake',
        errors: [
          {
            field: 'consentGiven',
            message: 'You must provide digital consent to continue',
          },
        ],
      });
    }

    const therapist = await Therapist.findOne({
      slug: String(slug).toLowerCase().trim(),
      isProfilePublished: true,
    })
      .select('_id')
      .lean();

    if (!therapist) {
      return res.status(404).json({
        success: false,
        message: 'Therapist not found',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingClient = await Client.findOne({
      therapistId: therapist._id,
      email: normalizedEmail,
    })
      .select('_id')
      .lean();

    if (!existingClient) {
      const capCheck = await canAccess(therapist._id, 'maxActiveClients');
      if (!capCheck.allowed) {
        return res.status(403).json({
          success: false,
          code: 'ENTITLEMENT_REQUIRED',
          featureKey: 'maxActiveClients',
          message: capCheck.reason,
        });
      }
    }

    const consentTimestamp = new Date();

    await Client.findOneAndUpdate(
      { therapistId: therapist._id, email: normalizedEmail },
      {
        $setOnInsert: {
          therapistId: therapist._id,
          email: normalizedEmail,
          status: 'active',
        },
        $set: {
          name: name.trim(),
          ...(phone ? { phone: phone.trim() } : {}),
          intake: {
            demographics: {
              age: age ? Number(age) : undefined,
              gender: gender ? gender.trim() : '',
              occupation: occupation ? occupation.trim() : '',
              city: city ? city.trim() : '',
            },
            presentingConcern: presentingConcern.trim(),
            history: history ? history.trim() : '',
            emergencyContact: {
              name: emergencyContactName ? emergencyContactName.trim() : '',
              phone: emergencyContactPhone ? emergencyContactPhone.trim() : '',
              relationship: emergencyContactRelationship
                ? emergencyContactRelationship.trim()
                : '',
            },
          },
          consent: {
            given: true,
            timestamp: consentTimestamp,
            ipAddress: req.ip || '',
          },
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    return res.status(201).json({
      success: true,
      data: {
        submitted: true,
        consentTimestamp: consentTimestamp.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/clients/my-portal
 * Authenticated client endpoint returning their booked sessions, payments, packages,
 * shared-only clinical notes, and therapist chat contacts.
 */
exports.getMyClientPortal = async (req, res, next) => {
  try {
    const email = req.clientUser.email.toLowerCase().trim();
    const clientRecords = await Client.find({ email })
      .populate('therapistId', 'name slug location')
      .lean();

    if (clientRecords.length === 0) {
      return res.json({
        success: true,
        data: {
          sessions: [],
          payments: [],
          clientPackages: [],
          sharedNotes: [],
          conversations: [],
        },
      });
    }

    const clientIds = clientRecords.map((c) => c._id);

    const [sessions, payments, clientPackages, rawNotes] = await Promise.all([
      Session.find({ clientId: { $in: clientIds } })
        .populate('therapistId', 'name slug location')
        .sort({ dateTime: -1 })
        .lean(),
      Payment.find({ clientId: { $in: clientIds } })
        .populate('therapistId', 'name slug')
        .populate('packageId', 'name sessionCount')
        .sort({ createdAt: -1 })
        .lean(),
      ClientPackage.find({ clientId: { $in: clientIds } })
        .populate('therapistId', 'name slug')
        .populate('packageId', 'name sessionCount')
        .sort({ createdAt: -1 })
        .lean(),
      SessionNote.find({
        clientId: { $in: clientIds },
        type: 'shared',
      })
        .populate('therapistId', 'name slug')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const sharedNotes = rawNotes
      .map((n) => {
        const safe = serializeClientNote(n);
        if (!safe) return null;
        return {
          ...safe,
          therapistName: n.therapistId?.name || 'Therapist',
        };
      })
      .filter(Boolean);

    const conversations = clientRecords
      .filter((c) => c.therapistId)
      .map((c) => ({
        clientId: c._id,
        therapistId: c.therapistId._id,
        therapistName: c.therapistId.name,
        therapistSlug: c.therapistId.slug,
      }));

    return res.json({
      success: true,
      data: {
        sessions,
        payments,
        clientPackages,
        sharedNotes,
        conversations,
      },
    });
  } catch (error) {
    next(error);
  }
};
