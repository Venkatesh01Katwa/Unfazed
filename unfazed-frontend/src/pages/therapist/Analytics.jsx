import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../api/axiosInstance';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Loader,
  PageContainer,
  Select,
} from '../../components/common';
import UpgradePrompt from '../../components/common/UpgradePrompt';
import { formatINR } from '../../utils/mockData';
import { usePageMeta } from '../../utils/usePageMeta';

function StatCard({ label, value, helper }) {
  return (
    <Card>
      <CardContent>
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        <p className="mt-1.5 text-2xl font-semibold text-charcoal">{value}</p>
        {helper && <p className="mt-1 text-xs text-ink-subtle">{helper}</p>}
      </CardContent>
    </Card>
  );
}

export default function Analytics() {
  usePageMeta({
    title: 'Analytics — Unfazed Dashboard',
    description: 'Practice revenue trends, active clients, and no-show rate.',
  });

  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/analytics/summary', { params: { range } })
      .then((res) => {
        if (!active) return;
        setData(res.data || null);
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [range]);

  if (loading) {
    return (
      <PageContainer title="Analytics">
        <Loader message="Calculating practice analytics..." />
      </PageContainer>
    );
  }

  if (error || !data) {
    return (
      <PageContainer title="Analytics">
        <ErrorState title="Could not load analytics" message={error} />
      </PageContainer>
    );
  }

  const {
    analyticsDepth,
    summary = {},
    revenueTrend = [],
    sessionBreakdown = [],
  } = data;

  const isBasic = analyticsDepth === 'basic';

  return (
    <PageContainer
      title="Practice Analytics"
      subtitle="Computed on the server via MongoDB aggregation pipelines."
      actions={
        <div className="flex items-center gap-2.5">
          <Badge variant="sage" className="capitalize">
            Depth: {analyticsDepth}
          </Badge>
          <div className="w-36">
            <Select
              aria-label="Date range"
              value={range}
              onChange={(e) => setRange(e.target.value)}
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="all">All time</option>
            </Select>
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Top Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Revenue"
            value={formatINR(summary.totalRevenuePaise || 0)}
            helper={`${summary.paidTransactions || 0} paid transactions`}
          />
          <StatCard
            label="Active Clients"
            value={summary.activeClients ?? 0}
            helper={`${summary.totalClients ?? 0} total clients`}
          />
          <StatCard
            label="No-Show Rate"
            value={`${summary.noShowRatePercent ?? 0}%`}
            helper={`${summary.noShowCount ?? 0} no-shows`}
          />
          <StatCard
            label="Total Sessions"
            value={summary.totalSessions ?? 0}
            helper={`Range: ${range}`}
          />
        </div>

        {isBasic ? (
          <UpgradePrompt
            title="Unlock Revenue Trend & Session Breakdown Charts"
            message="Your Starter (Free) plan includes summary metrics. Switch to Professional or Practice Premium for detailed Recharts visualizations and net-revenue breakdowns."
            currentTier="free"
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Revenue Trend */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Revenue Trend (INR)</CardTitle>
                  <CardDescription>Daily verified payment totals</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {revenueTrend.length === 0 ? (
                  <EmptyState
                    title="No paid transactions in this range"
                    description="Revenue points will appear after verified Razorpay payments."
                  />
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={revenueTrend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis
                          tick={{ fontSize: 11 }}
                          tickFormatter={(v) => `₹${v}`}
                        />
                        <Tooltip
                          formatter={(val) => [`₹${val}`, 'Revenue']}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenueRupees"
                          stroke="#5D7E64"
                          fill="#E1EBE3"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Session Status Breakdown */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Session Outcomes</CardTitle>
                  <CardDescription>
                    Completed, booked, no-show, and cancelled sessions
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {summary.totalSessions === 0 ? (
                  <EmptyState
                    title="No sessions in this range"
                    description="Session counts will appear once appointments are scheduled."
                  />
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={sessionBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" />
                        <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar
                          dataKey="count"
                          fill="#5D7E64"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
