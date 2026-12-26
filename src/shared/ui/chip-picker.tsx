import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Picture } from '@/assets/images/places/manifest';
import { Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';

import { Field } from './form-field';
import { tapFeedback } from './haptics';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

interface ChipPickerProps<T extends string> {
  label: string;
  /** Resmi olan seçenekler karo, olmayanlar düz düğme görünür. */
  options: readonly { value: T; label: string; picture?: Picture }[];
  selected: T;
  onSelect: (value: T) => void;
  error?: string;
  warning?: string;
  hint?: string;
}

/** Az sayıda seçenekten birini seçtirir. */
export function ChipPicker<T extends string>({
  label,
  options,
  selected,
  onSelect,
  error,
  warning,
  hint,
}: ChipPickerProps<T>) {
  const theme = useTheme();

  return (
    <Field label={label} error={error} warning={warning} hint={hint}>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.options}>
        {options.map((option) => {
          const checked = option.value === selected;
          const { picture } = option;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              aria-checked={checked}
              onPress={() => {
                tapFeedback();
                onSelect(option.value);
              }}>
              {picture ? (
                <ThemedView
                  type={checked ? 'accentSoft' : 'backgroundElement'}
                  style={[styles.tile, { borderColor: checked ? theme.gold : theme.border }]}>
                  <Image source={picture.source} accessible={false} style={styles.picture} />
                  <ThemedText type="label" style={styles.tileLabel}>
                    {option.label}
                  </ThemedText>
                </ThemedView>
              ) : (
                <ThemedView type={checked ? 'primary' : 'backgroundSelected'} style={styles.option}>
                  <ThemedText type="smallBold" themeColor={checked ? 'onPrimary' : 'text'}>
                    {option.label}
                  </ThemedText>
                </ThemedView>
              )}
            </Pressable>
          );
        })}
      </View>
    </Field>
  );
}

const styles = StyleSheet.create({
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  option: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: 22,
  },
  tile: {
    width: 82,
    minHeight: 92,
    alignItems: 'center',
    padding: Spacing.one,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  picture: {
    width: 58,
    height: 58,
  },
  tileLabel: {
    textAlign: 'center',
  },
});
