import pino from 'pino';
import { getEnv } from './env.js';

const env = getEnv();

const redact = {
  paths: [
    'req.headers.authorization',
    'req.headers.cookie',
    'req.body.password',
    'req.body.currentPassword',
    'req.body.newPassword',
    'req.body.token',
    'req.body.accessToken',
    'req.body.refreshToken',
    'req.body.secret',
    'req.body.apiKey',
    'req.body.creditCard',
    'req.body.cardNumber',
    'req.body.cvv',
    'res.headers["set-cookie"]',
    '*.password',
    '*.token',
    '*.secret',
    '*.apiKey',
    '*.authorization',
  ],
  censor: '[REDACTED]',
};

export const logger = pino({
  level: env.LOG_LEVEL,
  redact,
  base: {
    service: 'unispent-api',
    env: env.NODE_ENV,
  },
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export function createChildLogger(bindings: Record<string, unknown>) {
  return logger.child(bindings);
}