const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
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
    dateTime: {
      type: Date, // Always stored in UTC
      required: true,
    },
    duration: {
      type: Number,
      enum: [30, 45, 60, 90],
      required: true,
    },
    endTime: {
      type: Date, // Always stored in UTC (dateTime + duration)
      required: true,
    },
    bufferMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['booked', 'completed', 'cancelled', 'no-show'],
      default: 'booked',
      index: true,
    },
    mode: {
      type: String,
      enum: ['video', 'in-person', 'audio'],
      default: 'video',
    },
    clientTimezone: {
      type: String,
      default: 'Asia/Kolkata',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    bookedAt: {
      type: Date,
      default: Date.now,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Query index for overlap checks
sessionSchema.index({ therapistId: 1, dateTime: 1, endTime: 1 });

// Database-level safeguard against simultaneous double-bookings of the exact same start slot
sessionSchema.index(
  { therapistId: 1, dateTime: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'booked' },
  }
);

module.exports = mongoose.model('Session', sessionSchema);
