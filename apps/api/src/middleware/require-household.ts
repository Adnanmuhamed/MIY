import { createHash } from 'node:crypto';
import type { RequestHandler } from 'express';
import { HttpError } from '../lib/http-error';
import { prisma } from '../lib/prisma';

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** A random token, made on first use, says which home this phone opens. Signing up keeps the token. */
export const requireHousehold: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw HttpError.unauthorized();
  const tokenHash = hashToken(header.slice('Bearer '.length));
  const device = await prisma.device.findUnique({ where: { tokenHash } });
  if (!device) throw HttpError.unauthorized('This home was not found');
  req.householdId = device.householdId;
  req.deviceHash = tokenHash;
  next();
};
