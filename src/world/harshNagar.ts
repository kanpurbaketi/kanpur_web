import * as THREE from 'three';
import type { GroundTint } from './city';
import type { MapData, P2 } from './types';

/*
 Harsh Nagar's green heart, which OpenStreetMap leaves as bare ground: the block between Mall Road, Chandra Gupta Road
 and Chandra Gupt Marg is the Jal Nigam's water works, its settling basins and ponds, and round them thick woods and
 scrub, the Jal Sansthan's yards, and the water tank (stage 2) at its south edge, trees crowding its compound wall.

 Traced off a satellite view (Google Maps, 2026) in its pixels, put into the map's metres by three road junctions
 (Mall Road at Moti Jheel Lane, Mall Road at Chandra Gupta Road, the inner road's end by the tank): ~0.47 m a pixel.

 dressHarshNagar(map) adds them to the map before the city is built (src/main.ts, through sites.ts dress):
   - the woods' floor as parks of kind 'woods' (drawn like a park's grass; city.ts does not scatter its own trees there)
   - the plant's basins and ponds as water
   - trees as furniture: thick in the woods, thin in the scrub, none in the plant, the yards, on roads, in buildings,
     in the water, or inside the tank's compound and the way out of its gate
   - the open lots everywhere else (the ground no building, road or water takes, which the map leaves as one dusty
     colour): harshNagarGround tints the city's ground there, dust by the walls and the roads fading out into patchy
     green and dry grass, worn earth in places; and clumps of trees on them (near the stage's ground: OPEN_R from the
     tank)
*/

/** the satellite view's pixels to the map's metres (x, z) */
const px = ([u, v]: P2): P2 => [0.4693 * u + 0.0146 * v - 624.39, -0.0073 * u + 0.4745 * v - 469.18];
const poly = (pts: P2[]): P2[] => pts.map(px);
const rect = (u0: number, v0: number, u1: number, v1: number): P2[] => poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);

/** thick woods: round the water works, behind the houses on Chandra Gupta Road, down to the tank */
const WOODS: P2[][] = [
  poly([[600, 150], [1000, 182], [1180, 248], [1320, 332], [1420, 470], [1480, 600], [1420, 760], [1380, 900], [1300, 1120],
    [1230, 1262], [1040, 1272], [1012, 1462], [860, 1472], [830, 1302], [590, 1302], [480, 1222], [470, 1000], [560, 980],
    [560, 560], [590, 380], [580, 200]]),
  // south of the development authority's offices, west of the works
  poly([[110, 1060], [470, 1040], [480, 1222], [420, 1290], [120, 1280]]),
];
/** scrub: dirt tracks and bushes, a tree here and there */
const SCRUB: P2[][] = [rect(840, 470, 1060, 690), rect(1330, 680, 1420, 760), rect(880, 1000, 1030, 1250)];
/** the water works: settling basins (a grid of them, with the round clarifiers), a pond, the big pond below */
const BASINS: P2[][] = [rect(590, 598, 832, 738), rect(622, 812, 812, 880), rect(622, 905, 815, 1075)];
/** no trees: the works' concrete round the basins and its filter beds, the shed's yard, the Jal Sansthan's yards */
const CLEAR: P2[][] = [rect(572, 580, 848, 1090), rect(468, 838, 562, 952), rect(686, 382, 820, 522), rect(1052, 682, 1298, 868)];

const THICK = 8.6;     // m between trees in the woods (about one to 74 m2)
const THIN = 17;       // ... in the scrub
const TANK_CLEAR = 12; // m from the tank's middle each way kept clear (its compound wall is at 9)
const CELL = 4;        // m, the open-ground grid
const OPEN_R = 800;    // m from the tank: the open lots that get trees
const OPEN_STEP = 13;  // m between them, before the clumps thin them out
const OPEN_MIN = 9;    // m from any building or road for a tree on an open lot

