import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { color, PAD } from '@/theme';
import { RoundButton, Txt } from './ui';

export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const inset = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(32,33,36,0.45)' }}>
        <Pressable
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
          onPress={onClose}
          accessible={false}
        />
        <View
          style={{
            backgroundColor: color.white,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            maxHeight: '86%',
          }}
        >
          <View
            style={{ flexDirection: 'row', alignItems: 'center', padding: PAD, paddingBottom: 8 }}
          >
            <Txt as="section" style={{ flex: 1 }}>
              {title}
            </Txt>
            <RoundButton
              icon="close"
              label={t('common.close')}
              fill={color.mist}
              onPress={onClose}
            />
          </View>
          <ScrollView
            contentContainerStyle={{
              padding: PAD,
              paddingTop: 0,
              paddingBottom: inset.bottom + 20,
              gap: 12,
            }}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
