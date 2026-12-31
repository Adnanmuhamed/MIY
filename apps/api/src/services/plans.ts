import { randomUUID } from 'node:crypto';
import {
  DAYS,
  MEALS,
  answersSchema,
  type Answers,
  type BudgetView,
  type ChangeResult,
  type Day,
  type DishSummary,
  type GroceryItem,
  type GroceryView,
  type HiddenPlan,
  type MealChange,
  type MealKind,
  type MealOption,
  type NextWeekInput,
  type PriceChange,
  type RecipeView,
  type WeekView,
} from '@miy/shared';
import { z } from 'zod';
import { nearestZone } from '../config/zones';
import { acceptProposal, applyChanges, canRemove } from '../domain/adapt';
import {
  cheapestWeek,
  dishId,
  firstWeek,
  fitBudget,
  fitsSlot,
  picksCost,
  planWeek,
  suit,
  toDish,
  type Dish,
  type Picks,
  type PlanInput,
} from '../domain/planner';
import { findIngredients, splitWords } from '../domain/profile';
import { scaleIngredient, showGrams, showNumber } from '../domain/quantity';
import { allergenLines, dietFor, recipeProblems } from '../domain/safety';
import { scaleSteps } from '../domain/steps';
import type { Recipe, Slot } from '../domain/types';
import type { Household, Prisma, WeekPlan } from '../generated/prisma/client';
import { HttpError } from '../lib/http-error';
import { prisma } from '../lib/prisma';
import { askAi, cleanReason, typed } from './ai';
import {
  coded,
  dishCode,
  catalogueText,
  keepVariants,
  reasonFor,
  setKitchen,
  startFrom,
  weekFromAi,
  type Kitchen,
} from './planning';
import { touchPrices } from './refresh';

interface StoredMeal {
  slot: string;
  day: Day;
  date: string;
  meal: MealKind;
  vegOnly: boolean;
  /** The recipe as planned, at the book's servings. Scaled when it is shown. */
  recipe: Recipe | null;
  reason: string;
  locked: boolean;
  cooked: boolean;
  skipped: boolean;
}
interface Grocery {
  got: string[];
  home: string[];
  own: { id: string; text: string; got: boolean }[];
}
interface Past {
  meals: StoredMeal[];
  answers: Answers;
  budget: number;
  minimum: number;
  maximum: number;
}
/** The prices a week was last shown with, and what it cost with them. */
interface Priced {
  key?: string;
  estimate?: number;
  /** The area they came from, when it was not this one */
  from?: string | null;
  revision?: number;
  change?: PriceChange & { until: number };
}
type Home = Household & { lat: number; lng: number; areaName: string };

const DAY_MS = 86_400_000;
const json = (value: unknown) => value as Prisma.InputJsonValue;
const rupeeUp = (paise: number) => Math.ceil(paise / 1000) * 1000;

const answersOf = (plan: WeekPlan) => plan.answers as unknown as Answers;
const mealsOf = (plan: WeekPlan) => plan.meals as unknown as StoredMeal[];
const pastOf = (plan: WeekPlan) => plan.history as unknown as Past[];
const groceryOf = (plan: WeekPlan): Grocery => ({
  got: [],
  home: [],
  own: [],
  ...(plan.grocery as object),
});

/** Today in Bengaluru, as a UTC midnight. */
export function today(now = new Date()): Date {
  const ist = new Date(now.getTime() + 330 * 60_000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
}
/** The week starts today, or tomorrow once it is too late to shop for today. */
export function firstDay(now = new Date()): Date {
  const hour = new Date(now.getTime() + 330 * 60_000).getUTCHours();
  return new Date(today(now).getTime() + (hour >= 11 ? DAY_MS : 0));
}
export function slotsFor(
  answers: Pick<Answers, 'days' | 'meals' | 'vegDays'>,
  start: Date,
): Slot[] {
  return Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * DAY_MS)).flatMap(
    (date) => {
      const day = DAYS[(date.getUTCDay() + 6) % 7]!;
      if (!answers.days.includes(day)) return [];
      return MEALS.filter((m) => answers.meals.includes(m)).map((meal) => ({
        slot: `${day}-${meal}`,
        day,
        date: date.toISOString().slice(0, 10),
        meal,
        vegOnly: answers.vegDays.includes(day),
      }));
    },
  );
}

async function homeOf(householdId: string): Promise<Home> {
  const home = await prisma.household.findUniqueOrThrow({ where: { id: householdId } });
  if (home.lat === null || home.lng === null)
    throw new HttpError(409, 'LOCATION_NEEDED', 'Choose your location first');
  return home as Home;
}
async function planOf(householdId: string, id: string): Promise<WeekPlan> {
  // The household is part of the search, so nobody can open another home's plan.
  const plan = z.uuid().safeParse(id).success
    ? await prisma.weekPlan.findFirst({ where: { id, householdId } })
    : null;
  if (!plan) throw HttpError.notFound('This week was not found');
  return plan;
}
/** After question 15 only. A draft never shows its menu. */
async function openPlan(householdId: string, id: string) {
  const plan = await planOf(householdId, id);
  if (plan.status === 'draft')
    throw new HttpError(409, 'BUDGET_FIRST', 'Accept your budget to see the menu');
  return plan;
}
async function save(
  plan: WeekPlan,
  data: Prisma.WeekPlanUpdateManyMutationInput,
): Promise<WeekPlan> {
  const done = await prisma.weekPlan.updateMany({
    where: { id: plan.id, revision: plan.revision },
    data: { ...data, revision: plan.revision + 1 },
  });
  if (!done.count)
    throw new HttpError(409, 'CHANGED_ELSEWHERE', 'Your week just changed. Please try again.');
  return prisma.weekPlan.findUniqueOrThrow({ where: { id: plan.id } });
}
const remember = (plan: WeekPlan) =>
  json(
    [
      {
        meals: mealsOf(plan),
        answers: answersOf(plan),
        budget: plan.budget,
        minimum: plan.minimum,
        maximum: plan.maximum,
      } satisfies Past,
      ...pastOf(plan),
    ].slice(0, 5),
  );

