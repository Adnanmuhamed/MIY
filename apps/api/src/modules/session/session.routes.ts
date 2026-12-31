import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import type { SessionResult } from '@miy/shared';
import { prisma } from '../../lib/prisma';
import { sessionLimiter } from '../../middleware/rate-limit';
import { hashToken } from '../../middleware/require-household';

export const sessionRouter = Router();

sessionRouter.post('/', sessionLimiter, async (_req, res) => {
  const token = randomBytes(32).toString('base64url');
  await prisma.household.create({ data: { devices: { create: { tokenHash: hashToken(token) } } } });
  res.status(201).json({ token } satisfies SessionResult);
});
