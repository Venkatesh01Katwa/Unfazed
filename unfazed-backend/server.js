require('dotenv').config();
const http = require('http');
const app = require('./src/app');
const connectDB = require('./src/config/db');
const { attachChatSocket } = require('./src/sockets/chatSocket');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  const server = http.createServer(app);
  attachChatSocket(server);

  server.listen(PORT, () => {
    console.log(`\n  🟢 Unfazed Backend running on http://localhost:${PORT}`);
    console.log(`  📋 Health check: http://localhost:${PORT}/api/health`);
    console.log(`  🌍 Environment: ${process.env.NODE_ENV || 'development'}\n`);
  });
};

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
