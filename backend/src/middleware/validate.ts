import type { Request, Response, NextFunction } from 'express';
import type { ZodSchema } from 'zod';
import { getDatabaseStatus } from '../database/connection.js';
import { AppError } from './errorHandler.js';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(result.error);
      return;
    }
    req.body = result.data;
    next();
  };
}

export function requireDatabase(_req: Request, _res: Response, next: NextFunction): void {
  const status = getDatabaseStatus();
  if (!status.configured) {
    next(
      new AppError(
        'MongoDB is not configured. Set MONGODB_URI in your .env file to persist and query research runs.',
        503,
        'DATABASE_NOT_CONFIGURED'
      )
    );
    return;
  }
  if (!status.connected) {
    next(
      new AppError(
        `MongoDB is currently disconnected (${status.error ?? 'connection unavailable'}).`,
        503,
        'DATABASE_UNAVAILABLE'
      )
    );
    return;
  }
  next();
}
