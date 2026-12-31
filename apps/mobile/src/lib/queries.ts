import type {
  Answers,
  AreaPrices,
  AreaResult,
  AreaView,
  AskResult,
  ChangeResult,
  Day,
  GroceryView,
  HiddenPlan,
  MealOption,
  MeView,
  NextWeekInput,
  RecipeView,
  SaveAnswersResult,
  UnderstandInput,
  UnderstandResult,
  WeeksView,
  WeekView,
} from '@miy/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useHome } from '@/stores/home-store';
import { api, SLOW } from './api';

const data = async <T>(request: Promise<{ data: T }>) => (await request).data;

export const useMe = () => {
  const token = useHome((s) => s.token);
  return useQuery({
    queryKey: ['me'],
    queryFn: () => data(api.get<MeView>('/me')),
    enabled: !!token,
  });
};
export const useWeeks = () => {
  const token = useHome((s) => s.token);
  return useQuery({
    queryKey: ['weeks'],
    queryFn: () => data(api.get<WeeksView>('/plans/current')),
    enabled: !!token,
    // While an area's prices load, the total follows them.
    refetchInterval: ({ state }) =>
      state.data?.current?.budget.prices.loading || state.data?.next?.budget.prices.loading
        ? 15_000
        : false,
  });
};
export const useAreas = (q: string) =>
  useQuery({
    queryKey: ['areas', q],
    queryFn: () => data(api.get<AreaView[]>('/areas', { params: { q } })),
    staleTime: Infinity,
    placeholderData: (old) => old,
  });
export const nearArea = (at: { lat: number; lng: number }) =>
  data(api.get<AreaResult>('/areas/near', { params: at }));

export const useRecipe = (planId: string | undefined, slot: string) =>
  useQuery({
    queryKey: ['plan', planId, 'meal', slot],
    queryFn: () => data(api.get<RecipeView>(`/plans/${planId}/meals/${slot}`)),
    enabled: !!planId,
  });
export const useOptions = (planId: string | undefined, slot: string) =>
  useQuery({
    queryKey: ['plan', planId, 'options', slot],
    queryFn: () => data(api.get<MealOption[]>(`/plans/${planId}/meals/${slot}/options`)),
    enabled: !!planId,
  });
export const useGroceries = (planId: string | undefined) =>
  useQuery({
    queryKey: ['plan', planId, 'groceries'],
    queryFn: () => data(api.get<GroceryView>(`/plans/${planId}/groceries`)),
    enabled: !!planId,
    refetchInterval: ({ state }) => (state.data?.prices.loading ? 15_000 : false),
  });

/** Puts a changed week on screen at once, and re-reads what depends on it. */
export function useShowWeek() {
  const client = useQueryClient();
  return (week: WeekView) => {
    client.setQueryData<WeeksView>(['weeks'], (old) => {
      const now = old ?? { current: null, next: null };
      return week.status === 'next' ? { ...now, next: week } : { ...now, current: week };
    });
    void client.invalidateQueries({ queryKey: ['plan', week.planId] });
  };
}

export const useSetLocation = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (at: { lat: number; lng: number }) => data(api.put<AreaView>('/me/location', at)),
    onSuccess: async (area) => {
      client.setQueryData<MeView>(['me'], (old) => ({
        account: old?.account ?? null,
        answers: old?.answers ?? null,
        area,
      }));
      await Promise.all([
        client.invalidateQueries({ queryKey: ['weeks'] }),
        client.invalidateQueries({ queryKey: ['plan'] }),
      ]);
    },
  });
};
export const useSaveAnswers = () => {
  const client = useQueryClient();
  const show = useShowWeek();
  return useMutation({
    mutationFn: (answers: Answers) =>
      data(api.put<SaveAnswersResult>('/me/answers', answers, SLOW)),
    onSuccess: ({ change }, answers) => {
      client.setQueryData<MeView>(['me'], (old) => ({
        account: old?.account ?? null,
        area: old?.area ?? null,
        answers,
      }));
      if (change) {
        show(change.week);
        void client.invalidateQueries({ queryKey: ['weeks'] });
      }
    },
  });
};
export const understand = (input: UnderstandInput) =>
  data(api.post<UnderstandResult>('/me/understand', input));

/** Asks whether the prices near the person are ready, until they are. */
export const useAreaPrices = () => {
  const client = useQueryClient();
  const key = ['prices'];
  const check = (retry: boolean) => data(api.post<AreaPrices>('/prices/check', { retry }));
  const query = useQuery({
    queryKey: key,
    queryFn: () => check(false),
    refetchInterval: ({ state }) =>
      state.data?.loading ? (state.dataUpdateCount < 24 ? 5000 : 15_000) : false,
    refetchOnMount: 'always',
    gcTime: 0,
  });
  const retry = useMutation({
    mutationFn: () => check(true),
    onSuccess: (now) => client.setQueryData(key, now),
  });
  return { ...query, retry };
};
/** The same meals, added up with the prices that are there now. */
export const useReprice = () =>
  useMutation({
    mutationFn: (id: string) => data(api.post<HiddenPlan>(`/plans/${id}/reprice`, undefined, SLOW)),
  });
