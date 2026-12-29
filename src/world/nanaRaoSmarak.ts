import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, lineDist } from './parkKit';
import { pointInPoly, type Building, type MapData, type P2 } from './types';

/*
 Nana Rao Peshwa Smarak Park (the fortieth of Kanpur's places built from references, 2026-12-29), the memorial park at
 Bithoor on the ground of the Peshwa's palace, in the Bithoor Town part. OpenStreetMap has the park's outline (eleven
 corners, about 3.3 hectares), the footpaths inside it, the round footprint where Nana Rao's statue stands, a few
 building boxes (two kept as the museum and the reception, the rest taken out) and the parking ground on the
 north-east with the two paths that lead in from it. The gate's place where those paths cross the outline, and
 where the inner gate, cannons, gazebo, fountain and channel stand, are my own. The look is from frames of three
 visitors' videos (YouTube ids kAQl51CQ6F0, G25x6wXPLMI, 2cHRBoZq4Fk):

   the gate       a fort gate of red sandstone: two round towers under small domes, a pointed arch between, the
                  park's name on a band over it, iron gates; a ticket window beside
   the way in     a paved road between hedges and flags on poles, yellow barriers, an inner gate of pink and cream
                  with battlements and a round bastion beside it
   the statue     Nana Rao Peshwa in bronze, sword raised, on a granite pedestal on a round red platform
   the museum     red sandstone blocks under battlements; cannons on wheels in railed rounds of flowers
   the garden     a white gazebo under a red dome, a tiered red fountain in a basin, a blue-painted channel along
                  the wall, red paved walks with hedges, lamps, benches, a red boundary wall
*/

const AREA = 'kanpur_grid_n12_w4';
const E: P2 = [-0.503, 0.864], GD: P2 = [-0.864, -0.503], GATE: P2 = [68, 12.4];     // along the wall at the gate, into the park, the gate's middle
const at = (a: number, b: number): P2 => [GATE[0] + GD[0] * a + E[0] * b, GATE[1] + GD[1] * a + E[1] * b];
const STATUE: P2 = [-10, -37], GAZEBO: P2 = [-75, -55], FOUNT: P2 = [-25, -85], INNER = at(26, 0), CANNONS: P2[] = [at(40, 9), at(40, -9)];
const ENTRY: P2[] = [at(-20, 0), GATE, INNER, [33.5, -9.5]];
export const NANA_SMARAK: Building[] = [];
let RING: P2[] | null = null, WALKS: P2[][] = [];
const mid = (p: P2[]): P2 => [p.reduce((s, a) => s + a[0], 0) / p.length, p.reduce((s, a) => s + a[1], 0) / p.length];

/** before the city is built: the map's boxes inside the park out (two kept as the museum and the reception), the park's own trees planted off the walks */
export function prepareNanaRaoSmarak(map: MapData): void {
  NANA_SMARAK.length = 0; RING = null; WALKS = [];
  if (map.area !== AREA) return;
  const park = map.parks.find((p) => p.name === 'Nana Rao Peshva Smarak Park');
  if (!park) return;
  const ring = park.pts as P2[]; RING = ring; park.kind = 'woods';
  const inside = map.buildings.filter((b) => pointInPoly(...mid(b.pts as P2[]), ring));
  for (const c of [[77, -42], [58, -76]] as P2[]) { const b = inside.find((x) => Math.hypot(mid(x.pts as P2[])[0] - c[0], mid(x.pts as P2[])[1] - c[1]) < 8); if (b) NANA_SMARAK.push({ pts: b.pts, h: 8, name: '', kind: 'yes' } as unknown as Building); }
  map.buildings = map.buildings.filter((b) => !inside.includes(b) && Math.hypot(mid(b.pts as P2[])[0] - at(-8, 0)[0], mid(b.pts as P2[])[1] - at(-8, 0)[1]) > 16);
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], ring));
  WALKS = map.roads.filter((r) => r.cls === 'footway' && r.pts.some((p) => pointInPoly(p[0], p[1], ring))).map((r) => r.pts as P2[]);
  const spots: [P2, number][] = [[STATUE, 11], [GAZEBO, 8], [FOUNT, 9], [INNER, 13], [GATE, 14], [CANNONS[0], 6], [CANNONS[1], 6], ...NANA_SMARAK.map((b): [P2, number] => [mid(b.pts as P2[]), 16])];
  let sd = 41; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 12) for (let z = Math.min(...zs); z < Math.max(...zs); z += 12) {
    const tx = x + rnd() * 8, tz = z + rnd() * 8;
    if (!pointInPoly(tx, tz, ring) || lineDist(tx, tz, [...ring, ring[0]]) < 3.5 || lineDist(tx, tz, ENTRY) < 8 || WALKS.some((w) => lineDist(tx, tz, w) < 3.6) || spots.some(([p, r]) => Math.hypot(tx - p[0], tz - p[1]) < r)) continue;
    map.furniture.push({ t: 'tree', p: [tx, tz], src: 'nana_smarak' });
  }
}

