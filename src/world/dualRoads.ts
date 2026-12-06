import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cullFar, splitInstances } from './chunks';
import { densify, nearestOnLine, walkAlong } from './city';
import { makeGroundMaterial, SURF } from './ground';
import { MeshBuilder, sideLine } from './meshBuilder';
import type { ParkSpot } from './props';
import { makeOccupancy } from './streetDetail';
import { makeTrees, type TreeSpot } from './trees';
import { DRIVABLE, hash2, type MapData, type P2, type Road } from './types';

/*
 Divided roads, as Benajhabar Road is under the metro (Harsh Nagar, stage 2): two carriageways of two lanes each, a median
 between them with the metro's piers standing in it, yellow-and-black painted crash barriers along both its edges and
 frangipani and bougainvillea planted between; double-armed lamps down it; pink compound walls (or a low wall with
 green railings) along the stretches where nothing is built on the road; cars and bikes parked at the kerb.

 OSM draws each half as a line down its middle, only ~5.5 m apart for two 10 m roads: drawn as they are, they overlap
 and each half's median lands on the other. spreadDualRoads moves the halves apart to their real widths (the side
 streets meeting them move with them) and the metro's line over the median between them; buildDualRoads dresses them.
*/

const MAJOR = new Set(['trunk', 'primary', 'secondary', 'tertiary']);
/** one half's width (two lanes) */
export const CARRIAGE_W = 8;
/** the median: barriers on both edges, a planted strip, the metro's piers (2.1 m round) between */
export const MEDIAN_W = 3.8;
const SEP = CARRIAGE_W + MEDIAN_W;
/** one-way centrelines this near, running opposite ways: two halves of one road */
const PAIR_MAX = 9;
const HW = CARRIAGE_W / 2;
const MID = HW + MEDIAN_W / 2;      // from a half's centreline to the median's middle

const key = (x: number, z: number) => `${x.toFixed(2)},${z.toFixed(2)}`;
const C = (h: string) => new THREE.Color(h);
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function tangentAt(pts: P2[], i: number): [number, number] {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

/** the nearest point on a road's line, and the line's direction there */
function nearestOn(r: Road, x: number, z: number): { x: number; z: number; d: number; tx: number; tz: number } {
  let best = { x: 0, z: 0, d: Infinity, tx: 1, tz: 0 };
  for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2);
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
    if (d < best.d) best = { x: qx, z: qz, d, tx: dx / L, tz: dz / L };
  }
  return best;
}

