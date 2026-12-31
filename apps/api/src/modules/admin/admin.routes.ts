import { createHash, timingSafeEqual } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { ZONES } from '../../config/zones';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { addRecipes, addRecipesSchema } from '../../services/recipes';
import { ensurePrices, spentThisMonth, zoneById } from '../../services/refresh';

/** Off unless ADMIN_KEY is set. */
const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!env.ADMIN_KEY) throw HttpError.notFound();
  const digest = (text: string) => createHash('sha256').update(text).digest();
  if (!timingSafeEqual(digest(req.get('x-admin-key') ?? ''), digest(env.ADMIN_KEY)))
    throw HttpError.forbidden();
  next();
};

export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.post('/recipes', async (req, res) => {
  res.status(201).json(await addRecipes(addRecipesSchema.parse(req.body)));
});

adminRouter.get('/prices', async (_req, res) => {
  res.json({
    hasToken: !!env.APIFY_TOKEN,
    monthUsd: await spentThisMonth(),
    monthlyLimitUsd: env.APIFY_MONTHLY_LIMIT_USD,
    refreshes: await prisma.priceRefresh.findMany({
      orderBy: { startedAt: 'desc' },
      take: 50,
      include: { runs: true },
    }),
  });
});

/** One area at a time, and only when its prices are older than two weeks. */
adminRouter.post('/prices/refresh', async (req, res) => {
  const { zone } = z
    .object({ zone: z.enum(ZONES.map((x) => x.id) as [string, ...string[]]) })
    .parse(req.body ?? {});
  if (!env.APIFY_TOKEN) throw new HttpError(409, 'NO_TOKEN', 'APIFY_TOKEN is not set');
  // Fetching takes minutes, so the answer does not wait for it.
  res.status(202).json(await ensurePrices(zoneById(zone)!, { retry: true }));
});
