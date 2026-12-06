import { useEffect, useState } from 'react';
import { formatInTimeZone } from 'date-fns-tz';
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

const DAYS = [
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
  { key: 'sunday', label: 'Sunday' },
];

const STATUS_BADGE = {
  booked: 'sage',
  completed: 'success',
  cancelled: 'neutral',
  'no-show': 'danger',
};

export default function Schedule() {
  usePageMeta({
    title: 'Schedule & Availability — Unfazed Dashboard',
    description: 'Manage your weekly availability, date overrides, and booked sessions.',
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sessions, setSessions] = useState([]);
  const [weeklySchedule, setWeeklySchedule] = useState({});
  const [overrides, setOverrides] = useState([]);
  const [bufferTime, setBufferTime] = useState('15');
  const [timezone, setTimezone] = useState('Asia/Kolkata');

  const [savingAvail, setSavingAvail] = useState(false);
  const [availMsg, setAvailMsg] = useState('');

  // Override form state
  const [ovDate, setOvDate] = useState('');
  const [ovType, setOvType] = useState('blocked');
  const [ovStart, setOvStart] = useState('10:00');
  const [ovEnd, setOvEnd] = useState('14:00');
  const [ovNote, setOvNote] = useState('');
  const [addingOv, setAddingOv] = useState(false);

  const applyData = (availRes, sessRes) => {
    const a = availRes.data?.availability;
    setWeeklySchedule(a?.weeklySchedule || {});
    setOverrides(a?.overrides || []);
    setBufferTime(String(availRes.data?.bufferTime ?? 15));
    setTimezone(availRes.data?.timezone || 'Asia/Kolkata');
    setSessions(sessRes.data?.sessions || []);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/scheduling/availability'),
      api.get('/scheduling/sessions'),
    ])
      .then(([availRes, sessRes]) => {
        if (active) applyData(availRes, sessRes);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load schedule.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const reloadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [availRes, sessRes] = await Promise.all([
        api.get('/scheduling/availability'),
        api.get('/scheduling/sessions'),
      ]);
      applyData(availRes, sessRes);
    } catch (err) {
      setError(err.message || 'Could not load schedule.');
    } finally {
      setLoading(false);
    }
  };

  const toggleDay = (dayKey) => {
    setWeeklySchedule((prev) => {
      const current = prev[dayKey] || [];
      return {
        ...prev,
        [dayKey]: current.length > 0 ? [] : [{ start: '09:00', end: '17:00' }],
      };
    });
  };

  const updateDayTime = (dayKey, field, value) => {
    setWeeklySchedule((prev) => {
      const current = prev[dayKey]?.[0] || { start: '09:00', end: '17:00' };
      return {
        ...prev,
        [dayKey]: [{ ...current, [field]: value }],
      };
    });
  };

  const handleSaveAvailability = async (e) => {
    e.preventDefault();
    setSavingAvail(true);
    setAvailMsg('');
    try {
      await api.put('/scheduling/availability', {
        weeklySchedule,
        bufferTime: Number(bufferTime) || 0,
        timezone,
      });
      setAvailMsg('Weekly availability saved.');
    } catch (err) {
      setAvailMsg(err.message || 'Failed to save availability.');
    } finally {
      setSavingAvail(false);
    }
  };

  const handleAddOverride = async (e) => {
    e.preventDefault();
    if (!ovDate) return;
    setAddingOv(true);
    try {
      const payload = {
        date: ovDate,
        type: ovType,
        slots: ovType === 'available' ? [{ start: ovStart, end: ovEnd }] : [],
        note: ovNote,
      };
      const res = await api.post('/scheduling/overrides', payload);
      setOverrides(res.data?.availability?.overrides || []);
      setOvDate('');
      setOvNote('');
    } catch (err) {
      setAvailMsg(err.message || 'Could not add override.');
    } finally {
      setAddingOv(false);
    }
  };

  const handleDeleteOverride = async (id) => {
    try {
      const res = await api.delete(`/scheduling/overrides/${id}`);
      setOverrides(res.data?.availability?.overrides || []);
    } catch (err) {
      setAvailMsg(err.message || 'Could not remove override.');
    }
  };

  const handleSessionStatus = async (sessionId, status) => {
    try {
      await api.patch(`/scheduling/sessions/${sessionId}/status`, { status });
      setSessions((prev) =>
        prev.map((s) => (s._id === sessionId ? { ...s, status } : s))
      );
    } catch (err) {
      setAvailMsg(err.message || 'Could not update session status.');
    }
  };

  if (loading) {
    return (
      <PageContainer title="Schedule" subtitle="Availability and sessions.">
        <Loader message="Loading your schedule..." />
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer title="Schedule" subtitle="Availability and sessions.">
        <ErrorState title="Could not load schedule" message={error} onRetry={reloadAll} />
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Schedule & Availability"
      subtitle={`All session times shown in ${timezone}.`}
    >
      <div className="space-y-6">
        {/* Booked Sessions */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Sessions</CardTitle>
              <CardDescription>
                Manage upcoming and completed client appointments.
              </CardDescription>
            </div>
            <Badge variant="sage">{sessions.length} total</Badge>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <EmptyState
                title="No sessions booked yet"
                description="When clients book from your public link, their appointments will appear here."
              />
            ) : (
              <div className="divide-y divide-warm-100">
                {sessions.map((s) => (
                  <div
                    key={s._id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-charcoal">
                          {s.clientId?.name || 'Client'}
                        </p>
                        <Badge variant={STATUS_BADGE[s.status] || 'neutral'}>
                          {s.status}
                        </Badge>
                        <Badge variant="neutral">{s.duration} min</Badge>
                        <Badge variant="neutral">{s.mode}</Badge>
                      </div>
                      <p className="text-xs text-ink-muted mt-1">
                        {formatInTimeZone(
                          new Date(s.dateTime),
                          timezone,
                          'EEE, MMM d yyyy · h:mm a'
                        )}{' '}
                        ({s.clientId?.email})
                      </p>
                    </div>

                    {s.status === 'booked' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleSessionStatus(s._id, 'completed')}
                        >
                          Mark Completed
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleSessionStatus(s._id, 'no-show')}
                        >
                          No-Show
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleSessionStatus(s._id, 'cancelled')}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Weekly Availability */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Recurring Weekly Availability</CardTitle>
              <CardDescription>
                Set your standard working hours and buffer time between sessions.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {availMsg && (
              <p className="mb-4 text-sm text-sage-700 bg-sage-50 border border-sage-200 rounded-lg px-3.5 py-2">
                {availMsg}
              </p>
            )}
            <form onSubmit={handleSaveAvailability} className="space-y-4">
              <div className="divide-y divide-warm-100 border border-warm-200 rounded-xl px-4">
                {DAYS.map(({ key, label }) => {
                  const windows = weeklySchedule[key] || [];
                  const isOpen = windows.length > 0;
                  const win = windows[0] || { start: '09:00', end: '17:00' };

                  return (
                    <div
                      key={key}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer min-w-36">
                        <input
                          type="checkbox"
                          checked={isOpen}
                          onChange={() => toggleDay(key)}
                          className="h-4 w-4 rounded border-warm-300 text-sage-600 focus:ring-sage-500"
                        />
                        <span className="text-sm font-medium text-charcoal">
                          {label}
                        </span>
                      </label>

                      {isOpen ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="time"
                            aria-label={`${label} start time`}
                            value={win.start}
                            onChange={(e) =>
                              updateDayTime(key, 'start', e.target.value)
                            }
                            className="h-9 rounded-lg border border-warm-200 px-2.5 text-sm"
                          />
                          <span className="text-xs text-ink-muted">to</span>
                          <input
                            type="time"
                            aria-label={`${label} end time`}
                            value={win.end}
                            onChange={(e) =>
                              updateDayTime(key, 'end', e.target.value)
                            }
                            className="h-9 rounded-lg border border-warm-200 px-2.5 text-sm"
                          />
                        </div>
                      ) : (
                        <span className="text-xs text-ink-subtle">Unavailable</span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <Input
                  label="Buffer Time Between Sessions (minutes)"
                  type="number"
                  min="0"
                  max="120"
                  value={bufferTime}
                  onChange={(e) => setBufferTime(e.target.value)}
                />
                <Select
                  label="Practice Timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                  <option value="Asia/Dubai">Asia/Dubai</option>
                  <option value="Europe/London">Europe/London</option>
                  <option value="America/New_York">America/New_York</option>
                </Select>
              </div>

              <div className="flex justify-end">
                <Button type="submit" loading={savingAvail}>
                  Save Availability
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Date Overrides & Blocked Dates */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Date Overrides &amp; Blocked Dates</CardTitle>
              <CardDescription>
                Block off holidays or set custom hours for a specific date.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleAddOverride}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <Input
                label="Date"
                type="date"
                required
                value={ovDate}
                onChange={(e) => setOvDate(e.target.value)}
              />
              <Select
                label="Override Type"
                value={ovType}
                onChange={(e) => setOvType(e.target.value)}
              >
                <option value="blocked">Block Entire Day</option>
                <option value="available">Custom Hours</option>
              </Select>
              {ovType === 'available' ? (
                <div className="flex items-center gap-2">
                  <Input
                    label="Start"
                    type="time"
                    value={ovStart}
                    onChange={(e) => setOvStart(e.target.value)}
                  />
                  <Input
                    label="End"
                    type="time"
                    value={ovEnd}
                    onChange={(e) => setOvEnd(e.target.value)}
                  />
                </div>
              ) : (
                <Input
                  label="Note (optional)"
                  placeholder="Holiday / leave"
                  value={ovNote}
                  onChange={(e) => setOvNote(e.target.value)}
                />
              )}
              <Button type="submit" loading={addingOv}>
                Add Override
              </Button>
            </form>

            {overrides.length > 0 && (
              <div className="divide-y divide-warm-100 border-t border-warm-100 pt-2">
                {overrides.map((ov) => (
                  <div
                    key={ov._id}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-medium text-charcoal">{ov.date}</span>
                      <Badge
                        variant={ov.type === 'blocked' ? 'danger' : 'sage'}
                      >
                        {ov.type === 'blocked' ? 'Blocked' : 'Custom Hours'}
                      </Badge>
                      {ov.slots?.length > 0 && (
                        <span className="text-xs text-ink-muted">
                          {ov.slots.map((s) => `${s.start}–${s.end}`).join(', ')}
                        </span>
                      )}
                      {ov.note && (
                        <span className="text-xs text-ink-muted">{ov.note}</span>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteOverride(ov._id)}
                    >
                      Remove
                    </Button>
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
