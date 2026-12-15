import { Request, Response, NextFunction } from 'express';
import { createRemoteJWKSet, jwtVerify, JWTPayload } from 'jose';
import { getEnv } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';
import { AppError } from './errorHandler.js';

const env = getEnv();

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJWKS() {
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(env.NEON_AUTH_JWKS_URI));
  }
  return jwks;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  emailVerified: boolean;
  subject: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

async function verifyToken(token: string): Promise<JWTPayload> {
  const { payload } = await jwtVerify(token, getJWKS(), {
    issuer: env.NEON_AUTH_ISSUER,
    audience: env.NEON_AUTH_AUDIENCE,
    algorithms: ['EdDSA'],
  });
  return payload;
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('UNAUTHORIZED', 'Missing or invalid authorization header', 401);
  }

  const token = authHeader.slice(7);

  try {
    const payload = await verifyToken(token);

    if (!payload.sub) {
      throw new AppError('UNAUTHORIZED', 'Invalid token: missing subject', 401);
    }

    const profile = await prisma.profile.findUnique({
      where: { subject: payload.sub as string },
      select: {
        id: true,
        email: true,
        emailVerified: true,
        subject: true,
        status: true,
      },
    });

    if (!profile) {
      throw new AppError('UNAUTHORIZED', 'User profile not found', 401);
    }

    if (profile.status !== 'ACTIVE') {
      throw new AppError('FORBIDDEN', 'Account is not active', 403);
    }

    req.user = {
      id: profile.id,
      email: profile.email,
      emailVerified: profile.emailVerified,
      subject: profile.subject,
    };

    next();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    logger.warn({ err: error, requestId: req.requestId }, 'Auth verification failed');
    throw new AppError('UNAUTHORIZED', 'Invalid or expired token', 401);
  }
}

export async function requireEmailVerified(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.user?.emailVerified) {
    throw new AppError('FORBIDDEN', 'Email verification required', 403);
  }
  next();
}