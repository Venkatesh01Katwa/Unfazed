const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Client = require('../models/Client');
const Message = require('../models/Message');
const Therapist = require('../models/Therapist');

/**
 * POST /api/chat/client-token
 * Issues a short-lived signed chat token for an existing client of a published therapist.
 */
exports.issueClientChatToken = async (req, res, next) => {
  try {
    const { slug, email } = req.body;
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
      .select('_id name slug')
      .lean();

    if (!therapist) {
      return res.status(404).json({
        success: false,
        message: 'Therapist not found',
      });
    }

    const client = await Client.findOne({
      therapistId: therapist._id,
      email: String(email).toLowerCase().trim(),
    })
      .select('_id name email')
      .lean();

    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'No client record found with this email for this therapist',
      });
    }

    const token = jwt.sign(
      {
        role: 'client',
        therapistId: therapist._id.toString(),
        clientId: client._id.toString(),
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    const messages = await Message.find({
      therapistId: therapist._id,
      clientId: client._id,
    })
      .sort({ createdAt: 1 })
      .lean();

    return res.json({
      success: true,
      data: {
        token,
        therapistId: therapist._id,
        therapistName: therapist.name,
        clientId: client._id,
        clientName: client.name,
        messages,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/chat/messages/:clientId (Therapist-authenticated)
 */
exports.getMessagesForTherapist = async (req, res, next) => {
  try {
    const { clientId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(clientId)) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    const client = await Client.findOne({
      _id: clientId,
      therapistId: req.therapist._id,
    })
      .select('_id name email')
      .lean();

    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    await Message.updateMany(
      {
        therapistId: req.therapist._id,
        clientId: client._id,
        readByTherapist: false,
      },
      { $set: { readByTherapist: true } }
    );

    const messages = await Message.find({
      therapistId: req.therapist._id,
      clientId: client._id,
    })
      .sort({ createdAt: 1 })
      .lean();

    return res.json({
      success: true,
      data: { client, messages },
    });
  } catch (error) {
    next(error);
  }
};
