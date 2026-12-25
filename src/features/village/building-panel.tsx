import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { buildingPictures } from '@/assets/images/places/manifest';
import { spendingSummary } from '@/engine';
import { useOpenEntry, type Entry } from '@/shared/entry/entry-provider';
import { budgetColors, budgetText, usedPercent } from '@/shared/finance/budget-text';
import { buildingInfo } from '@/shared/finance/building-info';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { Spacing } from '@/shared/theme/theme';
import type { BuildingState, BuildingType, SpendingBuildingType } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { ThemedText } from '@/shared/ui/themed-text';

import { buildingStats } from './building-stats';
import { levelHint } from './level-hint';
import { PlacePanel, StatRows } from './place-panel';

type Page = { label: string; href: '/wallet' | '/investments' | '/goals' };

interface Actions {
  page: Page;
  entry?: { label: string; open: Entry };
}

const wallet: Page = { label: 'Cüzdanı aç', href: '/wallet' };
const goals: Page = { label: 'Hedefleri aç', href: '/goals' };

const actions: Record<Exclude<BuildingType, SpendingBuildingType>, Actions> = {
  castle: { page: wallet },
  bank: { page: wallet, entry: { label: 'Transfer yap', open: { kind: 'transfer' } } },
  treasury: { page: goals, entry: { label: 'Hedefe para ayır', open: { kind: 'saving' } } },
  investment: {
    page: { label: 'Yatırımları aç', href: '/investments' },
    entry: { label: 'Yatırım ekle', open: { kind: 'investment' } },
  },
  farm: { page: wallet, entry: { label: 'Gelir ekle', open: { kind: 'income' } } },
};

const isSpending = (type: BuildingType): type is SpendingBuildingType => !(type in actions);

function actionsFor(type: BuildingType): Actions {
  if (!isSpending(type)) return actions[type];
  return {
    page: { label: 'Bütçeyi ayarla', href: '/goals' },
    entry: { label: 'Gider ekle', open: { kind: 'expense', category: type } },
  };
}

export function BuildingPanel({ building, onClose }: { building: BuildingState; onClose: () => void }) {
  const router = useRouter();
  const openEntry = useOpenEntry();
  const { records, balances, summary, month } = useFinance();
  if (!records || !summary) return null;

  const { type, level } = building;
  const { name, meaning } = buildingInfo[type];
  const { page, entry } = actionsFor(type);
  const spending = isSpending(type)
    ? spendingSummary(type, records.transactions, records.budgets, month)
    : null;

  return (
    <PlacePanel
      picture={buildingPictures[type][level - 1]}
      title={name}
      meaning={meaning}
      level={level}
      onClose={onClose}>
      <StatRows stats={buildingStats(type, { records, balances, summary, month })} />
      {spending && isSpending(type) && (
        <>
          {spending.budgetKurus !== null && (
            <ProgressBar
              label={`${categoryLabels[type]} bütçesi`}
              percent={usedPercent(spending)}
              themeColor={budgetColors[spending.status]}
            />
          )}
          <ThemedText type="smallBold" themeColor={budgetColors[spending.status]}>
            {budgetText(spending)}
          </ThemedText>
        </>
      )}
      <ThemedText type="small" themeColor="textSecondary">
        {levelHint(building)}
      </ThemedText>
      <View style={styles.buttons}>
        <ActionButton label={page.label} primary={!entry} onPress={() => router.navigate(page.href)} />
        {entry && <ActionButton label={entry.label} primary onPress={() => openEntry(entry.open)} />}
      </View>
    </PlacePanel>
  );
}

const styles = StyleSheet.create({
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
