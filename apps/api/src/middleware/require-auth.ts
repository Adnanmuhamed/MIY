import type { RequestHandler } from 'express';
import { HttpError } from '../lib/http-error';
import { verifyAccessToken } from '../lib/jwt';

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw HttpError.unauthorized();
  }
  try {
    const { userId } = await verifyAccessToken(header.slice('Bearer '.length));
    req.user = { id: userId };
  } catch {
    throw HttpError.unauthorized('Invalid or expired token');
  }
  next();
};
