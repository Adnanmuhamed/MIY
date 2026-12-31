import { NUMBER, growth, showNumber, showSpoons, toNumber } from './quantity';
import type { Recipe } from './types';

export interface ScaledSteps {
  steps: { text: string; minutes: number | null }[];
  tools: string[];
  activeMin: number;
}

const SPOONS: Record<string, number> = { tsp: 1, tbsp: 3, cup: 48, cups: 48 };
const RANGE = `(${NUMBER})(?:–(${NUMBER}))?`;
/** Cooked flat, one or two at a time, however many people there are. */
const FLAT = /omelette|chilla|dosa|paratha|quesadilla|melt|kathi roll|burrito|bhakri|toast\b/i;
/** Frying these in a crowded pan steams them. */
const CROWDS =
  /(pan-fry|stir-fry|shallow-fry|fry|roast) (them|the (chicken|paneer|tofu|okra|fish|florets))|Pan-fry in|Pan: heat|roast the (chicken|paneer|tofu)|Shallow-fry/i;

const RESTING = /soak|\brest\b|fridge|drip|marinat/i;
const BROWNING = /brown|golden|soft|mushy|\bfry\b|roast|crisp/i;

const log2 = (n: number) => Math.log2(Math.max(1, n));

function sizeOf(tool: string, people: number): string {
  if (/pressure cooker/i.test(tool)) {
    if (people <= 2) return 'Pressure cooker, 3 litre';
    if (people <= 4) return 'Pressure cooker, 5 litre';
    if (people <= 9) return 'Pressure cooker, 8 litre';
    return 'Pressure cooker, 8 litre, filled in 2 rounds';
  }
  if (/^small (pan|pot)$/i.test(tool)) return people > 4 ? tool.replace(/small/i, 'Medium') : tool;
  if (/\bpot\b/i.test(tool)) {
    const litres = people <= 2 ? 2 : people <= 4 ? 4 : people <= 8 ? 7 : 10;
    return `${tool}, ${litres} litre`;
  }
  if (/\bpan\b/i.test(tool)) {
    const size =
      people <= 2 ? '24 cm' : people <= 4 ? '28 cm' : people <= 8 ? '32 cm' : '32 cm, use 2';
    return `${tool}, ${size}`;
  }
  return tool;
}

/** Longest time written in a step, for the timer and the total. */
export function stepMinutes(text: string): number | null {
  let most = 0;
  for (const m of text.matchAll(new RegExp(`${RANGE} (?:more )?minutes?`, 'g'))) {
    most = Math.max(most, toNumber(m[2] ?? m[1]!));
  }
  return most || null;
}

/**
 * Rewrites the steps for the number of people: amounts written in a step, pieces, batches,
 * pan and cooker size, and time. Times never get shorter, so meat and eggs are always cooked through.
 */
