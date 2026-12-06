const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_entitlement_tests_32chars';
process.env.NODE_ENV = 'test';

const app = require('../src/app');
const Therapist = require('../src/models/Therapist');
const { canAccess } = require('../src/services/entitlementService');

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

test('Entitlement Service: centralized canAccess(), tier gating, cap boundaries, missing config & unauthorized access', async () => {
  // Unauthorized check
  const unauthRes = await request('/api/therapists/subscription');
  assert.equal(unauthRes.status, 401);

  // Register therapist (starts on free tier)
  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dr. Aria', email: 'aria@example.com', password: 'Password123!' },
  });
  const cookie = reg.headers['set-cookie'][0].split(';')[0];
  const therapistId = reg.body.data.therapist.id;

  await request('/api/therapists/profile', {
    method: 'PUT',
    cookie,
    body: { slug: 'dr-aria', isProfilePublished: true },
  });

  // Free tier blocks packageCreation (403)
  const freePkg = await request('/api/payments/packages', {
    method: 'POST',
    cookie,
    body: { name: '3-Session Pack', sessionCount: 3, pricePerSession: 100000 },
  });
  assert.equal(freePkg.status, 403);
  assert.equal(freePkg.body.code, 'ENTITLEMENT_REQUIRED');

  // Create 5 active clients via intake (cap on Free = 5)
  for (let i = 1; i <= 5; i += 1) {
    const res = await request('/api/clients/intake', {
      method: 'POST',
      body: {
        slug: 'dr-aria',
        name: `Client ${i}`,
        email: `client${i}@example.com`,
        presentingConcern: 'Stress',
        consentGiven: true,
      },
    });
    assert.equal(res.status, 201);
  }

  // 6th new client is blocked at cap boundary (403)
  const sixthClient = await request('/api/clients/intake', {
    method: 'POST',
    body: {
      slug: 'dr-aria',
      name: 'Client 6',
      email: 'client6@example.com',
      presentingConcern: 'Stress',
      consentGiven: true,
    },
  });
  assert.equal(sixthClient.status, 403);
  assert.equal(sixthClient.body.code, 'ENTITLEMENT_REQUIRED');

  const clientsRes = await request('/api/clients', { cookie });
  const firstClientId = clientsRes.body.data.clients[0]._id;

  // Free tier blocks SOAP template note (403) but allows freeform (201)
  const soapBlocked = await request('/api/notes', {
    method: 'POST',
    cookie,
    body: {
      clientId: firstClientId,
      type: 'private',
      templateType: 'soap',
      title: 'SOAP Note',
      content: '<p>Subjective...</p>',
    },
  });
  assert.equal(soapBlocked.status, 403);

  const freeformOk = await request('/api/notes', {
    method: 'POST',
    cookie,
    body: {
      clientId: firstClientId,
      type: 'private',
      templateType: 'freeform',
      title: 'Freeform Note',
      content: '<p>Session summary</p>',
    },
  });
  assert.equal(freeformOk.status, 201);

  // Analytics depth on free is 'basic'
  const freeAnalytics = await canAccess(therapistId, 'analyticsDepth');
  assert.equal(freeAnalytics.value, 'basic');

  // Switch to Pro tier -> unlocks packages, SOAP templates, analyticsDepth='detailed', cap=25
  const switchPro = await request('/api/therapists/subscription', {
    method: 'PUT',
    cookie,
    body: { tierName: 'pro' },
  });
  assert.equal(switchPro.status, 200);
  assert.equal(switchPro.body.data.currentTier, 'pro');

  const proPkg = await request('/api/payments/packages', {
    method: 'POST',
    cookie,
    body: { name: '3-Session Pack', sessionCount: 3, pricePerSession: 100000 },
  });
  assert.equal(proPkg.status, 201);

  const proSoap = await request('/api/notes', {
    method: 'POST',
    cookie,
    body: {
      clientId: firstClientId,
      type: 'private',
      templateType: 'soap',
      title: 'SOAP Note',
      content: '<p>Subjective...</p>',
    },
  });
  assert.equal(proSoap.status, 201);

  const sixthClientPro = await request('/api/clients/intake', {
    method: 'POST',
    body: {
      slug: 'dr-aria',
      name: 'Client 6',
      email: 'client6@example.com',
      presentingConcern: 'Stress',
      consentGiven: true,
    },
  });
  assert.equal(sixthClientPro.status, 201);

  // Premium tier -> analyticsDepth='full' and unlimited clients
  await request('/api/therapists/subscription', {
    method: 'PUT',
    cookie,
    body: { tierName: 'premium' },
  });
  const premAnalytics = await canAccess(therapistId, 'analyticsDepth');
  assert.equal(premAnalytics.value, 'full');
  const premClients = await canAccess(therapistId, 'maxActiveClients');
  assert.equal(premClients.allowed, true);
  assert.equal(premClients.limit, -1);

  // Missing tier config fails safely without crashing
  await Therapist.findByIdAndUpdate(therapistId, { subscriptionTier: 'missing-tier' });
  const missingRes = await canAccess(therapistId, 'packageCreation');
  assert.equal(missingRes.allowed, false);
  assert.match(missingRes.reason, /missing/i);
});
