import { Color, ColorManagement, DoubleSide, FrontSide, MeshBasicMaterial, type Side } from 'three';

import type { BudgetStatus } from '@/shared/types';

// Modellerin köşe renkleri ekrana olduğu gibi yazılır; aşağıdaki renkler de öyle okunmalı.
ColorManagement.enabled = false;

/** Denizin rengi, sahnenin arka planıyla aynıdır. */
const SEA = '#4FBAD6';
const NIGHT_TINT = '#7C8BD0';

const FLAG_COLORS: Record<BudgetStatus, string> = {
  'no-budget': '#F1E7D2',
  'on-track': '#3FA362',
  'near-limit': '#EFA32B',
  'over-limit': '#D8483A',
};

const TUNICS = ['#C8553D', '#3F7CAC', '#E0A030', '#5B8E5A', '#8A64A8', '#D9789A'];

interface Tinted {
  material: MeshBasicMaterial;
  day: Color;
  night: Color;
}

/**
 * Sahnenin ortak malzemeleri. Işık modellere işlendiği için hiçbiri ışık hesabı yapmaz;
 * gece, renkler koyulaştırılıp cam ve fenerler parlatılarak elde edilir.
 */
export class WorldMaterials {
  // Aşağıdaki malzemeler kendilerini buraya yazar, ilk sırada kalmalı.
  private readonly tinted: Tinted[] = [];

  readonly background = new Color(SEA);
  readonly body = this.create('#FFFFFF');
  readonly membrane = this.create('#FFFFFF', { side: DoubleSide });
  readonly shadow = this.create('#FFFFFF', { transparent: true });
  readonly sea = this.create('#FFFFFF', { transparent: true });
  readonly foam = this.create('#FFFFFF', { transparent: true });
  readonly glass = this.create('#6FB1CC', { vertexColors: false, night: '#FFC765' });
  readonly lamp = this.create('#FFE9BD', { vertexColors: false, night: '#FFDF9A' });
  readonly cloud = this.create('#FFFFFF', { night: '#8E9FE0' });
  readonly spark = this.create('#FFFFFF', { night: '#FFFFFF' });
  readonly marker = this.create('#FFD34E', { vertexColors: false, night: '#FFD34E' });
  readonly tunics = TUNICS.map((color) => this.create(color));
  readonly flags = Object.fromEntries(
    Object.entries(FLAG_COLORS).map(([status, color]) => [status, this.create(color, { side: DoubleSide })])
  ) as Record<BudgetStatus, MeshBasicMaterial>;

  private create(
    day: string,
    options: { night?: string; vertexColors?: boolean; transparent?: boolean; side?: Side } = {}
  ): MeshBasicMaterial {
    const { night, vertexColors = true, transparent = false, side = FrontSide } = options;
    const material = new MeshBasicMaterial({
      color: day,
      vertexColors,
      transparent,
      depthWrite: !transparent,
      side,
      toneMapped: false,
    });
    const dayColor = new Color(day);
    this.tinted.push({
      material,
      day: dayColor,
      night: night ? new Color(night) : dayColor.clone().multiply(new Color(NIGHT_TINT)),
    });
    return material;
  }

  forPart(name: string): MeshBasicMaterial {
    switch (name) {
      case 'shadow':
        return this.shadow;
      case 'sea':
        return this.sea;
      case 'foam':
        return this.foam;
      case 'glass':
        return this.glass;
      case 'lamp':
        return this.lamp;
      case 'flag':
        return this.flags['no-budget'];
      case 'wing_l':
      case 'wing_r':
      case 'gull_wing_l':
      case 'gull_wing_r':
      case 'boat':
      case 'mill':
        return this.membrane;
      default:
        return this.body;
    }
  }

  setNight(night: boolean): void {
    for (const item of this.tinted) item.material.color.copy(night ? item.night : item.day);
    this.background.set(SEA);
    if (night) this.background.multiply(new Color(NIGHT_TINT));
  }

  dispose(): void {
    for (const { material } of this.tinted) material.dispose();
  }
}
