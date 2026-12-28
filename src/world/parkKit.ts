import * as THREE from 'three';
import { walkAlong } from './city';
import { Bulbs, Geo, litMat, rnd } from './geo';
import { makeGroundMaterial } from './ground';
import { MeshBuilder } from './meshBuilder';
import { NIGHT } from './night';
import type { SolidRing, Solid } from './solid';
import type { P2 } from './types';

/*
 What Kanpur's parks have in common, for the places built one at a time from references (tulsiUpvan.ts and after):
 globe lamps, slatted benches, clipped hedges, royal palms, steel rails, the low wall with a grille between pillars, paved
 walks. One ground mesh, one mesh of things, the bulbs; everything that stops a walker is tagged for the collision world.
*/
export const C = (h: string): THREE.Color => new THREE.Color(h);
export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const PAVE = '#b3aea3', RED = '#a9543f', RED_D = '#8f4233', STEEL = '#b9bfc4', GREEN = '#2f5d3a', WHITE = '#efeae0', IRON = '#2c3530';

/** how far (x, z) is from a line of points */
export function lineDist(x: number, z: number, pts: P2[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
/** a smooth line through the points (Catmull-Rom), n steps a span */
export function smooth(pts: P2[], n = 8): P2[] {
  const out: P2[] = [], at = (i: number): P2 => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) {
    const t = k / n, [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const f = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export class ParkKit {
  readonly group = new THREE.Group();
  readonly mb = new MeshBuilder();
  readonly geo = new Geo();
  readonly bulbs = new Bulbs();
  readonly solid: Solid[] = [];
  readonly rings: SolidRing[] = [];
  readonly mat = litMat({ roughness: 0.6, metalness: 0.05 });

  /** a globe lamp on a dark green post (lit at night) */
  lamp(x: number, z: number, h = 3.6): void {
    this.geo.cyl(x, 0, z, 0.1, 0.5, GREEN, 8, 0.07).cyl(x, 0.5, z, 0.05, h - 0.5, GREEN, 6).sphere(x, h + 0.2, z, 0.24, NIGHT ? '#fff4d0' : '#f4f1e6');
    if (NIGHT) this.bulbs.add(x, h + 0.2, z, '#ffe2a8', -1, 5);
    this.solid.push([x, z, 0.12, h]);
  }
  /** a solar lamp: a grey pole, a panel tilted on top, the lamp on an arm */
  solarLamp(x: number, z: number, ry = 0): void {
    const g = this.geo, c = Math.cos(ry), s = Math.sin(ry);
    g.cyl(x, 0, z, 0.07, 5.4, '#8d9399', 6);
    g.add(new THREE.BoxGeometry(1.3, 0.05, 0.8), '#1d2a44', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.45, ry, 0)).setPosition(x, 5.55, z));
    g.rod(V(x, 4.7, z), V(x + s * 0.9, 4.85, z + c * 0.9), 0.03, '#8d9399', 4).box(x + s * 1.0, 4.82, z + c * 1.0, 0.3, 0.08, 0.5, NIGHT ? '#fff4d0' : '#e6e3da', ry);
    if (NIGHT) this.bulbs.add(x + s * 1.0, 4.75, z + c * 1.0, '#f4f6ff', -1, 6);
    this.solid.push([x, z, 0.1, 5.4]);
  }
  /** a slatted bench on iron ends, its back to +x of its own turning */
  bench(x: number, z: number, ry: number): void {
    const g = this.geo, c = Math.cos(ry), s = Math.sin(ry);
    for (const u of [-0.75, 0.75]) g.box(x + s * u, 0.25, z + c * u, 0.06, 0.5, 0.5, IRON, ry);
    for (const v of [-0.14, 0, 0.14]) g.box(x + c * v, 0.47, z - s * v, 0.11, 0.035, 1.7, '#8a6238', ry);
    for (const y of [0.68, 0.84]) g.box(x + c * 0.24, y, z - s * 0.24, 0.035, 0.1, 1.7, '#8a6238', ry);
    this.solid.push([x, z, 0.5, 0.9]);
  }
  /** a clipped hedge along a line, box by box */
  hedge(pts: P2[], h = 0.9, w = 0.8, col = '#3f7a3d'): void {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      this.geo.box((a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2, w, h, L + 0.1, col, Math.atan2(b[0] - a[0], b[1] - a[1]));
    }
    this.rings.push({ ring: pts, h, thin: true });
  }
  /** a royal palm: a grey trunk swelling at its middle, a green crown shaft, drooping fronds */
  palm(x: number, z: number, h01 = rnd(x * 0.7 + z * 1.3)): void {
    const g = this.geo, H = 7 + h01 * 4;
    g.cyl(x, 0, z, 0.3, H * 0.55, '#a39d92', 8, 0.24).cyl(x, H * 0.55, z, 0.24, H * 0.3, '#a8a297', 8, 0.17).cyl(x, H * 0.85, z, 0.17, H * 0.15, '#5f9a4c', 8, 0.11);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + h01 * 5, L = 2.7 + rnd(i + h01 * 9) * 1.0, top = V(x, H, z);
      const tip = V(x + Math.sin(a) * L, H + 0.1 - (i % 3) * 0.75, z + Math.cos(a) * L), mid = V(x + Math.sin(a) * L * 0.5, H + 0.95 - (i % 3) * 0.15, z + Math.cos(a) * L * 0.5);
      g.rod(top, mid, 0.045, '#3f7d3a', 4).rod(mid, tip, 0.03, '#3f7d3a', 4);
      g.add(new THREE.BoxGeometry(0.42, 0.02, L * 0.52), '#4a8f40', new THREE.Matrix4().lookAt(mid, tip, V(0, 1, 0)).setPosition(mid.clone().lerp(tip, 0.5)));
      g.add(new THREE.BoxGeometry(0.36, 0.02, L * 0.5), '#458a3c', new THREE.Matrix4().lookAt(top, mid, V(0, 1, 0)).setPosition(top.clone().lerp(mid, 0.55)));
    }
    this.solid.push([x, z, 0.3, H]);
  }
  /** a flowering shrub: green, with blossom */
  shrub(x: number, z: number, bloom = '#d8437a', r = 1.1): void {
    this.geo.sphere(x, r * 0.8, z, r, '#3f7a3d', 1, 0.85, 1);
    for (let i = 0; i < 7; i++) { const a = i * 2.4, e = 0.3 + rnd(i + x) * 0.9; this.geo.sphere(x + Math.sin(a) * Math.cos(e) * r * 0.9, r * 0.8 + Math.sin(e) * r * 0.75, z + Math.cos(a) * Math.cos(e) * r * 0.9, r * 0.28, bloom); }
    this.solid.push([x, z, r * 0.7, r * 1.6]);
  }
  rod(a: [number, number, number], b: [number, number, number], col: string, r = 0.04): void { this.geo.rod(V(...a), V(...b), r, col, 5); }
  /** a rail of posts and two bars along a line */
  rail(pts: P2[], h = 1.0, col = STEEL, stops = true): void {
    walkAlong(pts, 2.2, (x, z) => this.geo.cyl(x, 0, z, 0.03, h, col, 5), 0.1);
    for (const y of [h * 0.5, h]) for (let i = 0; i < pts.length - 1; i++) this.rod([pts[i][0], y, pts[i][1]], [pts[i + 1][0], y, pts[i + 1][1]], col, 0.024);
    if (stops) this.rings.push({ ring: pts, h, thin: true });
  }
  /** the boundary: a low wall, a grille over it, pillars */
  wall(run: P2[], col = '#d9cdb4'): void {
    const { mb, geo } = this;
    mb.slab(run, 0.3, 0, 0.8, C(col));
    mb.slab(run, 0.36, 0.8, 0.87, C(RED_D));
    mb.slab(run, 0.05, 1.78, 1.84, C(IRON));
    walkAlong(run, 3.2, (x, z, dx, dz) => { const ry = Math.atan2(dx, dz); geo.box(x, 1.02, z, 0.42, 2.04, 0.42, col, ry).box(x, 2.1, z, 0.52, 0.12, 0.52, RED_D, ry); }, 0.2);
    walkAlong(run, 0.16, (x, z) => geo.cyl(x, 0.87, z, 0.012, 0.95, IRON, 3), 0.1);
    this.rings.push({ ring: run, h: 1.9, thin: true });
  }
  /** a walk: paving along a line */
  walk(pts: P2[], w = 3.2, col = PAVE, y = 0.063): void { this.mb.ribbon(pts, w, y, C(col)); }
  /** a board on two posts, the same on both faces */
  board(x: number, z: number, ry: number, w: number, h: number, y: number, mat: THREE.Material): void {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const u of [-1, 1]) this.geo.cyl(x + c * u * w * 0.46, 0, z - s * u * w * 0.46, 0.035, y + h / 2, '#5a5f66', 5);
    for (const f of [0, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x + s * (f ? -0.03 : 0.03), y, z + c * (f ? -0.03 : 0.03)); m.rotation.y = ry + f * Math.PI; this.group.add(m); }
    this.solid.push([x, z, 0.3, y]);
  }
  /** a part that moves: its own mesh in a group */
  part(build: (g: Geo) => void, x = 0, y = 0, z = 0): THREE.Group {
    const g = new Geo();
    build(g);
    const out = new THREE.Group(), m = new THREE.Mesh(g.build(), this.mat);
    m.castShadow = true;
    out.add(m); out.position.set(x, y, z);
    this.group.add(out);
    return out;
  }
  /** build the meshes (call last) */
  finish(): void {
    const ground = new THREE.Mesh(this.mb.build(), makeGroundMaterial());
    ground.receiveShadow = true;
    const things = new THREE.Mesh(this.geo.build(), litMat({ roughness: 0.8, metalness: 0.04 }));
    things.castShadow = things.receiveShadow = true;
    things.userData.solid = this.solid;
    things.userData.solidRings = this.rings;
    this.group.add(ground, things, this.bulbs.object(0.9));
  }
}
