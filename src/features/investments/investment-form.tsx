import { useState } from 'react';

import { pilePictures } from '@/assets/images/places/manifest';
import { currencies, currencyLabels } from '@/shared/finance/categories';
import { formatCurrencyAmount, formatGrams } from '@/shared/finance/market-value';
import { useFinance } from '@/shared/finance/finance-provider';
import { today } from '@/shared/format/date';
import { newId } from '@/shared/format/id';
import { formatTl } from '@/shared/format/money';
import type { Investment } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, DateField, Field, TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

import {
  initialValues,
  readForm,
  readFormAmount,
  type FormErrors,
  type FormValues,
  type GoldType,
} from './form-values';
import { kindLabels } from './kind-info';
import { KIND_ORDER } from './treasure';

const kindOptions = KIND_ORDER.map((value) => ({
  value,
  label: kindLabels[value],
  picture: pilePictures[value],
}));

const goldOptions: { value: GoldType; label: string }[] = [
  { value: 'gram', label: 'Gram altın' },
  { value: 'other', label: 'Diğer altın' },
];

const currencyOptions = [
  ...currencies.map((value) => ({ value, label: `${currencyLabels[value]} (${value})` })),
  { value: '' as const, label: 'Diğer' },
];

interface InvestmentFormProps {
  /** Düzenlenecek yatırım. Yeni yatırım eklerken `null`. */
  investment: Investment | null;
  /** Kayıtlı yatırımda satış formunu açar. */
  onSell: () => void;
  onClose: () => void;
}

export function InvestmentForm({ investment, onSell, onClose }: InvestmentFormProps) {
  const { balances, prices, save, remove } = useFinance();
  // Kimlik form açılırken belirlenir; Kaydet'e iki kez basılsa da tek kayıt oluşur.
  const [id] = useState(() => investment?.id ?? newId('inv'));
  const [values, setValues] = useState(() => initialValues(investment, today()));
  const [errors, setErrors] = useState<FormErrors>({});

  const amount = readFormAmount(values, prices);
  const inGrams = amount?.field === 'goldGrams';

  const change =
    <K extends keyof FormValues>(field: K) =>
    (value: FormValues[K]) => {
      setValues((current) => ({ ...current, [field]: value }));
      setErrors((current) => ({ ...current, [field]: undefined }));
    };

  const submit = async () => {
    const result = readForm(values, today(), prices);
    if (!result.ok) {
      setErrors(result.errors);
      return false;
    }
    await save('investments', { id, ...result.investment });
    return true;
  };

  return (
    <FormSheet
      title={investment ? 'Yatırımı düzenle' : 'Yatırım ekle'}
      picture={pilePictures[values.kind]}
      onSubmit={submit}
      onClose={onClose}
      removal={
        investment
          ? {
              label: 'Yatırımı sil',
              question: `"${investment.name}" silinsin mi? Bu işlem geri alınamaz.`,
              onConfirm: () => remove('investments', investment.id),
            }
          : undefined
      }>
      {investment && <ActionButton label="Bunu sattım" onPress={onSell} />}
      <TextField
        label="Ad"
        placeholder="Örneğin gram altın"
        maxLength={40}
        value={values.name}
        onChangeText={change('name')}
        error={errors.name}
      />
      <ChipPicker label="Tür" options={kindOptions} selected={values.kind} onSelect={change('kind')} />
      {values.kind === 'gold' && (
        <ChipPicker
          label="Altın türü"
          options={goldOptions}
          selected={values.goldType}
          onSelect={change('goldType')}
        />
      )}
      {inGrams && (
        <TextField
          label="Kaç gram?"
          placeholder="Örneğin 2,5"
          suffix="gr"
          keyboardType="decimal-pad"
          value={values.goldGrams}
          onChangeText={change('goldGrams')}
          error={errors.goldGrams}
          hint={
            amount.hundredths === null
              ? undefined
              : `${formatGrams(amount.hundredths)} olarak kaydedilir.`
          }
        />
      )}
      {values.kind === 'currency' && (
        <ChipPicker
          label="Para birimi"
          options={currencyOptions}
          selected={values.currency}
          onSelect={change('currency')}
        />
      )}
      {amount && values.currency !== '' && !inGrams && (
        <TextField
          label={`Miktar (${values.currency})`}
          placeholder="Örneğin 100"
          keyboardType="decimal-pad"
          value={values.currencyAmount}
          onChangeText={change('currencyAmount')}
          error={errors.currencyAmount}
          hint={
            amount.hundredths === null
              ? undefined
              : `${formatCurrencyAmount(amount.hundredths, values.currency)} olarak kaydedilir.`
          }
        />
      )}
      <AmountField
        label={inGrams ? 'Ödenen toplam tutar (TL)' : 'Ödenen tutar (TL)'}
        placeholder="Örneğin 12.000"
        value={values.cost}
        onChangeText={change('cost')}
        error={errors.cost}
        hint={inGrams ? 'Gram değil, bu altına ödediğin para.' : undefined}
      />
      <ChipPicker
        label="Hangi hesaptan ödendi"
        options={[
          { value: '', label: 'Önceden almıştım' },
          ...balances.map(({ account }) => ({ value: account.id, label: account.name })),
        ]}
        selected={values.accountId}
        onSelect={change('accountId')}
        hint={
          values.accountId === ''
            ? 'Hesaplarındaki para değişmez.'
            : 'Ödenen tutar bu hesaptan düşülür.'
        }
      />
      {amount?.source ? (
        <Field label="Bugünkü değer" hint={amount.source}>
          <ThemedText type="heading" accessibilityLiveRegion="polite">
            {amount.valueKurus === null
              ? `${inGrams ? 'Gramı' : 'Miktarı'} yazınca hesaplanır`
              : formatTl(amount.valueKurus)}
          </ThemedText>
        </Field>
      ) : (
        <AmountField
          label="Bugünkü değer (TL)"
          placeholder="Örneğin 13.500"
          value={values.currentValue}
          onChangeText={change('currentValue')}
          error={errors.currentValue}
          hint={manualValueHint(values)}
        />
      )}
      <DateField
        label="Alış tarihi"
        value={values.purchasedAt}
        onChangeText={change('purchasedAt')}
        error={errors.purchasedAt}
        today={today()}
      />
    </FormSheet>
  );
}

/** Değer elle girilirken altında yazan açıklama. */
function manualValueHint({ kind, currency, goldType }: FormValues): string {
  if (kind === 'gold' && goldType === 'gram') {
    return 'Altın fiyatı henüz alınamadı. Değeri sen yaz, fiyat gelince kendiliğinden hesaplanır.';
  }
  if (kind === 'gold') return 'Çeyrek, bilezik gibi altınların değerini sen girersin.';
  if (kind !== 'currency') return 'Bu değeri sen girersin, piyasadan otomatik gelmez.';
  if (currency === '') return 'Bu para biriminin kuru çekilmez, değeri sen girersin.';
  return 'Kur henüz alınamadı. Değeri sen yaz, kur gelince kendiliğinden hesaplanır.';
}
