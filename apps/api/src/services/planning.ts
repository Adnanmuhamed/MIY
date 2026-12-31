import type { Answers } from '@miy/shared';
import { z } from 'zod';
import type { Zone } from '../config/zones';
import { acceptProposal, adaptRecipe, needKey } from '../domain/adapt';
import {
  buildDishes,
  fitsSlot,
  suit,
  type Dish,
  type Goal,
  type Picks,
  type PlanInput,
  type Taste,
} from '../domain/planner';
import { Shop } from '../domain/pricing';
import { buildProfile, pantrySet, plain, type Meanings } from '../domain/profile';
import { dietFor, ingredientProblems, recipeProblems } from '../domain/safety';
import type { Catalogue, Profile, Recipe, Slot } from '../domain/types';
import { Prisma } from '../generated/prisma/client';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { aiReady, askAi, cleanReason } from './ai';
import { getBook } from './catalogue';
import { getPrices, type ZonePrices } from './prices';
import { isLoading } from './refresh';
import { meaningsFor } from './understand';

export interface Kitchen {
  answers: Answers;
  recipes: Recipe[];
  catalogue: Catalogue;
  profile: Profile;
  /** Typed allergy words neither the rules nor AI could place. */
  unknownAllergies: string[];
  prices: ZonePrices & { loading: boolean };
  shop: Shop;
  dishes: Dish[];
  taste: Taste;
}

const proposalsSchema = z.object({
  recipes: z.array(
    z.object({
      id: z.string(),
      works: z.boolean(),
      name: z.string(),
      ingredients: z.array(z.object({ key: z.string(), quantity: z.string(), grams: z.number() })),
      steps: z.array(z.string()),
      activeMin: z.number(),
      equipment: z.array(z.string()),
    }),
  ),
});

export const catalogueText = (catalogue: Catalogue) =>
  `Ingredient keys and names:\n${[...catalogue.values()].map((i) => `${i.key}: ${i.label}`).join('\n')}`;
const recipeText = (r: Recipe) =>
  JSON.stringify({
    id: r.id,
    name: r.name,
    serves: r.serves,
    activeMin: r.activeMin,
    equipment: r.equipment,
    ingredients: r.ingredients.map((i) => ({ key: i.key, quantity: i.quantity, grams: i.grams })),
    steps: r.steps,
  });

interface Need {
  recipe: Recipe;
  key: string;
  avoid: string[];
  tools: string[];
  vegOnly: boolean;
}

/** Asks AI to mend recipes the rules could not. Every answer is checked, and the outcome is kept for others. */
async function mendWithAi(needs: Need[], profile: Profile, catalogue: Catalogue): Promise<void> {
  const answer = await askAi({
    task: 'mend recipes',
    schema: proposalsSchema,
    shared: catalogueText(catalogue),
    timeoutMs: 60_000,
    prompt: `Make these recipes fit a person by removing or swapping a few ingredients. Remove small things; swap main things for something that cooks well in the same dish. Set works to false, with empty lists, when the dish no longer makes sense without what must go.
Keep it the same dish with the same number of servings. Change only what is needed. Rewrite the steps so they mention exactly the ingredients in your list, and no others. Cook eggs until fully set. Do not add meat or fish. Give grams for every ingredient. Name the dish honestly.
Never use these ingredients: ${[...catalogue.keys()].filter((k) => needs.some((n) => ingredientProblems(k, profile, dietFor(profile.diet, n.vegOnly), catalogue).length)).join(', ') || 'none'}.
${needs.map((n) => `Must go from ${n.recipe.id}: ${[...n.avoid, ...n.tools.map((t) => `the tool "${t}"`)].join(', ')}\n${recipeText(n.recipe)}`).join('\n\n')}`,
  });
  if (!answer) return;
  for (const need of needs) {
    const proposal = answer.recipes.find((r) => r.id === need.recipe.id);
    if (!proposal) continue;
    const made = proposal.works ? acceptProposal(need.recipe, proposal, catalogue) : null;
    const good =
      made && !recipeProblems(made, profile, dietFor(profile.diet, need.vegOnly), catalogue).length;
    await saveVariant(need.recipe.id, need.key, good ? made : null);
  }
}

