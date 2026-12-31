import { z } from 'zod';
import type { Catalogue, Recipe } from './types';

/** One recipe as it is written in the book, and as new recipes are added. */
export const recipeInputSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/),
  title: z.string().min(2).max(120),
  meal: z.enum(['Breakfast', 'Lunch & mains', 'Dinner', 'Sides', 'Snacks & drinks']),
  cuisine: z.string().min(2).max(60),
  diet: z.enum(['Vegan', 'Vegetarian', 'Eggetarian', 'Non-vegetarian']),
  tags: z.array(z.string()).default([]),
  serves: z.number().int().min(1).max(12),
  activeMin: z.number().int().min(1).max(600),
  waitingMin: z.number().int().min(0).default(0),
  kcal: z.number().min(0).max(3000),
  protein: z.number().min(0).max(300),
  ingredients: z
    .array(
      z.object({
        name: z.string().min(1).max(80),
        quantity: z.string().min(1).max(80),
        grams: z.number().positive(),
      }),
    )
    .min(1),
  steps: z.array(z.string().min(3)).min(1),
  videos: z.array(z.url()).default([]),
  safety: z.string().optional(),
  makeItVegan: z.string().optional(),
  allergens: z.array(z.string()).default([]),
  equipment: z.array(z.string()).default([]),
  art: z.string().optional(),
});
export type RecipeInput = z.infer<typeof recipeInputSchema>;

const ALLERGEN: Record<string, string> = {
  egg: 'eggs',
  milk: 'dairy',
  peanut: 'peanuts',
  'tree nuts': 'tree_nuts',
  soya: 'soy',
};
export const allergenId = (name: string) => {
  const low = name.toLowerCase();
  return ALLERGEN[low] ?? low.replace(/ /g, '_');
};

export const plainName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\s*\(optional\)/, '')
    .trim();

/** Pictures from the approved design, used only where the dish really is what the photo shows. */
const ART: Record<string, string> = {
  R01: 'photo:masala_omelette',
  R03: 'photo:besan_chilla',
  R04: 'photo:poha',
  R05: 'photo:masala_dosa',
  R07: 'photo:idli_sambar',
  R30: 'photo:upma',
  R08: 'photo:rajma_chawal',
  R10: 'photo:veg_pulao',
  R12: 'photo:lemon_rice',
  R13: 'photo:egg_bhurji_roti',
  R14A: 'photo:chicken_curry_rice',
  R24A: 'photo:chicken_pulao',
  R25: 'photo:sambar_rice',
  R26: 'photo:paneer_butter_masala',
  R32: 'photo:fish_curry_rice',
  R15: 'photo:egg_curry_rice',
  R16: 'photo:bhindi_roti',
  R18: 'photo:moong_khichdi',
  R44: 'photo:tomato_rasam_rice',
  R33: 'photo:fish_curry_rice',
  // Drawings, where the title alone would pick a poor one.
  R06: 'art:north_indian',
  R09A: 'art:non_veg',
  R14B: 'art:restaurant_style',
  R21: 'art:vegan',
  R24B: 'art:one_pot',
  R31: 'art:non_veg',
  R34: 'art:west_indian',
  R35A: 'art:snack',
  R35B: 'art:snack',
  R36: 'art:one_pot',
  R38A: 'art:restaurant_style',
  R38B: 'art:restaurant_style',
  R41: 'art:brinjal',
  R42: 'art:one_pot',
  R45: 'art:vegan',
};
const drawingFor = (r: RecipeInput) => {
  const text = `${r.title} ${r.cuisine}`.toLowerCase();
  if (/chinese|noodle|manchurian/.test(text)) return 'art:indo_chinese';
  if (/mexican|burrito|quesadilla/.test(text)) return 'art:mexican';
  if (/pasta|italian/.test(text)) return 'art:italian';
  if (/salad|soup|bowl/.test(text)) return 'art:light';
  if (/toast|oats|melt|continental/.test(text)) return 'art:continental';
  if (/coffee|chai/.test(text)) return 'art:snack';
  if (/omelette|egg/.test(text)) return 'art:egg';
  if (/paratha|roll|bhakri|chapati/.test(text)) return 'art:atta';
  if (/paneer/.test(text)) return 'art:paneer';
  if (/rice|pulao|biryani|bath/.test(text)) return 'art:rice';
  return 'art:ghar_jaisa';
};

/** Titles carry the count for one person ("3-Egg", "makes 4"), which is wrong for anyone else. */
export const dishName = (title: string) =>
  title
    .replace(/\s*\((makes \d+|\d+ idlis|vegetable rava upma)\)/i, '')
    .replace(/\b\d+-Egg\b/, 'Egg')
    .replace(/\bBachelor /, '')
    .trim();

export class UnknownIngredientError extends Error {
  constructor(public readonly names: string[]) {
    super(`Ingredients not in the catalogue: ${names.join(', ')}`);
  }
}

/** Every name a recipe can use for an ingredient. Everyday words count when no exact name claims them. */
export function nameIndex(catalogue: Catalogue): Map<string, string> {
  const index = new Map<string, string>();
  for (const item of catalogue.values()) for (const name of item.names) index.set(name, item.key);
  // The raw form first: "rice" is raw rice, not cooked.
  for (const item of [...catalogue.values()].sort((a, b) => Number(!!a.buy) - Number(!!b.buy))) {
    for (const word of item.words) if (!index.has(word)) index.set(word, item.key);
  }
  return index;
}

export function toRecipe(input: RecipeInput, catalogue: Catalogue): Recipe {
  const byName = nameIndex(catalogue);
  const missing = input.ingredients
    .filter((i) => !byName.has(plainName(i.name)))
    .map((i) => i.name);
  if (missing.length) throw new UnknownIngredientError(missing);
  const makes = /makes (\d+)/i.exec(input.title) ?? /\((\d+) idlis\)/.exec(input.title);
  return {
    id: input.id,
    title: input.title,
    name: dishName(input.title),
    meal: input.meal,
    cuisine: input.cuisine,
    tags: input.tags,
    serves: input.serves,
    makes: makes ? Number(makes[1]) : null,
    activeMin: input.activeMin,
    waitingMin: input.waitingMin,
    kcal: input.kcal,
    protein: input.protein,
    ingredients: input.ingredients.map((i) => ({
      key: byName.get(plainName(i.name))!,
      name: i.name.replace(/\s*\(optional\)/, ''),
      quantity: i.quantity,
      grams: i.grams,
      optional: /\(optional\)/.test(i.name),
    })),
    steps: input.steps,
    videos: input.videos,
    safety: input.safety ?? null,
    allergens: input.allergens.map(allergenId),
    equipment: input.equipment,
    art: input.art ?? ART[input.id] ?? drawingFor(input),
    variantKey: null,
    changeNote: null,
  };
}
