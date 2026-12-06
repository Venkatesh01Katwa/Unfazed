import { useEffect, useState } from 'react';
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
import NoteEditor from '../../components/notes/NoteEditor';
import UpgradePrompt from '../../components/common/UpgradePrompt';
import { useEntitlement } from '../../hooks/useEntitlement';
import { sanitizeNoteHtml } from '../../utils/sanitizeHtml';
import { usePageMeta } from '../../utils/usePageMeta';

export default function Notes() {
  usePageMeta({
    title: 'Clinical Notes — Unfazed Dashboard',
    description: 'Write private therapist-only notes and shared client summaries.',
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [clients, setClients] = useState([]);
  const [notes, setNotes] = useState([]);
  const [filterType, setFilterType] = useState('all');

  // Editor form state
  const [editingId, setEditingId] = useState(null);
  const [clientId, setClientId] = useState('');
  const [type, setType] = useState('private');
  const [templateType, setTemplateType] = useState('freeform');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('<p></p>');
  const [saving, setSaving] = useState(false);
  const [formMsg, setFormMsg] = useState('');
  const { allowed: canUseTemplates, currentTier } = useEntitlement(
    'advancedNoteTemplates'
  );

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [clientsRes, notesRes] = await Promise.all([
        api.get('/clients'),
        api.get('/notes'),
      ]);
      const clientList = clientsRes.data?.clients || [];
      setClients(clientList);
      setNotes(notesRes.data?.notes || []);
      if (clientList.length > 0 && !clientId) {
        setClientId(clientList[0]._id);
      }
    } catch (err) {
      setError(err.message || 'Could not load clinical notes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/clients'), api.get('/notes')])
      .then(([clientsRes, notesRes]) => {
        if (!active) return;
        const clientList = clientsRes.data?.clients || [];
        setClients(clientList);
        setNotes(notesRes.data?.notes || []);
        if (clientList.length > 0) {
          setClientId(clientList[0]._id);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load clinical notes.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('<p></p>');
    setType('private');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!clientId || !title.trim()) return;
    setSaving(true);
    setFormMsg('');

    try {
      if (editingId) {
        const res = await api.put(`/notes/${editingId}`, {
          title,
          content,
          type,
        });
        const updated = res.data?.note;
        setNotes((prev) =>
          prev.map((n) => (n._id === editingId ? { ...n, ...updated } : n))
        );
        setFormMsg('Note updated.');
        resetForm();
      } else {
        await api.post('/notes', {
          clientId,
          title,
          content,
          type,
          templateType,
        });
        const refreshed = await api.get('/notes');
        setNotes(refreshed.data?.notes || []);
        setFormMsg('Note saved.');
        resetForm();
      }
    } catch (err) {
      setFormMsg(err.message || 'Could not save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (note) => {
    setEditingId(note._id);
    setClientId(note.clientId?._id || note.clientId);
    setTitle(note.title);
    setContent(note.content);
    setType(note.type);
    setFormMsg('');
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/notes/${id}`);
      setNotes((prev) => prev.filter((n) => n._id !== id));
    } catch (err) {
      setFormMsg(err.message || 'Could not delete note.');
    }
  };

  const visibleNotes =
    filterType === 'all' ? notes : notes.filter((n) => n.type === filterType);

  if (loading) {
    return (
      <PageContainer title="Clinical Notes">
        <Loader message="Loading clinical notes..." />
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer title="Clinical Notes">
        <ErrorState title="Could not load notes" message={error} onRetry={loadAll} />
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Clinical Documentation"
      subtitle="Private notes stay strictly confidential to you; shared notes appear in the client portal."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Note Editor */}
        <div className="lg:col-span-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>{editingId ? 'Edit Note' : 'New Clinical Note'}</CardTitle>
                <CardDescription>
                  Select visibility carefully before saving.
                </CardDescription>
              </div>
              <Badge variant={type === 'private' ? 'warning' : 'sage'}>
                {type === 'private' ? 'Private (Therapist Only)' : 'Shared (Client Visible)'}
              </Badge>
            </CardHeader>
            <CardContent>
              {clients.length === 0 ? (
                <EmptyState
                  title="No clients yet"
                  description="Add or book a client before creating session notes."
                />
              ) : (
                <form onSubmit={handleSave} className="space-y-4">
                  {!editingId && (
                    <Select
                      label="Client"
                      value={clientId}
                      onChange={(e) => setClientId(e.target.value)}
                    >
                      {clients.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name} ({c.email})
                        </option>
                      ))}
                    </Select>
                  )}

                  <Input
                    label="Note Title"
                    required
                    placeholder="e.g., Session 3 Summary & Reflections"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />

                  <Select
                    label="Visibility"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                  >
                    <option value="private">Private — Therapist Only</option>
                    <option value="shared">Shared — Visible to Client</option>
                  </Select>

                  <Select
                    label="Note Format"
                    value={templateType}
                    onChange={(e) => setTemplateType(e.target.value)}
                  >
                    <option value="freeform">Freeform Clinical Note</option>
                    <option value="soap">SOAP Template (Pro / Premium)</option>
                    <option value="dap">DAP Template (Pro / Premium)</option>
                  </Select>

                  {templateType !== 'freeform' && !canUseTemplates && (
                    <UpgradePrompt
                      title="Structured SOAP / DAP templates are gated"
                      message="Switch to Professional or Premium in Settings to save structured templates."
                      currentTier={currentTier}
                    />
                  )}

                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-charcoal">
                      Content
                    </span>
                    <NoteEditor value={content} onChange={setContent} />
                  </div>

                  {formMsg && (
                    <p className="text-xs text-sage-700">{formMsg}</p>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    {editingId && (
                      <Button variant="ghost" onClick={resetForm}>
                        Cancel Edit
                      </Button>
                    )}
                    <Button type="submit" loading={saving}>
                      {editingId ? 'Update Note' : 'Save Note'}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Notes List */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-charcoal">
              Saved Notes ({visibleNotes.length})
            </h2>
            <select
              aria-label="Filter notes by visibility"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="h-9 rounded-lg border border-warm-200 bg-white px-3 text-xs text-charcoal"
            >
              <option value="all">All notes</option>
              <option value="private">Private only</option>
              <option value="shared">Shared only</option>
            </select>
          </div>

          {visibleNotes.length === 0 ? (
            <EmptyState
              title="No notes found"
              description="Notes you create will appear here."
            />
          ) : (
            <div className="space-y-3">
              {visibleNotes.map((note) => (
                <Card key={note._id}>
                  <CardHeader className="mb-2">
                    <div>
                      <CardTitle>{note.title}</CardTitle>
                      <CardDescription>
                        {note.clientId?.name || 'Client'} ·{' '}
                        {new Date(note.createdAt).toLocaleDateString()}
                      </CardDescription>
                    </div>
                    <Badge variant={note.type === 'private' ? 'warning' : 'sage'}>
                      {note.type}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div
                      className="text-sm text-charcoal/90 leading-relaxed prose prose-sm max-w-none"
                      dangerouslySetInnerHTML={{
                        __html: sanitizeNoteHtml(note.content),
                      }}
                    />
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-warm-100">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleEdit(note)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleDelete(note._id)}
                      >
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
