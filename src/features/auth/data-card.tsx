import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useFinance } from '@/shared/finance/finance-provider';
import { formatDate } from '@/shared/format/date';
import { usePreferences } from '@/shared/preferences/preferences-provider';
import { emptySnapshot, readBackup, writeBackup, type Backup } from '@/shared/storage/backup';
import { Spacing } from '@/shared/theme/theme';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { successFeedback } from '@/shared/ui/haptics';
import { ThemedText } from '@/shared/ui/themed-text';

import { pickBackupFile, saveBackupFile } from './backup-file';

/** Onay bekleyen, geri alınamayan işlem. */
type Pending = { kind: 'restore'; backup: Backup } | { kind: 'erase' };

interface Message {
  text: string;
  failed?: boolean;
}

/** Kayıtların nerede durduğu, yedekleme, geri yükleme ve hepsini silme. */
export function DataCard() {
  const { today, records, village, replaceAll } = useFinance();
  const { preferences, update } = usePreferences();
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<Message | null>, failure: string) => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      setMessage(result);
      if (result && !result.failed) successFeedback();
    } catch {
      setMessage({ text: failure, failed: true });
    }
    setBusy(false);
  };

  const save = () =>
    run(async () => {
      if (!records) return null;
      const content = writeBackup({
        createdAt: new Date().toISOString(),
        villageName: preferences?.villageName ?? '',
        snapshot: { ...records, village },
      });
      await saveBackupFile(`dragons-haven-${today}.json`, content);
      return { text: 'Yedek dosyası hazırlandı. Güvendiğin bir yerde sakla.' };
    }, 'Yedek alınamadı. Tekrar dene.');

  const choose = () =>
    run(async () => {
      const content = await pickBackupFile();
      if (content === null) return null;
      const { backup, error } = readBackup(content);
      if (!backup) return { text: `${error} Kayıtların değişmedi.`, failed: true };
      setPending({ kind: 'restore', backup });
      return null;
    }, 'Dosya açılamadı. Kayıtların değişmedi.');

  const confirm = () =>
    run(async () => {
      if (!pending) return null;
      const restoring = pending.kind === 'restore';
      await replaceAll(restoring ? pending.backup.snapshot : emptySnapshot);
      await update(
        restoring
          ? { villageName: pending.backup.villageName }
          : { villageName: '', tourDone: false }
      );
      setPending(null);
      return { text: restoring ? 'Yedek yüklendi, köyün geri geldi.' : 'Bütün kayıtlar silindi.' };
    }, 'İşlem tamamlanamadı. Tekrar dene.');

  return (
    <Card style={styles.card}>
      <ThemedText type="heading">Verilerin</ThemedText>
      <ThemedText>
        Kayıtların yalnızca bu cihazda durur, hiçbir yere gönderilmez. Uygulamayı silersen kayıtlar da
        silinir; arada bir yedek al.
      </ThemedText>
      {pending ? (
        <>
          <ThemedText accessibilityLiveRegion="polite">{question(pending)}</ThemedText>
          <View style={styles.buttons}>
            <ActionButton label="Vazgeç" disabled={busy} onPress={() => setPending(null)} />
            <ActionButton
              label={pending.kind === 'restore' ? 'Yedeği yükle' : 'Evet, hepsini sil'}
              danger={pending.kind === 'erase'}
              primary
              disabled={busy}
              onPress={confirm}
            />
          </View>
        </>
      ) : (
        <>
          <View style={styles.buttons}>
            <ActionButton label="Yedek al" icon="save" disabled={busy} onPress={save} />
            <ActionButton label="Yedek yükle" icon="open" disabled={busy} onPress={choose} />
          </View>
          <ActionButton
            label="Bütün kayıtları sil"
            icon="remove"
            disabled={busy}
            onPress={() => {
              setMessage(null);
              setPending({ kind: 'erase' });
            }}
          />
        </>
      )}
      {message && (
        <ThemedText themeColor={message.failed ? 'danger' : 'good'} accessibilityLiveRegion="polite">
          {message.text}
        </ThemedText>
      )}
    </Card>
  );
}

function question(pending: Pending): string {
  if (pending.kind === 'erase') {
    return 'Hesapların, işlemlerin, bütçelerin, yatırımların, hedeflerin ve binalarının seviyesi silinsin mi? Bu işlem geri alınamaz.';
  }
  const { createdAt, snapshot } = pending.backup;
  const { transactions, investments, goals } = snapshot;
  return `${formatDate(createdAt.slice(0, 10))} tarihli yedekte ${transactions.length} işlem, ${investments.length} yatırım ve ${goals.length} hedef var. Yüklersen bu cihazdaki kayıtların yerine geçer; şimdiki kayıtlar silinir.`;
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
