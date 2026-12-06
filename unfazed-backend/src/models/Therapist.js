const mongoose = require('mongoose');

const therapistSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false, // Never return passwordHash by default
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    location: {
      type: String,
      trim: true,
      maxlength: [100, 'Location cannot exceed 100 characters'],
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [2000, 'Bio cannot exceed 2000 characters'],
      default: '',
    },
    profilePhoto: {
      type: String,
      trim: true,
      default: '',
    },
    qualifications: {
      type: [String],
      default: [],
    },
    specializations: {
      type: [String],
      default: [],
    },
    languages: {
      type: [String],
      default: [],
    },
    sessionModes: {
      type: [String],
      enum: ['in-person', 'video', 'audio'],
      default: ['video'],
    },
    sessionDurations: {
      type: [Number],
      default: [45, 60],
    },
    sessionPrice: {
      type: Number,
      default: 150000, // stored in paise (₹1,500)
      min: 0,
    },
    bufferTime: {
      type: Number,
      default: 15, // minutes
      min: 0,
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
    },
    subscriptionTier: {
      type: String,
      default: 'free',
    },
    isProfilePublished: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Therapist', therapistSchema);
