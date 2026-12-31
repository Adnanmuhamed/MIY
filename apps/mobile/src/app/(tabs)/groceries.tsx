import type { GroceryView, WeekView } from '@miy/shared';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { PriceNote } from '@/components/price-note';
import { floating, Icon, Line, Loading, Problem, RoundButton, Tick, Txt } from '@/components/ui';
import { WeekGate } from '@/components/week-gate';
import { getErrorMessage } from '@/lib/api';
import { useGroceries, usePlanActions } from '@/lib/queries';
import { BAR, color, face, PAD, radius } from '@/theme';
import { andList, formatRupees } from '@/utils/format';

const BAG = require('../../../assets/groceries-bag.webp');

export default function GroceriesTab() {
  return <WeekGate>{(week) => <Groceries week={week} />}</WeekGate>;
}

function Groceries({ week }: { week: WeekView }) {
  const list = useGroceries(week.planId);
  if (list.isError && !list.data)
    return <Problem text={getErrorMessage(list.error)} onRetry={() => void list.refetch()} />;
  if (!list.data) return <Loading />;
  return <List list={list.data} planId={week.planId} />;
}

function List({ list, planId }: { list: GroceryView; planId: string }) {
  const { t } = useTranslation();
  const inset = useSafeAreaInsets();
  const { groceries } = usePlanActions(planId);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const [homeOpen, setHomeOpen] = useState(false);
  const left = list.items.filter((i) => !i.got).length + list.own.filter((o) => !o.got).length;
  const all = list.items.length + list.own.length;
  const aisles = [...new Set(list.items.map((i) => i.aisle))];
  const add = () => {
    const item = text.trim();
    if (item) groceries.mutate({ addOwn: item }, { onSuccess: () => setText('') });
  };
  const copy = async () => {
    const lines = aisles.flatMap((aisle) => [
      aisle,
      ...list.items
        .filter((i) => i.aisle === aisle && !i.got)
        .map((i) => `- ${i.name}: ${i.packs}`),
      '',
    ]);
    await Clipboard.setStringAsync(
      [...lines, ...list.own.filter((o) => !o.got).map((o) => `- ${o.text}`)].join('\n').trim(),
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const costOf = (cost: number | null) =>
    cost === null ? t('prices.noPrice') : formatRupees(cost);
  const daysOf = (days: string[]) =>
    days.length > 2 ? t('groceries.days', { count: days.length }) : days.join(', ');
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: color.white }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: BAR + inset.bottom + 84 }}
      >
        <Image
          source={BAG}
          style={{ height: 230 + inset.top, width: '100%', backgroundColor: color.mist }}
          contentFit="cover"
          accessible={false}
        />
        <View style={{ paddingHorizontal: PAD, gap: 12, marginTop: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Txt
              as="poster"
              tone={color.go}
              style={{ fontSize: 68, lineHeight: 74, letterSpacing: -4 }}
            >
              {left}
            </Txt>
            <Txt as="section">{t('groceries.things', { count: left })}</Txt>
          </View>
          <Txt tone={color.ink2}>
            {t('groceries.from', {
              stores: andList(
                list.stores.map((s) =>
                  s === 'local_market' ? 'your local shop' : t(`q.opt.${s}`, { defaultValue: s }),
                ),
              ),
            })}
          </Txt>
          <View
            style={{ height: 10, borderRadius: 5, backgroundColor: color.line, overflow: 'hidden' }}
          >
            <View
              style={{
                height: 10,
                width: `${all ? ((all - left) / all) * 100 : 100}%`,
                backgroundColor: color.yellow,
              }}
            />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Txt as="section" style={{ flex: 1 }}>
              {list.prices.updatedAt
                ? t('groceries.estimated', { amount: formatRupees(list.total) })
                : ''}
            </Txt>
            <Pressable
              accessibilityRole="button"
              onPress={() => void copy()}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                minHeight: 48,
                paddingHorizontal: 16,
                borderRadius: radius.full,
                backgroundColor: color.mint,
              }}
            >
              <Icon name={copied ? 'check' : 'copy'} size={20} tone={color.deep} />
              <Txt as="strong" tone={color.deep}>
                {copied ? t('groceries.copied') : t('groceries.copy')}
              </Txt>
            </Pressable>
          </View>
          <PriceNote prices={list.prices} />
          <Txt as="small">{t('groceries.howHome')}</Txt>
          {groceries.error ? (
            <Txt as="strong" tone={color.red} accessibilityLiveRegion="polite">
              {getErrorMessage(groceries.error)}
            </Txt>
          ) : null}
        </View>

        {aisles.map((aisle) => (
          <View key={aisle} style={{ paddingHorizontal: PAD, marginTop: 28 }}>
            <Txt as="section" style={{ marginBottom: 4 }}>
              {aisle}
            </Txt>
            {list.items
              .filter((i) => i.aisle === aisle)
              .map((item, at) => (
                <View key={item.key}>
                  {at ? <Line /> : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Pressable
                      accessibilityRole="checkbox"
                      aria-checked={item.got}
                      accessibilityLabel={`${item.name}, ${item.packs}, ${costOf(item.cost)}`}
                      onPress={() => groceries.mutate({ got: { key: item.key, value: !item.got } })}
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 14,
                        paddingVertical: 12,
                        opacity: item.got ? 0.55 : 1,
                      }}
                    >
                      <Tick on={item.got} size={28} />
                      <View style={{ flex: 1 }}>
                        <Txt
                          style={{
                            fontSize: 17,
                            textDecorationLine: item.got ? 'line-through' : 'none',
                          }}
                        >
                          {item.name}
                        </Txt>
                        <Txt as="small">
                          {daysOf(item.days)} · {t('groceries.need', { amount: item.need })}
                        </Txt>
                        {item.product ? (
                          <Txt as="small" numberOfLines={1}>
                            {item.product}
                          </Txt>
                        ) : null}
                      </View>
                      <View style={{ alignItems: 'flex-end', maxWidth: '42%' }}>
                        <Txt as="strong" style={{ textAlign: 'right' }}>
                          {item.packs}
                        </Txt>
                        <Txt as="small">{costOf(item.cost)}</Txt>
                      </View>
                    </Pressable>
                    <RoundButton
                      icon="home"
                      size={44}
                      tone={color.ink2}
                      label={t('groceries.haveIt', { item: item.name })}
                      onPress={() => groceries.mutate({ atHome: { key: item.key, value: true } })}
                    />
                  </View>
                </View>
              ))}
          </View>
        ))}

        {list.own.length ? (
          <View style={{ paddingHorizontal: PAD, marginTop: 28 }}>
            <Txt as="section">{t('groceries.own')}</Txt>
            <Txt as="small">{t('groceries.ownNote')}</Txt>
            {list.own.map((o) => (
              <View key={o.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Pressable
                  accessibilityRole="checkbox"
                  aria-checked={o.got}
                  onPress={() => groceries.mutate({ got: { key: o.id, value: !o.got } })}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 14,
                    minHeight: 58,
                  }}
                >
                  <Tick on={o.got} size={28} />
                  <Txt style={{ flex: 1, fontSize: 17 }}>{o.text}</Txt>
                </Pressable>
                <RoundButton
                  icon="close"
                  size={44}
                  tone={color.ink2}
                  label={t('groceries.remove', { item: o.text })}
                  onPress={() => groceries.mutate({ removeOwn: o.id })}
                />
              </View>
            ))}
          </View>
        ) : null}

        {list.atHome.length ? (
          <View style={{ paddingHorizontal: PAD, marginTop: 28 }}>
            <Pressable
              accessibilityRole="button"
              aria-expanded={homeOpen}
              onPress={() => setHomeOpen(!homeOpen)}
              style={{ flexDirection: 'row', alignItems: 'center', minHeight: 54 }}
            >
              <Txt as="section" style={{ flex: 1 }}>
                {t('groceries.home', { count: list.atHome.length })}
              </Txt>
              <Icon name="moredown" />
            </Pressable>
            {homeOpen
              ? list.atHome.map((item) => (
                  <Txt key={item.key} style={{ paddingVertical: 8 }}>
                    {item.name}
                  </Txt>
                ))
              : null}
          </View>
        ) : null}
      </ScrollView>
      <View
        style={[
          floating,
          {
            position: 'absolute',
            left: 14,
            right: 14,
            bottom: BAR + inset.bottom - 14,
            flexDirection: 'row',
            alignItems: 'center',
            paddingLeft: 20,
            paddingRight: 8,
          },
        ]}
      >
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={add}
          placeholder={t('groceries.add')}
          placeholderTextColor={color.ink2}
          accessibilityLabel={t('groceries.add')}
          maxLength={60}
          returnKeyType="done"
          style={{ flex: 1, minHeight: 58, fontFamily: face.text, fontSize: 16, color: color.ink }}
        />
        <Pressable
          accessibilityRole="button"
          onPress={add}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 46,
            paddingHorizontal: 12,
          }}
        >
          <Icon name="plus" tone={color.deep} />
          <Txt as="name" tone={color.deep}>
            {t('common.add')}
          </Txt>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