/**
 Find the halves of divided roads (one-way main roads running opposite ways side by side), move each to the left by
 what it takes for them to stand SEP apart, and mark them (Road.median, Road.medianRuns: where the other half is
 alongside); then lay the metro's line over the median. Run before anything is built from the map.
*/
export function spreadDualRoads(map: MapData): void {
  const ones = map.roads.filter((r) => r.oneway && MAJOR.has(r.cls) && DRIVABLE.has(r.cls) && !r.bridge);
  const shifts = new Map<string, { x: number; z: number; n: number }>();
  const paired = new Map<Road, boolean[]>();
  for (const r of ones) {
    const flags = r.pts.map(() => false);
    r.pts.forEach(([x, z], i) => {
      const [tx, tz] = tangentAt(r.pts, i), nx = -tz, nz = tx;      // its right
      let best: { d: number } | null = null;
      for (const o of ones) {
        if (o === r) continue;
        const h = nearestOn(o, x, z);
        if (h.d > PAIR_MAX || h.tx * tx + h.tz * tz > -0.7) continue;          // near, and the other way
        if ((h.x - x) * nx + (h.z - z) * nz < 1) continue;                     // on its right: the median's side
        if (!best || h.d < best.d) best = h;
      }
      if (!best) return;
      flags[i] = true;
      const m = (SEP - best.d) / 2;                                            // each half moves away by half the shortfall
      const k = key(x, z), s = shifts.get(k) ?? { x: 0, z: 0, n: 0 };
      s.x -= nx * m; s.z -= nz * m; s.n++;
      shifts.set(k, s);
    });
    paired.set(r, flags);
  }
  if (!shifts.size) return;
  // every road's points there move: the side streets that meet a half keep meeting it
  for (const r of map.roads) {
    r.pts = r.pts.map(([x, z]) => {
      const s = shifts.get(key(x, z));
      return s ? [x + s.x / s.n, z + s.z / s.n] : [x, z];
    });
  }
  for (const [r, flags] of paired) {
    const runs: [number, number][] = [];
    let i0 = -1;
    flags.forEach((f, i) => {
      if (f && i0 < 0) i0 = i;
      if (i0 >= 0 && (!f || i === flags.length - 1)) {
        const i1 = f ? i : i - 1;
        if (i1 > i0) runs.push([i0, i1]);
        i0 = -1;
      }
    });
    if (!runs.length) continue;
    r.w = CARRIAGE_W;
    r.median = MEDIAN_W;
    r.medianRuns = runs;
  }
  // the metro over the median: its line drawn to the median's middle where it runs above the road (eased in and out)
  const centres = medianCentres(map);
  for (const rail of map.rails) {
    if (!(rail.bridge || rail.layer > 0 || rail.kind === 'subway')) continue;
    rail.pts = densify(rail.pts, 8).map(([x, z]) => {
      let best: { x: number; z: number; d: number } | null = null;
      for (const c of centres) {
        const q = nearestOnLine(c, x, z);
        if (!best || q.d < best.d) best = q;
      }
      if (!best) return [x, z];
      const w = smooth(19, 13, best.d);              // (it ran down one half's lanes, or beside the road: either side)
      return [x + (best.x - x) * w, z + (best.z - z) * w];
    });
  }
}

/** the median's middle line, run by run, for each half */
function medianCentres(map: MapData): P2[][] {
  return map.roads.flatMap((r) => (r.medianRuns ?? []).map(([i0, i1]) => sideLine(r.pts.slice(i0, i1 + 1), MID)));
}

/** a polyline's piece from s0 to s1 m along it */
function cut(line: P2[], s0: number, s1: number): P2[] {
  const out: P2[] = [];
  let acc = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 1e-6) continue;
    const a = acc, b = acc + L;
    if (b >= s0 && a <= s1) {
      const t0 = Math.max(0, (s0 - a) / L), t1 = Math.min(1, (s1 - a) / L);
      if (!out.length) out.push([ax + (bx - ax) * t0, az + (bz - az) * t0]);
      out.push([ax + (bx - ax) * t1, az + (bz - az) * t1]);
    }
    acc = b;
    if (acc > s1) break;
  }
  return out;
}
const lengthOf = (line: P2[]) => line.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0);

/** stretches [s0, s1] of a line (sampled every `step` m) where ok() holds, at least `min` long */
function stretches(line: P2[], step: number, min: number, ok: (x: number, z: number, dx: number, dz: number) => boolean): [number, number][] {
  const out: [number, number][] = [];
  let s = 0, start = -1;
  walkAlong(line, step, (x, z, dx, dz) => {
    const good = ok(x, z, dx, dz);
    if (good && start < 0) start = s;
    if (!good && start >= 0) { if (s - start >= min) out.push([start, s - step]); start = -1; }
    s += step;
  }, 0);
  if (start >= 0 && s - start >= min) out.push([start, s - step]);
  return out;
}

export interface DualRoadsBuild {
  group: THREE.Group;
  walls: { ring: P2[]; h: number; base: number; camH: number; thin: boolean }[];
  parking: ParkSpot[];
}