const kitchenFor = (
  home: Home,
  plan: Pick<WeekPlan, 'answers' | 'stock' | 'grocery'>,
  more: { mend?: boolean } = {},
) =>
  setKitchen({
    answers: plan.answers as unknown as Answers,
    zone: nearestZone(home),
    home: groceryOf(plan as WeekPlan).home,
    stock: plan.stock as Record<string, number>,
    ...more,
  });

function picksOf(meals: StoredMeal[], kitchen: Kitchen): Picks {
  return new Map(
    meals.map((m) => [
      m.slot,
      m.recipe
        ? toDish(m.recipe, kitchen.answers.people, kitchen.profile, kitchen.catalogue)
        : null,
    ]),
  );
}
const fixedOf = (meals: StoredMeal[], picks: Picks): Picks =>
  new Map(
    meals
      .filter((m) => m.locked || m.cooked || m.skipped)
      .map((m) => [m.slot, picks.get(m.slot) ?? null]),
  );
/** Meals already in the week can be kept even if the list of dishes has moved on since. */
function inputFor(
  slots: Slot[],
  kitchen: Kitchen,
  fixed: Picks,
  now: Picks = new Map(),
): PlanInput {
  const dishes = new Map(kitchen.dishes.map((d) => [d.id, d]));
  for (const slot of slots) {
    const dish = now.get(slot.slot);
    if (
      dish &&
      !recipeProblems(
        dish.recipe,
        kitchen.profile,
        dietFor(kitchen.profile.diet, slot.vegOnly),
        kitchen.catalogue,
      ).length
    )
      dishes.set(dish.id, dish);
  }
  return { slots, dishes: [...dishes.values()], shop: kitchen.shop, taste: kitchen.taste, fixed };
}

/** Lowest and highest useful budgets for these slots. */
function bounds(input: PlanInput, picks: Picks, cost: number) {
  const lowest = Math.min(cost, cheapestWeek(input).cost);
  const most = planWeek(input, {
    budget: null,
    thrift: 0,
    taste: 1,
    from: picks,
    richer: true,
  }).cost;
  return { minimum: rupeeUp(lowest), maximum: rupeeUp(Math.max(most, cost * 1.5)) };
}

function toMeals(
  slots: Slot[],
  picks: Picks,
  before: StoredMeal[],
  reason: (dish: Dish, slot: Slot) => string,
): StoredMeal[] {
  return slots.map((slot) => {
    const old = before.find((m) => m.slot === slot.slot);
    const dish = picks.get(slot.slot) ?? null;
    const same = old?.recipe && dish && dishId(old.recipe) === dish.id;
    return {
      ...slot,
      day: slot.day as Day,
      recipe: dish?.recipe ?? null,
      reason: same
        ? old.reason
        : dish
          ? reason(dish, slot)
          : old?.skipped
            ? 'Skipped'
            : 'No recipe of ours fits this meal yet',
      locked: old?.locked ?? false,
      cooked: old?.cooked ?? false,
      skipped: old?.skipped ?? false,
    };
  });
}

/**
 * Compares a week with the prices it had before. Only the same meals with other prices count as a price
 * change: when the person changed the week, they know why its total moved.
 */
function repriced(plan: WeekPlan, kitchen: Kitchen, estimate: number): Priced {
  const old = plan.priced as unknown as Priced;
  const { key } = kitchen.prices;
  if (!key) return old;
  const now = { key, estimate, from: kitchen.prices.from?.name ?? null, revision: plan.revision };
  const same = old.revision === plan.revision && old.estimate !== undefined;
  if (same && old.key !== key && Math.abs(old.estimate! - estimate) >= 1000)
    return {
      ...now,
      change: { was: old.estimate!, from: old.from ?? null, until: Date.now() + 3 * DAY_MS },
    };
  return { ...now, ...(same && old.change ? { change: old.change } : {}) };
}
/** Remembers what is on screen now. */
async function keepPriced(plan: WeekPlan, kitchen: Kitchen): Promise<void> {
  const cost = Math.round(picksCost(picksOf(mealsOf(plan), kitchen), kitchen.shop).total);
  const now = repriced(plan, kitchen, cost);
  const old = plan.priced as unknown as Priced;
  if (now.key === old.key && now.estimate === old.estimate && now.revision === old.revision) return;
  await prisma.weekPlan.updateMany({
    where: { id: plan.id, revision: plan.revision },
    data: { priced: json(now) },
  });
}
const pricesNeeded = (kitchen: Kitchen) => {
  if (!kitchen.prices.table.size)
    throw new HttpError(503, 'NO_PRICES', "Prices aren't available right now. Try again soon.");
};

function budgetView(plan: WeekPlan, meals: StoredMeal[], kitchen: Kitchen, home: Home): BudgetView {
  const picks = picksOf(meals, kitchen);
  const estimate = Math.round(picksCost(picks, kitchen.shop).total);
  const mealCount = meals.filter((m) => m.recipe).length;
  const { change } = repriced(plan, kitchen, estimate);
  return {
    estimate,
    budget: plan.budget,
    minimum: plan.minimum,
    maximum: plan.maximum,
    mealCount,
    perMeal: mealCount ? Math.round(estimate / mealCount / kitchen.answers.people) : 0,
    people: kitchen.answers.people,
    emptyMeals: meals.filter((m) => !m.recipe && !m.skipped).length,
    prices: {
      areaName: home.areaName,
      from: kitchen.prices.from?.name ?? null,
      updatedAt: kitchen.prices.updatedAt?.toISOString() ?? null,
      loading: kitchen.prices.loading,
    },
    priceChange:
      change && change.until > Date.now() ? { was: change.was, from: change.from } : null,
  };
}

function summary(recipe: Recipe, people: number): DishSummary {
  return {
    recipeId: recipe.id,
    variantKey: recipe.variantKey,
    name: recipe.name,
    minutes: scaleSteps(recipe, people).activeMin,
    waitingMinutes: recipe.waitingMin,
    kcal: Math.round(recipe.kcal),
    protein: Math.round(recipe.protein),
    cuisine: recipe.cuisine,
    diet: recipe.cuisine,
    art: recipe.art,
    changeNote: recipe.changeNote,
  };
}

