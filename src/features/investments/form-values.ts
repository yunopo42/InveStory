import type {
  CurrencyCode,
  DateString,
  Investment,
  InvestmentKind,
  Kurus,
  MarketPrices,
} from '@/shared/types';

import { goldSourceText, marketValue, rateSourceText } from '@/shared/finance/market-value';
import { formatDate, readPastDate } from '@/shared/format/date';
import { parseTl, readAmount, toAmountInput } from '@/shared/format/money';

/** Bir milyar birim. Altında kalan miktarın TL karşılığı güvenli tam sayı sınırında kalır. */
const MAX_HUNDREDTHS = 100_000_000_000;

/** `other`: çeyrek, bilezik gibi değeri elle girilen altın. */
export type GoldType = 'gram' | 'other';

/** Formdaki alanlar, kullanıcının yazdığı haliyle. */
export interface FormValues {
  name: string;
  kind: InvestmentKind;
  /** Yalnızca altında sorulur. */
  goldType: GoldType;
  /** Gram altının gramı. */
  goldGrams: string;
  /** Yalnızca dövizde sorulur. Boşsa kuru çekilmeyen başka bir para birimidir. */
  currency: CurrencyCode | '';
  /** Döviz miktarı, para birimi seçiliyse. */
  currencyAmount: string;
  cost: string;
  /** Kur ya da altın fiyatı varken kullanılmaz, değer hesaplanır. */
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
      goldType: 'gram',
      goldGrams: '',
      currency: 'USD',
      currencyAmount: '',
      cost: '',
      currentValue: '',
      accountId: '',
      purchasedAt: formatDate(today),
    };
  }
  const { kind, currencyAmountCents, goldCentigrams } = investment;
  return {
    name: investment.name,
    kind,
    // Gramı yazılmamış eski altın kaydının kaç gram olduğu bilinemez, elle girilen değeriyle açılır.
    goldType: kind === 'gold' && goldCentigrams === undefined ? 'other' : 'gram',
    goldGrams: goldCentigrams === undefined ? '' : toAmountInput(goldCentigrams),
    // Para birimi yazılmamış eski döviz kaydı elle girilen değeriyle açılır.
    currency: kind === 'currency' ? (investment.currency ?? '') : 'USD',
    currencyAmount: currencyAmountCents === undefined ? '' : toAmountInput(currencyAmountCents),
    cost: toAmountInput(investment.costKurus),
    currentValue: toAmountInput(investment.currentValueKurus),
    accountId: investment.accountId ?? '',
    purchasedAt: formatDate(investment.purchasedAt),
  };
}

/** Formdaki döviz ya da gram altın miktarı. */
export interface FormAmount {
  field: 'currencyAmount' | 'goldGrams';
  /** Birimin yüzde biri cinsinden miktar. Yazılan okunamıyorsa `null`. */
  hundredths: number | null;
  /** Fiyatın kaynağı ve zamanı. Fiyat hiç alınamadıysa `null`, değeri kullanıcı girer. */
  source: string | null;
  /** Fiyatla hesaplanan bugünkü değer. Fiyat ya da miktar yoksa `null`. */
  valueKurus: Kurus | null;
}

/** Değeri elle girilen türlerde `null`: miktar sorulmaz. */
export function readFormAmount(
  { kind, goldType, goldGrams, currency, currencyAmount }: FormValues,
  { rates, gold }: MarketPrices
): FormAmount | null {
  if (kind === 'gold' && goldType === 'gram') {
    return formAmount('goldGrams', goldGrams, gold?.tryPerGram, gold && goldSourceText(gold));
  }
  if (kind === 'currency' && currency !== '') {
    const rate = rates[currency];
    return formAmount(
      'currencyAmount',
      currencyAmount,
      rate?.tryPerUnit,
      rate ? rateSourceText(rate.date) : null
    );
  }
  return null;
}

function formAmount(
  field: FormAmount['field'],
  input: string,
  tryPerUnit: number | undefined,
  source: string | null
): FormAmount {
  // Miktar TL tutarıyla aynı biçimde yazılır ve yüzde bir birime çevrilir.
  const typed = parseTl(input);
  const hundredths = typed && typed < MAX_HUNDREDTHS ? typed : null;
  const valueKurus = hundredths && tryPerUnit ? marketValue(hundredths, tryPerUnit) : null;
  return { field, hundredths, source, valueKurus };
}

const amountErrors: Record<FormAmount['field'], string> = {
  currencyAmount: 'Miktarı sıfırdan büyük bir rakamla yaz, örneğin 100 ya da 100,50.',
  goldGrams: 'Gramı sıfırdan büyük, virgülden sonra en fazla iki haneyle yaz. Örneğin 2 ya da 0,25.',
};

/** Formu denetler. Hata yoksa kaydedilecek yatırımı döner. */
export function readForm(values: FormValues, today: DateString, prices: MarketPrices): FormResult {
  const name = values.name.trim();
  const cost = readAmount(values.cost);
  const amount = readFormAmount(values, prices);
  // Fiyat yoksa değeri kullanıcı girer. Değeri sıfıra inmiş yatırım da kaydedilebilir.
  const typedValue = amount?.source ? null : readAmount(values.currentValue, { allowZero: true });
  const currentValueKurus = typedValue ? typedValue.kurus : (amount?.valueKurus ?? null);
  const purchased = readPastDate(values.purchasedAt, today);

  if (
    name === '' ||
    cost.kurus === null ||
    amount?.hundredths === null ||
    currentValueKurus === null ||
    purchased.date === null
  ) {
    const errors: FormErrors = {};
    if (name === '') errors.name = 'Yatırımına bir ad ver.';
    if (cost.error !== undefined) errors.cost = cost.error;
    if (amount?.hundredths === null) errors[amount.field] = amountErrors[amount.field];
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
      // Yalnızca seçili türün miktarı kaydedilir, formda kalan öteki miktar kayda taşınmaz.
      ...(amount?.field === 'goldGrams' && { goldCentigrams: amount.hundredths }),
      ...(amount?.field === 'currencyAmount' &&
        values.currency !== '' && {
          currency: values.currency,
          currencyAmountCents: amount.hundredths,
        }),
      ...(values.accountId !== '' && { accountId: values.accountId }),
      purchasedAt: purchased.date,
    },
  };
}