/**
 Dress the divided roads: the median (barriers, soil and plants, gaps where side streets come in, lamps), the walls on
 their empty frontage with trees behind, and parked vehicles. `pillars`: the metro's piers (the plants and lamps keep off
 them); `keep`: ground the site keeps for itself (no walls there); `spots`: landmarks to keep clear of.
*/
export function buildDualRoads(map: MapData, pillars: P2[], keep: ((x: number, z: number) => boolean) | null, spots: P2[]): DualRoadsBuild {
  const group = new THREE.Group();
  const walls: DualRoadsBuild['walls'] = [];
  const parking: ParkSpot[] = [];
  const halves = map.roads.filter((r) => r.median);
  if (!halves.length) return { group, walls, parking };
  const mb = new MeshBuilder();
  const occupied = makeOccupancy(map);

  // where side streets come in: a gap in the median there (and no parked cars, no wall across them)
  const centres = medianCentres(map);
  const gaps: [number, number, number][] = [];
  const others = map.roads.filter((o) => DRIVABLE.has(o.cls) && !o.median && !o.bridge);
  for (const o of others) {
    for (const [x, z] of o.pts) {
      for (const c of centres) {
        const q = nearestOnLine(c, x, z);
        if (q.d < MID + 3) { gaps.push([q.x, q.z, o.w / 2 + 4]); break; }
      }
    }
  }
  const inGap = (x: number, z: number, pad = 0) => gaps.some(([gx, gz, r]) => Math.hypot(gx - x, gz - z) < r + pad);
  const nearPier = (x: number, z: number, r: number) => pillars.some(([px, pz]) => Math.hypot(px - x, pz - z) < r);
  const nearSpot = (x: number, z: number, r: number) => spots.some(([px, pz]) => Math.hypot(px - x, pz - z) < r);
  const nearOtherRoad = (x: number, z: number, pad: number, self: Road) => map.roads.some((o) =>
    o !== self && DRIVABLE.has(o.cls) && !o.bridge && nearestOn(o, x, z).d < o.w / 2 + pad);

  // ---- the median, each half building its own half of it
  const YEL = C('#d9a21e'), BLK = C('#262624'), SOIL = C('#6b5640'), ASPH = C('#3b3a39');
  const BARRIER: P2[] = [[0.05, 0], [0.65, 0], [0.65, 0.1], [0.47, 0.3], [0.43, 0.82], [0.27, 0.82], [0.23, 0.3], [0.05, 0.1]];
  const BED: P2[] = [[0.6, 0], [MEDIAN_W / 2 + 0.02, 0], [MEDIAN_W / 2 + 0.02, 0.2], [0.6, 0.2]];
  const FILL: P2[] = [[MEDIAN_W / 2 + 0.02, 0.055], [0, 0.055]];
  const lamps: [number, number, number][] = [];
  const plants: [number, number, number, number][][] = [[], [], []];    // frangipani, bougainvillea, a low shrub: x, z, turn, size
  for (const r of halves) {
    for (const [i0, i1] of r.medianRuns ?? []) {
      const pts = r.pts.slice(i0, i1 + 1);
      const edge = sideLine(pts, HW), mid = sideLine(pts, MID), L = lengthOf(edge);
      // the stretches between the gaps; the gaps are road
      const keepRuns = stretches(mid, 0.5, 2, (x, z) => !inGap(x, z));
      let at = 0;
      const fill = (a: number, b: number) => { if (b - a > 0.2) { mb.surf = SURF.asphalt; mb.extrude(cut(edge, a, b), FILL, ASPH); mb.surf = SURF.concrete; } };
      for (const [a, b] of keepRuns) {
        fill(at, a);
        at = b;
        mb.surf = SURF.dirt;
        mb.extrude(cut(edge, a, b), BED, SOIL, true, true);
        mb.surf = SURF.concrete;
        // the barrier in painted blocks, a metre each, yellow and black by turns
        let n = Math.floor(hash2(r.id, a) * 2);
        for (let s = a; s < b - 0.05; s += 1.0, n++) mb.extrude(cut(edge, s, Math.min(b, s + 1.0)), BARRIER, n % 2 ? BLK : YEL, true, true);
        // a collision wall along it (low: walkers and drivers are kept to the road)
        const piece = cut(edge, a, b);
        const outer = sideLine(piece, 0.7), inner = sideLine(piece, 0.02);
        walls.push({ ring: [...inner, ...outer.reverse()], h: 0.82, base: 0, camH: 0, thin: false });
        // plants down the middle of the bed, off the piers and the lamps
        const bed = cut(mid, a, b);
        walkAlong(bed, 3.4, (x, z, dx, dz) => {
          const hsh = hash2(x * 1.3, z * 0.7);
          if (hsh < 0.18 || nearPier(x, z, 2.2) || lamps.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 1.6)) return;
          const off = 0.3 + (hash2(z, x) - 0.5) * 0.3;                     // on this half's side of the middle (its left)
          const px = x + dz * off, pz = z - dx * off;
          const kind = hsh < 0.62 ? 0 : hsh < 0.86 ? 1 : 2;
          plants[kind].push([px, pz, hash2(px, pz) * 6.28, 0.8 + hash2(pz, px) * 0.45]);
        }, 1.2 + hash2(r.id, 3) * 2);
        // double-armed lamps every 32 m or so, on the median's middle (one row for both halves)
        walkAlong(bed, 32, (x, z, dx, dz) => {
          if (nearPier(x, z, 4) || lamps.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 14)) return;
          lamps.push([x, z, Math.atan2(dx, dz)]);
        }, 9);
      }
      fill(at, L);
    }
  }
  // the lamps first had to be known for the plants to keep off them: drop any plant that came before its lamp
  for (const list of plants) for (let i = list.length - 1; i >= 0; i--) if (lamps.some(([lx, lz]) => Math.hypot(lx - list[i][0], lz - list[i][1]) < 1.4)) list.splice(i, 1);

  // ---- the walls on the outer side where nothing is built on the road, trees in the compounds behind
  const trees: TreeSpot[] = [];
  const PINK = [C('#d6998b'), C('#dca592'), C('#e2c9a6')], PLINTH = C('#8f6a5c'), CREAM = C('#e6dfcf'), GREEN = C('#3d7449');
  const WALL_U = -(HW + 2.2 + 0.45);                                            // just behind the footpath
  for (const r of halves) {
    const line = sideLine(r.pts, WALL_U);
    const runs = stretches(line, 1, 9, (x, z, dx, dz) => {
      const ox = dz, oz = -dx;                                                   // further out (its left)
      for (const d of [0.4, 2, 4.5]) if (occupied(x + ox * d, z + oz * d)) return false;
      if (keep?.(x, z) || keep?.(x + ox * 3, z + oz * 3) || nearSpot(x, z, 35)) return false;
      return !nearOtherRoad(x, z, 3, r) && !inGap(x, z, 3);
    });
    for (const [a0, b0] of runs) {
      const a = a0 + 0.5, b = b0 - 0.5;
      const run = cut(line, a, b);
      if (run.length < 2) continue;
      const v = hash2(r.id + a, b);
      const ring = [...sideLine(run, 0.25), ...sideLine(run, -0.25).reverse()];
      if (v < 0.68) {
        // a compound wall: plastered brick, pink or cream, a plinth, a coping, piers every 3 m
        const col = PINK[Math.floor(hash2(a, r.id) * PINK.length)];
        mb.extrude(run, [[-0.16, 0], [0.16, 0], [0.16, 0.4], [-0.16, 0.4]], PLINTH, true, true);
        mb.extrude(run, [[-0.13, 0.4], [0.13, 0.4], [0.13, 2.15], [-0.13, 2.15]], col, true, true);
        mb.extrude(run, [[-0.19, 2.15], [0.19, 2.15], [0.19, 2.27], [-0.19, 2.27]], col.clone().multiplyScalar(0.9), true, true);
        walkAlong(run, 3.1, (x, z, dx, dz) => {
          mb.extrude([[x - dx * 0.22, z - dz * 0.22], [x + dx * 0.22, z + dz * 0.22]], [[-0.22, 0], [0.22, 0], [0.22, 2.42], [-0.22, 2.42]], col, true, true);
        }, 0);
        walls.push({ ring, h: 2.3, base: 0, camH: 2.3, thin: false });
        // the compound behind it: trees over the wall
        walkAlong(run, 7.5, (x, z, dx, dz) => {
          const d = 3 + hash2(x, z) * 4, tx = x + dz * d, tz = z - dx * d;
          if (hash2(z, x) < 0.25 || occupied(tx, tz) || keep?.(tx, tz)) return;
          trees.push([tx, tz, hash2(tx, tz)]);
          walls.push({ ring: [[tx - 0.3, tz - 0.3], [tx + 0.3, tz - 0.3], [tx + 0.3, tz + 0.3], [tx - 0.3, tz + 0.3]], h: 3, base: 0, camH: 0, thin: false });
        }, 3);
      } else {
        // a low wall with green railings on it between white piers
        mb.extrude(run, [[-0.15, 0], [0.15, 0], [0.15, 0.75], [-0.15, 0.75]], CREAM, true, true);
        for (const y of [0.86, 1.72]) mb.extrude(run, [[-0.03, y - 0.03], [0.03, y - 0.03], [0.03, y + 0.03], [-0.03, y + 0.03]], GREEN, true, true);
        walkAlong(run, 0.19, (x, z, dx, dz) => {
          mb.extrude([[x - dx * 0.012, z - dz * 0.012], [x + dx * 0.012, z + dz * 0.012]], [[-0.012, 0.75], [0.012, 0.75], [0.012, 1.75], [-0.012, 1.75]], GREEN, true, true);
        }, 0.1);
        walkAlong(run, 2.6, (x, z, dx, dz) => {
          mb.extrude([[x - dx * 0.2, z - dz * 0.2], [x + dx * 0.2, z + dz * 0.2]], [[-0.2, 0], [0.2, 0], [0.2, 1.95], [-0.2, 1.95]], CREAM, true, true);
          mb.extrude([[x - dx * 0.23, z - dz * 0.23], [x + dx * 0.23, z + dz * 0.23]], [[-0.23, 1.95], [0.23, 1.95], [0.23, 2.05], [-0.23, 2.05]], GREEN, true, true);
        }, 0);
        walls.push({ ring, h: 1.8, base: 0, camH: 0, thin: false });
      }
    }
  }

  // ---- parked at the outer kerb: cars, and bikes nose-in, now and then (a third of a full row), clear of the side streets
  const KINDS = [
    { name: 'swift', len: 3.9 }, { name: 'maruti', len: 3.4 }, { name: 'bolero', len: 4.0 }, { name: 'ambassador', len: 4.3 },
    { name: 'pulsar', len: 2.0 }, { name: 'enfield', len: 2.15 }, { name: 'cycle', len: 1.8 },
  ];
  let n = 0;
  for (const r of halves) {
    for (const [i0, i1] of r.medianRuns ?? []) {
      const kerb = sideLine(r.pts.slice(i0, i1 + 1), -(HW - 1.15));
      let gap = 0, seed = r.id % 997;
      walkAlong(kerb, 0.5, (x, z, dx, dz) => {
        gap -= 0.5;
        if (gap > 0 || parking.length >= 18) return;
        seed++;
        const h = hash2(seed * 3.3, r.id), k = h < 0.15 ? -1 : h < 0.7 ? Math.floor(hash2(seed, 7.1) * 4) : 4 + Math.floor(hash2(seed, 5.7) * 3);
        if (k < 0 || inGap(x, z, 6) || nearSpot(x, z, 30) || nearPier(x, z, 3)) { gap = 4 + hash2(seed, 1) * 8; return; }
        const K = KINDS[k], bike = k >= 4;
        gap = (bike ? 1.1 : K.len + 0.9) + (hash2(seed, 4.4) < 0.2 ? 8 + hash2(seed, 2) * 14 : 0);
        if (n++ % 3) return;
        const off = bike ? 0.2 : 0;                                               // toward the kerb (its left)
        parking.push({ kind: K.name, x: x + dz * off, z: z - dx * off, heading: Math.atan2(dx, dz) + (bike ? -1.1 : 0) + (hash2(seed, 9) - 0.5) * 0.08 });
      }, 6);
    }
  }

  const kerbMesh = new THREE.Mesh(mb.build(), makeGroundMaterial());
  kerbMesh.castShadow = true;
  kerbMesh.receiveShadow = true;
  group.add(kerbMesh);
  for (const t of makeTrees(trees)) group.add(t);
  addPlants(group, plants);
  addLamps(group, lamps, walls);
  console.log('divided roads', { halves: halves.length, gaps: gaps.length, lamps: lamps.length, plants: plants.map((p) => p.length), trees: trees.length, parked: parking.length });
  return { group, walls, parking };
}

