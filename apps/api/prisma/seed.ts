import { readFileSync } from 'node:fs';
import { INGREDIENTS } from '../data/ingredients';
import { recipeInputSchema } from '../src/domain/recipes';
import { prisma } from '../src/lib/prisma';
import { loadCatalogue } from '../src/services/load';

async function main() {
  const recipes = (
    JSON.parse(readFileSync(new URL('../data/recipes.json', import.meta.url), 'utf8')) as unknown[]
  ).map((r) => recipeInputSchema.parse(r));
  await loadCatalogue(INGREDIENTS, recipes);
  console.log(`Seed complete: ${recipes.length} recipes, ${INGREDIENTS.length} ingredients`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
