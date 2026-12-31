import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { DRAWINGS, THALI } from '@/art/drawings';
import { ICONS, type IconName } from '@/art/icons';
import { PHOTOS } from '@/art/photos';
import { color, face, radius, shadow } from '@/theme';

const type = StyleSheet.create({
  poster: {
    fontFamily: face.display,
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -1.4,
    color: color.ink,
  },
  head: {
    fontFamily: face.display,
    fontSize: 31,
    lineHeight: 36,
    letterSpacing: -1,
    color: color.ink,
  },
  section: {
    fontFamily: face.display,
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.6,
    color: color.ink,
  },
  name: {
    fontFamily: face.title,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: color.ink,
  },
  body: { fontFamily: face.text, fontSize: 16, lineHeight: 23, color: color.ink },
  strong: { fontFamily: face.strong, fontSize: 16, lineHeight: 22, color: color.ink },
  small: { fontFamily: face.text, fontSize: 15, lineHeight: 20, color: color.ink2 },
});
export type TypeName = keyof typeof type;

export function Txt({
  as = 'body',
  style,
  tone,
  ...rest
}: TextProps & { as?: TypeName; tone?: string }) {
  const heading = as === 'poster' || as === 'head' || as === 'section';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      maxFontSizeMultiplier={heading ? 1.3 : 1.6}
      {...rest}
      style={[type[as], tone ? { color: tone } : null, style]}
    />
  );
}

export function Icon({
  name,
  size = 24,
  tone = color.ink,
}: {
  name: IconName;
  size?: number;
  tone?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {ICONS[name].map((d) => (
        <Path key={d} d={d} fill={tone} fillRule="evenodd" />
      ))}
    </Svg>
  );
}

export function Drawing({ id, size }: { id: string; size: number }) {
  const xml = DRAWINGS[id as keyof typeof DRAWINGS] ?? DRAWINGS.ghar_jaisa;
  return <SvgXml xml={xml} width={size} height={size} />;
}

/** The plate that fills up as the questions are answered. */
export function Thali({ answered, size }: { answered: number; size: number }) {
  const xml = `${THALI.filter((p) => p.from <= answered)
    .map((p) => p.svg)
    .join('')}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} />;
}

/** A dish: its photo, or a drawing on mint when we have no photo of that very dish. */
export function Food({
  art,
  style,
  large,
  size = 88,
}: {
  art: string;
  style?: StyleProp<ViewStyle>;
  large?: boolean;
  size?: number;
}) {
  const [kind, id = ''] = art.split(':');
  const photo = kind === 'photo' ? PHOTOS[id] : undefined;
  return (
    <View
      style={[
        {
          overflow: 'hidden',
          backgroundColor: color.mint,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
      importantForAccessibility="no"
      accessibilityElementsHidden
    >
      {photo ? (
        <Image
          source={large ? photo.large : photo.small}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <Drawing id={id} size={size * 0.8} />
      )}
    </View>
  );
}

export function Button({
  label,
  onPress,
  busy,
  disabled,
  kind = 'main',
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  kind?: 'main' | 'soft' | 'danger';
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const tone = kind === 'main' ? color.white : kind === 'danger' ? color.red : color.deep;
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={!!disabled || !!busy}
      aria-busy={!!busy}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: kind === 'main' ? color.go : kind === 'danger' ? color.mist : color.mint,
        },
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={tone} />
      ) : icon ? (
        <Icon name={icon} size={22} tone={tone} />
      ) : null}
      <Txt as="name" tone={tone}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function RoundButton({
  icon,
  label,
  onPress,
  disabled,
  tone = color.ink,
  fill = color.white,
  size = 48,
  ...rest
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: string;
  fill?: string;
  size?: number;
} & Omit<PressableProps, 'onPress' | 'style'>) {
  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={!!disabled}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: fill,
          alignItems: 'center',
          justifyContent: 'center',
        },
        disabled && { opacity: 0.35 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Icon name={icon} tone={tone} />
    </Pressable>
  );
}

/** A round action with its word below, as on the week and dish pages. */
export function Act({
  icon,
  label,
  onPress,
  on,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  on?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={!!on}
      onPress={onPress}
      style={({ pressed }) => [
        { flex: 1, alignItems: 'center', gap: 6 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <View
        style={{
          width: 54,
          height: 54,
          borderRadius: 27,
          backgroundColor: on ? color.deep : color.mint,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} tone={on ? color.white : color.deep} />
      </View>
      <Txt as="small" tone={color.ink} style={{ textAlign: 'center' }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Tick({ on, size = 26 }: { on: boolean; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: on ? color.deep : color.white,
        borderWidth: on ? 0 : 2,
        borderColor: '#A9B4AD',
      }}
    >
      {on ? <Icon name="check" size={size * 0.7} tone={color.white} /> : null}
    </View>
  );
}

/** Any choice: mist when it is open, mint with a green ring when it is picked. */
export function Cell({
  on,
  onPress,
  label,
  children,
  style,
  role = 'checkbox',
}: {
  on: boolean;
  onPress: () => void;
  label: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  role?: 'checkbox' | 'radio';
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      aria-checked={on}
      onPress={onPress}
      style={({ pressed }) => [
        styles.cell,
        on && styles.cellOn,
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Link({
  label,
  onPress,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={6}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 44,
        alignSelf: 'flex-start',
      }}
    >
      {icon ? <Icon name={icon} size={20} /> : null}
      <Txt as="strong" style={[{ textDecorationLine: 'underline' }, style]}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Pill({
  label,
  icon,
  tone = color.deep,
  fill = color.mint,
}: {
  label: string;
  icon?: IconName;
  tone?: string;
  fill?: string;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignSelf: 'flex-start',
        alignItems: 'center',
        gap: 6,
        backgroundColor: fill,
        borderRadius: radius.full,
        paddingHorizontal: 12,
        paddingVertical: 6,
      }}
    >
      {icon ? <Icon name={icon} size={17} tone={tone} /> : null}
      <Txt as="strong" tone={tone} style={{ fontSize: 15, lineHeight: 19, flexShrink: 1 }}>
        {label}
      </Txt>
    </View>
  );
}

export function Loading({ title, text }: { title?: string; text?: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.centre} accessibilityLiveRegion="polite">
      <Thali answered={15} size={150} />
      <ActivityIndicator color={color.deep} size="large" />
      <Txt as="section" style={{ textAlign: 'center' }}>
        {title ?? t('common.loading')}
      </Txt>
      {text ? (
        <Txt tone={color.ink2} style={{ textAlign: 'center' }}>
          {text}
        </Txt>
      ) : null}
    </View>
  );
}

export function Problem({
  title,
  text,
  onRetry,
}: {
  title?: string;
  text: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.centre}>
      <Drawing id="empty_basket" size={130} />
      <Txt as="section" style={{ textAlign: 'center' }}>
        {title ?? t('common.problem')}
      </Txt>
      <Txt tone={color.ink2} style={{ textAlign: 'center' }}>
        {text}
      </Txt>
      <Button label={t('common.retry')} onPress={onRetry} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

export const Line = () => <View style={{ height: 1, backgroundColor: color.line }} />;

const styles = StyleSheet.create({
  button: {
    minHeight: 60,
    borderRadius: radius.full,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  cell: {
    backgroundColor: color.mist,
    borderRadius: radius.card,
    borderWidth: 3,
    borderColor: color.mist,
    overflow: 'hidden',
  },
  cellOn: { backgroundColor: color.mint, borderColor: color.deep },
  centre: {
    flex: 1,
    padding: 28,
    gap: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.white,
  },
});
export const floating = [
  { backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: radius.full },
  shadow,
];
