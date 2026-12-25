import type {
  CurrencyCode,
  DateString,
  ExchangeRate,
  ExchangeRates,
  Investment,
  InvestmentKind,
  Kurus,
} from '@/shared/types';

import { currencyValue } from '@/shared/finance/currency-value';
import { formatDate, readPastDate } from '@/shared/format/date';
import { parseTl, readAmount, toAmountInput } from '@/shared/format/money';

/** Bir milyar birim. Altında kalan miktarın TL karşılığı güvenli tam sayı sınırında kalır. */
const MAX_AMOUNT_CENTS = 100_000_000_000;

/** Formdaki alanlar, kullanıcının yazdığı haliyle. */
export interface FormValues {
  name: string;
  kind: InvestmentKind;
  /** Yalnızca dövizde sorulur. Boşsa kuru çekilmeyen başka bir para birimidir. */
  currency: CurrencyCode | '';
  /** Döviz miktarı, para birimi seçiliyse. */
  currencyAmount: string;
  cost: string;
  /** Kur varken kullanılmaz, değer hesaplanır. */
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
      currency: 'USD',
      currencyAmount: '',
      cost: '',
      currentValue: '',
      accountId: '',
      purchasedAt: formatDate(today),
    };
  }
  const { kind, currencyAmountCents } = investment;
  return {
    name: investment.name,
    kind,
    // Para birimi yazılmamış eski döviz kaydı elle girilen değeriyle açılır.
    currency: kind === 'currency' ? (investment.currency ?? '') : 'USD',
    currencyAmount: currencyAmountCents === undefined ? '' : toAmountInput(currencyAmountCents),
    cost: toAmountInput(investment.costKurus),
    currentValue: toAmountInput(investment.currentValueKurus),
    accountId: investment.accountId ?? '',
    purchasedAt: formatDate(investment.purchasedAt),
  };
}

/** Formdaki döviz. Tür döviz değilse ya da para biriminin kuru çekilmiyorsa `null`. */
export interface FormCurrency {
  code: CurrencyCode;
  /** Yazılan miktar okunamıyorsa `null`. */
  amountCents: number | null;
  rate: ExchangeRate | undefined;
  /** Kurla hesaplanan bugünkü değer. Kur ya da miktar yoksa `null`. */
  valueKurus: Kurus | null;
}

export function readCurrency(values: FormValues, rates: ExchangeRates): FormCurrency | null {
  const { kind, currency: code } = values;
  if (kind !== 'currency' || code === '') return null;

  // Miktar TL tutarıyla aynı biçimde yazılır ve yüzde bir birime çevrilir.
  const typed = parseTl(values.currencyAmount);
  const amountCents = typed && typed < MAX_AMOUNT_CENTS ? typed : null;
  const rate = rates[code];
  const valueKurus = amountCents && rate ? currencyValue(amountCents, rate) : null;
  return { code, amountCents, rate, valueKurus };
}

/** Formu denetler. Hata yoksa kaydedilecek yatırımı döner. */
export function readForm(values: FormValues, today: DateString, rates: ExchangeRates): FormResult {
  const name = values.name.trim();
  const cost = readAmount(values.cost);
  const currency = readCurrency(values, rates);
  // Kur yoksa değeri kullanıcı girer. Değeri sıfıra inmiş yatırım da kaydedilebilir.
  const typedValue = currency?.rate ? null : readAmount(values.currentValue, { allowZero: true });
  const currentValueKurus = typedValue ? typedValue.kurus : (currency?.valueKurus ?? null);
  const purchased = readPastDate(values.purchasedAt, today);

  if (
    name === '' ||
    cost.kurus === null ||
    currency?.amountCents === null ||
    currentValueKurus === null ||
    purchased.date === null
  ) {
    const errors: FormErrors = {};
    if (name === '') errors.name = 'Yatırımına bir ad ver.';
    if (cost.error !== undefined) errors.cost = cost.error;
    if (currency?.amountCents === null) {
      errors.currencyAmount = 'Miktarı sıfırdan büyük bir rakamla yaz, örneğin 100 ya da 100,50.';
    }
    if (typedValue?.error !== undefined) errors.currentValue = typedValue.error;
    if (purchased.error !== undefined) errors.purchasedAt = purchased.error;
    return { ok: false, errors };
  }
  return {
    ok: true,
    investment: {
      name,
      kind: values.kind,
      costKurus: cost.kurus,
      currentValueKurus,
      ...(currency && { currency: currency.code, currencyAmountCents: currency.amountCents }),
      ...(values.accountId !== '' && { accountId: values.accountId }),
      purchasedAt: purchased.date,
    },
  };
}
