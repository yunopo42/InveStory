import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { pilePictures, type Picture } from '@/assets/images/places/manifest';
import type { AccountBalance } from '@/engine';
import { accountKindLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { formatTl } from '@/shared/format/money';
import { Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';
import type { Account, AccountKind } from '@/shared/types';
import { Icon } from '@/shared/ui/icon';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

interface AccountListProps {
  balances: readonly AccountBalance[];
  onSelect: (account: Account) => void;
  onAdd: () => void;
}

export function AccountList({ balances, onSelect, onAdd }: AccountListProps) {
  const theme = useTheme();
  const { village } = useFinance();
  const pictures: Record<AccountKind, Picture> = {
    cash: pilePictures.currency,
    bank: buildingPicture('bank', village),
    savings: pilePictures.other,
    investment: pilePictures.stock,
    card: buildingPicture('post', village),
  };

  return (
    <View style={styles.grid}>
      {balances.map(({ account, balanceKurus }) => {
        // Kartın eksi bakiyesi beklenen bir borçtur, uyarı gibi görünmez.
        const debt = account.kind === 'card' && balanceKurus < 0;
        // Artıda görünen kartın çoğunlukla ödemesi kayıtlı, harcamaları değildir.
        const unread = account.kind === 'card' && balanceKurus > 0;
        const label = debt ? 'Kart borcu' : unread ? 'Ekstresi eksik olabilir' : accountKindLabels[account.kind];
        const amount = formatTl(debt ? -balanceKurus : balanceKurus);
        return (
          <Pressable
            key={account.id}
            accessibilityRole="button"
            accessibilityLabel={`${account.name}, ${label}, ${amount}`}
            accessibilityHint="Hesabı düzenler"
            onPress={() => onSelect(account)}
            style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>
            <ThemedView type="backgroundElement" style={[styles.tile, { borderColor: theme.border }]}>
              <Image source={pictures[account.kind].source} accessible={false} style={styles.picture} />
              <ThemedText type="smallBold" numberOfLines={1} style={styles.name}>
                {account.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {label}
              </ThemedText>
              <ThemedText type="heading" themeColor={balanceKurus < 0 && !debt ? 'danger' : 'text'}>
                {amount}
              </ThemedText>
            </ThemedView>
          </Pressable>
        );
      })}
      <Pressable
        accessibilityRole="button"
        onPress={onAdd}
        style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>
        <View style={[styles.tile, styles.add, { borderColor: theme.textSecondary }]}>
          <Icon name="add" size={28} themeColor="textSecondary" />
          <ThemedText type="smallBold" themeColor="textSecondary">
            Hesap ekle
          </ThemedText>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two + Spacing.one,
  },
  cell: {
    flexGrow: 1,
    flexBasis: '44%',
    minWidth: 150,
  },
  tile: {
    flexGrow: 1,
    minHeight: 132,
    justifyContent: 'flex-end',
    padding: Spacing.three,
    borderWidth: 1,
    borderBottomWidth: 4,
    borderRadius: Radius.large,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  picture: {
    position: 'absolute',
    top: -4,
    right: 2,
    width: 78,
    height: 78,
  },
  name: {
    // Uzun ad resmin altına girmesin diye satırı resmin altında başlar.
    marginTop: 52,
  },
  add: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    borderWidth: 2,
    borderBottomWidth: 2,
    borderStyle: 'dashed',
  },
  pressed: {
    opacity: 0.6,
  },
});