const KINDS = { plant: 0, dairy: 1, egg: 2, fish: 3, meat: 3 } as const;
function dietLabel(recipe: Recipe, kitchen: Kitchen): string {
  const most = Math.max(
    0,
    ...recipe.ingredients.map((i) => KINDS[kitchen.catalogue.get(i.key)?.kind ?? 'meat']),
  );
  return ['Vegan', 'Vegetarian', 'With egg', 'Non-veg'][most]!;
}
const summarise = (recipe: Recipe, kitchen: Kitchen): DishSummary => ({
  ...summary(recipe, kitchen.answers.people),
  diet: dietLabel(recipe, kitchen),
});

function weekView(plan: WeekPlan, kitchen: Kitchen, home: Home): WeekView {
  const meals = mealsOf(plan);
  const got = new Set(groceryOf(plan).got);
  return {
    planId: plan.id,
    status: plan.status as WeekView['status'],
    weekStart: plan.weekStart.toISOString().slice(0, 10),
    people: kitchen.answers.people,
    meals: meals.map((m) => ({
      slot: m.slot,
      day: m.day,
      date: m.date,
      meal: m.meal,
      vegOnly: m.vegOnly,
      dish: m.recipe ? summarise(m.recipe, kitchen) : null,
      reason: m.reason,
      locked: m.locked,
      cooked: m.cooked,
    })),
    budget: budgetView(plan, meals, kitchen, home),
    groceriesLeft: ((basket) => [...basket.lines.map((l) => l.key), ...basket.unpriced])(
      picksCost(picksOf(meals, kitchen), kitchen.shop),
    ).filter((key) => !got.has(key)).length,
    canUndo: pastOf(plan).length > 0,
  };
}

async function show(householdId: string, plan: WeekPlan): Promise<WeekView> {
  const home = await homeOf(householdId);
  const kitchen = await kitchenFor(home, plan);
  await keepPriced(plan, kitchen);
  return weekView(plan, kitchen, home);
}

const hiddenView = (plan: WeekPlan, kitchen: Kitchen, home: Home): HiddenPlan => ({
  planId: plan.id,
  budget: budgetView(plan, mealsOf(plan), kitchen, home),
  unknownAllergies: kitchen.unknownAllergies,
});

/** After question 14: makes the week and keeps it hidden. Only the budget comes back. */
export async function draftPlan(householdId: string): Promise<HiddenPlan> {
  const home = await homeOf(householdId);
  const read = answersSchema.safeParse(home.answers);
  if (!read.success) throw new HttpError(409, 'ANSWERS_NEEDED', 'Answer the questions first');
  await touchPrices(home);
  const kitchen = await setKitchen({ answers: read.data, zone: nearestZone(home), mend: true });
  pricesNeeded(kitchen);
  const start = firstDay();
  const slots = slotsFor(read.data, start);
  const input = inputFor(slots, kitchen, new Map());
  const ai = await weekFromAi(input, kitchen);
  const week = planWeek(input, startFrom(firstWeek(read.data.people), ai));
  const meals = toMeals(slots, week.picks, [], (d, s) => reasonFor(d, s, kitchen.taste, ai));
  await prisma.weekPlan.deleteMany({ where: { householdId, status: 'draft' } });
  const plan = await prisma.weekPlan.create({
    data: {
      householdId,
      status: 'draft',
      weekStart: start,
      answers: json(read.data),
      meals: json(meals),
      budget: week.cost,
      ...bounds(input, week.picks, week.cost),
    },
  });
  await keepPriced(plan, kitchen);
  return hiddenView(plan, kitchen, home);
}

/** Question 15, when this area's prices arrive after the estimate: the same meals, added up again. */
export async function repriceDraft(householdId: string, id: string): Promise<HiddenPlan> {
  const plan = await planOf(householdId, id);
  if (plan.status !== 'draft')
    throw new HttpError(409, 'ALREADY_ACCEPTED', 'This budget was already accepted');
  const home = await homeOf(householdId);
  const kitchen = await kitchenFor(home, plan);
  pricesNeeded(kitchen);
  const meals = mealsOf(plan);
  const picks = picksOf(meals, kitchen);
  const cost = Math.round(picksCost(picks, kitchen.shop).total);
  const limits = bounds(inputFor(meals, kitchen, new Map(), picks), picks, cost);
  const priced = repriced(plan, kitchen, cost);
  const saved = await save(plan, {
    budget: cost,
    ...limits,
    priced: json({ ...priced, revision: plan.revision + 1 }),
  });
  return hiddenView(saved, kitchen, home);
}

interface Refit {
  plan: WeekPlan;
  kitchen: Kitchen;
  home: Home;
  before: StoredMeal[];
}

/** Changes the week to fit an amount: ingredients first, then dishes. Locked and cooked meals stay. */
async function refit(householdId: string, plan: WeekPlan, amount: number): Promise<Refit> {
  const home = await homeOf(householdId);
  const kitchen = await kitchenFor(home, plan, { mend: true });
  pricesNeeded(kitchen);
  const draft = plan.status === 'draft';
  const before = mealsOf(plan);
  // A draft always starts from its first version, so trying a few amounts does not wear the week down.
  const base = draft ? (pastOf(plan).at(-1)?.meals ?? before) : before;
  const slots: Slot[] = base.map(({ slot, day, date, meal, vegOnly }) => ({
    slot,
    day,
    date,
    meal,
    vegOnly,
  }));
  const from = picksOf(base, kitchen);
  const input = inputFor(slots, kitchen, fixedOf(base, from), from);
  const now = picksCost(from, kitchen.shop).total;
  const lowest = rupeeUp(Math.min(now, cheapestWeek(input).cost));
  if (amount < lowest) {
    throw new HttpError(409, 'BUDGET_TOO_LOW', 'That is lower than your meals can cost', {
      minimum: lowest,
    });
  }
  // Already fits closely: nothing to change.
  const keep = Math.abs(amount - now) < 1000 && now <= amount;
  const ai = keep ? null : await weekFromAi(input, kitchen, { from, budget: amount, now });
  if (ai)
    input.taste = {
      ...input.taste,
      favourites: new Map(
        [...ai.picks].flatMap(([slot, dish]) => (dish ? [[slot, dish.id] as const] : [])),
      ),
    };
  const fitted = keep ? { picks: from } : fitBudget(input, from, amount);
  const meals = toMeals(slots, fitted.picks, base, (d, s) => reasonFor(d, s, kitchen.taste, ai));
  const saved = await save(plan, {
    meals: json(meals),
    budget: amount,
    minimum: lowest,
    maximum: Math.max(plan.maximum, amount),
    history: draft
      ? json([
          {
            meals: base,
            answers: kitchen.answers,
            budget: plan.budget,
            minimum: lowest,
            maximum: plan.maximum,
          } satisfies Past,
        ])
      : remember(plan),
  });
  return { plan: saved, kitchen, home, before };
}

