import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 LPS Institute of Cardiology (the sixty-fifth of Kanpur's places built from references, 2026-12-31), the
 government heart hospital on the GT Road beside the medical college, in the Swaroop Nagar part.
 OpenStreetMap has the institute's point, the long footprint of its front block and of the blocks behind it
 and the GT Road along its front; the blocks are kept on those footprints, and the forecourt between the
 front block and the road, the gate and everything in the forecourt are my own arrangement. The look is from
 frames of two visitors' videos (YouTube ids n29DCb7fFsI, ZeV9qUdR8KA):

   the blocks     a pale ground floor of dark glass between blue piers, deep blue floors above with rows of
                  small windows; a long blue fascia over the entrance with the institute's name
   the front      blue pillars under the fascia, registration counters under yellow boards, queue lanes of
                  white railings, a row of potted shrubs
   the forecourt  a pale teal medicine kiosk with a yellow board and a tin awning, benches, an ambulance,
                  parked cars and motorcycles, trees, lamps; a low blue and white wall with a railing and a
                  gate on the road
*/

const AREA = 'kanpur_grid_n0_w1';
const O: P2 = [-230.45, -215.4], U: P2 = [0.876, 0.483], N: P2 = [-0.483, 0.876];     // u along the front, v out from the door toward the GT Road
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const U0 = -44, U1 = 40, VG = 25;
const SEEDS: [number, number, number][] = [[-226, -224, 14.4], [-212, -248, 11.2], [-199, -266, 11.2], [-202, -231, 11.2]];
export const CARDIOLOGY: Building[] = [];
let ON = false;

/** before the city is built: the institute's own footprints taken from the map and kept, the forecourt cleared, trees planted */
export function prepareCardiology(map: MapData): void {
  CARDIOLOGY.length = 0; ON = false;
  if (map.area !== AREA) return;
  const cen = (b: Building): P2 => [b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length];
  const own = new Map<Building, number>();
  for (const [x, z, h] of SEEDS) { const b = map.buildings.find((q) => { const c = cen(q); return Math.hypot(c[0] - x, c[1] - z) < 5; }); if (b) own.set(b, h); }
  if (own.size < 1) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1]; return u > U0 - 1 && u < U1 + 1 && v > 1.5 && v < VG + 2; };
  map.buildings = map.buildings.filter((b) => !own.has(b) && !b.pts.some((p) => inZone(p[0], p[1])));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  for (const [b, h] of own) CARDIOLOGY.push({ pts: b.pts, h, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-40, 6], [-41, 20], [-14, 21], [12, 21], [37, 8], [37, 21]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'cardiology' });
  clearQuad(W(U0, 4), W(U1, 4), W(U0, VG), 5);
}

