import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  useWindowDimensions,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { color, face, PAD, radius, shadow } from '@/theme';
import { Icon, RoundButton, Txt } from './ui';

const THALI = require('../../assets/welcome-thali.webp');

export type AuthMode = 'up' | 'in';
/** Where they came from, and whether they are creating an account or signing in. */
export function useAuthParams() {
  const { mode, from } = useLocalSearchParams<{ mode?: string; from?: string }>();
  return { mode: (mode === 'in' ? 'in' : 'up') as AuthMode, from };
}

/** One frame for every sign-up and sign-in page: title, form, and the thali rising from below. */
export function AuthFrame({
  title,
  text,
  onBack,
  children,
}: {
  title: string;
  text: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { from } = useAuthParams();
  const wide = Math.min(width, 480);
  const plate = wide * 1.24;
  const later = () => {
    if (from === 'welcome') router.dismissTo('/welcome');
    else if (from === 'you') router.dismissTo('/you');
    else router.replace('/week');
  };
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: color.white }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingTop: inset.top + 12, overflow: 'hidden' }}
      >
        <View style={{ paddingHorizontal: PAD, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <RoundButton
              icon="back"
              label={t('common.back')}
              fill={color.mist}
              onPress={onBack ?? (() => (router.canGoBack() ? router.back() : later()))}
            />
            <Pressable
              accessibilityRole="button"
              onPress={later}
              style={({ pressed }) => [
                {
                  minHeight: 48,
                  justifyContent: 'center',
                  paddingHorizontal: 18,
                  borderRadius: radius.full,
                  backgroundColor: color.mist,
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Txt as="strong">{t('signUp.later')}</Txt>
            </Pressable>
          </View>
          <Txt as="poster">{title}</Txt>
          <Txt tone={color.ink2} style={{ marginBottom: 8 }}>
            {text}
          </Txt>
          {children}
        </View>
        <View style={{ flex: 1, justifyContent: 'flex-end', paddingTop: 32 }}>
          <View style={{ height: wide * 0.36 }}>
            <View
              style={[
                {
                  position: 'absolute',
                  top: 0,
                  left: (width - plate) / 2,
                  borderRadius: plate / 2,
                },
                shadow,
              ]}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            >
              <Image source={THALI} style={{ width: plate, height: plate }} contentFit="contain" />
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Field({
  label,
  style,
  bad,
  end,
  bare,
  ...rest
}: TextInputProps & {
  label: string;
  bad?: boolean;
  end?: ReactNode;
  /** The label is already on the page. */
  bare?: boolean;
}) {
  return (
    <View style={{ gap: 8 }}>
      {bare ? null : <Txt as="strong">{label}</Txt>}
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={color.ink2}
          {...rest}
          style={[
            {
              minHeight: 58,
              borderWidth: 2,
              borderColor: bad ? color.red : color.mist,
              borderRadius: 18,
              backgroundColor: color.mist,
              paddingHorizontal: 16,
              paddingRight: end ? 60 : 16,
              fontFamily: face.text,
              fontSize: 17,
              color: color.ink,
            },
            style,
          ]}
        />
        {end ? <View style={{ position: 'absolute', right: 6 }}>{end}</View> : null}
      </View>
    </View>
  );
}

export function Wrong({ text }: { text: string }) {
  return text ? (
    <View
      accessibilityLiveRegion="assertive"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
    >
      <Icon name="warning" size={22} tone={color.red} />
      <Txt as="strong" tone={color.red} style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  ) : null;
}

/** "Already have an account? Sign in", and the other way round. */
export function Ask({ mode, onPress }: { mode: AuthMode; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{ minHeight: 46, justifyContent: 'center' }}
    >
      <Txt>
        {t(`signUp.${mode}.ask`)}{' '}
        <Txt as="strong" style={{ textDecorationLine: 'underline' }}>
          {t(`signUp.${mode}.other`)}
        </Txt>
      </Txt>
    </Pressable>
  );
}
