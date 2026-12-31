import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { color, PAD, shadow } from '@/theme';
import { Button, RoundButton, Thali, Txt } from './ui';

const sectionOf = (n: number) =>
  n <= 5 ? 'you' : n <= 11 ? 'food' : n <= 13 ? 'kitchen' : 'target';

export function QuestionFrame({
  n,
  title,
  help,
  children,
  reply,
  button,
  onNext,
  onBack,
  ready,
  busy,
  onSkip,
  underHelp,
}: {
  n: number;
  title: string;
  help: string;
  children: ReactNode;
  reply: string;
  button: string;
  onNext: () => void;
  onBack: () => void;
  ready: boolean;
  busy?: boolean;
  onSkip?: () => void;
  underHelp?: ReactNode;
}) {
  const { t } = useTranslation();
  const inset = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: color.white }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingTop: inset.top + 8,
          paddingHorizontal: PAD,
          paddingBottom: 8,
        }}
      >
        <RoundButton icon="back" label={t('common.back')} onPress={onBack} fill={color.mist} />
        <View style={{ flex: 1, gap: 8 }}>
          <Txt as="strong" tone={color.ink2} style={{ fontSize: 15 }}>
            {t('q.of', { section: t(`q.section.${sectionOf(n)}`), n })}
          </Txt>
          <View
            style={{ flexDirection: 'row', gap: 4 }}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            {Array.from({ length: 15 }, (_, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: i + 1 < n ? color.go : i + 1 === n ? color.yellow : color.line,
                }}
              />
            ))}
          </View>
        </View>
        <View
          style={[{ borderRadius: 35, backgroundColor: color.white }, shadow]}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Thali answered={n - 1} size={70} />
        </View>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 24, flexGrow: 1 }}
      >
        <Txt as="head" style={{ marginTop: 6, maxWidth: 420 }}>
          {title}
        </Txt>
        <Txt tone={color.ink2} style={{ marginTop: 6 }}>
          {help}
        </Txt>
        {underHelp}
        <View style={{ marginTop: 20, flexGrow: 1 }}>{children}</View>
      </ScrollView>
      <View
        style={{
          paddingHorizontal: PAD,
          paddingTop: 10,
          paddingBottom: inset.bottom + 14,
          gap: 10,
          backgroundColor: color.white,
        }}
      >
        <Txt as="small" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
          {reply}
        </Txt>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {onSkip ? (
            <Button kind="soft" label={t('q.skip')} onPress={onSkip} style={{ flex: 1 }} />
          ) : null}
          <Button
            label={button}
            onPress={onNext}
            disabled={!ready}
            busy={busy}
            style={{ flex: 2 }}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
