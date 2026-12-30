import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { pointInPoly, type Building, type MapData, type P2 } from './types';

/*
 Methodist High School (the sixty-second of Kanpur's places built from references, 2026-12-30), the old school
 of 1876 in the cantonment's west, in the Phool Bagh part. OpenStreetMap has the school's outline, about five
 hectares along a lane, its drives and the footprints of its blocks; the nine large blocks are kept on their
 own footprints and given the school's look, the small sheds are taken out, and the gate's place is where the
 main drive meets the lane. What stands on the lawn and in the yards is my own arrangement. The look is from
 frames of two visitors' videos (YouTube ids NUFwDT0Y6hY, 1Bj4qDEmW44):

   the blocks     two floors in terracotta red: an arcade of round arches below, an arcade with a balustrade
                  above, a parapet; a gabled front with a round window on the block that faces the lawn
   the lawn       grass inside the loop of the drive in a brick kerb, clipped green columns, royal palms,
                  flower beds, the flag on a mast
   the lane side  a low brick wall under grey railings, brick gate pillars with grey iron gates standing
                  open, the school's name on a board
   the yards      a tin-roofed stand of cycles and motorcycles, a small red canteen by a tree on a round
                  brick platform, a children's play frame with a green and a blue slide, a games field
*/

const AREA = 'kidwai_nagar_8';
const O: P2 = [19.5, 468], U: P2 = [0.458, -0.889], N: P2 = [-0.889, -0.458];        // u north along the lane from the main gate, v into the grounds
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const OUTLINE: P2[] = [[-0.8, 203.3], [116.8, 279.7], [-43.6, 591.2], [-180.6, 521.2]], H = 9.2, U0 = -137, U1 = 211, V1 = 138;
export const METHODIST: Building[] = [];
let ON = false;

/** before the city is built: the large blocks kept on their own footprints, the small sheds out, trees planted */
export function prepareMethodistSchool(map: MapData): void {
  METHODIST.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const cen = (b: Building): P2 => [b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length];
  const area = (p: P2[]): number => Math.abs(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) / 2;
  const mine = map.buildings.filter((b) => { const c = cen(b); return pointInPoly(c[0], c[1], OUTLINE); });
  map.buildings = map.buildings.filter((b) => !mine.includes(b));
  for (const b of mine) if (area(b.pts as P2[]) > 300) METHODIST.push({ pts: b.pts, h: H, name: '', kind: 'yes' } as unknown as Building);
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], OUTLINE));
  const trees: P2[] = [[-30, 8], [-70, 8], [-110, 8], [30, 8], [60, 8], [140, 8], [170, 8], [200, 10], [-125, 60], [-125, 100], [-70, 108], [8, 108], [140, 60], [165, 75], [190, 60], [150, 110], [185, 105], [205, 125], [130, 135], [20, 135], [-60, 135], [-110, 135], [66, 100], [-20, 44], [22, 70], [140, 92]];
  for (const [u, v] of trees) map.furniture.push({ t: 'tree', p: W(u, v), src: 'methodist' });
  clearQuad(W(-45, 4), W(55, 4), W(-45, 88), 8);
}

