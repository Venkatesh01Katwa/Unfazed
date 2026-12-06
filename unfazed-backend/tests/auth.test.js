const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_auth_tests_32chars';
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

test('Therapist auth flow: signup, duplicate signup, login, wrong password, /me, logout', async () => {
  // 1. Protected route fails without cookie
  const unauthRes = await request('/api/auth/me');
  assert.equal(unauthRes.status, 401);
  assert.equal(unauthRes.body.success, false);

  // 2. Signup succeeds and sets HTTP-only cookie without leaking passwordHash
  const signupRes = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Dr. Ananya Sharma',
      email: 'ananya@example.com',
      password: 'Password123!',
    },
  });
  assert.equal(signupRes.status, 201);
  assert.equal(signupRes.body.success, true);
  assert.equal(signupRes.body.data.therapist.slug, 'dr-ananya-sharma');
  assert.equal(signupRes.body.data.therapist.passwordHash, undefined);

  const setCookie = signupRes.headers['set-cookie']?.[0];
  assert.ok(setCookie && setCookie.includes('unfazed_token='));
  assert.ok(setCookie.includes('HttpOnly'));
  const cookiePair = setCookie.split(';')[0];

  // 3. Duplicate signup is rejected with 409
  const dupRes = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Dr. Ananya Sharma',
      email: 'ananya@example.com',
      password: 'Password123!',
    },
  });
  assert.equal(dupRes.status, 409);
  assert.equal(dupRes.body.success, false);

  // 4. Protected /api/auth/me works with cookie
  const meRes = await request('/api/auth/me', { cookie: cookiePair });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.data.therapist.email, 'ananya@example.com');
  assert.equal(meRes.body.data.therapist.passwordHash, undefined);

  // 5. Wrong password fails with 401
  const badLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'ananya@example.com', password: 'WrongPassword!' },
  });
  assert.equal(badLogin.status, 401);

  // 6. Correct login succeeds
  const goodLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'ananya@example.com', password: 'Password123!' },
  });
  assert.equal(goodLogin.status, 200);
  assert.equal(goodLogin.body.success, true);

  // 7. Logout clears cookie
  const logoutRes = await request('/api/auth/logout', {
    method: 'POST',
    cookie: cookiePair,
  });
  assert.equal(logoutRes.status, 200);
  assert.ok(logoutRes.headers['set-cookie']?.[0].includes('unfazed_token=;'));
});

test('Client/User auth flow: signup, login, /me, and therapist-route restriction', async () => {
  const clientReg = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Rohan Client',
      email: 'rohan.client@example.com',
      password: 'Password123!',
      role: 'client',
    },
  });
  assert.equal(clientReg.status, 201);
  assert.equal(clientReg.body.data.role, 'client');
  assert.equal(clientReg.body.data.user.email, 'rohan.client@example.com');

  const clientCookie = clientReg.headers['set-cookie'][0].split(';')[0];

  const meRes = await request('/api/auth/me', { cookie: clientCookie });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.data.role, 'client');

  // Client cannot access therapist-only CRM endpoint
  const crmBlocked = await request('/api/clients', { cookie: clientCookie });
  assert.equal(crmBlocked.status, 403);

  const clientLogin = await request('/api/auth/login', {
    method: 'POST',
    body: {
      email: 'rohan.client@example.com',
      password: 'Password123!',
      role: 'client',
    },
  });
  assert.equal(clientLogin.status, 200);
  assert.equal(clientLogin.body.data.role, 'client');
});
