import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Drawing, Txt } from '@/components/ui';

export default function NotFound() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28 }}>
      <Drawing id="lid" size={140} />
      <Txt as="section">{t('notFound.title')}</Txt>
      <Button label={t('notFound.home')} onPress={() => router.replace('/')} />
    </View>
  );
}
