const { addDays, addMinutes, format, parseISO, subDays } = require('date-fns');
const { formatInTimeZone, fromZonedTime } = require('date-fns-tz');
const Availability = require('../models/Availability');
const Session = require('../models/Session');
const Client = require('../models/Client');
const { canAccess } = require('./entitlementService');

const DAY_NAMES = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

function timeStrToMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTimeStr(totalMins) {
  const h = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const m = String(totalMins % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Subtracts blocked [start, end] windows from available [start, end] windows (in minutes).
 */
function subtractBlockedWindows(baseWindows, blockedWindows) {
  let result = baseWindows.map((w) => ({
    start: timeStrToMinutes(w.start),
    end: timeStrToMinutes(w.end),
  }));

  for (const blk of blockedWindows) {
    const bStart = timeStrToMinutes(blk.start);
    const bEnd = timeStrToMinutes(blk.end);
    const next = [];

    for (const win of result) {
      if (bEnd <= win.start || bStart >= win.end) {
        next.push(win);
      } else {
        if (bStart > win.start) {
          next.push({ start: win.start, end: bStart });
        }
        if (bEnd < win.end) {
          next.push({ start: bEnd, end: win.end });
        }
      }
    }
    result = next;
  }

  return result
    .filter((w) => w.end > w.start)
    .map((w) => ({
      start: minutesToTimeStr(w.start),
      end: minutesToTimeStr(w.end),
    }));
}

async function getOrCreateAvailability(therapistId) {
  let availability = await Availability.findOne({ therapistId });
  if (!availability) {
    availability = await Availability.create({ therapistId });
  }
  return availability;
}

/**
 * Resolves the therapist's open UTC intervals for a given therapist-local date (YYYY-MM-DD).
 */
function getUtcWindowsForTherapistDate(availability, therapistDateStr, therapistTz) {
  const noonUtc = fromZonedTime(`${therapistDateStr} 12:00:00`, therapistTz);
  const dayIndex = Number(formatInTimeZone(noonUtc, therapistTz, 'i')) % 7; // ISO: 1=Mon..7=Sun -> %7: 0=Sun,1=Mon..6=Sat
  const dayName = DAY_NAMES[dayIndex];

  const weeklyWindows = availability.weeklySchedule?.[dayName] || [];
  const overridesForDate = (availability.overrides || []).filter(
    (o) => o.date === therapistDateStr
  );

  let effectiveWindows = weeklyWindows.map((w) => ({ start: w.start, end: w.end }));

  for (const ov of overridesForDate) {
    if (ov.type === 'available') {
      effectiveWindows = (ov.slots || []).map((w) => ({
        start: w.start,
        end: w.end,
      }));
    } else if (ov.type === 'blocked') {
      if (!ov.slots || ov.slots.length === 0) {
        return []; // Whole day blocked
      }
      effectiveWindows = subtractBlockedWindows(effectiveWindows, ov.slots);
    }
  }

  return effectiveWindows
    .filter((w) => timeStrToMinutes(w.end) > timeStrToMinutes(w.start))
    .map((w) => ({
      startUtc: fromZonedTime(`${therapistDateStr} ${w.start}:00`, therapistTz),
      endUtc: fromZonedTime(`${therapistDateStr} ${w.end}:00`, therapistTz),
    }));
}

/**
 * Checks if two UTC intervals overlap, accounting for buffer minutes after each session.
 */
function hasOverlap(startA, endAWithBuffer, startB, endBWithBuffer) {
  return startA < endBWithBuffer && endAWithBuffer > startB;
}

/**
 * Generates available booking slots for a given client-local date and timezone.
 */
async function getAvailableSlots({
  therapist,
  dateStr,
  durationMinutes,
  clientTimezone,
}) {
  const availability = await getOrCreateAvailability(therapist._id);
  const therapistTz = therapist.timezone || 'Asia/Kolkata';
  const targetTz = clientTimezone || therapistTz;
  const bufferMinutes = Math.max(0, Number(therapist.bufferTime) || 0);
  const now = new Date();

  // Check adjacent therapist dates to handle cross-timezone day shifts cleanly
  const baseDate = parseISO(`${dateStr}T12:00:00Z`);
  const candidateTherapistDates = [
    format(subDays(baseDate, 1), 'yyyy-MM-dd'),
    format(baseDate, 'yyyy-MM-dd'),
    format(addDays(baseDate, 1), 'yyyy-MM-dd'),
  ];

  const utcWindows = candidateTherapistDates.flatMap((d) =>
    getUtcWindowsForTherapistDate(availability, d, therapistTz)
  );

  if (utcWindows.length === 0) {
    return [];
  }

  const minStart = utcWindows.reduce(
    (min, w) => (w.startUtc < min ? w.startUtc : min),
    utcWindows[0].startUtc
  );
  const maxEnd = utcWindows.reduce(
    (max, w) => (w.endUtc > max ? w.endUtc : max),
    utcWindows[0].endUtc
  );

  // Load all booked sessions that could overlap this range
  const bookedSessions = await Session.find({
    therapistId: therapist._id,
    status: 'booked',
    dateTime: { $lt: addMinutes(maxEnd, bufferMinutes + 120) },
    endTime: { $gt: addMinutes(minStart, -(bufferMinutes + 120)) },
  })
    .select('dateTime endTime bufferMinutes')
    .lean();

  const slots = [];
  const stepMinutes = durationMinutes + bufferMinutes;

  for (const win of utcWindows) {
    let cursor = new Date(win.startUtc);

    while (addMinutes(cursor, durationMinutes) <= win.endUtc) {
      const slotStart = new Date(cursor);
      const slotEnd = addMinutes(slotStart, durationMinutes);
      const slotEndWithBuffer = addMinutes(slotEnd, bufferMinutes);

      // Only include slots that fall on the requested date in the client's timezone
      const slotClientDate = formatInTimeZone(slotStart, targetTz, 'yyyy-MM-dd');

      if (slotClientDate === dateStr && slotStart > now) {
        const overlaps = bookedSessions.some((s) => {
          const existingEndWithBuffer = addMinutes(
            new Date(s.endTime),
            s.bufferMinutes ?? bufferMinutes
          );
          return hasOverlap(
            slotStart,
            slotEndWithBuffer,
            new Date(s.dateTime),
            existingEndWithBuffer
          );
        });

        if (!overlaps) {
          slots.push({
            startUtc: slotStart.toISOString(),
            endUtc: slotEnd.toISOString(),
            startLocal: formatInTimeZone(slotStart, targetTz, 'HH:mm'),
            endLocal: formatInTimeZone(slotEnd, targetTz, 'HH:mm'),
            label: `${formatInTimeZone(slotStart, targetTz, 'h:mm a')} – ${formatInTimeZone(slotEnd, targetTz, 'h:mm a')}`,
          });
        }
      }

      cursor = addMinutes(cursor, stepMinutes);
    }
  }

  return slots.sort((a, b) => new Date(a.startUtc) - new Date(b.startUtc));
}

/**
 * Re-validates slot availability on the server and atomically creates a booking.
 */
async function createBooking({
  therapist,
  startUtc,
  duration,
  mode,
  clientTimezone,
  clientName,
  clientEmail,
  clientPhone,
  notes,
}) {
  const slotStart = new Date(startUtc);
  if (Number.isNaN(slotStart.getTime())) {
    const err = new Error('Invalid session start time');
    err.statusCode = 400;
    throw err;
  }

  if (slotStart <= new Date()) {
    const err = new Error('Cannot book a session in the past');
    err.statusCode = 400;
    throw err;
  }

  const allowedDurations = therapist.sessionDurations?.length
    ? therapist.sessionDurations
    : [30, 45, 60, 90];
  if (!allowedDurations.includes(duration)) {
    const err = new Error('Selected session duration is not offered by this therapist');
    err.statusCode = 400;
    throw err;
  }

  const slotEnd = addMinutes(slotStart, duration);
  const bufferMinutes = Math.max(0, Number(therapist.bufferTime) || 0);
  const slotEndWithBuffer = addMinutes(slotEnd, bufferMinutes);
  const therapistTz = therapist.timezone || 'Asia/Kolkata';

  // 1. Verify slot falls inside therapist's open availability windows
  const availability = await getOrCreateAvailability(therapist._id);
  const therapistDateStr = formatInTimeZone(slotStart, therapistTz, 'yyyy-MM-dd');
  const prevDateStr = format(subDays(parseISO(`${therapistDateStr}T12:00:00Z`), 1), 'yyyy-MM-dd');
  const candidateWindows = [
    ...getUtcWindowsForTherapistDate(availability, prevDateStr, therapistTz),
    ...getUtcWindowsForTherapistDate(availability, therapistDateStr, therapistTz),
  ];

  const insideWindow = candidateWindows.some(
    (w) => slotStart >= w.startUtc && slotEnd <= w.endUtc
  );
  if (!insideWindow) {
    const err = new Error('Selected time is outside the therapist’s availability');
    err.statusCode = 409;
    throw err;
  }

  // 2. Server-side overlap check including buffer time
  const overlapping = await Session.find({
    therapistId: therapist._id,
    status: 'booked',
    dateTime: { $lt: slotEndWithBuffer },
    endTime: { $gt: addMinutes(slotStart, -120) },
  })
    .select('dateTime endTime bufferMinutes')
    .lean();

  const hasConflict = overlapping.some((s) => {
    const existingEndWithBuffer = addMinutes(
      new Date(s.endTime),
      s.bufferMinutes ?? bufferMinutes
    );
    return hasOverlap(
      slotStart,
      slotEndWithBuffer,
      new Date(s.dateTime),
      existingEndWithBuffer
    );
  });

  if (hasConflict) {
    const err = new Error('This slot is no longer available. Please choose another time.');
    err.statusCode = 409;
    throw err;
  }

  // 3. Find or create Client record scoped to this therapist (enforce active-client cap for new clients)
  const normalizedEmail = clientEmail.toLowerCase().trim();
  let client = await Client.findOne({
    therapistId: therapist._id,
    email: normalizedEmail,
  });

  if (!client) {
    const capCheck = await canAccess(therapist._id, 'maxActiveClients');
    if (!capCheck.allowed) {
      const err = new Error(capCheck.reason || 'Therapist active client cap reached');
      err.statusCode = 403;
      throw err;
    }
    client = await Client.create({
      therapistId: therapist._id,
      email: normalizedEmail,
      name: clientName.trim(),
      phone: clientPhone ? clientPhone.trim() : '',
      status: 'active',
    });
  } else {
    client.name = clientName.trim();
    if (clientPhone) client.phone = clientPhone.trim();
    await client.save();
  }

  // 4. Create session (MongoDB unique partial index guards simultaneous exact-time races)
  try {
    const session = await Session.create({
      therapistId: therapist._id,
      clientId: client._id,
      dateTime: slotStart,
      duration,
      endTime: slotEnd,
      bufferMinutes,
      status: 'booked',
      mode: mode || 'video',
      clientTimezone: clientTimezone || therapistTz,
      notes: notes || '',
    });

    return { session, client };
  } catch (error) {
    if (error.code === 11000) {
      const err = new Error('This slot was just booked by another client. Please choose another time.');
      err.statusCode = 409;
      throw err;
    }
    throw error;
  }
}

module.exports = {
  getOrCreateAvailability,
  getAvailableSlots,
  createBooking,
};
