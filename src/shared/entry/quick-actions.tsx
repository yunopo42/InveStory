import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dragonPictures, goalPictures, pilePictures, type Picture } from '@/assets/images/places/manifest';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { EdgeColor, Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';
import { tapFeedback } from '@/shared/ui/haptics';
import { Icon } from '@/shared/ui/icon';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';
import { Thumbnail } from '@/shared/ui/thumbnail';
import { useTabInset } from '@/shared/ui/use-layout';

import type { Entry } from './entry-provider';

interface QuickActionsProps {
  onSelect: (entry: Entry) => void;
  hasGoal: boolean;
  canTransfer: boolean;
}

export function QuickActions({ onSelect, hasGoal, canTransfer }: QuickActionsProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { village } = useFinance();
  const [open, setOpen] = useState(false);
  const bottom = useTabInset() + insets.bottom + Spacing.three;

  const actions: { kind: Entry['kind']; picture: Picture; label: string; detail?: string }[] = [
    {
      kind: 'sentence',
      picture: dragonPictures.awake,
      label: 'Ejderhaya anlat',
      detail: 'Dün markette 250 lira harcadım',
    },
    { kind: 'expense', picture: buildingPicture('market', village), label: 'Gider ekle' },
    { kind: 'income', picture: buildingPicture('farm', village), label: 'Gelir ekle' },
    {
      kind: 'statement',
      picture: buildingPicture('post', village),
      label: 'Ekstre yükle',
      detail: 'Unuttuğun harcamaları tamamlar',
    },
    {
      kind: 'saving',
      picture: goalPictures.tower[2],
      label: 'Para ayır',
      detail: hasGoal ? undefined : 'Önce bir hedef ekle',
    },
    { kind: 'investment', picture: pilePictures.gold, label: 'Yatırım ekle' },
    {
      kind: 'transfer',
      picture: buildingPicture('bank', village),
      label: 'Hesaplar arası transfer',
      detail: canTransfer ? undefined : 'Önce ikinci bir hesap ekle',
    },
  ];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Hızlı işlem"
        onPress={() => {
          tapFeedback();
          setOpen(true);
        }}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.gold, bottom },
          pressed && styles.pressed,
        ]}>
        <Icon name="add" size={30} themeColor="onGold" />
      </Pressable>
      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={[styles.backdrop, { paddingBottom: bottom }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Menüyü kapat"
            onPress={() => setOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <ThemedView type="backgroundElement" style={[styles.menu, { borderColor: theme.border }]}>
            {actions.map(({ kind, picture, label, detail }, index) => (
              <Animated.View key={kind} entering={FadeInDown.duration(220).delay(index * 40)}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setOpen(false);
                    onSelect({ kind } as Entry);
                  }}
                  style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
                  <Thumbnail picture={picture} size={52} />
                  <View style={styles.text}>
                    <ThemedText type="smallBold">{label}</ThemedText>
                    {detail && (
                      <ThemedText type="small" themeColor="textSecondary">
                        {detail}
                      </ThemedText>
                    )}
                  </View>
                </Pressable>
              </Animated.View>
            ))}
          </ThemedView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: Spacing.three,
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    borderCurve: 'continuous',
    borderBottomWidth: 5,
    borderBottomColor: EdgeColor,
    boxShadow: '0 4px 12px rgba(8, 32, 52, 0.28)',
  },
  pressed: {
    opacity: 0.7,
  },
  backdrop: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.three,
    backgroundColor: 'rgba(8, 24, 40, 0.55)',
  },
  menu: {
    width: '100%',
    maxWidth: 320,
    padding: Spacing.two,
    borderWidth: 1,
    borderBottomWidth: 4,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
  },
  action: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two,
  },
  text: {
    flexShrink: 1,
  },
});
