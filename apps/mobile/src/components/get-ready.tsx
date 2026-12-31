import type { RecipeView } from '@miy/shared';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { color, PAD, radius, shadow } from '@/theme';
import { Button, Food, Line, RoundButton, Tick, Txt } from './ui';

/** "Get these out": everything the dish needs, to tick before the first step. */
export function GetReady({
  recipe,
  onStart,
  onClose,
  bottom,
}: {
  recipe: RecipeView;
  onStart: () => void;
  onClose?: () => void;
  bottom: number;
}) {
  const { t } = useTranslation();
  const inset = useSafeAreaInsets();
  const [ticked, setTicked] = useState<string[]>([]);
  const groups = [
    {
      title: t('cook.main'),
      items: recipe.ingredients
        .filter((i) => i.group === 'main')
        .map((i) => ({ id: i.key, name: i.name, amount: i.quantity })),
    },
    {
      title: t('cook.masala'),
      items: recipe.ingredients
        .filter((i) => i.group === 'masala')
        .map((i) => ({ id: i.key, name: i.name, amount: i.quantity })),
    },
    {
      title: t('cook.tools'),
      items: recipe.tools.map((tool) => ({ id: `tool:${tool}`, name: tool, amount: '' })),
    },
  ].filter((g) => g.items.length);
  const all = groups.flatMap((g) => g.items);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: bottom, backgroundColor: color.white }}>
      <View
        style={{
          paddingHorizontal: PAD,
          paddingTop: inset.top + 14,
          overflow: 'hidden',
          minHeight: 230,
          gap: 8,
        }}
      >
        <View
          style={[
            {
              position: 'absolute',
              right: -60,
              top: inset.top + 10,
              width: 190,
              height: 190,
              borderRadius: 95,
              padding: 8,
              backgroundColor: color.white,
            },
            shadow,
          ]}
        >
          <Food art={recipe.art} large size={170} style={{ flex: 1, borderRadius: 90 }} />
        </View>
        {onClose ? (
          <RoundButton icon="close" label={t('common.close')} fill={color.mist} onPress={onClose} />
        ) : (
          <View style={{ height: 24 }} />
        )}
        <Txt as="poster" style={{ maxWidth: 200 }}>
          {t('cook.title')}
        </Txt>
        <Txt tone={color.ink2} style={{ maxWidth: 220 }}>
          {t('cook.sub', { dish: recipe.name, people: recipe.people })}
        </Txt>
      </View>
      {groups.map(({ title, items }) => {
        const done = items.every((i) => ticked.includes(i.id));
        return (
          <View key={title} style={{ paddingHorizontal: PAD, marginTop: 26 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Txt as="section" style={{ flex: 1 }}>
                {title}
              </Txt>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${done ? t('cook.untickAll') : t('cook.tickAll')}: ${title}`}
                style={{
                  minHeight: 46,
                  justifyContent: 'center',
                  paddingHorizontal: 18,
                  borderRadius: radius.full,
                  backgroundColor: color.mist,
                }}
                onPress={() =>
                  setTicked(
                    done
                      ? ticked.filter((x) => !items.some((i) => i.id === x))
                      : [...new Set([...ticked, ...items.map((i) => i.id)])],
                  )
                }
              >
                <Txt as="strong" style={{ fontSize: 15 }}>
                  {done ? t('cook.untickAll') : t('cook.tickAll')}
                </Txt>
              </Pressable>
            </View>
            {items.map((item, i) => {
              const on = ticked.includes(item.id);
              return (
                <View key={item.id}>
                  {i ? <Line /> : null}
                  <Pressable
                    accessibilityRole="checkbox"
                    aria-checked={on}
                    accessibilityLabel={`${item.name} ${item.amount}`}
                    onPress={() =>
                      setTicked(on ? ticked.filter((x) => x !== item.id) : [...ticked, item.id])
                    }
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 16,
                      minHeight: 58,
                      paddingVertical: 8,
                    }}
                  >
                    <Tick on={on} size={28} />
                    <Txt style={{ flex: 1, opacity: on ? 0.55 : 1 }}>{item.name}</Txt>
                    <Txt
                      as="strong"
                      style={{ textAlign: 'right', maxWidth: '50%', opacity: on ? 0.55 : 1 }}
                    >
                      {item.amount}
                    </Txt>
                  </Pressable>
                </View>
              );
            })}
          </View>
        );
      })}
      <View style={{ paddingHorizontal: PAD, marginTop: 24, gap: 10 }}>
        <Txt as="small" style={{ textAlign: 'center' }}>
          {all.every((i) => ticked.includes(i.id)) ? t('cook.ready') : t('cook.hint')}
        </Txt>
        <Button label={t('cook.start')} onPress={onStart} />
      </View>
    </ScrollView>
  );
}
