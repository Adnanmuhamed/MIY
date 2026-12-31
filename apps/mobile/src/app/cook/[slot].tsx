import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { GetReady } from '@/components/get-ready';
import { Button, Drawing, Loading, Problem, RoundButton, Txt } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { usePlanActions, useRecipe, useWeeks } from '@/lib/queries';
import { color, PAD, radius } from '@/theme';

/** Cooking, one step at a time. The screen stays on. */
export default function CookScreen() {
  useKeepAwake();
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const {
    slot,
    plan,
    step: first,
  } = useLocalSearchParams<{ slot: string; plan: string; step?: string }>();
  const recipe = useRecipe(plan, slot);
  const meal = useWeeks().data?.current?.meals.find((m) => m.slot === slot);
  const { flag } = usePlanActions(plan);
  const [at, setAt] = useState(Number(first ?? 0));
  /** Timers go on while other steps are read: step -> when it ends */
  const [ends, setEnds] = useState<Record<number, number>>({});
  const [now, setNow] = useState(() => Date.now());
  const running = Object.values(ends).some((end) => end > now);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => {
      clearInterval(timer);
    };
  }, [running]);
  // Rings when a timer runs out, but not when it is stopped.
  const over = Object.values(ends).filter((end) => end <= now).length;
  useEffect(() => {
    if (!over || Platform.OS === 'web') return;
    Vibration.vibrate([0, 600, 300, 600, 300, 600]);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [over]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/week'));
  if (recipe.isError)
    return <Problem text={getErrorMessage(recipe.error)} onRetry={() => void recipe.refetch()} />;
  if (!recipe.data) return <Loading />;
  const r = recipe.data;
  if (!at)
    return (
      <GetReady recipe={r} onClose={back} onStart={() => setAt(1)} bottom={inset.bottom + 20} />
    );

  if (at > r.steps.length) {
    const name = t(`meal.${meal?.meal ?? 'dinner'}`);
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: color.white,
          padding: PAD,
          paddingBottom: inset.bottom + 14,
        }}
      >
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Drawing id="clean_plate" size={230} />
          <Txt as="poster" style={{ textAlign: 'center' }}>
            {t('cook.done', { meal: name.charAt(0).toUpperCase() + name.slice(1) })}
          </Txt>
          <Txt tone={color.ink2} style={{ textAlign: 'center' }}>
            {t('cook.doneText', { dish: r.name })}
          </Txt>
          {flag.error ? (
            <Txt as="strong" tone={color.red}>
              {getErrorMessage(flag.error)}
            </Txt>
          ) : null}
        </View>
        <Button
          label={t('cook.home')}
          busy={flag.isPending}
          onPress={() =>
            flag.mutate(
              { slot, cooked: true },
              {
                onSuccess: () => {
                  router.dismissAll();
                  router.navigate('/week');
                },
              },
            )
          }
        />
      </View>
    );
  }

  const step = r.steps[at - 1]!;
  const clock = (end: number) => {
    const left = Math.max(0, Math.ceil((end - now) / 1000));
    return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  };
  const end = ends[at];
  const others = Object.entries(ends).filter(([s]) => Number(s) !== at);
  const stop = (s: number) =>
    setEnds(Object.fromEntries(Object.entries(ends).filter(([k]) => Number(k) !== s)));
  return (
    <View style={{ flex: 1, backgroundColor: color.white, paddingTop: inset.top + 10 }}>
      <View style={{ paddingHorizontal: PAD, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <RoundButton icon="close" label={t('common.close')} fill={color.mist} onPress={back} />
        <View style={{ flex: 1, gap: 8 }}>
          <Txt as="strong" tone={color.ink2} style={{ fontSize: 15 }}>
            {t('cook.step', { n: at, total: r.steps.length })}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {r.steps.map((_, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: i + 1 < at ? color.go : i + 1 === at ? color.yellow : color.line,
                }}
              />
            ))}
          </View>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: 28, gap: 20, flexGrow: 1 }}>
        <Txt as="poster" tone={color.go} style={{ fontSize: 72, lineHeight: 78 }}>
          {at}
        </Txt>
        <Txt
          as="section"
          style={{ fontSize: 26, lineHeight: 37, letterSpacing: -0.5 }}
          accessibilityRole="text"
        >
          {step.text}
        </Txt>
        {step.minutes ? (
          end ? (
            <View
              style={{
                backgroundColor: end <= now ? color.yellow : color.butter,
                borderRadius: radius.card,
                padding: 18,
                gap: 10,
              }}
            >
              <Txt as="head" accessibilityLiveRegion={end <= now ? 'assertive' : 'none'}>
                {end <= now ? t('cook.timerDone') : t('cook.running', { time: clock(end) })}
              </Txt>
              <Button
                kind="soft"
                label={end <= now ? t('common.done') : t('cook.stop')}
                onPress={() => stop(at)}
              />
            </View>
          ) : (
            <Button
              kind="soft"
              icon="timer"
              label={t('cook.timer', { count: step.minutes })}
              onPress={() => {
                setNow(Date.now());
                setEnds({ ...ends, [at]: Date.now() + step.minutes! * 60_000 });
              }}
            />
          )
        ) : null}
        {others.map(([s, e]) => (
          <Txt key={s} as="strong" accessibilityLiveRegion={e <= now ? 'assertive' : 'none'}>
            {t('cook.step', { n: s, total: r.steps.length })}:{' '}
            {e <= now ? t('cook.timerDone') : t('cook.running', { time: clock(e) })}
          </Txt>
        ))}
      </ScrollView>
      <View
        style={{ flexDirection: 'row', gap: 10, padding: PAD, paddingBottom: inset.bottom + 14 }}
      >
        <RoundButton
          size={60}
          icon="back"
          label={t('cook.previous')}
          fill={color.mist}
          onPress={() => setAt(at - 1)}
        />
        <Button
          style={{ flex: 1 }}
          label={at === r.steps.length ? t('cook.finish') : t('cook.next')}
          onPress={() => setAt(at + 1)}
        />
      </View>
    </View>
  );
}
