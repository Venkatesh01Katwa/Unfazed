import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
} from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { formatINR } from '../../utils/mockData';
import { usePageMeta } from '../../utils/usePageMeta';

export default function Dashboard() {
  const { therapist } = useAuth();
  const [summary, setSummary] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  usePageMeta({
    title: 'Dashboard — Unfazed',
    description: 'Overview of your therapy practice.',
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/analytics/summary', { params: { range: '30d' } }),
      api.get('/scheduling/sessions', { params: { status: 'booked' } }),
    ])
      .then(([analyticsRes, sessionsRes]) => {
        if (!active) return;
        setSummary(analyticsRes.data?.summary || null);
        setSessions((sessionsRes.data?.sessions || []).slice(0, 5));
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load dashboard overview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <PageContainer title="Dashboard">
        <Loader message="Loading your practice overview..." />
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer title="Dashboard">
        <ErrorState title="Could not load dashboard" message={error} />
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title={therapist ? `Welcome, ${therapist.name}` : 'Dashboard'}
      subtitle="Here is a snapshot of your practice over the last 30 days."
      actions={
        <div className="flex items-center gap-2">
          <Badge variant="sage" className="capitalize">
            {therapist?.subscriptionTier || 'free'} plan
          </Badge>
          {therapist?.isProfilePublished ? (
            <Link
              to={`/${therapist.slug}`}
              className="text-xs font-medium text-sage-700 hover:underline"
            >
              /{therapist.slug} →
            </Link>
          ) : (
            <Link
              to="/dashboard/profile"
              className="text-xs font-medium text-status-warning-text hover:underline"
            >
              Publish profile →
            </Link>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Live Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent>
              <p className="text-xs font-medium text-ink-muted">30-Day Revenue</p>
              <p className="mt-1.5 text-2xl font-semibold text-charcoal">
                {formatINR(summary?.totalRevenuePaise || 0)}
              </p>
              <p className="mt-1 text-xs text-ink-subtle">
                {summary?.paidTransactions || 0} paid transactions
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <p className="text-xs font-medium text-ink-muted">Active Clients</p>
              <p className="mt-1.5 text-2xl font-semibold text-charcoal">
                {summary?.activeClients ?? 0}
              </p>
              <Link
                to="/dashboard/clients"
                className="mt-1 inline-block text-xs text-sage-700 hover:underline"
              >
                Manage clients →
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <p className="text-xs font-medium text-ink-muted">Upcoming Sessions</p>
              <p className="mt-1.5 text-2xl font-semibold text-charcoal">
                {sessions.length}
              </p>
              <Link
                to="/dashboard/schedule"
                className="mt-1 inline-block text-xs text-sage-700 hover:underline"
              >
                View schedule →
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <p className="text-xs font-medium text-ink-muted">No-Show Rate</p>
              <p className="mt-1.5 text-2xl font-semibold text-charcoal">
                {summary?.noShowRatePercent ?? 0}%
              </p>
              <Link
                to="/dashboard/analytics"
                className="mt-1 inline-block text-xs text-sage-700 hover:underline"
              >
                View analytics →
              </Link>
            </CardContent>
          </Card>
        </div>

        {/* Upcoming Sessions */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Upcoming Sessions</CardTitle>
              <CardDescription>Next booked appointments</CardDescription>
            </div>
            <Link
              to="/dashboard/schedule"
              className="text-xs font-medium text-sage-700 hover:underline"
            >
              All sessions →
            </Link>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <EmptyState
                title="No upcoming sessions"
                description="Share your branded link with clients to receive bookings."
              />
            ) : (
              <div className="divide-y divide-warm-100 text-sm">
                {sessions.map((s) => (
                  <div
                    key={s._id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-medium text-charcoal">
                        {s.clientId?.name || 'Client'}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {new Date(s.dateTime).toLocaleString()} · {s.duration} min ·{' '}
                        {s.mode}
                      </p>
                    </div>
                    <Badge variant="sage">{s.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
