const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { io: ClientSocket } = require('socket.io-client');

process.env.JWT_SECRET = 'test_jwt_secret_key_for_chat_tests_32chars';
process.env.NODE_ENV = 'test';

const app = require('../src/app');
const { attachChatSocket } = require('../src/sockets/chatSocket');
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
    attachChatSocket(server);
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

test('Socket.io auth, room authorization, message persistence, and NotificationService stubs', async () => {
  notificationService.clearNotificationLog();

  // Register Therapist A & Therapist B
  const regA = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dr. Tara', email: 'tara@example.com', password: 'Password123!' },
  });
  const cookieA = regA.headers['set-cookie'][0].split(';')[0];
  const therapistAId = regA.body.data.therapist.id;
  await request('/api/therapists/profile', {
    method: 'PUT',
    cookie: cookieA,
    body: { slug: 'dr-tara', isProfilePublished: true },
  });

  const regB = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dr. Zoya', email: 'zoya@example.com', password: 'Password123!' },
  });
  const cookieB = regB.headers['set-cookie'][0].split(';')[0];

  // Create Client for Therapist A via intake
  await request('/api/clients/intake', {
    method: 'POST',
    body: {
      slug: 'dr-tara',
      name: 'Samir Patel',
      email: 'samir@example.com',
      presentingConcern: 'Anxiety',
      consentGiven: true,
    },
  });

  // 1. Unauthenticated Socket.io connection MUST be rejected
  await assert.rejects(
    () =>
      new Promise((resolve, reject) => {
        const s = ClientSocket(baseUrl, { reconnection: false });
        s.on('connect', () => {
          s.disconnect();
          resolve('connected');
        });
        s.on('connect_error', (err) => {
          s.disconnect();
          reject(err);
        });
      }),
    /Authentication required/
  );

  // 2. Issue client chat token
  const tokenRes = await request('/api/chat/client-token', {
    method: 'POST',
    body: { slug: 'dr-tara', email: 'samir@example.com' },
  });
  assert.equal(tokenRes.status, 200);
  const { token: clientToken, clientId } = tokenRes.body.data;

  // 3. Therapist B connects via cookie and tries to join Therapist A's room -> rejected
  const socketB = ClientSocket(baseUrl, {
    extraHeaders: { Cookie: cookieB },
    reconnection: false,
  });
  await new Promise((resolve) => socketB.on('connect', resolve));
  const badJoin = await new Promise((resolve) => {
    socketB.emit('join-room', { therapistId: therapistAId, clientId }, resolve);
  });
  assert.equal(badJoin.ok, false);
  assert.match(badJoin.error, /Unauthorized/);
  socketB.disconnect();

  // 4. Authorized Therapist A and Client connect, join room, and exchange messages
  const socketA = ClientSocket(baseUrl, {
    extraHeaders: { Cookie: cookieA },
    reconnection: false,
  });
  const socketClient = ClientSocket(baseUrl, {
    auth: { token: clientToken },
    reconnection: false,
  });

  await Promise.all([
    new Promise((resolve) => socketA.on('connect', resolve)),
    new Promise((resolve) => socketClient.on('connect', resolve)),
  ]);

  const [joinA, joinClient] = await Promise.all([
    new Promise((resolve) =>
      socketA.emit('join-room', { therapistId: therapistAId, clientId }, resolve)
    ),
    new Promise((resolve) =>
      socketClient.emit('join-room', { therapistId: therapistAId, clientId }, resolve)
    ),
  ]);
  assert.equal(joinA.ok, true);
  assert.equal(joinClient.ok, true);

  const receivedByClient = new Promise((resolve) => {
    socketClient.once('receive-message', resolve);
  });

  const sendAck = await new Promise((resolve) => {
    socketA.emit(
      'send-message',
      { therapistId: therapistAId, clientId, body: 'Hello Samir, welcome!' },
      resolve
    );
  });
  assert.equal(sendAck.ok, true);

  const msg = await receivedByClient;
  assert.equal(msg.body, 'Hello Samir, welcome!');
  assert.equal(msg.senderRole, 'therapist');

  socketA.disconnect();
  socketClient.disconnect();

  // 5. Verify message persisted in REST history
  const histRes = await request(`/api/chat/messages/${clientId}`, {
    cookie: cookieA,
  });
  assert.equal(histRes.status, 200);
  assert.equal(histRes.body.data.messages.length, 1);

  // 6. NotificationService dispatches WhatsApp stub + email stub
  const notifyResults = await notificationService.notify('booking_confirmed', {
    clientName: 'Samir Patel',
    clientEmail: 'samir@example.com',
    therapistName: 'Dr. Tara',
    dateTime: '2026-12-01T10:00:00Z',
  });
  assert.equal(notifyResults.length, 2);
  assert.ok(
    notificationService
      .getNotificationLog()
      .some((e) => e.channel === 'whatsapp_stub' && e.status === 'queued_stub')
  );
});
