import pino from 'pino';
import { getEnv } from './env.js';

const env = getEnv();

export const redact = {
  paths: [
    'req.body',
    'req.query',
    'req.url',
    'password',
    'token',
    'otp',
    'email',
    'cookie',
    'authorization',
    '*.email',
    '*.otp',
    '*.cookie',
    '*.newPassword',
    '*.accessToken',
    '*.refreshToken',
    'req.headers.authorization',
    'req.headers.cookie',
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
