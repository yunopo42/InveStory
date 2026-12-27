import {
  BufferAttribute,
  BufferGeometry,
  Group,
  MathUtils,
  Mesh,
  Raycaster,
  RingGeometry,
  Vector3,
  type Object3D,
} from 'three';

import {
  buildingModels,
  characterModels,
  cloudsModel,
  dragonModel,
  goalModels,
  heldModel,
  islandModel,
  lifeModel,
  newBuildingModels,
  regionModels,
  villagerModel,
} from '@/assets/models/manifest';
import type { VillageEvent } from '@/shared/finance/village-events';
import type { AvatarId, BudgetStatus, BuildingType, IslandId, VillageState } from '@/shared/types';

import { Boat } from './boat';
import { project, unproject, type GroundPoint, type ScreenPoint, type Size, type View } from './camera';
import { HOME } from './cloud-plan';
import { CloudSea } from './cloud-sea';
import { DragonActor } from './dragon-actor';
import { Effects } from './effects';
import { WorldMaterials } from './materials';
import { createModel, loadModel } from './models';
import {
  buildingPlace,
  buildingPlaces,
  castlePerch,
  den,
  placesUnder,
  SEA_LEVEL,
  TAG_MIN_ZOOM,
  type GoalPlace,
  type Place,
} from './places';
import { isleOf } from './isles';
import { isClosed, regionModelKey, regionPlaces } from './regions';
import { Resident, RESIDENT_HEIGHT } from './resident';
import { roadHeight, strollPoint } from './roads';
import { Surroundings } from './surroundings';
import { Villagers, type Load } from './villagers';

const STROLLERS = 9;
const POP_SECONDS = 0.55;
/** Karaktere dokunma alanı: ekrandaki en küçük yarı genişlik, zemindeki yarı genişlik ve üstte altta pay. */
const TOUCH = { pixels: 18, ground: 0.26, spare: 8 };
/** Bütçe bayrağı taşımayan binalar. */
const NO_FLAG: readonly BuildingType[] = ['castle', 'bank', 'treasury', 'investment', 'farm', 'post'];

interface Structure {
  place: Place;
  moduleId: number;
  model: Group | null;
  status: BudgetStatus | null;
  /** Büyüyüp yerine oturma hareketinin kalan saniyesi. */
  pop: number;
}

/**
 * Köyün 3D sahnesi. React'ten bağımsızdır: ekran yalnızca köyün durumunu ve olayları verir,
 * her karede `update` çağrılır.
 */
export class VillageWorld {
  readonly root = new Group();
  readonly materials = new WorldMaterials();
  private readonly structures = new Map<string, Structure>();
  private readonly marker = createMarker(this.materials);
  /** Karakterin gönderildiği yer. */
  private readonly aim = createAim(this.materials);
  private goals: readonly GoalPlace[] = [];
  private dragon: DragonActor | null = null;
  private villagers: Villagers | null = null;
  private readonly resident: Resident;
  private boat: Boat | null = null;
  private avatar: AvatarId | null = null;
  private effects: Effects | null = null;
  private clouds: CloudSea | null = null;
  private surroundings: Surroundings | null = null;
  /** Adaların kıyısındaki köpükler. */
  private readonly foams: Object3D[] = [];
  private islands: readonly IslandId[] = ['home', 'dragon'];
  private castleLevel = 1;
  private farmLevel = 1;
  /** Süren bina yüklemeleri. */
  private readonly loading = new Set<Promise<void>>();
  private mood: VillageState['dragon']['mood'] = 'calm';
  private time = 0;
  /** Sahne kurulmadan gelen olaylar. */
  private waiting: VillageEvent[] = [];
  private disposed = false;

  /** `still`: kullanıcı cihazda hareketi azaltmışsa köy kıpırdamaz. */
  constructor(private readonly still: boolean) {
    this.marker.visible = false;
    this.resident = new Resident(this.materials, still);
    this.aim.visible = false;
    this.root.add(this.marker, this.aim, this.resident.group);
  }

