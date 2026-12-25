import { StyleSheet, View } from 'react-native';

import { useFinance } from '@/shared/finance/finance-provider';
import { Spacing } from '@/shared/theme/theme';

import { ActionButton } from './action-button';
import { Card } from './card';
import { FlyingDragon } from './flying-dragon';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

/** Kayıtlar okunurken ya da okunamayınca ekranın yerine geçer. */
export function LoadStatus() {
  const { failed, reload } = useFinance();

  return (
    <ThemedView type="sky" style={styles.fill}>
      <View accessible={false}>
        <FlyingDragon size={150} />
      </View>
      {failed ? (
        <Card style={styles.card}>
          <ThemedText type="heading">Kayıtların okunamadı</ThemedText>
          <ThemedText>Hiçbir şey silinmedi. Birazdan yeniden denersen açılabilir.</ThemedText>
          <ActionButton label="Tekrar dene" primary onPress={reload} />
        </Card>
      ) : (
        <ThemedText type="heading" themeColor="onSky">
          Köy hazırlanıyor…
        </ThemedText>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 420,
  },
});
