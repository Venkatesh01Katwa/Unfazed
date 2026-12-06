const mongoose = require('mongoose');

const sessionNoteSchema = new mongoose.Schema(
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
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      default: null,
      index: true,
    },
    type: {
      type: String,
      enum: ['private', 'shared'],
      required: [true, 'Note visibility type (private or shared) is required'],
    },
    templateType: {
      type: String,
      enum: ['freeform', 'soap', 'dap'],
      default: 'freeform',
    },
    title: {
      type: String,
      required: [true, 'Note title is required'],
      trim: true,
      maxlength: 150,
    },
    content: {
      type: String,
      required: [true, 'Note content is required'],
      maxlength: 50000,
    },
  },
  {
    timestamps: true,
  }
);

sessionNoteSchema.index({ therapistId: 1, clientId: 1, createdAt: -1 });
sessionNoteSchema.index({ sessionId: 1, type: 1 });

module.exports = mongoose.model('SessionNote', sessionNoteSchema);
