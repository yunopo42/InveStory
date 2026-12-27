import { Pressable, StyleSheet, View } from 'react-native';

import { paymentProgress, type PaymentProgress } from '@/engine';
import { useOpenEntry } from '@/shared/entry/entry-provider';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { categoryPicture } from '@/shared/finance/pictures';
import { formatDate } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import { Radius, Spacing } from '@/shared/theme/theme';
import type { UpcomingPayment } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { ProgressBar } from '@/shared/ui/progress-bar';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';
import { Thumbnail } from '@/shared/ui/thumbnail';

interface PaymentCardProps {
  payment: UpcomingPayment;
  onEdit: () => void;
  onPay: () => void;
}

export function PaymentCard({ payment, onEdit, onPay }: PaymentCardProps) {
  const { records, village, today, startDay } = useFinance();
  const openEntry = useOpenEntry();
  const progress = paymentProgress(payment, records?.contributions ?? [], today, startDay);
  const paying = progress.ready || progress.due;

  return (
    <Card>
      <View style={styles.header}>
        <Thumbnail picture={categoryPicture(payment.category, village)} size={76} />
        <View style={styles.title}>
          <ThemedText type="heading">{payment.title}</ThemedText>
          <ThemedText type="small" themeColor={progress.due ? 'danger' : 'textSecondary'}>
            {`${formatDate(payment.dueDate)}, ${categoryLabels[payment.category]}`}
          </ThemedText>
          <ThemedText type="smallBold">
            {`${formatTl(progress.savedKurus)} / ${formatTl(payment.amountKurus)}`}
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${payment.title} ödemesini düzenle`}
          onPress={onEdit}
          style={({ pressed }) => pressed && styles.pressed}>
          <ThemedView type="backgroundSelected" style={styles.edit}>
            <Icon name="edit" size={20} />
          </ThemedView>
        </Pressable>
      </View>
      <ProgressBar
        label={`${payment.title} için ayrılan`}
        percent={(progress.savedKurus * 100) / payment.amountKurus}
        themeColor="gold"
      />
      <ThemedText type="small" themeColor="textSecondary">
        {shareText(progress)}
      </ThemedText>
      <View style={styles.buttons}>
        {!progress.ready && (
          <ActionButton
            label="Para ayır"
            primary={!paying}
            onPress={() => openEntry({ kind: 'saving', goalId: payment.id })}
          />
        )}
        <ActionButton label="Ödedim" primary={paying} onPress={onPay} />
      </View>
    </Card>
  );
}

function shareText({ ready, due, perPeriodKurus, savedThisPeriodKurus, periodsLeft }: PaymentProgress): string {
  if (due) return ready ? 'Günü geldi, paran hazır.' : 'Günü geldi. Ödediysen işaretle.';
  if (ready) return 'Paran hazır. Ödeme günü binan yıpranmaz.';
  const left = periodsLeft === 1 ? 'Son dönem' : `${periodsLeft} dönem var`;
  if (savedThisPeriodKurus >= perPeriodKurus) return `${left}. Bu dönemin payı tamam.`;
  const already = savedThisPeriodKurus > 0 ? `, ${formatTl(savedThisPeriodKurus)} ayırdın` : '';
  return `${left}. Bu dönemin payı ${formatTl(perPeriodKurus)}${already}.`;
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
  },
  title: {
    flex: 1,
  },
  edit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.small,
    borderCurve: 'continuous',
  },
  pressed: {
    opacity: 0.6,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
