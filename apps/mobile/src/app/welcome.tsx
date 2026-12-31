import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Button, Txt } from '@/components/ui';
import { useMe } from '@/lib/queries';
import { useDraft } from '@/stores/draft-store';
import { color, face, PAD, shadow } from '@/theme';

const THALI = require('../../assets/welcome-thali.webp');

export default function Welcome() {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reached = useDraft((s) => s.reached);
  const me = useMe();
  const plate = Math.min(width * 0.98, height * 0.46);
  const go = () => {
    if (reached && me.data?.area)
      router.push({ pathname: '/question/[n]', params: { n: String(Math.min(reached, 14)) } });
    else router.push({ pathname: '/location', params: { next: 'questions' } });
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.white, overflow: 'hidden' }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: plate }}>
        <View
          style={{
            position: 'absolute',
            right: -plate * 0.22,
            top: -plate * 0.2,
            width: plate * 1.04,
            height: plate * 1.04,
            borderRadius: plate,
            backgroundColor: color.yellow,
          }}
        />
        <View style={[{ borderRadius: plate, marginTop: inset.top }, shadow]}>
          <Image
            source={THALI}
            style={{ width: plate, height: plate }}
            contentFit="contain"
            accessibilityLabel="A thali with dal, palak paneer, rotis, rice and curd"
          />
        </View>
      </View>
      <View style={{ paddingHorizontal: PAD, paddingBottom: inset.bottom + 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 11,
              backgroundColor: color.go,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: color.yellow }}
            />
          </View>
          <Txt as="name" style={{ flex: 1 }}>
            {t('common.appName')}
          </Txt>
          {me.data?.account ? null : (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({ pathname: '/sign-up', params: { mode: 'in', from: 'welcome' } })
              }
              style={{
                minHeight: 44,
                justifyContent: 'center',
                paddingHorizontal: 18,
                borderRadius: 22,
                backgroundColor: color.mint,
              }}
            >
              <Txt as="name" tone={color.deep}>
                {t('welcome.signIn')}
              </Txt>
            </Pressable>
          )}
        </View>
        <Txt as="poster">
          {t('welcome.title1')}
          <Text style={{ color: color.go }}>{t('welcome.titleBudget')}</Text>.{'\n'}
          {t('welcome.title2')}
          <Text style={{ color: color.go }}>{t('welcome.titleFood')}</Text>.
        </Txt>
        <Txt tone={color.ink2} style={{ fontSize: 17, lineHeight: 25, fontFamily: face.text }}>
          {t('welcome.text')}
        </Txt>
        <Txt as="small" style={{ textAlign: 'center', marginTop: 14 }}>
          {t('welcome.note')}
        </Txt>
        <Button label={reached ? t('welcome.resume') : t('welcome.start')} onPress={go} />
      </View>
    </View>
  );
}
