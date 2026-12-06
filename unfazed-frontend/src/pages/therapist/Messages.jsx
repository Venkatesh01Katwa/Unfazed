import { useEffect, useState } from 'react';
import api from '../../api/axiosInstance';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Loader,
  PageContainer,
} from '../../components/common';
import ChatWindow from '../../components/chat/ChatWindow';
import { useAuth } from '../../hooks/useAuth';
import { usePageMeta } from '../../utils/usePageMeta';

export default function Messages() {
  usePageMeta({
    title: 'Messages — Unfazed Dashboard',
    description: 'Real-time messaging with your clients.',
  });

  const { therapist } = useAuth();
  const [clients, setClients] = useState([]);
  const [selectedClient, setSelectedClient] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/clients')
      .then((res) => {
        if (!active) return;
        const list = res.data?.clients || [];
        setClients(list);
        if (list.length > 0) {
          setSelectedClient(list[0]);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load clients.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedClient?._id) return;
    let active = true;
    api
      .get(`/chat/messages/${selectedClient._id}`)
      .then((res) => {
        if (active) setMessages(res.data?.messages || []);
      })
      .catch(() => {
        if (active) setMessages([]);
      });
    return () => {
      active = false;
    };
  }, [selectedClient]);

  if (loading) {
    return (
      <PageContainer title="Messages">
        <Loader message="Loading conversations..." />
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer title="Messages">
        <ErrorState title="Could not load messages" message={error} />
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Messages"
      subtitle="Real-time therapist-client messaging via Socket.io."
    >
      {clients.length === 0 ? (
        <EmptyState
          title="No clients to message yet"
          description="Conversations become available once clients book or submit an intake form."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-4" padding={false}>
            <CardHeader className="p-4 border-b border-warm-200 mb-0">
              <CardTitle>Clients</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-warm-100 max-h-[380px] overflow-y-auto">
              {clients.map((c) => {
                const active = selectedClient?._id === c._id;
                return (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => setSelectedClient(c)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      active ? 'bg-sage-50' : 'hover:bg-warm-50'
                    }`}
                  >
                    <p className="text-sm font-medium text-charcoal">{c.name}</p>
                    <p className="text-xs text-ink-muted truncate">{c.email}</p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <div className="lg:col-span-8">
            {selectedClient && therapist && (
              <ChatWindow
                key={selectedClient._id}
                therapistId={therapist.id}
                clientId={selectedClient._id}
                currentRole="therapist"
                initialMessages={messages}
                recipientName={selectedClient.name}
              />
            )}
          </div>
        </div>
      )}
    </PageContainer>
  );
}