export const useDraftPlan = () =>
  useMutation({
    mutationFn: async (answers: Answers) => {
      await api.put('/me/answers', answers, SLOW);
      return data(api.post<HiddenPlan>('/plans/draft', undefined, SLOW));
    },
  });
export const useDraftBudget = () =>
  useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) =>
      data(api.post<HiddenPlan>(`/plans/${id}/budget`, { amount }, SLOW)),
  });
export const useAccept = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => data(api.post<WeekView>(`/plans/${id}/accept`, undefined, SLOW)),
    onSuccess: async (week) => {
      client.setQueryData<WeeksView>(['weeks'], { current: week, next: null });
      await client.invalidateQueries({ queryKey: ['me'] });
    },
  });
};

export function usePlanActions(planId: string | undefined) {
  const show = useShowWeek();
  const client = useQueryClient();
  const at = (slot: string) => `/plans/${planId}/meals/${slot}`;
  return {
    flag: useMutation({
      mutationFn: ({ slot, ...flags }: { slot: string; locked?: boolean; cooked?: boolean }) =>
        data(api.patch<WeekView>(at(slot), flags)),
      onSuccess: show,
    }),
    choose: useMutation({
      mutationFn: ({
        slot,
        option,
      }: {
        slot: string;
        option: Pick<MealOption, 'recipeId' | 'variantKey'>;
      }) =>
        data(
          api.post<ChangeResult>(`${at(slot)}/choose`, {
            recipeId: option.recipeId,
            variantKey: option.variantKey,
          }),
        ),
      onSuccess: (r) => show(r.week),
    }),
    ask: useMutation({
      mutationFn: ({ slot, text }: { slot: string; text: string }) =>
        data(api.post<AskResult>(`${at(slot)}/ask`, { text }, SLOW)),
    }),
    skip: useMutation({
      mutationFn: (slot: string) => data(api.post<ChangeResult>(`${at(slot)}/skip`)),
      onSuccess: (r) => show(r.week),
    }),
    move: useMutation({
      mutationFn: ({ slot, day }: { slot: string; day: Day }) =>
        data(api.post<WeekView>(`${at(slot)}/move`, { day })),
      onSuccess: show,
    }),
    rebudget: useMutation({
      mutationFn: (amount: number) =>
        data(api.post<ChangeResult>(`/plans/${planId}/rebudget`, { amount }, SLOW)),
      onSuccess: (r) => show(r.week),
    }),
    undo: useMutation({
      mutationFn: () => data(api.post<WeekView>(`/plans/${planId}/undo`)),
      onSuccess: async (week) => {
        show(week);
        await client.invalidateQueries({ queryKey: ['me'] });
      },
    }),
    groceries: useMutation({
      mutationFn: (change: {
        got?: { key: string; value: boolean };
        atHome?: { key: string; value: boolean };
        addOwn?: string;
        removeOwn?: string;
      }) => data(api.patch<GroceryView>(`/plans/${planId}/groceries`, change)),
      // Ticks answer the finger at once; the server's list follows.
      onMutate: ({ got }) => {
        if (!got) return;
        client.setQueryData<GroceryView>(
          ['plan', planId, 'groceries'],
          (old) =>
            old && {
              ...old,
              items: old.items.map((i) => (i.key === got.key ? { ...i, got: got.value } : i)),
              own: old.own.map((o) => (o.id === got.key ? { ...o, got: got.value } : o)),
            },
        );
      },
      onError: () => client.invalidateQueries({ queryKey: ['plan', planId, 'groceries'] }),
      onSuccess: (view) => {
        client.setQueryData(['plan', planId, 'groceries'], view);
        void client.invalidateQueries({ queryKey: ['weeks'] });
      },
      scope: { id: 'groceries' },
    }),
  };
}
export const usePlanNext = () => {
  const client = useQueryClient();
  const show = useShowWeek();
  return useMutation({
    mutationFn: (wish: NextWeekInput) => data(api.post<WeekView>('/plans/next', wish, SLOW)),
    onSuccess: async (week) => {
      show(week);
      await client.invalidateQueries({ queryKey: ['weeks'] });
    },
  });
};
export const startAgain = () => api.delete('/me');
export const signOut = () => api.post('/auth/sign-out');
export const deleteAccount = () => api.delete('/auth/account');
