import type { WeekView } from '@miy/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { GetReady } from '@/components/get-ready';
import { Drawing, Loading, Problem, Txt } from '@/components/ui';
import { WeekGate } from '@/components/week-gate';
import { getErrorMessage } from '@/lib/api';
import { useRecipe } from '@/lib/queries';
import { BAR, color } from '@/theme';
import { toCook } from '@/utils/meals';

export default function CookTab() {
  return <WeekGate>{(week) => <Cook week={week} />}</WeekGate>;
}

function Cook({ week }: { week: WeekView }) {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const params = useLocalSearchParams<{ slot?: string }>();
  const waiting = toCook(week);
  const slot = (waiting.find((m) => m.slot === params.slot) ?? waiting[0])?.slot;
  const recipe = useRecipe(slot ? week.planId : undefined, slot ?? '');
  if (!slot) {
    return (
      <View
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 }}
      >
        <Drawing id="clean_plate" size={160} />
        <Txt as="section" style={{ textAlign: 'center' }}>
          {t('cook.nothing')}
        </Txt>
        <Txt tone={color.ink2} style={{ textAlign: 'center' }}>
          {t('cook.nothingText')}
        </Txt>
      </View>
    );
  }
  if (recipe.isError)
    return <Problem text={getErrorMessage(recipe.error)} onRetry={() => void recipe.refetch()} />;
  if (!recipe.data) return <Loading />;
  return (
    <GetReady
      key={`${slot}${recipe.data.recipeId}`}
      recipe={recipe.data}
      bottom={BAR + inset.bottom}
      onStart={() =>
        router.push({ pathname: '/cook/[slot]', params: { slot, plan: week.planId, step: '1' } })
      }
    />
  );
}
