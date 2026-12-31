import type { Answers } from '@miy/shared';
import type { Catalogue, Profile } from './types';

/** Everyday words for the allergen groups of question 8. */
const GROUPS: Record<string, string> = {
  milk: 'dairy',
  dairy: 'dairy',
  lactose: 'dairy',
  casein: 'dairy',
  gluten: 'gluten',
  wheat: 'gluten',
  atta: 'gluten',
  maida: 'gluten',
  barley: 'gluten',
  celiac: 'gluten',
  peanut: 'peanuts',
  peanuts: 'peanuts',
  groundnut: 'peanuts',
  groundnuts: 'peanuts',
  nut: 'tree_nuts',
  nuts: 'tree_nuts',
  'tree nuts': 'tree_nuts',
  almond: 'tree_nuts',
  almonds: 'tree_nuts',
  cashew: 'tree_nuts',
  cashews: 'tree_nuts',
  walnut: 'tree_nuts',
  walnuts: 'tree_nuts',
  pistachio: 'tree_nuts',
  pistachios: 'tree_nuts',
  hazelnut: 'tree_nuts',
  egg: 'eggs',
  eggs: 'eggs',
  fish: 'fish',
  seafood: 'fish',
  shellfish: 'shellfish',
  prawn: 'shellfish',
  prawns: 'shellfish',
  shrimp: 'shellfish',
  crab: 'shellfish',
  soy: 'soy',
  soya: 'soy',
  tofu: 'soy',
  sesame: 'sesame',
  til: 'sesame',
  mustard: 'mustard',
  rai: 'mustard',
  coconut: 'coconut',
};

export const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^\p{L}\s-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
export const splitWords = (text: string) =>
  text
    .split(/,|;|\n|\band\b|&|\//i)
    .map(plain)
    .filter(Boolean);

/** Ingredients a word stands for: "paneer", "haldi", "dal". */
export function findIngredients(word: string, catalogue: Catalogue): string[] {
  const w = plain(word);
  if (!w) return [];
  const singular = w.replace(/(?<=\w{3})(es|s)$/, '');
  const same = (other: string) =>
    other === w || other === singular || other.replace(/(?<=\w{3})(es|s)$/, '') === singular;
  return [...catalogue.values()]
    .filter((i) => [...i.words, ...i.names, i.label.toLowerCase()].some(same))
    .map((i) => i.key);
}

/** Bought things that are made with a food, by its name: someone avoiding garlic avoids these too. */
const MADE_WITH: Record<string, string[]> = {
  garlic: [
    'gg_paste',
    'chili_sauce',
    'green_chutney',
    'ketchup',
    'pav_bhaji_masala',
    'chole_masala',
    'biryani_masala',
  ],
  onion: ['ketchup', 'pav_bhaji_masala', 'chole_masala', 'biryani_masala'],
  ginger: ['gg_paste', 'green_chutney'],
  coriander: ['green_chutney'],
  mint: ['green_chutney'],
  tomato: ['ketchup'],
};
/** For an allergy, the flour or flakes of a grain count as the grain. */
const FROM_GRAIN: Record<string, string[]> = {
  rice: ['rice_flour', 'batter', 'poha'],
  corn: ['cornflour'],
};
const withHidden = (keys: string[], catalogue: Catalogue, allergy: boolean) => [
  ...keys,
  ...keys
    .flatMap((k) => [...(MADE_WITH[k] ?? []), ...(allergy ? (FROM_GRAIN[k] ?? []) : [])])
    .filter((k) => catalogue.has(k)),
];

/** What AI understood earlier, as "field:word" -> ids. */
export type Meanings = Map<string, string[]>;

export const allergyGroup = (word: string) =>
  GROUPS[word] ?? GROUPS[word.replace(/ (allergy|seeds?|leaves|flour)$/, '')];

export function buildProfile(
  answers: Answers,
  catalogue: Catalogue,
  meanings: Meanings = new Map(),
): Profile {
  const allergens = new Set<string>(answers.allergies.items);
  const allergyKeys = new Set<string>();
  const unknownAllergies: string[] = [];
  for (const word of splitWords(answers.allergies.otherText)) {
    const group = allergyGroup(word);
    if (group) allergens.add(group);
    // Someone allergic to one seafood by a general word should not get the other kind.
    if (word === 'seafood') allergens.add('shellfish');
    const keys = withHidden(findIngredients(word, catalogue), catalogue, true);
    keys.forEach((key) => allergyKeys.add(key));
    // AI may add foods to avoid, but the word still counts as unknown, so packaged mixes stay out.
    for (const id of meanings.get(`allergies:${word}`) ?? [])
      (catalogue.has(id) ? allergyKeys : allergens).add(id);
    if (!group && !keys.length) unknownAllergies.push(word);
  }
  const dislikeKeys = new Set(
    answers.dislikes.flatMap((word) => {
      const found = findIngredients(word, catalogue);
      return withHidden(
        found.length ? found : (meanings.get(`dislikes:${plain(word)}`) ?? []),
        catalogue,
        false,
      );
    }),
  );
  return {
    diet: answers.diet,
    allergens: [...allergens],
    allergyKeys: [...allergyKeys],
    unknownAllergies,
    dislikeKeys: [...dislikeKeys],
    kitchen: answers.kitchen,
  };
}

/** Question 13: the five groups, plus anything typed that we know. */
export function pantrySet(
  answers: Answers,
  catalogue: Catalogue,
  meanings: Meanings = new Map(),
): Set<string> {
  const known = ['rice', 'atta', 'dal', 'oil', 'masalas'];
  const home = new Set<string>();
  for (const word of answers.pantry) {
    if (known.includes(word)) home.add(word);
    else
      for (const key of [
        ...findIngredients(word, catalogue),
        ...(meanings.get(`pantry:${plain(word)}`) ?? []),
      ])
        home.add(catalogue.get(key)?.buy?.key ?? key);
  }
  return home;
}
