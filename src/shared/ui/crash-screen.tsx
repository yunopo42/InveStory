import type { ErrorBoundaryProps } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Spacing } from '@/shared/theme/theme';

import { ActionButton } from './action-button';
import { Card } from './card';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

/** Beklenmeyen bir hatada boş ekran yerine görünür. */
export function CrashScreen({ retry }: ErrorBoundaryProps) {
  return (
    <ThemedView type="sky" style={styles.fill}>
      <Card style={styles.card}>
        <ThemedText type="heading">Bir şeyler ters gitti</ThemedText>
        <ThemedText>Kayıtların cihazında duruyor. Sayfayı yeniden açmayı deneyelim.</ThemedText>
        <ActionButton label="Yeniden aç" primary onPress={retry} />
      </Card>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 420,
  },
});
