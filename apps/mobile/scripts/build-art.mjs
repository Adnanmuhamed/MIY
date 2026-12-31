/**
 * Turns the approved design's drawings, icons and photos into files the app can use.
 * Run again only when docs/app-design changes: node scripts/build-art.mjs
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const design = new URL('../../../docs/app-design/js/', import.meta.url);
const read = (file) => readFileSync(new URL(file, design), 'utf8');
const out = (file, text) => writeFileSync(new URL(`../src/art/${file}`, import.meta.url), text);
const HEAD = '// Made by scripts/build-art.mjs from docs/app-design. Do not edit by hand.\n';

const found = runInNewContext(
  `${read('art.js')}\n;${read('icons.js')}\n;({ Art, ICONS, ALLERGEN_ICONS, items: typeof Art })`,
  {},
);
// react-native-svg needs a real size, no aria attributes and no classes.
const clean = (svg) =>
  svg
    .replace(/ (role|aria-label|aria-hidden|class|data-i|style)="[^"]*"/g, '')
    .replace(' width="100%" height="100%"', '')
    .replace(/\s+/g, ' ');

const ids = [...read('art.js').matchAll(/^ {4}([a-z_]+): \[/gm)].map((m) => m[1]);
const items = {};
for (const id of new Set([...ids, 'fridge'])) items[id] = clean(found.Art.item(id));
// A dish with no drawing of its own comes out as a covered plate, always the same one. Those are left out.
const seen = Object.values(items);
for (const id of Object.keys(items))
  if (seen.filter((svg) => svg === items[id]).length > 1) delete items[id];
items.clean_plate = clean(found.Art.cleanPlate());
items.empty_basket = clean(found.Art.emptyBasket());
items.lid = clean(found.Art.lid());

/** The thali fills up with the questions. Pieces stay in drawing order; each knows its question. */
const raw = found.Art.full(15).replace(/<\/svg>$/, '');
const [plate, ...groups] = raw.split(/(?=<g class="th-item)/);
const pieces = [
  { from: 0, svg: clean(plate) },
  ...groups.map((g) => ({ from: Number(/data-i="(\d+)"/.exec(g)[1]), svg: clean(g) })),
];
if (pieces.length < 10) throw new Error('The thali is no longer built piece by piece');

out(
  'drawings.ts',
  `${HEAD}export const DRAWINGS = ${JSON.stringify(items)} as const;\nexport const THALI: { from: number; svg: string }[] = ${JSON.stringify(pieces)};\n`,
);
const paths = (svg) =>
  [...svg.matchAll(/<path[^>]*?d="([^"]+)"[^>]*>/g)]
    .map((m) => m[1])
    .filter((d) => !/^M0 0h24v24H0z$/i.test(d));
const icons = Object.fromEntries(Object.entries(found.ICONS).map(([k, v]) => [k, paths(v)]));
icons.minus = ['M5 11h14v2H5z'];
icons.pin = [
  'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7m0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5',
];
icons.lock = [
  'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2m-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2m3.1-9H8.9V6c0-1.710 1.390-3.100 3.100-3.100 1.710 0 3.100 1.390 3.100 3.100z',
];
icons.search = [
  'M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.500 6.500 6.500 0 1 0 9.500 16c1.610 0 3.090-.59 4.230-1.570l.27.28v.79l5 4.990L20.490 19zm-6 0C7.010 14 5 11.990 5 9.500S7.010 5 9.500 5 14 7.010 14 9.500 11.990 14 9.500 14',
];
for (const [k, v] of Object.entries(found.ALLERGEN_ICONS)) icons[`allergy_${k}`] = paths(v);
out(
  'icons.ts',
  `${HEAD}export const ICONS = ${JSON.stringify(icons)} as const;\nexport type IconName = keyof typeof ICONS;\n`,
);

const photos = readdirSync(new URL('../assets/food/', import.meta.url))
  .filter((f) => f.endsWith('.webp'))
  .map((f) => f.slice(0, -5));
out(
  'photos.ts',
  `${HEAD}import type { ImageSource } from 'expo-image';\n\nexport const PHOTOS: Record<string, { large: ImageSource; small: ImageSource }> = {\n${photos
    .map(
      (p) =>
        `  ${p}: { large: require('../../assets/food/${p}.webp'), small: require('../../assets/food/s/${p}.webp') },`,
    )
    .join(
      '\n',
    )}\n};\nexport const PHOTO_BY: string[] = ${JSON.stringify(runInNewContext(`${read('photos.js')}\n;PHOTO_BY`))};\n`,
);
console.log(
  Object.keys(items).join(' '),
  '\n',
  Object.keys(icons).join(' '),
  '\n',
  photos.length,
  'photos',
);
