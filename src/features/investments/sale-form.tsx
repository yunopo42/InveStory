import { useState } from 'react';

import { pilePictures } from '@/assets/images/places/manifest';
import { saleProfit, sellInvestment } from '@/engine';
import { AccountPicker } from '@/shared/entry/account-picker';
import { useFinance } from '@/shared/finance/finance-provider';
import { emitVillageEvent } from '@/shared/finance/village-events';
import { formatDate } from '@/shared/format/date';
import { newId } from '@/shared/format/id';
import { formatTl, toAmountInput } from '@/shared/format/money';
import type { Investment } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, DateField, TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

import { holding, readSale, readShare, shareValue, type SaleErrors, type SaleValues } from './sale-values';

const partOptions = [
  { value: 'all', label: 'Tamamını' },
  { value: 'some', label: 'Bir kısmını' },
] as const;

export function SaleForm({ investment, onClose }: { investment: Investment; onClose: () => void }) {
  const { today, balances, replace } = useFinance();
  const [id] = useState(() => newId('sale'));
  const [values, setValues] = useState<SaleValues>(() => ({
    part: 'all',
    quantity: '',
    proceeds: toAmountInput(investment.currentValueKurus),
    accountId: investment.accountId ?? balances[0].account.id,
    soldOn: formatDate(today),
  }));
  /** Kullanıcı tutarı yazdıysa miktar değişince üstüne yazılmaz. */
  const [typed, setTyped] = useState(false);
  const [errors, setErrors] = useState<SaleErrors>({});
  const { total, unit } = holding(investment);

  const change = (next: Partial<SaleValues>) => {
    const merged = { ...values, ...next };
    const share = readShare(investment, merged);
    if (!typed && !('proceeds' in next)) {
      merged.proceeds = share ? toAmountInput(shareValue(investment, share)) : '';
    }
    setValues(merged);
    setErrors({});
  };

  const result = readSale(investment, values, today);
  const profitKurus = result.ok
    ? saleProfit(sellInvestment(investment, result.sale.share, { id, ...result.sale }).sale)
    : null;

  const submit = async () => {
    if (!result.ok) {
      setErrors(result.errors);
      return false;
    }
    const { share, ...details } = result.sale;
    await replace((last) => {
      const current = last.investments.find((item) => item.id === investment.id);
      // Kaydet'e iki kez basılırsa aynı satış ikinci kez yapılmaz.
      if (!current || last.sales.some((item) => item.id === id)) return {};
      const { sale, left } = sellInvestment(current, share, { id, ...details });
      return {
        sales: [...last.sales, sale],
        investments: last.investments.flatMap((item) => (item !== current ? [item] : left ? [left] : [])),
      };
    });
    emitVillageEvent({ kind: 'transfer', building: 'bank', amountKurus: details.proceedsKurus });
    return true;
  };

  return (
    <FormSheet
      title={`${investment.name}: satış`}
      picture={pilePictures[investment.kind]}
      submitLabel="Satışı kaydet"
      onSubmit={submit}
      onClose={onClose}>
      <ThemedText type="small" themeColor="textSecondary">
        Burada bir şey satılmaz; bankanda ya da kuyumcuda yaptığın satışı köye işlersin.
      </ThemedText>
      <ChipPicker
        label="Ne kadarını sattın?"
        options={partOptions}
        selected={values.part}
        onSelect={(part) => change({ part })}
      />
      {values.part === 'some' && (
        <TextField
          label={unit === '%' ? 'Yüzde kaçı?' : 'Satılan miktar'}
          suffix={unit}
          keyboardType="decimal-pad"
          value={values.quantity}
          onChangeText={(quantity) => change({ quantity })}
          error={errors.quantity}
          hint={unit === '%' ? 'Yarısını sattıysan 50 yaz.' : `Elinde ${toAmountInput(total)} ${unit} var.`}
        />
      )}
      <AmountField
        main
        label="Eline geçen tutar (TL)"
        value={values.proceeds}
        onChangeText={(proceeds) => {
          setTyped(true);
          change({ proceeds });
        }}
        error={errors.proceeds}
      />
      {profitKurus !== null && (
        <ThemedText type="small" themeColor={profitKurus > 0 ? 'good' : 'textSecondary'} accessibilityLiveRegion="polite">
          {`${profitText(profitKurus)} Bu fark gelir ya da gider sayılmaz.`}
        </ThemedText>
      )}
      <AccountPicker
        label="Girdiği hesap"
        selected={values.accountId}
        onSelect={(accountId) => change({ accountId })}
      />
      <DateField
        label="Satış tarihi"
        value={values.soldOn}
        onChangeText={(soldOn) => change({ soldOn })}
        error={errors.soldOn}
        today={today}
      />
    </FormSheet>
  );
}

function profitText(profitKurus: number): string {
  if (profitKurus === 0) return 'Aldığın fiyata sattın.';
  return `${formatTl(Math.abs(profitKurus))} ${profitKurus > 0 ? 'kâr ettin.' : 'zarar ettin.'}`;
}
