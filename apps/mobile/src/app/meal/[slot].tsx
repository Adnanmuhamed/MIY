import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { DishHero } from '@/components/dish-hero';
import { MealActions } from '@/components/meal-parts';
import { Button, Line, Link, Loading, Pill, Problem, RoundButton, Txt } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { useRecipe, useWeeks } from '@/lib/queries';
import { color, PAD, radius } from '@/theme';
import { andList } from '@/utils/format';
import { whenText } from '@/utils/meals';

export default function MealScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const { slot, plan } = useLocalSearchParams<{ slot: string; plan: string }>();
  const weeks = useWeeks();
  const recipe = useRecipe(plan, slot);
  const week = [weeks.data?.current, weeks.data?.next].find((w) => w?.planId === plan);
  const meal = week?.meals.find((m) => m.slot === slot);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/week'));

  // The meal was skipped or moved from this very page.
  if (week && !meal?.dish) return <Problem text={t('week.nothing')} onRetry={back} />;
  if (recipe.isError)
    return <Problem text={getErrorMessage(recipe.error)} onRetry={() => void recipe.refetch()} />;
  if (!recipe.data || !week || !meal) return <Loading />;
  const r = recipe.data;
  const swap = () => router.push({ pathname: '/swap/[slot]', params: { slot, plan } });
  return (
    <View style={{ flex: 1, backgroundColor: color.white }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 + inset.bottom }}>
        <DishHero
          art={r.art}
          minutes={r.minutes}
          top={<RoundButton icon="back" label={t('common.back')} onPress={back} />}
        />
        <View style={{ paddingHorizontal: PAD, paddingTop: 8, gap: 14 }}>
          <View style={{ gap: 4 }}>
            <Txt as="name" tone={color.go}>
              {whenText(meal, t)}
            </Txt>
            <Txt as="poster" style={{ fontSize: 34, lineHeight: 38 }}>
              {r.name}
            </Txt>
            <Txt tone={color.ink2}>{meal.reason}</Txt>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Pill label={r.diet} icon={/Veg/.test(r.diet) ? 'leaf' : undefined} />
            <Pill icon="group" label={t('week.for', { count: r.people })} />
            {r.changeNote ? (
              <Pill icon="swap" fill={color.butter} tone="#7A4F00" label={r.changeNote} />
            ) : null}
          </View>
          {r.waitingMinutes ? (
            <Txt as="strong">{t('dish.waiting', { count: r.waitingMinutes })}</Txt>
          ) : null}
          <MealActions week={week} meal={meal} onSwap={swap} />

          <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 14 }}>
            <Txt as="section" style={{ flex: 1 }}>
              {t('dish.ingredients')}
            </Txt>
            <Txt as="small">{t('dish.for', { count: r.people })}</Txt>
          </View>
          <View>
            {r.ingredients.map((i, at) => (
              <View key={i.key}>
                {at ? <Line /> : null}
                <View style={{ flexDirection: 'row', gap: 16, paddingVertical: 12 }}>
                  <Txt style={{ flex: 1 }}>
                    {i.name}
                    {i.optional ? ` (${t('dish.optional')})` : ''}
                  </Txt>
                  <Txt as="strong" style={{ textAlign: 'right', flexShrink: 1, maxWidth: '58%' }}>
                    {i.quantity}
                  </Txt>
                </View>
              </View>
            ))}
          </View>
          <Txt as="name">{t('dish.tools')}</Txt>
          <Txt>{r.tools.join(', ')}</Txt>

          <View
            style={{
              backgroundColor: color.butter,
              borderRadius: radius.card,
              padding: 16,
              gap: 6,
            }}
          >
            <Txt as="strong">
              {r.allergens.length
                ? t('dish.contains', {
                    list: andList(r.allergens.map((a) => t(`allergen.${a}`, { defaultValue: a }))),
                  })
                : t('dish.containsNone')}
            </Txt>
            {r.labelCheck.length ? (
              <Txt as="small">{t('dish.check', { list: andList(r.labelCheck) })}</Txt>
            ) : null}
          </View>

          <Txt as="section" style={{ marginTop: 14 }}>
            {t('dish.steps', { count: r.steps.length })}
          </Txt>
          {r.steps.map((step, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 14, paddingVertical: 8 }}>
              <Txt as="head" tone={color.go} style={{ width: 34 }}>
                {i + 1}
              </Txt>
              <View style={{ flex: 1, gap: 8 }}>
                <Txt style={{ fontSize: 17, lineHeight: 26 }}>{step.text}</Txt>
                {step.minutes ? (
                  <Pill
                    icon="clock"
                    fill={color.butter}
                    tone={color.ink}
                    label={`${step.minutes} ${t('week.min')}`}
                  />
                ) : null}
              </View>
            </View>
          ))}
          {r.safety ? (
            <View style={{ gap: 4 }}>
              <Txt as="name">{t('dish.note')}</Txt>
              <Txt>{r.safety}</Txt>
            </View>
          ) : null}
          {r.videos[0] ? (
            <Link
              icon="next"
              label={t('dish.video')}
              onPress={() => void Linking.openURL(r.videos[0]!)}
            />
          ) : null}

          <Txt as="section" style={{ marginTop: 14 }}>
            {t('dish.nutrition')}
          </Txt>
          <View style={{ flexDirection: 'row' }}>
            {(
              [
                ['kcal', r.kcal, ''],
                ['protein', r.protein, ' g'],
                ['carbs', r.carbs, ' g'],
                ['fat', r.fat, ' g'],
              ] as const
            ).map(([id, value, unit]) => (
              <View key={id} style={{ flex: 1 }}>
                <Txt as="section" style={{ fontSize: 20 }}>
                  {value}
                  {unit}
                </Txt>
                <Txt as="small">{t(`dish.${id}`)}</Txt>
              </View>
            ))}
          </View>
          {r.art.startsWith('photo:') ? <Txt as="small">{t('dish.photo')}</Txt> : null}
          {meal.cooked ? null : (
            <Button kind="soft" icon="swap" label={t('dish.instead')} onPress={swap} />
          )}
        </View>
      </ScrollView>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          padding: PAD,
          paddingBottom: inset.bottom + 14,
          backgroundColor: 'rgba(255,255,255,0.96)',
        }}
      >
        <Button
          label={t('week.start')}
          onPress={() => router.push({ pathname: '/cook/[slot]', params: { slot, plan } })}
        />
      </View>
    </View>
  );
}
