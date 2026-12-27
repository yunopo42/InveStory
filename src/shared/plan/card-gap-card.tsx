import { StyleSheet, View } from 'react-native';

import type { CardGap } from '@/engine';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { ThemedText } from '@/shared/ui/themed-text';

interface CardGapCardProps {
  gap: CardGap;
  /** Posta Kulesi'nde verilmez; ekstre zaten orada seçilir. */
  onStatement?: () => void;
  onWrite: () => void;
}

/** Kartın ödemesi yazılmış ama harcamaları yazılmamışsa köy bunu saklamaz, söyler. */
export function CardGapCard({ gap: { account, hiddenKurus, late }, onStatement, onWrite }: CardGapCardProps) {
  return (
    <Card style={styles.card}>
      <ThemedText type="heading" accessibilityRole="header">
        {hiddenKurus > 0 ? 'Kart harcaman eksik görünüyor' : 'Ekstre zamanı'}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {hiddenKurus > 0
          ? `"${account.name}" borcundan ${formatTl(hiddenKurus)} fazla ödenmiş. Bu kadar harcama henüz köyde yok.`
          : `"${account.name}" için bir aydan uzun süredir ekstre okunmadı. Yazmadığın harcamalar olabilir.`}
      </ThemedText>
      {hiddenKurus > 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          Ekstren yoksa tek kayıt olarak yaz. Sonra ekstreyi okutursan bu kayıt gelen harcamalar kadar küçülür.
        </ThemedText>
      )}
      <View style={styles.buttons}>
        {onStatement && <ActionButton label="Ekstre yükle" primary onPress={onStatement} />}
        {hiddenKurus > 0 && <ActionButton label="Tek kayıt yaz" onPress={onWrite} />}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
