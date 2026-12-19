import * as THREE from 'three';
import { Geo, rnd } from './geo';
import { grimeMat } from './grime';

/*
 Timber in the Ganga (stage 3). The river brings down what the monsoon tore out up-country:
   Logs       trunks afloat, riding low, coming down with the current at whoever swims against it. Each is a pooled
              mesh (a trunk with the stubs of its branches and a broken end), rolling a little and turning slowly as it
              comes. `hits` says whether one has reached a swimmer.
   makeSnag   a dead tree lodged against one of the barrage's piers, bare branches out of the water: what the boy holds
              on to.
*/
const POOL = 12;

interface Log { m: THREE.Mesh; on: boolean; x: number; z: number; vx: number; vz: number; yaw: number; spin: number; len: number; r: number; roll: number; spent: boolean; ph: number }

export class Logs {
  readonly group = new THREE.Group();
  private logs: Log[] = [];
  private t = 0;

  constructor(private level: number) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true });
    for (let i = 0; i < POOL; i++) {
      const len = 3.2 + rnd(i * 3.7) * 2.4, r = 0.2 + rnd(i * 5.1) * 0.13;
      const m = new THREE.Mesh(trunk(len, r, i), mat);
      m.castShadow = true;
      m.visible = false;
      this.group.add(m);
      this.logs.push({ m, on: false, x: 0, z: 0, vx: 0, vz: 0, yaw: 0, spin: 0, len, r, roll: 0, spent: false, ph: rnd(i) * 6.28 });
    }
  }

  /** a log put in the water at (x, z), going (vx, vz) m/s, lying across `yaw` (its length along that heading) */
  spawn(x: number, z: number, vx: number, vz: number, yaw: number): void {
    const l = this.logs.find((q) => !q.on);
    if (!l) return;
    Object.assign(l, { on: true, x, z, vx, vz, yaw, spin: (Math.random() - 0.5) * 0.25, roll: Math.random() * 6.28, spent: false });
    l.m.visible = true;
  }

  /** the logs in the water now (a test's eyes) */
  live(): { x: number; z: number; yaw: number; len: number }[] { return this.logs.filter((l) => l.on && !l.spent).map((l) => ({ x: l.x, z: l.z, yaw: l.yaw, len: l.len })); }

  /** every log gone (the stretch done, or begun again) */
  clear(): void { for (const l of this.logs) { l.on = false; l.m.visible = false; } }

  /**
   * A log that has reached a swimmer at (x, z) (a circle of r) now: it is spent (it hits once), knocked round and
   * slowed. Null: none.
   */
  hits(x: number, z: number, r: number): { vx: number; vz: number } | null {
    for (const l of this.logs) {
      if (!l.on || l.spent) continue;
      const ax = Math.sin(l.yaw), az = Math.cos(l.yaw), dx = x - l.x, dz = z - l.z;
      const along = Math.max(-l.len / 2, Math.min(l.len / 2, dx * ax + dz * az));
      if (Math.hypot(dx - ax * along, dz - az * along) > r + l.r) continue;
      l.spent = true;
      l.spin = (along > 0 ? 1 : -1) * 1.1;
      const hit = { vx: l.vx, vz: l.vz };
      l.vx *= 0.55; l.vz *= 0.55;
      return hit;
    }
    return null;
  }

  /** `gone(x, z)`: past where they matter (into the barrage): taken away */
  update(dt: number, gone: (x: number, z: number) => boolean): void {
    this.t += dt;
    for (const l of this.logs) {
      if (!l.on) continue;
      l.x += l.vx * dt; l.z += l.vz * dt;
      l.yaw += l.spin * dt;
      l.spin *= Math.max(0, 1 - dt * 0.8);
      l.roll += dt * 0.25;
      if (gone(l.x, l.z)) { l.on = false; l.m.visible = false; continue; }
      l.m.position.set(l.x, this.level - l.r * 0.35 + Math.sin(this.t * 1.6 + l.ph) * 0.035, l.z);
      l.m.rotation.set(0, l.yaw, Math.sin(l.roll) * 0.25, 'YXZ');
    }
  }
}

