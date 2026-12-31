import type { Answers, MealKind } from '@miy/shared';
import { adaptRecipe, applyChanges, optionalChanges } from './adapt';
import { dishNeeds, type Needs, type Shop } from './pricing';
import { dietFor, recipeProblems } from './safety';
import { scaleSteps } from './steps';
import type { Catalogue, Profile, Recipe, Slot } from './types';

export interface Dish {
  /** recipe id + change key */
  id: string;
  recipe: Recipe;
  needs: Needs;
  minutes: number;
  /** Fits a veg-only day. */
  veg: boolean;
  /** The chicken and paneer versions of a dish count as the same dish. */
  family: string;
  main: string;
}

export type Picks = Map<string, Dish | null>;

export const dishId = (recipe: Pick<Recipe, 'id' | 'variantKey'>) =>
  recipe.variantKey ? `${recipe.id}#${recipe.variantKey}` : recipe.id;

const MAINS = [
  'chicken',
  'chicken_cooked',
  'seer',
  'sardine',
  'mackerel',
  'tuna',
  'egg',
  'paneer',
  'tofu',
  'soya',
];
const RICH = new Set([
  'chicken',
  'chicken_cooked',
  'seer',
  'sardine',
  'mackerel',
  'tuna',
  'paneer',
]);

export function toDish(
  recipe: Recipe,
  people: number,
  profile: Profile,
  catalogue: Catalogue,
): Dish {
  return {
    id: dishId(recipe),
    recipe,
    needs: dishNeeds(recipe, people, catalogue),
    minutes: scaleSteps(recipe, people).activeMin,
    veg: !recipeProblems(recipe, profile, dietFor(profile.diet, true), catalogue).length,
    family: recipe.id.replace(/[A-Z]$/, ''),
    main: MAINS.find((key) => recipe.ingredients.some((i) => i.key === key)) ?? 'veg',
  };
}

/**
 * Every version of every recipe this person can eat, cook and buy. Nothing gets in without passing
 * the full check in recipeProblems, whether a rule, AI or the book made it.
 */
export function buildDishes(
  recipes: Recipe[],
  saved: Recipe[],
  profile: Profile,
  people: number,
  hasVegDays: boolean,
  catalogue: Catalogue,
  shop: Shop,
): Dish[] {
  const dishes = new Map<string, Dish>();
  const add = (recipe: Recipe | null) => {
    if (!recipe || dishes.has(dishId(recipe))) return;
    if (recipeProblems(recipe, profile, profile.diet, catalogue).length) return;
    const dish = toDish(recipe, people, profile, catalogue);
    if ([...dish.needs.keys()].every((key) => shop.canPrice(key))) dishes.set(dish.id, dish);
  };
  for (const recipe of recipes) {
    const base = adaptRecipe(recipe, profile, profile.diet, catalogue);
    add(base);
    if (hasVegDays) add(adaptRecipe(recipe, profile, dietFor(profile.diet, true), catalogue));
    if (base === recipe) {
      for (const change of optionalChanges(recipe, catalogue))
        add(applyChanges(recipe, [change], catalogue));
    }
  }
  saved.forEach(add);
  return [...dishes.values()];
}

const FITS: Record<MealKind, string[]> = {
  breakfast: ['Breakfast'],
  lunch: ['Lunch & mains', 'Dinner'],
  snack: ['Snacks & drinks'],
  dinner: ['Dinner', 'Lunch & mains'],
};
export const fitsSlot = (dish: Dish, slot: Slot) =>
  FITS[slot.meal].includes(dish.recipe.meal) && (!slot.vegOnly || dish.veg);

