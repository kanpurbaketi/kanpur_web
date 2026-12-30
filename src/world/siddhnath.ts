import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Baba Siddhnath Mandir at Jajmau (the sixtieth of Kanpur's places built from references, 2026-12-30), the old
 Shiva temple on the Ganga's bank that the city calls its second Kashi. OpenStreetMap has nothing of it and
 no coordinates were found; it is set by estimate on the river's south bank in the Jajmau part, about 150 m
 downstream of the dargah, where a lane of the map comes down toward the water, with every house that reaches
 onto its ground taken out. The arrangement and sizes are my own. The look is from frames of two visitors'
 videos (YouTube ids cyX-f3ncsUE, YVy2G5P3KKs):

   the temple     a pale sanctum under a tall white ribbed dome with a gilt finial and red flags, a white
                  canopy of three vaulted arches hung with lamps before the door, a marble floor with red
                  bands and the gilt Nandi on a red plinth, pink rooms with small white spires either side
   the river side a railed terrace over the Ganga, an open hall on yellow pillars, a round chhatri under a
                  red dome with a gilt figure, a red six-sided kiosk on white pillars, solar lamps
   the way in     a lane of stalls under blue and yellow sheets, an arched gate over it with the temple's name
*/

const AREA = 'shuklaganj_20';
const O: P2 = [-283.4, 392.1], U: P2 = [0.58, 0.815], N: P2 = [-0.815, 0.58];        // u down the river along the bank, v inland from the water's edge
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const HU = 24, V1 = 50, LV = 110, SB: [number, number, number, number] = [-6, 6, 18, 30], H = 6.4;
const SIDE: [number, number, number, number, number][] = [[-22, -10, 17, 31, 4.6], [10, 22, 18, 30, 4.2]];
export const SIDDHNATH: Building[] = [];
let ON = false;

/** before the city is built: every house that reaches onto the temple's ground or its lane taken out, the sanctum and side rooms kept for collision, trees planted */
export function prepareSiddhnath(map: MapData): void {
  SIDDHNATH.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1]; return (Math.abs(u) < HU + 2 && v > -6 && v < V1 + 1) || (Math.abs(u) < 8 && v >= V1 && v < LV); };
  map.buildings = map.buildings.filter((b) => !b.pts.some((p) => inZone(p[0], p[1])));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  const mk = (b: number[], h: number): void => { SIDDHNATH.push({ pts: [W(b[0], b[2]), W(b[1], b[2]), W(b[1], b[3]), W(b[0], b[3])], h, name: '', kind: 'yes' } as unknown as Building); };
  mk(SB, H); for (const s of SIDE) mk(s, s[4]);
  map.furniture.push({ t: 'tree', p: W(-21, 42), src: 'siddhnath' }, { t: 'tree', p: W(20, 40), src: 'siddhnath' }, { t: 'tree', p: W(-13, 78), src: 'siddhnath' });
  clearQuad(W(-HU, 0), W(HU, 0), W(-HU, V1), 6); clearQuad(W(-6, V1), W(6, V1), W(-6, LV), 4);
}

