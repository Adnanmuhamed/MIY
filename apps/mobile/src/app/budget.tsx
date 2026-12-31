import type { ChangeResult, WeekView } from '@miy/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { BudgetSlider } from '@/components/budget-slider';
import { Changes } from '@/components/meal-parts';
import { PriceNote } from '@/components/price-note';
import { Button, RoundButton, Txt } from '@/components/ui';
import { WeekGate } from '@/components/week-gate';
import { errorCode, errorDetails, getErrorMessage } from '@/lib/api';
import { usePlanActions } from '@/lib/queries';
import { color, PAD } from '@/theme';
import { formatRupees } from '@/utils/format';

export default function BudgetScreen() {
  return <WeekGate>{(week) => <Budget week={week} />}</WeekGate>;
}

function Budget({ week }: { week: WeekView }) {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const { rebudget, undo } = usePlanActions(week.planId);
  const { budget } = week;
  const priced = !!budget.prices.updatedAt;
  const [least, setLeast] = useState(Math.min(budget.minimum, budget.estimate));
  const [amount, setAmount] = useState(Math.max(budget.budget, least));
  const [result, setResult] = useState<ChangeResult | null>(null);
  const [note, setNote] = useState('');
  const locked = week.meals.filter((m) => m.locked && !m.cooked).length;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/week'));
  const fit = () => {
    setNote('');
    rebudget.mutate(amount, {
      onSuccess: setResult,
      onError: (error) => {
        const lowest = (errorDetails(error) as { minimum?: number } | undefined)?.minimum;
        if (errorCode(error) === 'BUDGET_TOO_LOW' && lowest) {
          setLeast(lowest);
          setAmount(lowest);
        } else setNote(getErrorMessage(error));
      },
    });
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.white }}>
      <ScrollView
        contentContainerStyle={{
          padding: PAD,
          paddingTop: Platform.OS === 'ios' ? 20 : inset.top + 12,
          gap: 16,
        }}
      >
        <RoundButton icon="close" label={t('common.close')} fill={color.mist} onPress={back} />
        <Txt as="head">{result ? t('budget.changes') : t('budget.title')}</Txt>
        {result ? (
          <Changes changes={result.changes} saved={result.saved} />
        ) : (
          <>
            {priced ? (
              <Txt tone={color.ink2}>
                {t('budget.now', { amount: formatRupees(budget.estimate) })}
              </Txt>
            ) : null}
            <PriceNote
              prices={budget.prices}
              estimate={budget.estimate}
              change={budget.priceChange}
            />
            {priced ? (
              <>
                <BudgetSlider
                  amount={amount}
                  onChange={setAmount}
                  minimum={least}
                  maximum={Math.max(budget.maximum, budget.budget)}
                />
                <Txt as="small">
                  {t('q.15.changed')}. {locked ? t('budget.keepLocked', { count: locked }) : ''}
                </Txt>
              </>
            ) : null}
          </>
        )}
        {note || undo.error ? (
          <Txt as="strong" tone={color.red} accessibilityLiveRegion="assertive">
            {note || getErrorMessage(undo.error)}
          </Txt>
        ) : null}
      </ScrollView>
      <View
        style={{ padding: PAD, paddingBottom: inset.bottom + 14, gap: 10, flexDirection: 'row' }}
      >
        {result ? (
          <>
            <Button
              kind="soft"
              icon="undo"
              label={t('common.undo')}
              busy={undo.isPending}
              style={{ flex: 1 }}
              onPress={() => undo.mutate(undefined, { onSuccess: back })}
            />
            <Button label={t('common.done')} onPress={back} style={{ flex: 1 }} />
          </>
        ) : (
          <Button
            style={{ flex: 1 }}
            label={
              amount === budget.budget
                ? t('budget.same')
                : amount >= budget.estimate
                  ? t('budget.raise', { amount: formatRupees(amount) })
                  : t('budget.fit', { amount: formatRupees(amount) })
            }
            onPress={fit}
            busy={rebudget.isPending}
            disabled={!priced || amount === budget.budget}
          />
        )}
      </View>
    </View>
  );
}
