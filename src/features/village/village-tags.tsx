import { budgetColors } from '@/shared/finance/budget-text';
import { buildingInfo, islandNames } from '@/shared/finance/building-info';
import { missingPlan } from '@/shared/finance/building-need';
import type { BuildingState, VillageState } from '@/shared/types';

import { PlaceTag } from './world/place-tag';
import { buildingPlaces, type GoalPlace } from './world/places';
import { islandPlaces, isClosed, regionPlaces } from './world/regions';
import type { TagProps } from './world/village-map';

const statusLabels: Partial<Record<BuildingState['status'], string>> = {
  'near-limit': ', bütçe sınırına yakın',
  'over-limit': ', bütçe sınırının üstünde',
};

interface VillageTagsProps extends TagProps {
  village: VillageState;
  goals: readonly GoalPlace[];
  /** Posta Kulesi'nde onay bekleyen kayıt sayısı. */
  drafts: number;
}

export function VillageTags({ village, goals, drafts, view, occupied, size, onWidth, onSelect }: VillageTagsProps) {
  return (
    <>
      {buildingPlaces.map((place) => {
        if (!village.islands.includes(place.island)) return null;
        const state = village.buildings[place.id];
        const { level, status } = state;
        if (place.id === 'post') {
          const { name, meaning } = buildingInfo.post;
          return (
            <PlaceTag
              key={place.id}
              place={place}
              name={name}
              detail={drafts > 0 ? String(drafts) : undefined}
              label={drafts > 0 ? `${name}, onayını bekleyen ${drafts} kayıt` : `${name}, ${meaning}, şu an yok`}
              view={view}
              occupied={occupied}
              size={size}
              onWidth={(width) => onWidth(place.id, width)}
              onPress={() => onSelect(place)}
            />
          );
        }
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
        .filter((place) => isClosed(place, village.islands))
        .map((place) => (
          <PlaceTag
            key={place.id}
            place={place}
            name={place.name}
            clouded
            label={`${place.name}, bulutların altında`}
            view={view}
            occupied={occupied}
            size={size}
            onWidth={(width) => onWidth(place.id, width)}
            onPress={() => onSelect(place)}
          />
        ))}
      {islandPlaces
        .filter(({ island }) => village.islands.includes(island))
        .map((place) => (
          <PlaceTag
            key={place.id}
            place={place}
            name={islandNames[place.island]}
            label={`${islandNames[place.island]}, yakından bak`}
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
