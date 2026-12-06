const Therapist = require('../models/Therapist');

/**
 * Converts a therapist name into a URL-safe slug and ensures uniqueness in MongoDB.
 */
function slugify(text) {
  return String(text || 'therapist')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'therapist';
}

async function generateUniqueSlug(name, excludeTherapistId = null) {
  const baseSlug = slugify(name);
  let candidate = baseSlug;
  let counter = 1;

  // Check for existing slug collisions
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const query = { slug: candidate };
    if (excludeTherapistId) {
      query._id = { $ne: excludeTherapistId };
    }
    const existing = await Therapist.findOne(query).select('_id').lean();
    if (!existing) {
      return candidate;
    }
    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }
}

module.exports = { slugify, generateUniqueSlug };
