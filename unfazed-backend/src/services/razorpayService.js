const crypto = require('crypto');
const Razorpay = require('razorpay');

let cachedClient = null;

function getRazorpayClient() {
  if (!cachedClient && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    cachedClient = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return cachedClient;
}

/**
 * Creates a Razorpay test-mode order (in paise).
 */
async function createOrder({ amountPaise, currency = 'INR', receipt, notes = {} }) {
  const client = getRazorpayClient();
  if (!client) {
    const err = new Error('Razorpay credentials are not configured on the server');
    err.statusCode = 500;
    throw err;
  }

  return client.orders.create({
    amount: amountPaise,
    currency,
    receipt,
    notes,
  });
}

/**
 * Verifies Razorpay checkout signature (order_id | payment_id) using HMAC SHA256.
 */
function verifyPaymentSignature({ orderId, paymentId, signature }) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !orderId || !paymentId || !signature) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

/**
 * Verifies Razorpay webhook signature against raw request body.
 */
function verifyWebhookSignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !rawBody || !signature) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

module.exports = {
  createOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
};