const CUISINE: Record<string, RegExp> = {
  karnataka: /karnataka|mangalore|south indian/i,
  tamil: /tamil|south indian/i,
  andhra: /andhra|telangana|south indian/i,
  kerala: /kerala|mangalore|coastal/i,
  north: /north indian/i,
  punjabi: /punjabi|north indian/i,
  maharashtra: /maharashtra|street food/i,
  gujarati: /gujarat|rajasthan/i,
  bengali: /kolkata|bengal/i,
  indo_chinese: /chinese/i,
  tibetan: /tibet|chinese/i,
  italian: /italian/i,
  american: /american|continental/i,
  mexican: /mexican/i,
  japanese: /japan|korea/i,
  thai: /thai/i,
  middle_eastern: /middle|arab|leban/i,
  continental: /continental/i,
};
export const CUISINES = Object.keys(CUISINE);
/** Speaks of the food the person picked, never of one they did not. */
function likedReason(picked: string, cuisine: string): string {
  const name = CUISINE[picked]
    ? picked.replace('_', '-').replace(/(^|-)[a-z]/g, (x) => x.toUpperCase()) +
      (picked === 'north' ? ' Indian' : '')
    : picked;
  return cuisine.toLowerCase().includes(name.toLowerCase())
    ? `Because you love ${name} food`
    : `Close to the ${name} food you love`;
}

const SPECIAL = /biryani|butter masala|manchurian|tikka|popcorn|kadai|noodles|kathi|quesadilla/i;
const SHARE: Record<MealKind, number> = { breakfast: 0.25, lunch: 0.35, snack: 0.1, dinner: 0.3 };

export interface Taste {
  answers: Answers;
  /** Dishes AI chose, by slot. They count, but never override a rule. */
  favourites?: Map<string, string>;
  lessTime?: boolean;
  /** Dishes of the week before, to bring something new. */
  lastWeek?: Set<string>;
}

/** How well a dish suits a person in a slot, with the strongest reason in words. */
export function suit(dish: Dish, slot: Slot, taste: Taste): { score: number; reason: string } {
  const { answers } = taste;
  const { recipe } = dish;
  const reasons: [number, string][] = [];
  let score = 0;
  const say = (points: number, reason?: string) => {
    score += points;
    if (reason && points > 0) reasons.push([points, reason]);
  };

  const text = `${recipe.cuisine} ${recipe.title}`;
  const liked = answers.cuisines.find((c) =>
    CUISINE[c] ? CUISINE[c].test(text) : text.toLowerCase().includes(c.toLowerCase()),
  );
  if (liked) say(3, likedReason(liked, recipe.cuisine));
  else if (answers.cuisines.includes('mix')) say(1.5, 'Something different for a mixed week');

  const quick =
    answers.vibes.includes('quick') || answers.goals.includes('save_time') || taste.lessTime;
  if (quick) {
    if (dish.minutes <= 25) say(taste.lessTime ? 3 : 2, `Ready in ${dish.minutes} minutes`);
    else say(-(dish.minutes - 25) / (taste.lessTime ? 6 : 12));
  } else say(-Math.max(0, dish.minutes - 50) / 20);
  if (
    answers.vibes.includes('one_pot') &&
    (/one-pot|cooker/i.test(recipe.title) || recipe.equipment.length <= 2)
  ) {
    say(1.8, 'One pot, so there is less to wash');
  }
  if (answers.vibes.includes('light') && recipe.kcal <= 450)
    say(1.5, `Light, at about ${recipe.kcal} kcal each`);
  if (
    answers.vibes.includes('ghar_jaisa') &&
    /indian|karnataka|kerala|tamil|mangalore/i.test(recipe.cuisine) &&
    !SPECIAL.test(recipe.title)
  ) {
    say(1.2, 'Simple, home-style food');
  }
  const weekend = slot.day === 'Sat' || slot.day === 'Sun';
  if (SPECIAL.test(recipe.title)) {
    if (answers.vibes.includes('restaurant_style'))
      say(weekend ? 2.5 : 1.2, 'Restaurant style, made at home');
    if (answers.goals.includes('order_out_less')) say(1.2, 'As good as ordering in');
  }
  if (answers.goals.includes('eat_healthier')) {
    if (recipe.protein >= 20) say(1.2, `About ${recipe.protein} g of protein each`);
    if (recipe.tags.includes('High fibre')) say(1, 'High in fibre');
    if (recipe.kcal > 700) say(-1);
  }
  if (answers.goals.includes('learn_to_cook') && recipe.steps.length >= 5)
    say(0.5, 'A good one to learn');

  // Calories: gentle when kept simple, a real pull when the person set a target.
  const share = SHARE[slot.meal];
  const daily = answers.target.calories ?? 2000;
  const goal = daily * share;
  const custom = answers.target.mode === 'custom';
  if (slot.meal !== 'snack' || custom) {
    const off = Math.abs(recipe.kcal - goal) / goal;
    say(-off * (custom && answers.target.calories ? 5 : 1.2));
    if (custom && off < 0.15) say(1, `Close to your target, at about ${recipe.kcal} kcal`);
  }
  if (custom && answers.target.split) {
    const proteinShare = (recipe.protein * 4) / Math.max(1, recipe.kcal);
    say(-Math.abs(proteinShare - answers.target.split.protein / 100) * 8);
  }

  if (FITS[slot.meal][0] !== recipe.meal) say(-0.3);
  if (RICH.has(dish.main)) say(answers.diet === 'non_veg' && dish.main !== 'paneer' ? 1 : 0.5);
  if (recipe.variantKey) say(-0.5);
  if (taste.lastWeek?.has(recipe.id)) say(-2);
  if (taste.favourites?.get(slot.slot) === dish.id) say(3);

  const best = reasons.sort((a, b) => b[0] - a[0])[0];
  return { score, reason: best?.[1] ?? 'Fits your answers and your kitchen' };
}

