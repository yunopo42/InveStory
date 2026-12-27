import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { pilePictures } from '@/assets/images/places/manifest';
import { saleProfit, undoSale } from '@/engine';
import { useFinance } from '@/shared/finance/finance-provider';
import { formatDate } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import type { InvestmentSale } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { ListRow } from '@/shared/ui/list-row';
import { ThemedText } from '@/shared/ui/themed-text';

/** Yapılmış satışlar. Dokununca satış geri alınabilir. */
export function SaleList({ sales }: { sales: readonly InvestmentSale[] }) {
  const { replace } = useFinance();
  const [chosen, setChosen] = useState<string | null>(null);
  const [status, setStatus] = useState<'busy' | 'failed' | null>(null);
  const profitKurus = sales.reduce((sum, sale) => sum + saleProfit(sale), 0);

  const undo = async (id: string) => {
    setStatus('busy');
    try {
      await replace((last) => {
        const sale = last.sales.find((item) => item.id === id);
        if (!sale) return {};
        return {
          sales: last.sales.filter((item) => item !== sale),
          investments: undoSale(last.investments, sale),
        };
      });
      setChosen(null);
      setStatus(null);
    } catch {
      setStatus('failed');
    }
  };

  return (
    <Card>
      <ThemedText type="heading" accessibilityRole="header">
        Satışların
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {`Bugüne kadar toplam ${formatTl(Math.abs(profitKurus))} ${profitKurus < 0 ? 'zarar' : 'kâr'}.`}
      </ThemedText>
      {[...sales]
        .sort((a, b) => b.soldOn.localeCompare(a.soldOn))
        .map((sale) => {
          const profit = saleProfit(sale);
          return (
            <View key={sale.id}>
              <ListRow
                title={sale.name}
                detail={formatDate(sale.soldOn)}
                picture={pilePictures[sale.kind]}
                onPress={() => {
                  setStatus(null);
                  setChosen(chosen === sale.id ? null : sale.id);
                }}
                trailing={
                  <>
                    <ThemedText type="smallBold">{formatTl(sale.proceedsKurus)}</ThemedText>
                    <ThemedText type="small" themeColor={profit > 0 ? 'good' : 'textSecondary'}>
                      {`${formatTl(Math.abs(profit))} ${profit < 0 ? 'zarar' : 'kâr'}`}
                    </ThemedText>
                  </>
                }
              />
              {chosen === sale.id && (
                <View style={styles.undo}>
                  <ThemedText type="small" themeColor="textSecondary">
                    Geri alırsan yatırım hazinene döner, eline geçen para hesabından çıkar.
                  </ThemedText>
                  <ActionButton label="Satışı geri al" disabled={status === 'busy'} onPress={() => undo(sale.id)} />
                  {status === 'failed' && (
                    <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
                      Geri alınamadı. Tekrar dene.
                    </ThemedText>
                  )}
                </View>
              )}
            </View>
          );
        })}
    </Card>
  );
}

const styles = StyleSheet.create({
  undo: {
    gap: Spacing.two,
    paddingBottom: Spacing.two,
  },
});
