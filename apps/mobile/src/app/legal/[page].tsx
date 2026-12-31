import { useLocalSearchParams, useRouter } from 'expo-router';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { RoundButton, Txt } from '@/components/ui';
import { color, PAD } from '@/theme';

/** The Terms and the Privacy Policy, in plain words. */
export default function Legal() {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const page = useLocalSearchParams<{ page: string }>().page === 'terms' ? 'terms' : 'privacy';
  const parts = t(`legal.${page}Text`, { returnObjects: true }) as unknown as [string, string][];
  return (
    <ScrollView
      contentContainerStyle={{
        padding: PAD,
        paddingTop: Platform.OS === 'ios' ? 20 : inset.top + 12,
        paddingBottom: inset.bottom + 28,
        gap: 16,
      }}
    >
      <RoundButton
        icon="close"
        label={t('common.close')}
        fill={color.mist}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <Txt as="head">{t(`legal.${page}`)}</Txt>
      {parts.map(([title, text]) => (
        <View key={title} style={{ gap: 4 }}>
          <Txt as="name">{title}</Txt>
          <Txt>{text}</Txt>
        </View>
      ))}
      <Txt as="small">{t('legal.draft')}</Txt>
    </ScrollView>
  );
}
