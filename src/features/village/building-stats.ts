import { addMonths, spendingSummary, type AccountBalance, type MoneySummary } from '@/engine';
import { categoryLabels, incomeSourceLabels } from '@/shared/finance/categories';
import type { FinanceRecords } from '@/shared/finance/finance-provider';
import { formatTl } from '@/shared/format/money';
import type { BuildingType, IncomeSource, Kurus, MonthString } from '@/shared/types';

export interface Stat {
  label: string;
  value: string;
}

interface StatInput {
  records: FinanceRecords;
  balances: readonly AccountBalance[];
  summary: MoneySummary;
  month: MonthString;
}

const MAX_ROWS = 4;

/** Binanın kartında görünen sayılar. Hepsi kullanıcının kayıtlarından gelir. */
export function buildingStats(
  type: BuildingType,
  { records, balances, summary, month }: StatInput
): Stat[] {
  switch (type) {
    case 'castle':
      return [
        { label: 'Bu ay gelir', value: formatTl(summary.incomeKurus) },
        { label: 'Bu ay gider', value: formatTl(summary.expenseKurus) },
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
      ];
    case 'farm': {
      const sources = new Map<IncomeSource, Kurus>();
      for (const item of records.transactions) {
        if (item.type !== 'income' || !item.date.startsWith(month)) continue;
        const source = item.incomeSource ?? 'other';
        sources.set(source, (sources.get(source) ?? 0) + item.amountKurus);
      }
      const top = [...sources].sort((a, b) => b[1] - a[1]).slice(0, MAX_ROWS - 1);
      return [
        ...top.map(([source, amount]) => ({ label: incomeSourceLabels[source], value: formatTl(amount) })),
        { label: 'Bu ay toplam gelir', value: formatTl(summary.incomeKurus) },
      ];
    }
    default: {
      const last = spendingSummary(type, records.transactions, records.budgets, addMonths(month, -1));
      const now = spendingSummary(type, records.transactions, records.budgets, month);
      return [
        { label: `Bu ay ${categoryLabels[type].toLocaleLowerCase('tr')}`, value: formatTl(now.spentKurus) },
        ...(now.budgetKurus === null ? [] : [{ label: 'Bütçe', value: formatTl(now.budgetKurus) }]),
        { label: 'Geçen ay', value: formatTl(last.spentKurus) },
      ];
    }
  }
}
