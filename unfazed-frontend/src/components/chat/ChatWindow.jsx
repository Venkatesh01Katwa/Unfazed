import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Button } from '../common';

function getSocketBaseUrl() {
  const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
  return apiBase.replace(/\/api\/?$/, '');
}

/**
 * Reusable real-time Socket.io chat window for both Therapist and Client views.
 */
export default function ChatWindow({
  therapistId,
  clientId,
  currentRole, // 'therapist' | 'client'
  authToken = null, // Optional for client token; therapists use HTTP-only cookie
  initialMessages = [],
  recipientName = 'Conversation',
}) {
  const [liveMessages, setLiveMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [connected, setConnected] = useState(false);
  const [socketError, setSocketError] = useState('');
  const socketRef = useRef(null);
  const bottomRef = useRef(null);

  const messages = [...initialMessages, ...liveMessages.filter((lm) => !initialMessages.some((im) => im._id === lm._id))];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!therapistId || !clientId) return;

    const socket = io(getSocketBaseUrl(), {
      withCredentials: true,
      auth: authToken ? { token: authToken } : undefined,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setSocketError('');
      socket.emit('join-room', { therapistId, clientId }, (ack) => {
        if (!ack?.ok) {
          setSocketError(ack?.error || 'Could not join chat room');
        }
      });
    });

    socket.on('connect_error', (err) => {
      setConnected(false);
      setSocketError(err.message || 'Chat connection failed');
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('receive-message', (msg) => {
      if (
        String(msg.therapistId) === String(therapistId) &&
        String(msg.clientId) === String(clientId)
      ) {
        setLiveMessages((prev) => [...prev, msg]);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [therapistId, clientId, authToken]);

  const handleSend = (e) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !socketRef.current) return;

    socketRef.current.emit(
      'send-message',
      { therapistId, clientId, body: trimmed },
      (ack) => {
        if (!ack?.ok) {
          setSocketError(ack?.error || 'Message could not be sent');
        } else {
          setDraft('');
        }
      }
    );
  };

  return (
    <div className="flex flex-col h-[380px] sm:h-[440px] rounded-xl border border-warm-200 bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-warm-200 bg-warm-50 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-charcoal truncate">
          {recipientName}
        </span>
        <span
          className={`text-[11px] font-medium ${
            connected ? 'text-status-success-text' : 'text-ink-muted'
          }`}
        >
          {connected ? 'Connected' : 'Connecting...'}
        </span>
      </div>

      {socketError && (
        <div
          role="alert"
          className="px-3.5 py-2 bg-status-danger-bg text-status-danger-text text-xs border-b border-red-200"
        >
          {socketError}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-cream/60">
        {messages.length === 0 ? (
          <p className="text-xs text-ink-muted text-center py-8">
            No messages yet. Start the conversation below.
          </p>
        ) : (
          messages.map((m, idx) => {
            const isMine = m.senderRole === currentRole;
            return (
              <div
                key={m._id || `${m.createdAt}-${idx}`}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                    isMine
                      ? 'bg-sage-500 text-white rounded-br-xs'
                      : 'bg-white border border-warm-200 text-charcoal rounded-bl-xs'
                  }`}
                >
                  <p>{m.body}</p>
                  {m.createdAt && (
                    <span
                      className={`block text-[10px] mt-1 ${
                        isMine ? 'text-white/80' : 'text-ink-subtle'
                      }`}
                    >
                      {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="p-3 border-t border-warm-200 bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message..."
          aria-label="Message text"
          maxLength={2000}
          className="flex-1 h-10 rounded-lg border border-warm-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-sage-500/30 focus:border-sage-500"
        />
        <Button type="submit" disabled={!connected || !draft.trim()}>
          Send
        </Button>
      </form>
    </div>
  );
}
