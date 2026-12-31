import type { Answers } from '@miy/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { PHOTO_BY } from '@/art/photos';
import { AreaChip } from '@/components/area-chip';
import { Sheet } from '@/components/sheet';
import { Button, Icon, Line, Link, Loading, Problem, Thali, Txt } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { deleteAccount, signOut, startAgain, useMe, useWeeks } from '@/lib/queries';
import { useDraft } from '@/stores/draft-store';
import { useHome } from '@/stores/home-store';
import { BAR, color, PAD, radius, shadow } from '@/theme';
import { andList, formatRupees } from '@/utils/format';

/** What a sheet asks before doing it. */
type Ask = 'again' | 'out' | 'delete';
type Section = 'about' | 'food' | 'kitchen' | 'target';

const TEXT = {
  again: { title: 'againTitle', text: 'againText', yes: 'againYes', no: 'againNo' },
  out: { title: 'signOutTitle', text: 'signOutText', yes: 'signOut', no: 'stay' },
  delete: { title: 'deleteTitle', text: 'deleteText', yes: 'deleteYes', no: 'deleteNo' },
} as const;

export default function YouTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const client = useQueryClient();
  const token = useHome((s) => s.token);
  const me = useMe();
  const week = useWeeks().data?.current;
  const [open, setOpen] = useState<Section | null>(null);
  const [asking, setAsking] = useState<Ask | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  if (!token || me.data?.answers === null)
    return <Problem text={t('week.noneText')} onRetry={() => router.replace('/welcome')} />;
  if (me.isError && !me.data)
    return <Problem text={getErrorMessage(me.error)} onRetry={() => void me.refetch()} />;
  if (!me.data?.answers) return <Loading />;
  const a = me.data.answers;
  const edit = (n: number) => {
    // The answers on the server are the truth; the questions open with them.
    useDraft.getState().load(a);
    router.push({ pathname: '/question/[n]', params: { n: String(n), edit: '1' } });
  };
  const { account } = me.data;
  const go = async (what: Ask) => {
    setBusy(true);
    setNote('');
    try {
      await { again: startAgain, out: signOut, delete: deleteAccount }[what]();
      // Starting again keeps an account signed in. The other two leave this phone empty.
      if (what !== 'again' || !account) await useHome.getState().forget();
      useDraft.getState().clear();
      client.clear();
      setAsking(null);
      router.replace('/welcome');
    } catch (error) {
      setNote(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  const ask = (what: Ask) => {
    setNote('');
    setAsking(what);
  };
  const rows = rowsOf(
    a,
    (id) => t(`q.opt.${id}`, { defaultValue: id }),
    t('you.none'),
    t('you.people', { count: a.people }),
  );
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: BAR + inset.bottom }}>
      <View style={{ alignItems: 'center', paddingTop: inset.top + 26, paddingBottom: 14 }}>
        <View
          style={{
            position: 'absolute',
            top: inset.top + 18,
            marginLeft: 50,
            width: 200,
            height: 200,
            borderRadius: 100,
            backgroundColor: color.yellow,
            transform: [{ translateX: 22 }],
          }}
        />
        <View style={[{ borderRadius: 105, backgroundColor: color.white }, shadow]}>
          <Thali answered={15} size={210} />
        </View>
        <Txt as="poster" style={{ marginTop: 14 }}>
          {t('you.title')}
        </Txt>
        <Txt as="small">{t(account ? 'you.savedIn' : 'you.saved')}</Txt>
        <View style={{ marginTop: 14 }}>
          <AreaChip />
        </View>
      </View>
      <View style={{ paddingHorizontal: PAD, gap: 6 }}>
        {account ? null : (
          <View
            style={{
              backgroundColor: color.butter,
              borderRadius: radius.card,
              padding: 18,
              gap: 12,
              marginTop: 8,
            }}
          >
            <Txt>{t('you.saveText')}</Txt>
            <Button
              label={t('you.save')}
              onPress={() => router.push({ pathname: '/sign-up', params: { from: 'you' } })}
            />
          </View>
        )}
        <Txt as="section" style={{ marginTop: 12 }}>
          {t('you.told')}
        </Txt>
        {(Object.keys(rows) as Section[]).map((id, i) => (
          <View key={id}>
            {i ? <Line /> : null}
            <Pressable
              accessibilityRole="button"
              aria-expanded={open === id}
              onPress={() => setOpen(open === id ? null : id)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}
            >
              <View style={{ flex: 1 }}>
                <Txt as="name">{t(`you.${id}`)}</Txt>
                <Txt as="small" numberOfLines={open === id ? undefined : 2}>
                  {rows[id]
                    .slice(0, 3)
                    .map((r) => r[1])
                    .join(', ')}
                </Txt>
              </View>
              <Icon name="moredown" />
            </Pressable>
            {open === id ? (
              <View style={{ paddingBottom: 12 }}>
                {rows[id].map(([n, value]) => (
                  <Pressable
                    key={n}
                    accessibilityRole="button"
                    onPress={() => edit(n)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      paddingVertical: 10,
                      paddingLeft: 12,
                      borderLeftWidth: 3,
                      borderLeftColor: color.mint,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Txt as="small">{t(`q.${n}.title`)}</Txt>
                      <Txt as="strong">{value}</Txt>
                    </View>
                    <Icon name="edit" size={20} tone={color.deep} />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        ))}
        {week ? (
          <>
            <Line />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/budget')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}
            >
              <View style={{ flex: 1 }}>
                <Txt as="name">{t('week.budget')}</Txt>
                <Txt as="small">
                  {week.budget.prices.updatedAt
                    ? t('week.budgetOf', {
                        estimate: formatRupees(week.budget.estimate),
                        budget: formatRupees(week.budget.budget),
                      })
                    : t(week.budget.prices.loading ? 'prices.loading' : 'prices.none')}
                </Txt>
              </View>
              <Icon name="chevron" />
            </Pressable>
          </>
        ) : null}
        <Txt as="section" style={{ marginTop: 24 }}>
          {t('you.app')}
        </Txt>
        <Txt as="small">{t('you.credits', { names: andList(PHOTO_BY) })}</Txt>
        <Link
          icon="next"
          label={t('legal.terms')}
          onPress={() => router.push({ pathname: '/legal/[page]', params: { page: 'terms' } })}
        />
        <Link
          icon="next"
          label={t('legal.privacy')}
          onPress={() => router.push({ pathname: '/legal/[page]', params: { page: 'privacy' } })}
        />
        <Link icon="undo" label={t('you.again')} onPress={() => ask('again')} />
        {account ? (
          <>
            <Txt as="section" style={{ marginTop: 24 }}>
              {t('you.account')}
            </Txt>
            <Txt>{account.email ?? account.phone ?? t('you.signedIn')}</Txt>
            <Link icon="logout" label={t('you.signOut')} onPress={() => ask('out')} />
            <Link icon="close" label={t('you.delete')} onPress={() => ask('delete')} />
          </>
        ) : null}
      </View>
      <Sheet
        open={!!asking}
        title={t(`you.${TEXT[asking ?? 'again'].title}`)}
        onClose={() => setAsking(null)}
      >
        <Txt>{t(`you.${TEXT[asking ?? 'again'].text}`)}</Txt>
        {note ? (
          <Txt as="strong" tone={color.red}>
            {note}
          </Txt>
        ) : null}
        <Button
          kind="danger"
          label={t(`you.${TEXT[asking ?? 'again'].yes}`)}
          busy={busy}
          onPress={() => asking && void go(asking)}
        />
        <Button label={t(`you.${TEXT[asking ?? 'again'].no}`)} onPress={() => setAsking(null)} />
      </Sheet>
    </ScrollView>
  );
}

/** Each answer in words, with the question that changes it. */
function rowsOf(
  a: Answers,
  opt: (id: string) => string,
  none: string,
  people: string,
): Record<Section, [number, string][]> {
  const list = (ids: string[]) => (ids.length ? ids.map(opt).join(', ') : none);
  const meat = a.diet === 'egg' || a.diet === 'non_veg';
  return {
    about: [
      [3, people],
      [4, list(a.meals)],
      [5, a.days.join(', ')],
      [1, list(a.goals)],
      [2, list(a.stores)],
    ],
    food: [
      [6, opt(a.diet)],
      ...(meat
        ? ([[7, a.vegDays.length ? a.vegDays.join(', ') : none]] as [number, string][])
        : []),
      [10, list(a.cuisines)],
      [8, list([...a.allergies.items, ...(a.allergies.otherText ? [a.allergies.otherText] : [])])],
      [9, list(a.dislikes)],
      [11, list(a.vibes)],
    ],
    kitchen: [
      [12, list(a.kitchen)],
      [13, list(a.pantry)],
    ],
    target: [
      [
        14,
        a.target.mode === 'simple'
          ? opt('simple')
          : a.target.calories
            ? `${a.target.calories.toLocaleString('en-IN')} kcal`
            : opt('custom'),
      ],
    ],
  };
}
