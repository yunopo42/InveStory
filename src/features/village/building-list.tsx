import { goalPictures } from '@/assets/images/places/manifest';
import { ISLAND_BUILDINGS, OPTIONAL_ISLANDS } from '@/engine';
import { buildingInfo, islandNames, structureNames } from '@/shared/finance/building-info';
import { missingPlan } from '@/shared/finance/building-need';
import { pictureOf } from '@/shared/finance/pictures';
import type { VillageState } from '@/shared/types';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { ListRow } from '@/shared/ui/list-row';
import { ThemedText } from '@/shared/ui/themed-text';

import type { GoalPlace } from './world/places';
import { regionPlaces } from './world/regions';

interface BuildingListProps {
  village: VillageState;
  goals: readonly GoalPlace[];
  /** Posta Kulesi'nde onay bekleyen kayıt sayısı. */
  drafts: number;
  onSelect: (id: string) => void;
}

/** Köyün yazılı hâli: 3D açılamayan cihazlar ve sade görünüm isteyenler için. */
export function BuildingList({ village, goals, drafts, onSelect }: BuildingListProps) {
  return (
    <>
      {village.islands.map((island) => (
        <Card key={island}>
          <ThemedText type="heading" accessibilityRole="header">
            {islandNames[island]}
          </ThemedText>
          {ISLAND_BUILDINGS[island].map((id) => {
            const state = village.buildings[id];
            const waiting = drafts > 0 ? `${drafts} kayıt` : 'Bekleyen yok';
            return (
              <ListRow
                key={id}
                title={buildingInfo[id].name}
                detail={buildingInfo[id].meaning}
                picture={pictureOf(state)}
                onPress={() => onSelect(id)}
                trailing={
                  <ThemedText type="smallBold">
                    {id === 'post' ? waiting : (missingPlan(state) ?? `Seviye ${state.level}`)}
                  </ThemedText>
                }
              />
            );
          })}
        </Card>
      ))}
      <Card>
        <ThemedText type="heading" accessibilityRole="header">
          İsteğe bağlı adalar
        </ThemedText>
        {OPTIONAL_ISLANDS.map((island) => {
          const open = village.islands.includes(island);
          const region = regionPlaces.find((place) => place.island === island);
          return (
            <ListRow
              key={island}
              title={islandNames[island]}
              detail={ISLAND_BUILDINGS[island].map((id) => buildingInfo[id].name).join(', ')}
              onPress={() => region && onSelect(region.id)}
              trailing={
                open ? <ThemedText type="smallBold">Açık</ThemedText> : <Icon name="cloud" themeColor="textSecondary" />
              }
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
