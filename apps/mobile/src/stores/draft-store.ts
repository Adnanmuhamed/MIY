import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ALLERGIES, Answers, Day, Diet, GOALS, KITCHEN, MealKind, VIBES } from '@miy/shared';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type Of<T extends readonly string[]> = T[number];
export type Style = 'balanced' | 'high_protein' | 'low_carb' | 'custom';
export interface Split {
  protein: number;
  carbs: number;
  fat: number;
}

/** Answers while the questions are being answered. Unanswered questions are missing. */
export interface Draft {
  goals?: Of<typeof GOALS>[];
  stores?: string[];
  people?: number;
  meals?: MealKind[];
  days?: Day[];
  diet?: Diet;
  veg?: { days: Day[]; none: boolean };
  allergies?: { none: boolean; items: Of<typeof ALLERGIES>[]; other: boolean; otherText: string };
  dislikes?: string[];
  cuisines?: string[];
  vibes?: Of<typeof VIBES>[];
  kitchen?: Of<typeof KITCHEN>[];
  pantry?: string[];
  target?: {
    mode: 'simple' | 'custom';
    calories: string;
    free: boolean;
    style: Style;
    split: Split;
  };
}
export const BALANCED: Split = { protein: 20, carbs: 50, fat: 30 };

interface DraftState {
  answers: Draft;
  /** The furthest question reached, so the app opens where they left off. */
  reached: number;
  set: (change: Partial<Draft>) => void;
  reach: (question: number) => void;
  load: (answers: Answers) => void;
  clear: () => void;
}

export const useDraft = create<DraftState>()(
  persist(
    (set) => ({
      answers: {},
      reached: 0,
      set: (change) => set((s) => ({ answers: { ...s.answers, ...change } })),
      reach: (question) => set((s) => ({ reached: Math.max(s.reached, question) })),
      load: (answers) => set({ answers: fromAnswers(answers), reached: 15 }),
      clear: () => set({ answers: {}, reached: 0 }),
    }),
    { name: 'miy.draft', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** What the server takes. Null while something is missing. */
export function toAnswers(d: Draft): Answers | null {
  if (
    !d.goals?.length ||
    !d.stores?.length ||
    !d.meals?.length ||
    !d.days?.length ||
    !d.diet ||
    !d.cuisines?.length ||
    !d.vibes?.length ||
    !d.kitchen?.length ||
    !d.target
  )
    return null;
  const eatsMeat = d.diet === 'egg' || d.diet === 'non_veg';
  const { target } = d;
  return {
    goals: d.goals,
    stores: d.stores,
    people: d.people ?? 2,
    meals: d.meals,
    days: d.days,
    diet: d.diet,
    vegDays: eatsMeat && !d.veg?.none ? (d.veg?.days ?? []) : [],
    allergies: {
      items: d.allergies?.none ? [] : (d.allergies?.items ?? []),
      otherText: d.allergies?.other ? d.allergies.otherText.trim() : '',
    },
    dislikes: d.dislikes ?? [],
    cuisines: d.cuisines,
    vibes: d.vibes,
    kitchen: d.kitchen,
    pantry: d.pantry ?? [],
    target:
      target.mode === 'simple'
        ? { mode: 'simple', calories: null }
        : {
            mode: 'custom',
            calories: target.free ? null : Number(target.calories),
            split: target.split,
          },
  };
}

function fromAnswers(a: Answers): Draft {
  const none = !a.allergies.items.length && !a.allergies.otherText;
  return {
    goals: a.goals,
    stores: a.stores,
    people: a.people,
    meals: a.meals,
    days: a.days,
    diet: a.diet,
    veg: { days: a.vegDays, none: !a.vegDays.length },
    allergies: {
      none,
      items: a.allergies.items,
      other: !!a.allergies.otherText,
      otherText: a.allergies.otherText,
    },
    dislikes: a.dislikes,
    cuisines: a.cuisines,
    vibes: a.vibes,
    kitchen: a.kitchen,
    pantry: a.pantry,
    target: {
      mode: a.target.mode,
      calories: String(a.target.calories ?? 2000),
      free: a.target.mode === 'custom' && !a.target.calories,
      style: 'custom',
      split: a.target.split ?? BALANCED,
    },
  };
}
