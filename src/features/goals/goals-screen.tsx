import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { goalPictures } from '@/assets/images/places/manifest';
import { goalProgress, isInPeriod, spendingSummary } from '@/engine';
import { useFinance } from '@/shared/finance/finance-provider';
import { categoryPicture, goalPicture } from '@/shared/finance/pictures';
import { formatDate, formatPeriod } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import { Spacing } from '@/shared/theme/theme';
import type { Contribution, Goal, TransactionCategory, UpcomingPayment } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Appear } from '@/shared/ui/appear';
import { Card } from '@/shared/ui/card';
import { CountUp } from '@/shared/ui/count-up';
import type { StageItem } from '@/shared/ui/isle-stage';
import { ListRow } from '@/shared/ui/list-row';
import { LoadStatus } from '@/shared/ui/load-status';
import { SceneScreen } from '@/shared/ui/scene-screen';
import { ThemedText } from '@/shared/ui/themed-text';

import { BudgetForm } from './budget-form';
import { BudgetRow } from './budget-row';
import { GoalCard } from './goal-card';
import { GoalForm } from './goal-form';
import { PayForm } from './pay-form';
import { PaymentCard } from './payment-card';
import { PaymentForm } from './payment-form';

export function GoalsScreen() {
  const { records, summary, village, categories, period, startDay } = useFinance();
  const [editingGoal, setEditingGoal] = useState<Goal | 'new' | null>(null);
  const [editingPayment, setEditingPayment] = useState<UpcomingPayment | 'new' | null>(null);
  const [paying, setPaying] = useState<UpcomingPayment | null>(null);
  const [editingBudget, setEditingBudget] = useState<TransactionCategory | null>(null);

  if (!records || !summary) return <LoadStatus />;

  const { goals, contributions } = records;
  const payments = records.payments
    .filter(({ paidOn }) => paidOn === undefined)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const paid = records.payments.filter(({ paidOn }) => paidOn && isInPeriod(paidOn, period, startDay));
  const saving = goals.length + payments.length > 0;
  return (
    <SceneScreen
      title="Hedefler"
      hero={
        saving && <CountUp type="hero" themeColor="onSky" kurus={summary.allocatedKurus} />
      }
      note={
        saving
          ? 'Hedeflerine ve ödemelerine ayırdığın para. Hesabında durur, harcanmış sayılmaz.'
          : 'İnşaat alanı ilk hedefini bekliyor.'
      }
      stage={goalStage(goals, contributions)}
      aside={
        <>
          <Appear order={goals.length + payments.length + 2}>
            <Card style={styles.budgets}>
              <ThemedText type="heading" accessibilityRole="header">
                {startDay === 1 ? `${formatPeriod(period, startDay)} bütçesi` : 'Dönem bütçesi'}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {`${startDay === 1 ? '' : `${formatPeriod(period, startDay)}. `}Sınır koymak için kategoriye dokun. Bina her dönem 5. seviyeden başlar, harcadıkça yıpranır. Bütçen sonraki dönemlerde de geçerli kalır.`}
              </ThemedText>
              {categories.map((category) => (
                <BudgetRow
                  key={category}
                  category={category}
                  summary={spendingSummary(category, records, period, startDay)}
                  onPress={() => setEditingBudget(category)}
                />
              ))}
            </Card>
          </Appear>
        </>
      }>
      {goals.length === 0 ? (
        <Appear order={0}>
          <Card>
            <ThemedText type="heading">Ne için birikim yapıyorsun?</ThemedText>
            <ThemedText>
              Hedefin köyde bir yapıya dönüşür. Para ayırdıkça yapı yükselir, hedefe ulaşınca
              tamamlanır.
            </ThemedText>
            <ActionButton label="İlk hedefini ekle" primary onPress={() => setEditingGoal('new')} />
          </Card>
        </Appear>
      ) : (
        <>
          {goals.map((goal, index) => (
            <Appear key={goal.id} order={index}>
              <GoalCard goal={goal} onEdit={() => setEditingGoal(goal)} />
            </Appear>
          ))}
          <ActionButton label="Yeni hedef ekle" icon="add" onPress={() => setEditingGoal('new')} />
        </>
      )}

      <Appear order={goals.length + 1}>
        <Card>
          <ThemedText type="heading" accessibilityRole="header">
            Yaklaşan ödemeler
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Kasko, vergi, okul taksiti gibi yılda bir iki kez gelenler. Her dönem bir parçasını ayır, günü gelince binan
            yıpranmasın.
          </ThemedText>
          {paid.map((payment) => (
            <ListRow
              key={payment.id}
              title={payment.title}
              detail={payment.paidOn && `${formatDate(payment.paidOn)} günü ödendi`}
              picture={categoryPicture(payment.category, village)}
              onPress={() => setEditingPayment(payment)}
              trailing={<ThemedText type="smallBold">{formatTl(payment.amountKurus)}</ThemedText>}
            />
          ))}
          <ActionButton label="Ödeme ekle" icon="add" onPress={() => setEditingPayment('new')} />
        </Card>
      </Appear>
      {payments.map((payment, index) => (
        <Appear key={payment.id} order={goals.length + 2 + index}>
          <PaymentCard
            payment={payment}
            onEdit={() => setEditingPayment(payment)}
            onPay={() => setPaying(payment)}
          />
        </Appear>
      ))}

      {editingGoal && (
        <GoalForm
          goal={editingGoal === 'new' ? undefined : editingGoal}
          onClose={() => setEditingGoal(null)}
        />
      )}
      {editingPayment && (
        <PaymentForm
          payment={editingPayment === 'new' ? undefined : editingPayment}
          onClose={() => setEditingPayment(null)}
        />
      )}
      {paying && <PayForm payment={paying} onClose={() => setPaying(null)} />}
      {editingBudget && (
        <BudgetForm category={editingBudget} onClose={() => setEditingBudget(null)} />
      )}
    </SceneScreen>
  );
}

/** Adada en çok üç yapı: önce süren inşaatlar, sonra tamamlananlar. */
function goalStage(goals: readonly Goal[], contributions: readonly Contribution[]): StageItem[] {
  if (goals.length === 0) return [{ picture: goalPictures.tower[0], scale: 1.1 }];
  const isDone = (goal: Goal) => goalProgress(goal, contributions).done;
  const shown = [...goals.filter((goal) => !isDone(goal)), ...goals.filter(isDone)].slice(0, 3);
  return shown.map((goal, index) => ({
    picture: goalPicture(goal, contributions),
    ...STAGE_SPOTS[shown.length - 1][index],
  }));
}

const STAGE_SPOTS = [
  [{ right: 0, depth: 0, scale: 1.15 }],
  [
    { right: -1.1, depth: 0.35, scale: 0.85 },
    { right: 1.1, depth: -0.35, scale: 0.85 },
  ],
  [
    { right: -1.35, depth: 0.5, scale: 0.72 },
    { right: 1.35, depth: 0.5, scale: 0.72 },
    { right: 0, depth: -1, scale: 0.72 },
  ],
];

const styles = StyleSheet.create({
  budgets: {
    gap: Spacing.three,
  },
});