// ---------------- the median's plants and lamps

/** a geometry with vertex colours: `hex`, each vertex a little lighter or darker (and no uv, so the parts merge) */
function tinted(g: THREE.BufferGeometry, hex: string, jitter = 0): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  ng.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = ng.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 + (hash2(i * 1.7, n + c.r * 31) - 0.5) * 2 * jitter;
    a.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  ng.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return ng;
}
/** a tapering limb from a to b */
function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, hex: string): THREE.BufferGeometry {
  const d = b.clone().sub(a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, 6, 1, true);
  g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(a.x, a.y, a.z);
  return tinted(g, hex, 0.08);
}
/** a soft lump (a low icosahedron, its normals round so it does not look cut), shaped by `m` */
function lump(m: THREE.Matrix4, hex: string, jitter = 0.12): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.getAttribute('position'), nrm = g.getAttribute('normal');
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    nrm.setXYZ(i, v.x, v.y, v.z);
  }
  g.applyMatrix4(m);
  return tinted(g, hex, jitter);
}
const M4 = () => new THREE.Matrix4();
const LEAF_G = ['#3d6b25', '#467629', '#3a6322', '#4f7f2f'];

/** frangipani: a short grey trunk, forking twice into thick bare limbs, a rosette of long paddle leaves at each tip and
 * a cluster of white flowers (yellow at the heart) on some */
