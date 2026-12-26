import { budgetColors } from '@/shared/finance/budget-text';
import { buildingInfo } from '@/shared/finance/building-info';
import { missingPlan } from '@/shared/finance/building-need';
import type { BuildingState, VillageState } from '@/shared/types';

import { PlaceTag } from './world/place-tag';
import { buildingPlaces, type GoalPlace } from './world/places';
import { regionPlaces } from './world/regions';
import type { TagProps } from './world/village-map';

const statusLabels: Partial<Record<BuildingState['status'], string>> = {
  'near-limit': ', bütçe sınırına yakın',
  'over-limit': ', bütçe sınırının üstünde',
};

interface VillageTagsProps extends TagProps {
  village: VillageState;
  goals: readonly GoalPlace[];
}

export function VillageTags({ village, goals, view, occupied, size, onWidth, onSelect }: VillageTagsProps) {
  return (
    <>
      {buildingPlaces.map((place) => {
        const state = village.buildings[place.id];
        const { level, status } = state;
        const missing = missingPlan(state);
        const warned = status === 'near-limit' || status === 'over-limit';
        const { name, meaning } = buildingInfo[place.id];
        return (
          <PlaceTag
            key={place.id}
            place={place}
            name={name}
            // Durum yalnızca renkle anlatılmaz.
            detail={missing ?? (warned ? `${level} !` : String(level))}
            label={`${name}, ${meaning}, ${missing ?? `seviye ${level}`}${statusLabels[status] ?? ''}`}
            warning={warned ? (budgetColors[status] as 'warning' | 'danger') : undefined}
            view={view}
            occupied={occupied}
            size={size}
            onWidth={(width) => onWidth(place.id, width)}
            onPress={() => onSelect(place)}
          />
        );
      })}
      {goals.map((place) => (
        <PlaceTag
          key={place.id}
          place={place}
          name={place.goal.title}
          detail={`%${place.percent}`}
          label={`${place.goal.title} hedefi, yüzde ${place.percent} hazır`}
          view={view}
          occupied={occupied}
          size={size}
          onWidth={(width) => onWidth(place.id, width)}
          onPress={() => onSelect(place)}
        />
      ))}
      {regionPlaces
        .filter(({ open }) => !open)
        .map((place) => (
          <PlaceTag
            key={place.id}
            place={place}
            name={place.name}
            label={`${place.name}, henüz bulutların altında`}
            view={view}
            occupied={occupied}
            size={size}
            onWidth={(width) => onWidth(place.id, width)}
            onPress={() => onSelect(place)}
          />
        ))}
    </>
  );
}
