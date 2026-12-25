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

import { MaxContentWidth, Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

// Sekme ekler veya değiştirirsen app-tabs.tsx dosyasını da güncelle.
export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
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
  return (
    <Pressable
      {...props}
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}>
      <ThemedView type={isFocused ? 'accentSoft' : 'backgroundElement'} style={styles.tabIcon}>
        <Icon name={icon} size={22} themeColor={isFocused ? 'text' : 'textSecondary'} />
      </ThemedView>
      <ThemedText
        type="label"
        numberOfLines={1}
        themeColor={isFocused ? 'text' : 'textSecondary'}>
        {children}
      </ThemedText>
    </Pressable>
  );
}

function CustomTabList(props: TabListProps) {
  const theme = useTheme();

  return (
    <View {...props} style={styles.tabListContainer}>
      <ThemedView
        type="backgroundElement"
        style={[styles.innerContainer, { borderColor: theme.border }]}>
        {props.children}
      </ThemedView>
    </View>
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
  pressed: {
    opacity: 0.7,
  },
});
