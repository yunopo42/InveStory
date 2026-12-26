import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { avatars } from '@/assets/images/avatars/manifest';
import { cloudImages } from '@/assets/images/places/manifest';
import { usePreferences } from '@/shared/preferences/preferences-provider';
import { Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';
import { FormSheet } from '@/shared/ui/form-sheet';
import { tapFeedback } from '@/shared/ui/haptics';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { AnimatedAvatar } from './animated-avatar';
import { useAvatar } from './use-avatar';

interface AvatarSheetProps {
  /** Uygulamanın ilk açılışı: seçince köy açılır. */
  first?: boolean;
  onClose: () => void;
}

/** Karakter seçme sayfası: seçilen karakter üstte hareket eder, altta hepsi sıralanır. */
export function AvatarSheet({ first, onClose }: AvatarSheetProps) {
  const theme = useTheme();
  const { update } = usePreferences();
  const saved = useAvatar();
  const [selected, setSelected] = useState(saved ?? avatars[0]);

  return (
    <FormSheet
      title="Karakterini seç"
      submitLabel={first ? 'Başla' : undefined}
      cancel={first ? { label: 'Sonra seç', onPress: onClose } : undefined}
      onSubmit={async () => {
        await update({ avatar: selected.id });
        return true;
      }}
      onClose={onClose}>
      {first && (
        <ThemedText>
          Köyünde o yaşayacak. Harcama girdiğinde o binaya uğrar, sonra evine döner. İstediğin zaman
          değiştirebilirsin.
        </ThemedText>
      )}
      <ThemedView type="sky" style={styles.stage}>
        <Image source={cloudImages[0]} accessible={false} style={[styles.cloud, styles.leftCloud]} />
        <Image source={cloudImages[1]} accessible={false} style={[styles.cloud, styles.rightCloud]} />
        <Animated.View key={selected.id} entering={ZoomIn.duration(220)}>
          <AnimatedAvatar avatar={selected} height={320} />
        </Animated.View>
        <ThemedText type="heading" themeColor="onSky" accessibilityLiveRegion="polite">
          {selected.name}
        </ThemedText>
      </ThemedView>
      <View accessibilityRole="radiogroup" accessibilityLabel="Karakterler" style={styles.options}>
        {avatars.map((avatar) => {
          const checked = avatar.id === selected.id;
          return (
            <Pressable
              key={avatar.id}
              accessibilityRole="radio"
              accessibilityLabel={avatar.name}
              aria-checked={checked}
              onPress={() => {
                tapFeedback();
                setSelected(avatar);
              }}
              style={styles.option}>
              <ThemedView
                type="sky"
                style={[
                  styles.tile,
                  { borderColor: checked ? theme.gold : theme.border },
                  checked && styles.checked,
                ]}>
                <Image source={avatar.face} accessible={false} style={styles.fill} />
              </ThemedView>
            </Pressable>
          );
        })}
      </View>
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  cloud: {
    position: 'absolute',
    width: 230,
    height: 230,
  },
  leftCloud: {
    left: -90,
    bottom: -60,
  },
  rightCloud: {
    right: -80,
    bottom: -30,
  },
  options: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  option: {
    flex: 1,
    maxWidth: 96,
  },
  tile: {
    aspectRatio: 1,
    borderWidth: 2,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  checked: {
    borderWidth: 4,
  },
  fill: {
    width: '100%',
    height: '100%',
  },
});
