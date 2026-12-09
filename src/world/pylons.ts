import * as THREE from 'three';
import { Geo } from './geo';
import type { MapData, P2 } from './types';

/*
 The high-tension line over the river (OSM power=line, its towers power=tower): lattice towers of galvanised angle iron,
 as the one that stands over Atal Ghat's parking: four legs splayed on concrete chimneys, braced in X's, narrowing to a
 waist, three cross-arms each side with strings of insulators hanging from them, a peak for the earth wire. The conductors
 sag between the towers. A tower standing in the river gets a concrete well under it.
*/

const STEEL = '#8e9395';
/** the cross-arms: height, reach */
const ARMS: [number, number][] = [[25, 5.6], [30, 6.6], [35, 4.8]];
const WAIST = 25, TOP = 37, PEAK = 40;
const halfW = (y: number) => (y < WAIST ? 3.8 - 2.8 * (y / WAIST) : 1.0);

export interface PylonsBuild {
  group: THREE.Group;
  walls: { ring: P2[]; h: number; base: number; camH: number; thin: boolean }[];
  /** the towers' feet (x, z), for the city to keep its houses and trees off */
  spots: P2[];
}

/** where a tower stands: the line's vertices inside the area (those past its edge only carry the wires off it) */
export function towerSpots(map: MapData): P2[] {
  const [x0, z0, x1, z1] = map.bounds;
  return map.power_lines.flatMap((l) => l.pts.filter(([x, z]) => x > x0 + 20 && x < x1 - 20 && z > z0 + 20 && z < z1 - 20));
}

