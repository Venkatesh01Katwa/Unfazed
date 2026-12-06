const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_payment_tests_32chars';
process.env.RAZORPAY_KEY_ID = 'rzp_test_demo_key';
process.env.RAZORPAY_KEY_SECRET = 'rzp_test_demo_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_test_webhook_secret';
process.env.NODE_ENV = 'test';

const razorpayService = require('../src/services/razorpayService');
// Stub network call to Razorpay Orders API for deterministic offline testing
let orderCounter = 1;
razorpayService.createOrder = async ({ amountPaise, currency }) => ({
  id: `order_test_${orderCounter++}`,
  amount: amountPaise,
  currency,
  status: 'created',
});

const app = require('../src/app');
const ClientPackage = require('../src/models/ClientPackage');

let mongoServer;
let server;
let baseUrl;

function request(path, { method = 'GET', body = null, rawBody = null, headers = {}, cookie = '' } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const reqHeaders = { 'Content-Type': 'application/json', ...headers };
    if (cookie) reqHeaders.Cookie = cookie;

    const req = http.request(url, { method, headers: reqHeaders }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const text = buf.toString('utf8');
        let parsed = null;
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = text;
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: parsed,
          buffer: buf,
        });
      });
    });

    req.on('error', reject);
    if (rawBody !== null) {
      req.write(rawBody);
    } else if (body !== null) {
      req.write(JSON.stringify(body));
    }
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

test('Payments: package creation, invalid signature, webhook idempotency, expiry tracking, and PDF invoice', async () => {
  // Register & publish therapist
  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Dr. Kavita Iyer',
      email: 'kavita@example.com',
      password: 'Password123!',
    },
  });
  const cookie = reg.headers['set-cookie'][0].split(';')[0];
  await request('/api/therapists/profile', {
    method: 'PUT',
    cookie,
    body: { slug: 'dr-kavita', isProfilePublished: true },
  });
  // Upgrade to Pro tier so packageCreation entitlement is active
  await request('/api/therapists/subscription', {
    method: 'PUT',
    cookie,
    body: { tierName: 'pro' },
  });

  // 1. Create a 6-session package (₹1,200/session = 120000 paise)
  const pkgRes = await request('/api/payments/packages', {
    method: 'POST',
    cookie,
    body: {
      name: '6-Session Wellness Pack',
      sessionCount: 6,
      pricePerSession: 120000,
      validityDays: 90,
    },
  });
  assert.equal(pkgRes.status, 201);
  const pkgId = pkgRes.body.data.package._id;
  assert.equal(pkgRes.body.data.package.totalPrice, 720000);

  // 2. Create failed-signature order
  const badOrderRes = await request('/api/payments/create-order', {
    method: 'POST',
    body: {
      slug: 'dr-kavita',
      packageId: pkgId,
      clientName: 'Arjun Mehta',
      clientEmail: 'arjun@example.com',
    },
  });
  assert.equal(badOrderRes.status, 201);
  assert.equal(badOrderRes.body.data.amount, 720000);

  // Invalid signature must fail (400) and NOT create ClientPackage
  const badVerify = await request('/api/payments/verify', {
    method: 'POST',
    body: {
      razorpayOrderId: badOrderRes.body.data.orderId,
      razorpayPaymentId: 'pay_bad_1',
      razorpaySignature: 'invalid_sig',
    },
  });
  assert.equal(badVerify.status, 400);
  assert.equal(await ClientPackage.countDocuments(), 0);

  // 3. Create valid order & confirm via Razorpay webhook
  const orderRes = await request('/api/payments/create-order', {
    method: 'POST',
    body: {
      slug: 'dr-kavita',
      packageId: pkgId,
      clientName: 'Arjun Mehta',
      clientEmail: 'arjun@example.com',
    },
  });
  assert.equal(orderRes.status, 201);
  const { orderId, paymentId } = orderRes.body.data;

  const webhookPayload = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_test_captured_1',
          order_id: orderId,
        },
      },
    },
  });
  const webhookSig = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(webhookPayload)
    .digest('hex');

  // Invalid webhook signature rejected
  const badWebhook = await request('/api/payments/webhook', {
    method: 'POST',
    rawBody: webhookPayload,
    headers: { 'x-razorpay-signature': 'wrong_webhook_sig' },
  });
  assert.equal(badWebhook.status, 400);

  // Valid webhook succeeds and credits ClientPackage
  const goodWebhook1 = await request('/api/payments/webhook', {
    method: 'POST',
    rawBody: webhookPayload,
    headers: { 'x-razorpay-signature': webhookSig },
  });
  assert.equal(goodWebhook1.status, 200);
  assert.equal(await ClientPackage.countDocuments(), 1);

  // Repeated webhook delivery is idempotent (still only 1 ClientPackage)
  const goodWebhook2 = await request('/api/payments/webhook', {
    method: 'POST',
    rawBody: webhookPayload,
    headers: { 'x-razorpay-signature': webhookSig },
  });
  assert.equal(goodWebhook2.status, 200);
  assert.equal(await ClientPackage.countDocuments(), 1);

  // 4. Download GST-style PDF invoice
  const invoiceRes = await request(`/api/payments/${paymentId}/invoice`, {
    cookie,
  });
  assert.equal(invoiceRes.status, 200);
  assert.equal(invoiceRes.headers['content-type'], 'application/pdf');
  assert.ok(invoiceRes.buffer.subarray(0, 4).toString('utf8') === '%PDF');

  // 5. Package expiry tracking
  const cp = await ClientPackage.findOne();
  assert.equal(cp.remainingSessions, 6);
  await ClientPackage.updateOne(
    { _id: cp._id },
    { $set: { expiresAt: new Date(Date.now() - 86400000) } }
  );
  const cpRes = await request(`/api/payments/client-packages/${cp.clientId}`, {
    cookie,
  });
  assert.equal(cpRes.status, 200);
  assert.equal(cpRes.body.data.clientPackages[0].status, 'expired');
});
