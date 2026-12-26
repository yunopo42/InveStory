import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import {
  addPeriods,
  budgetFor,
  periodOf,
  periodStart,
  savedAmounts,
  spendingSummary,
  targetProgress,
  withBudget,
} from '@/engine';
import { categories, categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { formatDay, formatPeriod } from '@/shared/format/date';
import { formatTl, parseTl, readAmount, toAmountInput } from '@/shared/format/money';
import { usePreferences } from '@/shared/preferences/preferences-provider';
import { Spacing } from '@/shared/theme/theme';
import type { TargetBuildingType, TransactionCategory } from '@/shared/types';
import { Card } from '@/shared/ui/card';
import { AmountField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

import { DayPicker } from './day-picker';
import { pullBudgets, readTarget, withTarget } from './plan-values';
import { targetLabels } from './target-text';

const TARGETS: readonly TargetBuildingType[] = ['bank', 'investment'];
const TITLES = ['Dönemin', 'Harcama bütçen', 'Birikim hedeflerin'] as const;
const LAST_STEP = TITLES.length - 1;

type FieldName = TransactionCategory | TargetBuildingType;

interface PlanSheetProps {
  /** İlk kurulum. Ertelenebilir, sonra Profil'den açılır. */
  first?: boolean;
  onClose: () => void;
}

/** Dönemin başladığı gün, harcama bütçeleri ve birikim hedefleri. Üç adımda sorulur, sonda kaydedilir. */
export function PlanSheet({ first, onClose }: PlanSheetProps) {
  const { records, village, today, period: currentPeriod, startDay, replace } = useFinance();
  const { update } = usePreferences();
  const [step, setStep] = useState(0);
  const [day, setDay] = useState(startDay);
  const amounts = records ? savedAmounts(records) : { bank: 0, investment: 0 };
  const [values, setValues] = useState<Partial<Record<FieldName, string>>>(() => {
    const filled: Partial<Record<FieldName, string>> = {};
    for (const category of categories) {
      const budget = budgetFor(category, records?.budgets ?? [], currentPeriod);
      if (budget) filled[category] = toAmountInput(budget.limitKurus);
    }
    for (const building of TARGETS) {
      const { target, reached } = targetProgress(building, records?.targets ?? [], amounts[building], today);
      if (target && !reached) filled[building] = toAmountInput(target.targetKurus);
    }
    return filled;
  });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  /** Kaydettikten sonra kapanmak, ertelemek değildir. */
  const saved = useRef(false);

  const period = periodOf(today, day);
  const nextStart = periodStart(addPeriods(period, 1), day);
  const total = categories.reduce((sum, category) => sum + (parseTl(values[category] ?? '') ?? 0), 0);

  const field = (name: FieldName) => ({
    value: values[name] ?? '',
    error: errors[name],
    onChangeText: (value: string) => {
      setValues((current) => ({ ...current, [name]: value }));
      setErrors((current) => ({ ...current, [name]: undefined }));
    },
  });

  /** Adımdaki tutarları okur. Boş alan "yok" demektir; hatalı alan varsa `null` döner. */
  const read = <T extends FieldName>(names: readonly T[], readOne: (input: string, name: T) => ReturnType<typeof readAmount>) => {
    const found: Partial<Record<FieldName, string>> = {};
    const amountsByName = new Map<T, number | null>();
    for (const name of names) {
      const input = (values[name] ?? '').trim();
      const result = input === '' ? null : readOne(input, name);
      if (result?.error) found[name] = result.error;
      amountsByName.set(name, result?.kurus ?? null);
    }
    setErrors(found);
    return Object.keys(found).length > 0 ? null : amountsByName;
  };
  const readLimits = () => read(categories, (input) => readAmount(input));
  const readTargets = () => read(TARGETS, (input, building) => readTarget(input, amounts[building]));

  const submit = async () => {
    if (step < LAST_STEP) {
      if (step === 0 || readLimits()) setStep(step + 1);
      return false;
    }
    const targetAmounts = readTargets();
    const limits = targetAmounts && readLimits();
    if (!records || !targetAmounts || !limits) return false;

    let budgets = pullBudgets(records.budgets, period);
    for (const [category, limit] of limits) budgets = withBudget(budgets, category, period, limit);
    let { targets } = records;
    for (const [building, target] of targetAmounts) {
      if (target !== null) targets = withTarget(targets, building, target, amounts[building], today);
    }
    await replace({ budgets, targets });
    await update({ periodStartDay: day, planDone: true, seenPeriodStart: periodStart(period, day) });
    saved.current = true;
    return true;
  };

  const leave = () => {
    // Yazılamazsa kurulum sonraki açılışta yeniden sorulur, başka zararı olmaz.
    if (first && !saved.current) {
      update({ planDone: true, seenPeriodStart: periodStart(currentPeriod, startDay) }).catch(() => {});
    }
    onClose();
  };

  return (
    <FormSheet
      title={TITLES[step]}
      picture={buildingPicture((['castle', 'market', 'bank'] as const)[step], village)}
      page={step}
      submitLabel={step < LAST_STEP ? 'Devam' : first ? 'Köyü kur' : 'Kaydet'}
      cancel={
        step > 0
          ? { label: 'Geri', onPress: () => setStep(step - 1) }
          : { label: first ? 'Sonra kur' : 'Vazgeç', onPress: leave }
      }
      onSubmit={submit}
      onClose={leave}>
      {step === 0 && (
        <>
          <ThemedText>
            Maaşının yattığı günü seç. Bütçen o gün yenilenir, harcama binaların baştan başlar.
          </ThemedText>
          <DayPicker label="Dönem ayın kaçında başlasın?" selected={day} onSelect={setDay} />
          <Card style={styles.preview} accessibilityLiveRegion="polite">
            <ThemedText type="small" themeColor="textSecondary">
              İçinde bulunduğun dönem
            </ThemedText>
            <ThemedText type="heading">{formatPeriod(period, day)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {`Sonraki dönem ${formatDay(nextStart)} günü başlar.${
                day > 28 ? ' Bu günü olmayan aylarda dönem ayın son günü başlar.' : ''
              }`}
            </ThemedText>
          </Card>
        </>
      )}
      {step === 1 && (
        <>
          <ThemedText>
            Bina her dönem 5. seviyeden başlar, bütçesi harcandıkça yıpranır. Boş bıraktığın kategori
            ölçülmez, sonra Hedefler ekranından ekleyebilirsin.
          </ThemedText>
          {categories.map((category) => {
            const { spentKurus } = spendingSummary(
              category,
              records?.transactions ?? [],
              [],
              addPeriods(period, -1),
              day
            );
            return (
              <AmountField
                key={category}
                label={`${categoryLabels[category]} (TL)`}
                placeholder="Bütçe yok"
                hint={spentKurus > 0 ? `Geçen dönem ${formatTl(spentKurus)} harcadın.` : undefined}
                {...field(category)}
              />
            );
          })}
          {total > 0 && <ThemedText type="smallBold">{`Toplam bütçe: ${formatTl(total)}`}</ThemedText>}
        </>
      )}
      {step === 2 && (
        <>
          <ThemedText>
            Banka ve Ejderha Mağarası 1. seviyeden başlar, hedefe yaklaştıkça büyür. Dönem değişince
            sıfırlanmaz, birikimin üstüne koyarak devam eder.
          </ThemedText>
          {TARGETS.map((building) => (
            <AmountField
              key={building}
              label={targetLabels[building].field}
              placeholder="Hedef yok"
              hint={`${targetLabels[building].amount} şu an ${formatTl(amounts[building])} var.`}
              {...field(building)}
            />
          ))}
        </>
      )}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  preview: {
    gap: Spacing.one,
  },
});
