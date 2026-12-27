import { useState } from 'react';

import { nextRecurringDate } from '@/engine';
import { categoryLabels, incomeSourceLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture, categoryPicture } from '@/shared/finance/pictures';
import { formatDay } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import type { Recurring } from '@/shared/types';
import { Card } from '@/shared/ui/card';
import { ListRow } from '@/shared/ui/list-row';
import { ThemedText } from '@/shared/ui/themed-text';

import { RecurringForm } from './recurring-form';

/** Her ay kendiliğinden eklenen maaş, kira, abonelik. */
export function RecurringCard({ recurring }: { recurring: readonly Recurring[] }) {
  const { village } = useFinance();
  const [editing, setEditing] = useState<Recurring | null>(null);
  const byDate = [...recurring].sort((a, b) => nextRecurringDate(a).localeCompare(nextRecurringDate(b)));

  return (
    <Card>
      <ThemedText type="heading" accessibilityRole="header">
        Her ay tekrarlananlar
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Günü gelince kendiliğinden eklenir. Değiştirmek ya da durdurmak için dokun.
      </ThemedText>
      {byDate.map((item) => {
        const isIncome = item.type === 'income';
        const label = isIncome ? incomeSourceLabels[item.incomeSource ?? 'other'] : categoryLabels[item.category];
        return (
          <ListRow
            key={item.id}
            title={item.note ?? label}
            detail={`Sıradaki: ${formatDay(nextRecurringDate(item))}`}
            picture={isIncome ? buildingPicture('farm', village) : categoryPicture(item.category, village)}
            onPress={() => setEditing(item)}
            trailing={
              <ThemedText type="smallBold" themeColor={isIncome ? 'good' : 'text'}>
                {`${isIncome ? '+' : '−'}${formatTl(item.amountKurus)}`}
              </ThemedText>
            }
          />
        );
      })}
      {editing && <RecurringForm recurring={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}
