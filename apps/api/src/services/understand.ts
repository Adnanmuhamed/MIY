import { ALLERGIES, type Answers, type UnderstandInput, type UnderstandResult } from '@miy/shared';
import { z } from 'zod';
import { allergyGroup, findIngredients, plain, splitWords, type Meanings } from '../domain/profile';
import { CUISINES } from '../domain/planner';
import type { Catalogue } from '../domain/types';
import { prisma } from '../lib/prisma';
import { aiReady, askAi, typed } from './ai';

type Field = UnderstandInput['field'];
const PANTRY = ['rice', 'atta', 'dal', 'oil', 'masalas'];
const FOOD: Field[] = ['allergies', 'dislikes', 'pantry'];

const knownByRule = (field: Field, word: string, catalogue: Catalogue) =>
  (field === 'allergies' && !!allergyGroup(word)) ||
  (field === 'pantry' && PANTRY.includes(word)) ||
  (field === 'cuisines' && (word === 'mix' || CUISINES.includes(word.replace(/ /g, '_')))) ||
  (field !== 'cuisines' && findIngredients(word, catalogue).length > 0);

const answerSchema = z.object({
  words: z.array(z.object({ word: z.string(), ids: z.array(z.string()) })),
});

/** Works out words the rules do not know, once, and remembers them for everyone. */
export async function learnWords(
  field: Field,
  words: string[],
  catalogue: Catalogue,
): Promise<Meanings> {
  const meanings: Meanings = new Map();
  const unknown = [...new Set(words.map(plain))].filter(
    (w) => w && !knownByRule(field, w, catalogue),
  );
  if (!unknown.length || field === 'stores') return meanings;
  const saved = await prisma.wordMeaning.findMany({ where: { field, word: { in: unknown } } });
  for (const row of saved)
    meanings.set(
      `${field}:${row.word}`,
      row.ids.filter(
        (id) =>
          catalogue.has(id) ||
          !FOOD.includes(field) ||
          (ALLERGIES as readonly string[]).includes(id),
      ),
    );
  const ask = unknown.filter((w) => !meanings.has(`${field}:${w}`)).slice(0, 12);
  if (!ask.length || !aiReady()) return meanings;
  const allowed =
    field === 'cuisines'
      ? CUISINES
      : [...catalogue.keys(), ...(field === 'allergies' ? ALLERGIES : [])];
  const answer = await askAi({
    task: 'understand words',
    schema: answerSchema,
    timeoutMs: 15_000,
    shared: `Ingredient keys and names:\n${[...catalogue.values()].map((i) => `${i.key}: ${i.label}`).join('\n')}`,
    prompt: `A person in Bengaluru typed these words for "${field}". They may be in English, Hindi, Kannada, Tamil, Telugu or misspelt. For each, list every matching id${
      field === 'cuisines'
        ? ` from: ${CUISINES.join(', ')}`
        : field === 'allergies'
          ? `, using ingredient keys and these groups: ${ALLERGIES.join(', ')}. Include every ingredient that contains it`
          : ' from the ingredient keys'
    }. Use an empty list when nothing matches or you are not sure.\n${ask.map((w) => typed(w)).join('\n')}`,
  });
  for (const row of answer?.words ?? []) {
    const word = plain(row.word);
    if (!ask.includes(word)) continue;
    const ids = row.ids.filter((id) => allowed.includes(id));
    meanings.set(`${field}:${word}`, ids);
    await prisma.wordMeaning.upsert({
      where: { field_word: { field, word } },
      create: { field, word, ids },
      update: {},
    });
  }
  return meanings;
}

export async function meaningsFor(answers: Answers, catalogue: Catalogue): Promise<Meanings> {
  const all = await Promise.all([
    learnWords('allergies', splitWords(answers.allergies.otherText), catalogue),
    learnWords('dislikes', answers.dislikes, catalogue),
    learnWords('cuisines', answers.cuisines, catalogue),
    learnWords('pantry', answers.pantry, catalogue),
  ]);
  return new Map(all.flatMap((m) => [...m]));
}

const GROUP_NAMES: Record<string, string> = {
  dairy: 'milk and dairy',
  gluten: 'gluten',
  peanuts: 'peanuts',
  tree_nuts: 'tree nuts',
  eggs: 'eggs',
  fish: 'fish',
  shellfish: 'shellfish',
  soy: 'soy',
  sesame: 'sesame',
  mustard: 'mustard',
  coconut: 'coconut',
};

/** What the typed words mean to the app, to show under the box. */
export async function understand(
  input: UnderstandInput,
  catalogue: Catalogue,
): Promise<UnderstandResult> {
  const words = splitWords(input.text);
  const result: UnderstandResult = { understood: [], unknown: [] };
  if (input.field === 'stores')
    return { understood: words.map((w) => ({ word: w, meaning: w })), unknown: [] };
  const meanings = await learnWords(input.field, words, catalogue);
  for (const word of words) {
    const group = input.field === 'allergies' ? allergyGroup(word) : undefined;
    const ids = group
      ? [group]
      : [...findIngredients(word, catalogue), ...(meanings.get(`${input.field}:${word}`) ?? [])];
    if (
      input.field === 'cuisines'
        ? knownByRule('cuisines', word, catalogue)
        : PANTRY.includes(word) && input.field === 'pantry'
    ) {
      result.understood.push({ word, meaning: word });
    } else if (ids.length) {
      const names = [
        ...new Set(
          ids.map(
            (id) =>
              GROUP_NAMES[id] ?? catalogue.get(id)?.label.toLowerCase() ?? id.replace(/_/g, ' '),
          ),
        ),
      ];
      result.understood.push({ word, meaning: names.slice(0, 4).join(', ') });
    } else result.unknown.push(word);
  }
  return result;
}
