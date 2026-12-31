import type { PriceChange, PriceInfo } from '@miy/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { formatDay, formatRupees } from '@/utils/format';
import { Pill, Txt } from './ui';

/** Every total carries this: it is an estimate, where its prices come from, and why it changed. */
export function PriceNote({
  prices,
  estimate,
  change,
}: {
  prices: PriceInfo;
  estimate?: number;
  change?: PriceChange | null;
}) {
  const { t } = useTranslation();
  const date = prices.updatedAt ? formatDay(prices.updatedAt.slice(0, 10)) : '';
  if (!prices.updatedAt)
    return <Txt as="small">{t(prices.loading ? 'prices.loading' : 'prices.none')}</Txt>;
  return (
    <View style={{ gap: 8 }}>
      <Pill label={t('prices.estimated')} />
      {change && estimate !== undefined ? (
        <Txt as="strong" accessibilityLiveRegion="polite">
          {t(change.from ? 'prices.changedFrom' : 'prices.changed', {
            was: formatRupees(change.was),
            now: formatRupees(estimate),
            from: change.from,
            area: prices.areaName,
          })}
        </Txt>
      ) : null}
      <Txt as="small">
        {prices.from
          ? t('prices.nearby', { from: prices.from, area: prices.areaName, date })
          : t('prices.here', { area: prices.areaName, date })}
        {prices.loading ? ` ${t('prices.updating')}` : ''}
      </Txt>
    </View>
  );
}
