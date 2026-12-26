import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { savedAmounts, targetProgress } from '@/engine';
import { useFinance } from '@/shared/finance/finance-provider';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import type { TargetBuildingType } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { LevelGems } from '@/shared/ui/level-gems';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { Stars } from '@/shared/ui/stars';
import { ThemedText } from '@/shared/ui/themed-text';

import { TargetForm } from './target-form';
import { targetHint, targetLabels } from './target-text';

/** Bankanın ya da yatırımın hedefi ve ilerlemesi. Cüzdan ve Yatırımlar ekranlarının ortak kartı. */
export function TargetCard({ building }: { building: TargetBuildingType }) {
  const { records, village, today } = useFinance();
  const [editing, setEditing] = useState(false);
  if (!records || !village) return null;

  const amountKurus = savedAmounts(records)[building];
  const { target, percent, reached, stars } = targetProgress(building, records.targets, amountKurus, today);
  const { title } = targetLabels[building];
  const { level } = village.buildings[building];

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="heading" accessibilityRole="header" style={styles.title}>
          {title}
        </ThemedText>
        <Stars count={stars} />
        {target && <LevelGems level={level} size={12} />}
      </View>
      {target && percent !== null && (
        <>
          <ProgressBar label={title} percent={percent} themeColor="gold" />
          <ThemedText type="smallBold">
            {`${formatTl(amountKurus)} / ${formatTl(target.targetKurus)}`}
          </ThemedText>
        </>
      )}
      <ThemedText type="small" themeColor="textSecondary">
        {targetHint({ percent, level })}
      </ThemedText>
      <ActionButton
        label={target === null ? 'Hedef koy' : reached ? 'Yeni hedef koy' : 'Hedefi değiştir'}
        primary={target === null || reached}
        onPress={() => setEditing(true)}
      />
      {editing && <TargetForm building={building} onClose={() => setEditing(false)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two + Spacing.one,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  title: {
    flex: 1,
  },
});
