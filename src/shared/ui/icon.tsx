import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import type { ThemeColor } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';

type IconNames = Extract<SymbolViewProps['name'], object>;

const icons = {
  village: { ios: 'house.fill', android: 'cottage', web: 'cottage' },
  wallet: { ios: 'creditcard.fill', android: 'account_balance_wallet', web: 'account_balance_wallet' },
  investments: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up', web: 'trending_up' },
  goals: { ios: 'flag.fill', android: 'flag', web: 'flag' },
  profile: { ios: 'person.fill', android: 'person', web: 'person' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  income: { ios: 'arrow.down.left', android: 'south_west', web: 'south_west' },
  expense: { ios: 'arrow.up.right', android: 'north_east', web: 'north_east' },
  transfer: { ios: 'arrow.left.arrow.right', android: 'sync_alt', web: 'sync_alt' },
  saving: { ios: 'archivebox.fill', android: 'savings', web: 'savings' },
  previous: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  next: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  list: { ios: 'list.bullet', android: 'format_list_bulleted', web: 'format_list_bulleted' },
  cloud: { ios: 'cloud.fill', android: 'cloud', web: 'cloud' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  save: { ios: 'square.and.arrow.down', android: 'download', web: 'download' },
  open: { ios: 'folder', android: 'folder_open', web: 'folder_open' },
  remove: { ios: 'trash', android: 'delete', web: 'delete' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  lock: { ios: 'lock.fill', android: 'lock', web: 'lock' },
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  history: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  mail: { ios: 'envelope.fill', android: 'mail', web: 'mail' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
} satisfies Record<string, IconNames>;

export type IconName = keyof typeof icons;

interface IconProps {
  name: IconName;
  size?: number;
  themeColor?: ThemeColor;
}

/** Yanında her zaman yazı ya da erişilebilir etiket bulunmalı, ikon tek başına okunmaz. */
export function Icon({ name, size = 24, themeColor = 'text' }: IconProps) {
  const theme = useTheme();

  return (
    <SymbolView
      name={icons[name]}
      size={size}
      tintColor={theme[themeColor]}
      style={{ width: size, height: size }}
    />
  );
}
