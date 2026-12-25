import { Color, DynamicDrawUsage, Group, InstancedMesh, Object3D } from 'three';

import type { WorldMaterials } from './materials';
import type { MeshPart } from './models';
import { MODEL_SCALE } from './read-model';

interface Particle {
  x: number;
  y: number;
  z: number;
  /** Saniyedeki hız. */
  dx: number;
  dy: number;
  dz: number;
  gravity: number;
  age: number;
  life: number;
  size: number;
  spin: number;
}

const LIMIT = 100;
const PARTY = ['#FFD34E', '#FF7FA5', '#5CC8E0', '#8CCB66', '#FFFFFF'];
const DUST = ['#E9DCBF', '#D9C79F'];

/** Kısa ömürlü parçacıklar: altın sıçraması, inşaat tozu ve havai fişek. */
export class Effects {
  readonly group = new Group();
  private readonly pools: Record<'coin' | 'spark', { mesh: InstancedMesh; particles: Particle[] }>;
  private readonly pending: { delay: number; run: () => void }[] = [];
  private readonly dummy = new Object3D();

  constructor(parts: readonly MeshPart[], materials: WorldMaterials) {
    const pool = (name: 'coin' | 'spark') => {
      const { geometry } = parts.find((part) => part.name === name) as MeshPart;
      const mesh = new InstancedMesh(geometry, name === 'coin' ? materials.body : materials.spark, LIMIT);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      // Renk alanı, gölgelendirici ilk kez derlenmeden var olmalı.
      if (name === 'spark') for (let i = 0; i < LIMIT; i += 1) mesh.setColorAt(i, new Color('#FFFFFF'));
      this.group.add(mesh);
      return { mesh, particles: [] as Particle[] };
    };
    this.pools = { coin: pool('coin'), spark: pool('spark') };
  }

  /** Yukarı sıçrayıp düşen altınlar. */
  coins(x: number, y: number, height: number, count = 9): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      this.add('coin', {
        x, y: height, z: -y,
        dx: Math.cos(angle) * 0.7, dy: 2.8 + Math.random() * 0.7, dz: Math.sin(angle) * 0.7,
        gravity: 5.2, age: 0, life: 1.1, size: 2.1, spin: 7,
      });
    }
  }

  dust(x: number, y: number, height = 0.1, count = 14): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      this.add('spark', {
        x: x + Math.cos(angle) * 0.7, y: height, z: -y + Math.sin(angle) * 0.7,
        dx: Math.cos(angle) * 0.5, dy: 0.5 + Math.random() * 0.4, dz: Math.sin(angle) * 0.5,
        gravity: 0.5, age: 0, life: 0.9, size: 1.7, spin: 0,
      }, DUST[i % DUST.length]);
    }
  }

  fireworks(x: number, y: number): void {
    [0, 0.6, 1.2, 1.9].forEach((delay, burst) => {
      this.pending.push({
        delay,
        run: () => {
          const offset = (burst % 2 ? 1 : -1) * 0.7;
          for (let i = 0; i < 22; i += 1) {
            const around = i * 2.4;
            const up = 1 - (2 * (i + 0.5)) / 22;
            const flat = Math.sqrt(1 - up * up);
            this.add('spark', {
              x: x + offset, y: 2.3 + burst * 0.2, z: -y + offset,
              dx: Math.cos(around) * flat * 1.5, dy: up * 1.5 + 0.5, dz: Math.sin(around) * flat * 1.5,
              gravity: 1.3, age: 0, life: 1.6, size: 1.9, spin: 0,
            }, PARTY[burst % PARTY.length]);
          }
        },
      });
    });
  }

  update(delta: number): void {
    for (const item of [...this.pending]) {
      item.delay -= delta;
      if (item.delay <= 0) {
        this.pending.splice(this.pending.indexOf(item), 1);
        item.run();
      }
    }
    for (const { mesh, particles } of Object.values(this.pools)) {
      if (particles.length === 0 && mesh.count === 0) continue;
      // Yeri boşalan parçacığın yerine sondaki geçer, rengi de onunla taşınır.
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const item = particles[i];
        item.age += delta;
        if (item.age < item.life) continue;
        const last = particles.length - 1;
        if (mesh.instanceColor && i !== last) {
          const color = new Color();
          mesh.getColorAt(last, color);
          mesh.setColorAt(i, color);
          mesh.instanceColor.needsUpdate = true;
        }
        particles[i] = particles[last];
        particles.pop();
      }
      particles.forEach((item, i) => {
        item.dy -= item.gravity * delta;
        item.x += item.dx * delta;
        item.y += item.dy * delta;
        item.z += item.dz * delta;
        const left = 1 - item.age / item.life;
        this.dummy.position.set(item.x, item.y, item.z);
        this.dummy.rotation.set(item.age * item.spin + i, 0, item.age * item.spin * 0.6);
        this.dummy.scale.setScalar(MODEL_SCALE * item.size * Math.min(1, left * 2.5));
        this.dummy.updateMatrix();
        mesh.setMatrixAt(i, this.dummy.matrix);
      });
      mesh.count = particles.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private add(kind: 'coin' | 'spark', particle: Particle, color?: string): void {
    const { mesh, particles } = this.pools[kind];
    if (particles.length >= LIMIT) return;
    particles.push(particle);
    if (color) {
      mesh.setColorAt(particles.length - 1, new Color(color));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