/** Question 15: keep, lower or raise. The menu stays hidden. */
export async function setDraftBudget(
  householdId: string,
  id: string,
  amount: number,
): Promise<HiddenPlan> {
  const plan = await planOf(householdId, id);
  if (plan.status !== 'draft')
    throw new HttpError(409, 'ALREADY_ACCEPTED', 'This budget was already accepted');
  const done = await refit(householdId, plan, amount);
  return hiddenView(done.plan, done.kitchen, done.home);
}

export async function acceptPlan(householdId: string, id: string): Promise<WeekView> {
  const plan = await planOf(householdId, id);
  if (plan.status !== 'draft') return show(householdId, plan);
  const saved = await save(plan, { status: 'active', history: [] });
  await prisma.weekPlan.updateMany({
    where: { householdId, status: { in: ['active', 'next'] }, NOT: { id } },
    data: { status: 'done' },
  });
  const home = await homeOf(householdId);
  const kitchen = await kitchenFor(home, saved);
  await keepVariants(picksOf(mealsOf(saved), kitchen), kitchen);
  await keepPriced(saved, kitchen);
  return weekView(saved, kitchen, home);
}

/** This week and the next one. When its first day comes, next week becomes this week. */
export async function currentWeeks(
  householdId: string,
): Promise<{ current: WeekView | null; next: WeekView | null }> {
  const home = await prisma.household.findUnique({ where: { id: householdId } });
  if (home?.lat != null && home.lng != null) await touchPrices({ lat: home.lat, lng: home.lng });
  let [active, next] = await Promise.all(
    ['active', 'next'].map((status) =>
      prisma.weekPlan.findFirst({ where: { householdId, status }, orderBy: { createdAt: 'desc' } }),
    ),
  );
  if (next && next.weekStart <= today()) {
    if (active)
      await prisma.weekPlan.update({ where: { id: active.id }, data: { status: 'done' } });
    active = await prisma.weekPlan.update({ where: { id: next.id }, data: { status: 'active' } });
    next = null;
  }
  return {
    current: active ? await show(householdId, active) : null,
    next: next ? await show(householdId, next) : null,
  };
}

/** What changed in each meal. Each saving is counted in turn, so together they are the exact total. */
function changesBetween(before: StoredMeal[], after: StoredMeal[], kitchen: Kitchen): MealChange[] {
  const picks = picksOf(before, kitchen);
  let cost = picksCost(picks, kitchen.shop).total;
  const changes: MealChange[] = [];
  for (const meal of after) {
    const old = before.find((m) => m.slot === meal.slot)?.recipe ?? null;
    if ((old && dishId(old)) === (meal.recipe && dishId(meal.recipe))) continue;
    picks.set(
      meal.slot,
      meal.recipe
        ? toDish(meal.recipe, kitchen.answers.people, kitchen.profile, kitchen.catalogue)
        : null,
    );
    const next = picksCost(picks, kitchen.shop).total;
    const sameDish = old && meal.recipe && old.id === meal.recipe.id;
    changes.push({
      slot: meal.slot,
      day: meal.day,
      meal: meal.meal,
      from: old?.name ?? 'Nothing planned',
      to: meal.recipe?.name ?? 'Nothing planned',
      what: sameDish ? (meal.recipe!.changeNote ?? 'Back to our full recipe') : 'A different dish',
      saved: Math.round(cost - next),
    });
    cost = next;
  }
  return changes;
}

function result(
  plan: WeekPlan,
  kitchen: Kitchen,
  home: Home,
  changes: MealChange[],
  message?: string,
): ChangeResult {
  const saved = changes.reduce((sum, c) => sum + c.saved, 0);
  return {
    week: weekView(plan, kitchen, home),
    changes,
    saved,
    message:
      message ??
      (changes.length
        ? `${changes.length} ${changes.length === 1 ? 'meal' : 'meals'} changed`
        : 'Your meals already fit this budget'),
  };
}

export async function rebudget(
  householdId: string,
  id: string,
  amount: number,
): Promise<ChangeResult> {
  const { plan, kitchen, home, before } = await refit(
    householdId,
    await openPlan(householdId, id),
    amount,
  );
  return result(plan, kitchen, home, changesBetween(before, mealsOf(plan), kitchen));
}

export async function undo(householdId: string, id: string): Promise<WeekView> {
  const plan = await openPlan(householdId, id);
  const [last, ...older] = pastOf(plan);
  if (!last) throw new HttpError(409, 'NOTHING_TO_UNDO', 'There is nothing to undo');
  const now = mealsOf(plan);
  // Cooking something is not undone by undoing a change.
  const meals = last.meals.map((m) => ({
    ...m,
    cooked:
      m.cooked ||
      !!now.find(
        (x) =>
          x.slot === m.slot &&
          x.cooked &&
          x.recipe &&
          m.recipe &&
          dishId(x.recipe) === dishId(m.recipe),
      ),
  }));
  const saved = await save(plan, {
    meals: json(meals),
    answers: json(last.answers),
    budget: last.budget,
    minimum: last.minimum,
    maximum: last.maximum,
    history: json(older),
  });
  if (plan.status === 'active')
    await prisma.household.update({
      where: { id: householdId },
      data: { answers: json(last.answers) },
    });
  return show(householdId, saved);
}

function mealOf(plan: WeekPlan, slot: string): StoredMeal {
  const meal = mealsOf(plan).find((m) => m.slot === slot);
  if (!meal) throw HttpError.notFound('This meal was not found');
  return meal;
}

