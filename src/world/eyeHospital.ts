import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Dr. Jawahar Lal Rohatgi Smarak Netra Chikitsalaya (the sixty-eighth of Kanpur's places built from
 references, 2026-12-31), the old charitable eye hospital beside the flyover, in the Swaroop Nagar part.
 OpenStreetMap has the hospital's point, the great footprint of its building and the drive along its long
 front; the building is kept on that footprint, and the forecourt between the front and the drive, the
 gate board over the drive and the garden across the drive are my own arrangement. The look is from frames
 of three visitors' and the hospital's own videos (YouTube ids tqapVpB3p08, JOaClN8l-yU, HkDYb5obnzg):

   the building   two floors in cream with bands of windows in grids, a green tin awning over every upper
                  window, a porch over glass doors, a blue hoarding with the hospital's name on a steel
                  frame on the roof
   the forecourt  bare concrete with parked cars and motorcycles, a blue board on two poles over the way in
   the garden     a lawn inside clipped hedges with a row of royal palms, flower beds and benches
*/

const AREA = 'kanpur_grid_n0_w1';
const H = 7.6;
const O: P2 = [10.9, 52.95], U: P2 = [0.766, 0.643], N: P2 = [0.643, -0.766];      // the middle of the long front, along it, out from it to the drive
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
export const EYE_HOSPITAL: Building[] = [];
let ON = false;

/** before the city is built: the hospital's own footprint taken from the map and kept, the forecourt and garden cleared, trees planted */
export function prepareEyeHospital(map: MapData): void {
  EYE_HOSPITAL.length = 0; ON = false;
  if (map.area !== AREA) return;
  const cen = (b: Building): P2 => [b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length];
  const big = map.buildings.find((b) => { const c = cen(b); return b.pts.length >= 16 && Math.hypot(c[0] - 9, c[1] - 89) < 12; });
  if (!big) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const u = (x - O[0]) * U[0] + (z - O[1]) * U[1], v = (x - O[0]) * N[0] + (z - O[1]) * N[1]; return u > -58 && u < 45 && v > 0.3 && v < 43; };
  map.buildings = map.buildings.filter((b) => { if (b === big) return false; const c = cen(b); return !inZone(c[0], c[1]); });
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  EYE_HOSPITAL.push({ pts: big.pts, h: H, name: '', kind: 'yes' } as unknown as Building);
  for (const p of [W(-25, 37.5), W(-2, 38.5), W(19, 37.5), W(-36, 22), W(30, 24)]) map.furniture.push({ t: 'tree', p, src: 'eye' });
  clearQuad(W(-56, 0), W(43, 0), W(-56, 42), 3);
}

