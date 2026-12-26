import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { pastPeriods, periodReport } from '@/engine';
import { useFinance } from '@/shared/finance/finance-provider';
import { formatPeriod } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { ThemedText } from '@/shared/ui/themed-text';

import { StatRows } from './place-panel';

/** Yeni dönemin ilk açılışında görünür: köy yenilendi, geçen dönem de kısaca böyle bitti. */
export function NewPeriodCard({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { villageInput, period, startDay } = useFinance();
  const last = useMemo(() => {
    const latest = villageInput && pastPeriods(villageInput).at(0);
    return latest ? periodReport(villageInput, latest) : null;
  }, [villageInput]);

  return (
    <Animated.View entering={FadeInDown.duration(280)}>
      <Card style={styles.card} accessibilityLiveRegion="polite">
        <ThemedText type="heading" accessibilityRole="header">
          Yeni dönem başladı
        </ThemedText>
        <ThemedText>
          {`${formatPeriod(period, startDay)}. Harcama binaların yenilendi; bankan ve ejderhanın mağarası kaldığı yerden devam ediyor.`}
        </ThemedText>
        {last && (
          <StatRows
            stats={[
              { label: 'Geçen dönem gider', value: formatTl(last.expenseKurus) },
              ...(last.budgets.total > 0
                ? [{ label: 'Sınırın içinde kalan bütçe', value: `${last.budgets.kept} / ${last.budgets.total}` }]
                : []),
              { label: 'Bankadaki para', value: formatTl(last.saved.bank) },
              { label: 'Yatırdığın para', value: formatTl(last.saved.investment) },
            ]}
          />
        )}
        <View style={styles.buttons}>
          {last && (
            <ActionButton
              label="Geçen dönem"
              onPress={() => {
                onClose();
                router.navigate('/history');
              }}
            />
          )}
          <ActionButton label="Başla" primary onPress={onClose} />
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two + Spacing.one,
    boxShadow: '0 6px 20px rgba(8, 32, 52, 0.25)',
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
