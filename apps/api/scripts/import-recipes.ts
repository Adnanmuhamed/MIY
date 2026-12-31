/** Adds recipes from a JSON file: npm run recipes:import -w @miy/api -- new-recipes.json */
import { readFileSync } from 'node:fs';
import { prisma } from '../src/lib/prisma';
import { addRecipes, addRecipesSchema } from '../src/services/recipes';

const file = process.argv[2];
if (!file) throw new Error('Give the path of a JSON file');
const data: unknown = JSON.parse(readFileSync(file, 'utf8'));
console.log(
  JSON.stringify(
    await addRecipes(addRecipesSchema.parse(Array.isArray(data) ? { recipes: data } : data)),
    null,
    2,
  ),
);
await prisma.$disconnect();
