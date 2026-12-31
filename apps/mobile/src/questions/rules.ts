import { MEALS } from '@miy/shared';
import type { TFunction } from 'i18next';
import type { Draft } from '@/stores/draft-store';
import { andList } from '@/utils/format';
import { kcalOk, splitSum } from './bodies';

/** Whether a question is answered well enough to go on. */
export function answered(n: number, a: Draft): boolean {
  switch (n) {
    case 1:
      return !!a.goals?.length;
    case 2:
      return !!a.stores?.length;
    case 3:
      return true;
    case 4:
      return !!a.meals?.length;
    case 5:
      return !!a.days?.length;
    case 6:
      return !!a.diet;
    case 7:
      return !!a.veg && (a.veg.none || a.veg.days.length > 0);
    case 8:
      return (
        !!a.allergies &&
        (a.allergies.none || a.allergies.items.length > 0 || a.allergies.other) &&
        !(a.allergies.other && !a.allergies.otherText.trim())
      );
    case 9:
      return !!a.dislikes?.length;
    case 10:
      return !!a.cuisines?.length;
    case 11:
      return !!a.vibes?.length;
    case 12:
      return !!a.kitchen?.length;
    case 13:
      return !!a.pantry?.length;
    case 14:
      return (
        !!a.target &&
        (a.target.mode === 'simple' ||
          ((a.target.free || kcalOk(a.target.calories)) && splitSum(a.target.split) === 100))
      );
    default:
      return true;
  }
}
/** Questions 9 and 13 may be skipped. */
export const canSkip = (n: number) => n === 9 || n === 13;
export const skipValue = (n: number): Partial<Draft> =>
  n === 9 ? { dislikes: [] } : { pantry: [] };

/** Veg-only days are asked only of people who eat eggs, meat or fish. */
export const asksVegDays = (a: Draft) => a.diet === 'egg' || a.diet === 'non_veg';
export const after = (n: number, a: Draft) => (n === 6 && !asksVegDays(a) ? 8 : n + 1);
export const before = (n: number, a: Draft) => (n === 8 && !asksVegDays(a) ? 6 : n - 1);

/** The small line above the button: what to do, or a nod to the answer. */
export function replyTo(n: number, a: Draft, t: TFunction): string {
  const opt = (id: string) => t(`q.opt.${id}`, { defaultValue: id });
  if (!answered(n, a)) {
    if ([3, 5, 7, 8, 9, 11, 13].includes(n)) return t(`q.${n}.hint`);
    return n === 14 && a.target ? '' : t(n === 6 || n === 14 ? 'q.one' : 'q.any');
  }
  const list = (ids: string[]) => {
    const names = ids.map((id) => opt(id).replace(/ \(.*/, '')).join(', ');
    return names.length < 40 ? names : null;
  };
  switch (n) {
    case 1:
      return a.goals!.length > 1
        ? t('q.reply.more', { first: opt(a.goals![0]!), count: a.goals!.length - 1 })
        : opt(a.goals![0]!);
    case 2:
      return a.stores!.length > 1
        ? t('q.reply.places', { count: a.stores!.length })
        : a.stores![0] === 'local_market'
          ? t('q.reply.local')
          : t('q.reply.store', { store: opt(a.stores![0]!) });
    case 3:
      return t('q.reply.portions', { count: a.people ?? 2 });
    case 4: {
      const line = andList(
        MEALS.filter((m) => a.meals!.includes(m)).map((m) => opt(m).toLowerCase()),
      );
      return a.meals!.length === 4
        ? t('q.reply.allMeals')
        : line.charAt(0).toUpperCase() + line.slice(1);
    }
    case 5:
      return t('q.reply.toPlan', { count: a.days!.length * (a.meals?.length ?? 1) });
    case 6:
      return t(`q.reply.${a.diet}`);
    case 7:
      return a.veg!.none
        ? t('q.reply.sameAllWeek')
        : a.veg!.days.length === 7
          ? t('q.reply.vegEvery')
          : t('q.reply.vegOn', { days: andList(a.veg!.days) });
    case 8:
      return a.allergies!.none ? '' : t('q.reply.allergy');
    case 9:
      return a.dislikes!.length > 1
        ? t('q.reply.leavingMany', { count: a.dislikes!.length })
        : t('q.reply.leaving', { what: a.dislikes![0]!.replace(/ \(.*/, '').toLowerCase() });
    case 10:
      return list(a.cuisines!) ?? t('q.reply.cuisines', { count: a.cuisines!.length });
    case 11:
      return list(a.vibes!) ?? t('q.11.count', { n: a.vibes!.length });
    case 12:
      return a.kitchen!.length > 7
        ? t('q.reply.fullKitchen')
        : a.kitchen!.length > 1
          ? t('q.reply.tools', { count: a.kitchen!.length })
          : t('q.reply.tool', { tool: opt(a.kitchen![0]!) });
    case 13:
      return t('q.reply.athome', { count: a.pantry!.length });
    case 14:
      return t(`q.reply.${a.target!.mode}`);
    default:
      return '';
  }
}
