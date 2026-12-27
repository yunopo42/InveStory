import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { DEFAULT_ACCOUNT_ID } from '@/engine';
import { useFinance } from '@/shared/finance/finance-provider';
import { readAmount } from '@/shared/format/money';
import { usePreferences } from '@/shared/preferences/preferences-provider';
import { VILLAGE_NAME_LIMIT } from '@/shared/storage/backup';
import { Spacing } from '@/shared/theme/theme';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { AmountField, TextField } from '@/shared/ui/form-field';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { tourSteps } from './tour-steps';

interface TourCardProps {
  step: number;
  onStep: (step: number) => void;
  onFinish: () => void;
}

export function TourCard({ step, onStep, onFinish }: TourCardProps) {
  const current = tourSteps[step];

  return (
    <Animated.View key={step} entering={FadeInDown.duration(280)}>
      <Card style={styles.card} accessibilityLiveRegion="polite">
        {current ? (
          <>
            <ThemedText type="heading" accessibilityRole="header">
              {current.title}
            </ThemedText>
            <ThemedText>{current.text}</ThemedText>
            <Dots step={step} />
            <View style={styles.buttons}>
              <ActionButton label="Tanıtımı geç" onPress={onFinish} />
              <ActionButton label="Devam" primary onPress={() => onStep(step + 1)} />
            </View>
          </>
        ) : (
          <Setup onFinish={onFinish} />
        )}
      </Card>
    </Animated.View>
  );
}

/** Son adım: köyün adı ve ilk hesabın içindeki para. İkisi de boş bırakılabilir. */
function Setup({ onFinish }: { onFinish: () => void }) {
  const { today, balances, save } = useFinance();
  const { preferences, update } = usePreferences();
  const [name, setName] = useState(preferences?.villageName ?? '');
  const [money, setMoney] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const account = balances.find((item) => item.account.id === DEFAULT_ACCOUNT_ID)?.account;
  // Para daha önce yazıldıysa tanıtımı yeniden izlemek onu değiştirmesin.
  const asksMoney = account !== undefined && balances.length === 1 && balances[0].balanceKurus === 0;

  const start = async () => {
    const amount = money.trim() === '' ? null : readAmount(money, { allowZero: true });
    if (amount?.error) {
      setError(amount.error);
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      if (asksMoney && amount && amount.kurus !== null) {
        // Yazılan para bugünün parasıdır; sonradan okutulan eski ekstre onu yeniden azaltmasın.
        await save('accounts', { ...account, openingBalanceKurus: amount.kurus, openingDate: today });
      }
      await update({ villageName: name.trim() });
      onFinish();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <>
      <ThemedText type="heading" accessibilityRole="header">
        Köyünü kuralım
      </ThemedText>
      <TextField
        label="Köyünün adı"
        placeholder="Örneğin Ejder Vadisi"
        maxLength={VILLAGE_NAME_LIMIT}
        value={name}
        onChangeText={setName}
      />
      {asksMoney && (
        <AmountField
          label="Hesabında şu an ne kadar para var? (TL)"
          placeholder="Örneğin 12.500"
          hint="Boş bırakabilirsin, sonra Cüzdan'dan yazarsın."
          value={money}
          onChangeText={(value) => {
            setMoney(value);
            setError(undefined);
          }}
          error={error}
        />
      )}
      {failed && <ThemedText themeColor="danger">Kaydedilemedi. Tekrar dene.</ThemedText>}
      <Dots step={tourSteps.length} />
      <ActionButton label="Devam" primary disabled={busy} onPress={start} />
    </>
  );
}

function Dots({ step }: { step: number }) {
  const count = tourSteps.length + 1;

  return (
    <View accessible accessibilityLabel={`Adım ${step + 1}, toplam ${count}`} style={styles.dots}>
      {Array.from({ length: count }, (_, index) => (
        <ThemedView
          key={index}
          type={index === step ? 'primary' : 'backgroundSelected'}
          style={[styles.dot, index === step && styles.current]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two + Spacing.one,
    boxShadow: '0 6px 20px rgba(8, 32, 52, 0.25)',
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.one + Spacing.half,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  current: {
    width: 22,
  },
});
