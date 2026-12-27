import { daysBetween, periodEnd, spentIn } from '@/engine';
import { categoryLabels } from '@/shared/finance/categories';
import { formatTl } from '@/shared/format/money';
import type { DateString, Kurus, PeriodKey, Transaction, TransactionCategory } from '@/shared/types';

interface VillageNews {
  transactions: readonly Transaction[];
  /** Posta Kulesi'nde onay bekleyen kayıt sayısı. */
  drafts: number;
  freeKurus: Kurus;
  period: PeriodKey;
  startDay: number;
  today: DateString;
}

/** Karaktere her dokunuşta sırayla söyledikleri. Hepsi kayıtlardan bulunur; suçlayan cümle yazılmaz. */
export function residentLines(news: VillageNews): string[] {
  const { transactions, drafts, freeKurus, period, startDay, today } = news;
  const daysLeft = daysBetween(today, periodEnd(period, startDay)) + 1;
  const [most] = (Object.keys(categoryLabels) as TransactionCategory[])
    .filter((category) => category !== 'other')
    .map((category) => ({ category, spentKurus: spentIn(category, transactions, period, startDay) }))
    .sort((a, b) => b.spentKurus - a.spentKurus);

  return [
    'Merhaba! Yola dokun, oraya yürüyeyim.',
    ...(drafts > 0 ? [`Posta Kulesi’nde ${drafts} kayıt onayını bekliyor.`] : []),
    most.spentKurus > 0
      ? `Bu dönem en çok ${categoryLabels[most.category]} için harcadın: ${formatTl(most.spentKurus)}.`
      : 'Bu dönem daha harcama yazmadın. Yazınca o binaya uğrarım.',
    ...(freeKurus > 0 ? [`Hedeflerine ayırdıkların dışında ${formatTl(freeKurus)} paran var.`] : []),
    daysLeft === 1
      ? 'Bugün dönemin son günü. Yarın harcama binaları baştan başlar.'
      : `${daysLeft} gün sonra yeni dönem başlar, harcama binaları yenilenir.`,
  ];
}
