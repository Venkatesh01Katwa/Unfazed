import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axiosInstance';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  Loader,
  PageContainer,
  Select,
} from '../../components/common';
import { usePageMeta } from '../../utils/usePageMeta';

export default function ClientDetail() {
  const { id } = useParams();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [client, setClient] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [payments, setPayments] = useState([]);
  const [notes, setNotes] = useState([]);

  const [status, setStatus] = useState('active');
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get(`/clients/${id}`)
      .then((res) => {
        if (!active) return;
        const c = res.data?.client;
        setClient(c || null);
        setSessions(res.data?.sessions || []);
        setPayments(res.data?.payments || []);
        setNotes(res.data?.notes || []);
        if (c) {
          setStatus(c.status || 'active');
          setTagsText((c.tags || []).join(', '));
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Client not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  usePageMeta({
    title: client ? `${client.name} — Client Detail` : 'Client Detail — Unfazed',
    description: 'Client intake, consent record, sessions, and clinical notes.',
  });

  const handleSaveMeta = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage('');
    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await api.patch(`/clients/${id}`, { status, tags });
      setClient(res.data?.client || client);
      setSaveMessage('Client details updated.');
    } catch (err) {
      setSaveMessage(err.message || 'Failed to update client.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageContainer title="Client Detail">
        <Loader message="Loading client record..." />
      </PageContainer>
    );
  }

  if (error || !client) {
    return (
      <PageContainer title="Client Detail">
        <ErrorState title="Client not found" message={error} />
      </PageContainer>
    );
  }

  const intake = client.intake || {};
  const consent = client.consent || {};

  return (
    <PageContainer
      title={client.name}
      subtitle={`${client.email}${client.phone ? ` · ${client.phone}` : ''}`}
      actions={
        <Link
          to="/dashboard/clients"
          className="text-sm font-medium text-ink-muted hover:text-charcoal"
        >
          ← All Clients
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Status & Tags */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Client Status &amp; Tags</CardTitle>
              <CardDescription>Organize your client directory.</CardDescription>
            </div>
            <Badge variant={consent.given ? 'success' : 'warning'}>
              {consent.given ? 'Consent Signed' : 'Consent Pending'}
            </Badge>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSaveMeta}
              className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
            >
              <Select
                label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="archived">Archived</option>
              </Select>
              <Input
                label="Tags (comma-separated)"
                placeholder="anxiety, cbt, weekly"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
              />
              <Button type="submit" loading={saving}>
                Save Changes
              </Button>
            </form>
            {saveMessage && (
              <p className="mt-3 text-xs text-sage-700">{saveMessage}</p>
            )}
          </CardContent>
        </Card>

        {/* Intake & Digital Consent */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Intake &amp; Digital Consent</CardTitle>
              <CardDescription>
                Submitted by client prior to therapy sessions.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {!consent.given && !intake.presentingConcern ? (
              <EmptyState
                title="Intake not submitted yet"
                description="Share your intake link (/:your-slug/intake) with this client before their first session."
              />
            ) : (
              <div className="space-y-4 text-sm">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-warm-50 border border-warm-200 rounded-xl p-4">
                  <div>
                    <span className="text-xs text-ink-muted block">Age</span>
                    <span className="font-medium text-charcoal">
                      {intake.demographics?.age || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-ink-muted block">Gender</span>
                    <span className="font-medium text-charcoal">
                      {intake.demographics?.gender || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-ink-muted block">Occupation</span>
                    <span className="font-medium text-charcoal">
                      {intake.demographics?.occupation || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-ink-muted block">City</span>
                    <span className="font-medium text-charcoal">
                      {intake.demographics?.city || '—'}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                    Presenting Concern
                  </h3>
                  <p className="text-charcoal leading-relaxed">
                    {intake.presentingConcern || '—'}
                  </p>
                </div>

                {intake.history && (
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                      Relevant History
                    </h3>
                    <p className="text-charcoal leading-relaxed">
                      {intake.history}
                    </p>
                  </div>
                )}

                {consent.given && (
                  <div className="rounded-lg bg-status-success-bg border border-emerald-200 px-3.5 py-2.5 text-xs text-status-success-text">
                    Digital consent recorded on{' '}
                    <strong>
                      {new Date(consent.timestamp).toLocaleString()}
                    </strong>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Session History */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Session History</CardTitle>
              <CardDescription>Appointments with this client.</CardDescription>
            </div>
            <Badge variant="neutral">{sessions.length}</Badge>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <EmptyState
                title="No sessions recorded"
                description="Booked appointments with this client will appear here."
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
                        {new Date(s.dateTime).toLocaleString()}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {s.duration} min · {s.mode}
                      </p>
                    </div>
                    <Badge variant="sage">{s.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payments & Notes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Payment History</CardTitle>
            </CardHeader>
            <CardContent>
              {payments.length === 0 ? (
                <EmptyState
                  title="No payments yet"
                  description="Client session and package payments will appear here."
                />
              ) : (
                <div className="divide-y divide-warm-100 text-sm">
                  {payments.map((p) => (
                    <div key={p._id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-charcoal">
                          ₹{Math.round((p.amount || 0) / 100)}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {new Date(p.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge variant={p.status === 'paid' ? 'success' : 'warning'}>
                        {p.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Clinical Notes</CardTitle>
            </CardHeader>
            <CardContent>
              {notes.length === 0 ? (
                <EmptyState
                  title="No clinical notes yet"
                  description="Private and shared notes for this client will appear here."
                />
              ) : (
                <div className="divide-y divide-warm-100 text-sm">
                  {notes.map((n) => (
                    <div key={n._id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-charcoal">{n.title}</p>
                        <p className="text-xs text-ink-muted">
                          {new Date(n.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge variant={n.type === 'private' ? 'warning' : 'sage'}>
                        {n.type}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}
