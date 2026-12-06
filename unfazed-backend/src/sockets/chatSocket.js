const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const Client = require('../models/Client');
const Message = require('../models/Message');
const { COOKIE_NAME } = require('../middleware/authMiddleware');

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      cookies[key] = val;
    }
  }
  return cookies;
}

function getRoomId(therapistId, clientId) {
  return `chat_${therapistId}_${clientId}`;
}

/**
 * Attaches authenticated Socket.io handlers to an HTTP server.
 */
function attachChatSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      credentials: true,
    },
  });

  // 1. Authenticate every socket connection via JWT (cookie or handshake auth token)
  io.use((socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie);
      const token =
        socket.handshake.auth?.token || cookies[COOKIE_NAME] || null;

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded.role === 'client' && decoded.clientId && decoded.therapistId) {
        socket.data.user = {
          role: 'client',
          clientId: String(decoded.clientId),
          therapistId: String(decoded.therapistId),
        };
        return next();
      }

      if (decoded.id) {
        socket.data.user = {
          role: 'therapist',
          therapistId: String(decoded.id),
        };
        return next();
      }

      return next(new Error('Invalid authentication token'));
    } catch {
      return next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    // 2. Authorize room membership before joining
    socket.on('join-room', async ({ therapistId, clientId } = {}, ack) => {
      try {
        const user = socket.data.user;
        if (
          !mongoose.Types.ObjectId.isValid(therapistId) ||
          !mongoose.Types.ObjectId.isValid(clientId)
        ) {
          return ack?.({ ok: false, error: 'Invalid room identifiers' });
        }

        const tId = String(therapistId);
        const cId = String(clientId);

        if (user.role === 'therapist' && user.therapistId !== tId) {
          return ack?.({ ok: false, error: 'Unauthorized room access' });
        }
        if (
          user.role === 'client' &&
          (user.therapistId !== tId || user.clientId !== cId)
        ) {
          return ack?.({ ok: false, error: 'Unauthorized room access' });
        }

        const clientExists = await Client.findOne({
          _id: cId,
          therapistId: tId,
        })
          .select('_id')
          .lean();

        if (!clientExists) {
          return ack?.({ ok: false, error: 'Conversation not found' });
        }

        const roomId = getRoomId(tId, cId);
        await socket.join(roomId);
        return ack?.({ ok: true, roomId });
      } catch {
        return ack?.({ ok: false, error: 'Could not join room' });
      }
    });

    // 3. Validate & persist messages, then broadcast to authorized room
    socket.on('send-message', async ({ therapistId, clientId, body } = {}, ack) => {
      try {
        const user = socket.data.user;
        const trimmed = typeof body === 'string' ? body.trim() : '';
        if (!trimmed || trimmed.length > 2000) {
          return ack?.({ ok: false, error: 'Message must be 1–2000 characters' });
        }

        const tId = String(therapistId || '');
        const cId = String(clientId || '');

        if (user.role === 'therapist' && user.therapistId !== tId) {
          return ack?.({ ok: false, error: 'Unauthorized' });
        }
        if (
          user.role === 'client' &&
          (user.therapistId !== tId || user.clientId !== cId)
        ) {
          return ack?.({ ok: false, error: 'Unauthorized' });
        }

        const roomId = getRoomId(tId, cId);
        if (!socket.rooms.has(roomId)) {
          return ack?.({ ok: false, error: 'Join the conversation room first' });
        }

        const message = await Message.create({
          therapistId: tId,
          clientId: cId,
          senderRole: user.role,
          body: trimmed,
          readByTherapist: user.role === 'therapist',
          readByClient: user.role === 'client',
        });

        io.to(roomId).emit('receive-message', {
          _id: message._id,
          therapistId: message.therapistId,
          clientId: message.clientId,
          senderRole: message.senderRole,
          body: message.body,
          createdAt: message.createdAt,
        });

        return ack?.({ ok: true, message });
      } catch {
        return ack?.({ ok: false, error: 'Failed to send message' });
      }
    });
  });

  return io;
}

module.exports = { attachChatSocket, getRoomId };
