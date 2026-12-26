import { StyleSheet, View } from 'react-native';

import { goalProgress, neededPerPeriod, type GoalProgress } from '@/engine';
import { useOpenEntry } from '@/shared/entry/entry-provider';
import { structureNames } from '@/shared/finance/building-info';
import { useFinance } from '@/shared/finance/finance-provider';
import { goalPicture } from '@/shared/finance/pictures';
import { formatDate } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import type { Goal, Kurus } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { ThemedText } from '@/shared/ui/themed-text';
import { Thumbnail } from '@/shared/ui/thumbnail';

export function GoalCard({ goal, onEdit }: { goal: Goal; onEdit: () => void }) {
  const { records, today, startDay } = useFinance();
  const openEntry = useOpenEntry();
  const progress = goalProgress(goal, records?.contributions ?? []);

  return (
    <Card>
      <View style={styles.header}>
        <Thumbnail picture={goalPicture(goal, records?.contributions ?? [])} size={104} />
        <View style={styles.title}>
          <ThemedText type="heading">{goal.title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {structureNames[goal.structure ?? 'statue']}
          </ThemedText>
          <ThemedText type="amount" themeColor="accent">
            {`%${progress.percent}`}
          </ThemedText>
        </View>
      </View>
      <ProgressBar label={`${goal.title} ilerlemesi`} percent={progress.percent} themeColor="gold" />
      <ThemedText type="smallBold">
        {`${formatTl(progress.savedKurus)} / ${formatTl(goal.targetKurus)}`}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {planText(goal, progress, neededPerPeriod(goal, progress, today, startDay))}
      </ThemedText>
      <View style={styles.buttons}>
        <ActionButton label="Düzenle" onPress={onEdit} />
        <ActionButton
          label="Para ayır"
          primary
          onPress={() => openEntry({ kind: 'saving', goalId: goal.id })}
        />
      </View>
    </Card>
  );
}

function planText(goal: Goal, progress: GoalProgress, perPeriodKurus: Kurus | null): string {
  if (progress.done) return 'Hedefine ulaştın, köydeki yapın tamamlandı.';
  if (goal.dueDate === undefined) return `${formatTl(progress.remainingKurus)} kaldı.`;
  if (perPeriodKurus === null) {
    return `${formatTl(progress.remainingKurus)} kaldı. Bitiş tarihi (${formatDate(goal.dueDate)}) geçti, istersen yenile.`;
  }
  return `${formatDate(goal.dueDate)} için her dönem ${formatTl(perPeriodKurus)} ayırman yeterli.`;
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  title: {
    flex: 1,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
