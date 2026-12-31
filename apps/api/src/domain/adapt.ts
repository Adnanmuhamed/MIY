import type { Diet } from '@miy/shared';
import { ingredientProblems, kitchenProblems, recipeProblems, type Problem } from './safety';
import { METHODS } from './methods';
import type { Catalogue, Profile, Recipe, RecipeIngredient } from './types';

export type Change =
  { op: 'remove'; key: string } | { op: 'swap'; from: string; to: string } | { op: 'pot' };

interface Swap {
  to: string;
  /** Grams of the new ingredient for one gram of the old. */
  ratio: number;
  /** Leave out when the dish is built around the original. */
  notIn?: RegExp;
  onlyIn?: RegExp;
}

/** Swaps that are cooked the same way, so the steps only need the new name. Best choice first. */
export const SWAPS: Record<string, Swap[]> = {
  paneer: [{ to: 'tofu', ratio: 1 }],
  tofu: [{ to: 'paneer', ratio: 0.9 }],
  ghee: [{ to: 'oil', ratio: 1 }],
  butter: [{ to: 'oil', ratio: 0.9 }],
  milk: [{ to: 'soy_milk', ratio: 1, notIn: /coffee|chai/i }],
  mustard: [{ to: 'cumin', ratio: 0.6 }],
  chapati: [{ to: 'jowar_roti', ratio: 1, notIn: /roll|burrito|quesadilla/i }],
  garam_masala: [{ to: 'coriander_powder', ratio: 1 }],
  chaat_masala: [{ to: 'amchur', ratio: 0.6 }],
  coconut_oil: [{ to: 'oil', ratio: 1 }],
  soya: [{ to: 'paneer', ratio: 2, notIn: /soya/i }],
  basmati: [{ to: 'rice', ratio: 1, notIn: /biryani/i }],
  rava: [{ to: 'rice_flour', ratio: 0.9, onlyIn: /fry/i }],
  cashews: [{ to: 'peanuts', ratio: 1, notIn: /paneer butter/i }],
  peanuts: [{ to: 'roasted_chana', ratio: 1 }],
  almond_butter: [{ to: 'peanut_butter', ratio: 1 }],
  peanut_butter: [{ to: 'almond_butter', ratio: 1, notIn: /peanut/i }],
  hung_curd: [{ to: 'curd', ratio: 1.2 }],
  gg_paste: [{ to: 'ginger', ratio: 0.8 }],
};

/** In these dishes even a small ingredient is what the dish is. */
const CORE: Record<string, RegExp> = {
  peanuts: /peanut/i,
  cheese: /cheese|melt/i,
  cashews: /paneer butter/i,
  apple: /apple/i,
  drumstick: /^$/,
  sugar: /coffee/i,
  sesame: /^$/,
};

/** Dishes that still work without onion or garlic, because something else gives them body and taste. */
const WORKS_WITHOUT: Record<string, Set<string>> = {
  onion: new Set(
    'R01 R03 R04 R05 R07 R08 R09A R09B R10 R11A R11B R13 R14B R16 R19A R19B R21 R26 R27 R30 R31 R36 R37 R40A R40B R41 R42 R43 R46 R47 R49'.split(
      ' ',
    ),
  ),
  garlic: new Set('R16 R18 R20A R20B R27 R28A R28B R44 R48'.split(' ')),
};

const list = (words: string[]) =>
  [...words]
    .sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[/()]/g, '\\$&'))
    .join('|');

/** Words that can stand for an ingredient in this recipe's steps, not claimed by another ingredient in it. */
function wordsFor(recipe: Recipe, key: string, catalogue: Catalogue): string[] {
  const words = catalogue.get(key)!.words;
  const others = recipe.ingredients
    .filter((i) => i.key !== key)
    .flatMap((i) => catalogue.get(i.key)!.words);
  return words.filter((w) => !others.includes(w));
}

/** Signs that taking a word out left half a sentence. */
const BROKEN =
  /\b(the|with|fry|and|add|a) (and|then|until|for|into)\b|\b(the|with|and|fry|add)[.,]|,,|, \.|^\w+, /i;

