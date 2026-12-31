import { Redirect } from 'expo-router';
import { Loading, Problem } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { useWeeks } from '@/lib/queries';
import { useHome } from '@/stores/home-store';

/** Opens where they left off: their week, or the welcome page. */
export default function Start() {
  const token = useHome((s) => s.token);
  const weeks = useWeeks();
  if (!token) return <Redirect href="/welcome" />;
  if (weeks.isPending) return <Loading />;
  if (weeks.isError)
    return <Problem text={getErrorMessage(weeks.error)} onRetry={() => void weeks.refetch()} />;
  return <Redirect href={weeks.data.current ? '/week' : '/welcome'} />;
}
