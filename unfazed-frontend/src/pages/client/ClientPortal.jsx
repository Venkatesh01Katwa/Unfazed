import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axiosInstance';
import ChatWindow from '../../components/chat/ChatWindow';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Loader,
  PageContainer,
} from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { formatINR } from '../../utils/mockData';
import { sanitizeNoteHtml } from '../../utils/sanitizeHtml';
import { usePageMeta } from '../../utils/usePageMeta';

const PORTAL_TABS = [
  { id: 'sessions', label: 'Booked Sessions' },
  { id: 'payments', label: 'Payments & Packages' },
  { id: 'notes', label: 'Shared Notes' },
  { id: 'messages', label: 'Messages' },
];

const STATUS_BADGE = {
  booked: 'sage',
  completed: 'success',
  cancelled: 'neutral',
  'no-show': 'danger',
  paid: 'success',
  created: 'warning',
  failed: 'danger',
};

/**
 * Client Portal (/portal and /portal/:slug) with side-menu navigation
 * for Booked Sessions, Payments & Packages, Shared Notes, and Messages.
 */
export default function ClientPortal() {
  const { slug } = useParams();
  const { isAuthenticated, role, user } = useAuth();
  const [activeTab, setActiveTab] = useState('sessions');

  const [portalData, setPortalData] = useState({
    sessions: [],
    payments: [],
    clientPackages: [],
    sharedNotes: [],
    conversations: [],
  });
  const [loading, setLoading] = useState(role === 'client');
  const [selectedConv, setSelectedConv] = useState(null);
  const [chatSession, setChatSession] = useState(null);
  const [chatError, setChatError] = useState('');

  usePageMeta({
    title: 'Client Portal — Unfazed',
    description:
      'View your booked therapy sessions, payments, shared notes, and messages.',
  });

  useEffect(() => {
    if (!isAuthenticated || role !== 'client') return;
    let active = true;

    api
      .get('/clients/my-portal')
      .then((res) => {
        if (!active) return;
        const data = res.data || {};
        setPortalData({
          sessions: data.sessions || [],
          payments: data.payments || [],
          clientPackages: data.clientPackages || [],
          sharedNotes: data.sharedNotes || [],
          conversations: data.conversations || [],
        });
        if (data.conversations?.length > 0) {
          setSelectedConv(data.conversations[0]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, role]);

  const handleOpenChat = async (conv) => {
    if (!conv || !user?.email) return;
    setSelectedConv(conv);
    setChatError('');
    try {
      const res = await api.post('/chat/client-token', {
        slug: conv.therapistSlug,
        email: user.email,
      });
      setChatSession(res.data || null);
    } catch (err) {
      setChatError(err.message || 'Could not connect to chat.');
    }
  };

  if (!isAuthenticated || role !== 'client') {
    return (
      <PageContainer
        title="Client Portal"
        subtitle="Your personal space to manage booked sessions, payments, shared clinical notes, and therapist messages."
        maxWidth="max-w-3xl"
        className="px-4 sm:px-6 py-12"
      >
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Sign in as a Client to open your portal</CardTitle>
              <CardDescription>
                Once signed in, you will see your booked appointments, payment history, shared notes, and live chat in one place.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Link
              to="/login"
              className="inline-flex items-center justify-center h-10 px-5 rounded-full text-sm font-medium bg-sage-500 text-white hover:bg-sage-600 transition-colors"
            >
              Login as Client
            </Link>
            <Link
              to={slug ? `/${slug}/book` : '/therapists'}
              className="inline-flex items-center justify-center h-10 px-5 rounded-full text-sm font-medium bg-white text-charcoal border border-warm-200 hover:bg-warm-50 transition-colors"
            >
              Browse &amp; Book a Session
            </Link>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title={`Welcome, ${user?.name}`}
      subtitle="Manage your booked sessions, payments, shared notes, and therapist messages."
      actions={
        <Link
          to="/therapists"
          className="inline-flex items-center justify-center h-9 px-4 rounded-full text-xs font-medium bg-sage-500 text-white hover:bg-sage-600 transition-colors"
        >
          Book New Session
        </Link>
      }
      maxWidth="max-w-6xl"
      className="px-4 sm:px-6 lg:px-8 py-8 sm:py-10"
    >
      {loading ? (
        <Loader message="Loading your client portal..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Client Portal Side Menu */}
          <aside className="lg:col-span-3">
            <Card padding={false} className="p-2">
              <nav aria-label="Client portal navigation" className="space-y-1">
                {PORTAL_TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-sage-50 text-sage-700'
                          : 'text-ink-muted hover:bg-warm-50 hover:text-charcoal'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            </Card>
          </aside>

          {/* Main Section Content */}
          <div className="lg:col-span-9">
            {activeTab === 'sessions' && (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Booked Sessions</CardTitle>
                    <CardDescription>
                      Your upcoming and past therapy appointments
                    </CardDescription>
                  </div>
                  <Badge variant="sage">{portalData.sessions.length} total</Badge>
                </CardHeader>
                <CardContent>
                  {portalData.sessions.length === 0 ? (
                    <EmptyState
                      title="No sessions booked yet"
                      description="Browse therapists to book your first session."
                    />
                  ) : (
                    <div className="divide-y divide-warm-100 text-sm">
                      {portalData.sessions.map((s) => (
                        <div
                          key={s._id}
                          className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-semibold text-charcoal">
                              {s.therapistId?.name || 'Therapist'}
                            </p>
                            <p className="text-xs text-ink-muted mt-0.5">
                              {new Date(s.dateTime).toLocaleString()} · {s.duration} min · {s.mode}
                            </p>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <Badge variant={STATUS_BADGE[s.status] || 'neutral'}>
                              {s.status}
                            </Badge>
                            {s.status === 'booked' && s.therapistId?.slug && (
                              <Link
                                to={`/${s.therapistId.slug}/pay?sessionId=${s._id}`}
                                className="text-xs font-medium text-sage-600 hover:underline"
                              >
                                Pay Now →
                              </Link>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {activeTab === 'payments' && (
              <div className="space-y-5">
                <Card>
                  <CardHeader>
                    <CardTitle>Active Packages</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {portalData.clientPackages.length === 0 ? (
                      <EmptyState
                        title="No session packages"
                        description="Multi-session packages you purchase will appear here."
                      />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {portalData.clientPackages.map((cp) => (
                          <div
                            key={cp._id}
                            className="rounded-xl border border-warm-100 bg-warm-50 p-4 text-sm"
                          >
                            <p className="font-semibold text-charcoal">
                              {cp.packageId?.name || 'Package'}
                            </p>
                            <p className="text-xs text-ink-muted mt-1">
                              {cp.remainingSessions} of {cp.totalSessions} sessions left ·{' '}
                              <span className="capitalize">{cp.status}</span>
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Payment History</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {portalData.payments.length === 0 ? (
                      <EmptyState
                        title="No payments yet"
                        description="Your verified session and package payments will appear here."
                      />
                    ) : (
                      <div className="divide-y divide-warm-100 text-sm">
                        {portalData.payments.map((p) => (
                          <div
                            key={p._id}
                            className="py-3 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="font-medium text-charcoal">
                                {p.therapistId?.name || 'Therapist'} —{' '}
                                {p.packageId?.name || 'Single Session'}
                              </p>
                              <p className="text-xs text-ink-muted">
                                {new Date(p.createdAt).toLocaleDateString()} ·{' '}
                                {p.invoiceNumber || p.razorpayOrderId}
                              </p>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span className="font-semibold text-charcoal">
                                {formatINR(p.amount)}
                              </span>
                              <Badge variant={STATUS_BADGE[p.status] || 'neutral'}>
                                {p.status}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'notes' && (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Shared Clinical Notes</CardTitle>
                    <CardDescription>
                      Only notes explicitly shared by your therapist are shown here.
                    </CardDescription>
                  </div>
                  <Badge variant="sage">Shared Only</Badge>
                </CardHeader>
                <CardContent>
                  {portalData.sharedNotes.length === 0 ? (
                    <EmptyState
                      title="No shared notes yet"
                      description="Summaries shared by your therapist will appear here."
                    />
                  ) : (
                    <div className="space-y-3">
                      {portalData.sharedNotes.map((note) => (
                        <div
                          key={note.id}
                          className="rounded-xl border border-warm-100 bg-warm-50 p-4"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <p className="text-sm font-semibold text-charcoal">
                              {note.title}
                            </p>
                            <span className="text-xs text-ink-subtle">
                              {note.therapistName} ·{' '}
                              {new Date(note.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <div
                            className="text-sm text-ink-muted leading-relaxed"
                            dangerouslySetInnerHTML={{
                              __html: sanitizeNoteHtml(note.content),
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {activeTab === 'messages' && (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Messages</CardTitle>
                    <CardDescription>
                      Real-time chat with your therapist
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {portalData.conversations.length === 0 ? (
                    <EmptyState
                      title="No therapist conversations yet"
                      description="Book a session or submit an intake form to start messaging a therapist."
                    />
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-2">
                        {portalData.conversations.map((conv) => (
                          <Button
                            key={conv.clientId}
                            size="sm"
                            variant={
                              selectedConv?.clientId === conv.clientId
                                ? 'primary'
                                : 'secondary'
                            }
                            onClick={() => handleOpenChat(conv)}
                          >
                            Chat with {conv.therapistName}
                          </Button>
                        ))}
                      </div>
                      {chatError && (
                        <p className="text-sm text-status-danger-text" role="alert">
                          {chatError}
                        </p>
                      )}
                      {chatSession && (
                        <ChatWindow
                          therapistId={chatSession.therapistId}
                          clientId={chatSession.clientId}
                          currentRole="client"
                          authToken={chatSession.token}
                          initialMessages={chatSession.messages || []}
                          recipientName={chatSession.therapistName}
                        />
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </PageContainer>
  );
}
