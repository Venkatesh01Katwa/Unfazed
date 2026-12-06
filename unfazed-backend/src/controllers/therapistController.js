const { validationResult } = require('express-validator');
const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');
const Therapist = require('../models/Therapist');
const { getSubscriptionSummary } = require('../services/entitlementService');
const { slugify } = require('../utils/generateSlug');

function formatValidationErrors(req) {
  const result = validationResult(req);
  if (result.isEmpty()) return null;
  return result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));
}

function sanitizePrivateProfile(doc) {
  return {
    id: doc._id,
    email: doc.email,
    name: doc.name,
    slug: doc.slug,
    phone: doc.phone,
    location: doc.location,
    bio: doc.bio,
    profilePhoto: doc.profilePhoto,
    qualifications: doc.qualifications,
    specializations: doc.specializations,
    languages: doc.languages,
    sessionModes: doc.sessionModes,
    sessionDurations: doc.sessionDurations,
    sessionPrice: doc.sessionPrice,
    bufferTime: doc.bufferTime,
    timezone: doc.timezone,
    subscriptionTier: doc.subscriptionTier,
    isProfilePublished: doc.isProfilePublished,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function sanitizePublicProfile(doc) {
  const durations =
    Array.isArray(doc.sessionDurations) && doc.sessionDurations.length > 0
      ? doc.sessionDurations
      : [45, 60];
  const basePrice = typeof doc.sessionPrice === 'number' ? doc.sessionPrice : 150000;

  const services = durations.map((durationMinutes) => ({
    id: `srv-${durationMinutes}`,
    title:
      durationMinutes >= 60
        ? `Extended Therapy Session (${durationMinutes} min)`
        : `Individual Therapy Session (${durationMinutes} min)`,
    durationMinutes,
    modes: doc.sessionModes || ['video'],
    pricePaise: Math.round((basePrice * durationMinutes) / 60),
    description: `${durationMinutes}-minute confidential session (${(doc.sessionModes || ['video']).join(' / ')}).`,
  }));

  return {
    name: doc.name,
    slug: doc.slug,
    location: doc.location,
    bio: doc.bio,
    profilePhoto: doc.profilePhoto,
    qualifications: doc.qualifications,
    specializations: doc.specializations,
    languages: doc.languages,
    sessionModes: doc.sessionModes,
    sessionDurations: doc.sessionDurations,
    sessionPricePaise: doc.sessionPrice,
    timezone: doc.timezone,
    services,
  };
}

/**
 * GET /api/therapists/profile
 * Returns the authenticated therapist's full profile for dashboard editing.
 */
exports.getProfile = (req, res) => {
  return res.json({
    success: true,
    data: {
      therapist: sanitizePrivateProfile(req.therapist),
    },
  });
};

/**
 * PUT /api/therapists/profile
 * Updates the authenticated therapist's profile and validates slug uniqueness.
 */
exports.updateProfile = async (req, res, next) => {
  try {
    const errors = formatValidationErrors(req);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const therapist = await Therapist.findById(req.therapist._id);
    if (!therapist) {
      return res.status(404).json({
        success: false,
        message: 'Therapist profile not found',
      });
    }

    const {
      name,
      slug,
      phone,
      location,
      bio,
      profilePhoto,
      qualifications,
      specializations,
      languages,
      sessionModes,
      sessionDurations,
      sessionPrice,
      bufferTime,
      timezone,
      isProfilePublished,
    } = req.body;

    if (slug !== undefined) {
      const normalizedSlug = slugify(slug);
      if (!normalizedSlug || normalizedSlug.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: [
            {
              field: 'slug',
              message: 'Branded link slug must be at least 2 URL-safe characters',
            },
          ],
        });
      }

      const existingSlug = await Therapist.findOne({
        slug: normalizedSlug,
        _id: { $ne: therapist._id },
      })
        .select('_id')
        .lean();

      if (existingSlug) {
        return res.status(409).json({
          success: false,
          message: 'This branded link slug is already taken',
          errors: [
            {
              field: 'slug',
              message: 'This branded link is already in use. Please choose another.',
            },
          ],
        });
      }

      therapist.slug = normalizedSlug;
    }

    if (name !== undefined) therapist.name = name.trim();
    if (phone !== undefined) therapist.phone = phone.trim();
    if (location !== undefined) therapist.location = location.trim();
    if (bio !== undefined) therapist.bio = bio.trim();
    if (profilePhoto !== undefined) therapist.profilePhoto = profilePhoto.trim();
    if (Array.isArray(qualifications)) therapist.qualifications = qualifications;
    if (Array.isArray(specializations)) therapist.specializations = specializations;
    if (Array.isArray(languages)) therapist.languages = languages;
    if (Array.isArray(sessionModes) && sessionModes.length > 0) {
      therapist.sessionModes = sessionModes;
    }
    if (Array.isArray(sessionDurations) && sessionDurations.length > 0) {
      therapist.sessionDurations = sessionDurations;
    }
    if (sessionPrice !== undefined) therapist.sessionPrice = Number(sessionPrice);
    if (bufferTime !== undefined) therapist.bufferTime = Number(bufferTime);
    if (timezone !== undefined) therapist.timezone = timezone.trim();
    if (typeof isProfilePublished === 'boolean') {
      therapist.isProfilePublished = isProfilePublished;
    }

    await therapist.save();

    return res.json({
      success: true,
      data: {
        therapist: sanitizePrivateProfile(therapist),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/therapists/public
 * Lists all published therapists with public-safe fields only (for Browse Therapists directory).
 */
exports.listPublicProfiles = async (req, res, next) => {
  try {
    const { focus, language, search } = req.query;
    const query = { isProfilePublished: true };

    if (focus && String(focus).trim()) {
      const escaped = String(focus).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.specializations = { $regex: new RegExp(escaped, 'i') };
    }
    if (language && String(language).trim()) {
      const escaped = String(language).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.languages = { $regex: new RegExp(escaped, 'i') };
    }
    if (search && String(search).trim()) {
      const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: new RegExp(escaped, 'i') } },
        { specializations: { $regex: new RegExp(escaped, 'i') } },
        { bio: { $regex: new RegExp(escaped, 'i') } },
      ];
    }

    const therapists = await Therapist.find(query)
      .select(
        '-_id -email -phone -passwordHash -subscriptionTier -bufferTime -isProfilePublished -createdAt -updatedAt -__v'
      )
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: {
        therapists: therapists.map(sanitizePublicProfile),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/therapists/public/:slug
 * Returns only public-safe profile fields for a published therapist.
 */
exports.getPublicProfile = async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim();
    if (!slug) {
      return res.status(404).json({
        success: false,
        message: 'Therapist profile not found',
      });
    }

    const therapist = await Therapist.findOne({
      slug,
      isProfilePublished: true,
    })
      .select(
        '-_id -email -phone -passwordHash -subscriptionTier -bufferTime -isProfilePublished -createdAt -updatedAt -__v'
      )
      .lean();

    if (!therapist) {
      return res.status(404).json({
        success: false,
        message: 'Therapist profile not found',
      });
    }

    return res.json({
      success: true,
      data: {
        therapist: sanitizePublicProfile(therapist),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/therapists/subscription
 */
exports.getSubscription = async (req, res, next) => {
  try {
    const summary = await getSubscriptionSummary(req.therapist._id);
    return res.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/therapists/subscription
 * Demo plan switcher so therapists/evaluators can test Free / Pro / Premium tiers.
 */
exports.updateSubscription = async (req, res, next) => {
  try {
    const tierName = String(req.body.tierName || '').toLowerCase().trim();
    const summary = await getSubscriptionSummary(req.therapist._id);
    const validTier = await SubscriptionTierConfig.findOne({ tierName }).lean();

    if (!validTier) {
      return res.status(400).json({
        success: false,
        message: 'Invalid subscription tier selected',
      });
    }

    await Therapist.findByIdAndUpdate(req.therapist._id, {
      subscriptionTier: validTier.tierName,
    });

    const updatedSummary = await getSubscriptionSummary(req.therapist._id);
    return res.json({
      success: true,
      data: updatedSummary || summary,
    });
  } catch (error) {
    next(error);
  }
};
