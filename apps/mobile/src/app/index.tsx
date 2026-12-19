import { useQuery } from '@tanstack/react-query';
import type { HealthResponse } from '@miy/shared';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, getErrorMessage } from '@/lib/api';

/** Temporary screen that confirms the app can reach the API. Replace when building features. */
export default function Index() {
  const { t } = useTranslation();
  const health = useQuery({
    queryKey: ['health'],
    queryFn: async () => (await api.get<HealthResponse>('/health')).data,
  });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>{t('common.appName')}</Text>
        <Text style={styles.subtitle}>{t('home.title')}</Text>
        {health.isPending && <ActivityIndicator />}
        {health.isSuccess && <Text>{t('home.apiStatus', { status: health.data.status })}</Text>}
        {health.isError && (
          <Text style={styles.error}>
            {t('home.apiUnreachable', { message: getErrorMessage(health.error) })}
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { fontSize: 32, fontWeight: '700' },
  subtitle: { fontSize: 16 },
  error: { color: '#b00020', textAlign: 'center' },
});
