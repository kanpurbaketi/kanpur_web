import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cullFar, splitInstances } from './chunks';
import { walkAlong } from './city';
import { FOOTPATHS } from './footpaths';
import { grimeMat } from './grime';
import { DRIVABLE, hash2, type MapData } from './types';

/*
 The street's rubbish: what blows into the gutter and lies on the footpaths and verges (polythene bags, chips packets,
 newspaper, bottles, broken kulhads and plastic cups), thicker on the main roads and outside the shops; and the heaps
 where a lane tips its waste against a wall, each on its dark wet stain with its spill round it.
 All instanced: a mesh per kind of thing, cut into squares and left out past a distance (chunks.ts).
*/

const MAJOR = new Set(['trunk', 'primary', 'secondary', 'tertiary']);

/** a seeded random stream */
function rng(seed: number): () => number {
  let a = Math.floor(seed * 4294967296) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** white vertex colours, so the instance colour alone tints it */
function white(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  return g;
}

/** a crumpled lump: a sphere pushed in and out in soft folds, squashed; `detail` 2 for the ones seen close */
function crumple(r: number, sx: number, sy: number, sz: number, seed: number, detail = 2): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.getAttribute('position');
  const R = rng(seed);
  const ph = [R() * 6.3, R() * 6.3, R() * 6.3, R() * 6.3, R() * 6.3];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r;
    // folds: a few waves over the lump, of different sizes (the same for the same corner: it is by its direction)
    const f = 0.92 + 0.2 * Math.sin(x * 3.1 + ph[0]) + 0.18 * Math.sin(y * 3.7 + ph[1]) + 0.18 * Math.sin(z * 4.3 + ph[2])
      + 0.1 * Math.sin((x + z) * 7.1 + ph[3]) + 0.07 * Math.sin((y - x) * 9.3 + ph[4]);
    p.setXYZ(i, p.getX(i) * f * sx, Math.max(p.getY(i) * f * sy, -0.02 * r), p.getZ(i) * f * sz);
  }
  // a soft lump, not a cut gem: the corners' normals shared
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const sm = mergeVertices(g);
  sm.computeVertexNormals();
  return white(sm.toNonIndexed());
}

/** a sheet lying on the ground, creased across the middle and its corners lifted */
function sheet(w: number, d: number, lift: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, d, 2, 2);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2), z = p.getZ(i) / (d / 2);
    p.setY(i, 0.004 + lift * (Math.abs(x) * 0.6 + Math.abs(x * z) * 0.8) - (Math.abs(x) < 0.01 ? lift * 0.3 : 0));
  }
  g.computeVertexNormals();
  return white(g);
}

/** one colour over a whole geometry */
function paint(g: THREE.BufferGeometry, c: number[]): THREE.BufferGeometry {
  const n = g.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** the refuse heap: a low slumped mound of dark muck, covered in bags, rags, paper and peel, each its own colour */
function heapGeometry(): THREE.BufferGeometry {
  const R = rng(0.4183);
  const mound = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = mound.getAttribute('position');
  const lift = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let f = lift.get(k);
    if (f === undefined) lift.set(k, (f = 0.8 + R() * 0.4));
    p.setXYZ(i, x * (y < 0.02 ? 1 : f), y < 0.02 ? 0 : y * 0.34 * f * (1 + 0.3 * x), z * (y < 0.02 ? 1 : f));
  }
  mound.computeVertexNormals();
  paint(mound, [0.17, 0.15, 0.12]);
  const MUCK = [[0.22, 0.19, 0.15], [0.28, 0.25, 0.2], [0.14, 0.13, 0.11], [0.32, 0.3, 0.26]];
  const BITS = [[0.82, 0.82, 0.78], [0.08, 0.08, 0.09], [0.2, 0.34, 0.66], [0.6, 0.34, 0.42], [0.66, 0.54, 0.22], [0.5, 0.12, 0.09], [0.3, 0.42, 0.24], [0.7, 0.66, 0.58]];
  const parts: THREE.BufferGeometry[] = [mound.toNonIndexed()];
  for (let i = 0; i < 85; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 0.95;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const y = Math.sqrt(Math.max(0, 1 - d * d)) * 0.34 * (1 + 0.3 * x) * 0.85;
    const r = 0.06 + R() * 0.1;
    const g = crumple(r, 1 + R() * 0.6, 0.5 + R() * 0.35, 1 + R() * 0.4, R(), r > 0.11 ? 2 : 1);
    g.rotateY(R() * Math.PI);
    g.translate(x, y, z);
    const c = R() < 0.55 ? BITS[Math.floor(R() * BITS.length)] : MUCK[Math.floor(R() * MUCK.length)];
    const v = 0.8 + R() * 0.3;
    const m = 0.2 + R() * 0.4;                                      // (soiled: toward the muck's colour)
    parts.push(paint(g, [c[0] * v + (0.26 - c[0] * v) * m, c[1] * v + (0.23 - c[1] * v) * m, c[2] * v + (0.19 - c[2] * v) * m]));
  }
  for (const g of parts) for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  return mergeGeometries(parts)!;
}

