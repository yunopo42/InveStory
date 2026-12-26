import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/shared/theme/theme';

import { AVATAR_BUTTON_SIZE, AvatarButton } from './avatar-button';

/** Köyün üst kartı (`village-header.tsx`): en geniş hâli, yazısız boyu ve dönem satırıyla üç satır sözün boyu. */
const CARD_WIDTH = 440;
const CARD_ROWS = 135;
const CARD_TEXT = 60;

/** Köydeki özelleştirme düğmesi. Üst kart telefonda ekranı enine kapladığı için onun altında durur. */
export function VillageAvatar() {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const beside = width >= CARD_WIDTH + AVATAR_BUTTON_SIZE + Spacing.three * 2;
  const top = insets.top + Spacing.two + (beside ? 0 : CARD_ROWS + CARD_TEXT * fontScale + Spacing.two);

  return (
    <View style={[styles.place, { top }]}>
      <AvatarButton />
    </View>
  );
}

const styles = StyleSheet.create({
  place: {
    position: 'absolute',
    right: Spacing.three,
  },
});
