import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAccount } from '@/shared/account/account-provider';
import { useFinance } from '@/shared/finance/finance-provider';
import { periodOf, periodStart } from '@/engine';
import { formatDate } from '@/shared/format/date';
import { defaultPreferences } from '@/shared/preferences/default-preferences';
import { usePreferences } from '@/shared/preferences/preferences-provider';
import { emptySnapshot, readBackup, writeBackup, type Backup } from '@/shared/storage/backup';
import { Spacing } from '@/shared/theme/theme';
import type { DateString, Preferences } from '@/shared/types';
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
  const { today, startDay, records, replace } = useFinance();
  const { email } = useAccount();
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
        periodStartDay: startDay,
        snapshot: records,
      });
      await saveBackupFile(`investory-${today}.json`, content);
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
      await replace(restoring ? pending.backup.snapshot : emptySnapshot);
      await update(restoring ? restoredPreferences(pending.backup, today) : defaultPreferences);
      setPending(null);
      return { text: restoring ? 'Yedek yüklendi, köyün geri geldi.' : 'Bütün kayıtlar silindi.' };
    }, 'İşlem tamamlanamadı. Tekrar dene.');

  return (
    <Card style={styles.card}>
      <ThemedText type="heading">Verilerin</ThemedText>
      <ThemedText>
        {email === null
          ? 'Kayıtların yalnızca bu cihazda durur, hiçbir yere gönderilmez. Uygulamayı silersen kayıtlar da silinir; hesap aç ya da arada bir yedek al.'
          : 'Kayıtların bu cihazda ve hesabında durur, yalnızca sen görürsün. İstersen ayrıca dosya olarak da saklayabilirsin.'}
      </ThemedText>
      {pending ? (
        <>
          <ThemedText accessibilityLiveRegion="polite">{question(pending, email !== null)}</ThemedText>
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

function restoredPreferences(
  { villageName, periodStartDay, snapshot }: Backup,
  today: DateString
): Partial<Preferences> {
  return {
    villageName,
    periodStartDay,
    // Eski yedekte hedef yoktur; dönem ve hedefler yeniden sorulur.
    planDone: snapshot.targets.length > 0,
    seenPeriodStart: periodStart(periodOf(today, periodStartDay), periodStartDay),
  };
}

function question(pending: Pending, inAccount: boolean): string {
  if (pending.kind === 'erase') {
    return `Hesapların, işlemlerin, bütçelerin, yatırımların ve hedeflerin ${inAccount ? 'hesabından ve bütün cihazlarından ' : ''}silinsin mi? Köyün baştan başlar. Bu işlem geri alınamaz.`;
  }
  const { createdAt, snapshot } = pending.backup;
  const { transactions, investments, goals } = snapshot;
  return `${formatDate(createdAt.slice(0, 10))} tarihli yedekte ${transactions.length} işlem, ${investments.length} yatırım ve ${goals.length} hedef var. Yüklersen ${inAccount ? 'hesabındaki' : 'bu cihazdaki'} kayıtların yerine geçer; şimdiki kayıtlar silinir.`;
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
