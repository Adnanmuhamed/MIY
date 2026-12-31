import { Router } from 'express';
import {
  askChangeSchema,
  budgetSchema,
  chooseMealSchema,
  groceryPatchSchema,
  mealFlagSchema,
  moveMealSchema,
  nextWeekSchema,
} from '@miy/shared';
import { aiLimiter } from '../../middleware/rate-limit';
import { requireHousehold } from '../../middleware/require-household';
import * as plans from '../../services/plans';

export const plansRouter = Router();
plansRouter.use(requireHousehold);

plansRouter.get('/current', async (req, res) => {
  res.json(await plans.currentWeeks(req.householdId!));
});
plansRouter.post('/draft', aiLimiter, async (req, res) => {
  res.status(201).json(await plans.draftPlan(req.householdId!));
});
plansRouter.post('/next', aiLimiter, async (req, res) => {
  res.status(201).json(await plans.planNext(req.householdId!, nextWeekSchema.parse(req.body)));
});
plansRouter.post('/:id/budget', aiLimiter, async (req, res) => {
  res.json(
    await plans.setDraftBudget(
      req.householdId!,
      String(req.params.id),
      budgetSchema.parse(req.body).amount,
    ),
  );
});
plansRouter.post('/:id/reprice', async (req, res) => {
  res.json(await plans.repriceDraft(req.householdId!, String(req.params.id)));
});
plansRouter.post('/:id/accept', async (req, res) => {
  res.json(await plans.acceptPlan(req.householdId!, String(req.params.id)));
});
plansRouter.post('/:id/rebudget', aiLimiter, async (req, res) => {
  res.json(
    await plans.rebudget(
      req.householdId!,
      String(req.params.id),
      budgetSchema.parse(req.body).amount,
    ),
  );
});
plansRouter.post('/:id/undo', async (req, res) => {
  res.json(await plans.undo(req.householdId!, String(req.params.id)));
});
plansRouter.get('/:id/groceries', async (req, res) => {
  res.json(await plans.groceryView(req.householdId!, String(req.params.id)));
});
plansRouter.patch('/:id/groceries', async (req, res) => {
  res.json(
    await plans.patchGroceries(
      req.householdId!,
      String(req.params.id),
      groceryPatchSchema.parse(req.body),
    ),
  );
});
plansRouter.get('/:id/meals/:slot', async (req, res) => {
  res.json(
    await plans.recipeView(req.householdId!, String(req.params.id), String(req.params.slot)),
  );
});
plansRouter.patch('/:id/meals/:slot', async (req, res) => {
  res.json(
    await plans.setFlags(
      req.householdId!,
      String(req.params.id),
      String(req.params.slot),
      mealFlagSchema.parse(req.body),
    ),
  );
});
plansRouter.get('/:id/meals/:slot/options', async (req, res) => {
  res.json(
    await plans.mealOptions(req.householdId!, String(req.params.id), String(req.params.slot)),
  );
});
plansRouter.post('/:id/meals/:slot/choose', async (req, res) => {
  res.json(
    await plans.chooseMeal(
      req.householdId!,
      String(req.params.id),
      String(req.params.slot),
      chooseMealSchema.parse(req.body),
    ),
  );
});
plansRouter.post('/:id/meals/:slot/ask', aiLimiter, async (req, res) => {
  res.json(
    await plans.askForChange(
      req.householdId!,
      String(req.params.id),
      String(req.params.slot),
      askChangeSchema.parse(req.body).text,
    ),
  );
});
plansRouter.post('/:id/meals/:slot/skip', async (req, res) => {
  res.json(await plans.skipMeal(req.householdId!, String(req.params.id), String(req.params.slot)));
});
plansRouter.post('/:id/meals/:slot/move', async (req, res) => {
  res.json(
    await plans.moveMeal(
      req.householdId!,
      String(req.params.id),
      String(req.params.slot),
      moveMealSchema.parse(req.body).day,
    ),
  );
});
