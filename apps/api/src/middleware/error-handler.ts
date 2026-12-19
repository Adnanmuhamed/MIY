import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import type { ApiError } from '@miy/shared';
import { isProduction } from '../config/env';
import { HttpError } from '../lib/http-error';
import { logger } from '../lib/logger';

export const notFoundHandler: RequestHandler = (req, res) => {
  const body: ApiError = {
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` },
  };
  res.status(404).json(body);
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let status = 500;
  let body: ApiError = { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } };

  if (err instanceof HttpError) {
    status = err.status;
    body = { error: { code: err.code, message: err.message, details: err.details } };
  } else if (err instanceof ZodError) {
    status = 400;
    body = {
      error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: err.issues },
    };
  } else if (typeof err?.status === 'number' && err.status < 500 && err.expose) {
    // Errors from body-parser and similar (malformed JSON, payload too large)
    status = err.status;
    body = { error: { code: 'BAD_REQUEST', message: err.message } };
  }

  if (status >= 500) {
    logger.error({ err }, 'Unhandled error');
    if (!isProduction && err instanceof Error) {
      body.error.details = { message: err.message, stack: err.stack };
    }
  }

  res.status(status).json(body);
};
