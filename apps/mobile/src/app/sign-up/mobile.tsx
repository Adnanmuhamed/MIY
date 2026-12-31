import { LANDS, phoneDigits, spacePhone, toPhone, type Land } from '@miy/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AuthFrame, Field, Wrong } from '@/components/auth-frame';
import { CodeStep } from '@/components/code-step';
import { Sheet } from '@/components/sheet';
import { Button, Cell, Icon, Txt } from '@/components/ui';
import { useSendCode, useSignUp } from '@/components/use-sign-up';
import { color } from '@/theme';

/** A mobile number, then the code we sent to it. The same for a new account and an old one. */
export default function MobileSignUp() {
  const { t } = useTranslation();
  const router = useRouter();
  const [land, setLand] = useState<Land>(LANDS[0]);
  const [digits, setDigits] = useState('');
  const [picking, setPicking] = useState(false);
  const { finish, busy, note, setNote, fail, sheet } = useSignUp();
  const code = useSendCode('phone', fail);

  const send = () => {
    const phone = toPhone(land, digits);
    setNote(phone ? '' : t(land.id === 'IN' ? 'signUp.badIndian' : 'signUp.badMobile'));
    if (phone && !code.busy) void code.send(phone);
  };
  if (code.sentTo)
    return (
      <>
        <CodeStep
          to={`${land.code} ${spacePhone(land, digits)}`}
          change={t('signUp.changeNumber')}
          busy={busy}
          note={note}
          onType={() => setNote('')}
          onCode={(value) =>
            finish({ way: 'phone/verify', body: { phone: code.sentTo, code: value } })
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
      title={t('signUp.mobileTitle')}
      text={t('signUp.mobileText')}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/sign-up'))}
    >
      <Txt as="strong" style={{ marginBottom: -4 }}>
        {t('signUp.mobileLabel')}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('signUp.country')}, ${land.id} ${land.code}`}
          onPress={() => setPicking(true)}
          style={{
            minHeight: 58,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingLeft: 16,
            paddingRight: 10,
            borderRadius: 18,
            backgroundColor: color.mist,
          }}
        >
          <Txt style={{ fontSize: 17 }}>
            {land.id} {land.code}
          </Txt>
          <Icon name="moredown" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Field
            bare
            label={t('signUp.mobileLabel')}
            value={spacePhone(land, digits)}
            bad={!!note}
            onChangeText={(value) => {
              setDigits(phoneDigits(land, value));
              setNote('');
            }}
            onSubmitEditing={send}
            placeholder={land.eg}
            inputMode="tel"
            autoComplete="tel"
            textContentType="telephoneNumber"
            returnKeyType="send"
          />
        </View>
      </View>
      <Wrong text={note} />
      <Button label={t('signUp.send')} busy={code.busy} onPress={send} />
      <Sheet open={picking} title={t('signUp.country')} onClose={() => setPicking(false)}>
        {LANDS.map((one) => (
          <Cell
            key={one.id}
            role="radio"
            on={one.id === land.id}
            label={`${t(`signUp.land.${one.id}`)} ${one.code}`}
            onPress={() => {
              setLand(one);
              setDigits(digits.slice(0, one.max));
              setNote('');
              setPicking(false);
            }}
            style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 16 }}
          >
            <Txt as="name">{t(`signUp.land.${one.id}`)}</Txt>
            <Txt tone={color.ink2}>{one.code}</Txt>
          </Cell>
        ))}
      </Sheet>
    </AuthFrame>
  );
}