/** a trunk lying along z, `len` long: not straight, thicker at the butt, a broken end, stubs of branches */
function trunk(len: number, r: number, seed: number): THREE.BufferGeometry {
  const g = new Geo();
  const N = 5, pts: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) pts.push(new THREE.Vector3((rnd(seed * 9.1 + i) - 0.5) * r * 0.9, (rnd(seed * 4.3 + i) - 0.5) * r * 0.5, -len / 2 + (len * i) / N));
  const tone = ['#6b5a45', '#5f5142', '#75634c'][seed % 3];
  for (let i = 0; i < N; i++) {
    const r0 = r * (1.12 - 0.3 * (i / N)), r1 = r * (1.12 - 0.3 * ((i + 1) / N));
    g.add(limb(pts[i], pts[i + 1], r0, r1), tone);
  }
  // the ends: pale broken wood
  g.sphere(pts[0].x, pts[0].y, pts[0].z, r * 1.08, '#a08a68', 1, 1, 0.35);
  g.sphere(pts[N].x, pts[N].y, pts[N].z, r * 0.8, '#a08a68', 1, 1, 0.5);
  // stubs
  for (let k = 0; k < 3; k++) {
    const i = 1 + Math.floor(rnd(seed * 2.2 + k) * (N - 1)), a = rnd(seed + k * 3.3) * 6.28, L = 0.25 + rnd(seed * 1.7 + k) * 0.45;
    const from = pts[i].clone(), to = from.clone().add(new THREE.Vector3(Math.cos(a) * L, Math.abs(Math.sin(a)) * L * 0.8 + 0.1, (rnd(seed + k) - 0.3) * 0.4));
    g.add(limb(from, to, r * 0.32, r * 0.2), tone);
  }
  return g.build();
}

/** a tapered length of wood from a to b */
function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number): THREE.BufferGeometry {
  const d = b.clone().sub(a), L = d.length() || 1e-3;
  const geo = new THREE.CylinderGeometry(r1, r0, L, 8, 1, false);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().divideScalar(L)));
  geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return geo;
}

/**
 * A dead tree caught on a pier: its trunk from `foot` (against the pier) out and a little up to `tip`, in the river
 * at `level`; bare boughs off it, one of them level and just over the water near the tip: `hold` is where a hand takes
 * it (world). Built at the origin's frame: add the group to the world as it is.
 */
export function makeSnag(foot: THREE.Vector3, tip: THREE.Vector3, level: number): { group: THREE.Group; hold: THREE.Vector3 } {
  const g = new Geo(), group = new THREE.Group();
  const dir = tip.clone().sub(foot), len = dir.length();
  dir.normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const at = (k: number, s = 0, up = 0) => foot.clone().lerp(tip, k).addScaledVector(side, s).add(new THREE.Vector3(0, up, 0));
  const tone = '#6a5a47', pale = '#8d7c64';
  // the trunk: half under at the pier, rising to break the surface, its root plate against the concrete
  const N = 6;
  for (let i = 0; i < N; i++) {
    const a = at(i / N, Math.sin(i * 1.3) * 0.15, level - 0.25 + 0.5 * (i / N) - foot.y), b = at((i + 1) / N, Math.sin((i + 1) * 1.3) * 0.15, level - 0.25 + 0.5 * ((i + 1) / N) - foot.y);
    g.add(limb(a, b, 0.34 - 0.2 * (i / N), 0.34 - 0.2 * ((i + 1) / N)), i % 2 ? tone : '#5f5040');
  }
  for (let k = 0; k < 6; k++) {
    const a = at(0, 0, level - 0.2 - foot.y), ang = (k / 6) * 6.28;
    g.add(limb(a, a.clone().addScaledVector(side, Math.cos(ang) * 0.9).add(new THREE.Vector3(0, Math.sin(ang) * 0.9, 0)).addScaledVector(dir, -0.3), 0.12, 0.04), '#4f4336');
  }
  // boughs: up and out, forked
  const bough = (k: number, s: number, up: number, L: number) => {
    const a = at(k, 0, level - 0.25 + 0.5 * k - foot.y), b = a.clone().addScaledVector(side, s * L * 0.7).add(new THREE.Vector3(0, up * L, 0)).addScaledVector(dir, L * 0.35);
    g.add(limb(a, b, 0.11, 0.05), tone);
    g.add(limb(b, b.clone().addScaledVector(side, s * L * 0.3).add(new THREE.Vector3(0, L * 0.45, 0)), 0.05, 0.02), pale);
    g.add(limb(b, b.clone().addScaledVector(dir, L * 0.5).add(new THREE.Vector3(0, L * 0.15, 0)), 0.045, 0.02), pale);
  };
  bough(0.3, 1, 0.9, 1.6); bough(0.45, -1, 0.7, 1.9); bough(0.62, 1, 0.55, 1.5); bough(0.8, -1, 0.8, 1.2);
  // the one he holds: off the trunk near its end, level, a hand's reach over the water
  const h0 = at(0.86, 0, level + 0.18 - foot.y), h1 = h0.clone().addScaledVector(side, 1.5).addScaledVector(dir, 0.5).setY(level + 0.42);
  g.add(limb(h0, h1, 0.07, 0.04), tone);
  g.add(limb(h1, h1.clone().addScaledVector(side, 0.5).add(new THREE.Vector3(0, 0.35, 0)), 0.04, 0.015), pale);
  const m = new THREE.Mesh(g.build(), grimeMat({ vertexColors: true, roughness: 0.97 }, { dirt: 0.5, streak: 0, crack: 0.7, grain: 0.8, water: level }));
  m.castShadow = true;
  group.add(m);
  group.userData.passable = true;
  void len;
  return { group, hold: h0.clone().lerp(h1, 0.72) };
}
