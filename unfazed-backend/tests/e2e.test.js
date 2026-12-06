const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { addDays, format } = require('date-fns');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_e2e_tests_32chars';
process.env.RAZORPAY_KEY_ID = 'rzp_test_e2e';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_e2e_secret';
process.env.NODE_ENV = 'test';

const razorpayService = require('../src/services/razorpayService');
razorpayService.createOrder = async ({ amountPaise, currency }) => ({
  id: `order_e2e_${Date.now()}`,
  amount: amountPaise,
  currency,
  status: 'created',
});

const app = require('../src/app');
const notificationService = require('../src/services/notificationService');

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

test('Full 12-step End-to-End Unfazed workflow', async () => {
  notificationService.clearNotificationLog();

  // 1. Therapist signs up and logs in
  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Dr. E2E Therapist',
      email: 'e2e@unfazed.in',
      password: 'Password123!',
    },
  });
  assert.equal(reg.status, 201);
  const cookie = reg.headers['set-cookie'][0].split(';')[0];

  // 2. Therapist completes & publishes profile
  const pub = await request('/api/therapists/profile', {
    method: 'PUT',
    cookie,
    body: {
      slug: 'dr-e2e',
      location: 'Mumbai, India',
      bio: 'End-to-end verified therapist.',
      sessionDurations: [60],
      sessionPrice: 200000,
      isProfilePublished: true,
    },
  });
  assert.equal(pub.status, 200);

  // Set all days available so any future day has slots
  await request('/api/scheduling/availability', {
    method: 'PUT',
    cookie,
    body: {
      weeklySchedule: {
        monday: [{ start: '09:00', end: '17:00' }],
        tuesday: [{ start: '09:00', end: '17:00' }],
        wednesday: [{ start: '09:00', end: '17:00' }],
        thursday: [{ start: '09:00', end: '17:00' }],
        friday: [{ start: '09:00', end: '17:00' }],
        saturday: [{ start: '09:00', end: '17:00' }],
        sunday: [{ start: '09:00', end: '17:00' }],
      },
    },
  });

  // 3. Client visits public branded link
  const publicRes = await request('/api/therapists/public/dr-e2e');
  assert.equal(publicRes.status, 200);
  assert.equal(publicRes.body.data.therapist.name, 'Dr. E2E Therapist');

  // 4. Client views availability and books a session
  const dateStr = format(addDays(new Date(), 2), 'yyyy-MM-dd');
  const slotsRes = await request(
    `/api/scheduling/slots/dr-e2e?date=${dateStr}&duration=60&timezone=Asia/Kolkata`
  );
  assert.equal(slotsRes.status, 200);
  assert.ok(slotsRes.body.data.slots.length > 0);

  const bookRes = await request('/api/scheduling/book', {
    method: 'POST',
    body: {
      slug: 'dr-e2e',
      startUtc: slotsRes.body.data.slots[0].startUtc,
      duration: 60,
      mode: 'video',
      clientTimezone: 'Asia/Kolkata',
      clientName: 'E2E Client',
      clientEmail: 'client.e2e@example.com',
    },
  });
  assert.equal(bookRes.status, 201);
  const sessionId = bookRes.body.data.booking.id;

  // 5. Therapist sees the booking in dashboard
  const sessList = await request('/api/scheduling/sessions', { cookie });
  assert.equal(sessList.status, 200);
  assert.equal(sessList.body.data.sessions.length, 1);

  // 6. Client intake & consent are saved
  const intakeRes = await request('/api/clients/intake', {
    method: 'POST',
    body: {
      slug: 'dr-e2e',
      name: 'E2E Client',
      email: 'client.e2e@example.com',
      presentingConcern: 'Stress management',
      consentGiven: true,
    },
  });
  assert.equal(intakeRes.status, 201);
  assert.ok(intakeRes.body.data.consentTimestamp);

  // 12. Entitlements enforced (free tier blocks package creation -> pro unlocks it)
  const blockedPkg = await request('/api/payments/packages', {
    method: 'POST',
    cookie,
    body: { name: '3-Session Pack', sessionCount: 3, pricePerSession: 180000 },
  });
  assert.equal(blockedPkg.status, 403);

  await request('/api/therapists/subscription', {
    method: 'PUT',
    cookie,
    body: { tierName: 'pro' },
  });

  const pkgRes = await request('/api/payments/packages', {
    method: 'POST',
    cookie,
    body: { name: '3-Session Pack', sessionCount: 3, pricePerSession: 180000 },
  });
  assert.equal(pkgRes.status, 201);
  const pkgId = pkgRes.body.data.package._id;

  // 7 & 8. Test payment created, verified, and package balance updated
  const orderRes = await request('/api/payments/create-order', {
    method: 'POST',
    body: {
      slug: 'dr-e2e',
      packageId: pkgId,
      clientName: 'E2E Client',
      clientEmail: 'client.e2e@example.com',
    },
  });
  assert.equal(orderRes.status, 201);
  const { orderId } = orderRes.body.data;
  const paymentId = 'pay_e2e_123';
  const signature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const verifyRes = await request('/api/payments/verify', {
    method: 'POST',
    body: {
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: signature,
    },
  });
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.body.data.payment.status, 'paid');

  const clientsRes = await request('/api/clients', { cookie });
  const clientId = clientsRes.body.data.clients[0]._id;
  const cpRes = await request(`/api/payments/client-packages/${clientId}`, {
    cookie,
  });
  assert.equal(cpRes.body.data.clientPackages[0].remainingSessions, 3);

  // 9. Therapist creates private & shared notes; client route returns only shared
  await request('/api/notes', {
    method: 'POST',
    cookie,
    body: {
      clientId,
      sessionId,
      type: 'private',
      title: 'Private Note',
      content: '<p>Confidential</p>',
    },
  });
  await request('/api/notes', {
    method: 'POST',
    cookie,
    body: {
      clientId,
      sessionId,
      type: 'shared',
      title: 'Shared Summary',
      content: '<p>Practice mindfulness</p>',
    },
  });

  const sharedNotes = await request(
    '/api/notes/shared?slug=dr-e2e&email=client.e2e@example.com'
  );
  assert.equal(sharedNotes.body.data.notes.length, 1);
  assert.equal(sharedNotes.body.data.notes[0].title, 'Shared Summary');

  // 10. Notifications were triggered
  const notifLog = notificationService.getNotificationLog();
  assert.ok(notifLog.length >= 2);

  // 11. Analytics reflect backend-calculated values
  const analyticsRes = await request('/api/analytics/summary?range=30d', {
    cookie,
  });
  assert.equal(analyticsRes.status, 200);
  assert.equal(analyticsRes.body.data.summary.totalRevenuePaise, 540000);
  assert.equal(analyticsRes.body.data.summary.activeClients, 1);
});