export class MethodistSchool {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): MethodistSchool | null { return map.area === AREA && ON ? new MethodistSchool() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), TERRA = '#c8553a', TERRA_D = '#a8432e', BRICK = '#9a4a34', GREY = '#8a8f98', GREEN = '#3f8a3a';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const OUT: P2 = [-N[0], -N[1]];
    // ---- the blocks: terracotta, an arcade of round arches below, an arcade with a balustrade above
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 640; const c = cv.getContext('2d')!; c.fillStyle = TERRA; c.fillRect(0, 0, 256, 640); c.fillStyle = TERRA_D; c.fillRect(0, 0, 256, 34); c.fillRect(0, 300, 256, 26); c.fillRect(0, 612, 256, 28); c.fillStyle = '#d96a4c'; c.fillRect(0, 34, 256, 8); c.fillRect(0, 326, 256, 6);
      const arch = (y0: number, y1: number, dark: string): void => { c.fillStyle = '#d96a4c'; c.beginPath(); c.moveTo(34, y1); c.lineTo(34, y0 + 94); c.arc(128, y0 + 94, 94, Math.PI, 0); c.lineTo(222, y1); c.closePath(); c.fill(); c.fillStyle = dark; c.beginPath(); c.moveTo(48, y1); c.lineTo(48, y0 + 94); c.arc(128, y0 + 94, 80, Math.PI, 0); c.lineTo(208, y1); c.closePath(); c.fill(); };
      arch(62, 300, '#4a3a34'); c.fillStyle = '#d7d2c4'; c.fillRect(96, 150, 64, 110); c.fillStyle = '#6a7a84'; c.fillRect(102, 156, 52, 60); c.fillStyle = '#d96a4c'; c.fillRect(48, 262, 160, 8); for (let i = 0; i < 9; i++) c.fillRect(54 + i * 18, 270, 8, 30);
      arch(352, 612, '#3a2e2a'); c.fillStyle = '#2a4a8a'; c.fillRect(98, 470, 60, 142); c.fillStyle = '#d7d2c4'; c.fillRect(104, 480, 48, 40);
      const base = new THREE.CanvasTexture(cv); base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 8;
      const mats = new Map<number, THREE.Material>();
      const mat = (n: number): THREE.Material => { let m = mats.get(n); if (!m) { const t = base.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); t.needsUpdate = true; m = bannerMat(t, NIGHT ? 0.4 : 0.06); mats.set(n, m); } return m; };
      for (const b of METHODIST) { const p = b.pts as P2[], sgn = Math.sign(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) || 1;
        for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.5) continue; const nx = ((q[1] - a[1]) / l) * sgn, nz = (-(q[0] - a[0]) / l) * sgn, m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), mat(Math.max(1, Math.round(l / 3.7)))); m.position.set((a[0] + q[0]) / 2 + nx * 0.03, H / 2, (a[1] + q[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); }
        mb.polygon(p, H, C('#8f8a80')); mb.slab([...p, p[0]], 0.35, H, H + 0.7, C(TERRA_D)); } }
    // ---- the gabled front with its round window, on the block that faces the lawn
    { const gu = 96, gv = 93.2; box(gu, 5.6, gv + 1.5, 11, 11.2, 3.6, TERRA); const gc = document.createElement('canvas'); gc.width = 512; gc.height = 760; const c = gc.getContext('2d')!; c.clearRect(0, 0, 512, 760); c.fillStyle = TERRA; c.beginPath(); c.moveTo(0, 760); c.lineTo(0, 200); c.lineTo(256, 20); c.lineTo(512, 200); c.lineTo(512, 760); c.closePath(); c.fill(); c.strokeStyle = '#e07a5c'; c.lineWidth = 14; c.beginPath(); c.moveTo(0, 204); c.lineTo(256, 26); c.lineTo(512, 204); c.stroke(); c.fillStyle = TERRA_D; c.fillRect(0, 224, 512, 16); c.fillRect(0, 486, 512, 16);
      c.fillStyle = '#e07a5c'; c.beginPath(); c.arc(256, 150, 46, 0, 7); c.fill(); c.fillStyle = '#4a5a64'; c.beginPath(); c.arc(256, 150, 34, 0, 7); c.fill();
      for (const x of [130, 256, 382]) { c.fillStyle = '#e07a5c'; c.beginPath(); c.moveTo(x - 48, 470); c.lineTo(x - 48, 330); c.arc(x, 330, 48, Math.PI, 0); c.lineTo(x + 48, 470); c.closePath(); c.fill(); c.fillStyle = '#4a5a64'; c.beginPath(); c.moveTo(x - 36, 470); c.lineTo(x - 36, 330); c.arc(x, 330, 36, Math.PI, 0); c.lineTo(x + 36, 470); c.closePath(); c.fill(); }
      c.fillStyle = '#e07a5c'; c.beginPath(); c.moveTo(150, 760); c.lineTo(150, 610); c.arc(256, 610, 106, Math.PI, 0); c.lineTo(362, 760); c.closePath(); c.fill(); c.fillStyle = '#3a2e2a'; c.beginPath(); c.moveTo(168, 760); c.lineTo(168, 610); c.arc(256, 610, 88, Math.PI, 0); c.lineTo(344, 760); c.closePath(); c.fill();
      const t = new THREE.CanvasTexture(gc); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(gu, 6.9, gv - 0.34, 11, 13.8, t, OUT, 0.07, true); for (let i = 0; i < 3; i++) box(gu, 0.1 + i * 0.12, gv - 0.9 - (2 - i) * 0.4, 7, 0.2 + i * 0.24, 0.4, '#b9b4a8'); const [x, z] = W(gu, gv + 1.5); k.solid.push([x, z, 4.5, 10]); if (NIGHT) { const [lx, lz] = W(gu, gv - 4); k.bulbs.add(lx, 4, lz, '#ffd9a0', -1, 14); } }
    // ---- the lawn inside the loop of the drive: grass in a brick kerb, clipped columns, palms, beds, the flag
    { const lawn: P2[] = [W(-43, 6), W(-12, 6), W(42, 44), W(54, 58), W(50, 78), W(-43, 86)]; mb.polygon(lawn, 0.07, C('#5c8244')); mb.slab([...lawn, lawn[0]], 0.3, 0, 0.22, C(BRICK));
      for (let i = 0; i < 9; i++) { const [x, z] = W(-38 + i * 10, 82 - (i > 7 ? 4 : 0)); g.cyl(x, 0, z, 0.55, 2.6, GREEN, 10, 0.4); g.sphere(x, 2.7, z, 0.45, GREEN, 1, 1, 1); k.solid.push([x, z, 0.5, 2.6]); }
      for (let i = 0; i < 6; i++) { const [x, z] = W(-39, 12 + i * 12); g.cyl(x, 0, z, 0.55, 2.4, GREEN, 10, 0.4); g.sphere(x, 2.5, z, 0.45, GREEN, 1, 1, 1); }
      for (const [u, v] of [[6, 56], [12, 62], [2, 64], [10, 50]] as P2[]) { const [x, z] = W(u, v); k.palm(x, z); }
      for (const [u, v, r] of [[-20, 66, 3], [28, 58, 2.4], [-24, 24, 2.6]] as [number, number, number][]) { const [x, z] = W(u, v); mb.disc(x, z, r, 0.09, C('#6a4a34'), 18); for (let i = 0; i < 9; i++) { const an = (i / 9) * Math.PI * 2; k.shrub(x + Math.cos(an) * r * 0.6, z + Math.sin(an) * r * 0.6, ['#e2532a', '#f2c22a', '#d6287a'][i % 3], 0.5); } }
      const [fx, fz] = W(0, 80); g.cyl(fx, 0, fz, 0.9, 0.5, '#c96a52', 10); g.cyl(fx, 0.5, fz, 0.05, 9, '#d9d9de', 6); const [bx, bz] = W(0.85, 80); g.box(bx, 9.0, bz, 1.6, 0.34, 0.03, '#f2932a', ry); g.box(bx, 8.66, bz, 1.6, 0.34, 0.03, '#f4f1e8', ry); g.box(bx, 8.32, bz, 1.6, 0.34, 0.03, '#2e8a3f', ry); k.solid.push([fx, fz, 0.9, 2]);
      for (const [u, v] of [[-30, 50], [30, 66], [-10, 30]] as P2[]) { const [x, z] = W(u, v); k.bench(x, z, ry); }
      mb.polygon([W(-52, 96), W(125, 96), W(125, 126), W(-52, 126)], 0.05, C('#b9b4a8')); }
    // ---- the lane side: the low brick wall under grey railings, the gate pillars and grey iron gates, the name board
    { const gaps: [number, number][] = [[-55, -45], [-6, 6]]; let u = U0; for (const [a, b] of [...gaps, [U1, U1] as [number, number]]) { if (a > u) { const run: P2[] = [W(u, 0.4), W(a, 0.4)]; mb.slab(run, 0.35, 0, 0.9, C(BRICK)); k.rail(run, 2.0, GREY); k.rings.push({ ring: run, h: 2, thin: true }); for (let s = u; s <= a; s += 6) box(s, 1.1, 0.4, 0.5, 2.2, 0.5, BRICK); } u = b; }
      for (const run of [[W(U0, 0.4), W(U0, V1)], [W(U0, V1), W(U1, V1)], [W(U1, V1), W(U1, 0.4)]] as P2[][]) { mb.slab(run, 0.3, 0, 2.3, C(BRICK)); k.rings.push({ ring: run, h: 2.3, thin: true }); }
      for (const gu of [0, -50]) { const hw = gu === 0 ? 6 : 5; for (const s of [-1, 1]) { box(gu + s * hw, 1.7, 0.4, 1.0, 3.4, 1.0, BRICK); box(gu + s * hw, 3.5, 0.4, 1.2, 0.2, 1.2, '#b9b4a8'); const [x, z] = W(gu + s * hw, 0.4); k.solid.push([x, z, 0.7, 3.4]); const gc = document.createElement('canvas'); gc.width = 256; gc.height = 256; const c = gc.getContext('2d')!; c.clearRect(0, 0, 256, 256); c.fillStyle = '#7a828c'; for (let i = 0; i < 13; i++) c.fillRect(4 + i * 20, 0, 9, 256); c.fillRect(0, 20, 256, 14); c.fillRect(0, 222, 256, 14); c.fillRect(0, 120, 256, 10);
          const t = new THREE.CanvasTexture(gc); t.colorSpace = THREE.SRGBColorSpace; const [px, pz] = W(gu + s * (hw - 0.6), 0.4 + 1.9), m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), bannerMat(t, 0.05)); m.material.alphaTest = 0.5; m.material.side = THREE.DoubleSide; m.position.set(px, 1.35, pz); m.rotation.y = ry + Math.PI / 2 + s * 0.25; this.group.add(m); } }
      plane(11.5, 2.3, -0.1, 7, 2.2, banner(1400, 440, '#1f3a6a', '#d9d9de', [{ text: 'METHODIST HIGH SCHOOL', size: 112, color: '#ffffff', y: 170 }, { text: 'ESTD. 1876 · CANTONMENT, KANPUR', size: 62, color: '#f2d24a', y: 320 }]), OUT, 0.1); box(11.5, 2.3, 0.1, 7.2, 2.4, 0.2, '#16294a');
      box(-9, 1.4, 4, 2.6, 2.8, 2.6, TERRA); box(-9, 2.9, 4, 3.1, 0.18, 3.1, '#8f8a80'); { const [x, z] = W(-9, 4); k.solid.push([x, z, 1.7, 2.8]); } }
    // ---- the yards: the stand of cycles and motorcycles, the canteen by its tree, the play frame, the games field
    { for (const du of [0, 8, 16, 24]) for (const dv of [99, 104]) { const [x, z] = W(du + 2, dv); g.cyl(x, 0, z, 0.05, dv === 99 ? 2.4 : 2.9, '#3a5a6a', 6); } { const [x, z] = W(14, 101.5); const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.4), new THREE.MeshLambertMaterial({ color: '#8a8f98', side: THREE.DoubleSide })); m.rotation.order = 'YXZ'; m.rotation.y = ry; m.rotation.x = -Math.PI / 2 + 0.085; m.position.set(x, 2.7, z); this.group.add(m); }
      for (let i = 0; i < 14; i++) { const u = 3.5 + i * 1.6; box(u, 0.55, 101.5, 0.35, 0.5, 1.5, ['#1c1c1e', '#8a1f1f', '#2a4a8a', '#5a5a5e', '#c9ccd0'][i % 5]); box(u, 0.95, 101.3, 0.3, 0.14, 0.7, '#1c1c1e'); for (const dv of [-0.6, 0.6]) { const [x, z] = W(u, 101.5 + dv); g.sphere(x, 0.3, z, 0.3, '#151517', 0.35, 1, 1); } }
      box(136, 1.5, 78, 4.2, 3, 3.4, TERRA); box(136, 3.1, 78, 4.8, 0.2, 4, '#8f8a80'); box(136, 1.7, 76.25, 2.2, 1.2, 0.1, '#3a2e2a'); { const [x, z] = W(136, 78); k.solid.push([x, z, 2.6, 3]); const [tx, tz] = W(140, 92); g.cyl(tx, 0, tz, 2.4, 0.55, BRICK, 16); g.cyl(tx, 0.55, tz, 2.2, 0.06, '#6a4a34', 16); }
      { const pu = 165, pv = 100; mb.polygon([W(pu - 12, pv - 9), W(pu + 12, pv - 9), W(pu + 12, pv + 9), W(pu - 12, pv + 9)], 0.06, C('#b9b4a8')); for (const a of [-1, 1]) for (const b of [-1, 1]) { const [x, z] = W(pu + a * 1.1, pv + b * 1.1); g.cyl(x, 0, z, 0.07, 3.6, '#5a3a2a', 6); } box(pu, 1.7, pv, 2.6, 0.14, 2.6, '#7a5a3a'); box(pu, 3.6, pv, 3, 0.16, 3, '#f2c22a'); for (const b of [-1.25, 1.25]) box(pu, 2.3, pv + b, 2.6, 0.9, 0.06, '#f2c22a');
        const a = W(pu + 1.3, pv), b2 = W(pu + 5.4, pv); k.rod([a[0], 1.75, a[1]], [b2[0], 0.2, b2[1]], '#3f7fe0', 0.38); const [x, z] = W(pu - 2.6, pv); for (let i = 0; i < 6; i++) { const an = i * 1.05; g.cyl(x + Math.cos(an) * 0.9, 1.5 - i * 0.26, z + Math.sin(an) * 0.9, 0.62, 0.3, '#3fc04a', 8); } g.cyl(x, 0, z, 0.1, 1.8, '#3fc04a', 6);
        const [sx, sz] = W(pu + 4, pv + 6); g.box(sx, 0.5, sz, 3, 0.1, 0.3, '#e2532a', ry + 0.12); g.cyl(sx, 0, sz, 0.12, 0.5, '#f2c22a', 6); for (const s of [-1, 1]) { const [qx, qz] = W(pu - 6 + s * 1.6, pv - 5); g.cyl(qx, 0, qz, 0.06, 2.4, '#e2532a', 6); } { const a3 = W(pu - 7.6, pv - 5), b3 = W(pu - 4.4, pv - 5); k.rod([a3[0], 2.4, a3[1]], [b3[0], 2.4, b3[1]], '#e2532a', 0.06); for (const s of [-0.6, 0.6]) { const [qx, qz] = W(pu - 6 + s, pv - 5); g.cyl(qx, 0.6, qz, 0.012, 1.8, '#55504a', 4); g.box(qx, 0.6, qz, 0.5, 0.06, 0.3, '#f2c22a', ry); } } const [cx, cz] = W(pu, pv); k.solid.push([cx, cz, 2, 3.6]); }
      { mb.polygon([W(-130, 10), W(-60, 10), W(-60, 86), W(-130, 86)], 0.06, C('#64864a')); for (const v of [14, 82]) { for (const du of [-3.6, 3.6]) { const [x, z] = W(-95 + du, v); g.cyl(x, 0, z, 0.06, 2.4, '#f4f1e8', 6); } const a = W(-98.6, v), b = W(-91.4, v); k.rod([a[0], 2.4, a[1]], [b[0], 2.4, b[1]], '#f4f1e8', 0.06); } const [x, z] = W(-95, 48); mb.disc(x, z, 9.2, 0.065, C('#e9efe0'), 32); mb.disc(x, z, 9.0, 0.07, C('#64864a'), 32); }
      for (const [u, v] of [[-20, 92], [40, 90], [100, 86], [130, 100], [60, 30], [-48, 50], [150, 40], [-90, 96]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 4.2); } }
    k.finish();
  }
}
