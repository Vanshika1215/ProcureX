const { getEnvConfig } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');

async function startServer() {
  const config = getEnvConfig();

  if (config.mongoUri) {
    try {
      await connectDB(config.mongoUri);
      console.log('[ProcureX API] Connected to MongoDB');
    } catch (err) {
      console.error('[ProcureX API] MongoDB connection failed:', err.message);
      process.exit(1);
    }
  } else {
    console.warn('[ProcureX API] Starting without MongoDB connection (MONGODB_URI not configured)');
  }

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[ProcureX API] Server listening on port ${config.port} (${config.nodeEnv})`);
  });

  async function shutdown(signal) {
    console.log(`[ProcureX API] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
