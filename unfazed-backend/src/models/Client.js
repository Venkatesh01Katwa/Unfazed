const mongoose = require('mongoose');

const clientSchema = new mongoose.Schema(
  {
    therapistId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Client name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Client email is required'],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'archived'],
      default: 'active',
    },
    tags: {
      type: [String],
      default: [],
    },
    intake: {
      demographics: {
        age: Number,
        gender: String,
        occupation: String,
        city: String,
      },
      presentingConcern: String,
      history: String,
      emergencyContact: {
        name: String,
        phone: String,
        relationship: String,
      },
    },
    consent: {
      given: { type: Boolean, default: false },
      timestamp: Date,
      ipAddress: String,
    },
  },
  {
    timestamps: true,
  }
);

clientSchema.index({ therapistId: 1, email: 1 }, { unique: true });

module.exports = mongoose.model('Client', clientSchema);
