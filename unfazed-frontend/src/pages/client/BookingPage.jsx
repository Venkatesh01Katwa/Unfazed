import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { addDays, format } from 'date-fns';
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
  Textarea,
} from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { MOCK_THERAPISTS, formatINR } from '../../utils/mockData';
import { usePageMeta } from '../../utils/usePageMeta';

const MODE_OPTIONS = [
  { value: 'video', label: 'Video Call' },
  { value: 'in-person', label: 'In-Person' },
  { value: 'audio', label: 'Audio Call' },
];

const TODAY_STR = format(new Date(), 'yyyy-MM-dd');
const DEFAULT_TIMEZONE = 'Asia/Kolkata';

function getDefaultDate() {
  return format(addDays(new Date(), 1), 'yyyy-MM-dd');
}

function buildSampleSlots(dateStr, durationMinutes) {
  const times = [
    { start: '10:00', label: '10:00 AM' },
    { start: '11:30', label: '11:30 AM' },
    { start: '15:00', label: '3:00 PM' },
    { start: '16:30', label: '4:30 PM' },
  ];
  return times.map((t) => {
    const startUtc = new Date(`${dateStr}T${t.start}:00+05:30`);
    const endUtc = new Date(startUtc.getTime() + durationMinutes * 60000);
    return {
      startUtc: startUtc.toISOString(),
      endUtc: endUtc.toISOString(),
      label: `${t.label} (${durationMinutes} min)`,
    };
  });
}