/** a dark wet stain on the ground: a ragged disc */
function stainGeometry(): THREE.BufferGeometry {
  const n = 14, pos: number[] = [], R = rng(0.771);
  const rr = Array.from({ length: n }, () => 0.7 + R() * 0.3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, r0 = rr[i], r1 = rr[(i + 1) % n];
    pos.push(0, 0, 0, Math.cos(b) * r1, 0, -Math.sin(b) * r1, Math.cos(a) * r0, 0, -Math.sin(a) * r0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return white(g);
}

interface Kind { geo: THREE.BufferGeometry; colors: number[][]; far: number; shadow?: boolean; mat?: THREE.Material }

export class Litter {
  readonly group = new THREE.Group();
  readonly stats = { items: 0, heaps: 0 };
  /** the refuse heaps, [x, z, radius]: solid (you walk round them) */
  readonly heaps: [number, number, number][] = [];

  constructor(map: MapData, occupied: (x: number, z: number) => boolean, desktop: boolean) {
    // rubbish that has lain in the dust: its colours gone dull, dirt on it (grime.ts)
    const mat = grimeMat({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }, { dirt: 0.9, streak: 0, crack: 0, grain: 0.8, bump: 0.6, edge: 0 });
    const stainMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.6, transparent: true, opacity: 0.55, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const BAGS = [[0.88, 0.88, 0.85], [0.09, 0.09, 0.1], [0.2, 0.36, 0.72], [0.8, 0.32, 0.5], [0.85, 0.82, 0.7], [0.3, 0.55, 0.35], [0.65, 0.12, 0.1]];
    const PACKETS = [[0.72, 0.72, 0.75], [0.85, 0.65, 0.12], [0.75, 0.15, 0.12], [0.9, 0.45, 0.1], [0.2, 0.5, 0.25], [0.2, 0.3, 0.7], [0.9, 0.88, 0.82]];
    const PAPER = [[0.78, 0.76, 0.7], [0.7, 0.68, 0.62], [0.82, 0.8, 0.74], [0.6, 0.55, 0.45]];
    const kinds: Record<string, Kind> = {
      bag: { geo: crumple(0.13, 1.1, 0.3, 0.85, 0.11), colors: BAGS, far: 90 },
      bag2: { geo: crumple(0.09, 1.3, 0.34, 0.7, 0.57), colors: BAGS, far: 70 },
      wrapper: { geo: sheet(0.17, 0.11, 0.015), colors: PACKETS, far: 55 },
      paper: { geo: sheet(0.3, 0.22, 0.03), colors: PAPER, far: 80 },
      bottle: { geo: white(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 7).rotateZ(Math.PI / 2).translate(0, 0.035, 0)), colors: [[0.7, 0.8, 0.85], [0.55, 0.75, 0.6], [0.8, 0.82, 0.84]], far: 60 },
      kulhad: { geo: white(new THREE.CylinderGeometry(0.045, 0.033, 0.075, 7).translate(0, 0.0375, 0)), colors: [[0.6, 0.3, 0.17], [0.55, 0.27, 0.15], [0.68, 0.38, 0.22]], far: 50 },
      cup: { geo: white(new THREE.CylinderGeometry(0.038, 0.028, 0.08, 7, 1, true).rotateZ(Math.PI / 2).translate(0, 0.038, 0)), colors: [[0.92, 0.92, 0.9], [0.85, 0.84, 0.8]], far: 50 },
      heap: { geo: heapGeometry(), colors: [[1, 1, 1], [0.85, 0.85, 0.85], [0.95, 0.9, 0.85]], far: 170, shadow: true },
      stain: { geo: stainGeometry(), colors: [[0.13, 0.11, 0.08], [0.16, 0.14, 0.1]], far: 200, mat: stainMat },
    };
    const placed: Record<string, { m: THREE.Matrix4; c: number[] }[]> = {};
    for (const k in kinds) placed[k] = [];
    const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
    const ground = (x: number, z: number) => FOOTPATHS.at(x, z) || 0.03;
    const put = (kind: string, x: number, z: number, R: () => number, scale = 1, y = ground(x, z), tilt = 0.25) => {
      const k = kinds[kind];
      _e.set((R() - 0.5) * tilt, R() * Math.PI * 2, (R() - 0.5) * tilt);
      _q.setFromEuler(_e);
      const s = scale * (0.8 + R() * 0.45);
      _s.set(s, s, s);
      _p.set(x, y, z);
      // sun and dust: each piece's colour faded toward the dust's, some nearly all the way
      const c0 = k.colors[Math.floor(R() * k.colors.length)], f = kind === 'heap' || kind === 'stain' ? 0 : 0.25 + hash2(x * 13.7, z * 7.3) * 0.45;   // (not from R: the layout stays as it was)
      const l = (c0[0] + c0[1] + c0[2]) / 3;
      placed[kind].push({ m: new THREE.Matrix4().compose(_p, _q, _s), c: c0.map((v, i) => v + ((l * 0.55 + 0.45 * [0.6, 0.54, 0.44][i]) - v) * f) });
    };
    // what a loose piece is: mostly bags and packets, then paper, cups and kulhads, the odd bottle
    const LOOSE: [string, number][] = [['bag', 0.2], ['bag2', 0.17], ['wrapper', 0.27], ['paper', 0.12], ['kulhad', 0.09], ['cup', 0.08], ['bottle', 0.07]];
    const loose = (R: () => number) => {
      let a = R();
      for (const [k, w] of LOOSE) { a -= w; if (a <= 0) return k; }
      return 'wrapper';
    };

    // on a road (any of them: past one road's edge can be the middle of the next, at a junction)
    const CELL = 20, segs = new Map<string, [number, number, number, number, number][]>();
    for (const r of map.roads) {
      if (r.bridge || !DRIVABLE.has(r.cls)) continue;
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], pad = r.w / 2 + 0.6;
        for (let cx = Math.floor((Math.min(ax, bx) - pad) / CELL); cx <= Math.floor((Math.max(ax, bx) + pad) / CELL); cx++)
          for (let cz = Math.floor((Math.min(az, bz) - pad) / CELL); cz <= Math.floor((Math.max(az, bz) + pad) / CELL); cz++) {
            const k = cx + ',' + cz;
            let l = segs.get(k);
            if (!l) segs.set(k, (l = []));
            l.push([ax, az, bx, bz, pad]);
          }
      }
    }
    const onAnyRoad = (x: number, z: number) => {
      const l = segs.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
      if (l) for (const [ax, az, bx, bz, pad] of l) {
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < pad) return true;
      }
      return false;
    };
    const cap = desktop ? 90000 : 35000;
    const heapCap = desktop ? 500 : 250;
    // the whole map's worth at full density, so that a big map is thinned evenly rather than cut off part way
    let est = 0;
    for (const r of map.roads) {
      if (r.bridge || !DRIVABLE.has(r.cls)) continue;
      let len = 0;
      for (let i = 1; i < r.pts.length; i++) len += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
      const major = MAJOR.has(r.cls);
      est += (len / (major ? 0.75 : 1.3)) * (major ? 0.85 : 0.6) * (r.median ? 1 : 2) * 1.75;
    }
    const thin = Math.min(1, cap / est);
    for (const r of map.roads) {
      if (r.bridge || !DRIVABLE.has(r.cls)) continue;
      if (this.stats.items >= cap) break;
      const major = MAJOR.has(r.cls);
      const hw = r.w / 2;
      const walk = !!r.sidewalk && r.sidewalk !== 'no' && r.sidewalk !== 'none';
      const sw = walk ? 2.2 : 1.0;
      const R = rng(hash2(r.id, 41));
      const sides = r.median ? [1] : [1, -1];           // (a divided road's half: its outer side; the median keeps clean)
      // pieces every so often, along both edges
      walkAlong(r.pts, major ? 0.75 : 1.3, (px, pz, dx, dz) => {
        for (const sd of sides) {
          if (R() > (major ? 0.85 : 0.6) * thin) continue;
          const nx = dz * sd, nz = -dx * sd;
          const u = R();
          // in the gutter against the kerb, on the footpath / verge, or out past it by the walls
          const off = u < 0.38 ? hw - 0.05 - R() * 0.4 : u < 0.85 ? hw + R() * sw * 2 : hw + sw * 2 + R() * 2.5;
          const along = (R() - 0.5) * 1.2;
          const x = px + nx * off + dx * along, z = pz + nz * off + dz * along;
          const onRoad = off < hw;
          if (occupied(x, z) || (!onRoad && off > hw + sw * 2 && onAnyRoad(x, z))) continue;
          put(loose(R), x, z, R, 1, onRoad ? 0.06 : ground(x, z));
          this.stats.items++;
          // a little drift of it now and then
          if (R() < 0.16) for (let j = 0; j < 3 + R() * 6; j++) {
            const jx = x + (R() - 0.5) * 1.4, jz = z + (R() - 0.5) * 1.4;
            if (!occupied(jx, jz)) { put(loose(R), jx, jz, R, 1, onRoad ? 0.06 : ground(jx, jz)); this.stats.items++; }
          }
        }
      }, R() * 2);
      // a heap against a wall now and then, more in the lanes
      if (this.stats.heaps >= heapCap) continue;
      walkAlong(r.pts, major ? 110 + R() * 70 : 60 + R() * 50, (px, pz, dx, dz) => {
        if (this.stats.heaps >= heapCap || R() < 0.15) return;
        const sd = sides[Math.floor(R() * sides.length)];
        const nx = dz * sd, nz = -dx * sd;
        const rad = 0.8 + R() * 1.0;
        const off = hw + sw * 2 + rad * 0.7 + R() * 1.2;
        const x = px + nx * off, z = pz + nz * off;
        if (occupied(x, z) || occupied(x + dx * rad, z + dz * rad) || occupied(x - dx * rad, z - dz * rad)) return;
        if (onAnyRoad(x, z) || onAnyRoad(x + dx * rad, z + dz * rad) || onAnyRoad(x - dx * rad, z - dz * rad) || onAnyRoad(x - nx * rad, z - nz * rad)) return;
        const y = ground(x, z) - 0.02;
        put('stain', x, z, R, rad * 1.7, y + 0.025, 0);
        put('heap', x, z, R, rad, y, 0.08);
        if (R() < 0.6) put('heap', x + (R() - 0.5) * rad, z + (R() - 0.5) * rad, R, rad * 0.55, y, 0.1);
        // its spill, thinning out round it
        for (let j = 0; j < 18 + R() * 22; j++) {
          const a = R() * Math.PI * 2, d = rad * (0.6 + Math.pow(R(), 1.6) * 1.8);
          const jx = x + Math.cos(a) * d, jz = z + Math.sin(a) * d;
          if (!occupied(jx, jz)) put(loose(R), jx, jz, R, 1, ground(jx, jz));
        }
        this.heaps.push([x, z, rad]);
        this.stats.heaps++;
      }, 20 + R() * 60);
    }

    for (const [name, list] of Object.entries(placed)) {
      if (!list.length) continue;
      const k = kinds[name];
      const im = new THREE.InstancedMesh(k.geo, k.mat ?? mat, list.length);
      im.name = 'litter_' + name;
      const c = new THREE.Color();
      list.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, c.setRGB(it.c[0], it.c[1], it.c[2])); });
      im.castShadow = !!k.shadow;
      im.receiveShadow = true;
      if (k.mat) im.renderOrder = 1;
      const sq = splitInstances(im, 60);
      cullFar(sq, k.far);
      this.group.add(sq);
    }
  }
}
