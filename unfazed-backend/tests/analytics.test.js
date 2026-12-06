const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { subDays } = require('date-fns');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_analytics_tests_32chars';
process.env.NODE_ENV = 'test';

const app = require('../src/app');
const Client = require('../src/models/Client');
const Payment = require('../src/models/Payment');
const Session = require('../src/models/Session');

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

test('Analytics: MongoDB aggregation accuracy, date ranges, therapist isolation, and entitlement depth', async () => {
  // Register Therapist A & Therapist B
  const regA = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dr. Priya', email: 'priya.t@example.com', password: 'Password123!' },
  });
  const cookieA = regA.headers['set-cookie'][0].split(';')[0];
  const therapistAId = regA.body.data.therapist.id;

  const regB = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dr. Omar', email: 'omar@example.com', password: 'Password123!' },
  });
  const cookieB = regB.headers['set-cookie'][0].split(';')[0];

  // Seed 2 active clients for Therapist A
  const c1 = await Client.create({
    therapistId: therapistAId,
    name: 'Client A1',
    email: 'a1@example.com',
    status: 'active',
  });
  const c2 = await Client.create({
    therapistId: therapistAId,
    name: 'Client A2',
    email: 'a2@example.com',
    status: 'active',
  });

  const now = new Date();
  const twoDaysAgo = subDays(now, 2);
  const twentyDaysAgo = subDays(now, 20);

  // Seed 2 paid payments (150000 + 150000 = 300000 paise) + 1 failed payment (ignored)
  await Payment.create([
    {
      therapistId: therapistAId,
      clientId: c1._id,
      razorpayOrderId: 'ord_1',
      amount: 150000,
      platformFee: 7500,
      netAmount: 142500,
      status: 'paid',
      paidAt: twoDaysAgo,
    },
    {
      therapistId: therapistAId,
      clientId: c2._id,
      razorpayOrderId: 'ord_2',
      amount: 150000,
      platformFee: 7500,
      netAmount: 142500,
      status: 'paid',
      paidAt: twentyDaysAgo,
    },
    {
      therapistId: therapistAId,
      clientId: c1._id,
      razorpayOrderId: 'ord_fail',
      amount: 150000,
      platformFee: 0,
      netAmount: 150000,
      status: 'failed',
    },
  ]);

  // Seed 3 completed + 1 no-show session => 25.0% no-show rate
  await Session.create([
    {
      therapistId: therapistAId,
      clientId: c1._id,
      dateTime: twoDaysAgo,
      duration: 60,
      endTime: new Date(twoDaysAgo.getTime() + 60 * 60000),
      status: 'completed',
    },
    {
      therapistId: therapistAId,
      clientId: c1._id,
      dateTime: new Date(twoDaysAgo.getTime() + 2 * 3600000),
      duration: 60,
      endTime: new Date(twoDaysAgo.getTime() + 3 * 3600000),
      status: 'completed',
    },
    {
      therapistId: therapistAId,
      clientId: c2._id,
      dateTime: twentyDaysAgo,
      duration: 60,
      endTime: new Date(twentyDaysAgo.getTime() + 60 * 60000),
      status: 'completed',
    },
    {
      therapistId: therapistAId,
      clientId: c2._id,
      dateTime: new Date(twentyDaysAgo.getTime() + 2 * 3600000),
      duration: 60,
      endTime: new Date(twentyDaysAgo.getTime() + 3 * 3600000),
      status: 'no-show',
    },
  ]);

  // 1. Free tier -> basic depth (summary calculated, detailed trends gated)
  const freeRes = await request('/api/analytics/summary?range=30d', {
    cookie: cookieA,
  });
  assert.equal(freeRes.status, 200);
  assert.equal(freeRes.body.data.analyticsDepth, 'basic');
  assert.equal(freeRes.body.data.summary.totalRevenuePaise, 300000);
  assert.equal(freeRes.body.data.summary.activeClients, 2);
  assert.equal(freeRes.body.data.summary.noShowRatePercent, 25);
  assert.equal(freeRes.body.data.revenueTrend.length, 0);

  // 2. Pro tier -> detailed trends returned, 7d range filters out 20-day-old payment
  await request('/api/therapists/subscription', {
    method: 'PUT',
    cookie: cookieA,
    body: { tierName: 'pro' },
  });
  const pro7d = await request('/api/analytics/summary?range=7d', {
    cookie: cookieA,
  });
  assert.equal(pro7d.status, 200);
  assert.equal(pro7d.body.data.analyticsDepth, 'detailed');
  assert.equal(pro7d.body.data.summary.totalRevenuePaise, 150000);
  assert.equal(pro7d.body.data.revenueTrend.length, 1);
  assert.equal(pro7d.body.data.summary.totalNetPaise, undefined);

  // 3. Premium tier -> full depth includes totalNetPaise and totalPlatformFeePaise
  await request('/api/therapists/subscription', {
    method: 'PUT',
    cookie: cookieA,
    body: { tierName: 'premium' },
  });
  const prem30d = await request('/api/analytics/summary?range=30d', {
    cookie: cookieA,
  });
  assert.equal(prem30d.status, 200);
  assert.equal(prem30d.body.data.analyticsDepth, 'full');
  assert.equal(prem30d.body.data.summary.totalRevenuePaise, 300000);
  assert.equal(prem30d.body.data.summary.totalNetPaise, 285000);
  assert.equal(prem30d.body.data.revenueTrend.length, 2);

  // 4. Therapist B isolation -> sees 0 across all metrics
  const resB = await request('/api/analytics/summary?range=all', {
    cookie: cookieB,
  });
  assert.equal(resB.status, 200);
  assert.equal(resB.body.data.summary.totalRevenuePaise, 0);
  assert.equal(resB.body.data.summary.activeClients, 0);
  assert.equal(resB.body.data.summary.totalSessions, 0);
});
