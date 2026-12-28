import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import type { MapData, P2 } from './types';

/*
 Sarsaiya Ghat (the eleventh of Kanpur's places built from references, 2026-12-28), on the Ganga in the Civil Lines part.
 OpenStreetMap has nothing of the ghat itself, only the river's edge and the lane that ends behind it, so its place is
 set on that edge where the lane ends and everything's size is my estimate; the look is from frames of three visitors'
 videos (YouTube ids glCrWEK083g, D8wyD6_PyH0, e4j2louu_SE):

   the building   long, along the bank, on a raised walk: red brick rooms behind cream arches below, an open cream
                  gallery with a red rail above (one drawn bay repeated), little domed kiosks on its roof
   the steps      a broad flight of red stone the whole length, from the walk down to the river's bed; square brick
                  pavilions standing on it, four posts and a cream roof on each
   the bed        the sand the river leaves in the dry months, tufts of grass, wooden boats (some under bamboo hoods),
                  thatched bamboo platforms with flags, bins
   and            high-mast lights on the walk, the phone tower behind, the stair up from the lane through the
                  building's archway, the ghat's name over it
*/

const AREA = 'kidwai_nagar_3';
const O: P2 = [533.2, 38.9], U: P2 = [0.905, 0.426], N: P2 = [0.426, -0.905];    // on the river's edge; along the bank; out to the river
const W = (u: number, n: number): P2 => [O[0] + U[0] * u + N[0] * n, O[1] + U[1] * u + N[1] * n];
const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * N[0] + (z - O[1]) * N[1]];
const S = 0.42;                                                 // the sand's top
const HALF = 54, TOP = 2.4, GATE = 11, RY = -Math.atan2(U[1], U[0]);
const SAND: P2[] = [[-74, 3], [-66, 24], [-40, 38], [-6, 44], [30, 40], [62, 30], [76, 12], [72, 3]];
let seed = 31; const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** before the city is built: the houses on the ghat's ground and on the way up to it out, a few trees behind */
export function prepareSarsaiyaGhat(map: MapData): void {
  if (map.area !== AREA) return;
  const gone = (x: number, z: number): boolean => { const [u, n] = loc(x, z); return (Math.abs(u) < HALF + 6 && n > -21 && n < 48) || (Math.abs(u - GATE) < 6 && n > -33 && n <= -21); };
  map.buildings = map.buildings.filter((b) => !gone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !gone(q.p[0], q.p[1]));
  for (const u of [-48, -30, -12, 30, 46]) { const [x, z] = W(u, -22.5 - (u % 5)); map.furniture.push({ t: 'tree', p: [x, z], src: 'sarsaiya_ghat' }); }
}

