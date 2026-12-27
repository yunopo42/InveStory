import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { isSpendingBuilding, spendingSummary } from '@/engine';
import { useOpenEntry, type Entry } from '@/shared/entry/entry-provider';
import { budgetColors, budgetText, usedPercent } from '@/shared/finance/budget-text';
import { buildingInfo } from '@/shared/finance/building-info';
import { missingPlan } from '@/shared/finance/building-need';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { pictureOf } from '@/shared/finance/pictures';
import { TargetForm } from '@/shared/plan/target-form';
import { Spacing } from '@/shared/theme/theme';
import type { BuildingState, BuildingType, SpendingBuildingType } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { ThemedText } from '@/shared/ui/themed-text';

import { buildingStats } from './building-stats';
import { levelHint } from './level-hint';
import { PlacePanel, StatRows } from './place-panel';

type Page = { label: string; href: '/wallet' | '/investments' | '/goals' | '/post' };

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
  post: { page: { label: 'Posta Kulesi’ni aç', href: '/post' } },
};

function actionsFor(type: BuildingType): Actions {
  if (!isSpendingBuilding(type)) return actions[type];
  return {
    page: { label: 'Bütçeyi ayarla', href: '/goals' },
    entry: { label: 'Gider ekle', open: { kind: 'expense', category: type } },
  };
}

export function BuildingPanel({ building, onClose }: { building: BuildingState; onClose: () => void }) {
  const router = useRouter();
  const openEntry = useOpenEntry();
  const { records, balances, summary, period, startDay, today } = useFinance();
  const [settingTarget, setSettingTarget] = useState(false);
  if (!records || !summary) return null;

  const { type, level, percent, stars } = building;
  const { name, meaning } = buildingInfo[type];
  const { page, entry } = actionsFor(type);
  const spending = isSpendingBuilding(type) ? spendingSummary(type, records, period, startDay) : null;
  const missing = missingPlan(building);
  // Hedefi olmayan ya da dolan bina önce yeni hedef ister.
  const asksTarget = (type === 'bank' || type === 'investment') && (percent === null || percent >= 100);

  return (
    <PlacePanel
      picture={pictureOf(building)}
      title={name}
      meaning={meaning}
      level={missing || type === 'post' ? undefined : level}
      stars={stars}
      onClose={onClose}>
      <StatRows stats={buildingStats(type, { records, balances, summary, period, startDay, today })} />
      {spending && isSpendingBuilding(type) && (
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
      {!spending && percent !== null && (
        <ProgressBar label={`${name} ilerlemesi`} percent={percent} themeColor="gold" />
      )}
      <ThemedText type="small" themeColor="textSecondary">
        {levelHint(building)}
      </ThemedText>
      <View style={styles.buttons}>
        {asksTarget ? (
          <ActionButton
            label={percent === null ? 'Hedef koy' : 'Yeni hedef koy'}
            primary
            onPress={() => setSettingTarget(true)}
          />
        ) : (
          <ActionButton
            label={missing ?? page.label}
            primary={!entry || missing !== null}
            onPress={() => router.navigate(page.href)}
          />
        )}
        {entry && (
          <ActionButton
            label={entry.label}
            primary={!asksTarget && missing === null}
            onPress={() => openEntry(entry.open)}
          />
        )}
      </View>
      {asksTarget && settingTarget && (
        <TargetForm building={type} onClose={() => setSettingTarget(false)} />
      )}
    </PlacePanel>
  );
}

const styles = StyleSheet.create({
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
