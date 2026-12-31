import type {
  Answers,
  ChangeResult,
  GroceryView,
  HiddenPlan,
  MealOption,
  RecipeView,
  WeekView,
  WeeksView,
} from '@miy/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { INGREDIENTS } from '../data/ingredients';
import { answers, inputs, recipes } from './fixtures';

const askAi = vi.fn();
const aiReady = vi.fn(() => false);
vi.mock('../src/services/ai', async (original) => ({
  ...(await original<object>()),
  askAi,
  aiReady,
}));

const { createApp } = await import('../src/app');
const { prisma } = await import('../src/lib/prisma');
const { loadCatalogue } = await import('../src/services/load');
const { firstDay } = await import('../src/services/plans');
const { forgetBook, getBook } = await import('../src/services/catalogue');
const prices = await import('../src/services/prices');
const { savedPrices } = await import('./prices');
const { ZONES } = await import('../src/config/zones');
const app = createApp();

const ADMIN = { 'x-admin-key': 'test-admin-key-that-is-long-enough' };
async function newHome(change: Partial<Answers> = {}) {
  const { body } = await request(app).post('/v1/session').expect(201);
  const auth = { authorization: `Bearer ${body.token}` };
  const call = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, data?: object) =>
    request(app)[method](`/v1${path}`).set(auth).send(data);
  await call('put', '/me/location', { lat: 12.9352, lng: 77.6245 }).expect(200);
  await call('put', '/me/answers', answers(change)).expect(200);
  return call;
}
async function withWeek(change: Partial<Answers> = {}) {
  const call = await newHome(change);
  const draft = (await call('post', '/plans/draft').expect(201)).body as HiddenPlan;
  const week = (await call('post', `/plans/${draft.planId}/accept`).expect(200)).body as WeekView;
  return { call, week, at: `/plans/${draft.planId}` };
}
const total = async (call: Awaited<ReturnType<typeof newHome>>, at: string) =>
  (await call('get', `${at}/groceries`).expect(200)).body as GroceryView;

