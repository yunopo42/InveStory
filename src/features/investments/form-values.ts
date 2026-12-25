import type { DateString, Investment, InvestmentKind } from '@/shared/types';

import { formatDate, parseDate } from './date';
import { parseTl, toAmountInput } from './money';

/** Formdaki alanlar, kullanıcının yazdığı haliyle. */
export interface FormValues {
  name: string;
  kind: InvestmentKind;
  cost: string;
  currentValue: string;
  purchasedAt: string;
}

export type FormErrors = Partial<Record<keyof FormValues, string>>;

export type FormResult =
  | { ok: true; investment: Omit<Investment, 'id'> }
  | { ok: false; errors: FormErrors };

export function initialValues(investment: Investment | null, today: DateString): FormValues {
  if (!investment) {
    return { name: '', kind: 'gold', cost: '', currentValue: '', purchasedAt: formatDate(today) };
  }
  return {
    name: investment.name,
    kind: investment.kind,
    cost: toAmountInput(investment.costKurus),
    currentValue: toAmountInput(investment.currentValueKurus),
    purchasedAt: formatDate(investment.purchasedAt),
  };
}

const AMOUNT_ERROR = 'Tutarı rakamla yaz, örneğin 1.250,50.';

/** Formu denetler. Hata yoksa kaydedilecek yatırımı döner. */
export function readForm(values: FormValues, today: DateString): FormResult {
  const errors: FormErrors = {};
  const name = values.name.trim();
  const costKurus = parseTl(values.cost);
  const currentValueKurus = parseTl(values.currentValue);
  const purchasedAt = parseDate(values.purchasedAt);

  if (name === '') errors.name = 'Yatırımına bir ad ver.';
  if (costKurus === null) errors.cost = AMOUNT_ERROR;
  else if (costKurus === 0) errors.cost = 'Ödenen tutar sıfırdan büyük olmalı.';
  if (currentValueKurus === null) errors.currentValue = AMOUNT_ERROR;
  if (purchasedAt === null) errors.purchasedAt = 'Tarihi gün.ay.yıl olarak yaz, örneğin 15.06.2026.';
  else if (purchasedAt > today) errors.purchasedAt = 'Alış tarihi gelecekte olamaz.';

  if (
    costKurus === null ||
    currentValueKurus === null ||
    purchasedAt === null ||
    Object.keys(errors).length > 0
  ) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    investment: { name, kind: values.kind, costKurus, currentValueKurus, purchasedAt },
  };
}