const saveVariant = (recipeId: string, key: string, recipe: Recipe | null) =>
  prisma.recipeVariant.upsert({
    where: { recipeId_needKey: { recipeId, needKey: key } },
    create: {
      recipeId,
      needKey: key,
      data: recipe ? (recipe as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
    },
    update: {},
  });

/** What a recipe's problems are, for a normal day and for a veg-only day. */
function needsOf(
  recipe: Recipe,
  profile: Profile,
  hasVegDays: boolean,
  catalogue: Catalogue,
): Need[] {
  return (hasVegDays ? [false, true] : [false]).flatMap((vegOnly) => {
    const problems = recipeProblems(recipe, profile, dietFor(profile.diet, vegOnly), catalogue);
    if (!problems.length) return [];
    return [
      {
        recipe,
        key: needKey(problems),
        avoid: [...new Set(problems.flatMap((p) => ('key' in p ? [p.key] : [])))],
        tools: problems.flatMap((p) => ('tool' in p ? [p.tool] : [])),
        vegOnly,
      },
    ];
  });
}

const soon = <T>(work: Promise<T>, ms: number) =>
  Promise.race([
    work.then(() => undefined),
    new Promise<void>((done) => setTimeout(done, ms).unref()),
  ]);

export async function setKitchen(options: {
  answers: Answers;
  zone: Zone;
  home?: string[];
  stock?: Record<string, number>;
  lessTime?: boolean;
  lastWeek?: Set<string>;
  /** Let AI mend recipes now. Reading a week never waits for that. */
  mend?: boolean;
}): Promise<Kitchen> {
  const { answers, zone } = options;
  const { catalogue, recipes } = await getBook();
  const [found, loading, meanings] = await Promise.all([
    getPrices(zone),
    isLoading(zone),
    meaningsFor(answers, catalogue),
  ]);
  const prices = { ...found, loading };
  const profile = buildProfile(answers, catalogue, meanings);
  const hasVegDays = answers.vegDays.length > 0;
  const needs = recipes.flatMap((r) => needsOf(r, profile, hasVegDays, catalogue));
  const where = { OR: needs.map((n) => ({ recipeId: n.recipe.id, needKey: n.key })) };
  let saved = needs.length ? await prisma.recipeVariant.findMany({ where }) : [];

  if (options.mend && aiReady()) {
    const open = needs.filter(
      (n) =>
        !saved.some((s) => s.recipeId === n.recipe.id && s.needKey === n.key) &&
        !adaptRecipe(n.recipe, profile, dietFor(profile.diet, n.vegOnly), catalogue),
    );
    if (open.length) {
      const groups: Need[][] = [];
      for (const need of open.slice(0, 18)) {
        const group = groups.find(
          (g) =>
            g.length < 3 &&
            g[0]!.vegOnly === need.vegOnly &&
            !g.some((x) => x.recipe.id === need.recipe.id),
        );
        if (group) group.push(need);
        else groups.push([need]);
      }
      const work = Promise.all(groups.map((g) => mendWithAi(g, profile, catalogue))).catch(
        (error) => logger.warn({ err: error }, 'Mending failed'),
      );
      // Whatever is not ready in time is saved for the next plan.
      await soon(work, 25_000);
      saved = await prisma.recipeVariant.findMany({ where });
    }
  }

  const home = pantrySet(answers, catalogue, meanings);
  options.home?.forEach((key) => home.add(key));
  const shop = new Shop(
    prices.table,
    catalogue,
    home,
    new Map(Object.entries(options.stock ?? {})),
  );
  const variants = saved.flatMap((s) => {
    const recipe = s.data as unknown as Recipe | null;
    // A saved recipe may hold an ingredient that was removed since.
    return recipe && recipe.ingredients.every((i) => catalogue.has(i.key)) ? [recipe] : [];
  });
  return {
    answers,
    recipes,
    catalogue,
    profile,
    unknownAllergies: profile.unknownAllergies.filter(
      (w) => !meanings.get(`allergies:${w}`)?.length,
    ),
    prices,
    shop,
    dishes: buildDishes(recipes, variants, profile, answers.people, hasVegDays, catalogue, shop),
    taste: {
      answers: withCuisines(answers, meanings),
      lessTime: options.lessTime,
      lastWeek: options.lastWeek,
    },
  };
}

const withCuisines = (answers: Answers, meanings: Meanings): Answers => ({
  ...answers,
  cuisines: [
    ...new Set(
      answers.cuisines.flatMap((c) => [c, ...(meanings.get(`cuisines:${plain(c)}`) ?? [])]),
    ),
  ],
});

/** Keeps changed recipes that made it into a week, so others with the same needs get them too. */
export async function keepVariants(picks: Picks, kitchen: Kitchen) {
  for (const dish of picks.values()) {
    if (!dish?.recipe.variantKey || dish.recipe.variantKey.startsWith('ai:')) continue;
    const book = kitchen.recipes.find((r) => r.id === dish.recipe.id);
    if (!book) continue;
    for (const need of needsOf(
      book,
      kitchen.profile,
      kitchen.answers.vegDays.length > 0,
      kitchen.catalogue,
    )) {
      if (
        !recipeProblems(
          dish.recipe,
          kitchen.profile,
          dietFor(kitchen.profile.diet, need.vegOnly),
          kitchen.catalogue,
        ).length
      ) {
        await saveVariant(book.id, need.key, dish.recipe);
      }
    }
  }
}

/** Short codes for the dishes in a question to the AI. Our own ids are long and easy to copy wrongly. */
export function coded(dishes: Dish[]) {
  const byCode = new Map<string, Dish>(dishes.map((dish, i) => [`D${i + 1}`, dish]));
  return {
    list: [...byCode],
    find: (answer: string | null) => {
      const code = answer?.trim() ?? '';
      return byCode.get(code.toUpperCase()) ?? dishes.find((d) => d.id === code);
    },
  };
}
export const dishCode = z.string().describe('The code in front of the dish in the list, like D7');

const weekSchema = z.object({
  meals: z.array(z.object({ slot: z.string(), dish: dishCode, reason: z.string() })),
});

/** AI chooses the week from dishes that already passed every rule. Null when it is not available. */
export async function weekFromAi(
  input: PlanInput,
  kitchen: Kitchen,
  change?: { from: Picks; budget: number; now: number },
): Promise<{ picks: Picks; reasons: Map<string, string> } | null> {
  if (!aiReady()) return null;
  const { answers } = kitchen;
  const open = input.slots.filter((s) => !input.fixed.has(s.slot));
  const list = new Map<string, Dish>();
  for (const meal of new Set(open.map((s) => s.meal))) {
    for (const vegOnly of [false, true]) {
      const slot = open.find((s) => s.meal === meal && s.vegOnly === vegOnly);
      if (!slot) continue;
      input.dishes
        .filter((d) => fitsSlot(d, slot))
        .map((d) => ({ d, score: suit(d, slot, input.taste).score }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 22)
        .forEach(({ d }) => list.set(d.id, d));
    }
  }
  if (change) for (const dish of change.from.values()) if (dish) list.set(dish.id, dish);
  const cost = (d: Dish) =>
    Math.round(
      [...d.needs].reduce((sum, [key, grams]) => {
        const pack = kitchen.shop.has(key) ? undefined : kitchen.prices.table.get(key)?.[0];
        return sum + (pack ? (pack.price * grams) / pack.grams : 0);
      }, 0) / 100,
    );
  const dishes = coded([...list.values()]);
  const codeOf = (dish?: Dish | null) => dishes.list.find(([, d]) => d.id === dish?.id)?.[0];
  const { goals } = answers;
  const rest = answers;
  const answer = await askAi({
    task: change ? 'change week' : 'plan week',
    schema: weekSchema,
    prompt: `Choose one dish for every meal slot.
The person's answers: goals ${goals.join(', ')}; people ${rest.people}; diet ${rest.diet}; favourite food ${rest.cuisines.map((c) => (CUISINE_SAFE.test(c) ? c : JSON.stringify(c))).join(', ')}; food vibe ${rest.vibes.join(', ')}; daily calories ${rest.target.calories ?? 'not set'}${rest.target.split ? `; protein/carbs/fat ${rest.target.split.protein}/${rest.target.split.carbs}/${rest.target.split.fat}%` : ''}${input.taste.lessTime ? '; less time than usual this week' : ''}.
${change ? `The week must go from about Rs ${Math.round(change.now / 100)} to at most Rs ${Math.round(change.budget / 100)}. Change as few meals as you can. First choose another version of the same dish (the same recipe number). Only then choose a different dish.` : 'Suit the favourite food, vibe and goals. Keep the week varied: do not repeat a dish unless they like to cook once and eat twice, and vary the main ingredient. Dishes that share ingredients keep the shopping small.'}
Give each meal a short reason, under 12 words, in plain words, about this person's answers. Do not mention allergies, health claims or prices.

Slots (only use a dish listed for that slot's group):
${open.map((s) => `${s.slot}: ${s.meal}${s.vegOnly ? ', veg-only day' : ''}${change ? `, now ${codeOf(change.from.get(s.slot)) ?? 'empty'}` : ''}`).join('\n')}

Answer with each dish's code, never its name.
Dishes (code${change ? ' | recipe number' : ''} | name | fits | kcal | protein g | minutes | about Rs in ingredients | cuisine):
${dishes.list.map(([code, d]) => `${code}${change ? ` | ${d.recipe.id}` : ''} | ${d.recipe.name} | ${[...new Set(open.filter((s) => fitsSlot(d, s)).map((s) => s.meal))].join('/')}${d.veg ? ', veg-only days too' : ''} | ${d.recipe.kcal} | ${d.recipe.protein} | ${d.minutes} | ${cost(d)} | ${d.recipe.cuisine}`).join('\n')}`,
  });
  if (!answer) return null;
  const picks: Picks = new Map();
  const reasons = new Map<string, string>();
  for (const meal of answer.meals) {
    const slot = open.find((s) => s.slot === meal.slot);
    const dish = dishes.find(meal.dish);
    if (!slot || !dish || !fitsSlot(dish, slot)) continue;
    picks.set(slot.slot, dish);
    const reason = cleanReason(meal.reason);
    if (reason) reasons.set(slot.slot, reason);
  }
  return picks.size >= open.length / 2 ? { picks, reasons } : null;
}
const CUISINE_SAFE = /^[a-z_]+$/;

export const reasonFor = (
  dish: Dish,
  slot: Slot,
  taste: Taste,
  ai?: { picks: Picks; reasons: Map<string, string> } | null,
) =>
  (ai?.picks.get(slot.slot)?.id === dish.id && ai.reasons.get(slot.slot)) ||
  suit(dish, slot, taste).reason;

/** AI's week is the starting point; the planner only moves away from it to fill gaps or save real money. */
export const startFrom = (goal: Goal, ai: { picks: Picks } | null): Goal =>
  ai ? { ...goal, from: ai.picks } : goal;
