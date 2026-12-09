import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { rnd } from './geo';

export interface RoughOpts {
  /** the arrises' chamfer (m); each corner its own, between 0.6x and 1.4x */
  edge?: number;
  /** how far the corners wander (m): faces out of true, a block not quite square */
  jitter?: number;
  /** the chance a corner is knocked off (a chamfer three times the size) */
  chip?: number;
}

/**
 * A block of cut stone or old concrete, sx by sy by sz round its centre: a box with its edges chamfered unevenly (a worn
 * arris, here and there a corner knocked off), its faces a little out of true. Flat-shaded, so the bevels catch the light
 * the way a real step's nosing does; grime.ts rubs them pale.
 */
export function roughBox(sx: number, sy: number, sz: number, seed: number, o: RoughOpts = {}): THREE.BufferGeometry {
  const X = sx / 2, Y = sy / 2, Z = sz / 2;
  const lim = Math.min(X, Y, Z) * 0.8;
  const e = Math.min(o.edge ?? 0.03, lim * 0.6), j = Math.min(o.jitter ?? e * 0.35, lim * 0.15), chip = o.chip ?? 0.12;
  const pts: THREE.Vector3[] = [];
  let k = 0;
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) {
    k++;
    const r = (n: number) => rnd(seed * 13.7 + k * 3.1 + n * 0.71);
    const cut = Math.min(lim, e * (0.6 + r(1) * 0.8) * (r(2) < chip ? 3 : 1));
    const J = () => (r(pts.length + 9) - 0.5) * 2 * j;
    const x = a * X + J(), y = b * Y + J(), z = c * Z + J();
    pts.push(new THREE.Vector3(x - a * cut, y, z - c * cut), new THREE.Vector3(x, y - b * cut, z - c * cut), new THREE.Vector3(x - a * cut, y - b * cut, z));
  }
  return new ConvexGeometry(pts);
}

/** roughBox placed: centred at (x, y, z), turned ry about the vertical */
export function roughAt(x: number, y: number, z: number, sx: number, sy: number, sz: number, seed: number, ry = 0, o?: RoughOpts): [THREE.BufferGeometry, THREE.Matrix4] {
  return [roughBox(sx, sy, sz, seed, o), new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)];
}