/** Takes one item out of the lists in a step. Returns null when the sentence cannot be mended. */
function dropWord(step: string, words: string[]): string | null {
  const w = `(?:\\d+ |half the )?(?:crushed |sliced |mashed |chopped |remaining |red )*(?:${list(words)})s?`;
  const mention = new RegExp(`\\b${w}\\b`, 'i');
  const kept: string[] = [];
  for (const sentence of step.split(/(?<=\.) (?=[A-Z])/)) {
    if (!mention.test(sentence)) {
      kept.push(sentence);
      continue;
    }
    // A sentence that is only about this ingredient can go: "Top with coriander."
    const only = new RegExp(`^(Top|Finish|Sprinkle|Garnish) with (the )?${w}\\.$`, 'i');
    if (only.test(sentence)) continue;
    // So can one that only cooks it: "Add the onion and cook until soft."
    if (new RegExp(`^(Add|Fry) the ${w} (and cook )?until [a-z ]+\\.$`, 'i').test(sentence))
      continue;
    const fixed = sentence
      .replace(new RegExp(`fry the ${w}, then `, 'i'), '')
      .replace(new RegExp(` with (?:the )?${w}(?=\\.|, then)`, 'i'), '')
      .replace(new RegExp(`, (?:the )?${w} and `, 'i'), ' and ')
      .replace(new RegExp(`, (?:the )?${w}(?=,)`, 'i'), '')
      .replace(new RegExp(`, ([^,.]+?) and (?:the )?${w}\\b`, 'i'), ' and $1')
      .replace(new RegExp(`\\b(the |with the |with )?${w}, (?=[a-z])`, 'i'), '$1')
      .replace(new RegExp(`\\b(the |with the |with )?${w} and (the )?(?=[a-z])`, 'i'), '$1$2')
      .replace(new RegExp(`([a-z)]) and (?:the )?${w}\\b`, 'i'), '$1')
      .replace(/\bthe the\b/g, 'the')
      .replace(/, then add the let (it|them) pop/, '');
    if (!mention.test(fixed) && !BROKEN.test(fixed)) {
      kept.push(fixed);
      continue;
    }
    const ghee = new RegExp(`^Fry the ${w} in the (ghee|oil) and toss with`, 'i');
    if (ghee.test(sentence)) {
      kept.push(sentence.replace(ghee, 'Warm the $1 and toss it with'));
      continue;
    }
    const pop = new RegExp(`,? (?:fry|pop) the ${w}, then `, 'i');
    if (pop.test(sentence)) {
      kept.push(sentence.replace(pop, ', '));
      continue;
    }
    return null;
  }
  return kept.join(' ').replace(/\s+/g, ' ').trim();
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function swapWords(text: string, from: string[], to: string): string {
  return text.replace(new RegExp(`\\b(${list(from)})\\b`, 'gi'), (found) =>
    /^[A-Z]/.test(found) ? capital(to) : to,
  );
}

function shift(recipe: Recipe, catalogue: Catalogue, key: string, grams: number) {
  const [kcal, protein] = catalogue.get(key)!.per100;
  recipe.kcal += (kcal * grams) / 100 / recipe.serves;
  recipe.protein += (protein * grams) / 100 / recipe.serves;
}

/** The allergen line of a changed recipe comes only from what is in it now. */
function relist(recipe: Recipe, original: Recipe, catalogue: Catalogue) {
  const brought = (r: Recipe) =>
    new Set(
      r.ingredients.flatMap((i) => {
        const item = catalogue.get(i.key)!;
        return [
          ...item.allergens,
          ...(item.buy ? (catalogue.get(item.buy.key)?.allergens ?? []) : []),
        ];
      }),
    );
  const before = brought(original);
  const now = brought(recipe);
  // An allergen the book lists that no ingredient explains is kept, to be careful.
  recipe.allergens = [
    ...new Set([...original.allergens.filter((a) => now.has(a) || !before.has(a)), ...now]),
  ];
}

function applyPot(recipe: Recipe): boolean {
  if (!recipe.equipment.includes('Pressure cooker')) return false;
  const beans = /rajma|chickpea|chole/i.test(recipe.title);
  const riceOnly = !beans && !recipe.steps.some((s) => /Pressure-cook/.test(s));
  const minutes = beans ? '75–90' : riceOnly ? '15' : '35–40';
  recipe.steps = recipe.steps.map((step) =>
    step
      .replace(
        /Pressure-cook (.*?) for [\d–]+ whistles/,
        `Cook $1 in a covered pot on low heat for ${minutes} minutes until soft, adding hot water if it dries out`,
      )
      .replace(
        /Cook for 6 whistles, then 10–15 minutes on low\./,
        `Cover and simmer for ${minutes} minutes, adding hot water when needed, until the beans are completely soft.`,
      )
      .replace(
        /Cook for \d+ whistles on medium/,
        `Cover tightly and cook on the lowest heat for ${minutes} minutes until the rice is soft and the water is gone`,
      )
      .replace(/If not, cook [\d–]+ more whistles/, 'If not, boil 15 more minutes and check again')
      .replace(/Let the pressure drop on its own/, 'Rest it covered for 5 minutes')
      .replace(/\b(a|the) (pressure )?cooker\b/g, 'a deep pot with a tight lid'),
  );
  recipe.equipment = [
    ...new Set(recipe.equipment.map((t) => (t === 'Pressure cooker' ? 'Deep pot with lid' : t))),
  ];
  recipe.activeMin += beans ? 45 : riceOnly ? 10 : 25;
  return !recipe.steps.some((s) => /whistle|pressure/i.test(s));
}

/** Applies changes one by one. Null means a rule cannot do it well, so the dish is left to AI or dropped. */
export function applyChanges(
  original: Recipe,
  changes: Change[],
  catalogue: Catalogue,
): Recipe | null {
  const recipe: Recipe = structuredClone(original);
  const notes: string[] = [];
  for (const change of changes) {
    if (change.op === 'pot') {
      if (!applyPot(recipe)) return null;
      notes.push('Cooked in a pot, no pressure cooker');
      continue;
    }
    const key = change.op === 'remove' ? change.key : change.from;
    const at = recipe.ingredients.findIndex((i) => i.key === key);
    if (at < 0) return null;
    const old = recipe.ingredients[at]!;
    const words = wordsFor(recipe, key, catalogue);
    const label = catalogue.get(key)!.label.toLowerCase();
    if (change.op === 'remove') {
      const steps: string[] = [];
      for (const step of recipe.steps) {
        const fixed = words.length ? dropWord(step, words) : step;
        if (fixed === null) return null;
        if (fixed) steps.push(fixed);
      }
      recipe.steps = steps;
      recipe.ingredients.splice(at, 1);
      shift(recipe, catalogue, key, -old.grams);
      notes.push(`Made without ${label}`);
    } else {
      const to = catalogue.get(change.to);
      const method = METHODS[original.id]?.find((m) => m.from === key && m.to === change.to);
      if (to && method) {
        // Cooked differently, so the whole method is written out.
        recipe.ingredients[at] = {
          key: to.key,
          name: to.label,
          quantity: method.quantity,
          grams: method.grams,
          optional: false,
        };
        recipe.steps = [...method.steps];
        recipe.name = method.name;
        recipe.title = method.name;
        recipe.activeMin = method.activeMin;
        recipe.safety = null;
        recipe.videos = [];
        recipe.art = 'art:egg';
        if (!recipe.equipment.includes('Pot')) recipe.equipment.push('Pot');
        shift(recipe, catalogue, key, -old.grams);
        shift(recipe, catalogue, change.to, method.grams);
        notes.push(`Made with ${to.label.toLowerCase()} instead of ${label}`);
        continue;
      }
      const swap = SWAPS[key]?.find((s) => s.to === change.to);
      if (!to || !swap) return null;
      // The photo shows the original dish.
      if (['paneer', 'tofu'].includes(key))
        recipe.art = change.to === 'paneer' ? 'art:paneer' : 'art:light';
      const word = to.words[0]!;
      const grams = Math.round(old.grams * swap.ratio * 10) / 10;
      recipe.steps = recipe.steps.map((s) => swapWords(s, words, word));
      // "Ghee Rice" cooked in oil is simply rice, not "Oil Rice".
      const rename = (name: string) =>
        word === 'oil'
          ? name.replace(new RegExp(`\\b(${list(words)}) `, 'gi'), '')
          : swapWords(name, words, capital(word));
      recipe.name = rename(recipe.name);
      recipe.title = rename(recipe.title);
      const twin = recipe.ingredients.find((i) => i.key === change.to);
      if (twin) {
        // Two lines of the same thing become one.
        twin.quantity = mergeQuantity(twin, grams, to.piece);
        twin.grams += grams;
        recipe.ingredients.splice(at, 1);
      } else {
        recipe.ingredients[at] = {
          key: to.key,
          name: to.label,
          quantity:
            Math.abs(swap.ratio - 1) < 0.15
              ? old.quantity.replace(/\d+g/, `${Math.round(grams)}g`)
              : amountFor(old, swap.ratio, grams),
          grams,
          optional: old.optional,
        };
      }
      shift(recipe, catalogue, key, -old.grams);
      shift(recipe, catalogue, change.to, grams);
      notes.push(`Made with ${to.label.toLowerCase()} instead of ${label}`);
    }
  }
  recipe.kcal = Math.max(0, Math.round(recipe.kcal));
  recipe.protein = Math.max(0, Math.round(recipe.protein));
  relist(recipe, original, catalogue);
  recipe.variantKey = changeKey(changes);
  const without = notes.filter((n) => n.startsWith('Made without ')).map((n) => n.slice(13));
  const others = notes.filter((n) => !n.startsWith('Made without '));
  if (without.length)
    others.push(`Made without ${without.join(', ').replace(/, ([^,]+)$/, ' and $1')}`);
  recipe.changeNote = others.join('. ');
  return recipe;
}

function amountFor(old: RecipeIngredient, ratio: number, grams: number): string {
  const spoon = /^([\d.¼½¾]+) (tsp|tbsp)/.exec(old.quantity);
  if (!spoon) return `${Math.round(grams)}g`;
  return ratio < 0.8 ? `${spoon[1] === '1' ? '½' : '¼'} ${spoon[2]}` : `${spoon[1]} ${spoon[2]}`;
}
function mergeQuantity(line: RecipeIngredient, more: number, piece: number | null): string {
  const total = line.grams + more;
  const spoon = /^([\d.]+|[¼½¾]) (tsp|tbsp)/.exec(line.quantity);
  if (spoon) {
    const n = { '¼': 0.25, '½': 0.5, '¾': 0.75 }[spoon[1]!] ?? Number(spoon[1]);
    const sum = Math.round(((n * total) / line.grams) * 4) / 4;
    const mark = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[sum % 1] ?? '';
    return `${Math.floor(sum) || ''}${mark} ${spoon[2]}`.trim();
  }
  return piece ? String(Math.max(1, Math.round(total / piece))) : `${Math.round(total)}g`;
}

export const changeKey = (changes: Change[]) =>
  changes
    .map((c) => (c.op === 'remove' ? `-${c.key}` : c.op === 'swap' ? `${c.from}>${c.to}` : 'pot'))
    .sort()
    .join('|');

/** What AI proposes when a rule cannot mend a recipe. */
export interface Proposal {
  name: string;
  ingredients: { key: string; quantity: string; grams: number }[];
  steps: string[];
  activeMin: number;
  equipment: string[];
}

/**
 * Turns an AI proposal into a recipe, or refuses it. The dish must stay the same dish, use only
 * ingredients we know, and its steps must agree with its ingredients. Allergens and nutrition are
 * worked out here, never taken from AI.
 */
export function acceptProposal(
  original: Recipe,
  proposal: Proposal,
  catalogue: Catalogue,
): Recipe | null {
  const before = new Map(original.ingredients.map((i) => [i.key, i]));
  const keys = proposal.ingredients.map((i) => i.key);
  if (new Set(keys).size !== keys.length || keys.some((k) => !catalogue.has(k))) return null;
  const added = keys.filter((k) => !before.has(k));
  const removed = [...before.keys()].filter((k) => !keys.includes(k));
  const lostTools = original.equipment.filter((t) => !proposal.equipment.includes(t));
  if (!added.length && !removed.length && !lostTools.length) return null;
  if (added.length > 3 || removed.length > 4 || keys.length < 2) return null;
  // Raw meat and fish need their own tested method, so AI may not add them.
  if (added.some((k) => ['meat', 'fish'].includes(catalogue.get(k)!.kind))) return null;
  if (!proposal.steps.length || proposal.steps.length > original.steps.length + 3) return null;
  if (proposal.activeMin < 3 || proposal.activeMin > original.activeMin + 45) return null;

  const text = `${proposal.name} ${proposal.steps.join(' ')}`.toLowerCase();
  if (/\b(safe|allerg|free from|guarantee)/.test(text)) return null;
  const says = (key: string) =>
    catalogue.get(key)!.words.some((w) => new RegExp(`\\b${w}`, 'i').test(text));
  if (
    lostTools.some(
      (t) =>
        text.includes(t.toLowerCase().split(' ').at(-1)!) &&
        !proposal.equipment.some((e) =>
          e.toLowerCase().endsWith(t.toLowerCase().split(' ').at(-1)!),
        ),
    )
  )
    return null;
  const kept = new Set(keys.flatMap((k) => catalogue.get(k)!.words));
  if (
    removed.some((k) =>
      catalogue.get(k)!.words.some((w) => !kept.has(w) && new RegExp(`\\b${w}\\b`, 'i').test(text)),
    )
  )
    return null;
  if (added.some((k) => !says(k))) return null;
  // Any other food named in the steps would be missing from the list and from the allergy check.
  for (const item of catalogue.values()) {
    if (kept.has(item.words[0]!) || item.words.some((w) => kept.has(w))) continue;
    const named = item.words.some((w) => w.length > 3 && new RegExp(`\\b${w}\\b`, 'i').test(text));
    const inBook = item.words.some((w) =>
      new RegExp(`\\b${w}\\b`, 'i').test(original.steps.join(' ')),
    );
    if (named && !(inBook && !removed.includes(item.key))) return null;
  }
  if (added.includes('egg') && !/fully set|boil|cooked through|firm/.test(text)) return null;

  const recipe: Recipe = structuredClone(original);
  for (const line of proposal.ingredients) {
    const old = before.get(line.key);
    const most = Math.max(old ? old.grams * 1.6 : 0, 300 * original.serves);
    if (!(line.grams > 0) || line.grams > most) return null;
  }
  recipe.ingredients = proposal.ingredients.map((line) => {
    const old = before.get(line.key);
    // What did not change keeps the book's exact amount.
    return old
      ? { ...old }
      : {
          key: line.key,
          name: catalogue.get(line.key)!.label,
          quantity: line.quantity,
          grams: line.grams,
          optional: false,
        };
  });
  for (const key of removed) shift(recipe, catalogue, key, -before.get(key)!.grams);
  for (const line of proposal.ingredients)
    if (!before.has(line.key)) shift(recipe, catalogue, line.key, line.grams);
  recipe.kcal = Math.max(0, Math.round(recipe.kcal));
  recipe.protein = Math.max(0, Math.round(recipe.protein));
  recipe.name = proposal.name.trim().slice(0, 80);
  recipe.title = recipe.name;
  recipe.steps = proposal.steps.map((s) => s.trim());
  recipe.activeMin = Math.round(proposal.activeMin);
  recipe.equipment = proposal.equipment.map((t) => t.trim().slice(0, 40)).slice(0, 10);
  recipe.videos = [];
  relist(recipe, original, catalogue);
  const label = (k: string) => catalogue.get(k)!.label.toLowerCase();
  recipe.variantKey = `ai:${[...removed.map((k) => `-${k}`), ...added.map((k) => `+${k}`), ...lostTools.map((t) => `no ${t}`)].sort().join('|')}`;
  recipe.changeNote = added.length
    ? `Made with ${added.map(label).join(' and ')}${removed.length ? ` instead of ${removed.map(label).join(' and ')}` : ''}`
    : removed.length
      ? `Made without ${removed.map(label).join(' and ')}`
      : `Made without the ${lostTools.join(' or ').toLowerCase()}`;
  return recipe;
}

const fits = (swap: Swap, title: string) =>
  !swap.notIn?.test(title) && (!swap.onlyIn || swap.onlyIn.test(title));

export function canRemove(recipe: Recipe, key: string, catalogue: Catalogue): boolean {
  const line = recipe.ingredients.find((i) => i.key === key);
  if (!line) return false;
  if (CORE[key]?.test(recipe.title)) return false;
  return (
    line.optional || catalogue.get(key)!.small || (WORKS_WITHOUT[key]?.has(recipe.id) ?? false)
  );
}

/**
 * Makes a recipe fit a person: small things are taken out, main things are swapped.
 * Null when the dish no longer works, or when any rule still fails afterwards.
 */
export function adaptRecipe(
  original: Recipe,
  profile: Profile,
  diet: Diet,
  catalogue: Catalogue,
): Recipe | null {
  const changes: Change[] = [];
  const keys = [...new Set(original.ingredients.map((i) => i.key))];
  for (const key of keys) {
    const problems = ingredientProblems(key, profile, diet, catalogue);
    if (!problems.length) continue;
    const swap = (SWAPS[key] ?? []).find(
      (s) => fits(s, original.title) && !ingredientProblems(s.to, profile, diet, catalogue).length,
    );
    const method = (METHODS[original.id] ?? []).find(
      (m) => m.from === key && !ingredientProblems(m.to, profile, diet, catalogue).length,
    );
    if (method) {
      // The written-out method comes first, so later changes edit its steps.
      changes.unshift({ op: 'swap', from: key, to: method.to });
      continue;
    }
    // Something eaten in quantity is replaced when possible; a garnish is simply left out.
    if (swap && !(canRemove(original, key, catalogue) && key !== 'mustard')) {
      changes.push({ op: 'swap', from: key, to: swap.to });
    } else if (canRemove(original, key, catalogue)) changes.push({ op: 'remove', key });
    else return null;
  }
  const kitchen = kitchenProblems(original, profile.kitchen);
  if (kitchen.some((p) => p.type === 'kitchen' && p.tool === 'Pressure cooker'))
    changes.push({ op: 'pot' });
  if (!changes.length) return kitchen.length ? null : original;
  const changed = applyChanges(original, changes, catalogue);
  return changed && !recipeProblems(changed, profile, diet, catalogue).length ? changed : null;
}

/** Changes worth offering for price or taste, whatever the person's needs are. */
export function optionalChanges(recipe: Recipe, catalogue: Catalogue): Change[] {
  const options: Change[] = (METHODS[recipe.id] ?? []).map((m) => ({
    op: 'swap',
    from: m.from,
    to: m.to,
  }));
  for (const line of recipe.ingredients) {
    for (const swap of SWAPS[line.key] ?? []) {
      if (
        ['paneer', 'tofu', 'ghee', 'butter', 'basmati', 'cashews'].includes(line.key) &&
        fits(swap, recipe.title)
      ) {
        options.push({ op: 'swap', from: line.key, to: swap.to });
      }
    }
    if (
      [
        'cashews',
        'walnuts',
        'cheese',
        'chia',
        'flax',
        'drumstick',
        'coriander',
        'mint',
        'sesame',
        'apple',
        'kasuri_methi',
        'bay_leaf',
        'cloves',
        'cardamom',
        'cinnamon',
        'oregano',
      ].includes(line.key) &&
      canRemove(recipe, line.key, catalogue)
    ) {
      options.push({ op: 'remove', key: line.key });
    }
  }
  return options;
}

/** A signature of what a person needs, so a changed recipe can be reused for others with the same needs. */
export function needKey(problems: Problem[]): string {
  return [
    ...new Set(
      problems.map((p) =>
        p.type === 'kitchen'
          ? `no:${p.tool}`
          : p.type === 'allergy'
            ? `allergy:${p.allergen}`
            : `${p.type}:${p.key}`,
      ),
    ),
  ]
    .sort()
    .join('+');
}
