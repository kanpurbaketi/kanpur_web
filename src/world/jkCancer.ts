import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 J.K. Cancer Institute (the sixty-sixth of Kanpur's places built from references, 2026-12-31), the government
 cancer hospital on the GT Road at Rawatpur, in the Swaroop Nagar part. OpenStreetMap has nothing of it and
 no coordinates were found; a visitor's video shows its gate on the GT Road a short way from the cardiology
 institute, so it is set by estimate on the block between the GT Road and two lanes just west of that
 institute, with the few small houses the map had there taken out. The arrangement and every size are my
 own. The look is from frames of three visitors' videos (YouTube ids 1w63K4zcDYY, C31WOKHo0i8, hPn1pBiaoRQ):

   the blocks     two floors faced in grey stone panels with square grilled windows; a porch over the door
                  with the institute's name in red letters, small blue boards beside it
   the hall       a low cream hall behind a verandah of white round columns under a blue name band
   the court      brick-coloured paving with parked cars, autos and motorcycles, an ambulance, a tall blue
                  board of departments; a garden under old trees behind a dark iron fence, with benches
   the road side  a low wall under dark iron railings, a gate of two pillars with the name on a dark board
*/

const AREA = 'kanpur_grid_n0_w1';
const O: P2 = [-307.2, -231.6], U: P2 = [0.844, 0.537], V: P2 = [0.537, -0.844];       // u along the GT Road, v in from the wall
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
const U0 = -27, U1 = 25, VD = 55;
const RECTS: [number, number, number, number, number][] = [[-18, 14, 30, 43, 8.4], [-16, 14, 47, 54, 8.4], [10.5, 23.5, 8.5, 15.5, 3.6]];   // u0, u1, v0, v1, height: the main block, the block behind, the hall
export const JK_CANCER: Building[] = [];
let ON = false;

/** before the city is built: the block cleared of the map's houses, the institute's own footprints kept, trees planted */
export function prepareJkCancer(map: MapData): void {
  JK_CANCER.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * V[0] + dz * V[1]; return u > U0 - 2 && u < U1 + 2 && v > -1.5 && v < VD + 1.5 && u > -29 + v * 0.17; };
  map.buildings = map.buildings.filter((b) => !b.pts.some((p) => inZone(p[0], p[1])));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  for (const [u0, u1, v0, v1, h] of RECTS) JK_CANCER.push({ pts: [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], h, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-23, 5], [-14, 9], [-22, 16], [-9, 20], [-20, 25], [7, 4], [22, 22], [19, 34], [21, 46], [-19, 45]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'jkcancer' });
  clearQuad(W(U0, 0), W(U1, 0), W(U0, 30), 4);
}