  /** Ada, bulutlar, ejderha ve köylüleri yükler. Binalar `setVillage` ile gelir. */
  async load(): Promise<void> {
    // Ekran sökülüp aynı sahneyle yeniden kurulabilir.
    this.disposed = false;
    const [island, dragon, villager, clouds, life] = await Promise.all(
      [islandModel, dragonModel, villagerModel, cloudsModel, lifeModel].map(loadModel)
    );
    if (this.disposed || this.dragon) return;
    const ground = createModel(island, this.materials);
    this.addFoam(ground);
    this.dragon = new DragonActor(dragon, this.materials, castlePerch(this.castleLevel), den, this.still);
    this.dragon.setMood(this.mood);
    this.effects = new Effects(villager, this.materials);
    this.clouds = new CloudSea(clouds, this.materials, this.islands, this.still);
    this.root.add(ground, this.dragon.group, this.dragon.shadow, this.effects.group, this.clouds.group);
    this.loadRegions();
    const boat = new Boat(life, this.materials);
    this.resident.setBoat(boat);
    this.root.add(boat.group);
    this.boat = boat;
    if (!this.still) {
      const strolls = buildingPlaces.filter(({ island }) => island === 'home');
      this.villagers = new Villagers(villager, life, this.materials, strolls, STROLLERS);
      this.root.add(this.villagers.group);
      this.surroundings = new Surroundings(life, this.materials);
      this.surroundings.setFarmLevel(this.farmLevel);
      this.root.add(this.surroundings.group);
      for (const [id, { model }] of this.structures) if (model) this.surroundings.setChimney(id, model);
    }
    const waiting = this.waiting;
    this.waiting = [];
    waiting.forEach((event) => this.play(event));
  }

  /** Görünen binaların hepsi yerine oturunca biter. */
  async settled(): Promise<void> {
    while (this.loading.size > 0) await Promise.all(this.loading);
  }

  /** Açılış: köyün üstündeki bulutlar dağılır, ejderha uçarak kaleye döner. */
  enter(): void {
    this.clouds?.cover(HOME);
    this.clouds?.part(HOME);
    this.dragon?.comeHome();
  }

  setNight(night: boolean): void {
    this.materials.setNight(night);
  }

  setVillage({ islands, buildings, dragon }: VillageState): void {
    this.islands = islands;
    this.clouds?.setOpen(islands);
    for (const place of buildingPlaces) {
      if (!islands.includes(place.island)) continue;
      const { level, status } = buildings[place.id];
      const hasFlag = !NO_FLAG.includes(place.id);
      const unplanned = status === 'no-budget' ? newBuildingModels[place.id] : undefined;
      this.setStructure(place, unplanned ?? buildingModels[place.id][level], hasFlag ? status : null);
    }
    this.farmLevel = buildings.farm.level;
    this.surroundings?.setFarmLevel(this.farmLevel);
    this.castleLevel = buildings.castle.level;
    this.dragon?.setHome(castlePerch(this.castleLevel));
    this.mood = dragon.mood;
    this.dragon?.setMood(dragon.mood);
  }

  /** Kullanıcının seçtiği karakter; `null` ise köyde görünmez. */
  setResident(avatar: AvatarId | null): void {
    if (avatar === this.avatar) return;
    this.avatar = avatar;
    if (!avatar) {
      this.resident.leave();
      return;
    }
    Promise.all([characterModels[avatar], heldModel].map(loadModel))
      .then(([person, held]) => {
        // Beklerken başka karakter seçilmiş olabilir.
        if (!this.disposed && this.avatar === avatar) this.resident.wear(person, held, this.materials);
      })
      // Okunamazsa köy karaktersiz çalışmaya devam eder.
      .catch(() => {});
  }

  /** Yoldaki karakterin yeri; evindeyse `null`. */
  get traveller(): GroundPoint | null {
    return this.resident.traveller;
  }

  /** Karakterin önünde durduğu bina; etiketi ona yer açar. */
  get occupied(): BuildingType | null {
    return this.resident.standingAt;
  }

  /** Karakterin başının üstü; konuşma balonu orada durur. Köyde değilse `null`. */
  get residentTop(): Required<GroundPoint> | null {
    const at = this.resident.position;
    return at && { ...at, z: at.z + RESIDENT_HEIGHT };
  }

