import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { IconName } from '@/art/icons';
import { floating, Icon, Thali, Txt } from '@/components/ui';
import { color } from '@/theme';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
const ITEMS: { name: string; icon: IconName | null }[] = [
  { name: 'week', icon: 'home' },
  { name: 'cook', icon: 'dinner' },
  { name: 'groceries', icon: 'basket' },
  { name: 'next', icon: 'calendar' },
  { name: 'you', icon: null },
];

function Bar({ state, emitter, navigateToTab }: BarProps) {
  const { t } = useTranslation();
  const inset = useSafeAreaInsets();
  return (
    <View
      style={[
        floating,
        {
          position: 'absolute',
          left: 14,
          right: 14,
          bottom: Math.max(inset.bottom, 12),
          maxWidth: 560,
          alignSelf: 'center',
          flexDirection: 'row',
          padding: 6,
        },
      ]}
    >
      {ITEMS.map(({ name, icon }) => {
        const route = state.routes.find((r) => r.name === name);
        if (!route) return null;
        const on = state.routes[state.index]?.key === route.key;
        const press = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!on && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Pressable
            key={name}
            accessibilityRole="tab"
            aria-selected={on}
            accessibilityLabel={t(`tabs.${name}`)}
            onPress={press}
            style={{
              flex: 1,
              minHeight: 58,
              borderRadius: 30,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              backgroundColor: on ? '#D5EBDB' : 'transparent',
            }}
          >
            {icon ? (
              <Icon name={icon} tone={on ? color.deep : color.ink} />
            ) : (
              <Thali answered={15} size={28} />
            )}
            <Txt
              as="strong"
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}
              tone={on ? color.deep : color.ink}
              style={{ fontSize: 12, lineHeight: 15, letterSpacing: -0.2 }}
            >
              {t(`tabs.${name}`)}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <Bar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.white } }}
    >
      {ITEMS.map(({ name }) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
