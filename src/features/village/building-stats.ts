import {
  addPeriods,
  isInPeriod,
  savedAmounts,
  spendingSummary,
  targetProgress,
  type AccountBalance,
  type MoneySummary,
} from '@/engine';
import { categoryLabels, incomeSourceLabels } from '@/shared/finance/categories';
import { formatDate } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import type { Snapshot } from '@/shared/storage';
import type { BuildingType, DateString, IncomeSource, Kurus, PeriodKey } from '@/shared/types';

export interface Stat {
  label: string;
  value: string;
}

interface StatInput {
  records: Snapshot;
  balances: readonly AccountBalance[];
  summary: MoneySummary;
  period: PeriodKey;
  startDay: number;
  today: DateString;
}

const MAX_ROWS = 4;

/** Binanın kartında görünen sayılar. Hepsi kullanıcının kayıtlarından gelir. */
export function buildingStats(
  type: BuildingType,
  { records, balances, summary, period, startDay, today }: StatInput
): Stat[] {
  const targetRow = (building: 'bank' | 'investment'): Stat[] => {
    const amount = savedAmounts(records)[building];
    const { target } = targetProgress(building, records.targets, amount, today);
    return target ? [{ label: 'Hedef', value: formatTl(target.targetKurus) }] : [];
  };

  switch (type) {
    case 'castle':
      return [
        { label: 'Bu dönem gelir', value: formatTl(summary.incomeKurus) },
        { label: 'Bu dönem gider', value: formatTl(summary.expenseKurus) },
        { label: 'Serbest para', value: formatTl(summary.freeKurus) },
        { label: 'Net varlık', value: formatTl(summary.netWorthKurus) },
      ];
    case 'bank': {
      const rows = balances.map(({ account, balanceKurus }) => ({
        label: account.name,
        value: formatTl(balanceKurus),
      }));
      const shown = rows.length > MAX_ROWS - 1 ? rows.slice(0, MAX_ROWS - 2) : rows;
      const hidden = rows.length - shown.length;
      return [
        ...shown,
        ...(hidden > 0 ? [{ label: 'Diğer hesaplar', value: `${hidden} hesap` }] : []),
        ...(rows.length > 1 ? [{ label: 'Toplam', value: formatTl(summary.cashKurus) }] : []),
        ...targetRow('bank'),
      ];
    }
    case 'treasury':
      return [
        { label: 'Hesaplardaki para', value: formatTl(summary.cashKurus) },
        { label: 'Yatırımların değeri', value: formatTl(summary.investmentValueKurus) },
        { label: 'Hedeflere ayrılan', value: formatTl(summary.allocatedKurus) },
        { label: 'Net varlık', value: formatTl(summary.netWorthKurus) },
      ];
    case 'investment':
      return [
        { label: 'Yatırılan para', value: formatTl(summary.investedKurus) },
        { label: 'Girdiğin bugünkü değer', value: formatTl(summary.investmentValueKurus) },
        { label: 'Satılmamış kâr / zarar', value: formatTl(summary.unrealizedKurus) },
        ...targetRow('investment'),
      ];
    case 'farm': {
      const sources = new Map<IncomeSource, Kurus>();
      for (const item of records.transactions) {
        if (item.type !== 'income' || !isInPeriod(item.date, period, startDay)) continue;
        const source = item.incomeSource ?? 'other';
        sources.set(source, (sources.get(source) ?? 0) + item.amountKurus);
      }
      const top = [...sources].sort((a, b) => b[1] - a[1]).slice(0, MAX_ROWS - 1);
      return [
        ...top.map(([source, amount]) => ({ label: incomeSourceLabels[source], value: formatTl(amount) })),
        { label: 'Bu dönem toplam gelir', value: formatTl(summary.incomeKurus) },
      ];
    }
    case 'post': {
      const asking = records.drafts.filter(({ candidates }) => candidates.length > 0).length;
      return [
        { label: 'Onay bekleyen', value: `${records.drafts.length} kayıt` },
        ...(asking > 0 ? [{ label: 'Sana soracağım', value: `${asking} kayıt` }] : []),
        { label: 'Okunan ekstre', value: `${records.statements.length}` },
      ];
    }
    default: {
      const inPeriod = (value: PeriodKey) =>
        spendingSummary(type, records, value, startDay);
      const last = inPeriod(addPeriods(period, -1));
      const now = inPeriod(period);
      const upcoming = records.payments
        .filter(({ category, paidOn }) => category === type && paidOn === undefined)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
      return [
        { label: `Bu dönem ${categoryLabels[type].toLocaleLowerCase('tr')}`, value: formatTl(now.spentKurus) },
        ...(now.budgetKurus === null ? [] : [{ label: 'Bütçe', value: formatTl(now.budgetKurus) }]),
        { label: 'Geçen dönem', value: formatTl(last.spentKurus) },
        ...(upcoming
          ? [{ label: `${upcoming.title}, ${formatDate(upcoming.dueDate)}`, value: formatTl(upcoming.amountKurus) }]
          : []),
      ];
    }
  }
}