  /** Karaktere mi dokunuldu. Önünü bir bina örtüyorsa binaya dokunulmuştur. */
  touchesResident(point: ScreenPoint, view: View, size: Size): boolean {
    const at = this.resident.position;
    // Köye uzaktan bakarken karakter parmağın altında seçilemeyecek kadar küçüktür.
    if (!at || view.zoom < TAG_MIN_ZOOM) return false;
    const feet = project(at, view, size);
    const head = project({ ...at, z: at.z + RESIDENT_HEIGHT }, view, size);
    const across = Math.abs(point.left - feet.left);
    if (across > Math.max(TOUCH.pixels, TOUCH.ground * view.zoom)) return false;
    if (point.top > feet.top + TOUCH.spare || point.top < head.top - TOUCH.spare) return false;

    const height = at.z + RESIDENT_HEIGHT / 2;
    const middle = project({ ...at, z: height }, view, size);
    const caster = rayAt(middle, view, size);
    const { origin, direction } = caster.ray;
    const depth = new Vector3(at.x, height, -at.y).sub(origin).dot(direction);
    return !this.placesAt(middle, view, size).some(({ id }) => {
      const model = this.structures.get(id)?.model;
      return model && caster.intersectObject(model).some(({ distance }) => distance < depth);
    });
  }

  greetResident(): void {
    this.resident.greet();
  }

  /** Karakteri dokunulan yola gönderir. Orası yol değilse ya da köyde karakter yoksa `false`. */
  sendResident(point: ScreenPoint, view: View, size: Size): boolean {
    const target = strollPoint(unproject(point, view, size), this.islands);
    if (!target || !this.resident.position) return false;
    this.resident.walkTo(target);
    return true;
  }

  setGoals(goals: readonly GoalPlace[]): void {
    this.goals = goals;
    for (const place of goals) this.setStructure(place, goalModels[place.structure][place.stage], null);
    const known = new Set<string>([...buildingPlaces, ...goals].map(({ id }) => id));
    for (const id of [...this.structures.keys()]) if (!known.has(id)) this.removeStructure(id);
  }

  private removeStructure(id: string): void {
    const model = this.structures.get(id)?.model;
    if (model) this.root.remove(model);
    this.structures.delete(id);
    this.surroundings?.clearChimney(id);
  }

  /** Kapanan adanın binaları, bulutlar üstünü örtünce kalkar. */
  private clearClosedIslands(): void {
    for (const { id, island } of buildingPlaces) {
      if (this.islands.includes(island) || !this.structures.has(id)) continue;
      const region = regionPlaces.find((place) => place.island === island);
      if (region && this.clouds?.hides(region.id)) this.removeStructure(id);
    }
  }

  /** Yeni açılan adaya karakter kayıkla geçer. */
  welcome(island: IslandId): void {
    const [first] = Object.keys(isleOf(island).plots) as BuildingType[];
    if (this.avatar && first) this.resident.visit(first);
    this.dragon?.cheer();
  }

  /** Olay başka adada oynuyorsa o ada; kamera onu gösterir. */
  stageOf({ kind }: VillageEvent): IslandId | null {
    return kind === 'investment' || kind === 'transfer' ? 'dragon' : null;
  }

  select(place: Place | null): void {
    // Bulutların altındaki bölgenin arsası yoktur, çerçeve çizilmez.
    const region = regionPlaces.some(({ id }) => id === place?.id);
    this.marker.visible = place !== null && !region;
    if (!place || region) return;
    const goal = this.goals.find(({ id }) => id === place.id);
    this.marker.position.set(place.x, goal?.structure === 'ship' ? SEA_LEVEL + 0.03 : 0.035, -place.y);
    this.marker.scale.set(place.half + 0.1, 1, place.half + 0.1);
    this.pop(place.id);
  }

  /** Ekranda dokunulan bina ya da inşaat; ejderhaya dokunmak nöbet tuttuğu Kale'yi seçer. */
  pick(point: ScreenPoint, view: View, size: Size): Place | null {
    const ray = rayAt(point, view, size);
    return (
      this.placesAt(point, view, size).find(({ id }) => {
        const model = this.structures.get(id)?.model;
        const touchable = [model, id === 'castle' ? this.dragon?.group : null];
        return touchable.some((item) => item && ray.intersectObject(item).length > 0);
      }) ??
      placesUnder(point, regionPlaces.filter((place) => isClosed(place, this.islands)), view, size)[0] ??
      null
    );
  }

