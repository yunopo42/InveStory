import { StyleSheet, View } from 'react-native';

import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { formatDay } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import type { DateString, Draft } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { ThemedText } from '@/shared/ui/themed-text';

import { comesIn, draftKindLabels } from './draft-text';

/** Bundan fazla aday gösterilmez; tutarı ve günü aynı kayıtlar zaten birbirine benzer. */
const MAX_CANDIDATES = 3;

interface QuestionCardProps {
  draft: Draft;
  /** Satır zaten yazılmış; taslak kapanır. */
  onSame: () => void;
  /** Soru kalkar, taslak onay listesine geçer. */
  onSeparate: () => void;
  onEdit: () => void;
  busy: boolean;
}

/** Kullanıcının cevabı olmadan işlenmeyen satır: "Bu, yazdığın şu kayıt mı?" ya da "Bu bir harcama mı?" */
export function QuestionCard({ draft, onSame, onSeparate, onEdit, busy }: QuestionCardProps) {
  const { records } = useFinance();
  const { title, amountKurus, date, kind, installment, candidates } = draft;
  const head = `${title}, ${formatTl(amountKurus)}, ${formatDay(date)}`;
  const found = candidates.flatMap((id): { id: string; name: string; amountKurus: number; date: DateString }[] => {
    const transaction = records?.transactions.find((item) => item.id === id);
    if (transaction) {
      return [{ ...transaction, name: transaction.note ?? categoryLabels[transaction.category] }];
    }
    const transfer = records?.transfers.find((item) => item.id === id);
    if (transfer) return [{ ...transfer, name: 'Transfer' }];
    const waiting = records?.drafts.find((item) => item.id === id);
    return waiting ? [{ ...waiting, name: `${waiting.title} (onay bekliyor)` }] : [];
  });

  if (found.length === 0) {
    return (
      <Card style={styles.card}>
        <ThemedText type="smallBold">{head}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {comesIn(draft)
            ? 'Hesabına para girmiş. Gelir mi, yoksa kendi hesabından mı geldi?'
            : 'Hesabından para çıkmış. Harcama mı, yoksa kendi hesabına mı gönderdin?'}
        </ThemedText>
        <View style={styles.buttons}>
          <ActionButton label={draftKindLabels[kind]} primary disabled={busy} onPress={onSeparate} />
          <ActionButton label="Başka bir şey" disabled={busy} onPress={onEdit} />
        </View>
      </Card>
    );
  }

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">{head}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {installment
          ? `${installment.count} taksitli bir alışverişin ${installment.number}. taksidi. Tamamını şöyle yazmış olabilirsin:`
          : 'Bu, yazdığın şu kayıt mı?'}
      </ThemedText>
      {found.slice(0, MAX_CANDIDATES).map((item) => (
        <ThemedText key={item.id} type="small">
          {`• ${item.name}, ${formatTl(item.amountKurus)}, ${formatDay(item.date)}`}
        </ThemedText>
      ))}
      <View style={styles.buttons}>
        <ActionButton label="Evet, aynısı" primary disabled={busy} onPress={onSame} />
        <ActionButton label="Hayır, ayrı" disabled={busy} onPress={onSeparate} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
});
