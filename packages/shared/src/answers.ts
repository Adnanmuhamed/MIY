import { z } from 'zod';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'] as const;
export const DIETS = ['vegan', 'veg', 'egg', 'non_veg'] as const;
export const GOALS = [
  'save_money',
  'order_out_less',
  'eat_healthier',
  'save_time',
  'learn_to_cook',
  'waste_less_food',
] as const;
export const VIBES = [
  'quick',
  'one_pot',
  'cook_once_eat_twice',
  'ghar_jaisa',
  'light',
  'restaurant_style',
] as const;
export const KITCHEN = [
  'gas',
  'induction',
  'cooker',
  'mixer',
  'wet_grinder',
  'microwave',
  'oven',
  'air_fryer',
  'rice_cooker',
  'idli_steamer',
] as const;
export const ALLERGIES = [
  'dairy',
  'gluten',
  'peanuts',
  'tree_nuts',
  'eggs',
  'fish',
  'shellfish',
  'soy',
  'sesame',
] as const;
export const MAX_PEOPLE = 12;

export type Day = (typeof DAYS)[number];
export type MealKind = (typeof MEALS)[number];
export type Diet = (typeof DIETS)[number];

/** Known ids and anything the person typed share one list, as in the approved design. */
const typedList = z.array(z.string().trim().min(1).max(60)).max(40);

export const targetSchema = z
  .object({
    mode: z.enum(['simple', 'custom']),
    calories: z.number().int().min(1200).max(4000).nullable().default(null),
    split: z
      .object({ protein: z.number(), carbs: z.number(), fat: z.number() })
      .refine((s) => s.protein + s.carbs + s.fat === 100, 'Macros must add up to 100%')
      .optional(),
  })
  .strict();

/** Questions 1 to 14. Question 15, the budget, belongs to the plan. */
export const answersSchema = z
  .object({
    goals: z.array(z.enum(GOALS)).min(1),
    stores: typedList.min(1),
    people: z.number().int().min(1).max(MAX_PEOPLE),
    meals: z.array(z.enum(MEALS)).min(1),
    days: z.array(z.enum(DAYS)).min(1),
    diet: z.enum(DIETS),
    vegDays: z.array(z.enum(DAYS)).default([]),
    allergies: z.object({
      items: z.array(z.enum(ALLERGIES)).default([]),
      otherText: z.string().trim().max(200).default(''),
    }),
    dislikes: typedList.default([]),
    cuisines: typedList.min(1),
    vibes: z.array(z.enum(VIBES)).min(1).max(3),
    kitchen: z.array(z.enum(KITCHEN)).min(1),
    pantry: typedList.default([]),
    target: targetSchema,
  })
  .strict();
export type Answers = z.infer<typeof answersSchema>;

export const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type LocationInput = z.infer<typeof locationSchema>;

export const understandSchema = z.object({
  field: z.enum(['stores', 'allergies', 'dislikes', 'cuisines', 'pantry']),
  text: z.string().trim().min(1).max(200),
});
export type UnderstandInput = z.infer<typeof understandSchema>;
export interface UnderstandResult {
  /** What the words mean to the app, ready to show. */
  understood: { word: string; meaning: string }[];
  /** Words the app could not match to any food. */
  unknown: string[];
}
