import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 Sanjay Van (the twenty-ninth of Kanpur's places built from references, 2026-12-29), the forest department's wood in
 Juhi, Kidwai Nagar. OpenStreetMap has the wood's outline (thirteen corners, about ten hectares, lying over the corner
 of four parts of the city; the largest piece is in this one) and the road that passes south of it; nothing inside it.
 The outline is kept; the paths and what stands along them are mine. The look is from frames of two visitors' videos
 (YouTube ids 2MNUqXApFTc, 41xlCAMtiyw):

   the gate       a pink arch on square piers with the wood's name in red in three lines, green iron leaves
   the wood       dry scrub and tall thin pale-trunked trees close together, sandy paths winding through it
   the clearing   the forest department's hut, a blue board on a stone, a stone animal on a plinth, a white tank on
                  a pillar banded red, red and white benches, bins, solar lamps
   the shrine     a small white room by the gate behind a red grille
   the edge       an old brick wall along the road side
*/

const AREA = 'kidwai_nagar_23';
const O: P2 = [-410, -331], U: P2 = [0.846, 0.531], V: P2 = [0.531, -0.846];       // the gate; along the edge; in to the wood
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
const PATHS: P2[][] = [
  [[-410, -331], [-404, -372], [-420, -420], [-430, -470], [-400, -520], [-340, -560], [-262, -568]],
  [[-420, -420], [-480, -440], [-540, -482], [-522, -540], [-452, -580], [-400, -520]],
  [[-340, -560], [-332, -600]], [[-404, -372], [-372, -420], [-352, -480], [-340, -560]],
];
const CLEAR: [number, number, number][] = [[-414, -402, 15], [-404, -350, 12], [-480, -440, 7], [-340, -560, 7]];
export const SANJAY_VAN: Building[] = [];
let RING: P2[] = [];

const inPoly = (x: number, z: number, r: P2[]): boolean => { let n = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, az] = r[i], [bx, bz] = r[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) n = !n; } return n; };
const segDist = (x: number, z: number, a: P2, b: P2): number => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const pathDist = (x: number, z: number): number => Math.min(...PATHS.map((p) => Math.min(...p.slice(0, -1).map((a, i) => segDist(x, z, a, p[i + 1])))));
const open = (x: number, z: number, m: number): boolean => pathDist(x, z) > m && !CLEAR.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);
const inside = (x: number, z: number): boolean => x > -592 && z > -602 && inPoly(x, z, RING);

/** before the city is built: the wood's own trees planted off its paths, the house on the way in from the road out */
export function prepareSanjayVan(map: MapData): void {
  SANJAY_VAN.length = 0; RING = [];
  if (map.area !== AREA) return;
  const park = map.parks.find((p) => p.name === 'Sanjay Van park');
  if (!park) return;
  RING = park.pts as P2[]; park.kind = 'woods';
  const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * V[0] + (z - O[1]) * V[1]];
  map.buildings = map.buildings.filter((b) => { const [u, v] = loc(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length); return !(Math.abs(u) < 11 && v > -46 && v < 2); });
  map.furniture = map.furniture.filter((q) => !inside(q.p[0], q.p[1]));
  let sd = 77; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let x = -592; x < -176; x += 12.5) for (let z = -602; z < -318; z += 12.5) {
    const tx = x + rnd() * 9, tz = z + rnd() * 9;
    if (inside(tx, tz) && open(tx, tz, 4.5)) map.furniture.push({ t: 'tree', p: [tx, tz], src: 'sanjay_van' });
  }
  const hut: P2[] = [[-426, -398], [-418, -398], [-418, -392], [-426, -392]], shrine: P2[] = [W(8, 9), W(11.4, 9), W(11.4, 12.4), W(8, 12.4)];
  SANJAY_VAN.push({ pts: hut, h: 3.4, name: '', kind: 'yes' } as unknown as Building, { pts: shrine, h: 3.2, name: '', kind: 'yes' } as unknown as Building);
}

