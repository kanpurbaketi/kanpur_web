import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import type { MapData, P2 } from './types';

/*
 Massacre Ghat, also Satti Chaura Ghat and now Nana Rao Ghat (the twenty-first of Kanpur's places built from references,
 2026-12-28), on the Ganga in the cantonment's east. OpenStreetMap has nothing of the ghat itself, only the river's edge
 and the road that runs along the bank and turns inland, so it is set between that road and the water and every size is
 my estimate; the look is from frames of three visitors' videos (YouTube ids Sq6VOYiJRqg, 8J7a3T7AZM4, ejNK-XByL5s):

   the terrace    a raised stone terrace between the road and the river, short stairs up from the road, a broad flight
                  of sandstone steps the whole length down to the river's bed
   the temple     at one end, standing over the steps on an open floor of cream arches, a pink floor above (one drawn
                  bay repeated), a ribbed pink dome and a small spire on the roof, saffron flags
   the old shrine a small white domed shrine at the other end, a stone with the ghat's names beside it
   the gate       over the road inland, a pink frame on splayed legs with a gable and a round emblem
   and            the sand, boats, palms, yellow and black posts, high-mast lights
*/

const AREA = 'kanpur_grid_s2_e5';
const O: P2 = [336, -160], U: P2 = [0.578, 0.818], N: P2 = [0.818, -0.578];     // on the river's edge; along the bank; out to the river
const W = (u: number, n: number): P2 => [O[0] + U[0] * u + N[0] * n, O[1] + U[1] * u + N[1] * n];
const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * N[0] + (z - O[1]) * N[1]];
const S = 0.42, TOP = 1.8, HALF = 40, RY = -Math.atan2(U[1], U[0]);
const SAND: P2[] = [[-60, 12], [-54, 30], [-30, 42], [0, 46], [28, 42], [50, 32], [60, 14]];
const GU = 43.2, GN = -38;                                          // the gate, over the road that turns inland
let seed = 57; const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** before the city is built: anything standing between the road and the water out, a few trees behind the road */
export function prepareMassacreGhat(map: MapData): void {
  if (map.area !== AREA) return;
  const gone = (x: number, z: number): boolean => { const [u, n] = loc(x, z); return (Math.abs(u) < HALF + 8 && n > -3.8 && n < 50) || (Math.abs(u - GU) < 7 && Math.abs(n - GN) < 3); };
  map.buildings = map.buildings.filter((b) => !gone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !gone(q.p[0], q.p[1]));
  for (const u of [-34, -18, 14, 28]) { const [x, z] = W(u, -12.5 - (Math.abs(u) % 3)); map.furniture.push({ t: 'tree', p: [x, z], src: 'massacre_ghat' }); }
}

