import type { DateString, Investment, InvestmentKind } from '@/shared/types';

import { formatDate, readPastDate } from '@/shared/format/date';
import { readAmount, toAmountInput } from '@/shared/format/money';

/** Formdaki alanlar, kullanıcının yazdığı haliyle. */
export interface FormValues {
  name: string;
  kind: InvestmentKind;
  cost: string;
  currentValue: string;
  /** Boşsa varlık uygulamadan önce alınmıştır, hiçbir hesabı etkilemez. */
  accountId: string;
  purchasedAt: string;
}

export type FormErrors = Partial<Record<keyof FormValues, string>>;

export type FormResult =
  | { ok: true; investment: Omit<Investment, 'id'> }
  | { ok: false; errors: FormErrors };

export function initialValues(investment: Investment | null, today: DateString): FormValues {
  if (!investment) {
    return {
      name: '',
      kind: 'gold',
      cost: '',
      currentValue: '',
      accountId: '',
      purchasedAt: formatDate(today),
    };
  }
  return {
    name: investment.name,
    kind: investment.kind,
    cost: toAmountInput(investment.costKurus),
    currentValue: toAmountInput(investment.currentValueKurus),
    accountId: investment.accountId ?? '',
    purchasedAt: formatDate(investment.purchasedAt),
  };
}

/** Formu denetler. Hata yoksa kaydedilecek yatırımı döner. */
export function readForm(values: FormValues, today: DateString): FormResult {
  const name = values.name.trim();
  const cost = readAmount(values.cost);
  // Değeri sıfıra inmiş yatırım da kaydedilebilir.
  const currentValue = readAmount(values.currentValue, { allowZero: true });
  const purchased = readPastDate(values.purchasedAt, today);

  if (name === '' || cost.kurus === null || currentValue.kurus === null || purchased.date === null) {
    const errors: FormErrors = {};
    if (name === '') errors.name = 'Yatırımına bir ad ver.';
    if (cost.error !== undefined) errors.cost = cost.error;
    if (currentValue.error !== undefined) errors.currentValue = currentValue.error;
    if (purchased.error !== undefined) errors.purchasedAt = purchased.error;
    return { ok: false, errors };
  }
  return {
    ok: true,
    investment: {
      name,
      kind: values.kind,
      costKurus: cost.kurus,
      currentValueKurus: currentValue.kurus,
      ...(values.accountId !== '' && { accountId: values.accountId }),
      purchasedAt: purchased.date,
    },
  };
}