/** one bay, two floors: below, red brick and a cream arch with a dark room behind; above, the open gallery's posts and rail */
function bayTexture(): THREE.CanvasTexture {
  const Wd = 256, H = 512, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#e6d8b9'; g.fillRect(0, 0, Wd, 256);
  g.fillStyle = '#2a2420'; g.fillRect(26, 50, 204, 150);                                  // the gallery's shade
  g.fillStyle = '#e6d8b9'; g.fillRect(0, 36, Wd, 20); g.fillRect(0, 0, 30, 256); g.fillRect(226, 0, 30, 256);
  g.fillStyle = '#b5462f'; g.fillRect(0, 0, Wd, 14); g.fillRect(0, 196, Wd, 10); g.fillRect(0, 152, Wd, 8);
  for (let x = 34; x < 226; x += 14) g.fillRect(x, 160, 4, 38);
  g.fillStyle = '#d7c9aa'; g.fillRect(0, 206, Wd, 50);
  g.fillStyle = '#a9483a'; g.fillRect(0, 256, Wd, 256);
  g.strokeStyle = 'rgba(60,20,12,0.35)'; g.lineWidth = 1;
  for (let y = 262; y < 512; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(Wd, y); g.stroke(); for (let x = (y / 9) % 2 ? 0 : 12; x < Wd; x += 24) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 9); g.stroke(); } }
  const arch = (x0: number, x1: number, top: number, spring: number): void => { g.beginPath(); g.moveTo(x0, 512); g.lineTo(x0, spring); g.bezierCurveTo(x0, top + 14, 128 - 26, top, 128, top); g.bezierCurveTo(128 + 26, top, x1, top + 14, x1, spring); g.lineTo(x1, 512); g.closePath(); };
  g.fillStyle = '#e6d8b9'; arch(50, 206, 298, 372); g.fill();
  g.fillStyle = '#241c18'; arch(64, 192, 314, 376); g.fill();
  g.fillStyle = '#e6d8b9'; g.fillRect(0, 256, Wd, 12);
  let s = 3; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(40,30,20,${0.03 + r() * 0.06})`; g.fillRect(r() * Wd, r() * H, 6 + r() * 40, 4 + r() * 40); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class SarsaiyaGhat {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): SarsaiyaGhat | null { return map.area === AREA ? new SarsaiyaGhat() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb;
    this.group = k.group;
    const box = (u: number, y: number, n: number, su: number, sy: number, sn: number, col: string): void => { const [x, z] = W(u, n); g.box(x, y, z, su, sy, sn, col, RY); };
    const rect = (u0: number, u1: number, n0: number, n1: number): P2[] => [W(u0, n0), W(u1, n0), W(u1, n1), W(u0, n1)];
    // ---- the sand the river leaves, over the water's edge; grass in tufts
    // (the city draws the river at the ground and its ripples ride over anything laid flat on it: the sand stands S above)
    const sand = SAND.map(([u, n]) => W(u, n));
    mb.polygon(sand, S, C('#d8cbab'));
    mb.slab([...sand, sand[0]], 1.6, -0.2, S - 0.02, C('#cbbd9c'));
    mb.polygon(rect(-HALF - 3, HALF + 3, 2, 8), S - 0.01, C('#d3c5a4'));
    for (let i = 0; i < 46; i++) { const u = -66 + rnd() * 132, n = 10 + rnd() * 26, [x, z] = W(u, n); for (let j = 0; j < 11; j++) g.cyl(x + (rnd() - 0.5) * 1.5, S, z + (rnd() - 0.5) * 1.5, 0.13, 0.5 + rnd() * 0.6, j % 2 ? '#6f9a48' : '#5c8a3c', 5, 0.02); }
    // ---- the raised walk and the steps down from it, the whole length
    const walk = rect(-HALF - 2, HALF + 2, -18, -5);
    mb.slab([...walk, walk[0]], 0.4, 0, TOP, C('#a8503c'));
    mb.polygon(walk, TOP, C('#b98572'));
    for (let i = 0; i < 12; i++) { const y = TOP - (i + 1) * 0.2; box(0, y / 2, -4.5 + i, (HALF + 2) * 2, y, 1.0, i % 2 ? '#b77f6c' : '#a9705e'); box(0, y + 0.006, -4.06 + i, (HALF + 2) * 2, 0.012, 0.1, '#d9b8a8'); }
    // ---- the long building on the walk
    const BLD = rect(-HALF + 2, HALF - 2, -17, -10), BH = TOP + 6.8;
    { const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < 4; i++) { const [ax, az] = BLD[i], [bx, bz] = BLD[(i + 1) % 4], nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 4)); pos.push(ax, TOP, az, bx, TOP, bz, bx, BH, bz, ax, TOP, az, bx, BH, bz, ax, BH, az); uv.push(0, 0, nb, 0, nb, 1, 0, 0, nb, 1, 0, 1); }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: bayTexture(), roughness: 0.85, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#2a2018' : '#000000') }));
      m.castShadow = m.receiveShadow = true; this.group.add(m); }
    mb.polygon(BLD, BH - 0.03, C('#a99f90'));
    mb.slab([...BLD, BLD[0]], 0.5, BH, BH + 0.3, C('#b5462f'));
    mb.slab([...BLD, BLD[0]], 0.2, BH + 0.3, BH + 0.9, C('#e6d8b9'));
    for (const u of [-HALF + 5, 0, HALF - 5]) {                                         // the roof's kiosks
      const [x, z] = W(u, -13.5);
      for (const [du, dn] of [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]]) { const [px, pz] = W(u + du, -13.5 + dn); g.cyl(px, BH, pz, 0.13, 2.2, '#e6d8b9', 6); }
      g.box(x, BH + 2.3, z, 3.4, 0.2, 3.4, '#b5462f', RY).sphere(x, BH + 2.4, z, 1.35, '#e6d8b9', 1, 0.75, 1).cyl(x, BH + 3.3, z, 0.05, 0.6, '#d8b24a', 4, 0.01);
    }
    for (let u = -HALF + 6; u < HALF - 4; u += 7) { const [x, z] = W(u, -13.5); k.solid.push([x, z, 4.2, BH]); }
    // ---- the way up from the lane: paving, a stair, the archway through the building, the name over it
    mb.polygon(rect(GATE - 4, GATE + 4, -33, -18), 0.06, C('#b9b3a6'));
    for (let i = 0; i < 12; i++) box(GATE, (TOP - i * 0.2) / 2, -18.25 - i * 0.5, 6, TOP - i * 0.2, 0.5, i % 2 ? '#b77f6c' : '#a9705e');
    for (const n of [-17.06, -9.94]) box(GATE, TOP + 1.75, n, 3.4, 3.5, 0.12, '#1d1714');
    for (const d of [-1, 1]) box(GATE + d * 3.1, TOP / 2 + 0.5, -21, 0.25, TOP + 1, 6, '#a8503c');
    { const tex = banner(1024, 300, '#8a1f14', '#f0c23a', [{ text: 'सरसैया घाट', size: 130, color: '#ffe9a8', y: 128 }, { text: 'SARSAIYA GHAT  ·  KANPUR', size: 62, color: '#ffffff', y: 236 }]);
      for (const [n, out] of [[-17.1, -1], [-9.9, 1]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.8), bannerMat(tex, NIGHT ? 0.6 : 0.06)); const [x, z] = W(GATE, n); m.position.set(x, TOP + 4.6, z); m.rotation.y = Math.atan2(N[0] * out, N[1] * out); this.group.add(m); } }
    // ---- the square pavilions standing on the steps
    for (const u of [-42, -22, -2, 26, 44]) {
      const [x, z] = W(u, -1.8);
      g.box(x, TOP / 2, z, 3.6, TOP, 3.6, '#ad4f3a', RY).box(x, TOP + 0.06, z, 3.9, 0.12, 3.9, '#e6d8b9', RY);
      for (const [du, dn] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]) { const [px, pz] = W(u + du, -1.8 + dn); g.cyl(px, TOP, pz, 0.14, 2.3, '#e6d8b9', 6); for (const [eu, en] of [[du, 0], [0, dn]]) { const [rx, rz] = W(u + eu, -1.8 + en); g.box(rx, TOP + 0.55, rz, eu ? 0.07 : 3, 0.5, eu ? 3 : 0.07, '#b5462f', RY); } }
      g.box(x, TOP + 2.4, z, 4.2, 0.2, 4.2, '#b5462f', RY).box(x, TOP + 2.65, z, 3.6, 0.32, 3.6, '#e9dcc0', RY).box(x, TOP + 2.95, z, 2.4, 0.3, 2.4, '#e9dcc0', RY).sphere(x, TOP + 3.2, z, 0.3, '#b5462f');
      k.solid.push([x, z, 2.3, TOP + 2]);
    }
    // ---- high-mast lights on the walk; the phone tower behind
    for (const u of [-48, -12, 34]) {
      const [x, z] = W(u, -7.6);
      g.cyl(x, TOP, z, 0.28, 15, '#c9cdd0', 8, 0.14).cyl(x, TOP + 14.6, z, 1.1, 0.14, '#8d9296', 10);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, lx = x + Math.cos(a) * 1.05, lz = z + Math.sin(a) * 1.05; g.box(lx, TOP + 14.4, lz, 0.5, 0.22, 0.5, NIGHT ? '#fff8dc' : '#e9edf0'); if (NIGHT) k.bulbs.add(lx, TOP + 14.3, lz, '#fff4cf', -1, 8); }
      k.solid.push([x, z, 0.35, 15]);
    }
    { const [x, z] = W(-30, -30);
      for (let i = 0; i < 9; i++) g.cyl(x, i * 4, z, 0.55 - i * 0.045, 4, i % 2 ? '#e9e9e6' : '#c0281e', 6, 0.55 - (i + 1) * 0.045);
      for (const y of [30, 33]) for (const a of [0, 2.1, 4.2]) g.box(x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6, 0.35, 1.8, 0.2, '#e9e9e6', -a);
      k.solid.push([x, z, 0.7, 36]); }
    // ---- on the sand: boats, thatched bamboo platforms with flags, bins
    const boat = (u: number, n: number, col: string, hood: boolean): void => {
      const [x, z] = W(u, n);
      g.sphere(x, S + 0.32, z, 1, col, 3.1, 0.5, 0.95).sphere(x, S + 0.52, z, 1, '#6b4a30', 2.75, 0.22, 0.74).box(x, S + 0.6, z, 0.25, 0.08, 1.4, '#8a6a48').box(x - 1.4, S + 0.6, z, 0.25, 0.08, 1.1, '#8a6a48').box(x + 1.4, S + 0.6, z, 0.25, 0.08, 1.1, '#8a6a48');
      if (hood) { for (const [dx, dz] of [[-1.5, -0.6], [1.5, -0.6], [1.5, 0.6], [-1.5, 0.6]]) g.cyl(x + dx, S + 0.5, z + dz, 0.03, 1.5, '#c9a86a', 4); g.box(x, S + 2.04, z, 3.5, 0.08, 1.6, '#cdbf9c'); }
      k.solid.push([x - 1.5, z, 1, 1], [x + 1.5, z, 1, 1]);
    };
    boat(-52, 30, '#9b3a2a', false); boat(-30, 36, '#2f5f8a', true); boat(-8, 41, '#7a5a3a', false); boat(14, 38, '#a8342a', true); boat(40, 33, '#3a6a4a', false); boat(58, 22, '#7a5a3a', false); boat(-20, 18, '#5a4634', false);
    for (const [u, n, fc] of [[-36, 13, '#e8862a'], [-6, 15, '#c8281e'], [22, 13, '#e8862a'], [48, 12, '#f2c41c']] as [number, number, string][]) {
      const [x, z] = W(u, n);
      g.box(x, S + 0.52, z, 2.8, 0.1, 2, '#c9a86a', RY).box(x, S + 2.2, z, 3.4, 0.2, 2.6, '#b89a5c', RY).box(x, S + 2.34, z, 3.0, 0.14, 2.2, '#a88a4c', RY);
      for (const [du, dn] of [[-1.3, -0.9], [1.3, -0.9], [1.3, 0.9], [-1.3, 0.9]]) { const [px, pz] = W(u + du, n + dn); g.cyl(px, S, pz, 0.04, 2.2, '#c9a86a', 4); }
      const [fx, fz] = W(u + 1.8, n + 1.3); g.cyl(fx, S, fz, 0.03, 4.6, '#c9b68a', 4).box(fx + 0.55, S + 4.2, fz, 1.1, 0.7, 0.02, fc, RY);
      k.solid.push([x, z, 1.6, 1.2]);
    }
    for (const [u, col] of [[-16, '#2a62b8'], [-14.8, '#2f9a4e'], [36, '#2a62b8'], [37.2, '#2f9a4e']] as [number, string][]) { const [x, z] = W(u, -8.4); g.cyl(x, TOP, z, 0.3, 0.95, col, 8, 0.36); k.solid.push([x, z, 0.4, TOP + 1]); }
    k.finish();
  }
}
