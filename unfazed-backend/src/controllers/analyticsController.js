const { subDays } = require('date-fns');
const Client = require('../models/Client');
const Payment = require('../models/Payment');
const Session = require('../models/Session');
const { canAccess } = require('../services/entitlementService');

function resolveStartDate(range) {
  const now = new Date();
  switch (range) {
    case '7d':
      return subDays(now, 7);
    case '30d':
      return subDays(now, 30);
    case '90d':
      return subDays(now, 90);
    case 'all':
    default:
      return null;
  }
}

/**
 * GET /api/analytics/summary?range=30d
 * Computes revenue, active clients, and no-show rate via MongoDB aggregation pipelines.
 * Respects analyticsDepth entitlement via EntitlementService.canAccess().
 */
exports.getDashboardAnalytics = async (req, res, next) => {
  try {
    const therapistId = req.therapist._id;
    const range = String(req.query.range || '30d');
    const startDate = resolveStartDate(range);

    const entitlement = await canAccess(therapistId, 'analyticsDepth');
    const depth = entitlement.value || 'basic';

    const paymentMatch = {
      therapistId,
      status: 'paid',
    };
    if (startDate) {
      paymentMatch.paidAt = { $gte: startDate };
    }

    const sessionMatch = { therapistId };
    if (startDate) {
      sessionMatch.dateTime = { $gte: startDate };
    }

    // 1. Revenue summary + daily trend pipeline
    const [revenueSummaryAgg, revenueTrendAgg, clientStatusAgg, sessionAgg] =
      await Promise.all([
        Payment.aggregate([
          { $match: paymentMatch },
          {
            $group: {
              _id: null,
              totalRevenuePaise: { $sum: '$amount' },
              totalNetPaise: { $sum: '$netAmount' },
              totalPlatformFeePaise: { $sum: '$platformFee' },
              paidCount: { $sum: 1 },
            },
          },
        ]),
        Payment.aggregate([
          { $match: paymentMatch },
          {
            $group: {
              _id: {
                $dateToString: {
                  format: '%Y-%m-%d',
                  date: { $ifNull: ['$paidAt', '$createdAt'] },
                },
              },
              revenuePaise: { $sum: '$amount' },
              netPaise: { $sum: '$netAmount' },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        Client.aggregate([
          { $match: { therapistId } },
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
            },
          },
        ]),
        Session.aggregate([
          { $match: sessionMatch },
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

    const revSummary = revenueSummaryAgg[0] || {
      totalRevenuePaise: 0,
      totalNetPaise: 0,
      totalPlatformFeePaise: 0,
      paidCount: 0,
    };

    const clientCounts = { active: 0, inactive: 0, archived: 0, total: 0 };
    for (const row of clientStatusAgg) {
      if (row._id in clientCounts) clientCounts[row._id] = row.count;
      clientCounts.total += row.count;
    }

    const sessionCounts = {
      booked: 0,
      completed: 0,
      cancelled: 0,
      'no-show': 0,
      total: 0,
    };
    for (const row of sessionAgg) {
      if (row._id in sessionCounts) sessionCounts[row._id] = row.count;
      sessionCounts.total += row.count;
    }

    // No-show rate among concluded sessions (completed + no-show)
    const concludedCount = sessionCounts.completed + sessionCounts['no-show'];
    const noShowRatePercent =
      concludedCount > 0
        ? Number(((sessionCounts['no-show'] / concludedCount) * 100).toFixed(1))
        : 0;

    const includeDetailedTrends = depth === 'detailed' || depth === 'full';
    const includeFeeBreakdown = depth === 'full';

    return res.json({
      success: true,
      data: {
        range,
        analyticsDepth: depth,
        summary: {
          totalRevenuePaise: revSummary.totalRevenuePaise,
          totalNetPaise: includeFeeBreakdown ? revSummary.totalNetPaise : undefined,
          totalPlatformFeePaise: includeFeeBreakdown
            ? revSummary.totalPlatformFeePaise
            : undefined,
          paidTransactions: revSummary.paidCount,
          activeClients: clientCounts.active,
          totalClients: clientCounts.total,
          totalSessions: sessionCounts.total,
          noShowCount: sessionCounts['no-show'],
          noShowRatePercent,
        },
        revenueTrend: includeDetailedTrends
          ? revenueTrendAgg.map((r) => ({
              date: r._id,
              revenueRupees: Math.round(r.revenuePaise / 100),
              netRupees: includeFeeBreakdown ? Math.round(r.netPaise / 100) : undefined,
              transactions: r.count,
            }))
          : [],
        sessionBreakdown: includeDetailedTrends
          ? [
              { status: 'Completed', count: sessionCounts.completed },
              { status: 'Booked', count: sessionCounts.booked },
              { status: 'No-Show', count: sessionCounts['no-show'] },
              { status: 'Cancelled', count: sessionCounts.cancelled },
            ]
          : [],
      },
    });
  } catch (error) {
    next(error);
  }
};