export default function BookingPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const { user, role } = useAuth();

  const [therapist, setTherapist] = useState(null);
  const [isSample, setIsSample] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState('');

  const [selectedDate, setSelectedDate] = useState(getDefaultDate);
  const [selectedDuration, setSelectedDuration] = useState(
    Number(searchParams.get('duration')) || 60
  );
  const [selectedMode, setSelectedMode] = useState('video');

  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [clientName, setClientName] = useState(
    role === 'client' ? user?.name || '' : ''
  );
  const [clientEmail, setClientEmail] = useState(
    role === 'client' ? user?.email || '' : ''
  );
  const [clientPhone, setClientPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    let active = true;
    const normalized = String(slug || '').toLowerCase().trim();

    api
      .get(`/therapists/public/${encodeURIComponent(normalized)}`)
      .then((res) => {
        if (!active) return;
        const t = res.data?.therapist;
        setTherapist(t);
        setIsSample(false);
        if (t?.sessionDurations?.length && !searchParams.get('duration')) {
          setSelectedDuration(t.sessionDurations[0]);
        }
        if (t?.sessionModes?.length) {
          setSelectedMode(t.sessionModes[0]);
        }
      })
      .catch((err) => {
        if (!active) return;
        const fallback =
          normalized === 'dr-sharma' ? MOCK_THERAPISTS['dr-sharma'] : null;
        if (fallback) {
          setTherapist(fallback);
          setIsSample(true);
        } else {
          setProfileError(err.message || 'Therapist not found.');
        }
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [slug, searchParams]);

  useEffect(() => {
    if (!therapist || isSample || !selectedDate) return;

    let active = true;
    api
      .get(`/scheduling/slots/${encodeURIComponent(therapist.slug)}`, {
        params: {
          date: selectedDate,
          duration: selectedDuration,
          timezone: DEFAULT_TIMEZONE,
        },
      })
      .then((res) => {
        if (!active) return;
        setSlots(res.data?.slots || []);
        setSlotsError('');
        setSelectedSlot(null);
      })
      .catch((err) => {
        if (!active) return;
        setSlotsError(err.message || 'Unable to load available slots.');
        setSlots([]);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [therapist, isSample, selectedDate, selectedDuration]);

  const displayedSlots = isSample
    ? buildSampleSlots(selectedDate, selectedDuration)
    : slots;

  usePageMeta({
    title: therapist
      ? `Book a Session with ${therapist.name} — Unfazed`
      : 'Book a Session — Unfazed',
    description: 'Select an available time slot and confirm your session.',
  });

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedSlot) return;

    if (isSample) {
      setConfirmedBooking({
        id: null,
        therapistName: therapist.name,
        dateTime: selectedSlot.startUtc,
        duration: selectedDuration,
        mode: selectedMode,
        clientName,
        clientEmail,
        isDemo: true,
      });
      setSelectedSlot(null);
      return;
    }

    setSubmitting(true);
    setBookingError('');
    try {
      const res = await api.post('/scheduling/book', {
        slug: therapist.slug,
        startUtc: selectedSlot.startUtc,
        duration: selectedDuration,
        mode: selectedMode,
        clientTimezone: DEFAULT_TIMEZONE,
        clientName,
        clientEmail,
        clientPhone,
        notes,
      });
      setConfirmedBooking(res.data?.booking || null);
      setSelectedSlot(null);
    } catch (err) {
      setBookingError(err.message || 'Could not complete booking.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingProfile) {
    return (
      <PageContainer maxWidth="max-w-3xl" className="px-4 sm:px-6 py-12">
        <Loader message="Loading booking page..." />
      </PageContainer>
    );
  }

  if (!therapist) {
    return (
      <PageContainer maxWidth="max-w-3xl" className="px-4 sm:px-6 py-16">
        <ErrorState
          title="Therapist not found"
          message={profileError || `Cannot start booking for "/${slug}".`}
        />
      </PageContainer>
    );
  }

  const availableModes = MODE_OPTIONS.filter((opt) =>
    (therapist.sessionModes || ['video']).includes(opt.value)
  );

  return (
    <PageContainer
      maxWidth="max-w-3xl"
      className="px-4 sm:px-6 py-8 sm:py-12 space-y-6"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          to={`/${therapist.slug}`}
          className="text-sm font-medium text-ink-muted hover:text-charcoal"
        >
          ← Back to {therapist.name}
        </Link>
        <Badge variant={isSample ? 'neutral' : 'sage'}>
          {isSample ? 'Sample Demo Booking' : 'Live Booking'}
        </Badge>
      </div>

      {confirmedBooking ? (
        <Card className="border-emerald-200">
          <CardHeader>
            <div>
              <Badge variant="success" className="mb-2">
                {confirmedBooking.isDemo
                  ? 'Sample Booking Preview'
                  : 'Booking Confirmed'}
              </Badge>
              <CardTitle className="text-xl">
                Session booked with {confirmedBooking.therapistName}
              </CardTitle>
              <CardDescription>
                {confirmedBooking.isDemo
                  ? 'This is a preview booking on the sample profile.'
                  : 'Your appointment is reserved and confirmed.'}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-warm-50 border border-warm-100 p-4 text-sm space-y-1.5">
              <p>
                <span className="text-ink-muted">Date &amp; Time:</span>{' '}
                <strong className="text-charcoal">
                  {new Date(confirmedBooking.dateTime).toLocaleString()}
                </strong>
              </p>
              <p>
                <span className="text-ink-muted">Duration &amp; Mode:</span>{' '}
                <strong className="text-charcoal">
                  {confirmedBooking.duration} minutes · {confirmedBooking.mode}
                </strong>
              </p>
              <p>
                <span className="text-ink-muted">Client:</span>{' '}
                <strong className="text-charcoal">
                  {confirmedBooking.clientName} ({confirmedBooking.clientEmail})
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {confirmedBooking.id && (
                <Link
                  to={`/${therapist.slug}/pay?sessionId=${encodeURIComponent(confirmedBooking.id)}`}
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg text-xs font-medium bg-sage-500 text-white hover:bg-sage-600 transition-colors"
                >
                  Pay for Session (Test Mode) →
                </Link>
              )}
              <Link
                to={`/${therapist.slug}/intake`}
                className="inline-flex items-center justify-center h-9 px-4 rounded-lg text-xs font-medium bg-white text-charcoal border border-warm-200 hover:bg-warm-50 transition-colors"
              >
                Complete Intake Form
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmedBooking(null)}
              >
                Book Another Slot
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Book a Session with {therapist.name}</CardTitle>
              <CardDescription>
                Session fee: {formatINR(therapist.sessionPricePaise)} · Choose a date and time below
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Date"
                type="date"
                min={TODAY_STR}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
              <Select
                label="Duration"
                value={selectedDuration}
                onChange={(e) => setSelectedDuration(Number(e.target.value))}
              >
                {(therapist.sessionDurations || [30, 45, 60, 90]).map((mins) => (
                  <option key={mins} value={mins}>
                    {mins} minutes
                  </option>
                ))}
              </Select>
              <Select
                label="Session Mode"
                value={selectedMode}
                onChange={(e) => setSelectedMode(e.target.value)}
              >
                {(availableModes.length > 0 ? availableModes : MODE_OPTIONS).map(
                  (opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  )
                )}
              </Select>
            </div>

            {loadingSlots ? (
              <Loader message="Checking available slots..." />
            ) : slotsError ? (
              <ErrorState title="Could not load slots" message={slotsError} />
            ) : displayedSlots.length === 0 ? (
              <EmptyState
                title="No open slots on this date"
                description="Try choosing another date or session duration."
              />
            ) : (
              <div className="space-y-3">
                <p className="text-sm font-medium text-charcoal">
                  Available times on {selectedDate}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {displayedSlots.map((slot) => {
                    const active = selectedSlot?.startUtc === slot.startUtc;
                    return (
                      <button
                        key={slot.startUtc}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-sage-500 text-white border-sage-500'
                            : 'bg-white text-charcoal border-warm-200 hover:border-sage-500 hover:bg-sage-50'
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedSlot && (
              <form
                onSubmit={handleBook}
                className="pt-5 border-t border-warm-100 space-y-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-charcoal">
                    Confirm your details for {selectedSlot.label}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    {selectedDate} · {selectedDuration} min ({selectedMode})
                  </p>
                </div>

                {bookingError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-status-danger-bg px-3.5 py-2.5 text-sm text-status-danger-text"
                  >
                    {bookingError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Full Name"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    required
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                  />
                </div>

                <Input
                  label="Phone Number (optional)"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                />

                <Textarea
                  label="Notes for your therapist (optional)"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                <div className="flex justify-end">
                  <Button type="submit" loading={submitting} size="lg">
                    Confirm Booking
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </PageContainer>
  );
}
