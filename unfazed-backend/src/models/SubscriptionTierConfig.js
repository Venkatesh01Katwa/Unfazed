const mongoose = require('mongoose');

const subscriptionTierConfigSchema = new mongoose.Schema(
  {
    tierName: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    maxActiveClients: {
      type: Number, // -1 means unlimited
      required: true,
    },
    features: {
      advancedNoteTemplates: { type: Boolean, default: false },
      analyticsDepth: {
        type: String,
        enum: ['basic', 'detailed', 'full'],
        default: 'basic',
      },
      chatEnabled: { type: Boolean, default: true },
      packageCreation: { type: Boolean, default: false },
      exportData: { type: Boolean, default: false },
    },
    pricing: {
      monthly: { type: Number, default: 0 }, // in paise
      annual: { type: Number, default: 0 }, // in paise
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  'SubscriptionTierConfig',
  subscriptionTierConfigSchema
);
