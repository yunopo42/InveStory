import type { AccountKind, CurrencyCode, IncomeSource, TransactionCategory } from '@/shared/types';

/** Ekranda görünen adlar. Anahtar sırası, seçim listelerindeki sıradır. */
export const categoryLabels: Record<TransactionCategory, string> = {
  market: 'Market',
  restaurant: 'Restoran',
  housing: 'Ev',
  transport: 'Ulaşım',
  education: 'Eğitim',
  entertainment: 'Eğlence',
  health: 'Sağlık',
  clothing: 'Giyim',
  fuel: 'Yakıt',
  repair: 'Araç bakımı',
  insurance: 'Sigorta ve vergi',
  tolls: 'Otopark ve geçiş',
  child: 'Çocuk',
  school: 'Kreş ve okul',
  support: 'Aileye destek',
  gifts: 'Hediye',
  other: 'Diğer',
};

export const incomeSourceLabels: Record<IncomeSource, string> = {
  salary: 'Maaş',
  scholarship: 'Burs',
  freelance: 'Serbest iş',
  rent: 'Kira',
  dividend: 'Temettü',
  investment: 'Yatırım satışı',
  other: 'Diğer',
};

export const accountKindLabels: Record<AccountKind, string> = {
  cash: 'Nakit',
  bank: 'Banka',
  savings: 'Birikim',
  investment: 'Yatırım hesabı',
  card: 'Kredi kartı',
};

export const currencyLabels: Record<CurrencyCode, string> = {
  USD: 'Dolar',
  EUR: 'Euro',
  GBP: 'Sterlin',
};

export const incomeSources = Object.keys(incomeSourceLabels) as IncomeSource[];
export const accountKinds = Object.keys(accountKindLabels) as AccountKind[];
export const currencies = Object.keys(currencyLabels) as CurrencyCode[];
