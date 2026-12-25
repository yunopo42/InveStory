import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { goalPictures } from '@/assets/images/places/manifest';
import { goalProgress } from '@/engine';
import { useOpenEntry } from '@/shared/entry/entry-provider';
import { structureNames } from '@/shared/finance/building-info';
import { useFinance } from '@/shared/finance/finance-provider';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import type { Goal } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { ProgressBar } from '@/shared/ui/progress-bar';

import { PlacePanel, StatRows } from './place-panel';

export function GoalPanel({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const router = useRouter();
  const openEntry = useOpenEntry();
  const { records, today } = useFinance();
  const progress = goalProgress(goal, records?.contributions ?? [], today);
  const type = goal.structure ?? 'statue';
  const structure = structureNames[type];

  return (
    <PlacePanel
      picture={goalPictures[type][progress.stage]}
      title={goal.title}
      meaning={progress.done ? `${structure} tamamlandı` : `${structure}, %${progress.percent} hazır`}
      onClose={onClose}>
      <ProgressBar label={`${goal.title} ilerlemesi`} percent={progress.percent} themeColor="gold" />
      <StatRows
        stats={[
          { label: 'Ayrılan', value: formatTl(progress.savedKurus) },
          { label: 'Hedef', value: formatTl(goal.targetKurus) },
          ...(progress.done ? [] : [{ label: 'Kalan', value: formatTl(progress.remainingKurus) }]),
        ]}
      />
      <View style={styles.buttons}>
        <ActionButton label="Hedefleri aç" primary={progress.done} onPress={() => router.navigate('/goals')} />
        {!progress.done && (
          <ActionButton
            label="Para ayır"
            primary
            onPress={() => openEntry({ kind: 'saving', goalId: goal.id })}
          />
        )}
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
