import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/shared/theme/use-theme';

// Sekme ekler veya değiştirirsen app-tabs.web.tsx dosyasını da güncelle.
export default function AppTabs() {
  const theme = useTheme();

  return (
    <NativeTabs
      backgroundColor={theme.backgroundElement}
      indicatorColor={theme.accentSoft}
      tintColor={theme.primary}
      labelStyle={{ selected: { color: theme.text } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Köy</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" md="cottage" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="wallet">
        <NativeTabs.Trigger.Label>Cüzdan</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="creditcard.fill" md="account_balance_wallet" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="investments">
        <NativeTabs.Trigger.Label>Yatırımlar</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis" md="trending_up" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="goals">
        <NativeTabs.Trigger.Label>Hedefler</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="flag.fill" md="flag" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profil</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.fill" md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
