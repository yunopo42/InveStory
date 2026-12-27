import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from 'react';
import { StyleSheet, View as NativeView } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  PointerType,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';

import { listenVillageEvents } from '@/shared/finance/village-events';
import type { AvatarId, IslandId, VillageState } from '@/shared/types';
import { tapFeedback } from '@/shared/ui/haptics';

import type { GroundPoint, Size, View } from './camera';
import { CameraRig } from './camera-rig';
import { buildingPlaces, tagUnder, type GoalPlace, type Place } from './places';
import { islandPlaces, isClosed, regionPlaces } from './regions';
import { useBrowserInput } from './use-browser-input';
import { VillageWorld } from './village-world';
import { WorldCanvas } from './world-canvas';

/** Başka adada oynayan olay bu kadar saniye gösterilir. */
const GLANCE_SECONDS = 11;
/** Kapanan adanın üstü örtülünce köye dönülür. */
const FAREWELL_SECONDS = 3.4;

/** Haritanın dışındaki düğmelerin kamerayı yönettiği yer. */
export interface MapHandle {
  goTo: (island: IslandId) => void;
}

interface VillageMapProps {
  ref?: Ref<MapHandle>;
  village: VillageState;
  goals: readonly GoalPlace[];
  /** Köyde yaşayan karakter. */
  avatar: AvatarId | null;
  selected: Place | null;
  /** Boş yere dokununca `null`. */
  onSelect: (place: Place | null) => void;
  /** Karaktere dokununca. */
  onResident: () => void;
  /** Kameranın baktığı ada değişince. */
  onIsland: (island: IslandId) => void;
  /** Sekme ekrandayken `true`. */
  active: boolean;
  night: boolean;
  still: boolean;
  /** Altta açılan kart yüzünden seçilen yerin kaydırılacağı piksel. */
  lift: number;
  /** Açılış perdesi kalkarken `true` olur; kamera köye iner, bulutlar dağılır. */
  entering: boolean;
  /** Köy ve binalar çizilmeye hazır. */
  onReady: () => void;
  onError: () => void;
  children: (tags: TagProps) => ReactNode;
}

/** İsim etiketlerini çizen bileşenin haritadan aldıkları. */
export interface TagProps {
  view: SharedValue<View>;
  /** Karakterin önünde durduğu bina. */
  occupied: SharedValue<string | null>;
  /** Karakterin başının üstü. */
  resident: SharedValue<Required<GroundPoint> | null>;
  size: Size;
  onWidth: (id: string, width: number) => void;
  onSelect: (place: Place) => void;
}

