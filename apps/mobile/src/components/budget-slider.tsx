import Slider from '@react-native-community/slider';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { color } from '@/theme';
import { formatRupees } from '@/utils/format';
import { RoundButton, Txt } from './ui';

export const STEP = 5000;

/** The amount in big figures, with a slider and a button on each side. */
export function BudgetSlider({
  amount,
  onChange,
  minimum,
  maximum,
}: {
  amount: number;
  onChange: (amount: number) => void;
  minimum: number;
  maximum: number;
}) {
  const { t } = useTranslation();
  const move = (to: number) => onChange(Math.min(maximum, Math.max(minimum, to)));
  return (
    <View style={{ gap: 14 }}>
      <Txt
        as="poster"
        tone={color.go}
        style={{ fontSize: 66, lineHeight: 76, letterSpacing: -3 }}
        adjustsFontSizeToFit
        numberOfLines={1}
        accessibilityLiveRegion="polite"
      >
        {formatRupees(amount)}
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <RoundButton
          icon="minus"
          label={t('q.15.less')}
          fill={color.mist}
          disabled={amount <= minimum}
          onPress={() => move(Math.ceil(amount / STEP) * STEP - STEP)}
        />
        <Slider
          style={{ flex: 1, height: 48 }}
          minimumValue={minimum}
          maximumValue={maximum}
          step={1000}
          value={amount}
          onValueChange={(v) => move(Math.round(v))}
          minimumTrackTintColor={color.yellow}
          maximumTrackTintColor={color.line}
          thumbTintColor={color.go}
          accessibilityLabel={t('q.15.slider')}
          accessibilityValue={{ text: formatRupees(amount) }}
        />
        <RoundButton
          icon="plus"
          label={t('q.15.more')}
          fill={color.mist}
          disabled={amount >= maximum}
          onPress={() => move(Math.floor(amount / STEP) * STEP + STEP)}
        />
      </View>
      {amount <= minimum ? (
        <Txt as="strong">{t('q.15.lowest', { amount: formatRupees(minimum) })}</Txt>
      ) : null}
    </View>
  );
}
