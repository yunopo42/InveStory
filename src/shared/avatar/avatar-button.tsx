import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/shared/theme/use-theme';
import { tapFeedback } from '@/shared/ui/haptics';
import { Icon } from '@/shared/ui/icon';
import { ThemedView } from '@/shared/ui/themed-view';

import { AvatarSheet } from './avatar-sheet';
import { useAvatar } from './use-avatar';

export const AVATAR_BUTTON_SIZE = 52;

/** Özelleştirme düğmesi: seçilen karakterin yüzünü gösterir, karakter seçme sayfasını açar. */
export function AvatarButton() {
  const theme = useTheme();
  const avatar = useAvatar();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Karakterini özelleştir"
        accessibilityValue={avatar ? { text: avatar.name } : undefined}
        onPress={() => {
          tapFeedback();
          setOpen(true);
        }}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <ThemedView
          type={avatar ? 'sky' : 'backgroundElement'}
          style={[styles.face, { borderColor: theme.gold }]}>
          {avatar ? (
            <Image source={avatar.face} accessible={false} style={styles.fill} />
          ) : (
            <Icon name="profile" size={28} themeColor="textSecondary" />
          )}
        </ThemedView>
        <ThemedView type="gold" style={styles.badge}>
          <Icon name="edit" size={14} themeColor="onGold" />
        </ThemedView>
      </Pressable>
      {open && <AvatarSheet onClose={() => setOpen(false)} />}
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: AVATAR_BUTTON_SIZE,
    height: AVATAR_BUTTON_SIZE,
  },
  pressed: {
    opacity: 0.7,
  },
  face: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderRadius: AVATAR_BUTTON_SIZE / 2,
    overflow: 'hidden',
    boxShadow: '0 3px 10px rgba(8, 32, 52, 0.24)',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
});
