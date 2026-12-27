import { Platform, useWindowDimensions } from 'react-native';

import { BottomTabInset, Spacing } from '@/shared/theme/theme';

/** Tarayıcıda geniş ekranda alttaki sekme çubuğunun yerini alan yan menünün eni. */
export const RAIL_WIDTH = 232;
const RAIL_FROM = 960;
/** Yan çevrilmiş telefon: alttaki çubuk zaten az olan yüksekliği yer, menü yana geçer. */
const FLAT = { width: 700, height: 480 };
/** Sayfanın içeriği bu enden sonra iki sütuna ayrılır. */
const COLUMNS_FROM = 860;
/** Formlar bu enden sonra bütün ekranı kaplamaz, ortada açılır. */
const DIALOG_FROM = 720;

export function useHasRail(): boolean {
  const { width } = useWindowDimensions();
  const flat = useIsFlat();
  return Platform.OS === 'web' && (width >= RAIL_FROM || flat);
}

export function useIsFlat(): boolean {
  const { width, height } = useWindowDimensions();
  return width >= FLAT.width && height < FLAT.height;
}

/** `alone`: sayfa sekmelerin üstüne açılır, yanında menü yoktur. */
export function useContentWidth(alone = false): { width: number; columns: boolean } {
  const { width: screen } = useWindowDimensions();
  const rail = useHasRail();
  const width = rail && !alone ? screen - RAIL_WIDTH : screen;
  return { width, columns: width >= COLUMNS_FROM };
}

/** Sekme çubuğunun ekranın altında kapladığı yer. Yan menüde altta çubuk yoktur. */
export function useTabInset(): number {
  return useHasRail() ? Spacing.two : BottomTabInset;
}

export function useOpensAsDialog(): boolean {
  return useWindowDimensions().width >= DIALOG_FROM;
}
