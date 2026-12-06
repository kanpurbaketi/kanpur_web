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
