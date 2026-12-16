import type { Request, Response, NextFunction } from 'express';
import { getEnv } from '../config/env.js';

const env = getEnv();

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const stores = new Map<string, Map<string, RateLimitEntry>>();

function getStore(key: string): Map<string, RateLimitEntry> {
  if (!stores.has(key)) {
    stores.set(key, new Map());
  }
  return stores.get(key)!;
}

function cleanupStore(store: Map<string, RateLimitEntry>): void {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(key);
    }
  }
}

interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}

export function createRateLimiter(options: RateLimitOptions) {
  const { windowMs, maxRequests, keyPrefix } = options;
  const store = getStore(keyPrefix);

  setInterval(() => cleanupStore(store), windowMs).unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.stagingClient || req.ip || req.socket.remoteAddress || 'unknown';
    const userId = req.user?.id || 'anonymous';
    const key = `${keyPrefix}:${userId}:${ip}`;

    const now = Date.now();
    const entry = store.get(key);

    if (!entry || entry.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', maxRequests.toString());
      res.setHeader('X-RateLimit-Remaining', (maxRequests - 1).toString());
      res.setHeader('X-RateLimit-Reset', Math.ceil((now + windowMs) / 1000).toString());
      return next();
    }

    if (entry.count >= maxRequests) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('X-RateLimit-Scope', keyPrefix);
      res.setHeader('Retry-After', retryAfter.toString());
      res.setHeader('X-RateLimit-Limit', maxRequests.toString());
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('X-RateLimit-Reset', Math.ceil(entry.resetAt / 1000).toString());

      return res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests, please try again later',
        },
        requestId: req.requestId,
      });
    }

    entry.count++;
    res.setHeader('X-RateLimit-Limit', maxRequests.toString());
    res.setHeader('X-RateLimit-Remaining', (maxRequests - entry.count).toString());
    res.setHeader('X-RateLimit-Reset', Math.ceil(entry.resetAt / 1000).toString());

    next();
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: env.RATE_LIMIT_AUTH_PER_MINUTE || 10,
  keyPrefix: 'auth',
});

// Bound session lookups independently of mutations, including before identity resolution.
export const readRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 180,
  keyPrefix: 'read',
});

export const writeRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: env.RATE_LIMIT_WRITE_PER_MINUTE || 30,
  keyPrefix: 'write',
});

export const aiRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: env.AI_DAILY_USER_LIMIT || 20,
  keyPrefix: 'ai',
});

export const uploadRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: env.RATE_LIMIT_UPLOAD_PER_HOUR || 50,
  keyPrefix: 'upload',
});