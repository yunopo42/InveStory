import { DEFAULT_ACCOUNT_ID } from '@/engine';
import { formatDate, readPastDate } from '@/shared/format/date';
import { readAmount, toAmountInput } from '@/shared/format/money';
import type {
  Contribution,
  DateString,
  IncomeSource,
  Transaction,
  TransactionCategory,
  Transfer,
} from '@/shared/types';

/** Form alanları kullanıcının yazdığı haliyle durur; `read…` denetler ve kaydedilecek kaydı verir. */
export type Errors<T> = Partial<Record<keyof T, string>>;
export type Read<R, V> = { ok: true; record: Omit<R, 'id'> } | { ok: false; errors: Errors<V> };

export interface TransactionValues {
  amount: string;
  category: TransactionCategory;
  incomeSource: IncomeSource;
  /** Harcama değil, geri gelen para. */
  refund: boolean;
  accountId: string;
  note: string;
  date: string;
}

export function transactionValues(
  transaction: Transaction | undefined,
  accountId: string,
  today: DateString,
  category: TransactionCategory = 'market'
): TransactionValues {
  return {
    amount: transaction ? toAmountInput(transaction.amountKurus) : '',
    category: transaction?.category ?? category,
    incomeSource: transaction?.incomeSource ?? 'salary',
    refund: transaction?.refund ?? false,
    accountId: transaction?.accountId ?? (transaction ? DEFAULT_ACCOUNT_ID : accountId),
    note: transaction?.note ?? '',
    date: formatDate(transaction?.date ?? today),
  };
}

export function readTransaction(
  type: Transaction['type'],
  values: TransactionValues,
  today: DateString,
  /** Formda görünmeyen bilgi kaybolmasın diye düzenlenen kayıttan alınır. */
  { installment, placeholder, recurringId }: Pick<Transaction, 'installment' | 'placeholder' | 'recurringId'> = {}
): Read<Transaction, TransactionValues> {
  const amount = readAmount(values.amount);
  const date = readPastDate(values.date, today);
  if (amount.kurus === null || date.date === null) {
    return { ok: false, errors: { amount: amount.error, date: date.error } };
  }
  const note = values.note.trim();
  return {
    ok: true,
    record: {
      type,
      amountKurus: amount.kurus,
      category: type === 'expense' ? values.category : 'other',
      ...(type === 'income' && { incomeSource: values.incomeSource }),
      ...(type === 'expense' && values.refund && { refund: true as const }),
      ...(type === 'expense' && installment && { installment }),
      ...(type === 'expense' && !values.refund && placeholder && { placeholder }),
      ...(!values.refund && recurringId && { recurringId }),
      accountId: values.accountId,
      ...(note !== '' && { note }),
      date: date.date,
    },
  };
}

export interface TransferValues {
  amount: string;
  fromAccountId: string;
  toAccountId: string;
  date: string;
}

export function readTransfer(
  values: TransferValues,
  today: DateString
): Read<Transfer, TransferValues> {
  const amount = readAmount(values.amount);
  const date = readPastDate(values.date, today);
  const sameAccount = values.fromAccountId === values.toAccountId;
  if (amount.kurus === null || date.date === null || sameAccount) {
    return {
      ok: false,
      errors: {
        amount: amount.error,
        date: date.error,
        toAccountId: sameAccount ? 'Paranın gideceği hesap farklı olmalı.' : undefined,
      },
    };
  }
  return {
    ok: true,
    record: {
      fromAccountId: values.fromAccountId,
      toAccountId: values.toAccountId,
      amountKurus: amount.kurus,
      date: date.date,
    },
  };
}

export interface ContributionValues {
  direction: 'add' | 'take';
  amount: string;
  goalId: string;
}

/** `savedKurus`: hedefte birikmiş tutar. Fazlası geri alınamaz. */
export function readContribution(
  values: ContributionValues,
  savedKurus: number,
  today: DateString
): Read<Contribution, ContributionValues> {
  const amount = readAmount(values.amount);
  if (amount.kurus === null) return { ok: false, errors: { amount: amount.error } };
  if (values.direction === 'take' && amount.kurus > savedKurus) {
    return { ok: false, errors: { amount: 'Hedefte bu kadar para yok.' } };
  }
  return {
    ok: true,
    record: {
      goalId: values.goalId,
      amountKurus: values.direction === 'take' ? -amount.kurus : amount.kurus,
      date: today,
    },
  };
}
