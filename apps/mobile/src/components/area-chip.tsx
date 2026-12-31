import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/lib/queries';
import { color } from '@/theme';
import { floating, Icon, Txt } from './ui';

/** The area at the top of the page. A tap changes it. */
export function AreaChip() {
  const { t } = useTranslation();
  const router = useRouter();
  const area = useMe().data?.area?.name;
  if (!area) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('location.change', { area })}
      onPress={() => router.push('/location')}
      style={[
        floating,
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          minHeight: 46,
          paddingLeft: 12,
          paddingRight: 8,
          maxWidth: '100%',
          flexShrink: 1,
        },
      ]}
    >
      <Icon name="pin" size={20} tone={color.deep} />
      <Txt as="name" numberOfLines={1} style={{ fontSize: 16, flexShrink: 1 }}>
        {area}
      </Txt>
      <Icon name="moredown" size={22} />
    </Pressable>
  );
}
