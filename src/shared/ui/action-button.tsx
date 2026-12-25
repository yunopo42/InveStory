import { Pressable, StyleSheet, View } from 'react-native';

import { EdgeColor, HeadingFont, Radius, Spacing, type ThemeColor } from '@/shared/theme/theme';

import { tapFeedback } from './haptics';
import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  /** Ekrandaki asıl eylem altın, diğerleri soluk görünür. */
  primary?: boolean;
  /** Geri alınamayan silme. */
  danger?: boolean;
  icon?: IconName;
  disabled?: boolean;
}

export function ActionButton({ label, onPress, primary, danger, icon, disabled }: ActionButtonProps) {
  const [face, ink]: [ThemeColor, ThemeColor] = danger
    ? ['danger', 'backgroundElement']
    : primary
      ? ['gold', 'onGold']
      : ['backgroundSelected', 'text'];

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={[styles.pressable, disabled && styles.disabled]}>
      {({ pressed }) => (
        <ThemedView type={face} style={[styles.button, pressed && styles.pressed]}>
          <View style={styles.content}>
            {icon && <Icon name={icon} size={20} themeColor={ink} />}
            <ThemedText themeColor={ink} style={styles.label}>
              {label}
            </ThemedText>
          </View>
        </ThemedView>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flexGrow: 1,
    flexShrink: 1,
  },
  button: {
    flexGrow: 1,
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: 4,
    borderBottomColor: EdgeColor,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  /** Basınca düğme kalınlığı kadar içeri göçer. */
  pressed: {
    minHeight: 49,
    marginTop: 3,
    borderBottomWidth: 1,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  label: {
    flexShrink: 1,
    fontFamily: HeadingFont,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
});
