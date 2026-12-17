const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { getEnvConfig } = require('./config/env');
const AppError = require('./utils/AppError');
const { mongoSanitizeMiddleware } = require('./middleware/sanitize');
const { createApiRateLimiter } = require('./middleware/rateLimiter');
const { csrfProtection } = require('./middleware/csrf');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const apiV1Routes = require('./routes');

function createApp() {
  const { clientUrl, isProd } = getEnvConfig();
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  const allowedOrigins = clientUrl
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin) || !isProd) {
          return callback(null, true);
        }
        return callback(new AppError('CORS origin not allowed', 403, 'CORS_FORBIDDEN'));
      },
      credentials: true
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());
  app.use(mongoSanitizeMiddleware);

  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'procurex-api',
      health: '/api/v1/health'
    });
  });

  app.use('/api', createApiRateLimiter());
  app.use('/api', csrfProtection);

  app.use('/api/v1', apiV1Routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
