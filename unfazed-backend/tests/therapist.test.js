const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_profile_tests_32chars';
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

test('Therapist profile CRUD, slug collision handling, and public field filtering', async () => {
  // Register Therapist A
  const regA = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Dr. Meera Nair',
      email: 'meera@example.com',
      password: 'Password123!',
    },
  });
  assert.equal(regA.status, 201);
  const cookieA = regA.headers['set-cookie'][0].split(';')[0];

  // Register Therapist B
  const regB = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Dr. Kabir Rao',
      email: 'kabir@example.com',
      password: 'Password123!',
    },
  });
  assert.equal(regB.status, 201);
  const cookieB = regB.headers['set-cookie'][0].split(';')[0];

  // Unpublished profile returns 404 on public endpoint
  const unpubRes = await request('/api/therapists/public/dr-meera-nair');
  assert.equal(unpubRes.status, 404);

  // Therapist A updates and publishes profile
  const updateRes = await request('/api/therapists/profile', {
    method: 'PUT',
    cookie: cookieA,
    body: {
      slug: 'dr-meera',
      location: 'Kochi, India',
      bio: 'Evidence-based trauma and anxiety support.',
      qualifications: ['M.Phil Clinical Psychology'],
      specializations: ['Anxiety', 'Trauma'],
      languages: ['English', 'Malayalam'],
      sessionModes: ['video'],
      sessionDurations: [45, 60],
      sessionPrice: 180000,
      isProfilePublished: true,
    },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.body.data.therapist.slug, 'dr-meera');
  assert.equal(updateRes.body.data.therapist.isProfilePublished, true);

  // Therapist B tries to claim Therapist A's slug -> 409 Conflict
  const collisionRes = await request('/api/therapists/profile', {
    method: 'PUT',
    cookie: cookieB,
    body: { slug: 'dr-meera' },
  });
  assert.equal(collisionRes.status, 409);

  // Public endpoint returns only public fields
  const publicRes = await request('/api/therapists/public/dr-meera');
  assert.equal(publicRes.status, 200);
  const pub = publicRes.body.data.therapist;
  assert.equal(pub.name, 'Dr. Meera Nair');
  assert.equal(pub.slug, 'dr-meera');
  assert.equal(pub.location, 'Kochi, India');
  assert.equal(pub.services.length, 2);
  // Private/internal fields must NOT be exposed
  assert.equal(pub.email, undefined);
  assert.equal(pub.phone, undefined);
  assert.equal(pub.passwordHash, undefined);
  assert.equal(pub._id, undefined);
  assert.equal(pub.id, undefined);
  assert.equal(pub.subscriptionTier, undefined);
  assert.equal(pub.bufferTime, undefined);
});
