import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/shared/theme/theme';
import { Field } from '@/shared/ui/form-field';
import { tapFeedback } from '@/shared/ui/haptics';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

interface DayPickerProps {
  label: string;
  hint?: string;
  selected: number;
  onSelect: (day: number) => void;
}

/** Ayın gününü takvim gibi seçtirir. */
export function DayPicker({ label, hint, selected, onSelect }: DayPickerProps) {
  return (
    <Field label={label} hint={hint}>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.grid}>
        {DAYS.map((day) => {
          const checked = day === selected;
          return (
            <Pressable
              key={day}
              accessibilityRole="radio"
              accessibilityLabel={`Ayın ${day}. günü`}
              aria-checked={checked}
              onPress={() => {
                tapFeedback();
                onSelect(day);
              }}
              style={styles.cell}>
              <ThemedView type={checked ? 'gold' : 'backgroundSelected'} style={styles.day}>
                <ThemedText type="smallBold" themeColor={checked ? 'onGold' : 'text'}>
                  {day}
                </ThemedText>
              </ThemedView>
            </Pressable>
          );
        })}
      </View>
    </Field>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    margin: -Spacing.half,
  },
  cell: {
    width: `${100 / 7}%`,
    padding: Spacing.half,
  },
  day: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.small,
    borderCurve: 'continuous',
  },
});
