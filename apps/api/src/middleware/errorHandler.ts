import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { logger } from '../config/logger.js';

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 500,
    public readonly fields?: Record<string, string[]>,
    public readonly requestId?: string
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export function errorHandler(): (err: Error, req: Request, res: Response, next: NextFunction) => void {
  return (err: Error, req: Request, res: Response, _next: NextFunction) => {
    const requestId = req.requestId || 'unknown';

    if (err instanceof ZodError) {
      const fields: Record<string, string[]> = {};
      for (const issue of err.issues) {
        const path = issue.path.join('.');
        if (!fields[path]) fields[path] = [];
        fields[path].push(issue.message);
      }

      logger.warn({ requestId, fields }, 'Validation error');
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request data',
          fields,
        },
        requestId,
      });
    }

    if (err instanceof AppError) {
      const logLevel = err.statusCode >= 500 ? 'error' : 'warn';
      logger[logLevel]({ requestId, code: err.code, message: err.message, fields: err.fields }, 'Application error');

      return res.status(err.statusCode).json({
        success: false,
        error: {
          code: err.code,
          message: err.message,
          fields: err.fields,
        },
        requestId,
      });
    }

    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      logger.error({ requestId, code: err.code, meta: err.meta }, 'Prisma known error');

      if (err.code === 'P2002') {
        const target = Array.isArray(err.meta?.['target']) ? err.meta.target.join(', ') : 'field';
        return res.status(409).json({
          success: false,
          error: {
            code: 'CONFLICT',
            message: `A record with this ${target} already exists`,
          },
          requestId,
        });
      }

      if (err.code === 'P2003') {
        return res.status(422).json({
          success: false,
          error: {
            code: 'FOREIGN_KEY_VIOLATION',
            message: 'Referenced record does not exist',
          },
          requestId,
        });
      }

      return res.status(500).json({
        success: false,
        error: {
          code: 'DATABASE_ERROR',
          message: 'A database error occurred',
        },
        requestId,
      });
    }

    if (err instanceof Prisma.PrismaClientValidationError) {
      logger.error({ requestId, message: err.message }, 'Prisma validation error');
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid data provided',
        },
        requestId,
      });
    }

    logger.error({ requestId, err: err.message, stack: err.stack }, 'Unhandled error');

    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: process.env['NODE_ENV'] === 'production' ? 'An internal error occurred' : err.message,
      },
      requestId,
    });
  };
}
