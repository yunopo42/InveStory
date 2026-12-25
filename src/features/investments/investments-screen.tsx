import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabInset, Spacing } from '@/shared/theme/theme';
import type { Investment } from '@/shared/types';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { ActionButton } from './action-button';
import { InvestmentForm } from './investment-form';
import { InvestmentList } from './investment-list';
import { TreasureLair } from './treasure-lair';
import { TreasureSummary } from './treasure-summary';
import { useInvestments } from './use-investments';

export function InvestmentsScreen() {
  const { investments, failed, save, remove } = useInvestments();
  /** Açık form: bir yatırım düzenlenir, `'new'` yeni yatırım ekler. */
  const [editing, setEditing] = useState<Investment | 'new' | null>(null);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle">Hazinem</ThemedText>
          {failed && <ThemedText>Yatırımlar yüklenemedi. Sekmeyi yeniden açmayı dene.</ThemedText>}
          {investments && (
            <View style={styles.treasure}>
              <TreasureLair investments={investments} />
              {investments.length === 0 ? (
                <>
                  <ThemedText style={styles.emptyText}>
                    İn henüz boş, ejderha uyuyor. İlk yatırımını ekle, hazinen büyümeye başlasın.
                  </ThemedText>
                  <ActionButton
                    label="İlk yatırımını ekle"
                    primary
                    onPress={() => setEditing('new')}
                  />
                </>
              ) : (
                <>
                  <TreasureSummary investments={investments} />
                  <ActionButton label="Yatırım ekle" primary onPress={() => setEditing('new')} />
                  <InvestmentList investments={investments} onSelect={setEditing} />
                </>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
      {editing && (
        <InvestmentForm
          investment={editing === 'new' ? null : editing}
          onSave={save}
          onRemove={remove}
          onClose={() => setEditing(null)}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    // Web'de sekme çubuğu içeriğin üstünde durur.
    paddingTop: Platform.select({ web: Spacing.six + Spacing.three, default: Spacing.three }),
    paddingBottom: BottomTabInset + Spacing.three,
  },
  treasure: {
    width: '100%',
    maxWidth: 560,
    gap: Spacing.three,
  },
  emptyText: {
    textAlign: 'center',
  },
});
