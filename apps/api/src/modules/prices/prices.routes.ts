import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { priceLimiter } from '../../middleware/rate-limit';
import { requireHousehold } from '../../middleware/require-household';
import { pricesFor } from '../../services/refresh';

export const pricesRouter = Router();
pricesRouter.use(requireHousehold);

/** Question 15 asks this until the prices near the person are ready. */
pricesRouter.post('/check', priceLimiter, async (req, res) => {
  const { retry } = z.object({ retry: z.boolean().default(false) }).parse(req.body ?? {});
  const home = await prisma.household.findUniqueOrThrow({ where: { id: req.householdId! } });
  if (home.lat === null || home.lng === null)
    throw new HttpError(409, 'LOCATION_NEEDED', 'Choose your location first');
  res.json(await pricesFor({ lat: home.lat, lng: home.lng }, { retry }));
});
