import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ISLAND_BUILDINGS, isSpendingBuilding, spendingSummary, withIslandClosed } from '@/engine';
import { newBuildingPictures } from '@/assets/images/places/manifest';
import { buildingInfo } from '@/shared/finance/building-info';
import { useFinance } from '@/shared/finance/finance-provider';
import { pictureOf } from '@/shared/finance/pictures';
import { formatTl } from '@/shared/format/money';
import { Radius, Spacing } from '@/shared/theme/theme';
import type { OptionalIslandId } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { IslandSheet } from './island-sheet';
import { islandText } from './island-text';
import { PlacePanel, StatRows } from './place-panel';
import type { RegionPlace } from './world/regions';

/** Çevredeki adanın kartı: açılabilen ada açılır ya da kapatılır, ötekiler bulutların altında bekler. */
export function RegionPanel({ region, onClose }: { region: RegionPlace; onClose: () => void }) {
  const { village } = useFinance();
  const { name, island } = region;

  if (island === 'car' || island === 'family') {
    return village?.islands.includes(island) ? (
      <OpenIsland name={name} island={island} onClose={onClose} />
    ) : (
      <ClosedIsland name={name} island={island} onClose={onClose} />
    );
  }
  return (
    <PlacePanel title={name} meaning="Henüz bulutların altında" onClose={onClose}>
      <ThemedText>Bu ada bir güncellemeyle açılacak. O gün bulutlar dağılır, adada yeni yapılar yükselir.</ThemedText>
    </PlacePanel>
  );
}

interface IslandPanelProps {
  name: string;
  island: OptionalIslandId;
  onClose: () => void;
}

function ClosedIsland({ name, island, onClose }: IslandPanelProps) {
  const [opening, setOpening] = useState(false);
  const { about, openLabel } = islandText[island];

  return (
    <PlacePanel title={name} meaning="Bulutların altında, sen isteyince açılır" onClose={onClose}>
      <ThemedText>{about}</ThemedText>
      <Buildings island={island} />
      <ActionButton label={openLabel} primary onPress={() => setOpening(true)} />
      {opening && <IslandSheet island={island} onOpened={onClose} onClose={() => setOpening(false)} />}
    </PlacePanel>
  );
}

function OpenIsland({ name, island, onClose }: IslandPanelProps) {
  const { records, period, startDay, today, replace } = useFinance();
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const { closeLabel, closeQuestion } = islandText[island];
  if (!records) return null;

  const spending = ISLAND_BUILDINGS[island]
    .filter(isSpendingBuilding)
    .map((type) => ({ type, ...spendingSummary(type, records, period, startDay) }));
  const spent = spending.reduce((sum, { spentKurus }) => sum + spentKurus, 0);
  const budget = spending.reduce((sum, { budgetKurus }) => sum + (budgetKurus ?? 0), 0);

  const closeIsland = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await replace({ islands: withIslandClosed(records.islands, island, today) });
      onClose();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <PlacePanel title={name} meaning="Adanın bu dönemi" onClose={onClose}>
      <StatRows
        stats={[
          { label: 'Bu dönem harcanan', value: formatTl(spent) },
          ...(budget > 0 ? [{ label: 'Adanın toplam bütçesi', value: formatTl(budget) }] : []),
        ]}
      />
      <Buildings island={island} />
      {asking && <ThemedText accessibilityLiveRegion="polite">{closeQuestion}</ThemedText>}
      {failed && <ThemedText themeColor="danger">Kaydedilemedi. Tekrar dene.</ThemedText>}
      <View style={styles.buttons}>
        {asking ? (
          <>
            <ActionButton label="Vazgeç" disabled={busy} onPress={() => setAsking(false)} />
            <ActionButton label="Evet, kapat" primary disabled={busy} onPress={closeIsland} />
          </>
        ) : (
          <ActionButton label={closeLabel} onPress={() => setAsking(true)} />
        )}
      </View>
    </PlacePanel>
  );
}

/** Adanın dört binası. */
function Buildings({ island }: { island: OptionalIslandId }) {
  const { village } = useFinance();
  const open = village?.islands.includes(island);

  return (
    <View style={styles.buildings}>
      {ISLAND_BUILDINGS[island].map((type) => {
        const picture = open && village ? pictureOf(village.buildings[type]) : newBuildingPictures[type];
        return (
          <ThemedView key={type} type="background" style={styles.building}>
            {picture && <Image source={picture.source} accessible={false} style={styles.picture} />}
            <ThemedText type="label" style={styles.name}>
              {buildingInfo[type].name}
            </ThemedText>
          </ThemedView>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  buildings: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  building: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.one,
    borderRadius: Radius.small,
    borderCurve: 'continuous',
  },
  picture: {
    width: 56,
    height: 56,
  },
  name: {
    textAlign: 'center',
  },
});