/** red sandstone in coursed blocks */
function stoneTex(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d')!;
  let s = 7; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let row = 0; row < 8; row++) for (let col = 0; col < 4; col++) { const v = Math.round((r() - 0.5) * 22); g.fillStyle = `rgb(${172 + v},${84 + v * 0.6},${66 + v * 0.5})`; g.fillRect(col * 64 + (row % 2 ? 32 : 0) - 64, row * 32, 64, 32); g.fillRect(col * 64 + (row % 2 ? 32 : 0), row * 32, 64, 32); }
  g.strokeStyle = 'rgba(60,24,18,0.5)'; g.lineWidth = 1.5; for (let row = 0; row <= 8; row++) { g.beginPath(); g.moveTo(0, row * 32); g.lineTo(256, row * 32); g.stroke(); for (let col = 0; col < 5; col++) { const x = col * 64 + (row % 2 ? 32 : 0); g.beginPath(); g.moveTo(x, row * 32); g.lineTo(x, row * 32 + 32); g.stroke(); } }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class NanaRaoSmarak {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): NanaRaoSmarak | null { return map.area === AREA && RING ? new NanaRaoSmarak(RING) : null; }

  private constructor(ring: P2[]) {
    const k = this.k, g = k.geo, mb = k.mb, RED = '#a8483a', CREAM = '#e6d6b8', PINK = '#d99a8a', rye = -Math.atan2(E[1], E[0]);
    this.group = k.group;
    const stone = stoneTex(), sm = new THREE.MeshStandardMaterial({ map: stone, roughness: 0.92, side: THREE.DoubleSide });
    const eb = (a: number, y: number, b: number, sa: number, sy: number, sb: number, col: string): void => { const [x, z] = at(a, b); g.box(x, y, z, sb, sy, sa, col, rye); };   // a box at (into, along): sb along the wall, sa deep
    const sign = (p: P2, y: number, w: number, h: number, t: THREE.Texture, n: P2): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.6 : 0.05)); m.position.set(p[0], y, p[1]); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const walls = (pts: P2[], h: number, closed: boolean): void => { const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.hypot(b[0] - a[0], b[1] - a[1]) / 4, m = h / 4; pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], h, b[1], a[0], 0, a[1], b[0], h, b[1], a[0], h, a[1]); uv.push(0, 0, n, 0, n, m, 0, 0, n, m, 0, m); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.computeVertexNormals(); const me = new THREE.Mesh(bg, sm); me.castShadow = me.receiveShadow = true; this.group.add(me); };
    const merlons = (a: P2, b: P2, y: number, col: string): void => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.8)), r = -Math.atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; g.box(a[0] + (b[0] - a[0]) * t, y + 0.4, a[1] + (b[1] - a[1]) * t, 0.95, 0.8, 0.5, col, r); } };
    const tower = (p: P2, r: number, h: number, dome: boolean): void => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, h, 20, 1, true), sm); m.position.set(p[0], h / 2, p[1]); m.castShadow = true; this.group.add(m);
      g.cyl(p[0], h, p[1], r + 0.25, 0.35, CREAM, 20).cyl(p[0], h * 0.62, p[1], r + 0.08, 0.3, CREAM, 20); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.box(p[0] + Math.cos(a) * r, h + 0.75, p[1] + Math.sin(a) * r, 0.9, 0.8, 0.45, RED, -a + Math.PI / 2); }
      if (dome) { g.cyl(p[0], h + 0.35, p[1], r * 0.62, 1.2, RED, 12).sphere(p[0], h + 1.55, p[1], r * 0.7, CREAM, 1, 0.6, 1).cyl(p[0], h + 2.5, p[1], 0.06, 0.8, '#c9a23a', 5); } else mb.disc(p[0], p[1], r, h, C('#8a7a6a'), 20);
      k.solid.push([p[0], p[1], r + 0.3, h]); };

    // ---- the boundary wall: red, with a cream cap and piers, open at the gate
    { const run: P2[] = [at(0, 8.4), ring[9], ring[10], ...ring.slice(0, 9), at(0, -8.4)]; mb.slab(run, 0.4, 0, 2.5, C(RED)); mb.slab(run, 0.5, 2.5, 2.66, C(CREAM));
      for (let i = 0; i + 1 < run.length; i++) { const [a, b] = [run[i], run[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 9)), r = -Math.atan2(b[1] - a[1], b[0] - a[0]); for (let j = 0; j <= n; j++) { g.box(a[0] + ((b[0] - a[0]) * j) / n, 1.45, a[1] + ((b[1] - a[1]) * j) / n, 0.7, 2.9, 0.7, RED, r); } } }
    // ---- the gate: two round towers under small domes, a pointed arch between, the name band, iron gates, the ticket window
    for (const s of [-1, 1]) tower(at(0, s * 6.9), 2.9, 10.5, true);
    { for (const s of [-1, 1]) { eb(0, 3.6, s * 3.6, 2.6, 7.2, 1.4, RED); }
      { const [x, z] = at(0, 0); g.add(new THREE.TorusGeometry(2.3, 0.32, 8, 20, Math.PI), CREAM, new THREE.Matrix4().makeTranslation(x, 4.7, z).multiply(new THREE.Matrix4().makeRotationY(rye))); eb(0, 5.85, 0, 2.6, 2.3, 4.6, RED); }
      eb(0, 8.1, 0, 2.6, 2.2, 8.8, RED); eb(0, 9.3, 0, 2.9, 0.3, 9.2, CREAM); merlons(at(0, -4.4), at(0, 4.4), 9.45, RED);
      const t = banner(2048, 300, '#f4f1ea', RED, [{ text: 'नाना राव पेशवा स्मारक पार्क', size: 150, color: '#a01f1f', y: 150 }, { text: 'NANA RAO PESHWA SMARAK PARK · BITHOOR', size: 66, color: '#3a2a22', y: 250 }]);
      sign(at(-1.36, 0), 8.1, 8.4, 1.3, t, [-GD[0], -GD[1]]); sign(at(1.36, 0), 8.1, 8.4, 1.3, t, GD);
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const [x, z] = at(1.6 + i * 0.32, s * 2.5); g.cyl(x, 0.1, z, 0.04, 3.2, '#2a2c30', 5); }
      const [bx, bz] = at(-5, 12.5); g.box(bx, 1.5, bz, 3.4, 3.0, 3.0, RED, rye); g.box(bx, 3.15, bz, 3.8, 0.3, 3.4, CREAM, rye); k.solid.push([bx, bz, 2.2, 3]);
      sign(at(-6.56, 12.5), 2.3, 2.6, 0.9, banner(512, 180, '#f2c41c', '#1c1c1c', [{ text: 'टिकट घर · TICKETS', size: 50, color: '#1c1c1c', y: 78 }, { text: 'प्रवेश ₹20', size: 50, color: '#a01f1f', y: 146 }]), [-GD[0], -GD[1]]); eb(-6.54, 1.3, 12.5, 0.06, 0.9, 1.4, NIGHT ? '#e8d59a' : '#26303a');
      if (NIGHT) for (const b of [-3, 3]) { const [x, z] = at(-2, b); k.bulbs.add(x, 6.6, z, '#ffe2a8', -1, 8); } }
    // ---- the way in: paving, hedges, flags on poles, a yellow barrier; the inner gate of pink and cream with battlements, a round bastion beside
    k.walk(ENTRY, 7, '#9a948a', 0.06);
    for (const s of [-1, 1]) { k.hedge([at(4, s * 4.6), at(19, s * 4.6)], 0.8, 0.8); for (let i = 0; i < 4; i++) { const [x, z] = at(5 + i * 5, s * 5.8); g.cyl(x, 0, z, 0.05, 5.2, '#c8ccd0', 5); const [fx, fz] = at(5 + i * 5 + 0.5, s * 5.8); g.box(fx, 4.8, fz, 0.03, 0.6, 1.0, ['#f2c41c', '#c2262d', '#1f7a43'][(i + (s > 0 ? 1 : 0)) % 3], rye); } }
    k.rail([at(9, -3.4), at(9, -0.6)], 1.1, '#f2c41c'); 
    { const a0 = 26; for (const s of [-1, 1]) { eb(a0, 3.5, s * 5.6, 1.6, 7.0, 5.0, PINK); eb(a0 - 0.82, 3.6, s * 5.6, 0.06, 4.4, 3.2, CREAM); const [x, z] = at(a0, s * 5.6); k.solid.push([x, z, 2.6, 7]); }
      eb(a0, 6.1, 0, 1.6, 1.8, 6.4, PINK); eb(a0, 7.1, 0, 1.9, 0.25, 16.6, CREAM); merlons(at(a0, -8.1), at(a0, 8.1), 7.2, PINK);
      { const [x, z] = at(a0, 0); g.add(new THREE.TorusGeometry(3.1, 0.3, 8, 20, Math.PI), CREAM, new THREE.Matrix4().makeTranslation(x, 2.1, z).multiply(new THREE.Matrix4().makeRotationY(rye))); }
      tower(at(a0 + 1, 13.5), 4.6, 6.2, false);
      const [x, z] = at(a0 + 9, 5.6); g.cyl(x, 0, z, 0.05, 2.2, '#3a3d40', 5); sign([x, z], 2.0, 2.6, 1.0, banner(512, 200, '#f2c41c', '#1c1c1c', [{ text: 'संग्रहालय', size: 70, color: '#1c1c1c', y: 84 }, { text: 'MUSEUM  →', size: 60, color: '#1c1c1c', y: 164 }]), [-GD[0], -GD[1]]); }
    // ---- the park's walks, red paved; lamps and benches along them
    for (const w of WALKS) k.walk(w, 2.6, '#a8584a', 0.05);
    WALKS.forEach((w, i) => { const [x, z] = w[Math.floor(w.length / 2)]; if (i % 2) k.lamp(x + 2.2, z + 1.2); else k.bench(x + 2.4, z - 1.4, i); });
    // ---- the statue: Nana Rao Peshwa in bronze, sword raised, on a granite pedestal on a round red platform
    { const [x, z] = STATUE, B = '#5a4632', f: P2 = [0.847, 0.532]; g.cyl(x, 0, z, 6.2, 0.5, RED, 28).cyl(x, 0.5, z, 5.0, 0.4, '#b9655a', 28).cyl(x, 0.9, z, 1.5, 3.0, '#6a625c', 4).cyl(x, 3.9, z, 1.7, 0.25, '#4a443e', 4);
      g.cyl(x - 0.22, 4.15, z, 0.17, 1.2, B, 8).cyl(x + 0.22, 4.15, z, 0.17, 1.2, B, 8).cyl(x, 5.3, z, 0.42, 1.25, B, 10, 0.34).sphere(x, 6.82, z, 0.27, B).sphere(x, 7.06, z, 0.33, B, 1, 0.5, 1);
      k.rod([x + 0.38, 6.4, z], [x + 0.75, 7.3, z + 0.1], B, 0.1); k.rod([x + 0.75, 7.3, z + 0.1], [x + 1.0, 8.9, z + 0.3], '#8a8f94', 0.035); k.rod([x - 0.38, 6.4, z], [x - 0.55, 5.4, z + 0.1], B, 0.1);
      sign([x + f[0] * 1.24, z + f[1] * 1.24], 2.4, 1.5, 0.8, banner(512, 256, '#2a2622', '#c9a23a', [{ text: 'नाना राव पेशवा', size: 78, color: '#e6d6a8', y: 110 }, { text: '1857', size: 70, color: '#e6d6a8', y: 210 }]), f);
      k.rail(Array.from({ length: 17 }, (_, i): P2 => [x + Math.cos((i / 16) * Math.PI * 2) * 6.4, z + Math.sin((i / 16) * Math.PI * 2) * 6.4]).slice(2), 0.9, '#f2c41c', false);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.shrub(x + Math.cos(a) * 5.6, z + Math.sin(a) * 5.6, i % 2 ? '#f2c41c' : '#e8792b', 0.4); } k.solid.push([x, z, 2.0, 5]); if (NIGHT) k.bulbs.add(x + 3, 3, z + 2, '#ffe2a8', -1, 8); }
    // ---- the museum and the reception: red sandstone blocks under battlements
    NANA_SMARAK.forEach((b, i) => { const p = b.pts as P2[], h = i ? 6 : 8; walls(p, h, true); mb.polygon(p, h, C('#8a7a6a')); p.forEach((a, j) => merlons(a, p[(j + 1) % p.length], h, RED)); for (const c of p) g.box(c[0], h / 2 + 0.6, c[1], 1.2, h + 1.2, 1.2, RED, 0); });
    // ---- cannons on wheels in railed rounds of flowers
    for (const [x, z] of CANNONS) { mb.disc(x, z, 3.4, 0.06, C('#6a8a44'), 20); g.box(x, 0.7, z, 0.5, 0.5, 1.9, '#2a2622', rye);
      for (const s of [-1, 1]) { const [wx, wz] = [x + GD[0] * s * 0.75, z + GD[1] * s * 0.75]; g.add(new THREE.TorusGeometry(0.85, 0.09, 6, 16), '#2a2622', new THREE.Matrix4().makeTranslation(wx, 0.95, wz).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(GD[0], GD[1])))); }
      k.rod([x - E[0] * 0.9, 0.95, z - E[1] * 0.9], [x + E[0] * 1.5, 1.5, z + E[1] * 1.5], '#1c1c1e', 0.24);
      k.rail(Array.from({ length: 13 }, (_, i): P2 => [x + Math.cos((i / 12) * Math.PI * 2) * 3.5, z + Math.sin((i / 12) * Math.PI * 2) * 3.5]), 0.9, '#f2c41c', false);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.shrub(x + Math.cos(a) * 2.7, z + Math.sin(a) * 2.7, i % 2 ? '#f2c41c' : '#e8792b', 0.35); } k.solid.push([x, z, 1.6, 2]); }
    // ---- the gazebo under its red dome, the tiered red fountain in a basin, the blue-painted channel along the wall
    { const [x, z] = GAZEBO; g.cyl(x, 0, z, 4.2, 0.5, RED, 8); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.cyl(x + Math.cos(a) * 3.4, 0.5, z + Math.sin(a) * 3.4, 0.14, 3.0, '#f4f1ea', 8); }
      g.cyl(x, 3.5, z, 4.0, 0.3, '#f4f1ea', 8); g.add(new THREE.SphereGeometry(3.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#b3382c', new THREE.Matrix4().makeTranslation(x, 3.8, z).multiply(new THREE.Matrix4().makeScale(1, 0.62, 1))); g.cyl(x, 6.0, z, 0.08, 0.9, '#c9a23a', 5); k.solid.push([x, z, 0.5, 0.5]); }
    { const [x, z] = FOUNT; g.cyl(x, 0, z, 4.4, 0.6, RED, 24); mb.disc(x, z, 4.0, 0.62, C('#5aa0c8'), 24); g.cyl(x, 0.3, z, 0.4, 1.4, '#b3382c', 10).cyl(x, 1.7, z, 1.7, 0.25, '#b3382c', 16, 1.9).cyl(x, 1.95, z, 0.3, 1.0, '#b3382c', 10).cyl(x, 2.95, z, 1.1, 0.2, '#b3382c', 16, 1.25).cyl(x, 3.15, z, 0.2, 0.8, '#b3382c', 8).cyl(x, 3.95, z, 0.6, 0.16, '#b3382c', 12, 0.7).sphere(x, 4.3, z, 0.22, '#b3382c');
      k.hedge(Array.from({ length: 15 }, (_, i): P2 => [x + Math.cos((i / 16) * Math.PI * 2) * 6, z + Math.sin((i / 16) * Math.PI * 2) * 6]), 0.7, 0.7); k.solid.push([x, z, 4.4, 1]); }
    { const a = ring[3], f: P2 = [0.81, 0.587], n: P2 = [-0.587, 0.81], Q = (t: number, o: number): P2 => [a[0] + f[0] * t + n[0] * o, a[1] + f[1] * t + n[1] * o];
      mb.polygon([Q(5, 5), Q(44, 5), Q(44, 10), Q(5, 10)], 0.04, C('#5aa0c8')); mb.slab([Q(5, 5), Q(44, 5), Q(44, 10), Q(5, 10), Q(5, 5)], 0.35, 0, 0.4, C(RED)); }
    k.finish();
  }
}
