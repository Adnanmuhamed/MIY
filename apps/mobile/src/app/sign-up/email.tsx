import { emailSchema, PASSWORD_MIN } from '@miy/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Ask,
  AuthFrame,
  Field,
  useAuthParams,
  Wrong,
  type AuthMode,
} from '@/components/auth-frame';
import { CodeStep } from '@/components/code-step';
import { Button, Link, RoundButton } from '@/components/ui';
import { useSendCode, useSignUp } from '@/components/use-sign-up';

/** Email and password. A new account, or a new password, is confirmed with a code sent to the address. */
export default function EmailSignUp() {
  const { t } = useTranslation();
  const router = useRouter();
  const first = useAuthParams().mode;
  const [mode, setMode] = useState<AuthMode | 'reset'>(first);
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState('');
  const [seen, setSeen] = useState(false);
  const [bad, setBad] = useState<{ email?: string; password?: string }>({});
  const { finish, busy, note, setNote, fail, sheet } = useSignUp();
  const code = useSendCode('email', fail);

  const go = (next: AuthMode | 'reset') => {
    setMode(next);
    setPassword('');
    setSeen(false);
    setBad({});
    setNote('');
  };
  const send = () => {
    if (busy || code.busy) return;
    const email = emailSchema.safeParse(typed);
    const wrong = {
      email: email.success ? undefined : t('signUp.badEmail'),
      password: !password
        ? t('signUp.noPassword')
        : mode !== 'in' && password.length < PASSWORD_MIN
          ? t('signUp.shortPassword', { count: PASSWORD_MIN })
          : undefined,
    };
    setBad(wrong);
    setNote('');
    if (!email.success || wrong.password) return;
    if (mode === 'in') finish({ way: 'email/sign-in', body: { email: email.data, password } });
    else void code.send(email.data);
  };
  if (code.sentTo)
    return (
      <>
        <CodeStep
          to={code.sentTo}
          change={t('signUp.changeEmail')}
          busy={busy}
          note={note}
          onType={() => setNote('')}
          onCode={(value) =>
            finish({ way: 'email/verify', body: { email: code.sentTo, code: value, password } })
          }
          onResend={() => {
            setNote('');
            return code.send(code.sentTo);
          }}
          onBack={() => {
            setNote('');
            code.forget();
          }}
        />
        {sheet}
      </>
    );
  return (
    <AuthFrame
      title={t(`signUp.${mode}.title`)}
      text={t(`signUp.${mode}.emailText`)}
      onBack={
        mode === 'reset'
          ? () => go('in')
          : () => (router.canGoBack() ? router.back() : router.replace('/sign-up'))
      }
    >
      <Field
        label={t('signUp.emailLabel')}
        value={typed}
        bad={!!bad.email}
        onChangeText={(value) => {
          setTyped(value);
          setBad({ ...bad, email: undefined });
          setNote('');
        }}
        placeholder="name@example.com"
        inputMode="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        maxLength={254}
      />
      <Wrong text={bad.email ?? ''} />
      <Field
        label={mode === 'reset' ? t('signUp.newPassword') : t('signUp.password')}
        value={password}
        bad={!!bad.password}
        onChangeText={(value) => {
          setPassword(value);
          setBad({ ...bad, password: undefined });
          setNote('');
        }}
        onSubmitEditing={send}
        secureTextEntry={!seen}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
        textContentType={mode === 'in' ? 'password' : 'newPassword'}
        returnKeyType="go"
        maxLength={128}
        end={
          <RoundButton
            icon={seen ? 'eyeoff' : 'eye'}
            label={t(seen ? 'signUp.hide' : 'signUp.show')}
            fill="transparent"
            onPress={() => setSeen(!seen)}
          />
        }
      />
      <Wrong text={bad.password ?? ''} />
      {mode === 'in' ? <Link label={t('signUp.forgot')} onPress={() => go('reset')} /> : null}
      <Wrong text={note} />
      <Button label={t(`signUp.${mode}.go`)} busy={busy || code.busy} onPress={send} />
      {mode === 'reset' ? null : (
        <Ask mode={mode} onPress={() => go(mode === 'in' ? 'up' : 'in')} />
      )}
      {sheet}
    </AuthFrame>
  );
}