export async function recipeView(
  householdId: string,
  id: string,
  slot: string,
): Promise<RecipeView> {
  const plan = await openPlan(householdId, id);
  const { recipe } = mealOf(plan, slot);
  if (!recipe) throw HttpError.notFound('Nothing is planned here');
  const kitchen = await kitchenFor(await homeOf(householdId), plan);
  const { people } = kitchen.answers;
  const scaled = scaleSteps(recipe, people);
  const lines = allergenLines(recipe, kitchen.catalogue);
  const each = (at: 2 | 3) =>
    Math.round(
      recipe.ingredients.reduce(
        (sum, i) => sum + (kitchen.catalogue.get(i.key)!.per100[at] * i.grams) / 100,
        0,
      ) / recipe.serves,
    );
  return {
    ...summarise(recipe, kitchen),
    slot,
    people,
    ingredients: recipe.ingredients.map((line) => {
      const item = kitchen.catalogue.get(line.key)!;
      return {
        key: line.key,
        name: line.name,
        optional: line.optional,
        quantity: scaleIngredient(line, item, people / recipe.serves).quantity,
        group: item.scaling !== 'linear' ? 'masala' : 'main',
      };
    }),
    steps: scaled.steps,
    tools: scaled.tools,
    allergens: lines.contains,
    labelCheck: lines.check,
    safety: recipe.safety,
    videos: recipe.videos,
    carbs: each(2),
    fat: each(3),
    nutritionEstimated: true,
  };
}

function optionFor(
  dish: Dish,
  slot: string,
  picks: Picks,
  now: number,
  current: Recipe | null,
  kitchen: Kitchen,
): MealOption {
  const cost = picksCost(new Map(picks).set(slot, dish), kitchen.shop).total;
  return {
    recipeId: dish.recipe.id,
    variantKey: dish.recipe.variantKey,
    dish: summarise(dish.recipe, kitchen),
    costChange: Math.round(cost - now),
    kind: current?.id === dish.recipe.id ? 'change' : 'swap',
  };
}

/** Other versions of this dish and other dishes, each with what it does to the week's cost. */
export async function mealOptions(
  householdId: string,
  id: string,
  slot: string,
): Promise<MealOption[]> {
  const plan = await openPlan(householdId, id);
  const meal = mealOf(plan, slot);
  const kitchen = await kitchenFor(await homeOf(householdId), plan);
  const picks = picksOf(mealsOf(plan), kitchen);
  const now = picksCost(picks, kitchen.shop).total;
  const current = picks.get(slot);
  const planned = new Set([...picks.values()].flatMap((d) => (d ? [d.family] : [])));
  const seen = new Set<string>();
  const ranked = kitchen.dishes
    .filter((d) => fitsSlot(d, meal) && d.id !== current?.id)
    .map((dish) => ({ dish, score: suit(dish, meal, kitchen.taste).score }))
    .sort((a, b) => b.score - a.score);
  const versions = ranked.filter(({ dish }) => dish.recipe.id === meal.recipe?.id).slice(0, 5);
  const others = ranked
    .filter(({ dish }) => {
      if (dish.recipe.id === meal.recipe?.id || seen.has(dish.recipe.id)) return false;
      if (planned.has(dish.family) && dish.family !== current?.family) return false;
      seen.add(dish.recipe.id);
      return true;
    })
    .slice(0, 12);
  return [...versions, ...others].map(({ dish }) =>
    optionFor(dish, slot, picks, now, meal.recipe, kitchen),
  );
}

const askKey = (variantKey: string) => `ask:${variantKey}`;

export async function chooseMeal(
  householdId: string,
  id: string,
  slot: string,
  choice: { recipeId: string; variantKey: string | null },
): Promise<ChangeResult> {
  const plan = await openPlan(householdId, id);
  const meal = mealOf(plan, slot);
  if (meal.cooked) throw new HttpError(409, 'ALREADY_COOKED', 'This meal is already cooked');
  const home = await homeOf(householdId);
  const kitchen = await kitchenFor(home, plan);
  let dish = kitchen.dishes.find(
    (d) => d.recipe.id === choice.recipeId && d.recipe.variantKey === choice.variantKey,
  );
  if (!dish && choice.variantKey) {
    const row = await prisma.recipeVariant.findUnique({
      where: {
        recipeId_needKey: { recipeId: choice.recipeId, needKey: askKey(choice.variantKey) },
      },
    });
    if (row?.data)
      dish = toDish(
        row.data as unknown as Recipe,
        kitchen.answers.people,
        kitchen.profile,
        kitchen.catalogue,
      );
  }
  // Checked again here, whatever the phone sent.
  if (
    !dish ||
    !fitsSlot(dish, meal) ||
    recipeProblems(
      dish.recipe,
      kitchen.profile,
      dietFor(kitchen.profile.diet, meal.vegOnly),
      kitchen.catalogue,
    ).length
  ) {
    throw new HttpError(409, 'DOES_NOT_FIT', 'That dish does not fit your answers');
  }
  const before = mealsOf(plan);
  const meals = before.map((m) =>
    m.slot === slot
      ? { ...m, recipe: dish.recipe, reason: 'You picked this one', skipped: false }
      : m,
  );
  const saved = await save(plan, { meals: json(meals), history: remember(plan) });
  return result(
    saved,
    kitchen,
    home,
    changesBetween(before, meals, kitchen),
    `${meal.day}'s ${meal.meal} changed`,
  );
}

const askSchema = z.object({
  dish: dishCode.nullable(),
  change: z
    .object({
      name: z.string(),
      ingredients: z.array(z.object({ key: z.string(), quantity: z.string(), grams: z.number() })),
      steps: z.array(z.string()),
      activeMin: z.number(),
      equipment: z.array(z.string()),
    })
    .nullable(),
  message: z.string(),
});

