import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Spacing } from '@/shared/theme/theme';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { ThemedText } from '@/shared/ui/themed-text';

interface CarHintCardProps {
  onShow: () => void;
  onClose: () => void;
}

/** Aynı dönemde birkaç yakıt kaydı görülünce bir kez çıkar. Adayı kendisi açmaz. */
export function CarHintCard({ onShow, onClose }: CarHintCardProps) {
  return (
    <Animated.View entering={FadeInDown.duration(280)}>
      <Card style={styles.card} accessibilityLiveRegion="polite">
        <ThemedText type="heading" accessibilityRole="header">
          Araban mı var?
        </ThemedText>
        <ThemedText>
          Bu dönem birkaç yakıt kaydın oldu. İstersen araba giderlerin için ayrı bir ada açabilirsin; açmazsan
          hepsi Ulaşım’da kalır.
        </ThemedText>
        <View style={styles.buttons}>
          <ActionButton label="Gerek yok" onPress={onClose} />
          <ActionButton label="Adaya bak" primary onPress={onShow} />
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two + Spacing.one,
    boxShadow: '0 6px 20px rgba(8, 32, 52, 0.25)',
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
