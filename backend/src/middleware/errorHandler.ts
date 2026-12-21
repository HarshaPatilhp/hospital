import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { AppError, sendError } from '../utils/apiResponse.js';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return sendError(res, 409, 'UNIQUE_CONSTRAINT', 'A conflicting record already exists.');
    }
    if (err.code === 'P2025') {
      return sendError(res, 404, 'NOT_FOUND', 'Requested record was not found.');
    }
  }
  console.error('[API Error]', err);
  return sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
}
