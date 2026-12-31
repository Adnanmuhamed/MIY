import { z } from 'zod';
import { ALLERGIES } from '@miy/shared';
import {
  nameIndex,
  plainName,
  recipeInputSchema,
  toRecipe,
  type RecipeInput,
} from '../domain/recipes';
import type { Catalogue, FoodKind, Ingredient } from '../domain/types';
import type { Prisma } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';
import { askAi } from './ai';
import { forgetBook, getBook } from './catalogue';
import { getPrices } from './prices';
import { ZONES } from '../config/zones';

const AISLES = [
  'Vegetables',
  'Fruit',
  'Dairy and eggs',
  'Meat and fish',
  'Grains and dal',
  'Masala and basics',
  'Packets and sauces',
] as const;
const newIngredient = z.object({
  /** Exactly as the recipe writes it */
  name: z.string().min(1).max(80),
  label: z.string().min(1).max(40),
  aisle: z.enum(AISLES),
  kind: z.enum(['plant', 'dairy', 'egg', 'fish', 'meat']),
  allergens: z.array(z.enum([...ALLERGIES, 'mustard', 'coconut'])).default([]),
  /** Allergens a packaged version may hide */
  unsure: z.array(z.enum([...ALLERGIES, 'mustard', 'coconut'])).default([]),
  compound: z.boolean().default(false),
  scaling: z.enum(['linear', 'spice', 'salt', 'fat']).default('linear'),
  small: z.boolean().default(false),
  per100: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  piece: z.number().positive().nullable().default(null),
  search: z.string().min(2).max(60),
});
export const addRecipesSchema = z.object({
  recipes: z.array(recipeInputSchema).min(1).max(200),
  ingredients: z.array(newIngredient).default([]),
});
export type AddRecipes = z.infer<typeof addRecipesSchema>;

const toIngredient = (x: z.infer<typeof newIngredient>, verified: boolean): Ingredient => ({
  key: x.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40),
  label: x.label,
  names: [plainName(x.name), x.label.toLowerCase()],
  aisle: x.aisle,
  kind: x.kind,
  allergens: x.allergens,
  unsure: x.unsure,
  compound: x.compound,
  scaling: x.scaling,
  small: x.small,
  per100: x.per100,
  piece: x.piece,
  buy: null,
  pantry: null,
  words: [...new Set([x.label.toLowerCase(), plainName(x.name)])],
  search: x.search,
  verified,
});

const DIET_KINDS: Record<RecipeInput['diet'], FoodKind[]> = {
  Vegan: ['plant'],
  Vegetarian: ['plant', 'dairy'],
  Eggetarian: ['plant', 'dairy', 'egg'],
  'Non-vegetarian': ['plant', 'dairy', 'egg', 'fish', 'meat'],
};

export interface AddResult {
  added: string[];
  /** Kept out of menus until this is solved. */
  waiting: { id: string; why: string }[];
  newIngredients: string[];
}

/**
 * Adds recipes. New ingredients come with the request, or AI describes them; those facts stay
 * unconfirmed, so nobody with an allergy is given them. Each is priced before its recipe is used: the
 * planner leaves out any dish with an ingredient that has no price, and an area prices what is new the next
 * time someone there uses the app.
 */
export async function addRecipes(input: AddRecipes): Promise<AddResult> {
  const { catalogue } = await getBook();
  const known = nameIndex(catalogue);
  const missing = [
    ...new Set(input.recipes.flatMap((r) => r.ingredients.map((i) => plainName(i.name)))),
  ].filter((n) => !known.has(n));
  const fresh = input.ingredients
    .filter((i) => !known.has(plainName(i.name)))
    .map((i) => toIngredient(i, true));
  const left = missing.filter((n) => !fresh.some((f) => f.names.includes(n)));
  if (left.length) {
    const answer = await askAi({
      task: 'describe ingredients',
      schema: z.object({ ingredients: z.array(newIngredient) }),
      prompt: `Describe these recipe ingredients for an Indian grocery catalogue. Copy each name exactly. List every allergen it contains, and under "unsure" every allergen a packaged version might hide. When in doubt, add the allergen. per100 is [kcal, protein g, carbs g, fat g] in 100 g. "piece" is the grams of one item when it is sold by the piece. "search" is what to type in the Blinkit app.\n${left.join('\n')}`,
    });
    for (const item of answer?.ingredients ?? [])
      if (left.includes(plainName(item.name))) fresh.push(toIngredient(item, false));
  }
  const taken = new Set(catalogue.keys());
  for (const item of fresh) {
    while (taken.has(item.key)) item.key += '_2';
    taken.add(item.key);
    await prisma.ingredient.create({
      data: { key: item.key, data: item as unknown as Prisma.InputJsonValue },
    });
  }
  const all: Catalogue = new Map([...catalogue, ...fresh.map((f) => [f.key, f] as const)]);

  const result: AddResult = { added: [], waiting: [], newIngredients: fresh.map((f) => f.key) };
  const { table } = await getPrices(ZONES[0]!);
  for (const recipe of input.recipes) {
    const why: string[] = [];
    let active = true;
    try {
      const made = toRecipe(recipe, all);
      const wrong = made.ingredients.filter(
        (i) => !DIET_KINDS[recipe.diet].includes(all.get(i.key)!.kind),
      );
      if (wrong.length) {
        active = false;
        why.push(`marked ${recipe.diet}, but has ${wrong.map((w) => w.name).join(', ')}`);
      }
      const unpriced = made.ingredients
        .map((i) => all.get(i.key)!)
        .map((i) => i.buy?.key ?? i.key)
        .filter((key) => key !== 'water' && !table.has(key));
      if (unpriced.length) why.push(`no Blinkit price yet for ${unpriced.join(', ')}`);
    } catch (error) {
      why.push(error instanceof Error ? error.message : 'could not be read');
    }
    const data = recipe as unknown as Prisma.InputJsonValue;
    await prisma.$transaction([
      prisma.recipe.upsert({
        where: { id: recipe.id },
        create: { id: recipe.id, data, active },
        update: { data, active },
      }),
      // Changed versions were made from the old text.
      prisma.recipeVariant.deleteMany({ where: { recipeId: recipe.id } }),
    ]);
    if (why.length) result.waiting.push({ id: recipe.id, why: why.join('; ') });
    else result.added.push(recipe.id);
  }
  forgetBook();
  return result;
}