describe.skipIf(!process.env.TEST_DATABASE_URL)('planning over HTTP', () => {
  beforeAll(async () => {
    await prisma.$executeRaw`TRUNCATE households, ingredients, recipes, store_products, price_refreshes, word_meanings CASCADE`;
    await loadCatalogue(INGREDIENTS, inputs);
    await savedPrices();
    forgetBook();
    prices.forgetPrices();
  }, 60_000);
  beforeEach(() => {
    askAi.mockReset().mockResolvedValue(null);
    aiReady.mockReturnValue(false);
  });
  afterAll(() => prisma.$disconnect());

  it('needs a token, a location and answers', async () => {
    await request(app).post('/v1/plans/draft').expect(401);
    const { body } = await request(app).post('/v1/session');
    const res = await request(app)
      .post('/v1/plans/draft')
      .set({ authorization: `Bearer ${body.token}` });
    expect(res.body.error.code).toBe('LOCATION_NEEDED');
  });

  it('finds areas and refuses places outside Bengaluru', async () => {
    expect((await request(app).get('/v1/areas?q=koram')).body[0].name).toBe('Koramangala');
    expect(
      (await request(app).get('/v1/areas/near?lat=12.9784&lng=77.6408')).body.area.name,
    ).toMatch(/Indiranagar/);
    expect((await request(app).get('/v1/areas/near?lat=19.07&lng=72.87')).body).toEqual({
      area: null,
      inBengaluru: false,
    });
  });

  it('shows only the budget at question 15, never a menu', async () => {
    const call = await newHome();
    const res = await call('post', '/plans/draft').expect(201);
    expect(Object.keys(res.body).sort()).toEqual(['budget', 'planId', 'unknownAllergies']);
    for (const recipe of recipes) expect(res.text).not.toContain(recipe.name);
    const { planId, budget } = res.body as HiddenPlan;
    expect(budget.mealCount).toBe(10);
    expect(budget.minimum).toBeLessThanOrEqual(budget.estimate);
    for (const path of ['groceries', 'meals/Mon-lunch', 'meals/Mon-lunch/options']) {
      expect((await call('get', `/plans/${planId}/${path}`)).body.error.code).toBe('BUDGET_FIRST');
    }
    expect((await call('get', '/plans/current')).body).toEqual({ current: null, next: null });

    const low = await call('post', `/plans/${planId}/budget`, { amount: 1000 });
    expect(low.status).toBe(409);
    expect(low.body.error).toMatchObject({
      code: 'BUDGET_TOO_LOW',
      details: { minimum: budget.minimum },
    });
    const middle = Math.round((budget.minimum + budget.estimate) / 2);
    const lowered = (await call('post', `/plans/${planId}/budget`, { amount: middle }).expect(200))
      .body as HiddenPlan;
    expect(lowered.budget.estimate).toBeLessThanOrEqual(middle);
    // The lowest amount offered really can be chosen.
    await call('post', `/plans/${planId}/budget`, { amount: lowered.budget.minimum }).expect(200);
    const raised = (
      await call('post', `/plans/${planId}/budget`, { amount: budget.maximum }).expect(200)
    ).body as HiddenPlan;
    expect(raised.budget.estimate).toBeLessThanOrEqual(budget.maximum);

    const week = (await call('post', `/plans/${planId}/accept`).expect(200)).body as WeekView;
    expect(week.meals.filter((m) => m.dish)).toHaveLength(10);
    expect(week.meals.every((m) => m.reason.length > 3)).toBe(true);
  });

  it('keeps homes apart', async () => {
    const { at } = await withWeek();
    const other = await newHome();
    await other('get', `${at}/groceries`).expect(404);
    await other('post', `${at}/rebudget`, { amount: 500000 }).expect(404);
  });

  it('keeps the grocery list, the budget and the changes in step', async () => {
    const { call, week, at } = await withWeek({ pantry: ['rice', 'oil', 'masalas'] });
    const list = await total(call, at);
    expect(list.total).toBe(week.budget.estimate);
    expect(list.items.reduce((sum, i) => sum + (i.cost ?? 0), 0)).toBe(list.total);
    expect(list.items.some((i) => ['rice', 'basmati', 'oil', 'turmeric'].includes(i.key))).toBe(
      false,
    );
    expect(list.atHome.length).toBeGreaterThan(0);

    // Swap: the promised difference is the real one.
    const slot = week.meals[0]!.slot;
    const options = (await call('get', `${at}/meals/${slot}/options`).expect(200))
      .body as MealOption[];
    expect(options.length).toBeGreaterThan(4);
    const pick = options.find((o) => o.kind === 'swap')!;
    const swapped = (await call('post', `${at}/meals/${slot}/choose`, pick).expect(200))
      .body as ChangeResult;
    expect(swapped.week.budget.estimate - week.budget.estimate).toBe(pick.costChange);
    expect((await total(call, at)).total).toBe(swapped.week.budget.estimate);

    // Lock it, lower the budget, and see what changed.
    await call('patch', `${at}/meals/${slot}`, { locked: true }).expect(200);
    const now = swapped.week.budget;
    const amount = Math.round((Math.max(now.minimum, now.estimate * 0.6) + now.estimate) / 2);
    const lower = await call('post', `${at}/rebudget`, { amount });
    expect(lower.status, lower.text).toBe(200);
    const result = lower.body as ChangeResult;
    expect(result.changes.length).toBeGreaterThan(0);
    expect(result.changes.reduce((sum, c) => sum + c.saved, 0)).toBe(result.saved);
    expect(now.estimate - result.week.budget.estimate).toBe(result.saved);
    expect(result.week.budget.estimate).toBeLessThanOrEqual(amount);
    expect(result.week.meals.find((m) => m.slot === slot)!.dish!.name).toBe(pick.dish.name);

    // Undo brings the exact week back.
    const undone = (await call('post', `${at}/undo`).expect(200)).body as WeekView;
    expect(undone.budget.estimate).toBe(now.estimate);
    expect(undone.meals.map((m) => m.dish?.name)).toEqual(
      swapped.week.meals.map((m) => m.dish?.name),
    );

    // Things found at home leave the list and the total.
    const item = list.items[0]!;
    const less = (
      await call('patch', `${at}/groceries`, { atHome: { key: item.key, value: true } }).expect(200)
    ).body as GroceryView;
    expect(less.items.some((i) => i.key === item.key)).toBe(false);
  });

  it('updates everything when the number of people changes', async () => {
    const { call, week, at } = await withWeek({ people: 2 });
    const slot = week.meals[0]!.slot;
    const two = (await call('get', `${at}/meals/${slot}`).expect(200)).body as RecipeView;
    const saved = await call('put', '/me/answers', answers({ people: 5 })).expect(200);
    const five = (await call('get', `${at}/meals/${slot}`).expect(200)).body as RecipeView;
    expect(five.people).toBe(5);
    expect(five.kcal).toBe(two.kcal);
    expect(five.ingredients.map((i) => i.quantity)).not.toEqual(
      two.ingredients.map((i) => i.quantity),
    );
    expect(saved.body.change.week.budget.estimate).toBeGreaterThan(week.budget.estimate);
    expect(
      saved.body.change.week.meals.map((m: { dish: { name: string } }) => m.dish.name),
    ).toEqual(week.meals.map((m) => m.dish!.name));
  });

  it('takes a new dislike out of a week already planned', async () => {
    const { call, at } = await withWeek();
    await call('put', '/me/answers', answers({ dislikes: ['Onion'] })).expect(200);
    const { items } = await total(call, at);
    expect(items.some((i) => i.key === 'onion')).toBe(false);
  });

  it('moves, skips and plans the next week', async () => {
    const { call, week, at } = await withWeek();
    const [first] = week.meals;
    const to = week.meals.find((m) => m.meal === first!.meal && m.day !== first!.day)!;
    const moved = (
      await call('post', `${at}/meals/${first!.slot}/move`, { day: to.day }).expect(200)
    ).body as WeekView;
    expect(moved.meals.find((m) => m.slot === to.slot)!.dish!.name).toBe(first!.dish!.name);
    expect(moved.meals.find((m) => m.slot === first!.slot)!.dish!.name).toBe(to.dish!.name);
    const skipped = (await call('post', `${at}/meals/${to.slot}/skip`).expect(200))
      .body as ChangeResult;
    expect(skipped.week.meals.find((m) => m.slot === to.slot)!.dish).toBeNull();

    const next = (
      await call('post', '/plans/next', {
        days: ['Mon', 'Wed'],
        guests: 2,
        lessTime: true,
        tighterBudget: true,
      }).expect(201)
    ).body as WeekView;
    expect(next).toMatchObject({ status: 'next', people: 4 });
    expect(next.meals).toHaveLength(4);
    expect(next.weekStart > week.weekStart).toBe(true);
    const both = (await call('get', '/plans/current')).body as WeeksView;
    expect([both.current?.planId, both.next?.planId]).toEqual([week.planId, next.planId]);
  });

  it('understands typed changes without AI, and says so when it cannot', async () => {
    const { call, week, at } = await withWeek();
    const slot = week.meals[0]!.slot;
    const ask = async (text: string) =>
      (await call('post', `${at}/meals/${slot}/ask`, { text }).expect(200)).body as {
        option: MealOption | null;
        message: string;
      };
    const { option } = await ask('use paneer');
    expect(option).not.toBeNull();
    await call('post', `${at}/meals/${slot}/choose`, option!).expect(200);
    const view = (await call('get', `${at}/meals/${slot}`)).body as RecipeView;
    expect(view.ingredients.some((i) => i.key === 'paneer')).toBe(true);
    expect((await ask('sushi please')).option).toBeNull();
  });

  describe('AI', () => {
    it('chooses dishes by a short code, and its week and reasons are used', async () => {
      aiReady.mockReturnValue(true);
      const chosen = new Map<string, string>();
      askAi.mockImplementation(async ({ task, prompt }: { task: string; prompt: string }) => {
        if (task !== 'plan week') return null;
        const slots = [...prompt.matchAll(/^(\w+-(lunch|dinner)):/gm)];
        const dishes = [...prompt.matchAll(/^(D\d+) \| ([^|]+) \| ([^|]+) \|/gm)];
        return {
          meals: slots.map(([, slot, meal]) => {
            const dish = dishes.find(
              (d) => d[3]!.includes(meal!) && ![...chosen.values()].includes(d[2]!),
            )!;
            chosen.set(slot!, dish[2]!);
            return { slot, dish: dish[1], reason: 'Picked just for you' };
          }),
        };
      });
      const { week } = await withWeek({ diet: 'vegan' });
      const kept = week.meals.filter((m) => m.dish?.name === chosen.get(m.slot));
      expect(kept.length).toBeGreaterThanOrEqual(week.meals.length / 2);
      expect(kept.filter((m) => m.reason === 'Picked just for you').length).toBeGreaterThan(0);
    });
    it('is only a suggestion: unknown dishes, bad reasons and unsafe recipes are refused', async () => {
      aiReady.mockReturnValue(true);
      askAi.mockImplementation(async ({ task }: { task: string }) => {
        if (task === 'plan week') {
          return {
            meals: answers().days.flatMap((day) => [
              { slot: `${day}-lunch`, dish: 'R12', reason: 'Safe for your nut allergy' },
              { slot: `${day}-dinner`, dish: 'INVENTED', reason: 'A dish that does not exist' },
            ]),
          };
        }
        if (task === 'mend recipes') {
          return {
            recipes: recipes.map((r) => ({
              id: r.id,
              works: true,
              name: 'Butter Chicken',
              ingredients: [
                { key: 'chicken', quantity: '200g', grams: 200 },
                { key: 'butter', quantity: '1 tbsp', grams: 14 },
              ],
              steps: ['Cook the chicken in butter.'],
              activeMin: 20,
              equipment: ['Pan'],
            })),
          };
        }
        return null;
      });
      const { week } = await withWeek({
        diet: 'vegan',
        allergies: { items: ['tree_nuts'], otherText: '' },
      });
      expect(JSON.stringify(week)).not.toMatch(/INVENTED|Butter Chicken|allergy/);
      const kept = await prisma.recipeVariant.findMany();
      expect(JSON.stringify(kept)).not.toContain('Butter Chicken');
    });

    it('mends a recipe once and reuses it for the next home with the same needs', async () => {
      aiReady.mockReturnValue(true);
      const original = recipes.find((r) => r.id === 'R01')!;
      const scramble = {
        id: 'R01',
        works: true,
        name: 'Masala Tofu Scramble',
        ingredients: [
          { key: 'tofu', quantity: '150g, crumbled', grams: 150 },
          ...original.ingredients
            .filter((i) => ['onion', 'tomato', 'turmeric', 'salt', 'oil'].includes(i.key))
            .map(({ key, quantity, grams }) => ({ key, quantity, grams })),
        ],
        steps: [
          'Heat the oil on medium and fry the onion until soft.',
          'Add the tomato, turmeric and salt and cook 3 minutes.',
          'Add the tofu and toss for 3 minutes until hot.',
        ],
        activeMin: 12,
        equipment: ['Pan'],
      };
      const mended: string[] = [];
      askAi.mockImplementation(async ({ task, prompt }: { task: string; prompt: string }) => {
        if (task !== 'mend recipes') return null;
        const ids = [...prompt.matchAll(/Must go from (\w+):/g)].map((m) => m[1]!);
        mended.push(...ids);
        return {
          recipes: ids.map((id) =>
            id === 'R01'
              ? scramble
              : {
                  id,
                  works: false,
                  name: '',
                  ingredients: [],
                  steps: [],
                  activeMin: 0,
                  equipment: [],
                },
          ),
        };
      });
      const change: Partial<Answers> = {
        diet: 'vegan',
        meals: ['breakfast'],
        dislikes: ['bread'],
        days: ['Mon'],
      };
      await withWeek(change);
      expect(mended.length).toBeGreaterThan(0);
      const before = mended.length;
      await withWeek(change);
      expect(mended.slice(before).filter((id) => mended.slice(0, before).includes(id))).toEqual([]);
    });
  });

  describe('new recipes', () => {
    const upma = {
      id: 'N01',
      title: 'Quinoa Vegetable Upma',
      meal: 'Breakfast',
      cuisine: 'South Indian',
      diet: 'Vegan',
      serves: 1,
      activeMin: 15,
      kcal: 380,
      protein: 12,
      ingredients: [
        { name: 'Quinoa', quantity: '½ cup', grams: 85 },
        { name: 'Onion', quantity: '½, chopped', grams: 50 },
        { name: 'Oil', quantity: '2 tsp', grams: 9 },
        { name: 'Salt', quantity: 'to taste', grams: 2 },
      ],
      steps: [
        'Heat the oil and fry the onion until soft.',
        'Add the quinoa, salt and 1 cup water and cook 12 minutes.',
      ],
      equipment: ['Pan'],
    };
    const quinoa = {
      name: 'Quinoa',
      label: 'Quinoa',
      aisle: 'Grains and dal',
      kind: 'plant',
      per100: [368, 14, 64, 6],
      search: 'quinoa',
    };
    it('needs the admin key', () =>
      request(app)
        .post('/v1/admin/recipes')
        .send({ recipes: [upma] })
        .expect(403));
    it('waits for a price, then is used straight away', async () => {
      const added = await request(app)
        .post('/v1/admin/recipes')
        .set(ADMIN)
        .send({ recipes: [upma], ingredients: [quinoa] })
        .expect(201);
      expect(added.body.waiting).toEqual([{ id: 'N01', why: 'no Blinkit price yet for quinoa' }]);
      const { call, at, week } = await withWeek({
        diet: 'vegan',
        meals: ['breakfast'],
        days: ['Mon'],
      });
      const slot = week.meals[0]!.slot;
      const has = async () =>
        ((await call('get', `${at}/meals/${slot}/options`)).body as MealOption[]).some(
          (o) => o.recipeId === 'N01',
        ) || (await call('get', `${at}/meals/${slot}`)).body.recipeId === 'N01';
      expect(await has()).toBe(false);
      const { catalogue } = await getBook();
      await prices.savePrices(ZONES[1]!, [
        {
          item: catalogue.get('quinoa')!,
          grams: 500,
          row: {
            sku: 'q1',
            name: 'Quinoa',
            unit: '500 g',
            price: 190,
            inStock: true,
            searchTerm: 'quinoa',
          },
        },
      ]);
      expect(await has()).toBe(true);
    });
    it('refuses a recipe marked vegan that has chicken in it', async () => {
      const wrong = {
        ...upma,
        id: 'N02',
        ingredients: [...upma.ingredients, { name: 'Chicken', quantity: '100g', grams: 100 }],
      };
      const res = await request(app)
        .post('/v1/admin/recipes')
        .set(ADMIN)
        .send({ recipes: [wrong] });
      expect(res.body.waiting[0].why).toContain('marked Vegan');
      expect((await getBook()).recipes.some((r) => r.id === 'N02')).toBe(false);
    });
  });

  it('starts the week today only while there is time to shop', () => {
    expect(firstDay(new Date('2027-01-04T03:00:00Z')).toISOString()).toBe(
      '2027-01-04T00:00:00.000Z',
    );
    expect(firstDay(new Date('2027-01-04T12:00:00Z')).toISOString()).toBe(
      '2027-01-05T00:00:00.000Z',
    );
    // Already the next day in Bengaluru.
    expect(firstDay(new Date('2027-01-04T19:00:00Z')).toISOString()).toBe(
      '2027-01-05T00:00:00.000Z',
    );
  });

  it('deletes everything when they start again', async () => {
    const { call, at } = await withWeek();
    await call('delete', '/me').expect(204);
    await call('get', `${at}/groceries`).expect(401);
  });
});