export function scaleSteps(recipe: Recipe, people: number): ScaledSteps {
  const factor = people / recipe.serves;
  const tools = recipe.equipment.map((tool) => sizeOf(tool, people));
  const extra = factor > 1 ? log2(factor) : 0;
  const pieces = recipe.makes
    ? Math.max(1, Math.ceil(recipe.makes * factor - 0.05))
    : Math.max(1, Math.ceil(factor * recipe.serves));
  const flat = FLAT.test(recipe.title);
  const cookerRounds = recipe.equipment.includes('Pressure cooker') && people > 9 ? 2 : 1;
  const panRounds = Math.ceil(people / 3);
  const pans = people > 8 ? 2 : 1;
  const batches = Math.ceil(panRounds / pans);
  let added = 0;
  let batchSaid = false;

  const steps = recipe.steps.map((original) => {
    let text = original;
    if (Math.abs(factor - 1) > 0.001) {
      text = text
        .replace(
          new RegExp(`${RANGE} (cups?|tbsp|tsp)\\b(?! after)(?= ([a-z]+ )?([a-z]+)?)`, 'g'),
          (all, low, high, unit, one, two) => {
            const what = `${one ?? ''}${two ?? ''}`;
            const grow = growth(
              factor,
              /water/.test(what) || / of the water/.test(text)
                ? 'water'
                : /oil|ghee|butter/.test(what)
                  ? 'fat'
                  : 'linear',
            );
            const from = showSpoons(toNumber(low) * SPOONS[unit]! * grow);
            if (!high) return from;
            const to = showSpoons(toNumber(high) * SPOONS[unit]! * grow);
            const unitOf = (s: string) => s.replace(/^\S+ /, '');
            return from === to
              ? from
              : unitOf(from) === unitOf(to)
                ? `${from.split(' ')[0]}–${to}`
                : `${from} to ${to}`;
          },
        )
        .replace(/\b(\d+) (chili)\b/g, (_all, n) => {
          const count = Math.max(1, Math.round(Number(n) * growth(factor, 'spice')));
          return `${count} ${count === 1 ? 'chili' : 'chilies'}`;
        })
        .replace(/into (\d+) balls/, () => `into ${pieces} balls`)
        .replace(/Makes about \d+ dosas/, () => `Makes about ${pieces} dosas`)
        .replace(/half the (batter|paneer mix|tofu mix)/g, 'one portion of the $1')
        .replace(/Repeat for the second one\./, () =>
          pieces > 1 ? `Repeat to make ${pieces} in all.` : '',
        )
        .replace(
          /Boil (\d+) of the eggs/,
          (_all, n) => `Boil ${Math.round(Number(n) * factor)} of the eggs`,
        )
        .replace(/the raw egg\b/, () =>
          factor >= 1.5 ? `the ${Math.round(factor)} raw eggs` : 'the raw egg',
        )
        .replace(/into a cup\./, () => (people > 1 ? `into ${people} cups.` : 'into a cup.'))
        .replace(/two tumblers/, () => 'two tumblers, one serving at a time,')
        .trim();
      if (extra) {
        text = text.replace(
          new RegExp(`${RANGE} (more )?minutes?`, 'g'),
          (all, low, high, more, at: number, whole: string) => {
            const sentence = whole.slice(
              whole.lastIndexOf('.', at) + 1,
              (whole.indexOf('.', at) + 1 || whole.length + 1) - 1,
            );
            // A piece on the pan, a rest or a boiled egg takes as long for one as for ten.
            if (RESTING.test(sentence) || flat || /per side|Boil .*eggs/.test(sentence)) return all;
            const more2 = (BROWNING.test(sentence) ? 0.25 : 0.12) * extra;
            const longer = (n: string) => Math.round(toNumber(n) * (1 + more2));
            added += longer(high ?? low) - toNumber(high ?? low);
            const top = longer(high ?? low);
            return `${longer(low)}${high ? `–${top}` : ''} ${more ?? ''}minute${top === 1 ? '' : 's'}`;
          },
        );
        if (people > 5) {
          text = text.replace(
            /(\d+)(?:–(\d+))? whistles/g,
            (_all, low, high) => `${Number(low) + 1}${high ? `–${Number(high) + 1}` : ''} whistles`,
          );
        }
      }
    }
    if (!flat && !batchSaid && batches > 1 && factor > 1 && CROWDS.test(text)) {
      batchSaid = true;
      const minutes = stepMinutes(text) ?? 4;
      added += minutes * (batches - 1);
      text += ` Cook it in ${batches} batches${pans > 1 ? ' across 2 pans' : ''} so the pan isn't crowded.`;
    }
    text = text.replace(/\b(\d+)\.5 (?=cups?\b|tsp\b|tbsp\b)/g, '$1½ ');
    return { text, minutes: stepMinutes(text) };
  });

  if (flat && factor > 1) {
    const rounds = pieces - (recipe.makes ?? recipe.serves);
    if (rounds > 0) {
      // Find the step at the pan, where the pieces are made one after another.
      const last = (re: RegExp) => steps.findLastIndex((s) => re.test(s.text));
      const at =
        last(/\bflip|tawa|fold over/i) >= 0 ? last(/\bflip|tawa|fold over/i) : last(/pan |toast/i);
      const each = Math.min(6, Math.max(2, steps[at]?.minutes ?? 4));
      const already = steps.some((s) => /Repeat to make|Makes about/.test(s.text));
      if (at >= 0 && !already) {
        steps[at]!.text += recipe.makes
          ? ` Cook them one after another, ${pieces} in all.`
          : ` Make one at a time, ${pieces} in all, sharing everything equally.`;
      }
      added += Math.ceil((rounds * each) / (people > 6 ? 2 : 1));
      if (people > 6) tools.push('A second tawa or pan saves time');
    }
  }
  if (cookerRounds > 1) {
    added += 20;
    const at = steps.findIndex((s) => /whistles/.test(s.text));
    if (at >= 0)
      steps[at]!.text += ' Cook it in 2 rounds, filling the cooker no more than half each time.';
  }
  // Chopping and measuring for more people takes longer too.
  const prep = Math.round(4 * extra);
  const activeMin = Math.round((recipe.activeMin + added + prep) / 5) * 5 || recipe.activeMin;
  return {
    steps,
    tools,
    activeMin: factor > 1 ? Math.max(activeMin, recipe.activeMin) : recipe.activeMin,
  };
}

export const pieceCount = (recipe: Recipe, people: number) =>
  recipe.makes ? showNumber(Math.ceil((recipe.makes * people) / recipe.serves)) : null;
