import type { PlannedMeal, WeekView } from '@miy/shared';
import type { TFunction } from 'i18next';
import { daysBetween, todayIST } from './format';

/** Meals still to cook, soonest first. A day that has gone by is not offered again. */
export const toCook = (week: WeekView | null | undefined): PlannedMeal[] =>
  week?.meals.filter((m) => m.dish && !m.cooked && m.date >= todayIST()) ?? [];

/** "Today's lunch", "Tomorrow's dinner", "Friday's dinner" */
export function whenText(meal: Pick<PlannedMeal, 'date' | 'day' | 'meal'>, t: TFunction): string {
  const away = daysBetween(todayIST(), meal.date);
  const name = t(`meal.${meal.meal}`);
  return away === 0
    ? t('week.today', { meal: name })
    : away === 1
      ? t('week.tomorrow', { meal: name })
      : t('week.onDay', { day: t(`day.${meal.day}`), meal: name });
}
