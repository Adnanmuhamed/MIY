import type { WeekView } from '@miy/shared';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '@/lib/api';
import { useWeeks } from '@/lib/queries';
import { useHome } from '@/stores/home-store';
import { color } from '@/theme';
import { Button, Drawing, Loading, Problem, Txt } from './ui';

/** Pages that need this week: loading, trouble and "no week yet" in one place. */
export function WeekGate({
  children,
}: {
  children: (week: WeekView, next: WeekView | null) => ReactNode;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const token = useHome((s) => s.token);
  const weeks = useWeeks();
  if (token && weeks.isPending) return <Loading />;
  if (token && weeks.isError && !weeks.data)
    return <Problem text={getErrorMessage(weeks.error)} onRetry={() => void weeks.refetch()} />;
  if (!weeks.data?.current) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 28,
          gap: 12,
          backgroundColor: color.white,
        }}
      >
        <Drawing id="clean_plate" size={150} />
        <Txt as="section" style={{ textAlign: 'center' }}>
          {t('week.none')}
        </Txt>
        <Txt tone={color.ink2} style={{ textAlign: 'center' }}>
          {t('week.noneText')}
        </Txt>
        <Button
          label={t('week.plan')}
          onPress={() => router.replace('/welcome')}
          style={{ alignSelf: 'stretch' }}
        />
      </View>
    );
  }
  return <>{children(weeks.data.current, weeks.data.next)}</>;
}
