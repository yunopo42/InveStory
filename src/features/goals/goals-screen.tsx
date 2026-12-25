import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { goalPictures } from '@/assets/images/places/manifest';
import { addMonths, goalProgress, spendingSummary } from '@/engine';
import { categories } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { goalPicture } from '@/shared/finance/pictures';
import { formatMonth } from '@/shared/format/date';
import { newId } from '@/shared/format/id';
import { Spacing } from '@/shared/theme/theme';
import type { Contribution, DateString, Goal, TransactionCategory } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Appear } from '@/shared/ui/appear';
import { Card } from '@/shared/ui/card';
import { CountUp } from '@/shared/ui/count-up';
import type { StageItem } from '@/shared/ui/isle-stage';
import { LoadStatus } from '@/shared/ui/load-status';
import { SceneScreen } from '@/shared/ui/scene-screen';
import { ThemedText } from '@/shared/ui/themed-text';

import { BudgetForm } from './budget-form';
import { BudgetRow } from './budget-row';
import { GoalCard } from './goal-card';
import { GoalForm } from './goal-form';

export function GoalsScreen() {
  const { records, summary, month, today, save } = useFinance();
  const [editingGoal, setEditingGoal] = useState<Goal | 'new' | null>(null);
  const [editingBudget, setEditingBudget] = useState<TransactionCategory | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);

  if (!records || !summary) return <LoadStatus />;

  const { goals, budgets, transactions, contributions } = records;
  const lastMonth = addMonths(month, -1);
  const lastBudgets = budgets.filter((item) => item.month === lastMonth);
  const hasBudget = budgets.some((item) => item.month === month);

  const copyLastMonth = async () => {
    setCopyFailed(false);
    try {
      for (const budget of lastBudgets) await save('budgets', { ...budget, id: newId('bud'), month });
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <SceneScreen
      title="Hedefler"
      hero={
        goals.length > 0 && <CountUp type="hero" themeColor="onSky" kurus={summary.allocatedKurus} />
      }
      note={
        goals.length > 0
          ? 'Hedeflerine ayırdığın para. Hesabında durur, harcanmış sayılmaz.'
          : 'İnşaat alanı ilk hedefini bekliyor.'
      }
      stage={goalStage(goals, contributions, today)}>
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
        <Card style={styles.budgets}>
          <ThemedText type="heading" accessibilityRole="header">
            {`${formatMonth(month)} bütçesi`}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Sınır koymak için kategoriye dokun. Bütçe içinde kapattığın her ay o binayı geliştirir.
          </ThemedText>
          {!hasBudget && lastBudgets.length > 0 && (
            <ActionButton label="Geçen ayın bütçesini kullan" primary onPress={copyLastMonth} />
          )}
          {copyFailed && (
            <ThemedText themeColor="danger">Bütçe kopyalanamadı. Tekrar dene.</ThemedText>
          )}
          {categories.map((category) => (
            <BudgetRow
              key={category}
              category={category}
              summary={spendingSummary(category, transactions, budgets, month)}
              onPress={() => setEditingBudget(category)}
            />
          ))}
        </Card>
      </Appear>

      {editingGoal && (
        <GoalForm
          goal={editingGoal === 'new' ? undefined : editingGoal}
          onClose={() => setEditingGoal(null)}
        />
      )}
      {editingBudget && (
        <BudgetForm category={editingBudget} onClose={() => setEditingBudget(null)} />
      )}
    </SceneScreen>
  );
}

/** Adada en çok üç yapı: önce süren inşaatlar, sonra tamamlananlar. */
function goalStage(
  goals: readonly Goal[],
  contributions: readonly Contribution[],
  today: DateString
): StageItem[] {
  if (goals.length === 0) return [{ picture: goalPictures.tower[0], scale: 1.1 }];
  const isDone = (goal: Goal) => goalProgress(goal, contributions, today).done;
  const shown = [...goals.filter((goal) => !isDone(goal)), ...goals.filter(isDone)].slice(0, 3);
  return shown.map((goal, index) => ({
    picture: goalPicture(goal, contributions, today),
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