  private placesAt(point: ScreenPoint, view: View, size: Size): Place[] {
    const built = buildingPlaces.filter(({ island }) => this.islands.includes(island));
    return placesUnder<Place>(point, [...built, ...this.goals], view, size);
  }

  /** Para hareketini köyde canlandırır. */
  play(event: VillageEvent): void {
    if (!this.effects) {
      this.waiting.push(event);
      return;
    }
    const goal = this.goals.find(({ id }) => id === event.goalId);
    // Adası bu arada kapanan binanın yerini kale tutar.
    const spot = this.islands.includes(buildingPlace(event.building).island) ? event.building : 'castle';
    switch (event.kind) {
      case 'income':
        this.carry('farm', buildingPlace('bank'), ['goods', 'gold', 'goods'], 'coins');
        if (this.avatar) this.resident.collect();
        break;
      case 'expense':
        // Para kaleden çıkar; binası olmayan harcama evden kaleye gelir.
        this.carry(spot === 'castle' ? 'housing' : 'castle', buildingPlace(spot), ['gold'], 'coins');
        if (this.avatar) this.resident.visit(spot);
        break;
      case 'investment':
        this.carry('bank', buildingPlace('investment'), ['gold', 'gold', 'gold'], 'coins');
        this.dragon?.visitDen();
        break;
      case 'transfer':
        // Kendi hesapları arasındaki para adadan çıkmaz.
        this.carry('treasury', buildingPlace('bank'), ['gold'], 'none');
        break;
      case 'saving':
        this.carry('castle', goal ?? buildingPlace(spot), ['wood', 'gold'], 'dust');
        break;
      case 'goal-completed':
        this.carry('castle', goal ?? buildingPlace(spot), ['wood', 'gold', 'wood'], 'party');
        break;
      case 'post':
        // Ekstredeki kayıtlar tek tek oynamaz, hepsi için tek kutlama olur.
        this.carry('castle', buildingPlace('post'), ['goods', 'gold', 'goods'], 'party');
        break;
    }
  }

  update(delta: number): void {
    // Sekme arka plandan dönünce tek dev adım atılmasın.
    const step = Math.min(delta, 0.1);
    this.time += step;
    if (!this.still) {
      const wave = 1 + Math.sin(this.time * 0.9) * 0.0045;
      for (const foam of this.foams) foam.scale.set(wave / 2048, 1 / 2048, wave / 2048);
      this.materials.foam.opacity = 0.75 + Math.sin(this.time * 0.9) * 0.25;
    }
    for (const structure of this.structures.values()) {
      if (!structure.model || structure.pop <= 0) continue;
      structure.pop = Math.max(0, structure.pop - step);
      const part = 1 - structure.pop / POP_SECONDS;
      const bounce = Math.sin(part * Math.PI * 3) * Math.exp(-part * 3.2) * 0.13;
      structure.model.scale.set(1 - bounce * 0.4, 1 + bounce, 1 - bounce * 0.4);
    }
    this.clouds?.update(step);
    this.clearClosedIslands();
    if (!this.still) this.boat?.update(step);
    this.surroundings?.update(step);
    this.villagers?.update(step);
    this.resident.update(step);
    this.showAim();
    this.dragon?.update(step);
    this.effects?.update(step);
  }

  /** Gönderildiği yerde, karakter varana kadar nefes alan halka. */
  private showAim(): void {
    const at = this.resident.aim;
    this.aim.visible = at !== null;
    if (!at) return;
    this.aim.position.set(at.x, roadHeight(at) + 0.03, -at.y);
    this.aim.scale.setScalar(this.still ? 1 : 1 + Math.sin(this.time * 6) * 0.14);
  }

  dispose(): void {
    this.disposed = true;
    this.materials.dispose();
  }

  /** Çevredeki adalar köyün açılışını bekletmez; biri okunamazsa yalnızca bulutları görünür. */
  private loadRegions(): void {
    for (const place of regionPlaces) {
      loadModel(regionModels[regionModelKey(place)])
        .then((parts) => {
          if (this.disposed) return;
          const model = createModel(parts, this.materials);
          model.position.set(place.x, 0, -place.y);
          this.addFoam(model);
          this.root.add(model);
        })
        .catch(() => {});
    }
  }

  private addFoam(ground: Object3D): void {
    const foam = ground.getObjectByName('foam');
    if (foam) this.foams.push(foam);
  }

