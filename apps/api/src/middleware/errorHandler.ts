import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { logger } from '../config/logger.js';

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 500,
    public readonly fields?: Record<string, string[]>,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export function errorHandler(): (err: Error, req: Request, res: Response, next: NextFunction) => void {
  return (err: Error, req: Request, res: Response, _next: NextFunction) => {
    const requestId = req.requestId || 'unknown';

    let error = new AppError('INTERNAL_ERROR', 'An internal error occurred', 500);
    if (err instanceof AppError) error = err;
    else if (err instanceof ZodError || (err as { type?: string }).type === 'entity.parse.failed') {
      error = new AppError('VALIDATION_ERROR', 'Invalid request data', 400);
    } else if ((err as { status?: number }).status === 413) {
      error = new AppError('PAYLOAD_TOO_LARGE', 'Request too large', 413);
    } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') error = new AppError('CONFLICT', 'Conflicting record', 409);
      if (err.code === 'P2025') error = new AppError('NOT_FOUND', 'Resource not found', 404);
      if (err.code === 'P2003') error = new AppError('FOREIGN_KEY_VIOLATION', 'Invalid reference', 422);
    }
    if (error.statusCode === 429) res.set('Retry-After', '60');
    logger[error.statusCode >= 500 ? 'error' : 'warn']({ requestId, code: error.code }, 'Request failed');
    res
      .status(error.statusCode)
      .json({ success: false, error: { code: error.code, message: error.message }, requestId });
  };
}
