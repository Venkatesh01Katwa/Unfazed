const nodemailer = require('nodemailer');

// In-memory queue for inspecting stubbed notifications in dev/tests
const notificationLog = [];

function getEmailTransporter() {
  if (
    process.env.EMAIL_HOST &&
    process.env.EMAIL_USER &&
    process.env.EMAIL_PASS
  ) {
    return nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: Number(process.env.EMAIL_PORT) || 587,
      secure: Number(process.env.EMAIL_PORT) === 465,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }
  return null;
}

/**
 * WhatsApp Business API integration stub.
 * Queues/logs the intended message without pretending a live WhatsApp message was sent.
 */
async function sendWhatsAppStub({ to, template, payload }) {
  const entry = {
    channel: 'whatsapp_stub',
    status: 'queued_stub',
    to: to ? '***' : 'unspecified',
    template,
    timestamp: new Date().toISOString(),
  };
  notificationLog.push(entry);
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[NotificationService][WhatsApp Stub] Queued "${template}"`, {
      eventPayloadKeys: Object.keys(payload || {}),
    });
  }
  return entry;
}

/**
 * Email notification sender (uses Nodemailer if configured, otherwise logs a stub).
 */
async function sendEmailNotification({ to, subject, text }) {
  const transporter = getEmailTransporter();
  if (!transporter || !to) {
    const entry = {
      channel: 'email_stub',
      status: 'logged_stub',
      subject,
      timestamp: new Date().toISOString(),
    };
    notificationLog.push(entry);
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[NotificationService][Email Stub] "${subject}"`);
    }
    return entry;
  }

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to,
    subject,
    text,
  });

  const entry = {
    channel: 'email',
    status: 'sent',
    subject,
    timestamp: new Date().toISOString(),
  };
  notificationLog.push(entry);
  return entry;
}

/**
 * Centralized event-driven notification dispatcher.
 * Never logs sensitive clinical notes or credentials.
 */
async function notify(event, data = {}) {
  const {
    clientName = 'Client',
    clientEmail = '',
    clientPhone = '',
    therapistName = 'Your therapist',
    dateTime = '',
  } = data;

  let subject = 'Unfazed Notification';
  let text = '';

  switch (event) {
    case 'booking_confirmed':
      subject = `Session confirmed with ${therapistName}`;
      text = `Hi ${clientName}, your session with ${therapistName} is confirmed for ${dateTime}.`;
      break;
    case 'payment_received':
      subject = `Payment receipt from ${therapistName}`;
      text = `Hi ${clientName}, your payment has been verified. Thank you.`;
      break;
    case 'session_reminder':
      subject = `Upcoming session reminder with ${therapistName}`;
      text = `Hi ${clientName}, reminder for your upcoming session at ${dateTime}.`;
      break;
    case 'post_session_followup':
      subject = `Follow-up from ${therapistName}`;
      text = `Hi ${clientName}, thank you for attending your session with ${therapistName}.`;
      break;
    default:
      text = `Event: ${event}`;
  }

  const results = await Promise.allSettled([
    sendEmailNotification({ to: clientEmail, subject, text }),
    sendWhatsAppStub({
      to: clientPhone,
      template: event,
      payload: { therapistName, dateTime },
    }),
  ]);

  return results.map((r) => (r.status === 'fulfilled' ? r.value : { error: r.reason?.message }));
}

function getNotificationLog() {
  return [...notificationLog];
}

function clearNotificationLog() {
  notificationLog.length = 0;
}

module.exports = {
  notify,
  sendWhatsAppStub,
  sendEmailNotification,
  getNotificationLog,
  clearNotificationLog,
};
