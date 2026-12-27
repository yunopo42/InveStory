import { Image } from 'expo-image';
import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  type TabTriggerSlotProps,
  type TabListProps,
} from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { dragonFace } from '@/assets/images/places/manifest';
import { useAccount } from '@/shared/account/account-provider';
import { MaxContentWidth, Radius, Spacing, type ThemeColor } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';
import { RAIL_WIDTH, useHasRail, useIsFlat } from './use-layout';

// Sekme ekler veya değiştirirsen app-tabs.tsx dosyasını da güncelle.
export default function AppTabs() {
  const rail = useHasRail();

  return (
    <Tabs>
      <TabSlot style={{ height: '100%', marginLeft: rail ? RAIL_WIDTH : 0 }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="village">Köy</TabButton>
          </TabTrigger>
          <TabTrigger name="wallet" href="/wallet" asChild>
            <TabButton icon="wallet">Cüzdan</TabButton>
          </TabTrigger>
          <TabTrigger name="investments" href="/investments" asChild>
            <TabButton icon="investments">Yatırımlar</TabButton>
          </TabTrigger>
          <TabTrigger name="goals" href="/goals" asChild>
            <TabButton icon="goals">Hedefler</TabButton>
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton icon="profile">Profil</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & { icon: IconName };

function TabButton({ children, isFocused, icon, ...props }: TabButtonProps) {
  const rail = useHasRail();
  const color = isFocused ? 'text' : 'textSecondary';

  if (rail) {
    return (
      <Pressable {...props} style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type={isFocused ? 'accentSoft' : 'backgroundElement'} style={styles.railButton}>
          <Icon name={icon} size={24} themeColor={color} />
          <ThemedText type="smallBold" themeColor={color}>
            {children}
          </ThemedText>
        </ThemedView>
      </Pressable>
    );
  }
  return (
    <Pressable
      {...props}
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}>
      <ThemedView type={isFocused ? 'accentSoft' : 'backgroundElement'} style={styles.tabIcon}>
        <Icon name={icon} size={22} themeColor={color} />
      </ThemedView>
      <ThemedText type="label" numberOfLines={1} themeColor={color}>
        {children}
      </ThemedText>
    </Pressable>
  );
}

/** Telefonda altta yüzen çubuk, geniş ekranda solda menü. */
function CustomTabList({ children, ...props }: TabListProps) {
  const theme = useTheme();
  const rail = useHasRail();
  const flat = useIsFlat();

  if (rail) {
    return (
      <View {...props} style={styles.railPlace}>
        <ThemedView type="backgroundElement" style={[styles.rail, flat && styles.flatRail, { borderColor: theme.border }]}>
          <View style={styles.brand}>
            <Image source={dragonFace} accessible={false} style={styles.face} />
            <ThemedText type="heading">InveStory</ThemedText>
          </View>
          <View style={styles.railButtons}>{children}</View>
          {!flat && <WhereKept />}
        </ThemedView>
      </View>
    );
  }
  return (
    <View {...props} style={styles.tabListContainer}>
      <ThemedView
        type="backgroundElement"
        style={[styles.innerContainer, { borderColor: theme.border }]}>
        {children}
      </ThemedView>
    </View>
  );
}

/** Kayıtların nerede durduğu: hesapta mı, yalnızca bu cihazda mı. */
function WhereKept() {
  const { available, email, sync } = useAccount();
  if (!available) return null;

  const [text, color]: [string, ThemeColor] =
    email === null
      ? ['Yalnızca bu cihazda', 'textSecondary']
      : sync.state === 'failed'
        ? ['Hesabına gönderilemedi', 'warning']
        : sync.state === 'saving'
          ? ['Kaydediliyor…', 'textSecondary']
          : ['Hesabında kayıtlı', 'good'];

  return (
    <ThemedView type="background" style={styles.kept}>
      <Icon name={email === null ? 'profile' : 'cloud'} size={20} themeColor={color} />
      <View style={styles.keptText}>
        <ThemedText type="label" accessibilityLiveRegion="polite">
          {text}
        </ThemedText>
        {email !== null && (
          <ThemedText type="label" themeColor="textSecondary" numberOfLines={1}>
            {email}
          </ThemedText>
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    padding: Spacing.two,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  innerContainer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.one,
    borderWidth: 1,
    borderBottomWidth: 4,
    borderRadius: Radius.large,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.half,
  },
  tabIcon: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.medium,
  },
  railPlace: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: RAIL_WIDTH,
  },
  rail: {
    flex: 1,
    gap: Spacing.four,
    padding: Spacing.three,
    paddingTop: Spacing.four,
    borderRightWidth: 1,
  },
  flatRail: {
    gap: Spacing.one,
    paddingVertical: Spacing.two,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.one,
  },
  face: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  railButtons: {
    flex: 1,
    flexDirection: 'column',
    gap: Spacing.one,
  },
  railButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.two + Spacing.one,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  kept: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two + Spacing.one,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  keptText: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
});
