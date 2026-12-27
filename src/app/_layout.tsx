import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { Nunito_500Medium } from '@expo-google-fonts/nunito/500Medium';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AccountGate } from '@/features/auth/account-gate';
import { MailProvider } from '@/features/post/mail/mail-provider';
import { AccountProvider } from '@/shared/account/account-provider';
import { EntryProvider } from '@/shared/entry/entry-provider';
import { FinanceProvider } from '@/shared/finance/finance-provider';
import { IntroProvider } from '@/shared/intro/intro-provider';
import { PreferencesProvider } from '@/shared/preferences/preferences-provider';
import { Colors } from '@/shared/theme/theme';
import { useColorScheme } from '@/shared/theme/use-color-scheme';

export { CrashScreen as ErrorBoundary } from '@/shared/ui/crash-screen';

// Sayfa doğrudan adresiyle açılınca da geri dönülecek yer köy olsun.
export const unstable_settings = { anchor: '(tabs)' };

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
      <SafeAreaProvider>
        <AccountProvider>
          <AccountGate>
            <PreferencesProvider>
              <FinanceProvider>
                <MailProvider>
                  <IntroProvider>
                    <EntryProvider>
                      {/* Sekmeler `(tabs)` klasöründedir; diğer sayfalar onların üstüne açılır. */}
                      <Stack screenOptions={{ headerShown: false }} />
                    </EntryProvider>
                  </IntroProvider>
                </MailProvider>
              </FinanceProvider>
            </PreferencesProvider>
          </AccountGate>
        </AccountProvider>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
