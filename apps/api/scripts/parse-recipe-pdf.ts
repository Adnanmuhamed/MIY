/**
 * Turns a recipe PDF with the same layout as docs/recipes.pdf into recipe JSON.
 *   npm run recipes:parse -w @miy/api -- ../../docs/recipes.pdf data/recipes.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

interface Piece {
  text: string;
  x: number;
  y: number;
}

const [input = '../../docs/recipes.pdf', output = 'data/recipes.json'] = process.argv.slice(2);
const pdf = await getDocument({ data: new Uint8Array(readFileSync(input)), verbosity: 0 }).promise;

/** One running list for the whole book: y grows downwards and never resets, so recipes can cross pages. */
const pieces: Piece[] = [];
for (let n = 1; n <= pdf.numPages; n++) {
  const page = await pdf.getPage(n);
  const height = page.getViewport({ scale: 1 }).height;
  for (const item of (await page.getTextContent()).items) {
    if (!('str' in item) || !item.str.trim()) continue;
    pieces.push({
      text: item.str.trim(),
      x: item.transform[4],
      y: (n - 1) * 10_000 + height - item.transform[5],
    });
  }
}
pieces.sort((a, b) => a.y - b.y || a.x - b.x);

const near = (x: number, target: number) => Math.abs(x - target) < 5;
const isId = (p: Piece) => near(p.x, 55.8) && /^R\d+[A-Z]?$/.test(p.text);
/** A recipe starts at an ID followed by its title and then a line with "Serves N". */
const starts = pieces
  .map((p, i) => ({ p, i }))
  .filter(({ p, i }) => isId(p) && pieces.slice(i, i + 6).some((q) => /\| Serves \d/.test(q.text)))
  .map(({ i }) => i);

const minutes = (text: string) => {
  const hours = /([\d.]+) hours?/.exec(text);
  const mins = /([\d.]+) min/.exec(text);
  return Math.round((hours ? Number(hours[1]) * 60 : 0) + (mins ? Number(mins[1]) : 0));
};
const list = (text: string) =>
  text === 'None listed' ? [] : text.split(',').map((part) => part.trim());

const recipes = starts.map((start, n) => {
  const own = pieces.slice(start, starts[n + 1] ?? pieces.length);
  const id = own[0]!.text;
  const title = own
    .filter((p) => p.x > 78 && p.x < 100 && Math.abs(p.y - own[0]!.y) < 3)
    .map((p) => p.text)
    .join(' ');
  const meta = own.find((p) => /\| Serves \d/.test(p.text))!;
  const parts = meta.text.split('|').map((part) => part.trim());
  const at = parts.findIndex((part) => part.startsWith('Serves'));
  const diet = parts.findIndex((part) =>
    /^(Vegan|Vegetarian|Eggetarian|Non-vegetarian)$/.test(part),
  );
  const [active = '', waiting = ''] = parts[at + 1]!.split('+');
  const energy = /(\d+) kcal, (\d+)g protein/.exec(parts[at + 2]!)!;

  const left = own.filter((p) => p.y > meta.y);
  const footer = left.findIndex((p) => near(p.x, 55.6) && /^Watch video/.test(p.text));
  const table = left.slice(0, footer < 0 ? undefined : footer);
  const foot = left.slice(footer < 0 ? 0 : footer).map((p) => p.text);
  const names = table.filter((p) => near(p.x, 55.6) && p.text !== 'INGREDIENTS');
  const cell = (row: Piece, x: number) =>
    table
      .filter((p) => near(p.x, x) && Math.abs(p.y - row.y) < 3)
      .map((p) => p.text)
      .join(' ');

  const numbers = table.filter((p) => near(p.x, 348.6) && /^\d$/.test(p.text));
  const words = table.filter((p) => p.x > 360 && p.text !== 'STEPS');
  const steps = numbers.map((mark, i) => {
    // A step's number sits level with the middle of its text, so each line belongs to the nearest number.
    const mine = words.filter(
      (w) =>
        numbers.reduce(
          (best, m, j) => (Math.abs(m.y - w.y) < Math.abs(numbers[best]!.y - w.y) ? j : best),
          0,
        ) === i,
    );
    return mine.map((w) => w.text).join(' ') || `MISSING ${mark.text}`;
  });
  // The last word of a wrapped line can be printed again at the start of the next step (R29).
  steps.forEach((step, i) => {
    const repeated = /^([a-z]+\.) /.exec(step)?.[1];
    if (i && repeated && steps[i - 1]!.endsWith(repeated))
      steps[i] = step.slice(repeated.length + 1);
  });

  const field = (name: string) =>
    foot
      .find((line) => line.startsWith(name))
      ?.slice(name.length)
      .trim();
  return {
    id,
    title,
    meal: parts[0]!,
    cuisine: parts.slice(1, diet).join(' | '),
    diet: parts[diet]!,
    tags: parts.slice(diet + 1, at),
    serves: Number(parts[at]!.replace(/\D/g, '')),
    activeMin: minutes(active),
    waitingMin: minutes(waiting),
    kcal: Number(energy[1]),
    protein: Number(energy[2]),
    ingredients: names.map((row) => ({
      name: row.text,
      quantity: cell(row, 190.2),
      grams: Number(cell(row, 301.1)),
    })),
    steps,
    videos: foot
      .filter((line) => line.startsWith('Watch video'))
      .map((line) => /https?:\S+/.exec(line)?.[0] ?? '')
      .filter(Boolean),
    safety: field('Safety:'),
    makeItVegan: field('Make it vegan:'),
    allergens: list(field('Allergens:') ?? ''),
    equipment: list(field('| You need:') ?? field('You need:') ?? ''),
  };
});

writeFileSync(output, JSON.stringify(recipes, null, 2) + '\n');
console.log(`${recipes.length} recipes written to ${output}`);
