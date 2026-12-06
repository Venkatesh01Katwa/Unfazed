const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const errorHandler = require('./middleware/errorHandler');
const paymentController = require('./controllers/paymentController');

const app = express();

// Disable Express fingerprint header
app.disable('x-powered-by');

// Basic security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// --------------- Middleware ---------------

// CORS — allow frontend origin with credentials (cookies)
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// Razorpay webhook MUST receive the raw Buffer body before express.json() parses it
app.post(
  '/api/payments/webhook',
  express.raw({ type: 'application/json', limit: '100kb' }),
  paymentController.handleWebhook
);

// Parse JSON bodies with safe size limit
app.use(express.json({ limit: '100kb' }));
app.use(express.json());

// Parse URL-encoded bodies
app.use(express.urlencoded({ extended: true }));

// Parse cookies
app.use(cookieParser());

// --------------- Health Check ---------------

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      service: 'unfazed-backend',
      timestamp: new Date().toISOString(),
    },
  });
});

// --------------- API Routes (added in later modules) ---------------

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/therapists', require('./routes/therapistRoutes'));
app.use('/api/clients', require('./routes/clientRoutes'));
app.use('/api/scheduling', require('./routes/schedulingRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/notes', require('./routes/noteRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));
app.use('/api/analytics', require('./routes/analyticsRoutes'));
// app.use('/api/clients', require('./routes/clientRoutes'));
// app.use('/api/scheduling', require('./routes/schedulingRoutes'));
// app.use('/api/payments', require('./routes/paymentRoutes'));
// app.use('/api/notes', require('./routes/noteRoutes'));
// app.use('/api/analytics', require('./routes/analyticsRoutes'));

// --------------- 404 Handler ---------------

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
});

// --------------- Global Error Handler ---------------

app.use(errorHandler);

module.exports = app;
