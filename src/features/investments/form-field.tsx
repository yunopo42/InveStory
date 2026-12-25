import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';
import { ThemedText } from '@/shared/ui/themed-text';

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
}

/** Etiket, alan ve altındaki hata ya da ipucu. */
export function Field({ label, error, hint, children }: FieldProps & { children: ReactNode }) {
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {children}
      {(error ?? hint) && (
        <ThemedText
          type="small"
          themeColor={error ? 'text' : 'textSecondary'}
          accessibilityLiveRegion="polite">
          {error ? `⚠ ${error}` : hint}
        </ThemedText>
      )}
    </View>
  );
}

export function TextField({ label, error, hint, ...inputProps }: FieldProps & TextInputProps) {
  const theme = useTheme();

  return (
    <Field label={label} error={error} hint={hint}>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.backgroundElement,
            borderColor: error ? theme.text : theme.backgroundSelected,
          },
        ]}
        {...inputProps}
      />
    </Field>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.one,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderWidth: 1,
    borderRadius: Spacing.two,
    fontSize: 16,
  },
});
