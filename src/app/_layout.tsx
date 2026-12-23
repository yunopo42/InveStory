import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';

import { useColorScheme } from '@/shared/theme/use-color-scheme';
import AppTabs from '@/shared/ui/app-tabs';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AppTabs />
    </ThemeProvider>
  );
}