export function dressHarshNagar(map: MapData): void {
  for (const pts of WOODS) map.parks.push({ pts, name: '', kind: 'woods' });
  for (const pts of BASINS) map.water.push({ pts, name: 'Jal Nigam' });

  const tank = map.landmarks.water_tank;
  const roads = map.roads.map((r) => ({ pts: r.pts, r: r.w / 2 + 2.2, box: bbox(r.pts, r.w / 2 + 2.2) }));
  const blds = map.buildings.map((b) => ({ pts: b.pts, box: bbox(b.pts, 2.4) }));
  const free = (x: number, z: number): boolean => {
    if (CLEAR.some((c) => inPoly(x, z, c)) || BASINS.some((c) => inPoly(x, z, c))) return false;
    if (tank) {
      const dx = x - tank[0], dz = z - tank[1];
      if (Math.abs(dx) < TANK_CLEAR && Math.abs(dz) < TANK_CLEAR) return false;
      if (dx < 0 && dx > -32 && Math.abs(dz - 2.5) < 4) return false;          // the way out of the gate (west)
    }
    for (const b of blds) if (inBox(x, z, b.box) && (inPoly(x, z, b.pts) || nearLine(x, z, b.pts, 2.4, true))) return false;
    for (const r of roads) if (inBox(x, z, r.box) && nearLine(x, z, r.pts, r.r, false)) return false;
    return true;
  };
  const plant = (areas: P2[][], step: number, skip: P2[][]) => {
    for (const a of areas) {
      const [x0, z0, x1, z1] = bbox(a, 0);
      for (let gx = x0; gx < x1; gx += step) for (let gz = z0; gz < z1; gz += step) {
        const h1 = hash(gx, gz), h2 = hash(gz + 17.3, gx - 3.1);
        const x = gx + (h1 - 0.5) * step * 0.8, z = gz + (h2 - 0.5) * step * 0.8;
        if (step === THICK && patch(x, z) < hash(x + 5.5, z - 9.1) * 0.55) continue;   // clumps and gaps, as from above
        if (!inPoly(x, z, a) || skip.some((s) => inPoly(x, z, s)) || !free(x, z)) continue;
        map.furniture.push({ t: 'tree', p: [x, z], src: 'harsh_nagar' });
      }
    }
  };
  plant(WOODS, THICK, SCRUB);
  plant(SCRUB, THIN, []);

  // ---- the open lots
  open = openness(map);
  if (!tank) return;
  const greens = map.parks.map((p) => p.pts);
  for (let gx = tank[0] - OPEN_R; gx < tank[0] + OPEN_R; gx += OPEN_STEP) for (let gz = tank[1] - OPEN_R; gz < tank[1] + OPEN_R; gz += OPEN_STEP) {
    const x = gx + (hash(gx, gz + 0.7) - 0.5) * OPEN_STEP * 0.9, z = gz + (hash(gz - 2.2, gx) - 0.5) * OPEN_STEP * 0.9;
    if ((x - tank[0]) ** 2 + (z - tank[1]) ** 2 > OPEN_R * OPEN_R) continue;
    if (open.at(x, z) < OPEN_MIN) continue;
    if (patch(x * 1.3 + 400, z * 1.3 - 250) < 0.35 + hash(x - 1.1, z + 3.3) * 0.5) continue;   // in clumps, open grass between
    if (greens.some((g) => inPoly(x, z, g)) || CLEAR.some((c) => inPoly(x, z, c)) || !free(x, z)) continue;
    map.furniture.push({ t: 'tree', p: [x, z], src: 'harsh_nagar_open' });
  }
}

/** how far (m) each point of the ground is from the nearest building, road or water: open ground is far from them */
interface Openness { at(x: number, z: number): number }
let open: Openness | null = null;

