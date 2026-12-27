import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAccount } from '@/shared/account/account-provider';
import { usePreferences } from '@/shared/preferences/preferences-provider';
import { Spacing } from '@/shared/theme/theme';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { ThemedText } from '@/shared/ui/themed-text';

import { syncText } from './sync-text';

/** Kimin girdiği, kayıtların hesaba ulaşıp ulaşmadığı, çıkış ve hesabı silme. */
export function AccountCard() {
  const { available, email, sync, openWelcome, signOut, deleteAccount } = useAccount();
  const { update } = usePreferences();
  const [asking, setAsking] = useState<'force' | 'delete' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!available) return null;

  if (email === null) {
    return (
      <Card style={styles.card}>
        <ThemedText type="heading">Köyünü hesabına bağla</ThemedText>
        <ThemedText>
          Hesap açarsan kayıtların her cihazında aynı olur; telefonun kaybolsa da köyün geri gelir. Buradaki
          kayıtların hesabına taşınır.
        </ThemedText>
        <ActionButton label="Hesap aç ya da giriş yap" icon="profile" primary onPress={openWelcome} />
      </Card>
    );
  }

  const run = async (action: () => ReturnType<typeof signOut>, onFailure?: 'force') => {
    setBusy(true);
    setFailure(null);
    const result = await action();
    // Başarılı olunca giriş ekranı açılır, bu kart ekrandan kalkar.
    if (!result.ok) {
      setFailure(result.text);
      setAsking(onFailure ?? null);
      setBusy(false);
    }
  };
  const removeAccount = () =>
    run(async () => {
      // Kişisel mail adresi de kapanır; sahipsiz adres mail almaya devam etmesin.
      await update({ mailbox: null });
      return deleteAccount();
    });

  return (
    <Card style={styles.card}>
      <ThemedText type="heading">Hesabın</ThemedText>
      <View>
        <ThemedText type="smallBold" numberOfLines={1}>
          {email}
        </ThemedText>
        <View style={styles.status}>
          <Icon
            name={sync.state === 'failed' ? 'close' : 'cloud'}
            size={18}
            themeColor={sync.state === 'failed' ? 'warning' : 'good'}
          />
          <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite" style={styles.fill}>
            {syncText(sync)}
          </ThemedText>
        </View>
      </View>
      {failure && <ThemedText themeColor="danger">{`⚠ ${failure}`}</ThemedText>}
      {asking === 'delete' ? (
        <>
          <ThemedText accessibilityLiveRegion="polite">
            Hesabın ve içindeki bütün kayıtlar her yerden silinsin mi? Bu işlem geri alınamaz.
          </ThemedText>
          <View style={styles.buttons}>
            <ActionButton label="Vazgeç" disabled={busy} onPress={() => setAsking(null)} />
            <ActionButton label="Evet, hesabımı sil" danger disabled={busy} onPress={removeAccount} />
          </View>
        </>
      ) : (
        <View style={styles.buttons}>
          <ActionButton
            label={busy ? 'Bekle…' : asking === 'force' ? 'Yine de çık' : 'Çıkış yap'}
            danger={asking === 'force'}
            disabled={busy}
            onPress={() => run(() => signOut(asking === 'force'), 'force')}
          />
          <ActionButton
            label="Hesabımı sil"
            icon="remove"
            disabled={busy}
            onPress={() => {
              setFailure(null);
              setAsking('delete');
            }}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  fill: {
    flex: 1,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