export class JkCancer {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): JkCancer | null { return map.area === AREA && ON ? new JkCancer() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), STONE = '#c9c6bd', IRON = '#2a2422', CREAM = '#e8dcc0', WHITE = '#f4f1e8';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06): void => { const mat = bannerMat(t, NIGHT ? 0.45 : glow); mat.side = THREE.FrontSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const OUT: P2 = [-V[0], -V[1]], IN: P2 = [V[0], V[1]];
    // ---- the two stone-faced blocks: grey panels, square grilled windows on two floors
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const c = cv.getContext('2d')!; c.fillStyle = STONE; c.fillRect(0, 0, 256, 512);
      c.fillStyle = '#b1aea4'; for (let y = 0; y < 512; y += 64) c.fillRect(0, y, 256, 2); for (let x = 0; x < 256; x += 128) c.fillRect(x, 0, 2, 512);
      c.fillStyle = '#a9a69c'; c.fillRect(0, 0, 256, 18); c.fillRect(0, 484, 256, 28);
      for (const y of [70, 310]) { c.fillStyle = '#8f9294'; c.fillRect(74, y - 6, 108, 108); c.fillStyle = NIGHT ? '#ffe7a6' : '#3b4248'; c.fillRect(80, y, 96, 96); c.fillStyle = '#8f9294'; for (let i = 1; i < 4; i++) { c.fillRect(80 + i * 24, y, 2, 96); c.fillRect(80, y + i * 24, 96, 2); } }
      const base = new THREE.CanvasTexture(cv); base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 8;
      const mats = new Map<number, THREE.Material>(); const mat = (n: number): THREE.Material => { let m = mats.get(n); if (!m) { const t = base.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); t.needsUpdate = true; m = bannerMat(t, NIGHT ? 0.28 : 0.06); mats.set(n, m); } return m; };
      for (const b of JK_CANCER.slice(0, 2)) { const p = b.pts as P2[], H = b.h, sgn = Math.sign(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) || 1;
        for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]), nx = ((q[1] - a[1]) / l) * sgn, nz = (-(q[0] - a[0]) / l) * sgn, m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), mat(Math.max(1, Math.round(l / 4)))); m.position.set((a[0] + q[0]) / 2 + nx * 0.03, H / 2, (a[1] + q[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); }
        mb.polygon(p, H, C('#8f8c84')); mb.slab([...p, p[0]], 0.3, H, H + 0.7, C('#b9b6ac')); } }
    // ---- the porch of the main block: the canopy on two pillars, the name in red letters, the door, blue boards beside it
    { const pu = -2, pv = 30; box(pu, 3.7, pv - 2.4, 9.6, 0.35, 4.8, '#bdb9ae'); box(pu, 4.45, pv - 4.7, 9.6, 1.2, 0.2, WHITE);
      plane(pu, 4.45, pv - 4.82, 9.4, 1.0, banner(1880, 200, '#f4f1e8', '#b3201a', [{ text: 'राजकीय जे.के. कैंसर संस्थान, कानपुर', size: 104, color: '#b3201a', y: 132 }]), OUT, 0.12);
      for (const s of [-4.3, 4.3]) { box(pu + s, 1.78, pv - 4.4, 0.6, 3.55, 0.6, STONE); const [x, z] = W(pu + s, pv - 4.4); k.solid.push([x, z, 0.45, 3.6]); }
      plane(pu, 1.5, pv - 0.08, 4.4, 3.0, banner(440, 300, '#1f2529', '#8f9294', []), OUT, 0.08);
      for (const s of [-1, 1]) plane(pu + s * 3.6, 2.0, pv - 0.08, 1.5, 1.9, banner(300, 380, '#1d4f9a', '#ffffff', [{ text: s < 0 ? 'सूचना' : 'पंजीकरण', size: 54, color: '#ffffff', y: 70 }, { text: '— — — —', size: 34, color: '#cfe0f6', y: 150 }, { text: '— — —', size: 34, color: '#cfe0f6', y: 210 }, { text: '— — — —', size: 34, color: '#cfe0f6', y: 270 }]), OUT, 0.1);
      for (let i = 0; i < 3; i++) box(pu, 0.06 + (2 - i) * 0.07, pv - 5.2 - i * 0.35, 9.6, 0.14 + (2 - i) * 0.14, 0.35, '#b9b4a8');
      if (NIGHT) { const [x, z] = W(pu, pv - 3); k.bulbs.add(x, 3.3, z, '#fff0d0', -1, 14); } }
    // ---- the hall: cream, a verandah of white round columns under a blue name band
    { const [u0, u1, v0, v1, h] = RECTS[2], uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, w = u1 - u0; box(uc, h / 2, vc, w, h, v1 - v0, CREAM);
      const cv = document.createElement('canvas'); cv.width = 1040; cv.height = 288; const c = cv.getContext('2d')!; c.fillStyle = CREAM; c.fillRect(0, 0, 1040, 288); c.fillStyle = '#d2c5a4'; c.fillRect(0, 262, 1040, 26);
      c.fillStyle = '#2a2522'; c.fillRect(450, 70, 140, 218); for (const x of [90, 250, 690, 850]) { c.fillStyle = '#8a5a3a'; c.fillRect(x - 6, 74, 112, 132); c.fillStyle = '#3b4248'; c.fillRect(x, 80, 100, 120); c.fillStyle = '#a57a4a'; for (let i = 1; i < 5; i++) { c.fillRect(x + i * 20, 80, 2, 120); c.fillRect(x, 80 + i * 24, 100, 2); } }
      c.fillStyle = '#1f7a3f'; c.fillRect(612, 96, 60, 80); c.fillStyle = '#e9c21e'; c.fillRect(380, 96, 60, 80);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(uc, h / 2, v1 + 0.04, w, h, t, IN, 0.07);
      box(uc, h + 0.1, v1 + 1.5, w + 0.4, 0.2, 3.4, '#d9d3c4'); box(uc, h - 0.35, v1 + 3.1, w + 0.4, 0.7, 0.16, '#2f77c4');
      plane(uc, h - 0.35, v1 + 3.2, w, 0.6, banner(2600, 120, '#2f77c4', '#2f77c4', [{ text: 'स्मृति भवन · पंजीकरण एवं औषधि वितरण', size: 80, color: '#ffffff', y: 86 }]), IN, 0.12);
      for (let i = 0; i < 5; i++) { const [x, z] = W(u0 + 0.4 + i * (w - 0.8) / 4, v1 + 3); g.cyl(x, 0, z, 0.17, h - 0.7, WHITE, 10); k.solid.push([x, z, 0.3, h]); }
      mb.polygon([W(u0, v1), W(u1, v1), W(u1, v1 + 3.3), W(u0, v1 + 3.3)], 0.12, C('#bdb7a8')); mb.polygon([W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], h + 0.01, C('#8f8c84')); }
    // ---- the court: brick-coloured paving, the cars, autos, motorcycles and the ambulance, the board of departments
    { mb.polygon([W(-4, 0), W(9, 0), W(9, 20), W(U1, 20), W(U1, 30), W(-18, 30), W(-18, 24), W(-4, 24)], 0.05, C('#8a7468'));
      mb.polygon([W(14, 30), W(U1, 30), W(U1, VD), W(14, VD)], 0.05, C('#a19c90')); mb.polygon([W(-16, 43), W(14, 43), W(14, 47), W(-16, 47)], 0.05, C('#a19c90'));
      for (let i = 0; i < 3; i++) { const u = 5 + i * 3.4, v = 26.5; box(u, 0.75, v, 1.8, 0.9, 4.2, ['#d9d9de', '#f4f3ee', '#7a7f86'][i]); box(u, 1.45, v + 0.2, 1.6, 0.6, 2.2, '#2a2e34'); for (const a of [-0.8, 0.8]) for (const b of [-1.3, 1.3]) { const [x, z] = W(u + a, v + b); g.sphere(x, 0.32, z, 0.32, '#151517', 0.4, 1, 1); } const [x, z] = W(u, v); k.solid.push([x, z, 1.9, 1.5]); }
      for (let i = 0; i < 2; i++) { const u = 17 + i * 3, v = 25; box(u, 0.9, v, 1.4, 1.3, 2.6, '#e3c11c'); box(u, 1.62, v, 1.45, 0.14, 2.7, '#2f7a3a'); box(u, 1.2, v - 0.9, 1.2, 0.5, 0.06, '#27333f'); for (const [a, b] of [[0, -1.1], [-0.6, 1], [0.6, 1]] as P2[]) { const [x, z] = W(u + a, v + b); g.sphere(x, 0.24, z, 0.24, '#151517', 0.4, 1, 1); } const [x, z] = W(u, v); k.solid.push([x, z, 1.3, 1.7]); }
      { const u = 20, v = 37; box(u, 1.25, v, 2.0, 1.9, 5.0, WHITE); box(u, 1.0, v, 2.04, 0.3, 5.04, '#c2261e'); box(u, 1.75, v - 1.8, 1.8, 0.7, 1.2, '#39424c'); box(u, 2.3, v - 1.2, 0.9, 0.18, 0.3, '#2f6fe0'); for (const a of [-0.9, 0.9]) for (const b of [-1.6, 1.6]) { const [x, z] = W(u + a, v + b); g.sphere(x, 0.36, z, 0.36, '#151517', 0.4, 1, 1); } const [x, z] = W(u, v); k.solid.push([x, z, 2.2, 2]); }
      for (let i = 0; i < 8; i++) { const u = -16 + i * 1.4; box(u, 0.55, 26.8, 0.35, 0.5, 1.5, ['#1c1c1e', '#8a1f1f', '#2a4a8a', '#5a5a5e'][i % 4]); box(u, 0.95, 27, 0.3, 0.14, 0.7, '#1c1c1e'); for (const dv of [-0.6, 0.6]) { const [x, z] = W(u, 26.8 + dv); g.sphere(x, 0.3, z, 0.3, '#151517', 0.35, 1, 1); } }
      const bt = banner(520, 900, '#1d3f8a', '#ffffff', [{ text: 'जे.के. कैंसर संस्थान', size: 46, color: '#ffffff', y: 70 }, { text: 'विभाग · DEPARTMENTS', size: 36, color: '#ffe9a0', y: 140 }, { text: 'रेडियोथेरेपी', size: 40, color: '#ffffff', y: 250 }, { text: 'शल्य चिकित्सा', size: 40, color: '#ffffff', y: 340 }, { text: 'औषधि विभाग', size: 40, color: '#ffffff', y: 430 }, { text: 'जाँच केन्द्र', size: 40, color: '#ffffff', y: 520 }, { text: 'रक्त कोष', size: 40, color: '#ffffff', y: 610 }, { text: 'भर्ती वार्ड', size: 40, color: '#ffffff', y: 700 }]);
      plane(11.5, 3.4, 3.4, 2.6, 4.5, bt, OUT, 0.12); box(11.5, 3.4, 3.5, 2.7, 4.6, 0.12, '#16306a'); for (const s of [-1.1, 1.1]) { const [x, z] = W(11.5 + s, 3.56); g.cyl(x, 0, z, 0.06, 1.2, '#55504a', 6); } { const [x, z] = W(11.5, 3.5); k.solid.push([x, z, 1.3, 5]); }
      for (const [u, v] of [[-3, 12], [8, 18], [-10, 28.5], [22, 31], [16, 45]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 4.4); } }
    // ---- the garden: a lawn under old trees behind a dark iron fence with red posts, shrubs, benches
    { const q = [W(-26, 2), W(-5, 2), W(-5, 23), W(-22.5, 23)]; mb.polygon(q, 0.06, C('#6f8a4a')); mb.polygon([W(-24, 12), W(-7, 12), W(-7, 13.4), W(-24, 13.4)], 0.08, C('#cdbf9c'));
      const run: P2[] = [W(-4.6, 1.5), W(-4.6, 23.6), W(-18, 23.6)]; k.rail(run, 1.5, IRON); k.rings.push({ ring: run, h: 1.5, thin: true }); for (const [u, v] of [[-4.6, 1.5], [-4.6, 12.5], [-4.6, 23.6], [-18, 23.6]] as P2[]) { const [x, z] = W(u, v); g.cyl(x, 0, z, 0.07, 1.9, '#c2382a', 6); }
      for (const [u, v, col] of [[-18, 6, '#4f8a3a'], [-11, 16, '#3f7a34'], [-20, 19, '#d0563a'], [-8, 6, '#e0b030'], [-15, 21, '#4f8a3a']] as [number, number, string][]) { const [x, z] = W(u, v); k.shrub(x, z, col, 0.8); }
      for (const [u, v] of [[-16, 11], [-10, 11], [-19, 14.6]] as P2[]) { const [x, z] = W(u, v); k.bench(x, z, ry); } }
    // ---- the road side: the low wall under dark iron railings, the gate pillars, the name on a dark board over the way in
    { const GU = 2.5, GH = 4.6; for (const [a, b] of [[U0, GU - GH], [GU + GH, U1]] as P2[]) { const run: P2[] = [W(a, 0), W(b, 0)]; mb.slab(run, 0.3, 0, 0.7, C('#cfc9bb')); k.rail(run, 2.1, IRON); k.rings.push({ ring: run, h: 2.1, thin: true }); }
      for (const run of [[W(U0, 0), W(U0 + 4, 24)], [W(U1, 0), W(U1, VD)]] as P2[][]) { mb.slab(run, 0.3, 0, 2.0, C('#cfc9bb')); k.rings.push({ ring: run, h: 2.0, thin: true }); }
      for (const s of [-1, 1]) { box(GU + s * GH, 2.5, 0, 0.9, 5.0, 0.9, '#d8d2c4'); box(GU + s * GH, 5.1, 0, 1.1, 0.2, 1.1, '#b3201a'); const [x, z] = W(GU + s * GH, 0); k.solid.push([x, z, 0.65, 5]); box(GU + s * (GH - 0.2), 1.2, 2.2, 0.08, 2.3, 4.0, IRON); { const [lx, lz] = W(GU + s * (GH - 0.2), 2.2); k.solid.push([lx, lz, 0.5, 2.3]); } if (NIGHT) k.bulbs.add(x, 5.5, z, '#fff0d0', -1, 7); }
      const bt = banner(1840, 260, '#1f2b34', '#e9e7df', [{ text: 'राजकीय जे.के. कैंसर संस्थान', size: 128, color: '#ffffff', y: 136 }, { text: 'J.K. CANCER INSTITUTE · KANPUR', size: 54, color: '#ffe9a0', y: 220 }]);
      box(GU, 4.2, 0, GH * 2 - 0.9, 1.3, 0.16, '#1f2b34'); plane(GU, 4.2, -0.13, GH * 2 - 1, 1.2, bt, OUT, 0.14); plane(GU, 4.2, 0.13, GH * 2 - 1, 1.2, bt, IN, 0.1);
      mb.polygon([W(GU - GH, -6), W(GU + GH, -6), W(GU + GH, 1), W(GU - GH, 1)], 0.06, C('#6f6a62')); }
    k.finish();
  }
}