export function buildPylons(map: MapData, wet: (x: number, z: number) => boolean): PylonsBuild {
  const group = new THREE.Group();
  const walls: PylonsBuild['walls'] = [];
  const spots = towerSpots(map);
  const g = new Geo(), conc = new Geo();
  const wires: number[] = [];
  const isTower = (p: P2) => spots.some(([x, z]) => x === p[0] && z === p[1]);
  for (const line of map.power_lines) {
    const pts = line.pts;
    // each vertex's frame: along (the bisector of the line in and out) and across (the arms)
    const frames = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      return { x: p[0], z: p[1], dx, dz, cx: -dz, cz: dx, base: wet(p[0], p[1]) ? 1.2 : 0 };
    });
    frames.forEach((f, i) => { if (isTower(pts[i])) tower(g, conc, f, walls); });
    // the wires: six conductors (three each side, under the insulators) and two earth wires from the peak
    const hangs = (f: typeof frames[number]) => [
      ...ARMS.flatMap(([y, r]) => [-1, 1].map((s) => [f.x + f.cx * s * r, f.base + y - 2.6, f.z + f.cz * s * r])),
      ...[-1, 1].map((s) => [f.x + f.cx * s * 1.4, f.base + PEAK - 0.5, f.z + f.cz * s * 1.4]),
    ];
    for (let i = 0; i < frames.length - 1; i++) {
      const A = hangs(frames[i]), B = hangs(frames[i + 1]);
      const span = Math.hypot(frames[i + 1].x - frames[i].x, frames[i + 1].z - frames[i].z), sag = span * 0.03;
      const N = Math.max(8, Math.round(span / 12));
      for (let w = 0; w < A.length; w++) {
        for (let k = 0; k < N; k++) {
          for (const t of [k / N, (k + 1) / N]) {
            wires.push(A[w][0] + (B[w][0] - A[w][0]) * t, A[w][1] + (B[w][1] - A[w][1]) * t - sag * 4 * t * (1 - t), A[w][2] + (B[w][2] - A[w][2]) * t);
          }
        }
      }
    }
  }
  if (!g.empty) {
    const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.55 }));
    m.castShadow = true;
    group.add(m);
  }
  if (!conc.empty) {
    const m = new THREE.Mesh(conc.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  if (wires.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    group.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#2a2b2c' })));
  }
  return { group, walls, spots };
}

function tower(g: Geo, conc: Geo, f: { x: number; z: number; dx: number; dz: number; cx: number; cz: number; base: number }, walls: PylonsBuild['walls']): void {
  // local (across, y, along) to the world
  const P = (a: number, y: number, l: number) => new THREE.Vector3(f.x + f.cx * a + f.dx * l, f.base + y, f.z + f.cz * a + f.dz * l);
  const R = (p: THREE.Vector3, q: THREE.Vector3, r: number) => g.rod(p, q, r, STEEL, 4);
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  // the river's tower: a concrete well up out of the water
  if (f.base > 0) conc.cyl(f.x, -9, f.z, 5.2, 9 + f.base, '#9d978b', 20);
  // the chimneys the legs stand in
  for (const [sa, sl] of corners) {
    const p = P(sa * halfW(0), 0, sl * halfW(0));
    conc.box(p.x, f.base + 0.25, p.z, 0.75, 0.7, 0.75, '#a39d90');
    walls.push({ ring: [[p.x - 0.4, p.z - 0.4], [p.x + 0.4, p.z - 0.4], [p.x + 0.4, p.z + 0.4], [p.x - 0.4, p.z + 0.4]], h: f.base + 6, base: f.base - 1, camH: 0, thin: true });
  }
  // the legs and their bracing, section by section
  const ys = [0, 3.6, 7, 10.2, 13, 15.6, 18, 20.2, 22.4, WAIST, 27.5, 30, 32.5, 35, TOP];
  for (let k = 0; k < ys.length - 1; k++) {
    const y0 = ys[k], y1 = ys[k + 1], w0 = halfW(y0), w1 = halfW(y1);
    for (let c = 0; c < 4; c++) {
      const [a0, l0] = corners[c], [a1, l1] = corners[(c + 1) % 4];
      R(P(a0 * w0, y0, l0 * w0), P(a0 * w1, y1, l0 * w1), 0.07);                      // the leg
      R(P(a0 * w0, y0, l0 * w0), P(a1 * w1, y1, l1 * w1), 0.03);                      // the X on this face
      R(P(a1 * w0, y0, l1 * w0), P(a0 * w1, y1, l0 * w1), 0.03);
      if (k % 2 === 0) R(P(a0 * w1, y1, l0 * w1), P(a1 * w1, y1, l1 * w1), 0.03);      // a horizontal
    }
  }
  // the cross-arms: a horizontal girder each side, tapering to its tip, a tie up from the tip; insulators hanging
  for (const [y, reach] of ARMS) {
    for (const s of [-1, 1]) {
      const tip = P(s * reach, y, 0);
      R(P(s * 1.0, y, -1.0), tip, 0.04); R(P(s * 1.0, y, 1.0), tip, 0.04);
      R(P(s * 1.0, y + 1.8, 0), tip, 0.035);
      for (let k = 1; k < 4; k++) {
        const a = 1 + (reach - 1) * (k / 4);
        R(P(s * a, y, -(1 - k / 4)), P(s * a, y, 1 - k / 4), 0.025);
        R(P(s * a, y, 0), P(s * a, y + 1.8 * (1 - k / 4), 0), 0.025);
      }
      const ins = P(s * reach, y - 0.05, 0), low = P(s * reach, y - 2.6, 0);
      g.rod(ins, low, 0.09, '#5c5247', 6);
      for (let k = 1; k < 9; k++) { const q = ins.clone().lerp(low, k / 9); g.cyl(q.x, q.y - 0.03, q.z, 0.16, 0.05, '#6b5d50', 8); }
    }
  }
  // the peak, for the earth wires
  for (const [sa, sl] of corners) R(P(sa * 1.0, TOP, sl * 1.0), P(sa * 0.2, PEAK, sl * 0.2), 0.04);
  for (const s of [-1, 1]) R(P(s * 0.2, PEAK - 0.4, 0), P(s * 1.4, PEAK - 0.5, 0), 0.035);
  // a red-and-white danger board on a leg
  const p = P(-halfW(2.5) - 0.02, 2.5, -halfW(2.5) * 0.3);
  g.box(p.x, p.y, p.z, 0.04, 0.35, 0.3, '#c8362c', Math.atan2(-f.cz, f.cx));
}
