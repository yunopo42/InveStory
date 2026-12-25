import { StyleSheet, Text, type TextProps } from 'react-native';

import { BodyBoldFont, BodyFont, HeadingFont, type ThemeColor } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'hero' | 'title' | 'heading' | 'amount' | 'small' | 'smallBold' | 'label';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  /** Ekranın en büyük yazısı: başlıktaki tutar. */
  hero: {
    fontFamily: HeadingFont,
    fontSize: 38,
    lineHeight: 48,
    fontVariant: ['tabular-nums'],
  },
  /** Ekran başlığı. */
  title: {
    fontFamily: HeadingFont,
    fontSize: 28,
    lineHeight: 38,
  },
  /** Kart ve bölüm başlığı. */
  heading: {
    fontFamily: HeadingFont,
    fontSize: 20,
    lineHeight: 28,
  },
  /** Öne çıkan tutar. */
  amount: {
    fontFamily: HeadingFont,
    fontSize: 26,
    lineHeight: 36,
    fontVariant: ['tabular-nums'],
  },
  default: {
    fontFamily: BodyFont,
    fontSize: 16,
    lineHeight: 24,
  },
  small: {
    fontFamily: BodyFont,
    fontSize: 14,
    lineHeight: 20,
  },
  smallBold: {
    fontFamily: BodyBoldFont,
    fontSize: 15,
    lineHeight: 21,
  },
  /** Köydeki isim levhası ve sekme adı. */
  label: {
    fontFamily: BodyBoldFont,
    fontSize: 12,
    lineHeight: 16,
  },
});
