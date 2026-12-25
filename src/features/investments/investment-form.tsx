import { useState } from 'react';

import { pilePictures } from '@/assets/images/places/manifest';
import { useFinance } from '@/shared/finance/finance-provider';
import { today } from '@/shared/format/date';
import { newId } from '@/shared/format/id';
import type { Investment } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField, DateField, TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';

import { initialValues, readForm, type FormErrors, type FormValues } from './form-values';
import { kindLabels } from './kind-info';
import { KIND_ORDER } from './treasure';

const kindOptions = KIND_ORDER.map((value) => ({
  value,
  label: kindLabels[value],
  picture: pilePictures[value],
}));

interface InvestmentFormProps {
  /** Düzenlenecek yatırım. Yeni yatırım eklerken `null`. */
  investment: Investment | null;
  onClose: () => void;
}

export function InvestmentForm({ investment, onClose }: InvestmentFormProps) {
  const { balances, save, remove } = useFinance();
  // Kimlik form açılırken belirlenir; Kaydet'e iki kez basılsa da tek kayıt oluşur.
  const [id] = useState(() => investment?.id ?? newId('inv'));
  const [values, setValues] = useState(() => initialValues(investment, today()));
  const [errors, setErrors] = useState<FormErrors>({});

  const change =
    <K extends keyof FormValues>(field: K) =>
    (value: FormValues[K]) => {
      setValues((current) => ({ ...current, [field]: value }));
      setErrors((current) => ({ ...current, [field]: undefined }));
    };

  const submit = async () => {
    const result = readForm(values, today());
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
      <TextField
        label="Ad"
        placeholder="Örneğin gram altın"
        maxLength={40}
        value={values.name}
        onChangeText={change('name')}
        error={errors.name}
      />
      <ChipPicker label="Tür" options={kindOptions} selected={values.kind} onSelect={change('kind')} />
      <AmountField
        label="Ödenen tutar (TL)"
        placeholder="Örneğin 12.000"
        value={values.cost}
        onChangeText={change('cost')}
        error={errors.cost}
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
      <AmountField
        label="Bugünkü değer (TL)"
        placeholder="Örneğin 13.500"
        value={values.currentValue}
        onChangeText={change('currentValue')}
        error={errors.currentValue}
        hint="Bu değeri sen girersin, piyasadan otomatik gelmez."
      />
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
