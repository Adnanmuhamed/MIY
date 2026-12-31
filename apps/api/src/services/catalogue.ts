import type { Catalogue, Ingredient, Recipe } from '../domain/types';
import { recipeInputSchema, toRecipe, UnknownIngredientError } from '../domain/recipes';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';

/** Recipes added by another process show up within this time; ones added here, at once. */
const FRESH_MS = 60_000;

interface Loaded {
  catalogue: Catalogue;
  recipes: Recipe[];
  at: number;
}
let loaded: Promise<Loaded> | null = null;
let loadedAt = 0;

async function load(): Promise<Loaded> {
  const [items, rows] = await Promise.all([
    prisma.ingredient.findMany({ orderBy: { key: 'asc' } }),
    prisma.recipe.findMany({ where: { active: true }, orderBy: { id: 'asc' } }),
  ]);
  const catalogue: Catalogue = new Map(items.map((i) => [i.key, i.data as unknown as Ingredient]));
  const recipes: Recipe[] = [];
  for (const row of rows) {
    try {
      recipes.push(toRecipe(recipeInputSchema.parse(row.data), catalogue));
    } catch (error) {
      // One bad recipe must not stop the others.
      logger.warn(
        {
          recipe: row.id,
          missing: error instanceof UnknownIngredientError ? error.names : undefined,
        },
        'Recipe left out',
      );
    }
  }
  return { catalogue, recipes, at: Date.now() };
}

export function getBook(): Promise<Loaded> {
  if (!loaded || Date.now() - loadedAt > FRESH_MS) {
    loadedAt = Date.now();
    loaded = load().catch((error) => {
      loaded = null;
      throw error;
    });
  }
  return loaded;
}
export const forgetBook = () => {
  loaded = null;
};