export class Cardiology {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): Cardiology | null { return map.area === AREA && ON ? new Cardiology() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), BLUE = '#1b5fae', BLUE_D = '#164a8a', SKY = '#2f86c9', PALE = '#e9e7df', WHITE = '#f4f3ee';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); mat.side = THREE.FrontSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const OUT: P2 = [N[0], N[1]], IN: P2 = [-N[0], -N[1]];
    // ---- the blocks on their own footprints: a pale ground floor of dark glass between blue piers, deep blue floors above
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 896; const c = cv.getContext('2d')!; c.fillStyle = BLUE; c.fillRect(0, 0, 256, 896);
      c.fillStyle = BLUE_D; c.fillRect(0, 0, 256, 26);
      for (let f = 0; f < 3; f++) { const y = 40 + f * 200; c.fillStyle = '#0f2f5c'; c.fillRect(0, y + 150, 256, 6); for (const x of [40, 150]) { c.fillStyle = '#dfe6ee'; c.fillRect(x - 5, y + 35, 76, 96); c.fillStyle = NIGHT ? '#ffe9a8' : '#27333f'; c.fillRect(x, y + 40, 66, 86); c.fillStyle = '#dfe6ee'; c.fillRect(x + 31, y + 40, 4, 86); } }
      c.fillStyle = PALE; c.fillRect(0, 640, 256, 256); c.fillStyle = '#2a3238'; c.fillRect(44, 668, 190, 190); c.fillStyle = '#7a8088'; c.fillRect(137, 668, 4, 190); c.fillRect(44, 760, 190, 4); c.fillStyle = SKY; c.fillRect(0, 640, 30, 256); c.fillStyle = '#b9b4a8'; c.fillRect(0, 872, 256, 24);
      const base = new THREE.CanvasTexture(cv); base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 8;
      const mats = new Map<number, THREE.Material>(); const mat = (n: number): THREE.Material => { let m = mats.get(n); if (!m) { const t = base.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); t.needsUpdate = true; m = bannerMat(t, NIGHT ? 0.3 : 0.06); mats.set(n, m); } return m; };
      for (const b of CARDIOLOGY) { const p = b.pts as P2[], H = b.h, sgn = Math.sign(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) || 1;
        for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.4) continue; const nx = ((q[1] - a[1]) / l) * sgn, nz = (-(q[0] - a[0]) / l) * sgn, m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), mat(Math.max(1, Math.round(l / 4.2)))); m.position.set((a[0] + q[0]) / 2 + nx * 0.03, H / 2, (a[1] + q[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); }
        mb.polygon(p, H, C('#8a8f96')); mb.slab([...p, p[0]], 0.3, H, H + 0.6, C(BLUE_D)); } }
    // ---- the front: the long blue fascia with the name, blue pillars under it, the door, the counters and their queue lanes
    { const FW = 44, FV = 5.2; box(0, 5.3, FV / 2, FW, 2.4, FV, SKY); box(0, 4.0, FV / 2, FW, 0.2, FV, WHITE); box(0, 6.6, FV / 2, FW + 0.3, 0.2, FV + 0.3, WHITE);
      plane(0, 5.3, FV + 0.04, 30, 2.1, banner(3000, 420, '#1565b0', '#ffffff', [{ text: 'हृदय रोग संस्थान · कानपुर', size: 150, color: '#ffffff', y: 170 }, { text: 'L.P.S. INSTITUTE OF CARDIOLOGY', size: 92, color: '#ffe9a0', y: 330 }]), OUT, 0.16);
      for (let i = 0; i < 8; i++) { const u = -FW / 2 + 1 + i * 6; box(u, 2.0, FV - 0.4, 0.7, 4.0, 0.7, BLUE); const [x, z] = W(u, FV - 0.4); k.solid.push([x, z, 0.5, 4]); }
      mb.polygon([W(-FW / 2, 0), W(FW / 2, 0), W(FW / 2, FV + 1), W(-FW / 2, FV + 1)], 0.12, C('#cfcabf'));
      plane(0, 1.7, 0.08, 6, 3.4, banner(600, 340, '#1d242b', '#8a1f2a', [{ text: 'प्रवेश · ENTRY', size: 44, color: '#e6e9ee', y: 60 }]), OUT, 0.1);
      const boards: [number, string][] = [[-17, 'ओ.पी.डी. पंजीकरण (महिला)'], [-12.4, 'ओ.पी.डी. पंजीकरण (पुरुष)'], [-7.8, 'पर्चा काउंटर'], [10, 'पूछताछ · ENQUIRY'], [15, 'भर्ती फाइल']];
      for (const [u, text] of boards) plane(u, 3.3, 0.1, 4.2, 0.9, banner(840, 180, '#f2c81e', '#1b1b1b', [{ text, size: 62, color: '#1b1b1b', y: 112 }]), OUT, 0.12);
      for (const u of [-19.2, -14.7, -10.1, -5.6]) { const run: P2[] = [W(u, 0.6), W(u, 4.2)]; k.rail(run, 1.05, WHITE); k.rings.push({ ring: run, h: 1.05, thin: true }); }
      for (let i = 0; i < 9; i++) { const u = -FW / 2 + 4 + i * 4.5; if (Math.abs(u) < 4) continue; const [x, z] = W(u, FV + 1.6); g.cyl(x, 0, z, 0.3, 0.5, '#a8563a', 8, 0.38); k.shrub(x, z, i % 2 ? '#3f7a34' : '#4f8a3a', 0.55); }
      if (NIGHT) for (let i = 0; i < 6; i++) { const [x, z] = W(-18 + i * 7.2, FV + 0.5); k.bulbs.add(x, 7.2, z, '#f4f8ff', -1, 12); } }
    // ---- the forecourt: paving, the medicine kiosk, benches, the ambulance, parked cars and motorcycles, lamps
    { mb.polygon([W(U0, -1), W(U1, -1), W(U1, VG), W(U0, VG)], 0.05, C('#a7a297'));
      { const u = -33, v = 15; box(u, 1.5, v, 6, 3, 4, '#a8d8cf'); box(u, 3.1, v, 6.3, 0.2, 4.3, '#e9e7df'); box(u + 0.2, 2.75, v + 3, 6, 0.06, 2.2, '#9aa4ad'); for (const s of [-2.8, 3.2]) { const [x, z] = W(u + s, v + 4); g.cyl(x, 0, z, 0.04, 2.7, '#6f757b', 5); }
        plane(u, 3.7, v + 2.06, 5.6, 0.9, banner(1120, 180, '#f2c81e', '#b3201a', [{ text: 'औषधि केन्द्र · MEDICINES', size: 78, color: '#7a1f1f', y: 118 }]), OUT, 0.14); box(u, 3.7, v + 1.98, 5.7, 1.0, 0.08, '#b3201a');
        plane(u, 1.7, v + 2.03, 3.2, 1.2, banner(640, 240, '#2a3238', '#f4f3ee', []), OUT, 0.05); const [x, z] = W(u, v); k.solid.push([x, z, 3.4, 3]);
        for (const du of [-2, 2]) { const [bx, bz] = W(u + du, v + 5.6); k.bench(bx, bz, ry); } }
      { const u = 30, v = 9; box(u, 1.25, v, 2.0, 1.9, 5.0, WHITE); box(u, 1.0, v, 2.04, 0.3, 5.04, '#c2261e'); box(u, 1.75, v + 1.8, 1.8, 0.7, 1.2, '#39424c'); box(u, 2.3, v + 1.2, 0.9, 0.18, 0.3, '#2f6fe0'); for (const a of [-0.9, 0.9]) for (const b of [-1.6, 1.6]) { const [x, z] = W(u + a, v + b); g.sphere(x, 0.36, z, 0.36, '#151517', 0.4, 1, 1); } const [x, z] = W(u, v); k.solid.push([x, z, 2.2, 2]); }
      for (let i = 0; i < 4; i++) { const u = 8 + i * 3.6, v = 15.5; box(u, 0.75, v, 1.8, 0.9, 4.2, ['#d9d9de', '#3a3a3e', '#f4f3ee', '#2a4a8a'][i]); box(u, 1.45, v - 0.2, 1.6, 0.6, 2.2, '#2a2e34'); for (const a of [-0.8, 0.8]) for (const b of [-1.3, 1.3]) { const [x, z] = W(u + a, v + b); g.sphere(x, 0.32, z, 0.32, '#151517', 0.4, 1, 1); } const [x, z] = W(u, v); k.solid.push([x, z, 1.9, 1.5]); }
      for (let i = 0; i < 10; i++) { const u = -22 + i * 1.5; box(u, 0.55, 16, 0.35, 0.5, 1.5, ['#1c1c1e', '#8a1f1f', '#2a4a8a', '#5a5a5e'][i % 4]); box(u, 0.95, 15.8, 0.3, 0.14, 0.7, '#1c1c1e'); for (const dv of [-0.6, 0.6]) { const [x, z] = W(u, 16 + dv); g.sphere(x, 0.3, z, 0.3, '#151517', 0.35, 1, 1); } }
      for (const [u, v] of [[-26, 8.5], [22, 8.5], [-6, 20], [6, 20]] as P2[]) { const [x, z] = W(u, v); k.bench(x, z, ry); }
      for (const [u, v] of [[-24, 12], [-9, 12], [24, 20], [-38, 23], [36, 14]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 4.6); } }
    // ---- the road side: the low blue and white wall under a railing, the gate pillars, the name board
    { const GU = 0, GH = 5; for (const [a, b] of [[U0, GU - GH], [GU + GH, U1]] as P2[]) { const run: P2[] = [W(a, VG), W(b, VG)]; mb.slab(run, 0.3, 0, 0.9, C(WHITE)); mb.slab(run, 0.36, 0.9, 1.05, C(BLUE)); k.rail(run, 2.0, '#5f666e'); k.rings.push({ ring: run, h: 2.0, thin: true }); }
      for (const run of [[W(U0, 1), W(U0, VG)], [W(U1, 1), W(U1, VG)]] as P2[][]) { mb.slab(run, 0.3, 0, 2.2, C(WHITE)); mb.slab(run, 0.36, 2.2, 2.35, C(BLUE)); k.rings.push({ ring: run, h: 2.2, thin: true }); }
      for (const s of [-1, 1]) { box(GU + s * GH, 1.9, VG, 1.0, 3.8, 1.0, BLUE); box(GU + s * GH, 3.9, VG, 1.2, 0.2, 1.2, WHITE); const [x, z] = W(GU + s * GH, VG); k.solid.push([x, z, 0.7, 3.8]); if (NIGHT) k.bulbs.add(x, 4.3, z, '#f4f8ff', -1, 7); }
      const bt = banner(1600, 420, '#1565b0', '#ffffff', [{ text: 'हृदय रोग संस्थान', size: 130, color: '#ffffff', y: 180 }, { text: 'L.P.S. INSTITUTE OF CARDIOLOGY · KANPUR', size: 62, color: '#ffe9a0', y: 320 }]);
      plane(GU + GH + 5.4, 2.6, VG + 0.22, 8, 2.1, bt, OUT, 0.12); plane(GU + GH + 5.4, 2.6, VG - 0.22, 8, 2.1, bt, IN, 0.12); box(GU + GH + 5.4, 2.6, VG, 8.2, 2.3, 0.3, WHITE);
      mb.polygon([W(GU - GH, VG - 2), W(GU + GH, VG - 2), W(GU + GH, VG + 3.5), W(GU - GH, VG + 3.5)], 0.06, C('#6f6a62')); }
    k.finish();
  }
}
