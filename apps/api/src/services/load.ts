import type { Ingredient } from '../domain/types';
import type { RecipeInput } from '../domain/recipes';
import type { Prisma } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';

const json = (value: unknown) => value as Prisma.InputJsonValue;

/** Puts the recipe book in the database. Safe to run again; recipes added later are not touched. */
export async function loadCatalogue(ingredients: Ingredient[], recipes: RecipeInput[]) {
  await prisma.$transaction([
    ...ingredients.map((i) =>
      prisma.ingredient.upsert({
        where: { key: i.key },
        create: { key: i.key, data: json(i) },
        update: { data: json(i) },
      }),
    ),
    ...recipes.map((r) =>
      prisma.recipe.upsert({
        where: { id: r.id },
        create: { id: r.id, data: json(r) },
        update: { data: json(r) },
      }),
    ),
    prisma.recipeVariant.deleteMany({ where: { recipeId: { in: recipes.map((r) => r.id) } } }),
  ]);
}
