import { Stack, useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BudgetQuestion } from '@/components/budget-question';
import { QuestionFrame } from '@/components/question-frame';
import { Txt } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { useSaveAnswers } from '@/lib/queries';
import { BODIES, noAtta } from '@/questions/bodies';
import { flushTyped } from '@/questions/parts';
import {
  after,
  answered,
  asksVegDays,
  before,
  canSkip,
  replyTo,
  skipValue,
} from '@/questions/rules';
import { toAnswers, useDraft, type Draft } from '@/stores/draft-store';
import { color } from '@/theme';

export default function QuestionScreen() {
  const params = useLocalSearchParams<{ n: string; edit?: string }>();
  const n = Math.min(15, Math.max(1, Number(params.n) || 1));
  return n === 15 ? <BudgetQuestion /> : <Question key={n} n={n} edit={params.edit === '1'} />;
}

function Question({ n, edit }: { n: number; edit: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { answers, set, reach } = useDraft();
  const [was] = useState<Draft>(answers);
  const save = useSaveAnswers();
  const leaving = useRef(false);
  const navigation = useNavigation();
  const [followsQuestion] = useState(() => {
    const state = navigation.getState();
    return state?.routes[state.index - 1]?.name === 'question/[n]';
  });
  const Body = BODIES[n - 1]!;

  const go = () => {
    if (leaving.current) return;
    flushTyped();
    const now = useDraft.getState().answers;
    if (edit) {
      // A changed diet can bring question 7 with it.
      if (n === 6 && asksVegDays(now) && !answered(7, now))
        return router.replace({ pathname: '/question/[n]', params: { n: '7', edit: '1' } });
      const ready = toAnswers(now);
      if (ready) save.mutate(ready, { onSuccess: () => router.back() });
      return;
    }
    // Atta cannot be ticked as "at home" by someone who now avoids gluten.
    if (n === 8 && noAtta(now) && now.pantry?.includes('atta'))
      set({ pantry: now.pantry.filter((x) => x !== 'atta') });
    if (n === 3 && !now.people) set({ people: 2 });
    leaving.current = true;
    const next = after(n, now);
    reach(next);
    router.push({ pathname: '/question/[n]', params: { n: String(next) } });
    setTimeout(() => (leaving.current = false), 600);
  };
  // Someone who comes back later starts at the question they reached, with only Welcome behind it.
  const jumped = !edit && n > 1 && !followsQuestion;
  const back = () => {
    if (edit) set(was);
    if (jumped)
      router.replace({ pathname: '/question/[n]', params: { n: String(before(n, answers)) } });
    else if (router.canGoBack()) router.back();
    else router.replace('/welcome');
  };
  // Android's own back button does the same as the one on the page.
  useFocusEffect(() => {
    if (Platform.OS !== 'android') return;
    const press = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => press.remove();
  });
  const ok = answered(n, answers) || (edit && canSkip(n));
  return (
    <QuestionFrame
      n={n}
      title={t(`q.${n}.title`)}
      help={t(`q.${n}.help`)}
      reply={save.isPending ? t('q.saving') : replyTo(n, answers, t)}
      button={edit ? t('q.save') : t('q.continue')}
      onNext={go}
      onBack={back}
      ready={ok}
      busy={save.isPending}
      onSkip={
        !edit && canSkip(n) && !answered(n, answers)
          ? () => {
              flushTyped();
              if (!answered(n, useDraft.getState().answers)) set(skipValue(n));
              go();
            }
          : undefined
      }
      underHelp={
        n === 11 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
            {[1, 2, 3].map((i) => (
              <View
                key={i}
                style={{
                  width: 13,
                  height: 13,
                  borderRadius: 7,
                  borderWidth: 2.5,
                  borderColor: color.go,
                  backgroundColor: i <= (answers.vibes?.length ?? 0) ? color.go : color.white,
                }}
              />
            ))}
            <Txt as="strong" style={{ marginLeft: 4 }}>
              {answers.vibes?.length === 3
                ? t('q.11.full')
                : t('q.11.count', { n: answers.vibes?.length ?? 0 })}
            </Txt>
          </View>
        ) : undefined
      }
    >
      <Stack.Screen
        options={{ gestureEnabled: !jumped, animationTypeForReplace: edit ? 'push' : 'pop' }}
      />
      <Body a={answers} set={set} />
      {save.isError ? (
        <Txt
          as="strong"
          tone={color.red}
          style={{ marginTop: 14 }}
          accessibilityLiveRegion="assertive"
        >
          {getErrorMessage(save.error)}
        </Txt>
      ) : null}
    </QuestionFrame>
  );
}
