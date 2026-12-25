import { Pressable, StyleSheet } from 'react-native';

import { Spacing } from '@/shared/theme/theme';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  /** Ekrandaki asıl eylem dolu, diğerleri soluk görünür. */
  primary?: boolean;
  disabled?: boolean;
}

export function ActionButton({ label, onPress, primary = false, disabled }: ActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.pressable, (pressed || disabled) && styles.dimmed]}>
      <ThemedView type={primary ? 'text' : 'backgroundSelected'} style={styles.button}>
        <ThemedText type="smallBold" themeColor={primary ? 'background' : 'text'}>
          {label}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flexGrow: 1,
  },
  button: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
  },
  dimmed: {
    opacity: 0.6,
  },
});
