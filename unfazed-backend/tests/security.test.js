const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const app = require('../src/app');
const { createRateLimiter } = require('../src/middleware/rateLimiter');

let server;
let baseUrl;

function request(urlStr, { method = 'GET', body = null } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const headers = { 'Content-Type': 'application/json' };
    const req = http.request(url, { method, headers }, (res) => {
      let data = '';
      res.on('data', (c) => {
        data += c;
      });
      res.on('end', () => {
        let parsed = null;
        try {
          parsed = JSON.parse(data);
        } catch {
          parsed = data;
        }
        resolve({ status: res.statusCode, headers: res.headers, body: parsed });
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Security headers, x-powered-by disabled, and 100kb JSON payload limit', async () => {
  const res = await request(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers['x-powered-by'], undefined);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-frame-options'], 'DENY');
  assert.equal(res.headers['referrer-policy'], 'strict-origin-when-cross-origin');

  // Oversized > 100kb JSON payload is rejected (413)
  const oversized = JSON.stringify({ data: 'a'.repeat(120 * 1024) });
  const bigRes = await request(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    body: oversized,
  });
  assert.equal(bigRes.status, 413);
});

test('Rate limiter blocks excessive requests with 429', async () => {
  const miniApp = express();
  miniApp.get(
    '/limited',
    createRateLimiter({ windowMs: 60000, max: 2, forceInTest: true }),
    (req, res) => res.json({ ok: true })
  );

  const miniServer = http.createServer(miniApp);
  await new Promise((resolve) => miniServer.listen(0, '127.0.0.1', resolve));
  const miniUrl = `http://127.0.0.1:${miniServer.address().port}/limited`;

  const r1 = await request(miniUrl);
  const r2 = await request(miniUrl);
  const r3 = await request(miniUrl);

  assert.equal(r1.status, 200);
  assert.equal(r2.status, 200);
  assert.equal(r3.status, 429);

  await new Promise((resolve) => miniServer.close(resolve));
});
