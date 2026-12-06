const express = require('express');
const chatController = require('../controllers/chatController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { createRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();
const tokenLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many chat token requests. Please try again later.',
});

router.post('/client-token', tokenLimiter, chatController.issueClientChatToken);
router.get('/messages/:clientId', authMiddleware, chatController.getMessagesForTherapist);

module.exports = router;
