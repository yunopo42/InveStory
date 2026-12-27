import { useMemo, useState } from 'react';

import { ISLAND_BUILDINGS, budgetFor, isSpendingBuilding, withBudget, withIslandOpened } from '@/engine';
import { newBuildingPictures } from '@/assets/images/places/manifest';
import { buildingInfo, islandNames } from '@/shared/finance/building-info';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { formatTl, readAmount, toAmountInput } from '@/shared/format/money';
import type { OptionalIslandId, SpendingBuildingType } from '@/shared/types';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { AmountField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';
import { ThemedText } from '@/shared/ui/themed-text';

import { movableRecords } from './island-moves';
import { islandText } from './island-text';

interface IslandSheetProps {
  island: OptionalIslandId;
  onOpened: () => void;
  onClose: () => void;
}

/** Ada açma formu: yalnızca o adanın bütçelerini sorar, istenirse bu dönemin kayıtlarını taşır. */
export function IslandSheet({ island, onOpened, onClose }: IslandSheetProps) {
  const { records, period, startDay, today, replace } = useFinance();
  const buildings = ISLAND_BUILDINGS[island].filter(isSpendingBuilding);
  const [limits, setLimits] = useState<Partial<Record<SpendingBuildingType, string>>>(() =>
    // Ada daha önce açıldıysa bütçeleri durur.
    Object.fromEntries(
      buildings.flatMap((type) => {
        const budget = budgetFor(type, records?.budgets ?? [], period);
        return budget ? [[type, toAmountInput(budget.limitKurus)]] : [];
      })
    )
  );
  const [errors, setErrors] = useState<Partial<Record<SpendingBuildingType, string>>>({});
  const movable = useMemo(
    () => movableRecords(island, records?.transactions ?? [], period, startDay),
    [island, records, period, startDay]
  );
  const [moving, setMoving] = useState<'move' | 'keep'>('move');
  const { intro, picture } = islandText[island];

  const submit = async () => {
    if (!records) return false;
    const found: typeof errors = {};
    let budgets = [...records.budgets];
    for (const type of buildings) {
      const input = (limits[type] ?? '').trim();
      const amount = input === '' ? null : readAmount(input);
      if (amount?.error) found[type] = amount.error;
      budgets = withBudget(budgets, type, period, amount?.kurus ?? null);
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return false;

    const moved = new Map(moving === 'move' ? movable.map((item) => [item.id, item]) : []);
    await replace({
      islands: withIslandOpened(records.islands, island, today),
      budgets,
      transactions: records.transactions.map((item) => moved.get(item.id) ?? item),
    });
    onOpened();
    return true;
  };

  return (
    <FormSheet
      title={islandNames[island]}
      picture={newBuildingPictures[picture]}
      submitLabel="Adayı aç"
      onSubmit={submit}
      onClose={onClose}>
      <ThemedText>{intro}</ThemedText>
      {movable.length > 0 && (
        <ChipPicker
          label={`Bu dönem bu adaya ait görünen ${movable.length} kaydın var`}
          hint={
            moving === 'move'
              ? `${formatTl(movable.reduce((sum, item) => sum + item.amountKurus, 0))} yeni binalarına geçer. Eski dönemler olduğu gibi kalır.`
              : 'Eski kayıtların yerinde kalır, yenileri adaya yazılır.'
          }
          options={[
            { value: 'move', label: 'Adaya taşı' },
            { value: 'keep', label: 'Olduğu yerde kalsın' },
          ]}
          selected={moving}
          onSelect={setMoving}
        />
      )}
      {buildings.map((type) => (
        <AmountField
          key={type}
          label={`${buildingInfo[type].name}: ${categoryLabels[type]} (TL)`}
          placeholder="Bütçe yok"
          hint={buildingInfo[type].meaning}
          value={limits[type] ?? ''}
          error={errors[type]}
          onChangeText={(value) => {
            setLimits((current) => ({ ...current, [type]: value }));
            setErrors((current) => ({ ...current, [type]: undefined }));
          }}
        />
      ))}
    </FormSheet>
  );
}
