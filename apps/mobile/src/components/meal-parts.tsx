import { DAYS, type MealChange, type PlannedMeal, type WeekView } from '@miy/shared';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '@/lib/api';
import { usePlanActions } from '@/lib/queries';
import { color, radius } from '@/theme';
import { formatRupees } from '@/utils/format';
import { Sheet } from './sheet';
import { Act, Button, Line, Txt } from './ui';

/** "₹40 less", "₹25 more" or "Same cost" */
export function CostTag({ change }: { change: number }) {
  const { t } = useTranslation();
  const same = Math.abs(change) < 50;
  const less = change < 0;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        borderRadius: radius.full,
        paddingHorizontal: 10,
        paddingVertical: 4,
        backgroundColor: same ? color.mist : less ? color.mint : color.butter,
      }}
    >
      <Txt
        as="strong"
        tone={same ? color.ink2 : less ? color.deep : '#7A4F00'}
        style={{ fontSize: 15, lineHeight: 19 }}
      >
        {same
          ? t('swap.same')
          : t(less ? 'swap.less' : 'swap.more', { amount: formatRupees(Math.abs(change)) })}
      </Txt>
    </View>
  );
}

/** What changed in each meal, and what it saved. */
export function Changes({ changes, saved }: { changes: MealChange[]; saved: number }) {
  const { t } = useTranslation();
  if (!changes.length) return <Txt>{t('budget.none')}</Txt>;
  return (
    <View style={{ gap: 4 }}>
      <Txt as="section" tone={color.go}>
        {saved >= 0
          ? t('budget.saved', { amount: formatRupees(saved) })
          : t('budget.costs', { amount: formatRupees(-saved) })}
      </Txt>
      {changes.map((c, i) => (
        <View key={c.slot}>
          {i ? <Line /> : null}
          <View style={{ paddingVertical: 12, gap: 4 }}>
            <Txt as="small">
              {t(`day.${c.day}`)}, {t(`meal.${c.meal}`)}
            </Txt>
            <Txt as="small" style={{ textDecorationLine: 'line-through' }}>
              {c.from}
            </Txt>
            <Txt as="name">{c.to}</Txt>
            <Txt as="small">{c.what}</Txt>
            <CostTag change={-c.saved} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Swap, move or skip, lock and mark cooked, as round actions. */
export function MealActions({
  week,
  meal,
  onSwap,
}: {
  week: WeekView;
  meal: PlannedMeal;
  onSwap: () => void;
}) {
  const { t } = useTranslation();
  const { flag, move, skip } = usePlanActions(week.planId);
  const [open, setOpen] = useState(false);
  const failed = flag.error ?? move.error ?? skip.error;
  const done = { onSuccess: () => setOpen(false) };
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {meal.cooked ? null : <Act icon="swap" label={t('week.swap')} onPress={onSwap} />}
        {meal.cooked ? null : (
          <Act icon="move" label={t('week.move')} onPress={() => setOpen(true)} />
        )}
        {meal.cooked ? null : (
          <Act
            icon="lock"
            label={meal.locked ? t('week.locked') : t('week.lock')}
            on={meal.locked}
            onPress={() => flag.mutate({ slot: meal.slot, locked: !meal.locked })}
          />
        )}
        <Act
          icon="check"
          label={meal.cooked ? t('week.isCooked') : t('week.cooked')}
          on={meal.cooked}
          onPress={() => flag.mutate({ slot: meal.slot, cooked: !meal.cooked })}
        />
      </View>
      {failed ? (
        <Txt as="strong" tone={color.red} accessibilityLiveRegion="polite">
          {getErrorMessage(failed)}
        </Txt>
      ) : null}
      <Sheet open={open} title={t('moveSheet.title')} onClose={() => setOpen(false)}>
        <Txt tone={color.ink2}>{t('moveSheet.help', { meal: t(`meal.${meal.meal}`) })}</Txt>
        {failed ? (
          <Txt as="strong" tone={color.red}>
            {getErrorMessage(failed)}
          </Txt>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {DAYS.filter((d) => d !== meal.day).map((day) => (
            <Pressable
              key={day}
              accessibilityRole="button"
              disabled={move.isPending}
              onPress={() => move.mutate({ slot: meal.slot, day }, done)}
              style={{
                minHeight: 50,
                minWidth: 74,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 16,
                borderRadius: radius.full,
                backgroundColor: color.mint,
              }}
            >
              <Txt as="name" tone={color.deep}>
                {day}
              </Txt>
            </Pressable>
          ))}
        </View>
        <Button
          kind="soft"
          label={t('moveSheet.skip')}
          busy={skip.isPending}
          onPress={() => skip.mutate(meal.slot, done)}
        />
      </Sheet>
    </View>
  );
}
