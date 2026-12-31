import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Ask, AuthFrame, useAuthParams, Wrong } from '@/components/auth-frame';
import { Icon, Link, Txt } from '@/components/ui';
import { useSignUp } from '@/components/use-sign-up';
import { googleProof } from '@/lib/sign-up';
import { color, radius } from '@/theme';

const GOOGLE = `<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1Z"/><path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"/></svg>`;

/** Creating an account and signing in are the same page with other words. */
export default function SignUp() {
  const { t } = useTranslation();
  const router = useRouter();
  const { mode, from } = useAuthParams();
  const [opening, setOpening] = useState(false);
  const { finish, busy, note, setNote, fail, sheet } = useSignUp();
  const waiting = busy || opening;

  const google = async () => {
    if (waiting) return;
    setNote('');
    setOpening(true);
    try {
      const proof = await googleProof();
      if (proof) finish({ way: 'google', body: proof });
    } catch (error) {
      fail(error);
    } finally {
      setOpening(false);
    }
  };
  const open = (pathname: '/sign-up/email' | '/sign-up/mobile') => {
    setNote('');
    if (!waiting) router.push({ pathname, params: { mode, from } });
  };
  const legal = (page: 'terms' | 'privacy') =>
    router.push({ pathname: '/legal/[page]', params: { page } });
  return (
    <AuthFrame title={t(`signUp.${mode}.title`)} text={t(`signUp.${mode}.text`)}>
      <View style={{ gap: 10 }}>
        <Way
          label={t('signUp.google')}
          mark={<SvgXml xml={GOOGLE} width={24} height={24} />}
          busy={waiting}
          onPress={() => void google()}
        />
        <Way
          label={t('signUp.email')}
          mark={<Icon name="mail" />}
          onPress={() => open('/sign-up/email')}
        />
        <Way
          label={t('signUp.mobile')}
          mark={<Icon name="phone" />}
          onPress={() => open('/sign-up/mobile')}
        />
      </View>
      <Wrong text={note} />
      <View>
        <Ask
          mode={mode}
          onPress={() => {
            setNote('');
            router.setParams({ mode: mode === 'in' ? 'up' : 'in' });
          }}
        />
        <Txt as="small">{t('signUp.agree')}</Txt>
        <View style={{ flexDirection: 'row', gap: 20 }}>
          <Link label={t('legal.terms')} onPress={() => legal('terms')} />
          <Link label={t('legal.privacy')} onPress={() => legal('privacy')} />
        </View>
      </View>
      {sheet}
    </AuthFrame>
  );
}

function Way({
  label,
  mark,
  busy,
  onPress,
}: {
  label: string;
  mark: ReactNode;
  busy?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-busy={!!busy}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 64,
          borderRadius: radius.full,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 16,
          paddingLeft: 8,
          paddingRight: 20,
          backgroundColor: color.mist,
        },
        pressed && { opacity: 0.7 },
      ]}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: color.white,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {mark}
      </View>
      <Txt as="name" style={{ flex: 1 }}>
        {label}
      </Txt>
      {busy ? <ActivityIndicator color={color.deep} /> : <Icon name="next" />}
    </Pressable>
  );
}
