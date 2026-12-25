import { buildingPictures, goalPictures } from '@/assets/images/places/manifest';
import { buildingInfo, structureNames } from '@/shared/finance/building-info';
import type { VillageState } from '@/shared/types';
import { Card } from '@/shared/ui/card';
import { ListRow } from '@/shared/ui/list-row';
import { ThemedText } from '@/shared/ui/themed-text';

import { buildingPlaces, type GoalPlace } from './world/places';

interface BuildingListProps {
  village: VillageState;
  goals: readonly GoalPlace[];
  onSelect: (id: string) => void;
}

/** Köyün yazılı hâli: 3D açılamayan cihazlar ve sade görünüm isteyenler için. */
export function BuildingList({ village, goals, onSelect }: BuildingListProps) {
  return (
    <>
      <Card>
        {buildingPlaces.map(({ id }) => {
          const { level } = village.buildings[id];
          return (
            <ListRow
              key={id}
              title={buildingInfo[id].name}
              detail={buildingInfo[id].meaning}
              picture={buildingPictures[id][level - 1]}
              onPress={() => onSelect(id)}
              trailing={<ThemedText type="smallBold">{`Seviye ${level}`}</ThemedText>}
            />
          );
        })}
      </Card>
      {goals.length > 0 && (
        <Card>
          {goals.map(({ id, goal, structure, stage, percent }) => (
            <ListRow
              key={id}
              title={goal.title}
              detail={structureNames[structure]}
              picture={goalPictures[structure][stage]}
              onPress={() => onSelect(id)}
              trailing={<ThemedText type="smallBold">{`%${percent}`}</ThemedText>}
            />
          ))}
        </Card>
      )}
    </>
  );
}