/** Sürüklenen, yakınlaşan ve dokunulan 3D köy. */
export function VillageMap({
  ref,
  village,
  goals,
  avatar,
  selected,
  onSelect,
  onResident,
  onIsland,
  active,
  night,
  still,
  lift,
  entering,
  onReady,
  onError,
  children,
}: VillageMapProps) {
  const [world] = useState(() => new VillageWorld(still));
  const [rig] = useState(() => new CameraRig(still));
  const [size, setSize] = useState<Size | null>(null);
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const view = useSharedValue<View>(rig.view);
  const occupied = useSharedValue<string | null>(null);
  const resident = useSharedValue<Required<GroundPoint> | null>(null);
  const [tagWidths] = useState(() => new Map<string, number>());
  const area = useRef<ComponentRef<typeof NativeView>>(null);
  useBrowserInput(area, rig);

  useEffect(() => world.setNight(night), [world, night]);
  // Hedefler önce: gemi, köyün geri kalanından alçakta durur.
  useEffect(() => world.setGoals(goals), [world, goals]);
  useEffect(() => world.setVillage(village), [world, village]);
  const islands = useRef(village.islands);
  useEffect(() => {
    const before = islands.current;
    islands.current = village.islands;
    rig.setOpen(village.islands);
    const opened = village.islands.find((id) => !before.includes(id));
    if (opened) {
      rig.goTo(opened);
      world.welcome(opened);
    } else if (before.some((id) => !village.islands.includes(id))) rig.leave(FAREWELL_SECONDS);
  }, [world, rig, village.islands]);
  useImperativeHandle(ref, () => ({ goTo: (island) => rig.goTo(island) }), [rig]);
  useEffect(() => world.setResident(avatar), [world, avatar]);

  useEffect(() => {
    world
      .load()
      .then(() => world.settled())
      .then(() => {
        setReady(true);
        onReady();
      })
      .catch(onError);
    return () => world.dispose();
  }, [world, onReady, onError]);
  // Köy bir kez açılır: hazır olduğunda, ekranın boyutu belliyken ve perde kalkarken.
  const enters = entering && ready && size !== null && !entered;
  useEffect(() => {
    if (!enters) return;
    rig.enter();
    world.enter();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Sahnenin başladığını işaretler.
    setEntered(true);
  }, [world, rig, enters]);

  useEffect(() => {
    if (!active) return;
    return listenVillageEvents((event) => {
      world.play(event);
      const stage = world.stageOf(event);
      if (stage) rig.show(stage, GLANCE_SECONDS);
    });
  }, [world, rig, active]);

  useEffect(() => {
    world.select(selected);
    if (selected) rig.focus({ x: selected.x, y: selected.y, half: selected.half }, lift);
    else rig.unfocus();
  }, [world, rig, selected, lift]);

  const pan = usePanGesture({
    minDistance: 6,
    runOnJS: true,
    onUpdate: ({ changeX, changeY }) => rig.drag(changeX, changeY),
    onDeactivate: ({ velocityX, velocityY }) => rig.release(velocityX, velocityY),
  });
  const pinch = usePinchGesture({
    runOnJS: true,
    onUpdate: ({ scaleChange, focalX, focalY }) => rig.zoom(scaleChange, { left: focalX, top: focalY }),
  });
  const choose = useCallback(
    (place: Place | null) => {
      const isle = islandPlaces.find(({ id }) => id === place?.id);
      if (isle) rig.goTo(isle.island);
      else onSelect(place);
    },
    [rig, onSelect]
  );
  const pick = useCallback(
    (left: number, top: number) => {
      if (!size) return;
      const point = { left, top };
      if (world.touchesResident(point, rig.view, size)) {
        tapFeedback();
        world.greetResident();
        onResident();
        return;
      }
      const open = village.islands;
      const places = [
        ...buildingPlaces.filter(({ island }) => open.includes(island)),
        ...goals,
        ...regionPlaces.filter((place) => isClosed(place, open)),
        ...islandPlaces.filter(({ island }) => open.includes(island)),
      ];
      const tag = tagUnder(point, places, tagWidths, rig.view, size, world.occupied);
      const place = tag ?? world.pick(point, rig.view, size);
      // Açık bir kart varken boş yere dokunmak onu kapatır, karakteri yürütmez.
      if (!place && !selected && world.sendResident(point, rig.view, size)) tapFeedback();
      else choose(place);
    },
    [size, village.islands, goals, tagWidths, world, rig, choose, selected, onResident]
  );
  const setTagWidth = useCallback(
    (id: string, width: number) => void tagWidths.set(id, width),
    [tagWidths]
  );
  // Telefonda etikete dokunmayı `tap` karşılar; burası klavye, ekran okuyucu ve fare içindir.
  const selectTag = useCallback(
    (place: Place) => {
      if (!rig.justDragged) choose(place);
    },
    [rig, choose]
  );
  const tap = useTapGesture({
    maxDistance: 10,
    runOnJS: true,
    onActivate: ({ x, y, pointerType }) => {
      // Webde Enter tuşu da dokunma gibi gelir; onu odaktaki etiket kendisi karşılar.
      if (pointerType !== PointerType.KEY) pick(x, y);
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch, tap);

  return (
    <GestureHandlerRootView style={styles.fill}>
      <GestureDetector gesture={gesture}>
        <NativeView
          ref={area}
          collapsable={false}
          style={styles.fill}
          onLayout={({ nativeEvent }) => {
            const { width, height } = nativeEvent.layout;
            // Webde gizlenen sekmenin boyutu sıfırlanır.
            if (width === 0 || height === 0) return;
            rig.resize({ width, height });
            setSize({ width, height });
          }}>
          {size && (
            <NativeView style={styles.canvas}>
              <WorldCanvas
                world={world}
                rig={rig}
                view={view}
                occupied={occupied}
                resident={resident}
                onIsland={onIsland}
                active={active}
              />
            </NativeView>
          )}
          {/* Etiketler de hareket alanının içinde: üstlerinden başlayan sürükleme köyü kaydırır. */}
          {size && (
            <NativeView style={[StyleSheet.absoluteFill, styles.overlay]}>
              {children({ view, occupied, resident, size, onWidth: setTagWidth, onSelect: selectTag })}
            </NativeView>
          )}
        </NativeView>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  canvas: {
    flex: 1,
    pointerEvents: 'none',
  },
  overlay: {
    overflow: 'hidden',
    pointerEvents: 'box-none',
  },
});
