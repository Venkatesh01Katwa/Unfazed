const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    therapistId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true,
      index: true,
    },
    senderRole: {
      type: String,
      enum: ['therapist', 'client'],
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    readByTherapist: {
      type: Boolean,
      default: false,
    },
    readByClient: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

messageSchema.index({ therapistId: 1, clientId: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
