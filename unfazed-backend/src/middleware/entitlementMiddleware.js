const { canAccess } = require('../services/entitlementService');

/**
 * Express middleware that gates a route using EntitlementService.canAccess().
 */
function requireEntitlement(featureKey) {
  return async (req, res, next) => {
    try {
      const result = await canAccess(req.therapist._id, featureKey);
      if (!result.allowed) {
        return res.status(403).json({
          success: false,
          code: 'ENTITLEMENT_REQUIRED',
          message: result.reason || 'Upgrade your plan to access this feature',
          featureKey,
          tierName: result.tierName,
          limit: result.limit,
          current: result.current,
        });
      }
      req.entitlement = result;
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = { requireEntitlement };
