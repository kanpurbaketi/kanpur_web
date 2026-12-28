import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, lineDist } from './parkKit';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Mahatma Gandhi Park (Katehri Bagh; the thirty-second of Kanpur's places built from references, 2026-12-29), the
 cantonment's old garden. OpenStreetMap has the park's outline (five corners, about two hectares) and the road along
 its south-east side, nothing inside but small boxes, which are taken out; the arrangement inside is my own. The look
 is from frames of three visitors' videos (YouTube ids tGQduIscH04, Tyxs1fTkQ5g, w6KoB1rjJfo):

   the way in     two gate lodges of red brick under red tiled gables, yellow railings, the park's name on a board
   the round      a blue basin with a concrete tree in it (stone monkeys on its boughs), red tiled paving round it
   the Buddha     a golden seated Buddha on white steps on a red round, under a roof on eight steel posts
   the chhatri    a sandstone pavilion with a ribbed dome on eight pillars, a balustrade round its platform
   the pond       the boating pond in a pale blue kerb, a concrete footbridge over it with rails made as logs
   and            the children's ground (a play unit in red, blue and yellow, long slides, swings), a gazebo under a
                  tiled roof, the banyan on its round platform, three painted seats for small children, red tiled
                  walks between hedges, benches, lamps, palms, the painted wall with its scalloped top
*/

const AREA = 'kanpur_grid_s2_e4';
let RING: P2[] | null = null;
const GATE: P2 = [-205, 312], FOUNT: P2 = [-240, 272], POND: P2 = [-270, 337], BUDDHA: P2 = [-215, 212], CHHATRI: P2 = [-278, 285], PLAY: P2 = [-180, 233], GAZEBO: P2 = [-252, 236], BANYAN: P2 = [-228, 248];
const WALKS: P2[][] = [
  [GATE, [-225, 292], FOUNT],
  [FOUNT, [-262, 296], [-285, 318], [-290, 350], [-280, 372], [-262, 352], [-245, 325], [-225, 292]],
  [FOUNT, [-270, 262], [-292, 268], [-262, 238], [-232, 205], [-212, 192], [-198, 212], [-180, 214], [-160, 232], [-185, 255], [-215, 262], FOUNT],
];
const PA = 1.35, PRX = 12.5, PRZ = 7.5;                          // the pond: its long axis' angle, half-lengths
const pondPt = (t: number, k = 1): P2 => { const r = 1 + 0.09 * Math.sin(t * 3 + 0.6), u = Math.cos(t) * PRX * r * k, v = Math.sin(t) * PRZ * r * k; return [POND[0] + Math.cos(PA) * u - Math.sin(PA) * v, POND[1] + Math.sin(PA) * u + Math.cos(PA) * v]; };
const SPOTS: [P2, number][] = [[FOUNT, 11], [POND, 17], [BUDDHA, 8], [CHHATRI, 9], [PLAY, 15], [GAZEBO, 6], [BANYAN, 5], [GATE, 12]];
const free = (x: number, z: number): boolean => WALKS.every((w) => lineDist(x, z, w) > 4.4) && SPOTS.every(([p, r]) => Math.hypot(x - p[0], z - p[1]) > r);

/** before the city is built: the map's boxes inside the park out, the pond into the map's water, the park's own trees */
export function prepareGandhiPark(map: MapData): void {
  RING = null;
  if (map.area !== AREA) return;
  const park = map.parks.find((p) => p.name === 'Mahatma Gandhi Park');
  if (!park) return;
  const ring = park.pts as P2[]; RING = ring;
  const edge = (x: number, z: number): number => Math.min(...ring.map((p, i) => lineDist(x, z, [p, ring[(i + 1) % ring.length]])));
  map.buildings = map.buildings.filter((b) => !pointInPoly(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length, ring));
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], ring));
  map.water.push({ pts: Array.from({ length: 28 }, (_, i) => pondPt((i / 28) * Math.PI * 2)), name: 'Mahatma Gandhi Park' });
  park.kind = 'woods';
  let sd = 91; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let x = -322; x < -130; x += 9.5) for (let z = 166; z < 398; z += 9.5) {
    const tx = x + rnd() * 6.5, tz = z + rnd() * 6.5;
    if (pointInPoly(tx, tz, ring) && edge(tx, tz) > 3 && free(tx, tz)) map.furniture.push({ t: 'tree', p: [tx, tz], src: 'gandhi_park' });
  }
}

