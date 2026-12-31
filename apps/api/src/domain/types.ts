import type { Diet, MealKind } from '@miy/shared';

export type FoodKind = 'plant' | 'dairy' | 'egg' | 'fish' | 'meat';
/** How an amount grows with the number of people. */
export type Scaling = 'linear' | 'spice' | 'salt' | 'fat';

export interface Ingredient {
  key: string;
  label: string;
  /** Names used in recipes, lower case. */
  names: string[];
  aisle: string;
  kind: FoodKind;
  allergens: string[];
  /** Allergens a packaged item may hide. For someone with that allergy the item is refused. */
  unsure: string[];
  /** A packaged mix: for an allergy we do not know, it can never be cleared. */
  compound: boolean;
  scaling: Scaling;
  /** Small enough to leave out. */
  small: boolean;
  /** kcal, protein, carbs, fat in 100 g. */
  per100: [number, number, number, number];
  /** Grams in one piece, to read "6 pcs" and show counts. */
  piece: number | null;
  /** Cooked or prepared foods are bought in another form: 160 g cooked rice is 57 g raw. */
  buy: { key: string; factor: number } | null;
  /** The answer to question 13 that covers it. */
  pantry: string | null;
  /** Words for it in steps, dislikes and typed answers. */
  words: string[];
  search: string;
  /** False for ingredients added later whose facts nobody has confirmed. */
  verified: boolean;
}

export interface RecipeIngredient {
  key: string;
  name: string;
  quantity: string;
  grams: number;
  optional: boolean;
}

export interface Recipe {
  id: string;
  title: string;
  name: string;
  meal: string;
  cuisine: string;
  tags: string[];
  serves: number;
  /** How many pieces the written recipe makes: "makes 4" dosas. */
  makes: number | null;
  activeMin: number;
  waitingMin: number;
  kcal: number;
  protein: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  videos: string[];
  safety: string | null;
  allergens: string[];
  equipment: string[];
  art: string;
  /** Set on a changed recipe. */
  variantKey: string | null;
  changeNote: string | null;
}

export interface Profile {
  diet: Diet;
  allergens: string[];
  /** Typed allergy words matched to ingredients. */
  allergyKeys: string[];
  /** Typed allergy words that match nothing we know. */
  unknownAllergies: string[];
  dislikeKeys: string[];
  kitchen: string[];
}

export interface Pack {
  sku: string;
  name: string;
  grams: number;
  /** Paise */
  price: number;
}
export type PriceTable = Map<string, Pack[]>;
export type Catalogue = Map<string, Ingredient>;

export interface Slot {
  slot: string;
  day: string;
  date: string;
  meal: MealKind;
  vegOnly: boolean;
}