function openness(map: MapData): Openness {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  const ext = (pts: P2[]) => { for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } };
  for (const b of map.buildings) ext(b.pts);
  for (const r of map.roads) ext(r.pts);
  x0 -= 20; z0 -= 20; x1 += 20; z1 += 20;
  const nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL);
  const BIG = 1e6, d = new Float32Array(nx * nz).fill(BIG);
  const cell = (x: number, z: number) => [Math.floor((x - x0) / CELL), Math.floor((z - z0) / CELL)];
  const fill = (pts: P2[]) => {
    const [a0, b0, a1, b1] = bbox(pts, 0);
    const [i0, j0] = cell(a0, b0), [i1, j1] = cell(a1, b1);
    for (let j = Math.max(0, j0); j <= Math.min(nz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(nx - 1, i1); i++) {
      if (inPoly(x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL, pts)) d[j * nx + i] = 0;
    }
    for (const [x, z] of pts) { const [i, j] = cell(x, z); if (i >= 0 && j >= 0 && i < nx && j < nz) d[j * nx + i] = 0; }
  };
  const stroke = (pts: P2[], w: number) => {
    for (let k = 1; k < pts.length; k++) {
      const [ax, az] = pts[k - 1], [bx, bz] = pts[k];
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / (CELL * 0.5)));
      const rr = Math.ceil(w / 2 / CELL);
      for (let s = 0; s <= n; s++) {
        const [ci, cj] = cell(ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n);
        for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) {
          const i = ci + di, j = cj + dj;
          if (i >= 0 && j >= 0 && i < nx && j < nz) d[j * nx + i] = 0;
        }
      }
    }
  };
  for (const b of map.buildings) fill(b.pts);
  for (const w of map.water) fill(w.pts);
  for (const r of map.roads) stroke(r.pts, r.w);
  // the distance out from them (a two-pass chamfer: 1 across, 1.41 corner to corner), in cells
  const D2 = Math.SQRT2;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; let v = d[k];
    if (i > 0) v = Math.min(v, d[k - 1] + 1);
    if (j > 0) { v = Math.min(v, d[k - nx] + 1); if (i > 0) v = Math.min(v, d[k - nx - 1] + D2); if (i < nx - 1) v = Math.min(v, d[k - nx + 1] + D2); }
    d[k] = v;
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const k = j * nx + i; let v = d[k];
    if (i < nx - 1) v = Math.min(v, d[k + 1] + 1);
    if (j < nz - 1) { v = Math.min(v, d[k + nx] + 1); if (i < nx - 1) v = Math.min(v, d[k + nx + 1] + D2); if (i > 0) v = Math.min(v, d[k + nx - 1] + D2); }
    d[k] = v;
  }
  return {
    at(x, z) {
      const i = Math.max(0, Math.min(nx - 1, Math.floor((x - x0) / CELL))), j = Math.max(0, Math.min(nz - 1, Math.floor((z - z0) / CELL)));
      return Math.min(d[j * nx + i], 200) * CELL;
    },
  };
}

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// (as the city's colours are: hex, so the same colour space)
const GREEN = new THREE.Color('#4f6a2a'), DRY = new THREE.Color('#7a7b45'), EARTH = new THREE.Color('#7d6a50');
const _t = new THREE.Color();

/**
 The city's bare ground, point by point (after dressHarshNagar): dust within a few metres of a wall or a road, then
 grass, green in some places and sun-dried in others, with worn patches of earth, the further out the more of it.
 */
export function harshNagarGround(): GroundTint | null {
  const o = open;
  if (!o) return null;
  return (x: number, z: number, c: THREE.Color) => {
    const g = smooth(3, 13, o.at(x, z)) * (0.8 + 0.2 * patch(x * 0.7 - 90, z * 0.7 + 40));
    if (g <= 0) return;
    const dry = patch(x * 1.7 + 300, z * 1.7 - 120) * 0.8, worn = smooth(0.68, 0.85, patch(x * 2.6 - 50, z * 2.6 + 210)) * 0.8;
    _t.copy(GREEN).lerp(DRY, dry).lerp(EARTH, worn);
    c.lerp(_t, g);
  };
}

/** a smooth 0..1 field, tens of metres across: where the woods are thick (1) and where they open up */
function patch(x: number, z: number): number {
  const v = Math.sin(x * 0.041 + 1.3) * Math.cos(z * 0.037 - 0.6) + 0.6 * Math.sin((x + z) * 0.023 + 2.1) + 0.4 * Math.cos((x - z) * 0.061);
  return Math.max(0, Math.min(1, 0.55 + v * 0.35));
}

function hash(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function bbox(pts: P2[], pad: number): [number, number, number, number] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return [x0 - pad, z0 - pad, x1 + pad, z1 + pad];
}

const inBox = (x: number, z: number, b: [number, number, number, number]): boolean => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];

function inPoly(x: number, z: number, pts: P2[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** within r of the polyline (closed: back to its start too) */
function nearLine(x: number, z: number, pts: P2[], r: number, closed: boolean): boolean {
  const n = pts.length, r2 = r * r;
  for (let i = closed ? 0 : 1; i < n; i++) {
    const [ax, az] = pts[i === 0 ? n - 1 : i - 1], [bx, bz] = pts[i];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    const ex = ax + t * dx - x, ez = az + t * dz - z;
    if (ex * ex + ez * ez < r2) return true;
  }
  return false;
}