/** one bay, two floors: below, a cream arch open to the shade; above, pink with an arched window and yellow bands */
function bayTexture(): THREE.CanvasTexture {
  const Wd = 256, H = 512, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#e59aa6'; g.fillRect(0, 0, Wd, 256);
  g.fillStyle = '#f0c95a'; g.fillRect(0, 0, Wd, 16); g.fillRect(0, 236, Wd, 20);
  g.fillStyle = '#f6e9d4'; g.fillRect(0, 16, Wd, 8);
  const arch = (x0: number, x1: number, top: number, spring: number, base: number): void => { const c = (x0 + x1) / 2; g.beginPath(); g.moveTo(x0, base); g.lineTo(x0, spring); g.bezierCurveTo(x0, top + 12, c - 22, top, c, top); g.bezierCurveTo(c + 22, top, x1, top + 12, x1, spring); g.lineTo(x1, base); g.closePath(); };
  g.fillStyle = '#f6e9d4'; arch(76, 180, 58, 110, 212); g.fill();
  g.fillStyle = '#3a2a2c'; arch(88, 168, 72, 114, 204); g.fill();
  g.fillStyle = '#c9707e'; g.fillRect(0, 212, Wd, 6);
  g.fillStyle = '#e9dcbc'; g.fillRect(0, 256, Wd, 256);
  g.fillStyle = '#f3ead2'; arch(26, 230, 290, 372, 512); g.fill();
  g.fillStyle = '#1f1a18'; arch(42, 214, 308, 378, 512); g.fill();
  g.fillStyle = '#d9c9a4'; g.fillRect(0, 256, Wd, 12); g.fillRect(0, 498, Wd, 14);
  let s = 5; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 110; i++) { g.fillStyle = `rgba(50,35,30,${0.03 + r() * 0.07})`; g.fillRect(r() * Wd, r() * H, 6 + r() * 36, 4 + r() * 44); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class MassacreGhat {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): MassacreGhat | null { return map.area === AREA ? new MassacreGhat() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb;
    this.group = k.group;
    const box = (u: number, y: number, n: number, su: number, sy: number, sn: number, col: string): void => { const [x, z] = W(u, n); g.box(x, y, z, su, sy, sn, col, RY); };
    const rect = (u0: number, u1: number, n0: number, n1: number): P2[] => [W(u0, n0), W(u1, n0), W(u1, n1), W(u0, n1)];
    // ---- the sand the river leaves (the city's river rides over anything flat on it: the sand stands S above)
    const sand = SAND.map(([u, n]) => W(u, n));
    mb.polygon(sand, S, C('#d9ccac'));
    mb.slab([...sand, sand[0]], 1.6, -0.2, S - 0.02, C('#cbbd9c'));
    for (let i = 0; i < 34; i++) { const u = -50 + rnd() * 100, n = 21 + rnd() * 18, [x, z] = W(u, n); for (let j = 0; j < 9; j++) g.cyl(x + (rnd() - 0.5) * 1.4, S, z + (rnd() - 0.5) * 1.4, 0.12, 0.4 + rnd() * 0.5, j % 2 ? '#6f9a48' : '#5c8a3c', 5, 0.02); }
    // ---- the terrace, the stairs up from the road, the steps down to the bed
    const ter = rect(-HALF, HALF, -2, 10);
    mb.slab([...ter, ter[0]], 0.4, 0, TOP, C('#b08a6a'));
    mb.polygon(ter, TOP, C('#c9ad8c'));
    for (let i = 0; i < 6; i++) box(0, (TOP - (i + 1) * 0.3 + 0.3) / 2, -2.2 - i * 0.3, HALF * 2, TOP - i * 0.3, 0.3, i % 2 ? '#c2a382' : '#b39472');
    for (let i = 0; i < 7; i++) { const y = TOP - (i + 1) * 0.2; box(0, y / 2, 10.5 + i, HALF * 2, y, 1.0, i % 2 ? '#c4a584' : '#b59674'); box(0, y + 0.006, 10.94 + i, HALF * 2, 0.012, 0.1, '#e2cdb2'); }
    for (let u = -HALF + 2; u <= HALF - 2; u += 9.5) { const [x, z] = W(u, -1.4); for (let j = 0; j < 4; j++) g.cyl(x, TOP + j * 0.25, z, 0.16, 0.25, j % 2 ? '#1c1c1c' : '#f2c41c', 8); k.solid.push([x, z, 0.22, TOP + 1]); }
    // ---- the temple at the downstream end: an open floor of arches, a pink floor, the dome and the spire
    const T0 = 14, T1 = 38, TB = rect(T0, T1, -0.6, 8.6), TH = TOP + 7.4;
    { const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < 4; i++) { const [ax, az] = TB[i], [bx, bz] = TB[(i + 1) % 4], nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 4)); pos.push(ax, TOP, az, bx, TOP, bz, bx, TH, bz, ax, TOP, az, bx, TH, bz, ax, TH, az); uv.push(0, 0, nb, 0, nb, 1, 0, 0, nb, 1, 0, 1); }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: bayTexture(), roughness: 0.85, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#2a1c1e' : '#000000') }));
      m.castShadow = m.receiveShadow = true; this.group.add(m); }
    mb.polygon(TB, TH - 0.03, C('#b9a99a'));
    mb.slab([...TB, TB[0]], 0.5, TH, TH + 0.25, C('#f0c95a'));
    mb.slab([...TB, TB[0]], 0.2, TH + 0.25, TH + 0.85, C('#e59aa6'));
    { const [x, z] = W(26, 4);                                                          // the dome on its drum
      g.cyl(x, TH, z, 3.3, 1.3, '#f3d9dd', 12).cyl(x, TH + 1.3, z, 3.5, 0.18, '#f0c95a', 12).sphere(x, TH + 1.45, z, 3.2, '#e88fa0', 1, 1.05, 1);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.sphere(x + Math.cos(a) * 1.75, TH + 3.2, z + Math.sin(a) * 1.75, 1.6, '#f2a5b3', 0.16, 1.1, 0.16); }
      g.cyl(x, TH + 4.7, z, 0.5, 0.3, '#f0c95a', 8, 0.3).cyl(x, TH + 5, z, 0.09, 1.5, '#d8b24a', 5, 0.02).sphere(x, TH + 5.4, z, 0.26, '#d8b24a');
      const [sx, sz] = W(34.5, 4);                                                        // the small spire
      for (let i = 0; i < 5; i++) g.cyl(sx, TH + i * 0.9, sz, 1.3 - i * 0.24, 0.9, i % 2 ? '#f3d9dd' : '#e88fa0', 8, 1.3 - (i + 1) * 0.24);
      g.cyl(sx, TH + 4.5, sz, 0.05, 1.1, '#d8b24a', 4, 0.01);
      for (const [fu, fn] of [[15, 0], [37, 0], [15, 8], [37, 8]]) { const [fx, fz] = W(fu, fn); g.cyl(fx, TH, fz, 0.03, 2.6, '#c9b68a', 4).box(fx + 0.5, TH + 2.25, fz, 1, 0.6, 0.02, '#e8862a', RY); }
      if (NIGHT) for (const u of [18, 26, 34]) { const [lx, lz] = W(u, 8.9); k.bulbs.add(lx, TOP + 3, lz, '#ffd9a0', -1, 5); } }
    for (let u = T0 + 3; u < T1; u += 6) { const [x, z] = W(u, 4); k.solid.push([x, z, 4.6, TH]); }
    // ---- the old white shrine at the upstream end, the stone with the ghat's names
    { const [x, z] = W(-30, 3.5);
      g.box(x, TOP + 0.2, z, 4.6, 0.4, 4.6, '#d9d2c2', RY).box(x, TOP + 1.9, z, 3.6, 3, 3.6, '#f2eee4', RY).box(x, TOP + 3.5, z, 4.1, 0.22, 4.1, '#e8862a', RY).sphere(x, TOP + 3.6, z, 1.6, '#f2eee4', 1, 0.9, 1).cyl(x, TOP + 5, z, 0.06, 1, '#d8b24a', 4, 0.01);
      const [dx, dz] = W(-30, 5.33); const door = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2), new THREE.MeshStandardMaterial({ color: '#2a1d18' })); door.position.set(dx, TOP + 1.4, dz); door.rotation.y = Math.atan2(N[0], N[1]); this.group.add(door);
      k.solid.push([x, z, 2.6, TOP + 3]); }
    { const tex = banner(1024, 420, '#efe9da', '#8a1f14', [{ text: 'नानाराव घाट', size: 120, color: '#8a1f14', y: 118 }, { text: 'सत्ती चौरा घाट', size: 84, color: '#3a2a22', y: 232 }, { text: 'MASSACRE GHAT  ·  27 JUNE 1857', size: 54, color: '#3a2a22', y: 344 }]);
      const [x, z] = W(-16, -0.6);
      g.box(x, TOP + 0.2, z, 4.4, 0.4, 0.9, '#b9b3a6', RY).box(x, TOP + 1.5, z, 4, 2.2, 0.35, '#e9e4d6', RY);
      for (const out of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.52), bannerMat(tex, NIGHT ? 0.5 : 0.05)); const [bx, bz] = W(-16, -0.6 + out * 0.19); m.position.set(bx, TOP + 1.5, bz); m.rotation.y = Math.atan2(N[0] * out, N[1] * out); this.group.add(m); }
      k.solid.push([x, z, 2, TOP + 2.6]); }
    // ---- palms, high-mast lights
    for (const [u, n] of [[-37, 1], [-22, 7], [-4, 1], [8, 7.5], [-10, 8]]) { const [x, z] = W(u, n); k.palm(x, z); }
    for (const u of [-38, 0, 12]) {
      const [x, z] = W(u, 9);
      g.cyl(x, TOP, z, 0.26, 14, '#c9cdd0', 8, 0.13).cyl(x, TOP + 13.6, z, 1, 0.14, '#8d9296', 10);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, lx = x + Math.cos(a) * 0.95, lz = z + Math.sin(a) * 0.95; g.box(lx, TOP + 13.4, lz, 0.5, 0.22, 0.5, NIGHT ? '#fff8dc' : '#e9edf0'); if (NIGHT) k.bulbs.add(lx, TOP + 13.3, lz, '#fff4cf', -1, 8); }
      k.solid.push([x, z, 0.35, 15]);
    }
    // ---- the gate over the road inland: splayed pink legs, a beam, a gable with a round emblem
    { const PINK = '#e4a59c';
      for (const d of [-1, 1]) {
        k.rod(this.p3(GU + d * 6.4, 0, GN), this.p3(GU + d * 4.4, 7.2, GN), PINK, 0.34);
        k.rod(this.p3(GU + d * 3.4, 0, GN), this.p3(GU + d * 4.4, 7.2, GN), PINK, 0.3);
        k.rod(this.p3(GU + d * 5.6, 7.4, GN), this.p3(GU, 9.6, GN), PINK, 0.3);
        const [sx, sz] = W(GU + d * 6.4, GN), [tx, tz] = W(GU + d * 3.4, GN); k.solid.push([sx, sz, 0.5, 4], [tx, tz, 0.5, 4]);
      }
      box(GU, 7.3, GN, 12.4, 0.5, 0.7, PINK);
      const [ex, ez] = W(GU, GN); g.sphere(ex, 8.35, ez, 0.75, '#f3ead2'); }
    // ---- on the sand: boats
    const boat = (u: number, n: number, col: string): void => {
      const [x, z] = W(u, n);
      g.sphere(x, S + 0.32, z, 1, col, 3.1, 0.5, 0.95).sphere(x, S + 0.52, z, 1, '#6b4a30', 2.75, 0.22, 0.74).box(x, S + 0.6, z, 0.25, 0.08, 1.4, '#8a6a48').box(x - 1.4, S + 0.6, z, 0.25, 0.08, 1.1, '#8a6a48').box(x + 1.4, S + 0.6, z, 0.25, 0.08, 1.1, '#8a6a48');
      k.solid.push([x - 1.5, z, 1, 1], [x + 1.5, z, 1, 1]);
    };
    boat(-40, 30, '#b3342a'); boat(-14, 40, '#e9e4d6'); boat(10, 42, '#2f6fa8'); boat(34, 34, '#b3342a'); boat(-28, 24, '#7a5a3a');
    k.finish();
  }

  private p3(u: number, y: number, n: number): [number, number, number] { const [x, z] = W(u, n); return [x, y, z]; }
}