  private setStructure(place: Place, moduleId: number, status: BudgetStatus | null): void {
    const current = this.structures.get(place.id);
    if (current && current.moduleId === moduleId) {
      current.status = status;
      current.place = place;
      if (current.model) this.dress(current, current.model);
      return;
    }
    const structure: Structure = { place, moduleId, status, model: current?.model ?? null, pop: 0 };
    this.structures.set(place.id, structure);
    const task = loadModel(moduleId)
      .then((parts) => {
        // Beklerken seviye yeniden değişmiş olabilir.
        if (this.disposed || this.structures.get(place.id) !== structure) return;
        const upgraded = structure.model !== null;
        if (structure.model) this.root.remove(structure.model);
        structure.model = createModel(parts, this.materials);
        this.dress(structure, structure.model);
        this.root.add(structure.model);
        this.surroundings?.setChimney(place.id, structure.model);
        if (upgraded) {
          this.pop(place.id);
          this.effects?.dust(place.x, place.y);
        }
      })
      // Tek bir bina okunamazsa köyün kalanı çalışmaya devam eder.
      .catch(() => void this.structures.delete(place.id))
      .finally(() => this.loading.delete(task));
    this.loading.add(task);
  }

  private dress({ place, status }: Structure, model: Group): void {
    const afloat = this.goals.some(({ id, structure }) => id === place.id && structure === 'ship');
    model.position.set(place.x, afloat ? SEA_LEVEL : 0, -place.y);
    const flag = model.getObjectByName('flag') as Mesh | undefined;
    if (flag && status) flag.material = this.materials.flags[status];
  }

  private pop(id: string): void {
    const structure = this.structures.get(id);
    if (structure && !this.still) structure.pop = POP_SECONDS;
  }

  private carry(
    from: BuildingType,
    to: Place,
    loads: Load[],
    ending: 'coins' | 'dust' | 'party' | 'none'
  ): void {
    const arrive = () => {
      this.pop(to.id);
      if (ending === 'coins') this.effects?.coins(to.x, to.y, to.height * 0.85);
      if (ending === 'dust') this.effects?.dust(to.x, to.y);
      if (ending === 'party') {
        this.effects?.fireworks(to.x, to.y);
        this.dragon?.celebrate();
      }
      if (ending === 'dust') this.dragon?.cheer();
    };
    // Hareket azaltılmışken olay ekrandaki sayılardan okunur.
    this.villagers?.send({ from: buildingPlace(from), to, loads, onArrive: arrive });
  }
}

/** Seçilen arsayı çevreleyen altın çerçeve. */
function createMarker(materials: WorldMaterials): Mesh {
  const outer = 1;
  const inner = 0.93;
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const points = [outer, inner].flatMap((size) => corners.flatMap(([x, z]) => [x * size, 0, z * size]));
  const index = [0, 1, 2, 3].flatMap((i) => {
    const next = (i + 1) % 4;
    return [i, i + 4, next, next, i + 4, next + 4];
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(index);
  return new Mesh(geometry, materials.marker);
}

function createAim(materials: WorldMaterials): Mesh {
  const ring = new Mesh(new RingGeometry(0.15, 0.22, 28), materials.marker);
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

/** Ekrandaki noktadan sahneye bakan ışın. */
function rayAt(point: ScreenPoint, view: View, size: Size): Raycaster {
  const { x, y } = unproject(point, view, size);
  const offset = new Vector3(CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z);
  return new Raycaster(new Vector3(x, 0, -y).add(offset), offset.clone().negate().normalize());
}

/** Kameranın haritaya uzaklığı. Görüş aralığı bundan türer; ayrı ayarlanırsa haritanın arkası kesilir. */
const CAMERA_DISTANCE = 90;
export const CAMERA_RANGE = { near: 1, far: CAMERA_DISTANCE * 2 };

/** Kameranın baktığı yönde, sahnenin dışında kalan uzaklık. */
export const CAMERA_OFFSET = (() => {
  const distance = CAMERA_DISTANCE;
  const flat = (distance * Math.sin(MathUtils.degToRad(60))) / Math.SQRT2;
  return { x: flat, y: distance * Math.cos(MathUtils.degToRad(60)), z: flat };
})();
