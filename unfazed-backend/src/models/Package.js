const mongoose = require('mongoose');

const packageSchema = new mongoose.Schema(
  {
    therapistId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Package name is required'],
      trim: true,
      maxlength: 100,
    },
    sessionCount: {
      type: Number,
      enum: [3, 6, 12],
      required: true,
    },
    pricePerSession: {
      type: Number, // in paise
      required: true,
      min: 0,
    },
    totalPrice: {
      type: Number, // in paise
      required: true,
      min: 0,
    },
    validityDays: {
      type: Number,
      default: 90,
      min: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Package', packageSchema);
