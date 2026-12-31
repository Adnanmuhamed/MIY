import type { HiddenPlan } from '@miy/shared';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorCode, errorDetails, getErrorMessage } from '@/lib/api';
import {
  useAccept,
  useAreaPrices,
  useDraftBudget,
  useDraftPlan,
  useMe,
  useReprice,
} from '@/lib/queries';
import { toAnswers, useDraft } from '@/stores/draft-store';
import { color } from '@/theme';
import { andList, formatRupees } from '@/utils/format';
import { BudgetSlider } from './budget-slider';
import { PriceNote } from './price-note';
import { QuestionFrame } from './question-frame';
import { Line, Loading, Problem, Txt } from './ui';

/** How long to wait for this area's prices when others are saved. */
const PATIENCE = 20_000;

/** Question 15. The week exists by now, but only its cost is shown: no menu and no dish names. */
export function BudgetQuestion() {
  const { t } = useTranslation();
  const router = useRouter();
  const answers = useDraft((s) => s.answers);
  const make = useDraftPlan();
  const fit = useDraftBudget();
  const accept = useAccept();
  const account = useMe().data?.account;
  const area = useAreaPrices();
  const reprice = useReprice();
  const [waited, setWaited] = useState(false);
  const [madeAt, setMadeAt] = useState(0);
  const [plan, setPlan] = useState<HiddenPlan | null>(null);
  const [amount, setAmount] = useState(0);
  const [problem, setProblem] = useState('');
  const [step, setStep] = useState(0);
  const started = useRef(false);
  const ready = toAnswers(answers);

  const start = () => {
    if (!ready) return;
    make.mutate(ready, {
      onSuccess: (made) => {
        setPlan(made);
        setMadeAt(Date.now());
        setAmount(made.budget.estimate);
        if (made.budget.prices.loading) void area.refetch();
      },
      onError: (error) => {
        started.current = false;
        setProblem(getErrorMessage(error));
      },
    });
  };
  const now = area.data;
  // This area's own new prices first. Saved ones when those can't be had, or take too long.
  const enough = !!now && (now.fresh || (now.saved !== 'none' && (!now.loading || waited)));
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), PATIENCE);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!ready) router.replace('/question/1');
    else if (enough && !started.current && !problem) {
      started.current = true;
      start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enough, problem]);
  // The prices came after the estimate: add the same meals up again, and say why it changed.
  const late =
    !!plan?.budget.prices.loading && !!now && !now.loading && area.dataUpdatedAt > madeAt;
  const adding = fit.isPending || accept.isPending || accept.isSuccess;
  useEffect(() => {
    if (!late || adding || !plan) return;
    const chosen = Math.abs(amount - plan.budget.estimate) >= 100;
    reprice.mutate(plan.planId, {
      onSuccess: (next) => {
        setPlan(next);
        // An amount they picked themselves stays, unless their meals can't cost that little now.
        setAmount((old) => (chosen ? Math.max(old, next.budget.minimum) : next.budget.estimate));
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [late, adding]);
  useEffect(() => {
    if (plan) return;
    const timer = setInterval(() => setStep((s) => Math.min(2, s + 1)), 3500);
    return () => clearInterval(timer);
  }, [plan]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/question/14'));
  if (!plan) {
    if (problem)
      return (
        <Problem
          text={problem}
          onRetry={() => {
            setProblem('');
            void area.refetch();
          }}
        />
      );
    if (area.error && !now)
      return <Problem text={getErrorMessage(area.error)} onRetry={() => void area.refetch()} />;
    if (now && !now.loading && now.saved === 'none' && !area.retry.isPending)
      return (
        <Problem
          title={t('prices.none')}
          text={area.retry.error ? getErrorMessage(area.retry.error) : t('prices.noneText')}
          onRetry={() => area.retry.mutate()}
        />
      );
    if (!enough) return <Loading title={t('prices.loading')} text={t('prices.loadingText')} />;
    return (
      <Loading
        title={t('q.15.working')}
        text={
          [
            t('q.15.working1'),
            t('q.15.working2', { count: answers.people ?? 2 }),
            t('q.15.working3'),
          ][step]
        }
      />
    );
  }

  const { budget } = plan;
  const changed = Math.abs(amount - budget.estimate) >= 100;
  const busy = fit.isPending || accept.isPending || reprice.isPending;
  const see = async () => {
    setProblem('');
    try {
      if (changed) await fit.mutateAsync({ id: plan.planId, amount });
      await accept.mutateAsync(plan.planId);
      if (router.canDismiss()) router.dismissAll();
      // Someone who is signed in already has nothing left to set up.
      router.replace(account ? '/week' : '/all-set');
    } catch (error) {
      const least = (errorDetails(error) as { minimum?: number } | undefined)?.minimum;
      if (errorCode(error) === 'BUDGET_TOO_LOW' && least) {
        setPlan({ ...plan, budget: { ...budget, minimum: least } });
        setAmount(least);
      } else setProblem(getErrorMessage(error));
    }
  };
  if (!budget.mealCount) {
    return (
      <QuestionFrame
        n={15}
        title={t('q.15.nothing')}
        help={t('q.15.nothingText')}
        reply=""
        button={t('common.back')}
        onNext={back}
        onBack={back}
        ready
      >
        {null}
      </QuestionFrame>
    );
  }
  return (
    <QuestionFrame
      n={15}
      title={t('q.15.title')}
      help={t('q.15.help', { count: budget.people })}
      reply={changed ? t('q.15.changed') : t('q.15.keep')}
      button={t('q.15.button')}
      onNext={() => void see()}
      onBack={back}
      ready
      busy={busy}
    >
      <View style={{ gap: 18, flexGrow: 1, justifyContent: 'space-between' }}>
        <View style={{ gap: 14 }}>
          <PriceNote
            prices={budget.prices}
            estimate={budget.estimate}
            change={budget.priceChange}
          />
          <BudgetSlider
            amount={amount}
            onChange={setAmount}
            minimum={Math.min(budget.minimum, budget.estimate)}
            maximum={budget.maximum}
          />
          <Txt as="small">{t('q.15.packs')}</Txt>
        </View>
        <View style={{ gap: 14 }}>
          {budget.emptyMeals ? (
            <Txt as="strong">{t('q.15.empty', { count: budget.emptyMeals })}</Txt>
          ) : null}
          {plan.unknownAllergies.length ? (
            <Txt as="strong">{t('q.15.unknown', { words: andList(plan.unknownAllergies) })}</Txt>
          ) : null}
          {problem ? (
            <Txt as="strong" tone={color.red} accessibilityLiveRegion="assertive">
              {problem}
            </Txt>
          ) : null}
          <Line />
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1 }}>
              <Txt as="section">{budget.mealCount}</Txt>
              <Txt as="small">{t('q.15.meals', { count: budget.mealCount })}</Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt as="section">{formatRupees(amount / budget.mealCount / budget.people)}</Txt>
              <Txt as="small">{t('q.15.each')}</Txt>
            </View>
          </View>
        </View>
      </View>
    </QuestionFrame>
  );
}
