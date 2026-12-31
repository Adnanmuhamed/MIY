import { readFileSync } from 'node:fs';
import type { Answers, Day, MealKind } from '@miy/shared';
import { INGREDIENTS } from '../data/ingredients';
import { buildDishes, type PlanInput } from '../src/domain/planner';
import { Shop } from '../src/domain/pricing';
import { buildProfile, pantrySet } from '../src/domain/profile';
import { recipeInputSchema, toRecipe } from '../src/domain/recipes';
import type { Catalogue, PriceTable, Slot } from '../src/domain/types';
import { MADE_UP_PRICES } from './made-up-prices';

export const catalogue: Catalogue = new Map(INGREDIENTS.map((i) => [i.key, i]));
export const inputs = (
  JSON.parse(readFileSync(new URL('../data/recipes.json', import.meta.url), 'utf8')) as unknown[]
).map((r) => recipeInputSchema.parse(r));
export const recipes = inputs.map((r) => toRecipe(r, catalogue));
export const recipe = (id: string) => recipes.find((r) => r.id === id)!;
export const prices: PriceTable = new Map(
  Object.entries(MADE_UP_PRICES).map(([key, packs]) => [
    key,
    packs.map(([grams, rupees]) => ({
      sku: `${key}-${grams}`,
      name: key,
      grams,
      price: rupees * 100,
    })),
  ]),
);

export const answers = (change: Partial<Answers> = {}): Answers => ({
  goals: ['save_money'],
  stores: ['blinkit'],
  people: 2,
  meals: ['lunch', 'dinner'],
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  diet: 'non_veg',
  vegDays: [],
  allergies: { items: [], otherText: '' },
  dislikes: [],
  cuisines: ['karnataka', 'north'],
  vibes: ['quick'],
  kitchen: ['gas', 'cooker', 'mixer', 'idli_steamer'],
  pantry: [],
  target: { mode: 'simple', calories: null },
  ...change,
});

export function slotsFor(a: Answers): Slot[] {
  return a.days.flatMap((day: Day, i) =>
    a.meals.map((meal: MealKind) => ({
      slot: `${day}-${meal}`,
      day,
      date: `2027-01-0${i + 1}`,
      meal,
      vegOnly: a.vegDays.includes(day),
    })),
  );
}
export function setup(a: Answers) {
  const profile = buildProfile(a, catalogue);
  const shop = new Shop(prices, catalogue, pantrySet(a, catalogue));
  const dishes = buildDishes(recipes, [], profile, a.people, a.vegDays.length > 0, catalogue, shop);
  const input: PlanInput = {
    slots: slotsFor(a),
    dishes,
    shop,
    taste: { answers: a },
    fixed: new Map(),
  };
  return { profile, shop, dishes, input };
}
