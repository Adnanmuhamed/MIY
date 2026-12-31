import { describe, expect, it } from 'vitest';
import { packGrams, plainMatch } from '../src/domain/products';
import { catalogue } from './fixtures';

const item = (key: string) => catalogue.get(key)!;
describe('reading Blinkit packs', () => {
  it.each([
    ['1 kg', 'onion', 1000],
    ['500 g', 'paneer', 500],
    ['2 x 200 g', 'paneer', 400],
    ['450 ml', 'milk', 450],
    ['1.5 l', 'milk', 1500],
    ['1 pack (200 g)', 'cheese', 200],
    ['6 pcs', 'egg', 300],
    ['1 dozen', 'egg', 600],
    ['1 bunch', 'mint', null],
  ])('%s of %s', (unit, key, grams) => expect(packGrams(unit, item(key))).toBe(grams));
  it('matches only the plain product', () => {
    expect(plainMatch('Fresh Potato', item('potato'))).toBe(true);
    expect(plainMatch('Potato Chips Salted', item('potato'))).toBe(false);
    expect(plainMatch('Tomato Hybrid', item('potato'))).toBe(false);
  });
});
