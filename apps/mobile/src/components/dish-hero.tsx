import type { ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { color, face, shadow } from '@/theme';
import { Food, Txt } from './ui';

/** The dish on a big plate, cut by the top of the page, with its minutes on a yellow badge. */
export function DishHero({
  art,
  minutes,
  top,
  label,
  onPress,
}: {
  art: string;
  minutes: number;
  top?: ReactNode;
  label?: string;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const plate = Math.min(width * 1.12, 520);
  const tall = Math.min(plate * 0.86, 400);
  return (
    <View style={{ height: tall + 8, overflow: 'hidden' }}>
      <View
        style={[
          {
            position: 'absolute',
            width: plate,
            height: plate,
            left: (width - plate) / 2 - plate * 0.02,
            top: tall - plate - 12,
            borderRadius: plate / 2,
            backgroundColor: color.white,
            padding: plate * 0.045,
          },
          shadow,
        ]}
      >
        <Food art={art} large size={plate * 0.86} style={{ flex: 1, borderRadius: plate / 2 }} />
      </View>
      <View
        style={{
          position: 'absolute',
          right: 20,
          bottom: 6,
          width: 74,
          height: 74,
          borderRadius: 37,
          backgroundColor: color.yellow,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Txt
          style={{ fontFamily: face.display, fontSize: 21, lineHeight: 23 }}
          maxFontSizeMultiplier={1.1}
        >
          {minutes}
        </Txt>
        <Txt
          style={{ fontFamily: face.title, fontSize: 15, lineHeight: 17 }}
          maxFontSizeMultiplier={1.1}
        >
          {t('week.min')}
        </Txt>
      </View>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
        />
      ) : null}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: inset.top + 10,
          left: 16,
          right: 16,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        {top}
      </View>
    </View>
  );
}
