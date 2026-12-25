import { StyleSheet, type ViewProps } from 'react-native';

import { Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';

import { ThemedView } from './themed-view';

export function Card({ style, ...props }: ViewProps) {
  const theme = useTheme();

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.card, { borderColor: theme.border }, style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderWidth: 1,
    borderBottomWidth: 4,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
  },
});
