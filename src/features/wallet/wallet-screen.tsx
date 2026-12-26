import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { pilePictures } from '@/assets/images/places/manifest';
import { useOpenEntry } from '@/shared/entry/entry-provider';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { formatTl } from '@/shared/format/money';
import { TargetCard } from '@/shared/plan/target-card';
import { Spacing } from '@/shared/theme/theme';
import type { Account } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Appear } from '@/shared/ui/appear';
import { Card } from '@/shared/ui/card';
import { CountUp } from '@/shared/ui/count-up';
import { LoadStatus } from '@/shared/ui/load-status';
import { SceneScreen } from '@/shared/ui/scene-screen';
import { ThemedText } from '@/shared/ui/themed-text';

import { AccountForm } from './account-form';
import { AccountList } from './account-list';
import { periodLedger } from './ledger';
import { LedgerList } from './ledger-list';
import { PeriodSummary } from './period-summary';

export function WalletScreen() {
  const { records, balances, summary, village, period: currentPeriod, startDay } = useFinance();
  const openEntry = useOpenEntry();
  /** `null` ise içinde bulunulan dönem; yenisi başlayınca ekran da onunla ilerler. */
  const [chosenPeriod, setChosenPeriod] = useState<string | null>(null);
  const [editing, setEditing] = useState<Account | 'new' | null>(null);

  if (!records || !summary) return <LoadStatus />;

  const period = chosenPeriod ?? currentPeriod;
  const days = periodLedger(records.transactions, records.transfers, period, startDay);

  return (
    <SceneScreen
      title="Cüzdan"
      hero={<CountUp type="hero" themeColor="onSky" kurus={summary.cashKurus} />}
      note={
        summary.allocatedKurus > 0
          ? `${formatTl(summary.allocatedKurus)} hedeflerine ayrılmış, ${formatTl(summary.freeKurus)} serbest.`
          : 'Hesaplarındaki toplam para.'
      }
      stage={[
        { picture: buildingPicture('bank', village), depth: 0.3, scale: 1.15 },
        { picture: pilePictures.gold, right: 1.85, depth: -0.9, scale: 0.36 },
        { picture: pilePictures.currency, right: -1.8, depth: -0.8, scale: 0.4 },
      ]}>
      <Appear order={0}>
        <TargetCard building="bank" />
      </Appear>
      <Appear order={1}>
        <AccountList balances={balances} onSelect={setEditing} onAdd={() => setEditing('new')} />
      </Appear>
      <Appear order={2}>
        <PeriodSummary
          transactions={records.transactions}
          period={period}
          latest={currentPeriod}
          onChange={setChosenPeriod}
        />
      </Appear>
      <Appear order={3}>
        {days.length === 0 ? (
          <Card>
            <ThemedText>Bu dönemde kayıt yok. İlk gelirini ya da giderini ekle, köyün canlansın.</ThemedText>
            <View style={styles.buttons}>
              <ActionButton label="Gelir ekle" onPress={() => openEntry({ kind: 'income' })} />
              <ActionButton label="Gider ekle" primary onPress={() => openEntry({ kind: 'expense' })} />
            </View>
          </Card>
        ) : (
          <View style={styles.days}>
            <LedgerList days={days} accounts={records.accounts} />
          </View>
        )}
      </Appear>

      {editing && (
        <AccountForm
          account={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </SceneScreen>
  );
}

const styles = StyleSheet.create({
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  days: {
    gap: Spacing.three,
  },
});
