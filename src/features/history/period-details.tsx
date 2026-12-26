import { StyleSheet, View } from 'react-native';

import { spendingSummary, type PeriodReport } from '@/engine';
import { buildingInfo } from '@/shared/finance/building-info';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import type { BuildingType, Kurus, TargetBuildingType } from '@/shared/types';
import { BuildingGrid } from '@/shared/ui/building-grid';
import { Card } from '@/shared/ui/card';
import { FlowTiles } from '@/shared/ui/flow-tiles';
import { LevelGems } from '@/shared/ui/level-gems';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { ThemedText } from '@/shared/ui/themed-text';
import { Thumbnail } from '@/shared/ui/thumbnail';

const signed = (amount: Kurus) => `${amount > 0 ? '+' : ''}${formatTl(amount)}`;

/** Dönemin para akışı ve sonunda bankada, yatırımda kalan. */
export function PeriodMoney({ report }: { report: PeriodReport }) {
  const { incomeKurus, expenseKurus, budgets } = report;

  return (
    <Card style={styles.card}>
      <FlowTiles incomeKurus={incomeKurus} expenseKurus={expenseKurus} />
      {budgets.total > 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {budgets.kept === budgets.total
            ? `${budgets.total} bütçenin hepsinde sınırın içinde kaldın.`
            : `${budgets.total} bütçeden ${budgets.kept} tanesinde sınırın içinde kaldın.`}
        </ThemedText>
      )}
      <Saving report={report} building="bank" />
      <Saving report={report} building="investment" />
    </Card>
  );
}

function Saving({ report, building }: { report: PeriodReport; building: TargetBuildingType }) {
  const { village, saved, change } = report;
  const { percent, level } = village.buildings[building];
  const { name } = buildingInfo[building];

  return (
    <View style={styles.saving}>
      <Thumbnail picture={buildingPicture(building, village)} size={56} />
      <View style={styles.info}>
        <View style={styles.line}>
          <ThemedText type="smallBold">{name}</ThemedText>
          <ThemedText type="smallBold">{formatTl(saved[building])}</ThemedText>
        </View>
        {percent !== null && (
          <ProgressBar label={`${name} hedefi`} percent={percent} themeColor="gold" />
        )}
        <View style={styles.line}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.change}>
            {change[building] === 0 ? 'Dönem içinde değişmedi' : `Dönem içinde ${signed(change[building])}`}
          </ThemedText>
          {percent !== null && <LevelGems level={level} size={8} />}
        </View>
      </View>
    </View>
  );
}

/** Köyün dönem sonundaki hâli ve her harcama binasında bütçenin ne kadarının kullanıldığı. */
export function PeriodVillage({ report }: { report: PeriodReport }) {
  const { records, startDay } = useFinance();
  if (!records) return null;

  const detail = (type: BuildingType) => {
    if (!isSpending(type)) return undefined;
    const { spentKurus } = spendingSummary(type, records.transactions, [], report.period, startDay);
    return formatTl(spentKurus);
  };

  return (
    <Card style={styles.card}>
      <ThemedText type="heading" accessibilityRole="header">
        Köyün son hâli
      </ThemedText>
      <BuildingGrid village={report.village} detail={detail} />
    </Card>
  );
}

const OTHERS = ['castle', 'bank', 'treasury', 'investment', 'farm'] as const;
type OtherType = (typeof OTHERS)[number];

function isSpending(type: BuildingType): type is Exclude<BuildingType, OtherType> {
  return !(OTHERS as readonly BuildingType[]).includes(type);
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  saving: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
  },
  info: {
    flex: 1,
    gap: Spacing.one,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  change: {
    flexShrink: 1,
  },
});
