import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axiosInstance';
import {
  Badge,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Input,
  Loader,
  PageContainer,
  Select,
} from '../../components/common';
import { usePageMeta } from '../../utils/usePageMeta';

const STATUS_BADGE = {
  active: 'success',
  inactive: 'warning',
  archived: 'neutral',
};

export default function Clients() {
  usePageMeta({
    title: 'Clients — Unfazed Dashboard',
    description: 'View and manage your therapy clients, intake, and consent status.',
  });

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');

  useEffect(() => {
    let active = true;
    const [sortBy, sortOrder] = sortOption.split(':');

    const timer = setTimeout(() => {
      api
        .get('/clients', {
          params: {
            search: search.trim() || undefined,
            status: statusFilter || undefined,
            sortBy,
            sortOrder,
          },
        })
        .then((res) => {
          if (!active) return;
          setClients(res.data?.clients || []);
          setError('');
        })
        .catch((err) => {
          if (!active) return;
          setError(err.message || 'Could not load clients.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, statusFilter, sortOption]);

  const reload = () => {
    setLoading(true);
    const [sortBy, sortOrder] = sortOption.split(':');
    api
      .get('/clients', {
        params: {
          search: search.trim() || undefined,
          status: statusFilter || undefined,
          sortBy,
          sortOrder,
        },
      })
      .then((res) => {
        setClients(res.data?.clients || []);
        setError('');
      })
      .catch((err) => setError(err.message || 'Could not load clients.'))
      .finally(() => setLoading(false));
  };

  return (
    <PageContainer
      title="Clients"
      subtitle="Search, filter, and review client intake, sessions, and consent records."
      actions={<Badge variant="sage">{clients.length} shown</Badge>}
    >
      <Card className="mb-5">
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Search"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="archived">Archived</option>
            </Select>
            <Select
              label="Sort by"
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="createdAt:asc">Oldest first</option>
              <option value="name:asc">Name (A–Z)</option>
              <option value="name:desc">Name (Z–A)</option>
              <option value="lastSession:desc">Recent session</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Loader message="Loading clients..." />
      ) : error ? (
        <ErrorState title="Could not load clients" message={error} onRetry={reload} />
      ) : clients.length === 0 ? (
        <EmptyState
          title="No clients found"
          description="Clients appear here automatically when they book a session or submit an intake form."
        />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-warm-200 bg-warm-50 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Consent</th>
                  <th className="py-3 px-4">Sessions</th>
                  <th className="py-3 px-4">Last Session</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-warm-100 text-sm">
                {clients.map((client) => (
                  <tr
                    key={client._id}
                    className="hover:bg-warm-50/70 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-charcoal">{client.name}</p>
                      <p className="text-xs text-ink-muted">{client.email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={STATUS_BADGE[client.status] || 'neutral'}>
                        {client.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={client.consentGiven ? 'success' : 'warning'}>
                        {client.consentGiven ? 'Signed' : 'Pending'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-ink-muted">
                      {client.sessionCount || 0}
                    </td>
                    <td className="py-3.5 px-4 text-ink-muted text-xs">
                      {client.lastSessionDate
                        ? new Date(client.lastSessionDate).toLocaleDateString()
                        : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        to={`/dashboard/clients/${client._id}`}
                        className="text-xs font-medium text-sage-700 hover:underline"
                      >
                        View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </PageContainer>
  );
}