function frangipani(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bark = '#8d877c', base = new THREE.Vector3(0, 0, 0), fork = new THREE.Vector3(0.05, 0.85, 0);
  parts.push(limb(base, fork, 0.1, 0.085, bark));
  let tipN = 0;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4, mid = new THREE.Vector3(Math.cos(a) * 0.32, 1.35, Math.sin(a) * 0.32);
    parts.push(limb(fork, mid, 0.07, 0.055, bark));
    for (let j = 0; j < 2; j++) {
      const b = a + (j ? 0.55 : -0.55), s = 0.62 + ((i + j) % 2) * 0.16;
      const tip = new THREE.Vector3(Math.cos(b) * s, 1.78 + ((i * 2 + j) % 3) * 0.14, Math.sin(b) * s);
      parts.push(limb(mid, tip, 0.05, 0.038, bark));
      // the rosette: 6 leaves fanned round the tip, tilted up
      for (let k = 0; k < 6; k++) {
        const t = (k / 6) * Math.PI * 2 + i, L = 0.3 + ((k * 3 + i) % 4) * 0.035;
        const m = M4().makeTranslation(tip.x, tip.y + 0.04, tip.z)
          .multiply(M4().makeRotationY(t)).multiply(M4().makeRotationZ(0.55 + (k % 2) * 0.2))
          .multiply(M4().makeTranslation(L * 0.95, 0, 0)).multiply(M4().makeScale(L, 0.018, L * 0.3));
        parts.push(lump(m, LEAF_G[(k + i + j) % LEAF_G.length]));
      }
      if (tipN++ % 2 === 0) {
        for (let f = 0; f < 3; f++) {
          const fa = f * 2.1 + j, fx = tip.x + Math.cos(fa) * 0.07, fz = tip.z + Math.sin(fa) * 0.07;
          parts.push(lump(M4().makeTranslation(fx, tip.y + 0.17, fz).multiply(M4().makeScale(0.065, 0.025, 0.065)), f ? '#f3eee0' : '#f1e2a8', 0.04));
        }
      }
    }
  }
  return mergeGeometries(parts)!;
}
/** bougainvillea: a loose mound of small leafy clumps, magenta bracts through it and over the top */
function bougainvillea(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39996, rr = 0.15 + (i % 5) * 0.09, y = 0.3 + (i % 4) * 0.2 + (i > 10 ? 0.2 : 0);
    const pink = i % 3 !== 0 || i > 11;
    const s = pink ? 0.16 + (i % 2) * 0.05 : 0.22;
    const m = M4().makeTranslation(Math.cos(a) * rr, y, Math.sin(a) * rr).multiply(M4().makeRotationY(a)).multiply(M4().makeScale(s, s * 0.75, s * 0.9));
    parts.push(lump(m, pink ? (i % 2 ? '#b02c6c' : '#c63d7f') : LEAF_G[i % LEAF_G.length], 0.15));
  }
  parts.push(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 0.5, 0), 0.04, 0.03, '#6b5a44'));
  return mergeGeometries(parts)!;
}
/** a low clipped shrub */
function shrub(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39996, rr = (i % 3) * 0.16;
    const m = M4().makeTranslation(Math.cos(a) * rr, 0.25 + (i % 2) * 0.12, Math.sin(a) * rr).multiply(M4().makeScale(0.26, 0.2, 0.26));
    parts.push(lump(m, LEAF_G[i % LEAF_G.length], 0.15));
  }
  return mergeGeometries(parts)!;
}