export interface Goal {
  /** Paise. Null leaves the total free. */
  budget: number | null;
  /** How strongly cheap wins, in points for each ₹100. */
  thrift: number;
  /** Weight of taste. The lowest possible budget nearly ignores it. */
  taste: number;
  /** Stay close to these dishes. */
  from?: Picks;
  /** With money to spare, prefer the richer version. */
  richer?: boolean;
}

/** The first, hidden week: taste leads, and price counts per person so a big family eats as well as two. */
export const firstWeek = (people: number): Goal => ({
  budget: null,
  thrift: 0.8 / people,
  taste: 1,
});

export interface PlanInput {
  slots: Slot[];
  dishes: Dish[];
  shop: Shop;
  taste: Taste;
  /** Locked and cooked meals. */
  fixed: Picks;
}

/** Finds a good week by improving one meal at a time until nothing gets better. */
export function planWeek(input: PlanInput, goal: Goal): { picks: Picks; cost: number } {
  const { slots, dishes, shop, taste, fixed } = input;
  const keyIndex = new Map<string, number>();
  const keys: string[] = [];
  const lines = new Map<string, [number, number][]>();
  const linesOf = (dish: Dish) => {
    let out = lines.get(dish.id);
    if (!out) {
      out = [...dish.needs].map(([key, grams]) => {
        let at = keyIndex.get(key);
        if (at === undefined) {
          at = keys.push(key) - 1;
          keyIndex.set(key, at);
        }
        return [at, grams];
      });
      lines.set(dish.id, out);
    }
    return out;
  };

  const options = slots.map((slot) => {
    if (fixed.has(slot.slot)) {
      const dish = fixed.get(slot.slot) ?? null;
      return dish ? [{ dish, score: 0 }] : [];
    }
    return dishes
      .filter((d) => fitsSlot(d, slot))
      .map((dish) => {
        let score = suit(dish, slot, taste).score * goal.taste;
        const before = goal.from?.get(slot.slot);
        // Changing an ingredient is a smaller change than changing the dish.
        if (before && before.id !== dish.id) score -= before.recipe.id === dish.recipe.id ? 0.6 : 3;
        if (goal.richer && RICH.has(dish.main)) score += 2;
        if (goal.richer && dish.recipe.variantKey) score -= 1.5;
        return { dish, score };
      });
  });

  const twice = taste.answers.vibes.includes('cook_once_eat_twice');
  const run = (start: (number | null)[]) => {
    const picks = start;
    const totals: number[] = [];
    for (const list of options) for (const o of list) linesOf(o.dish);
    keys.forEach((_, i) => (totals[i] = 0));
    const price = (at: number, grams: number) => shop.buy(keys[at]!, grams)?.cost ?? 0;
    let cost = 0;
    const add = (dish: Dish, sign: 1 | -1) => {
      for (const [at, grams] of linesOf(dish)) {
        const now = totals[at]!;
        const next = Math.max(0, now + sign * grams);
        cost += (next > 0.01 ? price(at, next) : 0) - (now > 0.01 ? price(at, now) : 0);
        totals[at] = next;
      }
    };
    picks.forEach((p, i) => p !== null && add(options[i]![p]!.dish, 1));

    const worth = (i: number, choice: { dish: Dish; score: number }, total: number) => {
      let value = choice.score - (total / 10_000) * goal.thrift;
      if (goal.budget !== null && total > goal.budget) value -= 5 + (total - goal.budget) / 1500;
      for (let j = 0; j < slots.length; j++) {
        const other = j === i || picks[j] === null ? null : options[j]![picks[j]!]!.dish;
        if (!other) continue;
        const near = Math.abs(i - j);
        if (other.family === choice.dish.family) {
          const leftovers =
            twice &&
            near <= 2 &&
            slots[i]!.day !== slots[j]!.day &&
            slots[i]!.meal !== slots[j]!.meal;
          value += goal.taste * (leftovers ? 1.5 : slots[i]!.day === slots[j]!.day ? -8 : -4.5);
        } else if (near <= 1 && other.main === choice.dish.main && other.main !== 'veg')
          value -= 0.6 * goal.taste;
      }
      return value;
    };

    for (let pass = 0; pass < 12; pass++) {
      let moved = false;
      for (let i = 0; i < slots.length; i++) {
        const list = options[i]!;
        if (list.length < 2 && picks[i] !== null) continue;
        const current = picks[i] ?? null;
        if (current !== null) add(list[current]!.dish, -1);
        let best = -1;
        let bestValue = -Infinity;
        for (let c = 0; c < list.length; c++) {
          let total = cost;
          for (const [at, grams] of linesOf(list[c]!.dish)) {
            const now = totals[at]!;
            total += price(at, now + grams) - (now > 0.01 ? price(at, now) : 0);
          }
          const value = worth(i, list[c]!, total) + (c === current ? 1e-6 : 0);
          if (value > bestValue) [best, bestValue] = [c, value];
        }
        if (best >= 0) {
          picks[i] = best;
          add(list[best]!.dish, 1);
          if (best !== current) moved = true;
        }
      }
      if (!moved) break;
    }
    let value = 0;
    picks.forEach((p, i) => p !== null && (value += worth(i, options[i]![p]!, 0)));
    value -= (cost / 10_000) * goal.thrift;
    if (goal.budget !== null && cost > goal.budget) value -= 5 + (cost - goal.budget) / 1500;
    return { picks: [...picks], cost: Math.round(cost), value };
  };

  const fromStart = slots.map((slot, i) => {
    const before = goal.from?.get(slot.slot) ?? fixed.get(slot.slot);
    const at = before ? options[i]!.findIndex((o) => o.dish.id === before.id) : -1;
    return at >= 0 ? at : null;
  });
  // More than one starting point, because sharing packs makes the first good answer not always the best.
  const starts = [
    fromStart,
    ...[1, 7].map((k) =>
      options.map((list, i) =>
        fixed.has(slots[i]!.slot)
          ? list.length
            ? 0
            : null
          : list.length
            ? (i * k) % list.length
            : null,
      ),
    ),
  ];
  const result = starts.map((s) => run([...s])).sort((a, b) => b.value - a.value)[0]!;
  return {
    picks: new Map(
      slots.map((slot, i) => [
        slot.slot,
        result.picks[i] === null ? null : options[i]![result.picks[i]!]!.dish,
      ]),
    ),
    cost: result.cost,
  };
}

/** The cheapest week that still follows every rule. */
export const cheapestWeek = (input: PlanInput) =>
  [
    planWeek(input, { budget: null, thrift: 30, taste: 0.05 }),
    planWeek(input, { budget: null, thrift: 12, taste: 0 }),
  ].sort((a, b) => a.cost - b.cost)[0]!;

export const picksCost = (picks: Picks, shop: Shop) =>
  shop.basket([...picks.values()].filter((d) => d !== null).map((d) => d.needs));

/** Fits a budget from the week as it is: ingredients change first, then the dish. */
export function fitBudget(input: PlanInput, from: Picks, budget: number) {
  const now = picksCost(from, input.shop).total;
  const richer = budget > now;
  const fitted = planWeek(input, { budget, thrift: richer ? 0 : 0.3, taste: 1, from, richer });
  if (fitted.cost <= budget) return { ...fitted, fits: true };
  const lowest = cheapestWeek(input);
  return { ...lowest, fits: lowest.cost <= budget };
}
