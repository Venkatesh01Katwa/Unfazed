const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_client_tests_32chars';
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

test('Client CRM isolation, search/filter, intake validation, and digital consent timestamp', async () => {
  // Register Therapist A and publish
  const regA = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dr. Asha', email: 'asha@example.com', password: 'Password123!' },
  });
  const cookieA = regA.headers['set-cookie'][0].split(';')[0];
  await request('/api/therapists/profile', {
    method: 'PUT',
    cookie: cookieA,
    body: { slug: 'dr-asha', isProfilePublished: true },
  });

  // Register Therapist B
  const regB = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dr. Rohan', email: 'rohan@example.com', password: 'Password123!' },
  });
  const cookieB = regB.headers['set-cookie'][0].split(';')[0];

  // Intake without consentGiven === true is rejected
  const badIntake = await request('/api/clients/intake', {
    method: 'POST',
    body: {
      slug: 'dr-asha',
      name: 'Priya Verma',
      email: 'priya@example.com',
      presentingConcern: 'Work stress',
      consentGiven: false,
    },
  });
  assert.equal(badIntake.status, 400);

  // Valid intake with consentGiven === true succeeds and records timestamp
  const goodIntake = await request('/api/clients/intake', {
    method: 'POST',
    body: {
      slug: 'dr-asha',
      name: 'Priya Verma',
      email: 'priya@example.com',
      age: 29,
      city: 'Pune',
      presentingConcern: 'Work stress and sleep issues',
      consentGiven: true,
    },
  });
  assert.equal(goodIntake.status, 201);
  assert.equal(goodIntake.body.data.submitted, true);
  assert.ok(goodIntake.body.data.consentTimestamp);

  // Therapist A sees Priya in client list + search works
  const listA = await request('/api/clients?search=Priya&status=active', {
    cookie: cookieA,
  });
  assert.equal(listA.status, 200);
  assert.equal(listA.body.data.clients.length, 1);
  const clientId = listA.body.data.clients[0]._id;
  assert.equal(listA.body.data.clients[0].consentGiven, true);

  // Therapist A can view detail & intake
  const detailA = await request(`/api/clients/${clientId}`, { cookie: cookieA });
  assert.equal(detailA.status, 200);
  assert.equal(detailA.body.data.client.intake.demographics.city, 'Pune');
  assert.ok(detailA.body.data.client.consent.timestamp);

  // Therapist B CANNOT see Therapist A's client in list, detail, update, or intake
  const listB = await request('/api/clients', { cookie: cookieB });
  assert.equal(listB.status, 200);
  assert.equal(listB.body.data.clients.length, 0);

  const detailB = await request(`/api/clients/${clientId}`, { cookie: cookieB });
  assert.equal(detailB.status, 404);

  const intakeB = await request(`/api/clients/${clientId}/intake`, {
    cookie: cookieB,
  });
  assert.equal(intakeB.status, 404);
});
