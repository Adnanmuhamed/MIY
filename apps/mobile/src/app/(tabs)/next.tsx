import { DAYS, type Day, type WeekView } from '@miy/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { PriceNote } from '@/components/price-note';
import { Button, Cell, Food, Line, Loading, RoundButton, Tick, Txt } from '@/components/ui';
import { WeekGate } from '@/components/week-gate';
import { getErrorMessage } from '@/lib/api';
import { useMe, usePlanNext } from '@/lib/queries';
import { Grid } from '@/questions/parts';
import { BAR, color, PAD, radius } from '@/theme';
import { formatDay, formatRupees } from '@/utils/format';

export default function NextTab() {
  return (
    <WeekGate>{(week, next) => (next ? <Planned next={next} /> : <Choose week={week} />)}</WeekGate>
  );
}

function Choose({ week, onDone }: { week: WeekView; onDone?: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const answers = useMe().data?.answers;
  const plan = usePlanNext();
  const [picked, setPicked] = useState<Day[] | null>(null);
  const days = picked ?? answers?.days ?? [];
  const [guests, setGuests] = useState(0);
  const [away, setAway] = useState(false);
  const [lessTime, setLessTime] = useState(false);
  const [tighterBudget, setTighter] = useState(false);
  const [replace, setReplace] = useState(false);
  const count = days.length * (answers?.meals.length ?? 1);
  const from = new Date(Date.parse(week.weekStart) + 7 * 86_400_000).toISOString().slice(0, 10);
  const room = 12 - (answers?.people ?? 1);

  if (plan.isPending) return <Loading title={t('next.working')} text={t('q.15.working1')} />;
  const option = (label: string, on: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="checkbox"
      aria-checked={on}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: 56,
        borderRadius: radius.full,
        paddingHorizontal: 14,
        backgroundColor: on ? color.mint : color.mist,
      }}
    >
      <Tick on={on} />
      <Txt as="strong" style={{ flex: 1, fontSize: 15 }}>
        {label}
      </Txt>
    </Pressable>
  );
  const save = () =>
    plan.mutate(
      {
        days: DAYS.filter((d) => days.includes(d)),
        guests,
        lessTime,
        tighterBudget,
        replaceThisWeek: replace,
      },
      {
        onSuccess: () => {
          onDone?.();
          if (replace) router.navigate('/week');
        },
      },
    );
  return (
    <ScrollView
      contentContainerStyle={{
        padding: PAD,
        paddingTop: inset.top + 24,
        paddingBottom: BAR + inset.bottom + 16,
        gap: 14,
      }}
    >
      <Txt as="poster">{t('next.title')}</Txt>
      <Txt tone={color.ink2}>{t('next.sub', { count })}</Txt>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {DAYS.map((day) => {
          const on = days.includes(day);
          return (
            <Pressable
              key={day}
              accessibilityRole="checkbox"
              accessibilityLabel={t(`day.${day}`)}
              aria-checked={on}
              onPress={() => setPicked(on ? days.filter((d) => d !== day) : [...days, day])}
              style={{
                flex: 1,
                height: 76,
                borderRadius: 26,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? color.go : color.mist,
              }}
            >
              <Txt
                as="name"
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
                tone={on ? color.white : color.ink}
                style={{ fontSize: 15 }}
              >
                {day}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      <Txt as="section" style={{ marginTop: 14 }}>
        {t('next.different')}
      </Txt>
      <Grid columns={2}>
        {[
          option(t('next.guests'), guests > 0, () => setGuests(guests ? 0 : Math.min(2, room))),
          option(t('next.travelling'), away, () => setAway(!away)),
          option(t('next.lessTime'), lessTime, () => setLessTime(!lessTime)),
          option(t('next.tighter'), tighterBudget, () => setTighter(!tighterBudget)),
        ]}
      </Grid>
      {guests ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Txt as="strong" style={{ flex: 1 }}>
            {t('next.guestCount', { count: guests })}
          </Txt>
          <RoundButton
            icon="minus"
            label={t('q.3.fewer')}
            fill={color.mist}
            onPress={() => setGuests(guests - 1)}
          />
          <RoundButton
            icon="plus"
            label={t('q.3.more')}
            fill={color.mist}
            disabled={guests >= room}
            onPress={() => setGuests(guests + 1)}
          />
        </View>
      ) : null}
      {away ? <Txt as="strong">{t('next.travelHelp')}</Txt> : null}
      <Txt as="section" style={{ marginTop: 14 }}>
        {t('next.when')}
      </Txt>
      <Grid columns={2}>
        {(
          [
            [false, t('next.after'), t('next.from', { date: formatDay(from) })],
            [true, t('next.replace'), t('next.replaceHelp')],
          ] as const
        ).map(([value, title, sub]) => (
          <Cell
            key={title}
            role="radio"
            on={replace === value}
            onPress={() => setReplace(value)}
            label={title}
            style={{ flex: 1, padding: 14, minHeight: 112 }}
          >
            <View style={{ paddingRight: 30 }}>
              <Txt as="name">{title}</Txt>
            </View>
            <Txt as="small">{sub}</Txt>
            <View style={{ position: 'absolute', top: 10, right: 10 }}>
              <Tick on={replace === value} />
            </View>
          </Cell>
        ))}
      </Grid>
      {plan.error ? (
        <Txt as="strong" tone={color.red} accessibilityLiveRegion="assertive">
          {getErrorMessage(plan.error)}
        </Txt>
      ) : null}
      <Txt as="small" style={{ textAlign: 'center', marginTop: 8 }}>
        {!days.length
          ? t('next.pickDay')
          : guests || away || lessTime || tighterBudget || picked
            ? t('next.noted')
            : t('next.usual')}
      </Txt>
      <Button label={t('next.save')} disabled={!days.length} onPress={save} />
    </ScrollView>
  );
}

function Planned({ next }: { next: WeekView }) {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const [again, setAgain] = useState(false);
  if (again) {
    // Its first day is seven days before the "after this week" it stands for.
    const start = new Date(Date.parse(next.weekStart) - 7 * 86_400_000).toISOString().slice(0, 10);
    return <Choose week={{ ...next, weekStart: start }} onDone={() => setAgain(false)} />;
  }
  return (
    <ScrollView
      contentContainerStyle={{
        padding: PAD,
        paddingTop: inset.top + 24,
        paddingBottom: BAR + inset.bottom + 16,
        gap: 12,
      }}
    >
      <Txt as="poster">{t('next.title')}</Txt>
      <Txt tone={color.ink2}>
        {t('next.planned', { date: formatDay(next.weekStart) })}.{' '}
        {t('week.for', { count: next.people })}.
      </Txt>
      {next.budget.prices.updatedAt ? (
        <Txt as="head" tone={color.go}>
          {formatRupees(next.budget.estimate)}
        </Txt>
      ) : null}
      <PriceNote
        prices={next.budget.prices}
        estimate={next.budget.estimate}
        change={next.budget.priceChange}
      />
      {next.meals.map((m, i) => (
        <View key={m.slot} style={{ gap: 12 }}>
          {i ? <Line /> : null}
          <Pressable
            accessibilityRole="button"
            disabled={!m.dish}
            onPress={() =>
              router.push({ pathname: '/meal/[slot]', params: { slot: m.slot, plan: next.planId } })
            }
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}
          >
            <Food
              art={m.dish?.art ?? 'art:clean_plate'}
              style={{ width: 84, height: 84, borderRadius: radius.photo }}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt as="small">
                {t(`day.${m.day}`)} {formatDay(m.date)}, {t(`meal.${m.meal}`)}
              </Txt>
              <Txt as="name">{m.dish?.name ?? t('week.nothing')}</Txt>
              <Txt as="small">{m.reason}</Txt>
            </View>
          </Pressable>
        </View>
      ))}
      <Button
        kind="soft"
        label={t('next.again')}
        onPress={() => setAgain(true)}
        style={{ marginTop: 12 }}
      />
    </ScrollView>
  );
}
