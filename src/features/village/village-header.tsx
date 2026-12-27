import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { dragonFace } from '@/assets/images/places/manifest';
import { addPeriods, daysBetween, periodStart } from '@/engine';
import { AvatarButton } from '@/shared/avatar/avatar-button';
import { useFinance } from '@/shared/finance/finance-provider';
import { formatPeriod } from '@/shared/format/date';
import { Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';
import type { Kurus, PeriodKey } from '@/shared/types';
import { Card } from '@/shared/ui/card';
import { CountUp } from '@/shared/ui/count-up';
import { Icon } from '@/shared/ui/icon';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

interface VillageHeaderProps {
  villageName: string;
  /** Hedeflere ayrılmamış para. */
  freeKurus: Kurus;
  /** Ejderhanın sözü. */
  message: string;
  period: PeriodKey;
  startDay: number;
  list: boolean;
  /** Harita yoksa düğme de yoktur. */
  onToggle?: () => void;
}

export function VillageHeader({
  villageName,
  freeKurus,
  message,
  period,
  startDay,
  list,
  onToggle,
}: VillageHeaderProps) {
  const theme = useTheme();
  const router = useRouter();
  const { today } = useFinance();
  const daysLeft = daysBetween(today, periodStart(addPeriods(period, 1), startDay));

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <ThemedView type="sky" style={[styles.face, { borderColor: theme.gold }]}>
          <Image source={dragonFace} accessible={false} style={styles.fill} />
        </ThemedView>
        <View style={styles.money}>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {`${villageName} · Serbest para`}
          </ThemedText>
          <CountUp type="heading" kurus={freeKurus} style={styles.amount} />
        </View>
        {/* Haritada düğme kartın altında durur; listede orası satırları kapatır. */}
        {list && <AvatarButton />}
        {onToggle && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={list ? 'Köyü göster' : 'Liste olarak göster'}
            onPress={onToggle}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundSelected" style={styles.toggle}>
              <Icon name={list ? 'village' : 'list'} size={22} />
            </ThemedView>
          </Pressable>
        )}
      </View>
      <ThemedText type="small" accessibilityLiveRegion="polite">
        <ThemedText type="smallBold" themeColor="primary">
          Ejderha:{' '}
        </ThemedText>
        {message}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Geçmiş dönemleri açar"
        onPress={() => router.navigate('/history')}
        style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="background" style={styles.period}>
          <Icon name="calendar" size={18} themeColor="primary" />
          <ThemedText type="smallBold" numberOfLines={1} style={styles.periodName}>
            {formatPeriod(period, startDay)}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {daysLeft === 1 ? 'son gün' : `${daysLeft} gün kaldı`}
          </ThemedText>
          <Icon name="next" size={18} themeColor="textSecondary" />
        </ThemedView>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: Spacing.two + Spacing.one,
    boxShadow: '0 4px 14px rgba(8, 32, 52, 0.18)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
  },
  face: {
    width: 50,
    height: 50,
    borderWidth: 3,
    borderRadius: 25,
    overflow: 'hidden',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  money: {
    flex: 1,
  },
  amount: {
    fontSize: 24,
    lineHeight: 30,
  },
  toggle: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  period: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two + Spacing.one,
    borderRadius: 12,
  },
  periodName: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
