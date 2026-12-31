import { OTP_LENGTH } from '@miy/shared';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { color, face } from '@/theme';
import { AuthFrame, Wrong } from './auth-frame';
import { Button, Link, Txt } from './ui';

const WAIT = 30;

/** The 6-digit code we sent to an email or a mobile number. The sixth digit sends it. */
export function CodeStep({
  to,
  change,
  busy,
  note,
  onType,
  onCode,
  onResend,
  onBack,
}: {
  to: string;
  change: string;
  busy: boolean;
  note: string;
  onType: () => void;
  onCode: (code: string) => void;
  /** True when a new code was sent. */
  onResend: () => Promise<boolean>;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [here, setHere] = useState(false);
  const [wait, setWait] = useState(WAIT);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const type = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setCode(digits);
    onType();
    if (digits.length === OTP_LENGTH && digits !== code && !busy) onCode(digits);
  };
  const again = async () => {
    if (!(await onResend())) return;
    setCode('');
    setWait(WAIT);
  };
  return (
    <AuthFrame title={t('signUp.codeTitle')} text={t('signUp.codeText', { to })} onBack={onBack}>
      <View>
        <View style={{ flexDirection: 'row', gap: 8 }} accessibilityElementsHidden aria-hidden>
          {Array.from({ length: OTP_LENGTH }, (_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                minHeight: 62,
                borderRadius: 18,
                backgroundColor: color.mist,
                borderWidth: 3,
                borderColor: note
                  ? color.red
                  : here && i === Math.min(code.length, OTP_LENGTH - 1)
                    ? color.go
                    : color.mist,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Txt as="section">{code[i] ?? ''}</Txt>
            </View>
          ))}
        </View>
        <TextInput
          autoFocus
          value={code}
          onChangeText={type}
          onFocus={() => setHere(true)}
          onBlur={() => setHere(false)}
          accessibilityLabel={t('signUp.codeLabel')}
          inputMode="numeric"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          caretHidden
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            color: 'transparent',
            // The boxes show the digits. Not 0, because an iPhone ignores taps on what is fully clear.
            opacity: 0.02,
            fontFamily: face.text,
            fontSize: 16,
          }}
        />
      </View>
      <Wrong text={note} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
        {wait ? (
          <Txt as="small">{t('signUp.again', { time: `0:${String(wait).padStart(2, '0')}` })}</Txt>
        ) : (
          <Link label={t('signUp.resend')} onPress={() => void again()} />
        )}
        <Link label={change} onPress={onBack} />
      </View>
      <Button
        label={t('signUp.verify')}
        busy={busy}
        disabled={code.length !== OTP_LENGTH}
        onPress={() => onCode(code)}
      />
    </AuthFrame>
  );
}
