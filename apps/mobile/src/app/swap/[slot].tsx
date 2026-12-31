import type { AskResult, MealOption } from '@miy/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { CostTag } from '@/components/meal-parts';
import { Button, Food, Icon, Line, Loading, Problem, RoundButton, Txt } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { useOptions, usePlanActions, useWeeks } from '@/lib/queries';
import { color, face, PAD, radius } from '@/theme';

export default function SwapScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const { slot, plan } = useLocalSearchParams<{ slot: string; plan: string }>();
  const weeks = useWeeks();
  const options = useOptions(plan, slot);
  const { ask, choose } = usePlanActions(plan);
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<AskResult | null>(null);
  const meal = [weeks.data?.current, weeks.data?.next]
    .find((w) => w?.planId === plan)
    ?.meals.find((m) => m.slot === slot);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/week'));
  const pick = (option: MealOption) => choose.mutate({ slot, option }, { onSuccess: back });
  const send = () => {
    if (text.trim().length > 1) ask.mutate({ slot, text: text.trim() }, { onSuccess: setAnswer });
  };

  if (options.isError)
    return <Problem text={getErrorMessage(options.error)} onRetry={() => void options.refetch()} />;
  if (!options.data) return <Loading />;
  const groups = [
    [t('swap.versions'), options.data.filter((o) => o.kind === 'change')],
    [t('swap.others'), options.data.filter((o) => o.kind === 'swap')],
  ] as const;
  const failed = choose.error ?? ask.error;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: color.white }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: PAD,
          paddingTop: Platform.OS === 'ios' ? 20 : inset.top + 12,
          paddingBottom: inset.bottom + 32,
          gap: 12,
        }}
      >
        <RoundButton icon="close" label={t('common.close')} fill={color.mist} onPress={back} />
        <Txt as="head">{t('swap.title')}</Txt>
        {meal?.dish ? <Txt tone={color.ink2}>{t('swap.now', { dish: meal.dish.name })}</Txt> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={send}
            accessibilityLabel={t('swap.ask')}
            placeholder={t('swap.eg')}
            placeholderTextColor={color.ink2}
            maxLength={200}
            returnKeyType="send"
            style={{
              flex: 1,
              minHeight: 56,
              borderWidth: 1.5,
              borderColor: '#8A958E',
              borderRadius: 18,
              paddingHorizontal: 16,
              fontFamily: face.text,
              fontSize: 16,
              color: color.ink,
            }}
          />
          <Button
            label={t('swap.askButton')}
            onPress={send}
            busy={ask.isPending}
            disabled={text.trim().length < 2}
            style={{ minHeight: 56, paddingHorizontal: 20 }}
          />
        </View>
        {failed ? (
          <Txt as="strong" tone={color.red} accessibilityLiveRegion="assertive">
            {getErrorMessage(failed)}
          </Txt>
        ) : null}
        {answer ? (
          <View
            style={{ backgroundColor: color.mint, borderRadius: radius.card, padding: 14, gap: 10 }}
            accessibilityLiveRegion="polite"
          >
            <Txt as="strong">{answer.message}</Txt>
            {answer.option ? (
              <>
                <Option option={answer.option} busy={false} onPress={() => pick(answer.option!)} />
                <Button
                  label={t('swap.use')}
                  busy={choose.isPending}
                  onPress={() => pick(answer.option!)}
                />
              </>
            ) : null}
          </View>
        ) : null}
        {options.data.length ? <Txt as="small">{t('swap.week')}</Txt> : <Txt>{t('swap.none')}</Txt>}
        {groups.map(([title, list]) =>
          list.length ? (
            <View key={title} style={{ marginTop: 10 }}>
              <Txt as="section">{title}</Txt>
              {list.map((o, i) => (
                <View key={`${o.recipeId}${o.variantKey}`}>
                  {i ? <Line /> : null}
                  <Option option={o} busy={choose.isPending} onPress={() => pick(o)} />
                </View>
              ))}
            </View>
          ) : null,
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Option({
  option,
  busy,
  onPress,
}: {
  option: MealOption;
  busy: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { dish } = option;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
        (pressed || busy) && { opacity: 0.6 },
      ]}
    >
      <Food art={dish.art} style={{ width: 84, height: 84, borderRadius: radius.photo }} />
      <View style={{ flex: 1, gap: 4 }}>
        <Txt as="name">{dish.name}</Txt>
        {dish.changeNote ? <Txt as="small">{dish.changeNote}</Txt> : null}
        <Txt as="small">{t('swap.info', { minutes: dish.minutes, kcal: dish.kcal })}</Txt>
        <CostTag change={option.costChange} />
      </View>
      <Icon name="chevron" tone={color.ink2} />
    </Pressable>
  );
}
