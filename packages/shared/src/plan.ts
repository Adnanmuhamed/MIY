import type { AccountView } from './account';
import { z } from 'zod';
import { DAYS, MAX_PEOPLE, type Answers, type Day, type MealKind } from './answers';

/** All money is integer paise. */
export interface PriceInfo {
  areaName: string;
  /** Set when these are the prices of another area, the nearest one that has any. */
  from: string | null;
  /** Null when there are no prices at all, so no total can be shown. */
  updatedAt: string | null;
  /** New prices for this area are on their way. */
  loading: boolean;
}
/** Whether an area's prices are ready. */
export interface AreaPrices {
  /** At most two weeks old */
  fresh: boolean;
  loading: boolean;
  /** Prices to use in the meantime: this area's last ones, the nearest area's, or none. */
  saved: 'here' | 'nearby' | 'none';
}
/** The same meals cost something else now, because newer prices arrived. */
export interface PriceChange {
  was: number;
  /** Set when the total before was made with another area's prices. */
  from: string | null;
}

export interface BudgetView {
  /** What the hidden meals cost in full packs. Always an estimate. */
  estimate: number;
  /** The amount the person chose, or the estimate until they choose. */
  budget: number;
  minimum: number;
  maximum: number;
  mealCount: number;
  perMeal: number;
  people: number;
  /** Meals no recipe fits, so nobody is told a gap is planned. */
  emptyMeals: number;
  prices: PriceInfo;
  priceChange: PriceChange | null;
}

/** The only thing question 15 receives: no menu and no dish names. */
export interface HiddenPlan {
  planId: string;
  budget: BudgetView;
  /** Typed allergy words we could not recognise. */
  unknownAllergies: string[];
}

export interface PlannedMeal {
  slot: string;
  day: Day;
  date: string;
  meal: MealKind;
  vegOnly: boolean;
  dish: DishSummary | null;
  reason: string;
  locked: boolean;
  cooked: boolean;
}

export interface DishSummary {
  recipeId: string;
  variantKey: string | null;
  name: string;
  minutes: number;
  waitingMinutes: number;
  kcal: number;
  protein: number;
  cuisine: string;
  diet: string;
  art: string;
  /** "Made with tofu instead of paneer" when AI or a rule changed the recipe. */
  changeNote: string | null;
}

export interface WeekView {
  planId: string;
  status: 'draft' | 'active' | 'next';
  weekStart: string;
  people: number;
  meals: PlannedMeal[];
  budget: BudgetView;
  groceriesLeft: number;
  canUndo: boolean;
}

export interface RecipeView extends DishSummary {
  slot: string;
  people: number;
  ingredients: {
    key: string;
    name: string;
    quantity: string;
    group: 'main' | 'masala';
    optional: boolean;
  }[];
  steps: { text: string; minutes: number | null }[];
  tools: string[];
  allergens: string[];
  labelCheck: string[];
  safety: string | null;
  videos: string[];
  carbs: number;
  fat: number;
  nutritionEstimated: true;
}

export interface MealOption {
  recipeId: string;
  variantKey: string | null;
  dish: DishSummary;
  /** Change in the weekly total, in paise. Negative is cheaper. */
  costChange: number;
  kind: 'change' | 'swap';
}

export interface MealChange {
  slot: string;
  day: Day;
  meal: MealKind;
  from: string;
  to: string;
  what: string;
  saved: number;
}
export interface ChangeResult {
  week: WeekView;
  changes: MealChange[];
  saved: number;
  message: string;
}

export interface GroceryItem {
  key: string;
  name: string;
  aisle: string;
  need: string;
  packs: string;
  product: string | null;
  /** Null when it has no price. */
  cost: number | null;
  days: Day[];
  got: boolean;
}
export interface GroceryView {
  planId: string;
  items: GroceryItem[];
  atHome: { key: string; name: string; aisle: string }[];
  own: { id: string; text: string; got: boolean }[];
  total: number;
  stores: string[];
  prices: PriceInfo;
}

export const budgetSchema = z.object({ amount: z.number().int().min(0).max(10_000_000) });
export const chooseMealSchema = z.object({
  recipeId: z.string().min(1).max(40),
  variantKey: z.string().max(300).nullable().default(null),
});
export const askChangeSchema = z.object({ text: z.string().trim().min(2).max(200) });
export const mealFlagSchema = z
  .object({ locked: z.boolean().optional(), cooked: z.boolean().optional() })
  .strict();
export const moveMealSchema = z.object({ day: z.enum(DAYS) });
export const groceryPatchSchema = z
  .object({
    got: z.object({ key: z.string(), value: z.boolean() }).optional(),
    atHome: z.object({ key: z.string(), value: z.boolean() }).optional(),
    addOwn: z.string().trim().min(1).max(60).optional(),
    removeOwn: z.string().optional(),
  })
  .strict();
export const nextWeekSchema = z
  .object({
    days: z.array(z.enum(DAYS)).min(1),
    guests: z.number().int().min(0).max(MAX_PEOPLE).default(0),
    lessTime: z.boolean().default(false),
    tighterBudget: z.boolean().default(false),
    replaceThisWeek: z.boolean().default(false),
  })
  .strict();
export type NextWeekInput = z.infer<typeof nextWeekSchema>;

export interface AreaView {
  name: string;
  lat: number;
  lng: number;
}
export interface AreaResult {
  area: AreaView | null;
  inBengaluru: boolean;
}

export interface SessionResult {
  token: string;
}
export interface MeView {
  /** Null until they sign up. */
  account: AccountView | null;
  area: AreaView | null;
  answers: Answers | null;
}
export interface WeeksView {
  current: WeekView | null;
  next: WeekView | null;
}
export interface AskResult {
  option: MealOption | null;
  message: string;
}
export interface SaveAnswersResult {
  /** Set when a week was already planned and had to change with the answers. */
  change: ChangeResult | null;
}