export class EyeHospital {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): EyeHospital | null { return map.area === AREA && ON ? new EyeHospital() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, CREAM = '#ece5cf', GREEN = '#2f8a5a', BLUE = '#1e78c8';
    this.group = k.group;
    const ry = -Math.atan2(U[1], U[0]), NU: P2 = [-U[0], -U[1]];
    const plane = (x: number, y: number, z: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06): void => { const mat = bannerMat(t, NIGHT ? 0.45 : glow); mat.side = THREE.FrontSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const car = (u: number, v: number, col: string): void => { box(u, 0.75, v, 4.2, 0.9, 1.8, col); box(u - 0.2, 1.45, v, 2.2, 0.6, 1.6, '#2a2e34'); for (const a of [-1.3, 1.3]) for (const b of [-0.8, 0.8]) { const [x, z] = W(u + a, v + b); g.sphere(x, 0.32, z, 0.32, '#151517', 0.6, 1, 0.6); } const [x, z] = W(u, v); k.solid.push([x, z, 1.9, 1.5]); };
    // ---- the building on its own footprint: cream, bands of windows in grids, a green awning over every upper window
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const c = cv.getContext('2d')!; c.fillStyle = CREAM; c.fillRect(0, 0, 256, 512);
      c.fillStyle = '#d9d1b8'; c.fillRect(0, 0, 256, 14); c.fillRect(0, 248, 256, 8); c.fillStyle = '#bfb79f'; c.fillRect(0, 484, 256, 28);
      for (let f = 0; f < 2; f++) { const y = 60 + f * 244; c.fillStyle = '#f6f3ea'; c.fillRect(28, y, 200, 118); c.fillStyle = NIGHT && f === 1 ? '#ffe7a6' : '#3d4a52'; c.fillRect(34, y + 6, 188, 106); c.fillStyle = '#f6f3ea'; for (const x of [80, 126, 172]) c.fillRect(x, y + 6, 4, 106); c.fillRect(34, y + 40, 188, 4);
        if (f === 0) { c.fillStyle = GREEN; c.beginPath(); c.moveTo(40, y - 22); c.lineTo(216, y - 22); c.lineTo(236, y + 4); c.lineTo(20, y + 4); c.closePath(); c.fill(); c.fillStyle = '#226a44'; c.fillRect(20, y + 2, 216, 5); } }
      const base = new THREE.CanvasTexture(cv); base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 8;
      const mats = new Map<number, THREE.Material>(); const mat = (n: number): THREE.Material => { let m = mats.get(n); if (!m) { const t = base.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); t.needsUpdate = true; m = bannerMat(t, NIGHT ? 0.3 : 0.06); mats.set(n, m); } return m; };
      for (const b of EYE_HOSPITAL) { const p = b.pts as P2[], sgn = Math.sign(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) || 1;
        for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.4) continue; const nx = ((q[1] - a[1]) / l) * sgn, nz = (-(q[0] - a[0]) / l) * sgn, m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), mat(Math.max(1, Math.round(l / 4)))); m.position.set((a[0] + q[0]) / 2 + nx * 0.03, H / 2, (a[1] + q[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); }
        mb.polygon(p, H, C('#cfc9ba')); mb.slab([...p, p[0]], 0.3, H, H + 0.7, C(CREAM)); } }
    // ---- the porch: the canopy on two pillars, the name on its front, the glass doors, the steps, small boards
    { box(0, 3.5, 2.7, 9.4, 0.3, 5.4, '#dcd5bf'); box(0, 4.15, 5.3, 9.4, 1.0, 0.2, '#f6f3ea');
      { const [x, z] = W(0, 5.42); plane(x, 4.15, z, 9.2, 0.9, banner(1840, 180, '#f6f3ea', BLUE, [{ text: 'डॉ. जवाहरलाल रोहतगी स्मारक नेत्र चिकित्सालय', size: 84, color: '#1d4f9a', y: 118 }]), N, 0.12); }
      for (const s of [-4.3, 4.3]) { box(s, 1.68, 5.0, 0.5, 3.36, 0.5, CREAM); const [x, z] = W(s, 5.0); k.solid.push([x, z, 0.4, 3.4]); }
      { const [x, z] = W(0, 0.08); plane(x, 1.55, z, 5.6, 3.1, banner(560, 310, '#20272c', '#f6f3ea', []), N, 0.08); }
      for (const s of [-1, 1]) { const [x, z] = W(s * 4.0, 0.08); plane(x, 2.2, z, 1.7, 1.2, banner(425, 300, s < 0 ? '#1f7a3f' : '#1d4f9a', '#ffffff', [{ text: s < 0 ? 'नेत्र पंजीकरण' : 'ओ.पी.डी.', size: 66, color: '#ffffff', y: 120 }, { text: s < 0 ? 'काउंटर 1 – 4' : 'प्रथम तल', size: 48, color: '#ffe9a0', y: 220 }]), N, 0.1); }
      for (let i = 0; i < 3; i++) box(0, 0.06 + (2 - i) * 0.07, 5.8 + i * 0.35, 9.4, 0.14 + (2 - i) * 0.14, 0.35, '#b9b4a8');
      for (const s of [-1.6, 1.6]) { const a = W(s, 5.6), b = W(s, 6.7); k.rod([a[0], 0.95, a[1]], [b[0], 0.7, b[1]], '#aab2b8', 0.03); k.rod([b[0], 0, b[1]], [b[0], 0.7, b[1]], '#aab2b8', 0.03); }
      if (NIGHT) { const [x, z] = W(0, 3); k.bulbs.add(x, 3.1, z, '#fff0d0', -1, 14); } }
    // ---- the roof: the blue hoarding with the name on a steel frame, a smaller board beside it
    { for (const s of [-4.6, -1.5, 1.5, 4.6]) { const [x, z] = W(s, -2.3); g.cyl(x, H, z, 0.07, 4.9, '#7b858c', 6); const b = W(s, -4.2); k.rod([x, H + 3.6, z], [b[0], H, b[1]], '#7b858c', 0.04); }
      box(0, H + 3.2, -2.2, 9.8, 3.3, 0.08, '#3d4852');
      { const [x, z] = W(0, -2.13); plane(x, H + 3.2, z, 9.6, 3.1, banner(1920, 620, BLUE, '#ffffff', [{ text: 'Dr. Jawahar Lal Rohatgi', size: 150, color: '#ffffff', y: 220 }, { text: 'Smarak Netra Chikitsalaya', size: 150, color: '#ffffff', y: 400 }, { text: 'KANPUR', size: 76, color: '#ffe9a0', y: 540 }]), N, 0.14); }
      for (const s of [-13.4, -10.6]) { const [x, z] = W(s, -2.3); g.cyl(x, H, z, 0.06, 4.0, '#7b858c', 6); }
      box(-12, H + 2.6, -2.2, 3.6, 2.8, 0.08, '#3d4852');
      { const [x, z] = W(-12, -2.13); plane(x, H + 2.6, z, 3.4, 2.6, banner(680, 520, '#f6f3ea', BLUE, [{ text: 'जे.एल. रोहतगी', size: 96, color: '#1d4f9a', y: 190 }, { text: 'हॉस्पिटल', size: 96, color: '#1d4f9a', y: 320 }, { text: 'नेत्र · सामान्य चिकित्सा', size: 50, color: '#1f7a3f', y: 430 }]), N, 0.12); } }
    // ---- the forecourt: bare concrete, parked cars, a row of motorcycles by the wall, benches, lamps
    { mb.polygon([W(-50, 0.05), W(41, 0.05), W(41, 11.3), W(-50, 8.7)], 0.05, C('#b3afa3'));
      ['#f4f3ee', '#3a3a3e', '#d9d9de', '#8a1f1f', '#f4f3ee'].forEach((col, i) => car(9.5 + i * 5.6, 7.4, col)); car(-12, 6.6, '#20242a'); car(-18, 6.6, '#f4f3ee');
      for (let i = 0; i < 9; i++) { const u = -24 - i * 1.3; box(u, 0.55, 1.5, 0.35, 0.5, 1.5, ['#1c1c1e', '#8a1f1f', '#2a4a8a', '#5a5a5e'][i % 4]); box(u, 0.95, 1.7, 0.3, 0.14, 0.7, '#1c1c1e'); for (const dv of [-0.6, 0.6]) { const [x, z] = W(u, 1.5 + dv); g.sphere(x, 0.3, z, 0.3, '#151517', 0.5, 1, 0.5); } }
      for (const u of [7.5, 15, 22]) { const [x, z] = W(u, 1.0); k.bench(x, z, ry); }
      for (const [u, v] of [[-36, 7.2], [-7.5, 8.2], [24, 10.6], [38, 3]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 4.4); } }
    // ---- the way in: a blue board with the name on two poles over the drive, teal gate leaves standing open, the guard's cabin
    { const GU = -54, V0 = 7.7, V1 = 13.9, VM = (V0 + V1) / 2;
      for (const v of [V0, V1]) { const [x, z] = W(GU, v); g.cyl(x, 0, z, 0.11, 6.2, '#8d969c', 8); k.solid.push([x, z, 0.3, 6.2]); if (NIGHT) k.bulbs.add(x, 4.2, z, '#fff0d0', -1, 7); }
      box(GU, 5.3, VM, 0.08, 1.7, V1 - V0 + 0.6, '#3d4852');
      const bt = banner(1360, 340, BLUE, '#ffffff', [{ text: 'डॉ. जवाहरलाल रोहतगी स्मारक नेत्र चिकित्सालय', size: 62, color: '#ffffff', y: 130 }, { text: 'Dr. Jawaharlal Rohatgi Smarak Netra Chikitsalaya', size: 50, color: '#ffffff', y: 220 }, { text: 'कानपुर', size: 44, color: '#ffe9a0', y: 296 }]);
      { const a = W(GU - 0.07, VM), b = W(GU + 0.07, VM); plane(a[0], 5.3, a[1], V1 - V0 + 0.4, 1.55, bt, NU, 0.14); plane(b[0], 5.3, b[1], V1 - V0 + 0.4, 1.55, bt, U, 0.1); }
      for (const v of [V0, V1]) { box(GU + 1.5, 1.0, v, 2.8, 1.8, 0.07, '#2a8f96'); box(GU + 1.5, 1.95, v, 2.8, 0.1, 0.1, '#1f6d73'); }
      box(GU + 5, 1.2, 4.6, 2.2, 2.4, 2.2, '#e4ddc8'); box(GU + 5, 2.5, 4.6, 2.7, 0.14, 2.7, GREEN); box(GU + 5, 1.5, 5.72, 1.0, 0.8, 0.04, '#3d4a52'); { const [x, z] = W(GU + 5, 4.6); k.solid.push([x, z, 1.4, 2.5]); } }
    // ---- the garden across the drive: a lawn inside clipped hedges, a row of royal palms, flower beds, a walk, benches
    { const u0 = -28, u1 = 22, v0 = 16.2, v1 = 40;
      mb.polygon([W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], 0.06, C('#566f3f'));
      k.hedge([W(-5.5, v0), W(u0, v0), W(u0, v1), W(u1, v1), W(u1, v0), W(-0.5, v0)], 0.8, 0.8);
      k.walk([W(-3, v0 - 1.4), W(-3, v1 - 3)], 2.2, '#cfc6b0'); k.walk([W(u0 + 3, 28), W(u1 - 3, 28)], 2.0, '#cfc6b0');
      for (let i = 0; i < 8; i++) { const u = u0 + 3 + i * 6.3; if (Math.abs(u + 3) < 2.5) continue; const [x, z] = W(u, v0 + 2.6); k.palm(x, z); }
      for (const [u, v] of [[-17, 22.5], [10, 22.5], [-17, 34], [10, 34]] as P2[]) { const [x, z] = W(u, v); mb.disc(x, z, 2.1, 0.09, C('#5b4636'), 18); for (let i = 0; i < 7; i++) k.shrub(x + Math.cos(i * 0.9) * 1.3, z + Math.sin(i * 0.9) * 1.3, ['#d8437a', '#e0b030', '#d0563a'][i % 3], 0.42); }
      for (const [u, v] of [[-9, 26.6], [4, 26.6], [-9, 29.4], [4, 29.4]] as P2[]) { const [x, z] = W(u, v); k.bench(x, z, ry); }
      for (const [u, v] of [[-24, 28], [-3, 36], [18, 28], [-7, 18.5]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 3.8); } }
    k.finish();
  }
}
