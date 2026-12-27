import type {
  Contribution,
  DateString,
  Kurus,
  PeriodKey,
  TransactionCategory,
  UpcomingPayment,
} from '@/shared/types';

import { goalSaved } from './goals';
import { isInPeriod, periodOf, periodsBetween } from './period';

export interface PaymentProgress {
  savedKurus: Kurus;
  remainingKurus: Kurus;
  /** Bugünden ödeme gününe kadar, içinde bulunulan dönem dahil kaç dönem var. Gün geçtiyse 1. */
  periodsLeft: number;
  /** Yetişmesi için bu dönem ayrılması gereken toplam. Hazırsa 0. */
  perPeriodKurus: Kurus;
  /** Bu dönem şimdiye kadar ayrılan. */
  savedThisPeriodKurus: Kurus;
  /** Paranın tamamı ayrıldı. */
  ready: boolean;
  /** Ödeme günü geldi ya da geçti, henüz ödenmedi. */
  due: boolean;
}

/** Yaklaşan ödeme için ayrılan para ve dönem başına düşen pay. */
export function paymentProgress(
  payment: UpcomingPayment,
  contributions: readonly Contribution[],
  today: DateString,
  startDay: number
): PaymentProgress {
  const period = periodOf(today, startDay);
  const own = contributions.filter((item) => item.goalId === payment.id);
  const savedKurus = goalSaved(payment.id, own);
  const savedThisPeriodKurus = goalSaved(
    payment.id,
    own.filter((item) => isInPeriod(item.date, period, startDay))
  );
  const periodsLeft = Math.max(1, periodsBetween(period, periodOf(payment.dueDate, startDay)) + 1);
  // Pay dönem başındaki eksiğe göre bulunur: bu dönem para ayırınca pay küçülmez, tamamlanır.
  const missingAtStart = Math.max(0, payment.amountKurus - (savedKurus - savedThisPeriodKurus));
  return {
    savedKurus,
    remainingKurus: Math.max(0, payment.amountKurus - savedKurus),
    periodsLeft,
    perPeriodKurus: Math.ceil(missingAtStart / periodsLeft),
    savedThisPeriodKurus,
    ready: savedKurus >= payment.amountKurus,
    due: payment.paidOn === undefined && payment.dueDate <= today,
  };
}

export interface PreparedRecords {
  payments: readonly UpcomingPayment[];
  contributions: readonly Contribution[];
}

/**
 * Dönemde ödenen yaklaşan ödemeler için önceden ayrılmış para. O dönemin bütçesine eklenir, bu yüzden
 * hazırlıklı ödeme binayı yıpratmaz.
 */
export function preparedFor(
  category: TransactionCategory,
  { payments, contributions }: PreparedRecords,
  period: PeriodKey,
  startDay: number
): Kurus {
  return payments.reduce((sum, payment) => {
    if (payment.category !== category || payment.paidOn === undefined) return sum;
    if (!isInPeriod(payment.paidOn, period, startDay)) return sum;
    return sum + Math.max(0, Math.min(payment.amountKurus, goalSaved(payment.id, contributions)));
  }, 0);
}
