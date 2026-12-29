import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 Brahmavart Ghat (the thirty-ninth of Kanpur's places built from references, 2026-12-29), the chief ghat of Bithoor on
 the Ganga. Bithoor town lay north of the city map, so a new map part was added for it (kanpur_grid_n12_w4, "Bithoor
 Town"). OpenStreetMap has nothing of the ghat itself, only the river's edge and the lane that ends behind it; the
 ghat is set on that bank where the lane ends, the houses the map has on that ground taken out, so its place along
 the bank and every size are my own. The look is from frames of three visitors' videos (YouTube ids 1OgWCLNYi5Y,
 TFAhLyGyQxY, VXXonEN1ggI):

   the way in     a lane of stalls under a steel shed roof (toys, sweets, flowers, puja goods), a welcome board over it
   the hall       on a raised terrace, behind a great red arch with a painted blue panel: orange pillars, red beams,
                  orange pierced railings, bells, a chequered floor
   the shrine     Brahma's little red domed shrine at the head of the steps, a brass peg before it
   the steps      broad stone steps the hall's whole width down to the river's sand
   beside it      old whitewashed houses, an orange temple with a spire and flag
   the bed        sand, bamboo platforms, boats with flowered spreads, a roofed motor boat
*/

const AREA = 'kanpur_grid_n12_w4';
const O: P2 = [470, -395], U: P2 = [0.232, 0.973], N: P2 = [0.973, -0.232];   // along the bank, out into the river
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * N[0] + (z - O[1]) * N[1]];
const TH = 2.4, S = 0.42;                                          // the terrace's top, the sand's top
const BLOCKS: [number, number, number, number, number, string][] = [[-40, -19, -13, -3, 7.5, '#e9e4d6'], [19, 30, -13, -3, 6.5, '#e3ded0'], [31, 40, -13, -4, 5, '#e8792b']];   // u0, u1, v0, v1, h, colour
export const BRAHMAVART: Building[] = [];
let ON = false;

/** before the city is built: the ghat's ground cleared of the map's houses and furniture, its own blocks kept for collision */
export function prepareBrahmavartGhat(map: MapData): void {
  BRAHMAVART.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return u > -46 && u < 46 && v > -36 && v < 44; };
  map.buildings = map.buildings.filter((b) => !inZone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  for (const [u0, u1, v0, v1, h] of BLOCKS) BRAHMAVART.push({ pts: [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], h, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-43, -30], [43, -30], [-30, -32], [30, -33]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'brahmavart' });
}

