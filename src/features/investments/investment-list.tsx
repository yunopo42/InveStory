import { pilePictures } from '@/assets/images/places/manifest';
import { formatCurrencyAmount } from '@/shared/finance/currency-value';
import { formatDate } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import type { Investment } from '@/shared/types';
import { Card } from '@/shared/ui/card';
import { ListRow } from '@/shared/ui/list-row';
import { ThemedText } from '@/shared/ui/themed-text';

import { kindLabels } from './kind-info';
import { newestFirst } from './treasure';

interface InvestmentListProps {
  investments: readonly Investment[];
  onSelect: (investment: Investment) => void;
}

export function InvestmentList({ investments, onSelect }: InvestmentListProps) {
  return (
    <Card>
      <ThemedText type="heading">Yatırımların</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Düzenlemek ya da silmek için bir yatırıma dokun.
      </ThemedText>
      {newestFirst(investments).map((investment) => (
        <ListRow
          key={investment.id}
          title={investment.name}
          detail={detail(investment)}
          picture={pilePictures[investment.kind]}
          onPress={() => onSelect(investment)}
          trailing={
            <>
              <ThemedText type="smallBold">{formatTl(investment.currentValueKurus)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {`Ödenen ${formatTl(investment.costKurus)}`}
              </ThemedText>
            </>
          }
        />
      ))}
    </Card>
  );
}

/** "Altın · 15.06.2026"; miktarı bilinen dövizde "100 USD · 15.06.2026". */
function detail({ kind, currency, currencyAmountCents, purchasedAt }: Investment): string {
  const what =
    currency && currencyAmountCents
      ? formatCurrencyAmount(currencyAmountCents, currency)
      : kindLabels[kind];
  return `${what} · ${formatDate(purchasedAt)}`;
}