export class Siddhnath {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): Siddhnath | null { return map.area === AREA && ON ? new Siddhnath() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), WHITE = '#f3f0e8', PINK = '#e59a8c', RED = '#b3261e', GILT = '#d9a92e', YEL = '#efe08a', STEEL = '#c9ccd0';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const IN: P2 = [N[0], N[1]], UP: P2 = [U[0], U[1]], UM: P2 = [-U[0], -U[1]];
    const flag = (u: number, v: number, y0: number, h: number): void => { const [x, z] = W(u, v); g.cyl(x, y0, z, 0.04, h, '#8a8478', 5); const [fx, fz] = W(u + 0.6, v); g.box(fx, y0 + h - 0.4, fz, 1.2, 0.75, 0.03, '#d6281e', ry); };
    // ---- the ground: pale paving on the terrace, marble with red bands in the court
    { mb.polygon([W(-HU, -1), W(HU, -1), W(HU, 14), W(-HU, 14)], 0.05, C('#cfc6b4')); mb.polygon([W(-HU, 14), W(HU, 14), W(HU, V1), W(-HU, V1)], 0.05, C('#ece8de'));
      for (const [u0, u1, v0, v1] of [[-9, 9, 30.5, 42], [-9, 9, 43, 49.5]] as number[][]) { mb.polygon([W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], 0.058, C('#a3322a')); mb.polygon([W(u0 + 0.35, v0 + 0.35), W(u1 - 0.35, v0 + 0.35), W(u1 - 0.35, v1 - 0.35), W(u0 + 0.35, v1 - 0.35)], 0.066, C('#f6f3ea')); }
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const u = -7.5 + i * 3, v = 32.5 + j * 3.6; mb.polygon([W(u - 0.3, v - 0.3), W(u + 0.3, v - 0.3), W(u + 0.3, v + 0.3), W(u - 0.3, v + 0.3)], 0.072, C('#2a2a2c')); } }
    // ---- the sanctum under the white ribbed dome, the gilt finial and red flags
    { const um = 0, vm = (SB[2] + SB[3]) / 2, su = SB[1] - SB[0], sv = SB[3] - SB[2];
      box(um, H / 2, vm, su, H, sv, '#e6e2d8'); box(um, H + 0.2, vm, su + 0.6, 0.4, sv + 0.6, WHITE);
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 546; const c = cv.getContext('2d')!; c.fillStyle = '#dcd9d2'; c.fillRect(0, 0, 1024, 546);
      for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(120,120,128,${0.12 + (i % 5) * 0.05})`; c.lineWidth = 2 + (i % 3); c.beginPath(); c.moveTo(-40 + i * 44, 0); c.bezierCurveTo(60 + i * 40, 180, -80 + i * 46, 360, 30 + i * 42, 546); c.stroke(); }
      c.fillStyle = '#8a8f98'; c.fillRect(352, 120, 320, 426); c.fillStyle = '#5f646c'; c.fillRect(384, 152, 256, 394); c.fillStyle = '#b89a3a'; c.fillRect(408, 176, 208, 370); c.fillStyle = '#1f1a16'; c.fillRect(424, 192, 176, 354);
      c.fillStyle = '#e9a53a'; c.beginPath(); c.arc(512, 450, 46, Math.PI, 0); c.fill(); c.fillRect(466, 450, 92, 96); c.fillStyle = '#f2d24a'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(436 + i * 19, 200 + Math.sin((i / 8) * Math.PI) * 26, 7, 0, 7); c.fill(); }
      c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, 1024, 40); c.fillStyle = RED; c.textAlign = 'center'; c.font = 'bold 44px sans-serif'; c.fillText('॥ ॐ नमः शिवाय ॥', 512, 96);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(um, H / 2, SB[3] + 0.04, su, H, t, IN, 0.07);
      const [x, z] = W(um, vm), yc = H + 3.6, a = 4.7, b = 6.2;
      g.cyl(x, H + 0.4, z, 5.2, 0.5, WHITE, 16); for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2; g.sphere(x + Math.cos(an) * 4.9, H + 1.1, z + Math.sin(an) * 4.9, 0.85, '#f8f6f0', 1, 1.25, 1); }
      g.sphere(x, yc, z, a, WHITE, 1, b / a, 1);
      for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2 + 0.2, cs = Math.cos(an), sn = Math.sin(an); let prev: [number, number, number] | null = null; for (let s = 0; s <= 7; s++) { const tt = -0.38 + (s / 7) * 1.86, r = a * Math.cos(tt) * 1.012 + 0.02, p: [number, number, number] = [x + cs * r, yc + b * Math.sin(tt), z + sn * r]; if (prev) k.rod(prev, p, '#b9bcc2', 0.07); prev = p; } }
      g.cyl(x, yc + b - 0.25, z, 1.15, 0.35, '#e3ded2', 12); g.sphere(x, yc + b + 0.5, z, 0.55, GILT, 1, 1, 1); g.sphere(x, yc + b + 1.2, z, 0.34, GILT, 1, 1.2, 1); g.cyl(x, yc + b + 1.5, z, 0.09, 1.3, GILT, 6, 0.01);
      flag(0.3, vm, yc + b + 1.2, 2.6); flag(-5, SB[3] - 0.6, H + 0.4, 5.2); flag(5, SB[3] - 0.6, H + 0.4, 4.6); flag(5, SB[2] + 0.6, H + 0.4, 5); flag(-5, SB[2] + 0.6, H + 0.4, 4.4);
      if (NIGHT) { k.bulbs.add(x, H + 8, z, '#dfe8ff', -1, 20); const [lx, lz] = W(0, 36); k.bulbs.add(lx, 3.6, lz, '#ffe2b0', -1, 16); } }
    // ---- the canopy of three vaulted arches before the door, the gilt Nandi, bells
    { for (const du of [-9, -3, 3, 9]) for (const dv of [30.6, 41.8]) { const [x, z] = W(du, dv); g.box(x, 2.2, z, 0.5, 4.4, 0.5, WHITE, ry); k.solid.push([x, z, 0.4, 4.4]); }
      box(0, 5.6, 36.2, 19, 0.3, 12, WHITE); for (const du of [-6, 0, 6]) { const [x, z] = W(du, 36.2); g.sphere(x, 5.5, z, 3.1, '#f8f6f0', 1, 0.42, 1.9); }
      const cv = document.createElement('canvas'); cv.width = 1536; cv.height = 256; const c = cv.getContext('2d')!; c.clearRect(0, 0, 1536, 256); c.fillStyle = '#f6f3ea'; c.fillRect(0, 0, 1536, 256); c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 3; i++) { const x = 256 + i * 512; c.beginPath(); c.moveTo(x - 220, 256); c.quadraticCurveTo(x - 220, 40, x, 40); c.quadraticCurveTo(x + 220, 40, x + 220, 256); c.closePath(); c.fill(); }
      c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 3; i++) { const x = 256 + i * 512; c.strokeStyle = '#d9c9a0'; c.lineWidth = 8; c.beginPath(); c.moveTo(x - 220, 256); c.quadraticCurveTo(x - 220, 40, x, 40); c.quadraticCurveTo(x + 220, 40, x + 220, 256); c.stroke(); c.fillStyle = '#ffe9a8'; for (let s = 0; s <= 10; s++) { const tt = s / 10, px = x - 236 + tt * 472, py = 250 - Math.sin(tt * Math.PI) * 226; c.beginPath(); c.arc(px, Math.max(14, py), 7, 0, 7); c.fill(); } }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; plane(0, 4.4, 41.9, 18.5, 2.4, t, IN, 0.16, true);
      box(0, 0.2, 38, 2.6, 0.4, 1.7, '#a3322a'); const [nx, nz] = W(0, 38.1); g.sphere(nx, 1.0, nz, 0.62, GILT, 1.0, 0.95, 1.6); const [hx, hz] = W(0, 37.2); g.sphere(hx, 1.45, hz, 0.36, GILT, 1, 1, 1.1); const [mx, mz] = W(0, 38.5); g.sphere(mx, 1.55, mz, 0.3, GILT, 1, 0.9, 1); for (const du of [-0.22, 0.22]) { const [x, z] = W(du, 37.25); g.cyl(x, 1.7, z, 0.05, 0.3, GILT, 5, 0.01); } k.solid.push([nx, nz, 1.3, 1.6]);
      for (let i = 0; i < 7; i++) { const [x, z] = W(-3 + i, 31.2); g.cyl(x, 4.5, z, 0.14, 0.26, '#c79a3a', 8, 0.05); g.cyl(x, 4.76, z, 0.012, 0.7, '#55504a', 4); } }
    // ---- the pink rooms either side with their small white spires
    { const cv = document.createElement('canvas'); cv.width = 768; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = PINK; c.fillRect(0, 0, 768, 256); c.fillStyle = '#f4d9d0'; c.fillRect(0, 0, 768, 18); c.fillStyle = '#b86a5c'; c.fillRect(0, 228, 768, 28);
      for (let i = 0; i < 3; i++) { const x = 128 + i * 256; c.fillStyle = '#f4d9d0'; c.fillRect(x - 54, 62, 108, 166); c.fillStyle = i === 1 ? '#3a2a22' : '#5a6a72'; c.beginPath(); c.moveTo(x - 44, 228 - (i === 1 ? 0 : 50)); c.lineTo(x - 44, 110); c.quadraticCurveTo(x, 60, x + 44, 110); c.lineTo(x + 44, 228 - (i === 1 ? 0 : 50)); c.closePath(); c.fill(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      for (const [u0, u1, v0, v1, h] of SIDE) { const um = (u0 + u1) / 2, vm = (v0 + v1) / 2; box(um, h / 2, vm, u1 - u0, h, v1 - v0, PINK); box(um, h + 0.12, vm, u1 - u0 + 0.4, 0.24, v1 - v0 + 0.4, '#f4d9d0'); plane(um, h / 2, v1 + 0.04, u1 - u0, h, t, IN, 0.06); plane(um, h / 2, v0 - 0.04, u1 - u0, h, t, [-N[0], -N[1]], 0.06);
        plane(um < 0 ? u1 + 0.04 : u0 - 0.04, h / 2, vm, v1 - v0, h, t, um < 0 ? UP : UM, 0.06);
        for (const dv of [-3.5, 3.5]) { const [x, z] = W(um, vm + dv); g.cyl(x, h + 0.24, z, 1.1, 0.5, WHITE, 8); g.cyl(x, h + 0.74, z, 1.0, 2.2, WHITE, 8, 0.25); g.sphere(x, h + 3.05, z, 0.22, GILT, 1, 1.3, 1); } flag(um, vm, h + 0.24, 3.4); } }
    // ---- the river side: the railed terrace, the open hall on yellow pillars, the chhatri, the red kiosk
    { k.rail([W(-HU, -0.6), W(HU, -0.6)], 1.1, STEEL); box(0, 0.3, -1.0, HU * 2, 0.6, 0.4, PINK); k.rings.push({ ring: [W(-HU, -0.8), W(HU, -0.8)], h: 1.2, thin: true });
      for (const du of [-9, -3, 3, 9]) for (const dv of [2.5, 11]) { const [x, z] = W(du, dv); g.box(x, 1.9, z, 0.55, 3.8, 0.55, YEL, ry); k.solid.push([x, z, 0.4, 3.8]); } box(0, 3.95, 6.75, 19.6, 0.3, 10, YEL); box(0, 4.2, 6.75, 20, 0.22, 10.4, '#c2463a'); mb.polygon([W(-9.6, 1.8), W(9.6, 1.8), W(9.6, 11.7), W(-9.6, 11.7)], 0.07, C('#d9d2c2'));
      box(-6, 0.25, 6.5, 5, 0.5, 3.4, '#a3322a'); { const [x, z] = W(-6, 6.5); k.solid.push([x, z, 2.4, 0.5]); }
      { const [x, z] = W(-18, 6); g.cyl(x, 0, z, 3.3, 0.5, '#d9a79c', 16); for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2; g.cyl(x + Math.cos(an) * 2.5, 0.5, z + Math.sin(an) * 2.5, 0.16, 3.6, WHITE, 8); } g.cyl(x, 4.1, z, 3.0, 0.35, WHITE, 16); g.cyl(x, 4.45, z, 2.9, 0.3, '#c2463a', 16, 2.2); g.sphere(x, 4.75, z, 2.2, '#c2463a', 1, 0.6, 1); g.cyl(x, 5.9, z, 0.3, 0.3, '#c2463a', 8); g.cyl(x, 6.2, z, 0.1, 0.8, '#c2463a', 6, 0.01);
        g.cyl(x, 0.5, z, 0.6, 0.7, '#e6e2d8', 8); g.cyl(x, 1.2, z, 0.2, 1.3, GILT, 8, 0.16); g.sphere(x, 2.7, z, 0.2, GILT, 1, 1.1, 1); k.solid.push([x, z, 3.2, 0.5]); if (NIGHT) k.bulbs.add(x, 3.4, z, '#ffd9a0', -1, 9); }
      { const [x, z] = W(18.5, 6); g.cyl(x, 0, z, 2.6, 0.4, '#d9a79c', 6); for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2 + 0.52; g.cyl(x + Math.cos(an) * 2.1, 0.4, z + Math.sin(an) * 2.1, 0.17, 2.6, WHITE, 8); g.sphere(x + Math.cos(an + 0.52) * 1.82, 3.05, z + Math.sin(an + 0.52) * 1.82, 1.05, '#b3362c', 1, 0.5, 1); } g.cyl(x, 3.0, z, 2.5, 0.9, '#b3362c', 6); g.cyl(x, 3.9, z, 2.7, 0.14, '#8f2a22', 6); g.cyl(x, 4.04, z, 2.5, 1.5, '#b3362c', 6, 0.5); g.cyl(x, 5.54, z, 0.5, 0.5, '#b3362c', 6, 0.05); k.solid.push([x, z, 2.5, 0.4]); }
      for (const du of [-13, 13, -22.5, 22.5]) { const [x, z] = W(du, 0.6); k.solarLamp(x, z, ry); } for (let i = 0; i < 7; i++) flag(-21 + i * 7, -0.5, 0, 3.6 + (i % 2) * 0.6); }
    // ---- the pink walls down both sides of the ground
    { for (const s of [-1, 1]) { box(s * HU, 1.3, 32, 0.3, 2.6, 36, PINK); box(s * HU, 2.68, 32, 0.4, 0.16, 36, '#f4d9d0'); k.rings.push({ ring: [W(s * HU, 14), W(s * HU, V1)], h: 2.6, thin: true }); }
      for (const s of [-1, 1]) { box(s * 15.5, 1.3, V1, 17, 2.6, 0.3, PINK); box(s * 15.5, 2.68, V1, 17, 0.16, 0.4, '#f4d9d0'); k.rings.push({ ring: [W(s * 7, V1), W(s * HU, V1)], h: 2.6, thin: true }); } }
    // ---- the way in: the lane of stalls under blue and yellow sheets, the arched gate with the temple's name
    { mb.polygon([W(-4, V1), W(4, V1), W(4, LV), W(-4, LV)], 0.055, C('#8f8a80'));
      const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128; const c = sc.getContext('2d')!; c.fillStyle = '#7a5a3a'; c.fillRect(0, 0, 512, 128); const cols = ['#e2532a', '#f2c22a', '#d6287a', '#2e9d5f', '#f4f1e8', '#7a3fa0', '#2f7fc4']; for (let i = 0; i < 60; i++) { c.fillStyle = cols[(i * 5) % 7]; c.beginPath(); c.arc(18 + (i % 15) * 34, 18 + Math.floor(i / 15) * 31, 13, 0, 7); c.fill(); }
      const goods = new THREE.CanvasTexture(sc); goods.colorSpace = THREE.SRGBColorSpace;
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const u = s * 5.6, v = 56 + i * 8.6 + (s > 0 ? 2 : 0); if (v > 90 && v < 99) continue; box(u, 0.42, v, 2.2, 0.84, 3.6, '#8a6a48'); const top = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.0), bannerMat(goods, NIGHT ? 0.5 : 0.1)), [x, z] = W(u, v); top.rotation.set(-Math.PI / 2, 0, ry + Math.PI / 2); top.position.set(x, 0.86, z); this.group.add(top);
        const col = ['#2f7fc4', '#f2c22a', '#2f7fc4', '#d9d2c2', '#2f7fc4'][(i + (s > 0 ? 1 : 0)) % 5]; for (const a of [-1.3, 1.3]) for (const b2 of [-1.9, 1.9]) { const [px, pz] = W(u + a, v + b2); g.cyl(px, 0, pz, 0.035, a * s < 0 ? 2.3 : 2.9, '#9a8a6a', 5); }
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.4), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })); sheet.rotation.order = 'YXZ'; sheet.rotation.y = ry + Math.PI / 2; sheet.rotation.x = -Math.PI / 2 + s * 0.2; const [sx, sz] = W(u - s * 0.2, v); sheet.position.set(sx, 2.62, sz); this.group.add(sheet); k.solid.push([x, z, 1.5, 2]);
        if (NIGHT && i % 2 === 0) k.bulbs.add(x, 2.2, z, '#ffd9a0', -1, 7); }
      const gv = 94; for (const s of [-1, 1]) { box(s * 4.3, 3.2, gv, 1.1, 6.4, 1.1, '#c96a52'); box(s * 4.3, 6.55, gv, 1.4, 0.3, 1.4, '#f4d9d0'); const [x, z] = W(s * 4.3, gv); k.solid.push([x, z, 0.8, 6]); g.sphere(x, 7.0, z, 0.36, WHITE, 1, 1.2, 1); }
      const ac = document.createElement('canvas'); ac.width = 1024; ac.height = 420; const a2 = ac.getContext('2d')!; a2.clearRect(0, 0, 1024, 420); a2.fillStyle = '#c96a52'; a2.beginPath(); a2.moveTo(0, 420); a2.lineTo(0, 150); a2.quadraticCurveTo(512, -90, 1024, 150); a2.lineTo(1024, 420); a2.lineTo(930, 420); a2.quadraticCurveTo(512, 120, 94, 420); a2.closePath(); a2.fill();
      a2.fillStyle = '#f6e27a'; a2.textAlign = 'center'; a2.font = 'bold 70px sans-serif'; a2.fillText('बाबा सिद्धनाथ मन्दिर', 512, 150); a2.fillStyle = '#ffffff'; a2.font = 'bold 34px sans-serif'; a2.fillText('जाजमऊ · द्वितीय काशी', 512, 204);
      const at = new THREE.CanvasTexture(ac); at.colorSpace = THREE.SRGBColorSpace; at.anisotropy = 8; plane(0, 5.6, gv + 0.2, 8.6, 3.5, at, IN, 0.1, true); plane(0, 5.6, gv - 0.2, 8.6, 3.5, at, [-N[0], -N[1]], 0.1, true);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const [x, z] = W(s * 3.6, 100 + i * 3 - (i > 1 ? 14 : 0)); g.cyl(x, 0, z, 0.05, 3.6, '#3a3a3e', 6); g.sphere(x, 3.8, z, 0.34, '#2f7fc4', 1, 1, 0.3); if (NIGHT) k.bulbs.add(x, 3.8, z, '#bfe0ff', -1, 5); }
      plane(-7.2, 2.6, LV - 4, 4.4, 1.3, banner(1152, 340, '#8a1f1a', '#f2d24a', [{ text: 'बाबा सिद्धनाथ मन्दिर', size: 130, color: '#f6e27a', y: 150 }, { text: 'BABA SIDDHNATH MANDIR · JAJMAU', size: 54, color: '#ffffff', y: 270 }]), IN, 0.1); for (const du of [-9.2, -5.2]) { const [x, z] = W(du, LV - 4.05); g.cyl(x, 0, z, 0.06, 3.3, '#55504a', 6); } }
    // ---- lamps and a flower stall in the court
    { for (const [u, v] of [[-14, 44], [14, 44], [-20, 14.5], [20, 14.5]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 4.2); }
      for (const u of [-13, 13]) { box(u, 0.45, 46.5, 3.4, 0.9, 1.6, '#8a6a48'); box(u, 0.98, 46.5, 3.0, 0.14, 1.3, u < 0 ? '#f2762a' : '#d6287a'); box(u, 2.5, 46.5, 4, 0.08, 2.4, '#f2c22a'); for (const a of [-1.8, 1.8]) for (const b2 of [-1, 1]) { const [x, z] = W(u + a, 46.5 + b2); g.cyl(x, 0, z, 0.035, 2.5, '#9a8a6a', 5); } const [x, z] = W(u, 46.5); k.solid.push([x, z, 1.6, 2]); } }
    k.finish();
  }
}