export class SanjayVan {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): SanjayVan | null { return map.area === AREA && RING.length ? new SanjayVan() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]);
    this.group = k.group;
    const PINK = '#e6b3a6', SAND = '#cdbd99', BRICK = '#9a4a38', RED = '#c8281e', WHITE = '#f1efe8';
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const face = (u: number, y: number, v: number, w: number, h: number, mat: THREE.Material, du: number, dv: number): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v), nx = U[0] * du + V[0] * dv, nz = U[1] * du + V[1] * dv;
      m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    // ---- the paths, the clearings' sand, the way in from the road
    mb.polygon(RING, 0.035, C('#8f9460'));
    for (const p of PATHS) k.walk(p, 3.4, SAND, 0.06);
    for (const [cx, cz, r] of CLEAR) mb.disc(cx, cz, r, 0.055, C(SAND), 14);
    mb.polygon([W(-5, -44), W(5, -44), W(5, 1), W(-5, 1)], 0.05, C('#a8a296'));
    // ---- the gate: square pink piers, the arch's beam with the name in three lines, green iron leaves
    for (const d of [-1, 1]) { box(d * 4.2, 2.6, 0, 1.5, 5.2, 1.5, PINK); box(d * 4.2, 0.35, 0, 1.7, 0.7, 1.7, '#c99688'); box(d * 4.2, 5.3, 0, 1.8, 0.2, 1.8, WHITE); const [x, z] = W(d * 4.2, 0); k.solid.push([x, z, 0.9, 5]); }
    box(0, 6.2, 0, 11, 1.6, 1.3, PINK);
    for (let i = 0; i < 5; i++) box(0, 7.1 + i * 0.22, 0, 9.4 - i * 1.7, 0.22, 1.3, PINK);
    box(0, 5.36, 0, 11.3, 0.12, 1.5, WHITE);
    { const t = banner(1024, 300, '#e6b3a6', '#e6b3a6', [{ text: 'संजय वन चेतना केन्द्र', size: 96, color: '#b8201a', y: 100 }, { text: 'कानपुर रेंज · सामाजिक वानिकी प्रभाग, कानपुर', size: 46, color: '#7a2a20', y: 180 }, { text: 'जूही, किदवई नगर – कानपुर', size: 54, color: '#b8201a', y: 258 }]);
      face(0, 6.45, -0.67, 9.6, 2.5, bannerMat(t, NIGHT ? 0.5 : 0.04), 0, -1); face(0, 6.45, 0.67, 9.6, 2.5, bannerMat(t, NIGHT ? 0.5 : 0.04), 0, 1); }
    for (const d of [-1, 1]) { for (let i = 0; i < 9; i++) { const [x, z] = W(d * 3.4, 0.5 + i * 0.37); g.box(x, 1.5, z, 0.05, 3, 0.05, i % 3 === 1 ? RED : '#1f7a3c', ry); } box(d * 3.4, 2.95, 2.0, 0.07, 0.08, 3.3, '#1f7a3c'); box(d * 3.4, 0.25, 2.0, 0.07, 0.08, 3.3, '#1f7a3c'); }
    // ---- the old brick wall along the road side of the wood
    const wall = (a: P2, b: P2): void => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), wr = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      g.box((a[0] + b[0]) / 2, 0.9, (a[1] + b[1]) / 2, L, 1.8, 0.35, BRICK, wr); g.box((a[0] + b[0]) / 2, 1.84, (a[1] + b[1]) / 2, L, 0.08, 0.45, '#7f3d2e', wr);
      k.rings.push({ ring: [a, b], h: 1.8, thin: true });
    };
    wall([-590, -442], [-440, -350]); wall([-440, -350], W(-5, 0)); wall(W(5, 0), [-389, -318]); wall([-389, -318], [-303, -537]); wall([-303, -537], [-228, -505]); wall([-228, -505], [-188, -604]);
    // ---- the tall thin pale trees of the wood
    let sd = 5; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let x = -590; x < -180; x += 17) for (let z = -600; z < -320; z += 17) {
      const tx = x + rnd() * 14, tz = z + rnd() * 14, h = 8 + rnd() * 6, lean = (rnd() - 0.5) * 1.6;
      if (!inside(tx, tz) || !open(tx, tz, 3)) continue;
      k.rod([tx, 0, tz], [tx + lean, h * 0.6, tz + lean * 0.5], rnd() < 0.6 ? '#d9d4c6' : '#b9ad98', 0.16); k.rod([tx + lean, h * 0.6, tz + lean * 0.5], [tx + lean * 1.3, h, tz + lean * 0.2], '#cfc9ba', 0.09);
      const cr = 1.5 + rnd() * 0.7, cc = rnd() < 0.5 ? '#5f7f4a' : '#6f8a52';
      g.sphere(tx + lean * 1.3, h + 0.4, tz + lean * 0.2, cr, cc, 1, 1.05, 1).sphere(tx + lean * 1.1 + 0.9, h - 1.2, tz + lean * 0.3 - 0.5, cr * 0.75, '#667f4c', 1, 0.9, 1).sphere(tx + lean * 0.9 - 0.8, h - 2.2, tz + 0.6, cr * 0.6, cc, 1, 0.9, 1);
      k.solid.push([tx, tz, 0.25, 3]);
    }
    // undergrowth by the paths
    for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 4; s < L; s += 9) { const sgn = Math.round(s / 9) % 2 ? 1 : -1, x = a[0] + (b[0] - a[0]) * s / L - (b[1] - a[1]) / L * 4.2 * sgn, z = a[1] + (b[1] - a[1]) * s / L + (b[0] - a[0]) / L * 4.2 * sgn; if (inside(x, z) && open(x, z, 2.6)) g.sphere(x, 0.5, z, 1.1 + rnd() * 0.7, '#55713f', 1, 0.6, 1); } }
    // ---- the clearing: the department's hut, the blue board on its stone, the stone animal, the tank, benches, bins
    { g.box(-422, 1.6, -395, 8, 3.2, 6, '#e9dfc4'); g.box(-422, 0.35, -395, 8.1, 0.7, 6.1, RED); g.box(-422, 3.3, -395, 9, 0.2, 7, '#8f463a'); g.box(-422, 1.3, -391.97, 1.2, 2.2, 0.06, '#1f7a3c'); g.box(-419.4, 1.7, -391.97, 1.3, 1, 0.06, '#39454d');
      const t = banner(512, 128, '#1f7a3c', '#ffffff', [{ text: 'वन चेतना केन्द्र', size: 64, color: '#ffffff', y: 86 }]); const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.9), bannerMat(t, NIGHT ? 0.5 : 0.04)); m.position.set(-422, 2.85, -391.96); this.group.add(m); }
    { g.box(-408, 0.5, -396, 3, 1, 0.5, '#8a8f94'); const t = banner(512, 256, '#1f5fb0', '#ffffff', [{ text: 'संजय वन', size: 70, color: '#ffffff', y: 84 }, { text: 'पेड़ लगाएँ, जीवन बचाएँ', size: 40, color: '#ffffff', y: 150 }, { text: 'आग न जलाएँ · कूड़ा न फैलाएँ', size: 34, color: '#ffffff', y: 210 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.4), bannerMat(t, NIGHT ? 0.4 : 0.04)); m.position.set(-408, 1.75, -395.72); this.group.add(m); g.box(-408, 1.75, -395.76, 3, 1.6, 0.06, '#1a4a8a'); k.solid.push([-408, -396, 1.5, 2]); }
    { const x = -412, z = -408; g.box(x, 0.4, z, 1.6, 0.8, 1.2, '#9a968d'); g.sphere(x, 1.25, z, 0.55, '#8a8f94', 0.9, 1.0, 1.25).sphere(x, 1.9, z + 0.45, 0.34, '#8a8f94').cyl(x - 0.3, 0.8, z + 0.5, 0.11, 0.7, '#8a8f94', 6).cyl(x + 0.3, 0.8, z + 0.5, 0.11, 0.7, '#8a8f94', 6);
      g.sphere(x - 0.2, 2.18, z + 0.45, 0.11, '#8a8f94').sphere(x + 0.2, 2.18, z + 0.45, 0.11, '#8a8f94'); k.rod([x, 1.1, z - 0.6], [x + 0.2, 1.7, z - 1.0], '#8a8f94', 0.06); k.solid.push([x, z, 0.9, 2]); }
    { const x = -426, z = -410; g.cyl(x, 0, z, 0.5, 5, WHITE, 10); for (const y of [1, 2.6, 4.2]) g.cyl(x, y, z, 0.52, 0.4, RED, 10); g.cyl(x, 5, z, 1.5, 1.6, WHITE, 12).cyl(x, 5.6, z, 1.52, 0.3, RED, 12); k.solid.push([x, z, 0.6, 5]); }
    const bench = (x: number, z: number, r: number): void => { g.box(x, 0.45, z, 1.9, 0.1, 0.5, WHITE, r); g.box(x, 0.8, z, 1.9, 0.12, 0.08, RED, r); g.box(x, 0.22, z, 1.7, 0.44, 0.12, RED, r); k.solid.push([x, z, 0.9, 0.9]); };
    bench(-404, -404, 1.2); bench(-418, -412, 0); bench(-478, -435, 0.4); bench(-342, -553, 0.6); bench(-430, -468, 1.5); bench(-372, -424, 1.2); bench(-524, -538, 0.9);
    for (const [x, z] of [[-406, -410], [-476, -443], [-338, -564], [-405, -343]] as P2[]) g.cyl(x, 0, z, 0.3, 0.8, '#2e6b3a', 8, 0.36);
    // ---- the shrine by the gate: a white room, a red grille, a saffron flag
    { box(9.7, 1.5, 10.7, 3.4, 3, 3.4, WHITE); box(9.7, 0.3, 10.7, 3.5, 0.6, 3.5, RED); box(9.7, 3.1, 10.7, 3.9, 0.2, 3.9, RED);
      const [x, z] = W(9.7, 10.7); g.cyl(x, 3.2, z, 1.1, 0.9, WHITE, 8, 0.5).cyl(x, 4.1, z, 0.04, 1.6, '#d8b24a', 4, 0.01).box(x + 0.4, 5.4, z, 0.8, 0.5, 0.02, '#e8862a', ry);
      for (let i = 0; i < 7; i++) box(7.98, 1.3, 9.5 + i * 0.4, 0.04, 2.2, 0.05, RED); face(7.96, 1.3, 10.7, 2.6, 2.2, new THREE.MeshStandardMaterial({ color: NIGHT ? '#e8c890' : '#3a2a22', roughness: 0.8, emissive: new THREE.Color(NIGHT ? '#8a6a3a' : '#000000') }), -1, 0);
      if (NIGHT) k.bulbs.add(x, 2.4, z, '#ffd9a0', -1, 7); }
    // ---- solar lamps along the paths
    for (const [x, z] of [[-407, -352], [-409, -388], [-424, -432], [-426, -484], [-384, -534], [-300, -566], [-452, -432], [-512, -462], [-528, -520], [-470, -572], [-366, -440]] as P2[]) { k.solarLamp(x, z, 0); if (NIGHT) k.bulbs.add(x, 4, z, '#eaf2ff', -1, 9); }
    k.finish();
  }
}
