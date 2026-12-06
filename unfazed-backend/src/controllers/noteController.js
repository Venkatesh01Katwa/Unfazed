const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const Client = require('../models/Client');
const Session = require('../models/Session');
const SessionNote = require('../models/SessionNote');
const Therapist = require('../models/Therapist');
const { canAccess } = require('../services/entitlementService');
const noteService = require('../services/noteService');

function formatValidationErrors(req) {
  const result = validationResult(req);
  if (result.isEmpty()) return null;
  return result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));
}

/**
 * GET /api/notes (Therapist)
 */
exports.listNotes = async (req, res, next) => {
  try {
    const { clientId, sessionId } = req.query;
    if (clientId && !mongoose.Types.ObjectId.isValid(clientId)) {
      return res.status(400).json({ success: false, message: 'Invalid clientId' });
    }
    if (sessionId && !mongoose.Types.ObjectId.isValid(sessionId)) {
      return res.status(400).json({ success: false, message: 'Invalid sessionId' });
    }

    const notes = await noteService.getNotesForTherapist({
      therapistId: req.therapist._id,
      clientId: clientId || null,
      sessionId: sessionId || null,
    });

    return res.json({ success: true, data: { notes } });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/notes (Therapist)
 */
exports.createNote = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const { clientId, sessionId, type, templateType = 'freeform', title, content } =
      req.body;

    if (templateType !== 'freeform') {
      const entitlement = await canAccess(
        req.therapist._id,
        'advancedNoteTemplates'
      );
      if (!entitlement.allowed) {
        return res.status(403).json({
          success: false,
          code: 'ENTITLEMENT_REQUIRED',
          featureKey: 'advancedNoteTemplates',
          message: entitlement.reason,
        });
      }
    }

    if (!mongoose.Types.ObjectId.isValid(clientId)) {
      return res.status(400).json({ success: false, message: 'Invalid client ID' });
    }

    const client = await Client.findOne({
      _id: clientId,
      therapistId: req.therapist._id,
    }).lean();
    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Client not found for your practice',
      });
    }

    let resolvedSessionId = null;
    if (sessionId) {
      if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return res.status(400).json({ success: false, message: 'Invalid session ID' });
      }
      const session = await Session.findOne({
        _id: sessionId,
        therapistId: req.therapist._id,
        clientId: client._id,
      }).lean();
      if (!session) {
        return res.status(404).json({
          success: false,
          message: 'Session not found for this client',
        });
      }
      resolvedSessionId = session._id;
    }

    const note = await SessionNote.create({
      therapistId: req.therapist._id,
      clientId: client._id,
      sessionId: resolvedSessionId,
      type,
      templateType,
      title: title.trim(),
      content,
    });

    return res.status(201).json({
      success: true,
      data: { note },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/notes/:id (Therapist)
 */
exports.updateNote = async (req, res, next) => {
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
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const updates = {};
    if (req.body.title !== undefined) updates.title = req.body.title.trim();
    if (req.body.content !== undefined) updates.content = req.body.content;
    if (req.body.type !== undefined) updates.type = req.body.type;

    const note = await SessionNote.findOneAndUpdate(
      { _id: req.params.id, therapistId: req.therapist._id },
      { $set: updates },
      { returnDocument: 'after' }
    ).lean();

    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    return res.json({ success: true, data: { note } });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/notes/:id (Therapist)
 */
exports.deleteNote = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    const deleted = await SessionNote.findOneAndDelete({
      _id: req.params.id,
      therapistId: req.therapist._id,
    }).lean();

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    return res.json({ success: true, data: { deleted: true } });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/notes/shared?slug=...&email=... (Client-facing)
 * Strictly returns ONLY 'shared' notes via noteService.getSharedNotesForClient.
 */
exports.getSharedNotesForClient = async (req, res, next) => {
  try {
    const { slug, email, sessionId } = req.query;
    if (!slug || !email) {
      return res.status(400).json({
        success: false,
        message: 'Therapist slug and client email are required',
      });
    }

    const therapist = await Therapist.findOne({
      slug: String(slug).toLowerCase().trim(),
      isProfilePublished: true,
    })
      .select('_id')
      .lean();

    if (!therapist) {
      return res.status(404).json({ success: false, message: 'Therapist not found' });
    }

    const client = await Client.findOne({
      therapistId: therapist._id,
      email: String(email).toLowerCase().trim(),
    })
      .select('_id')
      .lean();

    if (!client) {
      return res.json({ success: true, data: { notes: [] } });
    }

    const validSessionId =
      sessionId && mongoose.Types.ObjectId.isValid(sessionId) ? sessionId : null;

    const notes = await noteService.getSharedNotesForClient({
      therapistId: therapist._id,
      clientId: client._id,
      sessionId: validSessionId,
    });

    return res.json({ success: true, data: { notes } });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/notes/shared/:id?slug=...&email=... (Client-facing single note lookup)
 * Explicitly blocks private notes even if a client guesses the note's ObjectId.
 */
exports.getSharedNoteByIdForClient = async (req, res, next) => {
  try {
    const { slug, email } = req.query;
    if (!slug || !email || !mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Shared note not found' });
    }

    const therapist = await Therapist.findOne({
      slug: String(slug).toLowerCase().trim(),
      isProfilePublished: true,
    })
      .select('_id')
      .lean();

    if (!therapist) {
      return res.status(404).json({ success: false, message: 'Shared note not found' });
    }

    const client = await Client.findOne({
      therapistId: therapist._id,
      email: String(email).toLowerCase().trim(),
    })
      .select('_id')
      .lean();

    if (!client) {
      return res.status(404).json({ success: false, message: 'Shared note not found' });
    }

    const note = await noteService.getSharedNoteByIdForClient({
      noteId: req.params.id,
      therapistId: therapist._id,
      clientId: client._id,
    });

    if (!note) {
      return res.status(404).json({ success: false, message: 'Shared note not found' });
    }

    return res.json({ success: true, data: { note } });
  } catch (error) {
    next(error);
  }
};