export class GandhiPark {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): GandhiPark | null { return map.area === AREA && RING ? new GandhiPark(RING) : null; }

  private constructor(ring: P2[]) {
    const k = this.k, g = k.geo, mb = k.mb, T = (x: number, y: number, z: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(x, y, z);
    this.group = k.group;
    const along = (w: P2[], step: number, off: number, fn: (x: number, z: number, a: number) => void): void => {
      let carry = step / 2;
      for (let i = 0; i + 1 < w.length; i++) { const [a, b] = [w[i], w[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (; carry < l; carry += step) fn(a[0] + ux * carry + uz * off, a[1] + uz * carry - ux * off, Math.atan2(uz, ux)); carry -= l; }
    };
    const ok = (x: number, z: number, r = 0): boolean => pointInPoly(x, z, ring) && SPOTS.every(([p, sr]) => Math.hypot(x - p[0], z - p[1]) > sr - 2 + r);
    // ---- the red tiled walks, hedges in short runs, benches, lamps, shrubs, palms by the round
    WALKS.forEach((w, i) => {
      k.walk(w, i === 0 ? 5 : 3.4, '#b5604c', 0.06);
      along(w, 7, (i === 0 ? 2.5 : 1.7) + 0.8, (x, z, a) => { if (ok(x, z, 1)) k.hedge([[x - Math.cos(a) * 2.6, z - Math.sin(a) * 2.6], [x + Math.cos(a) * 2.6, z + Math.sin(a) * 2.6]], 0.55, 0.5); });
      along(w, 21, -3.6, (x, z) => { if (ok(x, z)) k.lamp(x, z); });
      along(w, 24, 4.4, (x, z, a) => { if (ok(x, z, 2)) this.bench(x, z, -a); });
      along(w, 12, -6, (x, z) => { if (ok(x, z, 2) && free(x, z)) k.shrub(x, z, ['#e8862a', '#d8437a', '#f4f1e6', '#c2262d'][Math.round(Math.abs(x * 3 + z)) % 4], 0.85); });
    });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; k.palm(FOUNT[0] + Math.cos(a) * 12.5, FOUNT[1] + Math.sin(a) * 12.5); }
    // ---- the round: red tiles, the blue basin, the concrete tree with stone monkeys on its boughs
    { const [x, z] = FOUNT; mb.disc(x, z, 9.5, 0.07, C('#b5604c'), 32); g.cyl(x, 0, z, 5.2, 0.75, '#8fc7d6', 28).cyl(x, 0.75, z, 5.35, 0.08, '#6fb0c2', 28); mb.disc(x, z, 4.8, 0.84, C('#4f7f86'), 28);
      g.cyl(x, 0.3, z, 0.45, 3.4, '#5b4a3c', 8, 0.3);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.4, r = 1.9 + (i % 2) * 0.7, y = 4.0 + (i % 3) * 0.55, e: [number, number, number] = [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; k.rod([x, 3.2 + (i % 2) * 0.3, z], e, '#5b4a3c', 0.16); k.rod(e, [e[0] + Math.cos(a + 0.6) * 0.9, y + 0.7, e[2] + Math.sin(a + 0.6) * 0.9], '#5b4a3c', 0.09);
        if (i % 2 === 0) g.sphere(e[0], y + 0.42, e[2], 0.3, '#8a7a68', 1, 1.25, 1).sphere(e[0], y + 0.9, e[2], 0.2, '#8a7a68'); }
      k.solid.push([x, z, 5.4, 1]); k.rail(Array.from({ length: 21 }, (_, i): P2 => [x + Math.cos((i / 22) * Math.PI * 2 + 0.5) * 7.6, z + Math.sin((i / 22) * Math.PI * 2 + 0.5) * 7.6]), 0.8, '#d9b21c', false); }
    // ---- the golden Buddha on white steps on a red round, under a roof on eight steel posts
    { const [x, z] = BUDDHA; g.cyl(x, 0, z, 4.6, 0.8, '#c8304a', 24).cyl(x, 0.8, z, 4.7, 0.06, '#e3dccf', 24);
      for (let i = 0; i < 3; i++) g.box(x, 0.95 + i * 0.3, z, 3.0 - i * 0.6, 0.3, 3.0 - i * 0.6, '#efece6', 0.5); for (let i = 0; i < 4; i++) g.box(x + Math.sin(0.5) * (5.5 - i * 0.45), 0.1 + i * 0.2, z + Math.cos(0.5) * (5.5 - i * 0.45), 2.2, 0.2, 0.5, '#efece6', 0.5);
      const G = '#d6a520', y = 1.7; g.sphere(x, y + 0.28, z, 1.0, G, 1.05, 0.34, 0.8).sphere(x, y + 1.05, z, 0.62, G, 1, 1.25, 0.72).sphere(x, y + 2.05, z, 0.36, G, 1, 1.12, 1).sphere(x, y + 2.47, z, 0.15, G);
      for (const s of [-1, 1]) g.sphere(x + Math.cos(0.5) * s * 0.66, y + 1.0, z - Math.sin(0.5) * s * 0.66, 0.2, G, 1, 2.6, 1);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.1; g.cyl(x + Math.cos(a) * 3.9, 0.8, z + Math.sin(a) * 3.9, 0.07, 4.2, '#b9bec2', 6); }
      g.add(new THREE.CylinderGeometry(0.5, 4.9, 1.5, 8), '#7d7166', T(x, 5.75, z)); g.cyl(x, 4.95, z, 4.9, 0.1, '#5f564e', 8); k.solid.push([x, z, 4.6, 2]); if (NIGHT) k.bulbs.add(x, 4.4, z, '#ffe2a0', -1, 9); }
    // ---- the sandstone chhatri: a ribbed dome on eight pillars, a balustrade round its platform
    { const [x, z] = CHHATRI, S = '#cfa77c', SD = '#b98f66'; g.cyl(x, 0, z, 6.4, 0.9, S, 8).cyl(x, 0.9, z, 6.5, 0.08, SD, 8);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.cyl(x + Math.cos(a) * 3.2, 0.9, z + Math.sin(a) * 3.2, 0.24, 3.4, S, 8).cyl(x + Math.cos(a) * 3.2, 0.9, z + Math.sin(a) * 3.2, 0.34, 0.3, SD, 8).cyl(x + Math.cos(a) * 3.2, 4.1, z + Math.sin(a) * 3.2, 0.34, 0.25, SD, 8);
        if (i !== 1) for (let j = 0; j < 7; j++) { const b = a + ((j + 0.5) / 7) * (Math.PI / 4), r = 6.0 / Math.cos(((j + 0.5) / 7 - 0.5) * (Math.PI / 4)) * Math.cos(Math.PI / 8); g.cyl(x + Math.cos(b) * r, 0.98, z + Math.sin(b) * r, 0.09, 0.7, S, 5); }
        if (i !== 1) { const p = (t: number): [number, number, number] => [x + Math.cos(a + t) * 6.0, 1.72, z + Math.sin(a + t) * 6.0]; k.rod(p(0), p(Math.PI / 4), SD, 0.09); } }
      g.cyl(x, 4.35, z, 3.9, 0.3, SD, 8).cyl(x, 4.65, z, 3.3, 0.5, S, 16); g.sphere(x, 5.1, z, 3.0, S, 1, 0.82, 1); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.sphere(x + Math.cos(a) * 1.5, 5.15, z + Math.sin(a) * 1.5, 1.56, SD, 0.3, 1.5, 0.3); } g.cyl(x, 7.45, z, 0.3, 0.3, SD, 8).cyl(x, 7.75, z, 0.08, 0.8, SD, 5, 0.02);
      for (let i = 0; i < 4; i++) { const r = 7.0 + i * 0.4, a = Math.PI / 4 + Math.PI / 8; g.box(x + Math.cos(a) * r, 0.68 - i * 0.2, z + Math.sin(a) * r, 0.45, 0.2, 3, S, -a); }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.solid.push([x + Math.cos(a) * 3.2, z + Math.sin(a) * 3.2, 0.35, 4]); } }
    // ---- the boating pond in its pale blue kerb, the concrete footbridge with rails made as logs
    { const N = 40, outer = Array.from({ length: N + 1 }, (_, i) => pondPt((i / N) * Math.PI * 2, 1.04)); mb.slab(outer, 0.55, 0, 0.5, C('#9fd3df')); k.rings.push({ ring: outer.slice(0, N), h: 0.5, thin: true });
      const ax: P2 = [-Math.sin(PA), Math.cos(PA)], L = 11.5, a: P2 = [POND[0] - ax[0] * L, POND[1] - ax[1] * L], ry = -Math.atan2(ax[1], ax[0]), LOG = '#6a5646';
      for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12, y = 0.25 + Math.sin(t * Math.PI) * 1.1; g.box(a[0] + ax[0] * 2 * L * t, y, a[1] + ax[1] * 2 * L * t, (2 * L) / 12 + 0.08, 0.22, 2.4, '#9a958c', ry); }
      for (const s of [-1.2, 1.2]) { let prev: [number, number, number] | null = null; for (let i = 0; i <= 8; i++) { const t = i / 8, y = 0.3 + Math.sin(t * Math.PI) * 1.1, p: [number, number, number] = [a[0] + ax[0] * 2 * L * t + ax[1] * s, y, a[1] + ax[1] * 2 * L * t - ax[0] * s]; k.rod(p, [p[0], y + 1.0, p[2]], LOG, 0.09); if (prev) { k.rod([prev[0], prev[1] + 0.95, prev[2]], [p[0], y + 0.95, p[2]], LOG, 0.08); k.rod([prev[0], prev[1] + 0.25, prev[2]], [p[0], y + 0.95, p[2]], LOG, 0.06); } prev = p; } }
      for (const [t, col] of [[0.9, '#e8c52a'], [2.6, '#c8304a'], [4.6, '#2f8fd0']] as [number, string][]) { const [x, z] = pondPt(t, 0.55); g.box(x, 0.2, z, 2.2, 0.36, 1.0, col, PA + t).box(x, 0.48, z, 0.9, 0.3, 0.8, '#efece6', PA + t); } }
    // ---- the children's ground: sand, the play unit, two long slides, swings
    { const [x, z] = PLAY; mb.disc(x, z, 13, 0.06, C('#c9b48f'), 28);
      for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) g.cyl(x + dx, 0, z + dz, 0.09, 4.2, '#2a62b8', 6); g.box(x, 1.7, z, 2.9, 0.14, 2.9, '#e8c52a', 0); g.add(new THREE.ConeGeometry(2.4, 1.3, 4), '#c8304a', T(x, 4.8, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4)));
      g.add(new THREE.BoxGeometry(4.4, 0.1, 0.9), '#c8304a', T(x + 3.3, 0.9, z).multiply(new THREE.Matrix4().makeRotationZ(-0.4))); g.add(new THREE.CylinderGeometry(0.6, 0.6, 3.2, 10, 1, true), '#e3d2a0', T(x - 3.0, 2.2, z).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)));
      for (let i = 0; i < 4; i++) g.box(x, 0.2 + i * 0.4, z + 1.9 + (3 - i) * 0.4, 1.0, 0.1, 0.4, '#e8862a', 0); k.solid.push([x, z, 2.2, 2]);
      for (const [sx, sz, ry] of [[-7, -5, 0.5], [-6, 5.5, -0.4]]) { const X = x + sx, Z = z + sz, c = Math.cos(ry), s = Math.sin(ry); g.add(new THREE.BoxGeometry(6.4, 0.1, 0.8), '#c66a3a', T(X, 1.55, Z).multiply(new THREE.Matrix4().makeRotationY(-ry)).multiply(new THREE.Matrix4().makeRotationZ(-0.5)));
        for (const d of [-0.35, 0.35]) g.cyl(X - c * 2.8 - s * d, 0, Z - s * 2.8 + c * d, 0.05, 3.2, '#d9b21c', 5); for (let j = 0; j < 7; j++) g.box(X - c * (3.0 + j * 0.06), 0.4 + j * 0.42, Z - s * (3.0 + j * 0.06), 0.06, 0.05, 0.8, '#d9b21c', -ry); k.solid.push([X, Z, 1.2, 2]); }
      { const a: P2 = [x + 5, z + 6], b: P2 = [x + 10, z + 3], d = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const q of [a, b]) for (const o of [-0.8, 0.8]) k.rod([q[0] - Math.sin(d) * o, 0, q[1] + Math.cos(d) * o], [q[0], 2.6, q[1]], '#c8304a', 0.05); k.rod([a[0], 2.6, a[1]], [b[0], 2.6, b[1]], '#d9b21c', 0.05);
        for (const t of [0.3, 0.7]) { const sx = a[0] + (b[0] - a[0]) * t, sz = a[1] + (b[1] - a[1]) * t; for (const o of [-0.22, 0.22]) g.cyl(sx + Math.cos(d) * o, 0.6, sz + Math.sin(d) * o, 0.012, 2.0, '#55595c', 4); g.box(sx, 0.6, sz, 0.55, 0.05, 0.3, '#2a62b8', -d); } k.solid.push([a[0], a[1], 0.5, 2], [b[0], b[1], 0.5, 2]); } }
    // ---- the gazebo under a tiled roof, the banyan on its platform, three painted seats for small children
    { const [x, z] = GAZEBO, WD = '#8a5a3c'; g.cyl(x, 0, z, 4.2, 0.4, '#b9a58c', 6); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.cyl(x + Math.cos(a) * 3.5, 0.4, z + Math.sin(a) * 3.5, 0.13, 2.9, WD, 6); k.solid.push([x + Math.cos(a) * 3.5, z + Math.sin(a) * 3.5, 0.2, 3]); if (i !== 0) { const b = ((i + 1) / 6) * Math.PI * 2; k.rod([x + Math.cos(a) * 3.5, 1.3, z + Math.sin(a) * 3.5], [x + Math.cos(b) * 3.5, 1.3, z + Math.sin(b) * 3.5], WD, 0.06); } }
      g.add(new THREE.CylinderGeometry(0.3, 5.0, 2.0, 6), '#a8553f', T(x, 4.3, z)); g.cyl(x, 5.3, z, 0.12, 0.5, WD, 5); }
    { const [x, z] = BANYAN; g.cyl(x, 0, z, 3.6, 0.6, '#d9d2c2', 20).cyl(x, 0.6, z, 3.7, 0.1, '#c8304a', 20).cyl(x, 0.7, z, 1.3, 6.5, '#6b5a48', 9, 0.9); for (let i = 0; i < 5; i++) { const a = i * 1.26; g.cyl(x + Math.cos(a) * 1.7, 0.7, z + Math.sin(a) * 1.7, 0.12, 5.4, '#75644f', 5); }
      for (const [dx, dy, dz, s] of [[0, 1, 0, 6], [5, 0, 2, 4.6], [-4.6, 0.4, -3, 4.8], [1.5, 2.4, -4.6, 4.2], [-2.4, 2, 4.8, 4.4], [4, 1.6, -3.4, 3.8]]) g.sphere(x + dx, 8 + dy, z + dz, s, ['#3f7a3d', '#4a8a45', '#356b36'][Math.abs(Math.round(dx + dz)) % 3], 1, 0.62, 1); k.solid.push([x, z, 3.6, 1.2]); }
    for (let i = 0; i < 3; i++) { const x = -206 + i * 2.6, z = 268 - i * 1.2; g.box(x, 0.15, z, 2.2, 0.3, 2.2, '#b5604c', 0.4).sphere(x, 0.62, z, 0.55, '#e8a82a', 1, 0.55, 1).sphere(x, 1.05, z, 0.36, '#e8a82a'); k.solid.push([x, z, 0.8, 1]); }
    // ---- the way in: two lodges of red brick under red tiled gables, the name board; the painted wall with its scalloped top
    { const dal: P2 = [0.698, -0.716], din: P2 = [-0.716, -0.698], ga = Math.atan2(dal[1], dal[0]), G = (a: number, i: number): P2 => [GATE[0] + dal[0] * a + din[0] * i, GATE[1] + dal[1] * a + din[1] * i];
      mb.polygon([G(-3, -5), G(3, -5), G(3, 2), G(-3, 2)], 0.05, C('#b5604c'));
      for (const s of [-1, 1]) { const [x, z] = G(s * 6.2, 2.2); g.box(x, 1.5, z, 5.2, 3.0, 4.0, '#a8553f', -ga).box(x, 0.3, z, 5.4, 0.6, 4.2, '#8d8a84', -ga);
        for (const t of [-1, 1]) g.add(new THREE.BoxGeometry(5.8, 0.14, 2.7), '#b23a2c', T(x + din[0] * t * 1.1, 3.75, z + din[1] * t * 1.1).multiply(new THREE.Matrix4().makeRotationY(-ga)).multiply(new THREE.Matrix4().makeRotationX(t * 0.62)));
        const [wx, wz] = G(s * 6.2, 0.17); g.box(wx, 1.6, wz, 1.5, 1.3, 0.08, '#efece6', -ga).box(wx, 1.6, wz - din[1] * 0.02, 1.3, 1.1, 0.1, '#3a4a52', -ga); k.solid.push([x, z, 3, 3]); if (NIGHT) k.bulbs.add(wx - din[0], 2.6, wz - din[1], '#ffe2a8', -1, 7);
        const [px, pz] = G(s * 3.2, 0); g.box(px, 1.4, pz, 0.5, 2.8, 0.5, '#a8553f', -ga).box(px, 2.9, pz, 0.7, 0.2, 0.7, '#efece6', -ga); k.solid.push([px, pz, 0.4, 3]);
        for (let j = 0; j < 7; j++) { const [bx, bz] = G(s * 3.0, 0.4 + j * 0.34); g.cyl(bx, 0.1, bz, 0.03, 2.1, '#d9b21c', 4); } }
      const tex = banner(1024, 256, '#1f6a3a', '#f6d23a', [{ text: 'महात्मा गांधी पार्क', size: 110, color: '#ffffff', y: 110 }, { text: 'MAHATMA GANDHI PARK · छावनी परिषद् कानपुर', size: 46, color: '#f6d23a', y: 205 }]);
      for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.5), bannerMat(tex, NIGHT ? 0.6 : 0.05)), [x, z] = G(0, -0.05 * s); m.position.set(x, 4.2, z); m.rotation.y = Math.atan2(-din[0] * s, -din[1] * s); this.group.add(m); }
      { const [a, b] = [G(-3.2, 0), G(3.2, 0)]; k.rod([a[0], 3.4, a[1]], [b[0], 3.4, b[1]], '#3a3d40', 0.06); k.rod([a[0], 5.0, a[1]], [b[0], 5.0, b[1]], '#3a3d40', 0.06); g.cyl(a[0], 2.9, a[1], 0.06, 2.1, '#3a3d40', 5).cyl(b[0], 2.9, b[1], 0.06, 2.1, '#3a3d40', 5); }
      const WC = ['#e8c52a', '#2f8fd0', '#c8304a', '#3f9a5a', '#e8862a'];
      ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, tg = (GATE[0] - a[0]) * ux + (GATE[1] - a[1]) * uz, onEdge = Math.abs((GATE[0] - a[0]) * uz - (GATE[1] - a[1]) * ux) < 4 && tg > 0 && tg < l;
        const spans: [number, number][] = onEdge ? [[0, tg - 9], [tg + 9, l]] : [[0, l]];
        for (const [t0, t1] of spans) { k.wall([[a[0] + ux * t0, a[1] + uz * t0], [a[0] + ux * t1, a[1] + uz * t1]], '#e9e2d0');
          for (let t = t0 + 1.5, n = 0; t < t1 - 1; t += 3, n++) { const x = a[0] + ux * t, z = a[1] + uz * t; g.add(new THREE.CylinderGeometry(1.4, 1.4, 0.26, 12, 1, false, 0, Math.PI), WC[n % 5], T(x, 1.05, z).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(uz, ux))).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); } } }); }
    k.finish();
  }

  /** a green bench with a back */
  private bench(x: number, z: number, ry: number): void {
    const g = this.k.geo, c = Math.cos(-ry), s = Math.sin(-ry);
    g.box(x, 0.45, z, 1.9, 0.1, 0.55, '#2f7a4a', ry).box(x + s * 0.27, 0.8, z - c * 0.27, 1.9, 0.5, 0.08, '#2f7a4a', ry);
    for (const d of [-0.8, 0.8]) g.box(x + c * d, 0.22, z + s * d, 0.1, 0.44, 0.5, '#3a3d40', ry);
    this.k.solid.push([x, z, 0.9, 0.9]);
  }
}
