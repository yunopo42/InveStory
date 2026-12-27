import type { GroundPoint } from './camera';

type Point = Pick<GroundPoint, 'x' | 'y'>;

export function routeLength(route: readonly Point[]): number {
  return route.reduce(
    (sum, point, i) => (i === 0 ? 0 : sum + Math.hypot(point.x - route[i - 1].x, point.y - route[i - 1].y)),
    0
  );
}

/** Bir yolu sabit hızla yürüyen nokta. */
export class Walk {
  private leg = 0;
  private walked = 0;
  private facing: number | null = null;

  constructor(
    private readonly route: readonly Point[],
    readonly speed: number
  ) {
    this.turn();
  }

  get done(): boolean {
    return this.leg >= this.route.length - 1;
  }

  get position(): Point {
    const from = this.route[this.leg];
    const to = this.route[this.leg + 1];
    if (!to) return from;
    const part = this.walked / (this.legLength() || 1);
    return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
  }

  /** Bulunduğu yer ve önünde kalan köşeler. */
  get ahead(): Point[] {
    return [this.position, ...this.route.slice(this.leg + 1)];
  }

  /** Yürüdüğü yön; modeller -y yönüne bakar. Hiç yürünmemişse `null`. */
  get heading(): number | null {
    return this.facing;
  }

  advance(delta: number): void {
    this.walked += this.speed * delta;
    while (!this.done && this.walked >= this.legLength()) {
      this.walked -= this.legLength();
      this.leg += 1;
      this.turn();
    }
    if (this.done) this.walked = 0;
  }

  private legLength(): number {
    const from = this.route[this.leg];
    const to = this.route[this.leg + 1];
    return Math.hypot(to.x - from.x, to.y - from.y);
  }

  private turn(): void {
    const from = this.route[this.leg];
    const to = this.route[this.leg + 1];
    if (to && this.legLength() > 0) this.facing = Math.atan2(to.x - from.x, from.y - to.y);
  }
}
