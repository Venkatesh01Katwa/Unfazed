const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { addDays, format } = require('date-fns');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_scheduling_tests_32chars';
process.env.NODE_ENV = 'test';

const app = require('../src/app');

let mongoServer;
let server;
let baseUrl;

function request(path, { method = 'GET', body = null, cookie = '' } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers = { 'Content-Type': 'application/json' };
    if (cookie) headers.Cookie = cookie;

    const req = http.request(url, { method, headers }, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        let parsed = null;
        try {
          parsed = JSON.parse(data);
        } catch {
          parsed = data;
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: parsed,
        });
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

test.before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test('Scheduling: weekly availability, buffers, blocked dates, timezone conversion, overlap & simultaneous booking prevention', async () => {
  // Register & publish therapist
  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Dr. Vikram Seth',
      email: 'vikram@example.com',
      password: 'Password123!',
    },
  });
  assert.equal(reg.status, 201);
  const cookie = reg.headers['set-cookie'][0].split(';')[0];

  const pubRes = await request('/api/therapists/profile', {
    method: 'PUT',
    cookie,
    body: {
      slug: 'dr-vikram',
      sessionDurations: [30, 60],
      bufferTime: 15,
      timezone: 'Asia/Kolkata',
      isProfilePublished: true,
    },
  });
  assert.equal(pubRes.status, 200);

  // Set every day open 09:00 - 12:00 so any future date works
  const allDaysSchedule = {
    monday: [{ start: '09:00', end: '12:00' }],
    tuesday: [{ start: '09:00', end: '12:00' }],
    wednesday: [{ start: '09:00', end: '12:00' }],
    thursday: [{ start: '09:00', end: '12:00' }],
    friday: [{ start: '09:00', end: '12:00' }],
    saturday: [{ start: '09:00', end: '12:00' }],
    sunday: [{ start: '09:00', end: '12:00' }],
  };
  const availRes = await request('/api/scheduling/availability', {
    method: 'PUT',
    cookie,
    body: {
      weeklySchedule: allDaysSchedule,
      bufferTime: 15,
      timezone: 'Asia/Kolkata',
    },
  });
  assert.equal(availRes.status, 200);

  const targetDate = format(addDays(new Date(), 3), 'yyyy-MM-dd');
  const blockedDate = format(addDays(new Date(), 4), 'yyyy-MM-dd');

  // Block blockedDate
  const blockRes = await request('/api/scheduling/overrides', {
    method: 'POST',
    cookie,
    body: { date: blockedDate, type: 'blocked', note: 'Holiday' },
  });
  assert.equal(blockRes.status, 201);

  const blockedSlotsRes = await request(
    `/api/scheduling/slots/dr-vikram?date=${blockedDate}&duration=60&timezone=Asia/Kolkata`
  );
  assert.equal(blockedSlotsRes.status, 200);
  assert.equal(blockedSlotsRes.body.data.slots.length, 0);

  // Check 60-min slots with 15-min buffer in 09:00-12:00 -> 09:00-10:00 and 10:15-11:15 (2 slots)
  const slotsIst = await request(
    `/api/scheduling/slots/dr-vikram?date=${targetDate}&duration=60&timezone=Asia/Kolkata`
  );
  assert.equal(slotsIst.status, 200);
  assert.equal(slotsIst.body.data.slots.length, 2);
  assert.equal(slotsIst.body.data.slots[0].startLocal, '09:00');
  assert.equal(slotsIst.body.data.slots[1].startLocal, '10:15');

  // Timezone conversion check: same slot in UTC should be 03:30 (IST is UTC+5:30)
  const slotsUtc = await request(
    `/api/scheduling/slots/dr-vikram?date=${targetDate}&duration=60&timezone=UTC`
  );
  assert.equal(slotsUtc.status, 200);
  assert.equal(slotsUtc.body.data.slots[0].startLocal, '03:30');

  const firstSlotUtc = slotsIst.body.data.slots[0].startUtc;

  // Simultaneous booking attempts for the exact same slot -> 1 succeeds (201), 1 fails (409)
  const [book1, book2] = await Promise.all([
    request('/api/scheduling/book', {
      method: 'POST',
      body: {
        slug: 'dr-vikram',
        startUtc: firstSlotUtc,
        duration: 60,
        mode: 'video',
        clientTimezone: 'Asia/Kolkata',
        clientName: 'Client One',
        clientEmail: 'client1@example.com',
      },
    }),
    request('/api/scheduling/book', {
      method: 'POST',
      body: {
        slug: 'dr-vikram',
        startUtc: firstSlotUtc,
        duration: 60,
        mode: 'video',
        clientTimezone: 'Asia/Kolkata',
        clientName: 'Client Two',
        clientEmail: 'client2@example.com',
      },
    }),
  ]);

  const statuses = [book1.status, book2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);

  // Overlapping 30-min booking inside the 09:00-10:00+15m buffer window (e.g. 09:30 IST) must fail
  const overlapStart = new Date(new Date(firstSlotUtc).getTime() + 30 * 60000).toISOString();
  const overlapRes = await request('/api/scheduling/book', {
    method: 'POST',
    body: {
      slug: 'dr-vikram',
      startUtc: overlapStart,
      duration: 30,
      mode: 'video',
      clientTimezone: 'Asia/Kolkata',
      clientName: 'Client Three',
      clientEmail: 'client3@example.com',
    },
  });
  assert.equal(overlapRes.status, 409);

  // Remaining available slots should now be 1 (only 10:15)
  const slotsAfter = await request(
    `/api/scheduling/slots/dr-vikram?date=${targetDate}&duration=60&timezone=Asia/Kolkata`
  );
  assert.equal(slotsAfter.body.data.slots.length, 1);
  assert.equal(slotsAfter.body.data.slots[0].startLocal, '10:15');

  // Therapist views sessions and cancels the booked one
  const sessRes = await request('/api/scheduling/sessions', { cookie });
  assert.equal(sessRes.status, 200);
  assert.equal(sessRes.body.data.sessions.length, 1);

  const sessionId = sessRes.body.data.sessions[0]._id;
  const cancelRes = await request(`/api/scheduling/sessions/${sessionId}/status`, {
    method: 'PATCH',
    cookie,
    body: { status: 'cancelled' },
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.data.session.status, 'cancelled');

  // Slot becomes available again after cancellation
  const slotsRestored = await request(
    `/api/scheduling/slots/dr-vikram?date=${targetDate}&duration=60&timezone=Asia/Kolkata`
  );
  assert.equal(slotsRestored.body.data.slots.length, 2);
});
