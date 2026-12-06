const Client = require('../models/Client');
const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');
const Therapist = require('../models/Therapist');

const DEFAULT_TIERS = [
  {
    tierName: 'free',
    displayName: 'Starter (Free)',
    maxActiveClients: 5,
    features: {
      advancedNoteTemplates: false,
      analyticsDepth: 'basic',
      chatEnabled: true,
      packageCreation: false,
      exportData: false,
    },
    pricing: { monthly: 0, annual: 0 },
    sortOrder: 1,
  },
  {
    tierName: 'pro',
    displayName: 'Professional',
    maxActiveClients: 25,
    features: {
      advancedNoteTemplates: true,
      analyticsDepth: 'detailed',
      chatEnabled: true,
      packageCreation: true,
      exportData: false,
    },
    pricing: { monthly: 99900, annual: 999000 }, // ₹999/mo
    sortOrder: 2,
  },
  {
    tierName: 'premium',
    displayName: 'Practice Premium',
    maxActiveClients: -1, // Unlimited
    features: {
      advancedNoteTemplates: true,
      analyticsDepth: 'full',
      chatEnabled: true,
      packageCreation: true,
      exportData: true,
    },
    pricing: { monthly: 249900, annual: 2499000 }, // ₹2,499/mo
    sortOrder: 3,
  },
];

/**
 * Ensures the three default tier config documents exist in MongoDB.
 */
async function ensureTierConfigs() {
  const count = await SubscriptionTierConfig.countDocuments();
  if (count === 0) {
    await SubscriptionTierConfig.insertMany(DEFAULT_TIERS, { ordered: false }).catch(
      () => {}
    );
  }
}

/**
 * SINGLE SOURCE OF TRUTH for all subscription feature gating.
 * Every gated route, middleware, and service MUST call canAccess(therapistId, featureKey).
 */
async function canAccess(therapistId, featureKey) {
  await ensureTierConfigs();

  const therapist = await Therapist.findById(therapistId)
    .select('subscriptionTier')
    .lean();

  if (!therapist) {
    return {
      allowed: false,
      featureKey,
      reason: 'Therapist account not found',
    };
  }

  const tierName = (therapist.subscriptionTier || 'free').toLowerCase();
  const config = await SubscriptionTierConfig.findOne({ tierName }).lean();

  if (!config) {
    return {
      allowed: false,
      featureKey,
      tierName,
      reason: `Subscription configuration for tier "${tierName}" is missing`,
    };
  }

  // Numeric cap: maxActiveClients
  if (featureKey === 'maxActiveClients') {
    const limit = config.maxActiveClients;
    const current = await Client.countDocuments({
      therapistId,
      status: 'active',
    });

    if (limit === -1 || current < limit) {
      return {
        allowed: true,
        featureKey,
        tierName,
        limit,
        current,
      };
    }

    return {
      allowed: false,
      featureKey,
      tierName,
      limit,
      current,
      reason: `Active client limit (${limit}) reached on the ${config.displayName} plan. Upgrade to add more clients.`,
    };
  }

  // Enum feature: analyticsDepth ('basic' | 'detailed' | 'full')
  if (featureKey === 'analyticsDepth') {
    const depth = config.features?.analyticsDepth || 'basic';
    return {
      allowed: true,
      featureKey,
      tierName,
      value: depth,
    };
  }

  // Boolean feature flags
  if (
    config.features &&
    Object.prototype.hasOwnProperty.call(config.features, featureKey)
  ) {
    const allowed = Boolean(config.features[featureKey]);
    return {
      allowed,
      featureKey,
      tierName,
      reason: allowed
        ? undefined
        : `This feature requires an upgraded plan (not included in ${config.displayName}).`,
    };
  }

  return {
    allowed: false,
    featureKey,
    tierName,
    reason: `Unknown feature key: ${featureKey}`,
  };
}

/**
 * Returns the therapist's current tier config, usage, and all available plans.
 */
async function getSubscriptionSummary(therapistId) {
  await ensureTierConfigs();

  const therapist = await Therapist.findById(therapistId)
    .select('subscriptionTier')
    .lean();
  const currentTier = (therapist?.subscriptionTier || 'free').toLowerCase();

  const [tiers, activeClientsCount] = await Promise.all([
    SubscriptionTierConfig.find().sort({ sortOrder: 1 }).lean(),
    Client.countDocuments({ therapistId, status: 'active' }),
  ]);

  const currentConfig = tiers.find((t) => t.tierName === currentTier) || null;

  return {
    currentTier,
    currentConfig,
    usage: {
      activeClients: activeClientsCount,
    },
    availableTiers: tiers,
  };
}

module.exports = {
  DEFAULT_TIERS,
  ensureTierConfigs,
  canAccess,
  getSubscriptionSummary,
};