/** "No mushrooms", "something lighter": finds a dish or changes this one. Nothing changes until they say so. */
export async function askForChange(
  householdId: string,
  id: string,
  slot: string,
  text: string,
): Promise<{ option: MealOption | null; message: string }> {
  const plan = await openPlan(householdId, id);
  const meal = mealOf(plan, slot);
  const kitchen = await kitchenFor(await homeOf(householdId), plan);
  const { catalogue, profile, answers } = kitchen;
  const picks = picksOf(mealsOf(plan), kitchen);
  const now = picksCost(picks, kitchen.shop).total;
  const current = picks.get(slot) ?? null;
  const diet = dietFor(profile.diet, meal.vegOnly);
  const list = kitchen.dishes
    .filter((d) => fitsSlot(d, meal) && d.id !== current?.id)
    .map((dish) => ({
      dish,
      score:
        suit(dish, meal, kitchen.taste).score + (dish.recipe.id === current?.recipe.id ? 4 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.dish);
  const offer = (dish: Dish, message: string) => ({
    option: optionFor(dish, slot, picks, now, meal.recipe, kitchen),
    message,
  });
  const usable = (recipe: Recipe | null) => {
    if (!recipe || recipeProblems(recipe, profile, diet, catalogue).length) return null;
    const dish = toDish(recipe, answers.people, profile, catalogue);
    return [...dish.needs.keys()].every((k) => kitchen.shop.canPrice(k)) && fitsSlot(dish, meal)
      ? dish
      : null;
  };
  const book = kitchen.recipes.find((r) => r.id === meal.recipe?.id);

  const choices = coded(list.slice(0, 40));
  const answer = await askAi({
    task: 'change a meal',
    schema: askSchema,
    shared: catalogueText(catalogue),
    timeoutMs: 30_000,
    prompt: `The person wants to change one planned ${meal.meal}. They typed: ${typed(text)}
Pick exactly one: a dish from the list (give its code, never its name), or a change to the ingredients of the planned dish (give the full changed recipe, same servings, steps naming exactly its ingredients, eggs fully set, no added meat or fish), or neither (both null) when nothing fits.
Prefer an existing version of the same dish, then a small ingredient change, then another dish.
Message: one short, friendly sentence on what you suggest. No prices, no allergy or health claims.
Planned dish: ${book ? JSON.stringify({ id: book.id, name: book.name, serves: book.serves, activeMin: book.activeMin, equipment: book.equipment, ingredients: book.ingredients.map((i) => ({ key: i.key, quantity: i.quantity, grams: i.grams })), steps: book.steps }) : 'none'}
Dishes (code | name | kcal | protein g | minutes | ingredients):
${choices.list
  .map(
    ([code, d]) =>
      `${code} | ${d.recipe.name}${d.recipe.id === book?.id ? ' (a version of the planned dish)' : ''} | ${d.recipe.kcal} | ${d.recipe.protein} | ${d.minutes} | ${d.recipe.ingredients.map((i) => i.key).join(', ')}`,
  )
  .join('\n')}`,
  });
  if (answer) {
    const message = cleanReason(answer.message) ?? 'How about this?';
    const picked = choices.find(answer.dish);
    if (picked) return offer(picked, message);
    if (answer.change && book) {
      const dish = usable(acceptProposal(book, answer.change, catalogue));
      if (dish) {
        const needKey = askKey(dish.recipe.variantKey!);
        await prisma.recipeVariant.upsert({
          where: { recipeId_needKey: { recipeId: book.id, needKey } },
          create: { recipeId: book.id, needKey, data: json(dish.recipe) },
          update: { data: json(dish.recipe) },
        });
        return offer(dish, message);
      }
    }
  }
  return askByRule();

  function askByRule() {
    const low = text.toLowerCase();
    const least = (value: (d: Dish) => number) => [...list].sort((a, b) => value(a) - value(b))[0];
    const wish = (pattern: RegExp, value: (d: Dish) => number, message: string) => {
      const dish = pattern.test(low) ? least(value) : undefined;
      return dish && (!current || value(dish) < value(current)) ? offer(dish, message) : null;
    };
    const out =
      /(?:without|no|remove|skip|leave out|instead of|not)\s+(?:the\s+)?([\p{L} ]+)/u.exec(
        low,
      )?.[1];
    const drop = out ? splitWords(out).flatMap((w) => findIngredients(w, catalogue)) : [];
    const wanted = splitWords(
      low
        .replace(/(?:without|no|remove|skip|leave out|instead of|not)\s+.*$/, '')
        .replace(/\b(use|with|add|make it|want|i|some|please|a)\b/g, ' '),
    ).flatMap((w) => findIngredients(w, catalogue));
    if (drop.length || wanted.length) {
      const has = (d: Dish, keys: string[]) =>
        d.recipe.ingredients.some((i) => keys.includes(i.key));
      const key = drop.find((k) => book?.ingredients.some((i) => i.key === k));
      const plain =
        key && !wanted.length && book && canRemove(book, key, catalogue)
          ? usable(applyChanges(book, [{ op: 'remove', key }], catalogue))
          : null;
      const dish =
        plain && kitchen.dishes.some((d) => d.id === plain.id)
          ? plain
          : list.find((d) => !has(d, drop) && (!wanted.length || has(d, wanted)));
      if (dish)
        return offer(
          dish,
          dish.recipe.id === book?.id
            ? 'The same dish, changed the way you asked.'
            : 'This one fits what you asked for.',
        );
    }
    return (
      wish(
        /cheap|less money|save|budget/,
        (d) => picksCost(new Map(picks).set(slot, d), kitchen.shop).total,
        'This one costs less.',
      ) ??
      wish(/quick|fast|less time|easy|easier/, (d) => d.minutes, 'This one takes less time.') ??
      wish(/light|less calorie|low cal/, (d) => d.recipe.kcal, 'This one is lighter.') ??
      wish(/protein/, (d) => -d.recipe.protein, 'This one has more protein.') ?? {
        option: null,
        message: 'None of our recipes match that. Try a food, or say quicker, lighter or cheaper.',
      }
    );
  }
}

export async function setFlags(
  householdId: string,
  id: string,
  slot: string,
  flags: { locked?: boolean; cooked?: boolean },
): Promise<WeekView> {
  const plan = await openPlan(householdId, id);
  if (!mealOf(plan, slot).recipe)
    throw new HttpError(409, 'NOTHING_PLANNED', 'Nothing is planned here');
  return show(
    householdId,
    await save(plan, {
      meals: json(mealsOf(plan).map((m) => (m.slot === slot ? { ...m, ...flags } : m))),
    }),
  );
}

export async function skipMeal(
  householdId: string,
  id: string,
  slot: string,
): Promise<ChangeResult> {
  const plan = await openPlan(householdId, id);
  const meal = mealOf(plan, slot);
  if (meal.cooked) throw new HttpError(409, 'ALREADY_COOKED', 'This meal is already cooked');
  const home = await homeOf(householdId);
  const kitchen = await kitchenFor(home, plan);
  const before = mealsOf(plan);
  const meals = before.map((m) =>
    m.slot === slot ? { ...m, recipe: null, skipped: true, locked: false, reason: 'Skipped' } : m,
  );
  const saved = await save(plan, { meals: json(meals), history: remember(plan) });
  return result(
    saved,
    kitchen,
    home,
    changesBetween(before, meals, kitchen),
    `${meal.day}'s ${meal.meal} skipped`,
  );
}

/** Moves a meal to another day. If that day has one, the two trade places. */
export async function moveMeal(
  householdId: string,
  id: string,
  slot: string,
  day: Day,
): Promise<WeekView> {
  const plan = await openPlan(householdId, id);
  const meal = mealOf(plan, slot);
  const home = await homeOf(householdId);
  const kitchen = await kitchenFor(home, plan);
  const answers = answersOf(plan);
  const target = `${day}-${meal.meal}`;
  const place = slotsFor(
    { days: [day], meals: [meal.meal], vegDays: answers.vegDays },
    plan.weekStart,
  )[0]!;
  const other = mealsOf(plan).find((m) => m.slot === target);
  if (target === slot || !meal.recipe) throw HttpError.badRequest('Pick another day');
  if (meal.cooked || other?.cooked)
    throw new HttpError(409, 'ALREADY_COOKED', 'This meal is already cooked');
  const suits = (recipe: Recipe | null, vegOnly: boolean) =>
    !recipe ||
    !recipeProblems(
      recipe,
      kitchen.profile,
      dietFor(kitchen.profile.diet, vegOnly),
      kitchen.catalogue,
    ).length;
  if (!suits(meal.recipe, place.vegOnly) || (other && !suits(other.recipe, meal.vegOnly))) {
    throw new HttpError(
      409,
      'VEG_DAY',
      'One of these days is veg-only, so this meal cannot go there',
    );
  }
  const take = (m: StoredMeal) => ({
    recipe: m.recipe,
    reason: m.reason,
    locked: m.locked,
    skipped: m.skipped,
  });
  const meals = other
    ? mealsOf(plan).map((m) =>
        m.slot === slot
          ? { ...m, ...take(other) }
          : m.slot === target
            ? { ...m, ...take(meal) }
            : m,
      )
    : mealsOf(plan).map((m) => (m.slot === slot ? { ...m, ...place, day } : m));
  meals.sort(
    (a, b) => a.date.localeCompare(b.date) || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal),
  );
  return show(householdId, await save(plan, { meals: json(meals), history: remember(plan) }));
}

/** New answers reach the weeks already planned: more people, a new dislike, another cooking day. */
export async function applyAnswers(
  householdId: string,
  previous: Answers,
  answers: Answers,
): Promise<ChangeResult | null> {
  const home = await homeOf(householdId);
  const plans = await prisma.weekPlan.findMany({
    where: { householdId, status: { in: ['active', 'next'] } },
    orderBy: { status: 'asc' },
  });
  let shown: ChangeResult | null = null;
  for (const plan of plans) {
    const old = answersOf(plan);
    const before = mealsOf(plan);
    // Next week keeps the days and guests that were chosen for it.
    const planned: Answers =
      plan.status === 'next'
        ? {
            ...answers,
            days: old.days,
            people: Math.min(12, answers.people + Math.max(0, old.people - previous.people)),
          }
        : answers;
    const kitchen = await kitchenFor(
      home,
      { ...plan, answers: json(planned) as WeekPlan['answers'] },
      { mend: true },
    );
    pricesNeeded(kitchen);
    const wanted = slotsFor(planned, plan.weekStart);
    // What was already cooked stays in the week, even when that day is no longer a cooking day.
    const slots = [
      ...wanted,
      ...before
        .filter((m) => m.cooked && !wanted.some((s) => s.slot === m.slot))
        .map(({ slot, day, date, meal, vegOnly }) => ({ slot, day, date, meal, vegOnly })),
    ].sort((a, b) => a.date.localeCompare(b.date) || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal));
    const now = picksOf(before, kitchen);
    const fixed: Picks = new Map();
    for (const slot of slots) {
      const meal = before.find((m) => m.slot === slot.slot);
      if (!meal) continue;
      if (meal.skipped || (meal.cooked && meal.recipe))
        fixed.set(slot.slot, now.get(slot.slot) ?? null);
      else if (
        meal.recipe &&
        !recipeProblems(
          meal.recipe,
          kitchen.profile,
          dietFor(kitchen.profile.diet, slot.vegOnly),
          kitchen.catalogue,
        ).length
      ) {
        fixed.set(slot.slot, now.get(slot.slot)!);
      }
    }
    const input = inputFor(slots, kitchen, fixed, now);
    const week = planWeek(input, { ...firstWeek(planned.people), from: now });
    const meals = toMeals(slots, week.picks, before, (d, s) => reasonFor(d, s, kitchen.taste));
    const saved = await save(plan, {
      answers: json(planned),
      meals: json(meals),
      budget: week.cost,
      ...bounds(
        inputFor(slots, kitchen, fixedOf(meals, week.picks), week.picks),
        week.picks,
        week.cost,
      ),
      history: remember(plan),
    });
    const changes = changesBetween(
      before.filter((m) => slots.some((s) => s.slot === m.slot)),
      meals,
      kitchen,
    );
    if (plan.status === 'active' || !shown)
      shown = result(saved, kitchen, home, changes, 'Your week is up to date');
  }
  return shown;
}

export async function groceryView(householdId: string, id: string): Promise<GroceryView> {
  const plan = await openPlan(householdId, id);
  const home = await homeOf(householdId);
  const kitchen = await kitchenFor(home, plan);
  const state = groceryOf(plan);
  const picks = picksOf(mealsOf(plan), kitchen);
  const basket = picksCost(picks, kitchen.shop);
  const label = (key: string) => kitchen.catalogue.get(key)!;
  const needs = new Map<string, number>();
  for (const dish of picks.values())
    for (const [k, g] of dish?.needs ?? []) needs.set(k, (needs.get(k) ?? 0) + g);
  const lines = [
    ...basket.lines,
    ...basket.unpriced.map((key) => ({ key, grams: needs.get(key) ?? 0, purchase: null })),
  ];
  const items: GroceryItem[] = lines.map(({ key, grams, purchase }) => {
    const item = label(key);
    const packs = purchase?.packs ?? [];
    const liquid = packs.some(({ pack }) => /\d\s*(ml|l|ltr|litre)\b/i.test(pack.name));
    return {
      key,
      name: item.label,
      aisle: item.aisle,
      need: item.piece
        ? `about ${showNumber(Math.max(1, Math.ceil(grams / item.piece - 0.1)))}`
        : showGrams(grams, liquid ? 'ml' : 'g'),
      packs: packs
        .map(
          ({ pack, count }) =>
            `${count} × ${item.kind === 'egg' && item.piece ? `${Math.round(pack.grams / item.piece)} pcs` : showGrams(pack.grams, liquid ? 'ml' : 'g')}`,
        )
        .join(' + '),
      product: packs[0]?.pack.name ?? null,
      cost: purchase?.cost ?? null,
      days: [
        ...new Set(
          mealsOf(plan)
            .filter((m) => picks.get(m.slot)?.needs.has(key))
            .map((m) => m.day),
        ),
      ],
      got: state.got.includes(key),
    };
  });
  const order = [...new Set([...kitchen.catalogue.values()].map((i) => i.aisle))];
  items.sort(
    (a, b) => order.indexOf(a.aisle) - order.indexOf(b.aisle) || a.name.localeCompare(b.name),
  );
  return {
    planId: plan.id,
    items,
    atHome: basket.atHome
      .map((key) => ({ key, name: label(key).label, aisle: label(key).aisle }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    own: state.own,
    total: Math.round(basket.total),
    stores: kitchen.answers.stores,
    prices: budgetView(plan, [], kitchen, home).prices,
  };
}

export async function patchGroceries(
  householdId: string,
  id: string,
  patch: {
    got?: { key: string; value: boolean };
    atHome?: { key: string; value: boolean };
    addOwn?: string;
    removeOwn?: string;
  },
): Promise<GroceryView> {
  const plan = await openPlan(householdId, id);
  const state = groceryOf(plan);
  const set = (list: string[], { key, value }: { key: string; value: boolean }) =>
    value ? [...new Set([...list, key])] : list.filter((k) => k !== key);
  if (patch.got) {
    const { key, value } = patch.got;
    if (state.own.some((o) => o.id === key))
      state.own = state.own.map((o) => (o.id === key ? { ...o, got: value } : o));
    else state.got = set(state.got, patch.got);
  }
  if (patch.atHome) state.home = set(state.home, patch.atHome);
  if (patch.addOwn && state.own.length < 50)
    state.own = [...state.own, { id: randomUUID(), text: patch.addOwn, got: false }];
  if (patch.removeOwn) state.own = state.own.filter((o) => o.id !== patch.removeOwn);
  await save(plan, { grocery: json(state) });
  return groceryView(householdId, id);
}

/** What is left in the packs after this week. Fresh food is not counted on. */
function leftovers(plan: WeekPlan, kitchen: Kitchen): Record<string, number> {
  const keeps = new Set(['Grains and dal', 'Masala and basics', 'Packets and sauces']);
  const left: Record<string, number> = {};
  for (const [key, grams] of Object.entries(plan.stock as Record<string, number>))
    if (keeps.has(kitchen.catalogue.get(key)?.aisle ?? '')) left[key] = grams;
  const needs = new Map<string, number>();
  for (const dish of picksOf(mealsOf(plan), kitchen).values())
    for (const [k, g] of dish?.needs ?? []) needs.set(k, (needs.get(k) ?? 0) + g);
  const bought = new Map(
    picksCost(picksOf(mealsOf(plan), kitchen), kitchen.shop).lines.map((l) => [
      l.key,
      l.purchase.packs.reduce((sum, p) => sum + p.pack.grams * p.count, 0),
    ]),
  );
  for (const [key, need] of needs) {
    if (!keeps.has(kitchen.catalogue.get(key)?.aisle ?? '')) continue;
    left[key] = Math.max(0, Math.floor((left[key] ?? 0) + (bought.get(key) ?? 0) - need));
  }
  return left;
}

export async function planNext(householdId: string, wish: NextWeekInput): Promise<WeekView> {
  const home = await homeOf(householdId);
  await touchPrices(home);
  const base = answersSchema.parse(home.answers);
  const active = await prisma.weekPlan.findFirst({
    where: { householdId, status: 'active' },
    orderBy: { createdAt: 'desc' },
  });
  const answers: Answers = {
    ...base,
    days: DAYS.filter((d) => wish.days.includes(d)),
    people: Math.min(12, base.people + wish.guests),
  };
  const stock =
    active && !wish.replaceThisWeek
      ? leftovers(active, await kitchenFor(home, active))
      : ((active?.stock ?? {}) as Record<string, number>);
  const kitchen = await setKitchen({
    answers,
    zone: nearestZone(home),
    stock,
    lessTime: wish.lessTime,
    mend: true,
    lastWeek: new Set(
      (active ? mealsOf(active) : []).flatMap((m) => (m.recipe ? [m.recipe.id] : [])),
    ),
  });
  pricesNeeded(kitchen);
  const start =
    wish.replaceThisWeek || !active
      ? firstDay()
      : new Date(Math.max(active.weekStart.getTime() + 7 * DAY_MS, firstDay().getTime()));
  const slots = slotsFor(answers, start);
  const input = inputFor(slots, kitchen, new Map());
  const ai = await weekFromAi(input, kitchen);
  let week = planWeek(input, startFrom(firstWeek(answers.people), ai));
  const limits = bounds(input, week.picks, week.cost);
  let budget = week.cost;
  if (wish.tighterBudget) {
    budget = Math.max(limits.minimum, Math.round(week.cost * 0.85));
    week = fitBudget(input, week.picks, budget);
  }
  const meals = toMeals(slots, week.picks, [], (d, s) => reasonFor(d, s, kitchen.taste, ai));
  const status = wish.replaceThisWeek || !active ? 'active' : 'next';
  const [, plan] = await prisma.$transaction([
    prisma.weekPlan.updateMany({
      where: { householdId, status: { in: status === 'active' ? ['active', 'next'] : ['next'] } },
      data: { status: 'done' },
    }),
    prisma.weekPlan.create({
      data: {
        householdId,
        status,
        weekStart: start,
        answers: json(answers),
        meals: json(meals),
        budget,
        ...limits,
        stock: json(stock),
      },
    }),
  ]);
  await keepVariants(week.picks, kitchen);
  return weekView(plan, kitchen, home);
}
