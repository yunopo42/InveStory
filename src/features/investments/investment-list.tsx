import { pilePictures } from '@/assets/images/places/manifest';
import { formatCurrencyAmount, formatGrams } from '@/shared/finance/market-value';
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
        Düzenlemek ya da satışını yazmak için bir yatırıma dokun.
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

/** "Altın · 15.06.2026"; miktarı bilinende "2 gr · 15.06.2026" ya da "100 USD · 15.06.2026". */
function detail(investment: Investment): string {
  return `${amountText(investment) ?? kindLabels[investment.kind]} · ${formatDate(investment.purchasedAt)}`;
}

function amountText({ currency, currencyAmountCents, goldCentigrams }: Investment): string | null {
  if (goldCentigrams) return formatGrams(goldCentigrams);
  if (currency && currencyAmountCents) return formatCurrencyAmount(currencyAmountCents, currency);
  return null;
}
