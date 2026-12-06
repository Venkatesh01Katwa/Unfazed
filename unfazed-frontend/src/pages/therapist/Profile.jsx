import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axiosInstance';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  Loader,
  PageContainer,
  Select,
  Textarea,
} from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { usePageMeta } from '../../utils/usePageMeta';

const MODE_OPTIONS = [
  { value: 'video', label: 'Video Call' },
  { value: 'in-person', label: 'In-Person' },
  { value: 'audio', label: 'Audio Call' },
];

const DURATION_OPTIONS = [30, 45, 60, 90];

const TIMEZONE_OPTIONS = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Dubai',
  'Europe/London',
  'America/New_York',
];

function parseCsv(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function Profile() {
  usePageMeta({
    title: 'Public Profile — Unfazed Dashboard',
    description: 'Manage your public therapist profile and branded link.',
  });

  const { refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');

  const [form, setForm] = useState({
    name: '',
    slug: '',
    phone: '',
    location: '',
    profilePhoto: '',
    bio: '',
    qualificationsText: '',
    specializationsText: '',
    languagesText: '',
    sessionModes: ['video'],
    sessionDurations: [45, 60],
    sessionPriceInr: '1500',
    bufferTime: '15',
    timezone: 'Asia/Kolkata',
    isProfilePublished: false,
  });

  const applyProfileToForm = (t) => {
    if (!t) return;
    setForm({
      name: t.name || '',
      slug: t.slug || '',
      phone: t.phone || '',
      location: t.location || '',
      profilePhoto: t.profilePhoto || '',
      bio: t.bio || '',
      qualificationsText: (t.qualifications || []).join(', '),
      specializationsText: (t.specializations || []).join(', '),
      languagesText: (t.languages || []).join(', '),
      sessionModes: t.sessionModes?.length ? t.sessionModes : ['video'],
      sessionDurations: t.sessionDurations?.length
        ? t.sessionDurations
        : [45, 60],
      sessionPriceInr: String(
        Math.round((typeof t.sessionPrice === 'number' ? t.sessionPrice : 150000) / 100)
      ),
      bufferTime: String(t.bufferTime ?? 15),
      timezone: t.timezone || 'Asia/Kolkata',
      isProfilePublished: Boolean(t.isProfilePublished),
    });
  };

  const loadProfile = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api.get('/therapists/profile');
      applyProfileToForm(res.data?.therapist);
    } catch (err) {
      setLoadError(err.message || 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api
      .get('/therapists/profile')
      .then((res) => {
        if (active) applyProfileToForm(res.data?.therapist);
      })
      .catch((err) => {
        if (active) setLoadError(err.message || 'Failed to load profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleArrayValue = (key, value) => {
    setForm((prev) => {
      const current = prev[key];
      const exists = current.includes(value);
      if (exists && current.length === 1) return prev; // Keep at least one selected
      return {
        ...prev,
        [key]: exists
          ? current.filter((item) => item !== value)
          : [...current, value],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    setSaveSuccess('');

    try {
      const priceRupees = Math.max(0, Number(form.sessionPriceInr) || 0);
      const payload = {
        name: form.name,
        slug: form.slug,
        phone: form.phone,
        location: form.location,
        profilePhoto: form.profilePhoto,
        bio: form.bio,
        qualifications: parseCsv(form.qualificationsText),
        specializations: parseCsv(form.specializationsText),
        languages: parseCsv(form.languagesText),
        sessionModes: form.sessionModes,
        sessionDurations: form.sessionDurations,
        sessionPrice: Math.round(priceRupees * 100),
        bufferTime: Math.max(0, Number(form.bufferTime) || 0),
        timezone: form.timezone,
        isProfilePublished: form.isProfilePublished,
      };

      const res = await api.put('/therapists/profile', payload);
      const updated = res.data?.therapist;
      if (updated) {
        setForm((prev) => ({
          ...prev,
          slug: updated.slug,
          isProfilePublished: Boolean(updated.isProfilePublished),
        }));
      }
      await refreshUser();
      setSaveSuccess('Profile updated successfully.');
    } catch (err) {
      const detail = err.errors?.[0]?.message;
      setSaveError(detail || err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageContainer title="Public Profile" subtitle="Manage your branded therapist link.">
        <Loader message="Loading your profile..." />
      </PageContainer>
    );
  }

  if (loadError) {
    return (
      <PageContainer title="Public Profile" subtitle="Manage your branded therapist link.">
        <ErrorState title="Could not load profile" message={loadError} onRetry={loadProfile} />
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Public Profile & Branded Link"
      subtitle="Customize what clients see when they visit your public Unfazed page."
      actions={
        <div className="flex items-center gap-2.5">
          <Badge variant={form.isProfilePublished ? 'success' : 'warning'}>
            {form.isProfilePublished ? 'Published' : 'Draft'}
          </Badge>
          {form.isProfilePublished && form.slug && (
            <Link
              to={`/${form.slug}`}
              className="inline-flex items-center justify-center h-9 px-3.5 rounded-lg text-xs font-medium bg-white text-charcoal border border-warm-200 hover:bg-warm-50 transition-colors"
            >
              View Public Page →
            </Link>
          )}
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {saveError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-status-danger-bg px-4 py-3 text-sm text-status-danger-text"
          >
            {saveError}
          </div>
        )}
        {saveSuccess && (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-status-success-bg px-4 py-3 text-sm text-status-success-text"
          >
            {saveSuccess}
          </div>
        )}

        {/* Basic Info & Branded Link */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Identity &amp; Branded Link</CardTitle>
              <CardDescription>
                Your public URL will be{' '}
                <code className="text-charcoal font-medium">
                  /{form.slug || 'your-slug'}
                </code>
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Display Name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <Input
                label="Branded Link Slug"
                required
                helperText="Letters, numbers, and hyphens only (e.g., dr-ananya-sharma)"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Location"
                placeholder="e.g., Bengaluru, India"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
              <Input
                label="Phone (private — not shown on public page)"
                placeholder="+91 98765 43210"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <Input
              label="Profile Photo URL"
              type="url"
              placeholder="https://example.com/photo.jpg"
              value={form.profilePhoto}
              onChange={(e) =>
                setForm({ ...form, profilePhoto: e.target.value })
              }
            />

            <Textarea
              label="About / Bio"
              rows={4}
              placeholder="Share your therapeutic approach, background, and who you work with..."
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </CardContent>
        </Card>

        {/* Credentials & Focus Areas */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Credentials &amp; Specializations</CardTitle>
              <CardDescription>
                Separate multiple items with commas.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="Qualifications"
              placeholder="M.Phil Clinical Psychology, RCI Registered"
              value={form.qualificationsText}
              onChange={(e) =>
                setForm({ ...form, qualificationsText: e.target.value })
              }
            />
            <Input
              label="Specializations"
              placeholder="Anxiety & Stress, Depression, Relationship Counseling"
              value={form.specializationsText}
              onChange={(e) =>
                setForm({ ...form, specializationsText: e.target.value })
              }
            />
            <Input
              label="Languages Spoken"
              placeholder="English, Hindi"
              value={form.languagesText}
              onChange={(e) =>
                setForm({ ...form, languagesText: e.target.value })
              }
            />
          </CardContent>
        </Card>

        {/* Session Settings & Publishing */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Session Settings &amp; Visibility</CardTitle>
              <CardDescription>
                Configure session modes, durations, base fee, and publish status.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <span className="block text-sm font-medium text-charcoal mb-2">
                Session Modes
              </span>
              <div className="flex flex-wrap gap-2">
                {MODE_OPTIONS.map((mode) => {
                  const active = form.sessionModes.includes(mode.value);
                  return (
                    <button
                      key={mode.value}
                      type="button"
                      onClick={() => toggleArrayValue('sessionModes', mode.value)}
                      className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-sage-50 border-sage-500 text-sage-700'
                          : 'bg-white border-warm-200 text-ink-muted hover:bg-warm-50'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-charcoal mb-2">
                Session Durations (minutes)
              </span>
              <div className="flex flex-wrap gap-2">
                {DURATION_OPTIONS.map((mins) => {
                  const active = form.sessionDurations.includes(mins);
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() =>
                        toggleArrayValue('sessionDurations', mins)
                      }
                      className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-sage-50 border-sage-500 text-sage-700'
                          : 'bg-white border-warm-200 text-ink-muted hover:bg-warm-50'
                      }`}
                    >
                      {mins} min
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Base 60-min Fee (INR ₹)"
                type="number"
                min="0"
                value={form.sessionPriceInr}
                onChange={(e) =>
                  setForm({ ...form, sessionPriceInr: e.target.value })
                }
              />
              <Input
                label="Buffer Time (minutes)"
                type="number"
                min="0"
                max="120"
                value={form.bufferTime}
                onChange={(e) =>
                  setForm({ ...form, bufferTime: e.target.value })
                }
              />
              <Select
                label="Timezone"
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </Select>
            </div>

            <label className="flex items-start gap-3 p-4 rounded-xl border border-warm-200 bg-warm-50 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isProfilePublished}
                onChange={(e) =>
                  setForm({ ...form, isProfilePublished: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-warm-300 text-sage-600 focus:ring-sage-500"
              />
              <div>
                <span className="block text-sm font-medium text-charcoal">
                  Publish public profile
                </span>
                <span className="block text-xs text-ink-muted mt-0.5">
                  When enabled, clients can view your profile at{' '}
                  <code>/{form.slug || 'your-slug'}</code>.
                </span>
              </div>
            </label>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="submit" loading={saving} size="lg">
            Save Profile
          </Button>
        </div>
      </form>
    </PageContainer>
  );
}