export class BrahmavartGhat {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): BrahmavartGhat | null { return map.area === AREA && ON ? new BrahmavartGhat() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), ORANGE = '#e8792b', RED = '#b3261e', STONE = '#b9b0a0';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const sign = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, toRiver: boolean): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.6 : 0.05)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(toRiver ? N[0] : -N[0], toRiver ? N[1] : -N[1]); this.group.add(m); };
    // ---- the court behind (the lane ends here), the terrace, the steps up from the court and down to the sand
    mb.polygon([W(-44, -34), W(44, -34), W(44, -13), W(-44, -13)], 0.05, C('#a9a297'));
    box(0, TH / 2, -6.5, 80, TH, 13, STONE); mb.polygon([W(-40, -13), W(40, -13), W(40, 0), W(-40, 0)], TH + 0.01, C('#c4bcab'));
    for (let i = 0; i < 12; i++) box(0, TH - (i + 0.5) * 0.2, -13 - (i + 0.5) * 0.34, 22, 0.2 * 1 + 0.0, 0.34, '#b0a797');
    for (let i = 0; i < 12; i++) box(0, (TH - (i + 1) * 0.2) / 2, -13 - (i + 0.5) * 0.34, 22, TH - (i + 1) * 0.2, 0.34, '#a59c8c');
    { const n = 12, d = 0.6, h = (TH - S) / n; for (let i = 0; i < n; i++) { const top = TH - (i + 1) * h; box(0, (top - 0.3) / 2 + 0.3 - 0.3, 0 + (i + 0.5) * d, 78, top + 0.6, d, i % 2 ? '#b3a998' : '#bdb4a3'); } }
    // ---- the hall on the terrace: orange pillars, red beams, orange pierced railings, bells, a chequered floor
    { const u0 = -14, u1 = 14, v0 = -11, v1 = -2, HH = 4.6;
      for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { const a = W(u0 + i * 4, v0 + j * 1.5), b = W(u0 + i * 4 + 4, v0 + j * 1.5), c = W(u0 + i * 4 + 4, v0 + j * 1.5 + 1.5), d = W(u0 + i * 4, v0 + j * 1.5 + 1.5); mb.polygon([a, b, c, d], TH + 0.03, C((i + j) % 2 ? '#e8e2d2' : '#8a8478')); }
      for (const v of [v0, v1]) for (let u = u0; u <= u1; u += 5.6) { box(u, TH + HH / 2, v, 0.55, HH, 0.55, ORANGE); box(u, TH + 0.5, v, 0.75, 1.0, 0.75, RED); const [x, z] = W(u, v); k.solid.push([x, z, 0.5, 6]); }
      box(0, TH + HH + 0.25, (v0 + v1) / 2, u1 - u0 + 1.4, 0.5, v1 - v0 + 1.4, RED); box(0, TH + HH + 0.62, (v0 + v1) / 2, u1 - u0 + 0.6, 0.24, v1 - v0 + 0.6, '#d8d2c4');
      for (const v of [v0 - 0.6, v1 + 0.6]) box(0, TH + HH + 1.0, v, u1 - u0 + 1.2, 0.7, 0.1, ORANGE); for (const u of [u0 - 0.6, u1 + 0.6]) box(u, TH + HH + 1.0, (v0 + v1) / 2, 0.1, 0.7, v1 - v0 + 1.2, ORANGE);
      for (const u of [u0, u1]) box(u, TH + 0.55, (v0 + v1) / 2, 0.12, 1.0, v1 - v0, ORANGE);
      for (let u = u0 + 2.8; u < u1; u += 5.6) { const [x, z] = W(u, v1); k.rod([x, TH + HH, z], [x, TH + HH - 0.9, z], '#3a3d40', 0.02); g.sphere(x, TH + HH - 1.05, z, 0.2, '#c9a23a', 1, 1.2, 1); }
      if (NIGHT) for (const u of [-8, 0, 8]) { const [x, z] = W(u, (v0 + v1) / 2); k.bulbs.add(x, TH + HH - 0.4, z, '#ffe2a8', -1, 7); }
      // the great red arch with its painted blue panel at the head of the court's steps
      for (const s of [-1, 1]) { box(s * 5.2, TH + 3.6, v0 - 1.4, 1.6, 7.2, 1.2, RED); const [x, z] = W(s * 5.2, v0 - 1.4); k.solid.push([x, z, 1.0, 8]); }
      box(0, TH + 7.9, v0 - 1.4, 12, 1.6, 1.2, RED); box(0, TH + 8.9, v0 - 1.4, 12.6, 0.4, 1.5, ORANGE);
      { const [x, z] = W(0, v0 - 1.4); g.add(new THREE.TorusGeometry(4.4, 0.55, 8, 24, Math.PI), ORANGE, new THREE.Matrix4().makeTranslation(x, TH + 3.2, z).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(N[0], N[1])))); }
      const t = banner(1024, 300, '#2a62b8', '#f2c41c', [{ text: 'ब्रह्मावर्त घाट', size: 132, color: '#fff3c4', y: 140 }, { text: 'BRAHMAVART GHAT · BITHOOR', size: 60, color: '#ffffff', y: 240 }]);
      sign(0, TH + 7.9, v0 - 2.04, 8.6, 1.5, t, false); sign(0, TH + 7.9, v0 - 0.76, 8.6, 1.5, t, true); }
    // ---- Brahma's little red domed shrine at the head of the steps, the brass peg before it
    { const [x, z] = W(9, -0.9); box(9, TH + 0.9, -0.9, 1.6, 1.8, 1.6, RED); box(9, TH + 1.85, -0.9, 1.9, 0.14, 1.9, '#f2c41c'); g.sphere(x, TH + 2.3, z, 0.85, RED, 1, 0.85, 1).cyl(x, TH + 2.95, z, 0.06, 0.6, '#c9a23a', 6); box(9, TH + 0.8, -0.05, 0.9, 1.1, 0.06, '#2a1c16');
      const [px, pz] = W(9, 0.3); g.cyl(px, TH - 0.2, pz, 0.12, 0.5, '#c9a23a', 8); k.solid.push([x, z, 1.1, 3]); if (NIGHT) k.bulbs.add(x, TH + 1.2, z + 0.9, '#ffb060', -1, 4); }
    // ---- beside the hall: old whitewashed houses, the orange temple with its spire and flag
    for (const [u0, u1, v0, v1, h, col] of BLOCKS) { const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
      box(um, TH + h / 2, vm, u1 - u0, h, v1 - v0, col); box(um, TH + h + 0.15, vm, u1 - u0 + 0.4, 0.3, v1 - v0 + 0.4, col === ORANGE ? RED : '#c9c2b0');
      for (const v of [v0 - 0.03, v1 + 0.03]) for (let u = u0 + 1.8; u < u1 - 0.8; u += 3) for (let y = 1.8; y < h - 0.8; y += 3) box(u, TH + y, v, 1.0, 1.5, 0.06, NIGHT && (u + y) % 2 > 1 ? '#e8c874' : '#3a4038');
      if (col === ORANGE) { const [x, z] = W(um, vm); g.add(new THREE.ConeGeometry(2.4, 6.5, 8), ORANGE, new THREE.Matrix4().makeTranslation(x, TH + h + 3.5, z)); g.cyl(x, TH + h + 6.6, z, 0.05, 2.4, '#3a3d40', 5); box(um + 0.5, TH + h + 8.6, vm, 1.0, 0.6, 0.03, '#e8792b'); g.sphere(x, TH + h + 6.9, z, 0.25, '#c9a23a'); } }
    k.rail([W(-40, -0.3), W(-39.2, -0.3)], 1.0, '#8f9499'); for (const run of [[W(-40, -13), W(-11.5, -13)], [W(11.5, -13), W(40, -13)]] as P2[][]) k.rail(run, 1.0, ORANGE);
    // ---- the way in: stalls under a steel shed roof, the welcome board over it
    { const u0 = -11, u1 = 11, v0 = -32, v1 = -20, RH = 4.2;
      for (const u of [u0, u1]) for (const v of [v0, (v0 + v1) / 2, v1]) { box(u, RH / 2, v, 0.16, RH, 0.16, '#5a5f64'); const [x, z] = W(u, v); k.solid.push([x, z, 0.2, 4]); }
      for (const s of [-1, 1]) { const [x, z] = W(s * 5.6, (v0 + v1) / 2); g.add(new THREE.BoxGeometry(11.6, 0.08, v1 - v0 + 1), '#8f9aa2', new THREE.Matrix4().makeTranslation(x, RH + 0.55, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationZ(s * -0.1))); }
      const goods = ['#e8792b', '#c2262d', '#f2c41c', '#2a62b8', '#e86aa0', '#1f7a43'];
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const v = v0 + 1.6 + i * 2.9, u = s * 7.6; box(u, 0.45, v, 3.0, 0.9, 2.0, '#6b5a44'); box(u, 0.94, v, 3.2, 0.08, 2.2, goods[(i + (s > 0 ? 3 : 0)) % 6]);
        for (let j = 0; j < 5; j++) { const [x, z] = W(u - 1.1 + j * 0.55, v + (j % 2 ? 0.4 : -0.4)); g.sphere(x, 1.2, z, 0.24, goods[(i + j) % 6]); } box(u + s * 1.3, 2.0, v, 0.06, 1.6, 1.8, goods[(i + 2) % 6]); const [x, z] = W(u, v); k.solid.push([x, z, 1.5, 1]); }
      const t = banner(1024, 256, '#f2c41c', '#b3261e', [{ text: 'बिठूर तीर्थ में आपका स्वागत है', size: 96, color: '#b3261e', y: 120 }, { text: 'WELCOME TO BITHOOR TEERTH', size: 56, color: '#1c1c1c', y: 210 }]);
      sign(0, RH + 2.6, v0 - 0.3, 9, 2.2, t, false); box(0, RH + 2.6, v0 - 0.2, 9.3, 2.5, 0.1, '#5a5f64'); for (const u of [-4.4, 4.4]) box(u, RH + 0.9, v0 - 0.2, 0.1, 1.4, 0.1, '#5a5f64'); if (NIGHT) for (const v of [v0 + 3, v1 - 3]) { const [x, z] = W(0, v); k.bulbs.add(x, RH, z, '#ffe9c0', -1, 7); } }
    // ---- the river's bed: sand over the water's edge, bamboo platforms, boats with flowered spreads, a roofed motor boat
    { const sand: P2[] = ([[-46, 6], [-30, 7.2], [40, 7.2], [50, 5], [54, 20], [44, 34], [20, 40], [-10, 37], [-36, 30], [-50, 18]] as P2[]).map(([u, v]) => W(u, v));
      mb.polygon([W(-40, 6.6), W(40, 6.6), W(40, 8), W(-40, 8)], S + 0.01, C('#d8cbab')); mb.polygon(sand, S, C('#d8cbab')); mb.slab([...sand, sand[0]], 1.6, -0.2, S - 0.02, C('#cbbd9c'));
      for (const [u, v] of [[-26, 16], [-10, 22], [6, 15], [22, 24], [34, 14]] as P2[]) { for (const du of [-1.6, 1.6]) for (const dv of [-1.1, 1.1]) box(u + du, S + 0.45, v + dv, 0.1, 0.9, 0.1, '#8a6a3a'); box(u, S + 0.92, v, 3.6, 0.08, 2.6, '#b89a5e'); for (const du of [-1.6, 1.6]) box(u + du, S + 1.9, v - 1.1, 0.07, 2.0, 0.07, '#8a6a3a'); box(u, S + 2.85, v - 1.1, 3.4, 0.05, 0.05, '#8a6a3a'); box(u + 1.2, S + 2.5, v - 1.1, 0.7, 0.45, 0.03, ['#e8792b', '#c2262d'][Math.abs(u) % 2 | 0]); const [x, z] = W(u, v); k.solid.push([x, z, 1.8, 1]); }
      const boat = (u: number, v: number, a: number, spread: string | null, roof = false): void => { const [x, z] = W(u, v), M = new THREE.Matrix4().makeTranslation(x, 0.72, z).multiply(new THREE.Matrix4().makeRotationY(ry + a));
        g.add(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#5a3a22', M.clone().multiply(new THREE.Matrix4().makeScale(3.4, 0.75, 1.05)));
        g.add(new THREE.BoxGeometry(5.0, 0.08, 1.5), spread ?? '#8a6a44', M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.02, 0)));
        if (spread) for (let i = 0; i < 6; i++) g.add(new THREE.SphereGeometry(0.16, 6, 4), '#e86aa0', M.clone().multiply(new THREE.Matrix4().makeTranslation(-1.9 + i * 0.76, 0.08, i % 2 ? 0.35 : -0.35)).multiply(new THREE.Matrix4().makeScale(1, 0.3, 1)));
        if (roof) { for (const dx of [-1.6, 1.6]) for (const dz of [-0.6, 0.6]) g.add(new THREE.BoxGeometry(0.07, 1.7, 0.07), '#c8ccd0', M.clone().multiply(new THREE.Matrix4().makeTranslation(dx, 0.9, dz))); g.add(new THREE.BoxGeometry(3.8, 0.1, 1.7), '#2a62b8', M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.8, 0))); }
        k.solid.push([x, z, 1.6, 1]); };
      boat(-34, 34, 0.3, '#f4f1ea'); boat(-18, 39.5, -0.1, null); boat(-2, 40.5, 0.15, '#f2e6c4'); boat(14, 42, 0.0, null, true); boat(30, 39, -0.3, '#f4f1ea'); boat(46, 33, -0.7, null); boat(8, 30, 1.3, '#f2e6c4'); }
    // ---- lamps, flags, a board on the river side
    for (const u of [-36, 36]) { const [x, z] = W(u, -1.2); g.cyl(x, TH, z, 0.14, 11, '#8f9499', 8); g.box(x, TH + 11.1, z, 1.8, 0.3, 1.8, '#c8ccd0', ry); if (NIGHT) k.bulbs.add(x, TH + 10.6, z, '#fff2d0', -1, 16); k.solid.push([x, z, 0.3, 11]); }
    for (const u of [-16.5, 16.5]) { const [x, z] = W(u, -1); g.cyl(x, TH, z, 0.05, 6, '#8a6a3a', 5); box(u + 0.6, TH + 5.6, -1, 1.1, 0.7, 0.03, ORANGE); }
    for (const [u, v] of [[-26, -24], [26, -24]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z); }
    k.finish();
  }
}
