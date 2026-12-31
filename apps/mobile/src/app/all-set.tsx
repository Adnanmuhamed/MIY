import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { Button, Drawing, Thali, Txt } from '@/components/ui';
import { useHome } from '@/stores/home-store';
import { color, PAD, shadow } from '@/theme';

const AROUND = ['brinjal', 'coriander', 'paneer', 'karela', 'dal', 'lauki', 'mushroom', 'rice'];

/** Between the budget and signing up: the plate is full and the food gathers around it. */
export default function AllSet() {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const token = useHome((s) => s.token);
  const [grow] = useState(() => AROUND.map(() => new Animated.Value(0)));

  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!alive) return;
      if (still) grow.forEach((v) => v.setValue(1));
      else
        Animated.stagger(
          70,
          grow.map((v) =>
            Animated.spring(v, { toValue: 1, friction: 6, useNativeDriver: Platform.OS !== 'web' }),
          ),
        ).start();
    });
    return () => {
      alive = false;
    };
  }, [grow]);

  if (!token) return <Redirect href="/welcome" />;
  const ring = Math.min(width - PAD * 2, height * 0.46, 420);
  const item = ring * 0.2;
  const reach = (ring - item) / 2;
  const plate = ring * 0.44;
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: color.white,
        paddingHorizontal: PAD,
        paddingTop: inset.top + 24,
        paddingBottom: inset.bottom + 14,
      }}
    >
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 36 }}>
        <View
          style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <View style={[{ borderRadius: plate, backgroundColor: color.white }, shadow]}>
            <Thali answered={15} size={plate} />
          </View>
          {AROUND.map((id, i) => {
            const angle = ((i + 0.5) / AROUND.length) * Math.PI * 2 - Math.PI / 2;
            return (
              <Animated.View
                key={id}
                style={{
                  position: 'absolute',
                  left: ring / 2 - item / 2 + Math.cos(angle) * reach,
                  top: ring / 2 - item / 2 + Math.sin(angle) * reach,
                  opacity: grow[i],
                  transform: [{ scale: grow[i]! }],
                }}
              >
                <Drawing id={id} size={item} />
              </Animated.View>
            );
          })}
        </View>
        <View style={{ alignItems: 'center' }}>
          <Txt as="poster" style={{ textAlign: 'center' }}>
            {t('signUp.allSet')}
          </Txt>
          <Svg width={230} height={16} viewBox="0 0 230 16">
            <Path
              d="M5 11C60 3 160 2 225 8"
              stroke={color.yellow}
              strokeWidth={6}
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        </View>
      </View>
      <Button label={t('signUp.go')} onPress={() => router.push('/sign-up')} />
    </View>
  );
}