function addPlants(group: THREE.Group, plants: [number, number, number, number][][]): void {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const geos = [frangipani(), bougainvillea(), shrub()];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  plants.forEach((list, k) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geos[k], mat, list.length);
    list.forEach(([x, z, turn, s], i) => im.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0.2, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(s, s, s))));
    im.castShadow = true;
    im.receiveShadow = true;
    // in squares, each drawn only when in view and within 220 m
    const sq = splitInstances(im, 120);
    cullFar(sq, 220);
    group.add(sq);
  });
}

/** lamps on the median: a tall grey pole, an arm out over each carriageway, a head on each */
function addLamps(group: THREE.Group, lamps: [number, number, number][], walls: DualRoadsBuild['walls']): void {
  if (!lamps.length) return;
  const pole = new MeshBuilder(), heads = new MeshBuilder();
  const grey = C('#9aa0a4');
  pole.column(0, 0, 0.11, 0, 9.4, grey, 8);
  pole.box(0, 0, 0, 0.4, 0.5, 0.4, C('#7d7f80'));
  for (const s of [-1, 1]) {
    pole.box(s * 1.2, 9.0, 0, 2.4, 0.08, 0.08, grey);
    pole.box(s * 2.25, 8.9, 0, 0.18, 0.18, 0.18, grey);
    heads.box(s * 2.4, 8.75, 0, 0.75, 0.16, 0.32, new THREE.Color(1, 1, 1));
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const [geo, mat] of [
    [pole.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 })],
    [heads.build(), new THREE.MeshBasicMaterial({ color: '#e9e4c8' })],
  ] as [THREE.BufferGeometry, THREE.Material][]) {
    const im = new THREE.InstancedMesh(geo, mat, lamps.length);
    // the arms across the road: x of the lamp along the road's normal
    lamps.forEach(([x, z, h], i) => im.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, h), one)));
    im.castShadow = true;
    group.add(im);
  }
  for (const [x, z] of lamps) walls.push({ ring: [[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]], h: 9, base: 0, camH: 0, thin: false });
}
