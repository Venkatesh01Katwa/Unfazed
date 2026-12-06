const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_note_tests_32chars';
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

test('Clinical notes: private vs shared API enforcement and cross-therapist isolation', async () => {
  // Therapist A
  const regA = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dr. Neha', email: 'neha@example.com', password: 'Password123!' },
  });
  const cookieA = regA.headers['set-cookie'][0].split(';')[0];
  await request('/api/therapists/profile', {
    method: 'PUT',
    cookie: cookieA,
    body: { slug: 'dr-neha', isProfilePublished: true },
  });

  // Therapist B
  const regB = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dr. Dev', email: 'dev@example.com', password: 'Password123!' },
  });
  const cookieB = regB.headers['set-cookie'][0].split(';')[0];

  // Create client via intake
  await request('/api/clients/intake', {
    method: 'POST',
    body: {
      slug: 'dr-neha',
      name: 'Riya Kapoor',
      email: 'riya@example.com',
      presentingConcern: 'Sleep & stress',
      consentGiven: true,
    },
  });

  const clientsA = await request('/api/clients', { cookie: cookieA });
  const clientId = clientsA.body.data.clients[0]._id;

  // Create private note
  const privRes = await request('/api/notes', {
    method: 'POST',
    cookie: cookieA,
    body: {
      clientId,
      type: 'private',
      title: 'Private Clinical Observation',
      content: '<p>Confidential therapist observation.</p>',
    },
  });
  assert.equal(privRes.status, 201);
  const privateNoteId = privRes.body.data.note._id;

  // Create shared note
  const sharedRes = await request('/api/notes', {
    method: 'POST',
    cookie: cookieA,
    body: {
      clientId,
      type: 'shared',
      title: 'Session Homework',
      content: '<p>Try 5-minute box breathing daily.</p>',
    },
  });
  assert.equal(sharedRes.status, 201);
  const sharedNoteId = sharedRes.body.data.note._id;

  // Therapist A sees both notes
  const listA = await request('/api/notes', { cookie: cookieA });
  assert.equal(listA.status, 200);
  assert.equal(listA.body.data.notes.length, 2);

  // Client-facing route returns ONLY the shared note
  const clientList = await request(
    '/api/notes/shared?slug=dr-neha&email=riya@example.com'
  );
  assert.equal(clientList.status, 200);
  assert.equal(clientList.body.data.notes.length, 1);
  assert.equal(clientList.body.data.notes[0].id, sharedNoteId);
  assert.equal(clientList.body.data.notes[0].type, 'shared');

  // Direct API request guessing the private note ID MUST return 404
  const guessPrivate = await request(
    `/api/notes/shared/${privateNoteId}?slug=dr-neha&email=riya@example.com`
  );
  assert.equal(guessPrivate.status, 404);

  // Direct API request for shared note ID succeeds
  const getShared = await request(
    `/api/notes/shared/${sharedNoteId}?slug=dr-neha&email=riya@example.com`
  );
  assert.equal(getShared.status, 200);
  assert.equal(getShared.body.data.note.title, 'Session Homework');

  // Therapist B cannot update or delete Therapist A's note
  const badUpdate = await request(`/api/notes/${privateNoteId}`, {
    method: 'PUT',
    cookie: cookieB,
    body: { title: 'Tampered' },
  });
  assert.equal(badUpdate.status, 404);

  const badDelete = await request(`/api/notes/${privateNoteId}`, {
    method: 'DELETE',
    cookie: cookieB,
  });
  assert.equal(badDelete.status, 404);
});
