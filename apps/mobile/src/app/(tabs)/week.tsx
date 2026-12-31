import type { PlannedMeal, WeekView } from '@miy/shared';
import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AreaChip } from '@/components/area-chip';
import { DishHero } from '@/components/dish-hero';
import { MealActions } from '@/components/meal-parts';
import { PriceNote } from '@/components/price-note';
import { Button, Drawing, Food, Icon, Line, Link, Pill, Txt } from '@/components/ui';
import { WeekGate } from '@/components/week-gate';
import { useWeeks, usePlanActions } from '@/lib/queries';
import { BAR, color, PAD, radius } from '@/theme';
import { daysBetween, formatDay, formatRupees, todayIST } from '@/utils/format';
import { toCook, whenText } from '@/utils/meals';

export default function WeekTab() {
  return <WeekGate>{(week, next) => <Week week={week} next={next} />}</WeekGate>;
}

function Week({ week, next }: { week: WeekView; next: WeekView | null }) {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const weeks = useWeeks();
  const { undo } = usePlanActions(week.planId);
  const first = toCook(week)[0];
  const open = (m: PlannedMeal) =>
    router.push({ pathname: '/meal/[slot]', params: { slot: m.slot, plan: week.planId } });
  const { budget } = week;
  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: BAR + inset.bottom }}
      refreshControl={
        <RefreshControl
          refreshing={weeks.isRefetching}
          onRefresh={() => void weeks.refetch()}
          tintColor={color.deep}
        />
      }
    >
      {first?.dish ? (
        <>
          <DishHero
            art={first.dish.art}
            minutes={first.dish.minutes}
            label={first.dish.name}
            onPress={() => open(first)}
            top={<AreaChip />}
          />
          <View style={{ paddingHorizontal: PAD, paddingTop: 8, gap: 12 }}>
            <View style={{ gap: 4 }}>
              <Txt as="name" tone={color.go}>
                {whenText(first, t)}
              </Txt>
              <Txt as="poster" style={{ fontSize: 34, lineHeight: 38 }}>
                {first.dish.name}
              </Txt>
              <Txt tone={color.ink2}>{first.reason}</Txt>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Pill icon="group" label={t('week.for', { count: week.people })} />
              {first.vegOnly ? <Pill icon="leaf" label={t('week.vegDay')} /> : null}
              {first.dish.changeNote ? (
                <Pill
                  icon="swap"
                  fill={color.butter}
                  tone="#7A4F00"
                  label={first.dish.changeNote}
                />
              ) : null}
            </View>
            <MealActions
              week={week}
              meal={first}
              onSwap={() =>
                router.push({
                  pathname: '/swap/[slot]',
                  params: { slot: first.slot, plan: week.planId },
                })
              }
            />
            <Button
              label={t('week.start')}
              onPress={() => router.push({ pathname: '/cook', params: { slot: first.slot } })}
            />
          </View>
        </>
      ) : (
        <View style={{ paddingTop: inset.top + 12, paddingHorizontal: PAD, gap: 12 }}>
          <View style={{ flexDirection: 'row' }}>
            <AreaChip />
          </View>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Drawing id="clean_plate" size={190} />
            <Txt as="head">{t('week.allDone')}</Txt>
            <Txt tone={color.ink2} style={{ textAlign: 'center' }}>
              {t('week.allDoneText')}
            </Txt>
          </View>
        </View>
      )}

      <View style={{ paddingHorizontal: PAD, marginTop: 28, gap: 14 }}>
        <Txt as="section">{t('week.planned', { count: budget.mealCount })}</Txt>
        <DayDots week={week} />
        <Line />
        <DayLists week={week} onOpen={open} />

        <View
          style={{ backgroundColor: color.mist, borderRadius: radius.card, padding: 18, gap: 10 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Txt as="name">{t('week.budget')}</Txt>
              {budget.prices.updatedAt ? (
                <Txt as="small">
                  {t('week.budgetOf', {
                    estimate: formatRupees(budget.estimate),
                    budget: formatRupees(budget.budget),
                  })}
                </Txt>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('budget.title')}
              onPress={() => router.push('/budget')}
              style={{
                minHeight: 46,
                justifyContent: 'center',
                borderRadius: radius.full,
                backgroundColor: color.white,
                paddingHorizontal: 18,
              }}
            >
              <Txt as="name" tone={color.deep}>
                {t('week.changeBudget')}
              </Txt>
            </Pressable>
          </View>
          {budget.estimate > budget.budget ? (
            <Txt as="strong" tone="#7A4F00">
              {t('week.over', { amount: formatRupees(budget.estimate - budget.budget) })}
            </Txt>
          ) : null}
          <PriceNote
            prices={budget.prices}
            estimate={budget.estimate}
            change={budget.priceChange}
          />
          {week.canUndo ? (
            <Link icon="undo" label={t('week.undo')} onPress={() => undo.mutate()} />
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/groceries')}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: color.mint,
            borderRadius: radius.card,
            padding: 18,
          }}
        >
          <View style={{ flex: 1 }}>
            <Txt as="section" style={{ fontSize: 21 }}>
              {t('week.groceries')}
            </Txt>
            <Txt as="small">
              {week.groceriesLeft
                ? t('week.toGet', { count: week.groceriesLeft })
                : t('week.gotAll')}
            </Txt>
          </View>
          <View
            style={{
              width: 54,
              height: 54,
              borderRadius: 27,
              backgroundColor: color.go,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="basket" tone={color.white} />
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/next')}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: color.butter,
            borderRadius: radius.card,
            padding: 18,
            minHeight: 66,
          }}
        >
          <Txt as="section" style={{ flex: 1, fontSize: 21 }}>
            {next ? t('week.nextReady') : t('week.next')}
          </Txt>
          <Icon name="next" />
        </Pressable>
      </View>
    </ScrollView>
  );
}

/** Seven dots, one for each day from the first. */
function DayDots({ week }: { week: WeekView }) {
  const dates = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.parse(week.weekStart) + i * 86_400_000).toISOString().slice(0, 10),
  );
  const letters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return (
    <View
      style={{ flexDirection: 'row', justifyContent: 'space-between' }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {dates.map((date) => {
        const meals = week.meals.filter((m) => m.date === date && m.dish);
        const today = date === todayIST();
        const done = meals.length > 0 && meals.every((m) => m.cooked);
        return (
          <View key={date} style={{ alignItems: 'center', gap: 6 }}>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                borderWidth: meals.length ? 2 : 0,
                borderColor: today ? color.yellow : done ? color.go : color.line,
                backgroundColor: today ? color.yellow : done ? color.go : color.white,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {done ? (
                <Icon name="check" size={20} tone={color.white} />
              ) : (
                <View
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 5,
                    backgroundColor: today ? color.ink : meals.length ? color.go : color.line,
                  }}
                />
              )}
            </View>
            <Txt as="strong" style={{ fontSize: 15 }}>
              {letters[new Date(date).getUTCDay()]}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

function DayLists({ week, onOpen }: { week: WeekView; onOpen: (meal: PlannedMeal) => void }) {
  const { t } = useTranslation();
  const days = [...new Set(week.meals.map((m) => m.date))];
  return (
    <View style={{ gap: 24, paddingBottom: 12 }}>
      {days.map((date) => {
        const meals = week.meals.filter((m) => m.date === date);
        const away = daysBetween(todayIST(), date);
        return (
          <View key={date} style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Txt as="section" style={{ fontSize: 21 }}>
                {away === 0 ? 'Today' : meals[0]!.day}
              </Txt>
              <Txt as="small">{formatDay(date)}</Txt>
              {meals[0]!.vegOnly ? (
                <View accessible accessibilityLabel={t('week.vegDay')}>
                  <Icon name="leaf" size={20} tone={color.go} />
                </View>
              ) : null}
            </View>
            {meals.map((m) => (
              <Pressable
                key={m.slot}
                accessibilityRole="button"
                disabled={!m.dish}
                onPress={() => onOpen(m)}
                style={({ pressed }) => [
                  { flexDirection: 'row', alignItems: 'center', gap: 14 },
                  pressed && { opacity: 0.7 },
                ]}
              >
                {m.dish ? (
                  <Food
                    art={m.dish.art}
                    style={{
                      width: 84,
                      height: 84,
                      borderRadius: radius.photo,
                      opacity: m.cooked ? 0.55 : 1,
                    }}
                  />
                ) : (
                  <View
                    style={{
                      width: 84,
                      height: 84,
                      borderRadius: radius.photo,
                      backgroundColor: color.mist,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Drawing id="clean_plate" size={56} />
                  </View>
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt as="small">{t(`q.opt.${m.meal}`)}</Txt>
                  <Txt as="name">{m.dish?.name ?? t('week.nothing')}</Txt>
                  <Txt as="small">{m.reason}</Txt>
                </View>
                {m.cooked ? (
                  <Icon name="check" tone={color.go} />
                ) : m.locked ? (
                  <View accessible accessibilityLabel={t('week.locked')}>
                    <Icon name="lock" size={20} tone={color.deep} />
                  </View>
                ) : null}
              </Pressable>
            ))}
          </View>
        );
      })}
    </View>
  );
}
