import {contact} from './modules/finance/support'
import analyticsRoutes from './modules/finance/analytics';
import planningRoutes from './modules/finance/planning';
import recurringRoutes from './modules/finance/recurring';
import socialRoutes from './modules/finance/social';
import billsRoutes from './modules/finance/bills';
import settlementsRoutes from './modules/finance/settlements';
import storageRoutes from './modules/finance/storage';
import draftsRoutes from './modules/finance/drafts';
import exportsRoutes from './modules/finance/exports'
import supportRoutes from './modules/finance/support'
import financeRoutes from './modules/finance/routes';
import express from 'express';
import cors from 'cors';
import { isIP } from 'node:net';
import { timingSafeEqual } from 'node:crypto';
import helmet from 'helmet';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';
import {
  requestIdMiddleware,
  errorHandler,
  authRateLimiter,
  readRateLimiter,
  authMiddleware,
  requireEmailVerified,
  AppError,
  writeRateLimiter,
} from './middleware/index.js';
import authRoutes from './modules/identity/authRoutes.js';
import identityRoutes from './modules/identity/routes.js';
import healthRoutes from './modules/health/routes.js';

const env = getEnv();

export function createApp(): express.Application {
  const app = express();

  app.disable('x-powered-by');
  if (env.NODE_ENV === 'staging' || env.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.set('json replacer', (_k: string, v: unknown) => (typeof v === 'bigint' ? String(v) : v));

  app.use(requestIdMiddleware());
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      dnsPrefetchControl: { allow: false },
      frameguard: { action: 'deny' },
      hidePoweredBy: true,
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      ieNoOpen: true,
      noSniff: true,
      referrerPolicy: { policy: 'no-referrer' },
      xssFilter: true,
    }),
  );

  const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());
  if (env.NODE_ENV !== 'staging') allowedOrigins.push(env.API_BASE_URL);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new AppError('FORBIDDEN', 'Origin denied', 403));
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'Idempotency-Key'],
      exposedHeaders: [
        'X-Request-ID',
        'X-RateLimit-Limit',
        'X-RateLimit-Remaining',
        'X-RateLimit-Reset',
        'Retry-After',
        'X-RateLimit-Scope',
      ],
      maxAge: 86400,
    }),
  );

  app.use('/', healthRoutes);
  if (env.STAGING_ACCESS_KEY) {
    const stagingKey = env.STAGING_ACCESS_KEY;
    app.use('/api/v1', (req, res, next) => {
      if (['GET', 'HEAD'].includes(req.method) && ['/health', '/ready'].includes(req.path)) return next();
      const given = req.get('x-staging-key') ?? '';
      const a = Buffer.from(given);
      const b = Buffer.from(stagingKey);
      if (a.length !== b.length || !timingSafeEqual(a, b))
        throw new AppError('FORBIDDEN', 'Staging access required', 403);
      const client = req.get('x-unispent-client');
      if (env.NODE_ENV === 'staging' && client && isIP(client)) req.stagingClient = client;
      next();
    });
  }
  app.use('/api/v1', healthRoutes);
  app.use('/api/v1', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (!allowedOrigins.includes(req.get('Origin') ?? ''))
        throw new AppError('FORBIDDEN', 'Trusted origin required', 403);
      if (
        !req.is('application/json') &&
        !(req.path === '/receipts' && req.method === 'POST' && req.is('multipart/form-data'))
      )
        throw new AppError('UNSUPPORTED_MEDIA_TYPE', 'JSON required', 415);
    }
    logger.debug({ requestId: req.requestId, method: req.method }, 'API request');
    next();
  });
  app.post('/api/v1/contact',writeRateLimiter, express.json({limit:'12kb'}),contact)
  app.use('/api/v1/auth', authRateLimiter, express.json({ limit: '16kb' }), authRoutes);
  app.use(
    '/api/v1',
    (req, res, next) =>
      (['GET', 'HEAD'].includes(req.method) ? readRateLimiter : writeRateLimiter)(req, res, next),
    express.json({ limit: '1mb' }),
    authMiddleware,
    requireEmailVerified,
    identityRoutes,
    analyticsRoutes,
    planningRoutes,
    recurringRoutes,
    socialRoutes,
    billsRoutes,
    settlementsRoutes,
    storageRoutes,
    draftsRoutes,
    exportsRoutes,
    supportRoutes,
    financeRoutes,
  );

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
      requestId: req.requestId,
    });
  });

  app.use(errorHandler());

  return app;
}
