import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { Nunito_500Medium } from '@expo-google-fonts/nunito/500Medium';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { EntryProvider } from '@/shared/entry/entry-provider';
import { FinanceProvider } from '@/shared/finance/finance-provider';
import { IntroProvider } from '@/shared/intro/intro-provider';
import { PreferencesProvider } from '@/shared/preferences/preferences-provider';
import { Colors } from '@/shared/theme/theme';
import { useColorScheme } from '@/shared/theme/use-color-scheme';
import AppTabs from '@/shared/ui/app-tabs';

export { CrashScreen as ErrorBoundary } from '@/shared/ui/crash-screen';

// Açılış resmini bulut perdesi hazır olunca kendimiz kaldırırız, arada boş ekran görünmez.
SplashScreen.preventAutoHideAsync().catch(() => {});

const themes = {
  light: {
    ...DefaultTheme,
    colors: { ...DefaultTheme.colors, background: Colors.light.background, primary: Colors.light.primary },
  },
  dark: {
    ...DarkTheme,
    colors: { ...DarkTheme.colors, background: Colors.dark.background, primary: Colors.dark.primary },
  },
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({ Baloo2_700Bold, Nunito_500Medium, Nunito_700Bold });

  // Yazı tipi yüklenemezse uygulama sistem yazı tipiyle açılır.
  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider value={themes[colorScheme === 'dark' ? 'dark' : 'light']}>
      <PreferencesProvider>
        <FinanceProvider>
          <IntroProvider>
            <EntryProvider>
              <AppTabs />
            </EntryProvider>
          </IntroProvider>
        </FinanceProvider>
      </PreferencesProvider>
    </ThemeProvider>
  );
}
