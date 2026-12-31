/** Loads the 62 recipes and the ingredient list. Run after migrations, in any environment. */
import { readFileSync } from 'node:fs';
import { INGREDIENTS } from '../data/ingredients';
import { recipeInputSchema } from '../src/domain/recipes';
import { prisma } from '../src/lib/prisma';
import { loadCatalogue } from '../src/services/load';

const recipes = (
  JSON.parse(readFileSync(new URL('../data/recipes.json', import.meta.url), 'utf8')) as unknown[]
).map((r) => recipeInputSchema.parse(r));
await loadCatalogue(INGREDIENTS, recipes);
console.log(`Loaded ${recipes.length} recipes and ${INGREDIENTS.length} ingredients`);
await prisma.$disconnect();
