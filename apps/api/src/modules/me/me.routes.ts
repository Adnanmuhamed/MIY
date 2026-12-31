import { Router } from 'express';
import {
  answersSchema,
  locationSchema,
  understandSchema,
  type Answers,
  type LocationInput,
  type MeView,
  type SaveAnswersResult,
  type UnderstandInput,
} from '@miy/shared';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { Prisma } from '../../generated/prisma/client';
import { aiLimiter } from '../../middleware/rate-limit';
import { requireHousehold } from '../../middleware/require-household';
import { validateBody } from '../../middleware/validate';
import { nameOf } from '../../services/areas';
import { getBook } from '../../services/catalogue';
import { applyAnswers } from '../../services/plans';
import { touchPrices } from '../../services/refresh';
import { understand } from '../../services/understand';

export const meRouter = Router();
meRouter.use(requireHousehold);

meRouter.get('/', async (req, res) => {
  const home = await prisma.household.findUniqueOrThrow({
    where: { id: req.householdId! },
    include: { user: { select: { email: true, phone: true } } },
  });
  const body: MeView = {
    account: home.user,
    area:
      home.areaName && home.lat !== null && home.lng !== null
        ? { name: home.areaName, lat: home.lat, lng: home.lng }
        : null,
    answers: answersSchema.safeParse(home.answers).data ?? null,
  };
  res.json(body);
});

meRouter.put('/location', validateBody(locationSchema), async (req, res) => {
  const at = req.body as LocationInput;
  const { area } = nameOf(at);
  if (!area) throw new HttpError(422, 'OUTSIDE_BENGALURU', 'We only plan for Bengaluru right now');
  await prisma.household.update({
    where: { id: req.householdId! },
    data: { ...at, areaName: area.name },
  });
  // Their area's prices load while they answer the questions.
  await touchPrices(at);
  res.json(area);
});

meRouter.put('/answers', aiLimiter, validateBody(answersSchema), async (req, res) => {
  const id = req.householdId!;
  const answers = req.body as Answers;
  const home = await prisma.household.findUniqueOrThrow({ where: { id } });
  const previous = answersSchema.safeParse(home.answers).data;
  // The week first: if it cannot be changed, the old answers stay with it.
  const change = previous && home.lat !== null ? await applyAnswers(id, previous, answers) : null;
  await prisma.household.update({ where: { id }, data: { answers } });
  res.json({ change } satisfies SaveAnswersResult);
});

meRouter.post('/understand', aiLimiter, validateBody(understandSchema), async (req, res) => {
  const { catalogue } = await getBook();
  res.json(await understand(req.body as UnderstandInput, catalogue));
});

/** Start again: the answers and weeks are deleted. An account, if there is one, stays. */
meRouter.delete('/', async (req, res) => {
  const id = req.householdId!;
  const { userId } = await prisma.household.findUniqueOrThrow({ where: { id } });
  if (userId) {
    await prisma.household.update({
      where: { id },
      data: {
        plans: { deleteMany: {} },
        answers: Prisma.DbNull,
        lat: null,
        lng: null,
        areaName: null,
      },
    });
  } else await prisma.household.delete({ where: { id } });
  res.status(204).end();
});
