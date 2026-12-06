const mongoose = require('mongoose');

const timeWindowSchema = new mongoose.Schema(
  {
    start: {
      type: String,
      required: true,
      match: [/^\d{2}:\d{2}$/, 'Start time must be HH:MM'],
    },
    end: {
      type: String,
      required: true,
      match: [/^\d{2}:\d{2}$/, 'End time must be HH:MM'],
    },
  },
  { _id: false }
);

const overrideSchema = new mongoose.Schema({
  date: {
    type: String,
    required: true,
    match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'],
  },
  type: {
    type: String,
    enum: ['available', 'blocked'],
    required: true,
  },
  slots: {
    type: [timeWindowSchema],
    default: [],
  },
  note: {
    type: String,
    trim: true,
    maxlength: 200,
    default: '',
  },
});

const availabilitySchema = new mongoose.Schema(
  {
    therapistId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Therapist',
      required: true,
      unique: true,
    },
    weeklySchedule: {
      monday: { type: [timeWindowSchema], default: [{ start: '09:00', end: '17:00' }] },
      tuesday: { type: [timeWindowSchema], default: [{ start: '09:00', end: '17:00' }] },
      wednesday: { type: [timeWindowSchema], default: [{ start: '09:00', end: '17:00' }] },
      thursday: { type: [timeWindowSchema], default: [{ start: '09:00', end: '17:00' }] },
      friday: { type: [timeWindowSchema], default: [{ start: '09:00', end: '17:00' }] },
      saturday: { type: [timeWindowSchema], default: [] },
      sunday: { type: [timeWindowSchema], default: [] },
    },
    overrides: {
      type: [overrideSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Availability', availabilitySchema);
