/**
 * InveStory renkleri köyden gelir: gökyüzü ve bulut zemin, ejderha yeşili ana renk, altın eylem.
 * Ekranlarda sabit renk yazma, `useTheme()` ya da `themeColor` kullan. Yalnızca 3D sahnenin renkleri ayrıdır.
 */

import '@/shared/theme/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#17324A',
    textSecondary: '#4A6579',
    background: '#EAF5F8',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#DCECF2',
    border: '#CADFE8',
    /** Seçili öğe ve ilerleme. Üstüne `onPrimary` yazılır. */
    primary: '#0E7A6D',
    onPrimary: '#FFFFFF',
    /** Ekrandaki asıl düğme. Üstüne `onGold` yazılır. */
    gold: '#FFC940',
    onGold: '#3B2600',
    /** Altın yazı: seviye ve hedef ilerlemesi. */
    accent: '#8A5A00',
    accentSoft: '#FFEDC2',
    good: '#1E7A48',
    warning: '#98560A',
    danger: '#B3362B',
    /** Köyün denizi ve ekran başlıklarının göğü. Üstüne `onSky` yazılır. */
    sky: '#4FBAD6',
    onSky: '#0B2A3C',
  },
  dark: {
    text: '#EAF2F8',
    textSecondary: '#A9BCCB',
    background: '#0F1B2D',
    backgroundElement: '#18283D',
    backgroundSelected: '#25394F',
    border: '#2A3F57',
    primary: '#4CC9AE',
    onPrimary: '#0B241F',
    gold: '#F5BE3F',
    onGold: '#2E1D00',
    accent: '#F5C75A',
    accentSoft: '#4A3B1B',
    good: '#6CCB8E',
    warning: '#E9A94B',
    danger: '#F08A7C',
    sky: '#2665AF',
    onSky: '#FFFFFF',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** Yazı tiplerinin ağırlığı dosyadan gelir, yanlarına `fontWeight` yazma. */
export const HeadingFont = 'Baloo2_700Bold';
export const BodyFont = 'Nunito_500Medium';
export const BodyBoldFont = 'Nunito_700Bold';

/** Düğme ve kartların alt kenarındaki kalınlık; kendi renklerinin koyusu gibi görünür. */
export const EdgeColor = 'rgba(8, 32, 52, 0.24)';

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Köşe yuvarlaklıkları. */
export const Radius = { small: 12, medium: 18, large: 26 } as const;

/** Sekme çubuğunun kapladığı yer. */
export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 88;
export const MaxContentWidth = 640;
/** İki sütunlu sayfanın en geniş hâli. */
export const MaxColumnsWidth = 1120;
