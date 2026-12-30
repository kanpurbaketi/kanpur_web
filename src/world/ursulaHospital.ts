import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Ursula Horsman Memorial Hospital (the sixty-third of Kanpur's places built from references, 2026-12-30), the
 old district hospital on the Mall Road by Bada Chauraha, in the Chowk part. OpenStreetMap has the hospital's
 point, the great footprint of its building, the Mall Road and the drive that loops in to its front; the
 building is kept on that footprint, and the forecourt between it and the road, the gate and everything in
 the forecourt are my own arrangement. The look is from frames of three news and visitors' videos (YouTube
 ids RZ-bHCdIi8E, tlXq8930Oig, 3gy5c9ZrMiY):

   the building   three floors in pink with yellow bands along every floor, rows of dark windows in white
                  frames; a taller middle front with tall strips of window and the hospital's name across
                  its top; steps and a ramp with steel rails to the door, green notice boards beside it
   the forecourt  white ambulances with a red stripe, parked cars and motorcycles, a red emergency board,
                  lawns, benches, a tea cart, trees
   the road side  a pink wall under a railing, a kerb banded yellow and black, gate pillars with the name
*/

const AREA = 'kidwai_nagar_7';
const O: P2 = [-501, -551], U: P2 = [0.96, 0.28], N: P2 = [0.28, -0.96];        // u east along the front, v out from the door toward the Mall Road
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const H = 12.8, U0 = -66, U1 = 58, VG = 41;
export const URSULA: Building[] = [];
let ON = false;

/** before the city is built: the hospital's own footprint taken from the map and kept, the forecourt cleared, trees planted */
export function prepareUrsulaHospital(map: MapData): void {
  URSULA.length = 0; ON = false;
  if (map.area !== AREA) return;
  const cen = (b: Building): P2 => [b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length];
  const big = map.buildings.find((b) => { const c = cen(b); return b.pts.length > 30 && Math.hypot(c[0] + 486, c[1] + 503) < 30; });
  if (!big) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1]; return u > U0 - 1 && u < U1 + 1 && v > 1.5 && v < VG + 2; };
  map.buildings = map.buildings.filter((b) => b !== big && !b.pts.some((p) => inZone(p[0], p[1])));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  URSULA.push({ pts: big.pts, h: H, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-58, 34], [-40, 22], [-26, 36], [22, 36], [44, 30], [54, 14], [-60, 12]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'ursula' });
  clearQuad(W(U0, 6), W(U1, 6), W(U0, VG), 6);
}

export class UrsulaHospital {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): UrsulaHospital | null { return map.area === AREA && ON ? new UrsulaHospital() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), PINK = '#e7a3b6', PINK_D = '#cf8098', YEL = '#efd060', WHITE = '#f4f1e8';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const OUT: P2 = [N[0], N[1]], IN: P2 = [-N[0], -N[1]];
    // ---- the building on its own footprint: pink, a yellow band along every floor, dark windows in white frames
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 768; const c = cv.getContext('2d')!; c.fillStyle = PINK; c.fillRect(0, 0, 256, 768); for (let f = 0; f < 3; f++) { const y = f * 256; c.fillStyle = YEL; c.fillRect(0, y, 256, 30); c.fillStyle = '#d9b84a'; c.fillRect(0, y + 30, 256, 5); c.fillStyle = WHITE; c.fillRect(58, y + 78, 140, 128); c.fillStyle = '#39424c'; c.fillRect(68, y + 88, 120, 108); c.fillStyle = WHITE; c.fillRect(125, y + 88, 6, 108); c.fillRect(68, y + 136, 120, 5); c.fillStyle = PINK_D; c.fillRect(50, y + 206, 156, 10); }
      c.fillStyle = PINK_D; c.fillRect(0, 740, 256, 28); c.fillStyle = '#d98fa6'; c.fillRect(0, 0, 10, 768);
      const base = new THREE.CanvasTexture(cv); base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 8;
      const mats = new Map<number, THREE.Material>(); const mat = (n: number): THREE.Material => { let m = mats.get(n); if (!m) { const t = base.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); t.needsUpdate = true; m = bannerMat(t, NIGHT ? 0.4 : 0.06); mats.set(n, m); } return m; };
      for (const b of URSULA) { const p = b.pts as P2[], sgn = Math.sign(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) || 1;
        for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.4) continue; const nx = ((q[1] - a[1]) / l) * sgn, nz = (-(q[0] - a[0]) / l) * sgn, m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), mat(Math.max(1, Math.round(l / 4)))); m.position.set((a[0] + q[0]) / 2 + nx * 0.03, H / 2, (a[1] + q[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); }
        mb.polygon(p, H, C('#8f8a80')); mb.slab([...p, p[0]], 0.35, H, H + 0.8, C(YEL)); } }
    // ---- the taller middle front: tall strips of window, the name across its top, the steps, the ramp and its rails, the boards
    { const fw = 16, fh = 17.5; box(0, fh / 2, -2.4, fw, fh, 6.4, PINK); box(0, fh + 0.3, -2.4, fw + 0.6, 0.6, 7, YEL);
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1120; const c = cv.getContext('2d')!; c.fillStyle = PINK; c.fillRect(0, 0, 1024, 1120); c.fillStyle = YEL; c.fillRect(0, 0, 1024, 40); c.fillRect(0, 196, 1024, 26); c.fillRect(0, 840, 1024, 26); c.fillRect(0, 0, 44, 1120); c.fillRect(980, 0, 44, 1120);
      c.fillStyle = '#f6efe0'; c.fillRect(120, 60, 784, 120); c.fillStyle = '#7a1f2a'; c.textAlign = 'center'; c.font = 'bold 58px sans-serif'; c.fillText('उर्सला हॉर्समैन मेमोरियल चिकित्सालय', 512, 114); c.font = 'bold 34px sans-serif'; c.fillText('U.H.M. DISTRICT HOSPITAL · KANPUR', 512, 162);
      for (let i = 0; i < 5; i++) { const x = 150 + i * 181; c.fillStyle = WHITE; c.fillRect(x - 46, 250, 92, 570); c.fillStyle = '#39424c'; c.fillRect(x - 36, 260, 72, 550); c.fillStyle = WHITE; for (let s = 1; s < 5; s++) c.fillRect(x - 36, 260 + s * 110, 72, 6); }
      c.fillStyle = YEL; c.fillRect(250, 866, 524, 30); c.fillStyle = '#3a2e2a'; c.fillRect(380, 896, 264, 224); c.fillStyle = '#c9ccd0'; c.fillRect(508, 896, 8, 224); c.fillStyle = WHITE; c.fillRect(360, 896, 20, 224); c.fillRect(644, 896, 20, 224);
      for (const x of [140, 760]) { c.fillStyle = '#1f7a3f'; c.fillRect(x, 930, 130, 150); c.fillStyle = '#ffffff'; for (let l = 0; l < 6; l++) c.fillRect(x + 12, 946 + l * 22, 106 - (l % 3) * 18, 8); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(0, fh / 2, 0.84, fw, fh, t, OUT, 0.07);
      for (let i = 0; i < 4; i++) box(0, 0.08 + (3 - i) * 0.08, 1.1 + i * 0.36, 6, 0.16 + (3 - i) * 0.16, 0.36, '#b9b4a8');
      for (const s of [-1, 1]) { const a = W(s * 3.2, 0.9), b = W(s * 3.2, 2.6); g.cyl(a[0], 0, a[1], 0.03, 1.55, '#c9ccd0', 5); g.cyl(b[0], 0, b[1], 0.03, 0.95, '#c9ccd0', 5); k.rod([a[0], 1.55, a[1]], [b[0], 0.95, b[1]], '#c9ccd0', 0.03); }
      { const [x, z] = W(0, -2.4); k.solid.push([x, z, 6, fh]); if (NIGHT) { const [lx, lz] = W(0, 5); k.bulbs.add(lx, 4.5, lz, '#fff0d0', -1, 16); } } }
    // ---- the forecourt: paving, lawns, ambulances, parked cars and motorcycles, the emergency board, benches, the tea cart
    { mb.polygon([W(U0, -16), W(U1, -16), W(U1, VG), W(U0, VG)], 0.05, C('#a9a498'));
      for (const [u0, u1, v0, v1] of [[-62, -14, 14, 37], [10, 54, 22, 37]] as number[][]) { const q = [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)]; mb.polygon(q, 0.07, C('#5c8244')); mb.slab([...q, q[0]], 0.25, 0, 0.2, C('#c9c1b2')); }
      for (let i = 0; i < 3; i++) { const u = 18 + i * 4.2, v = 13; box(u, 1.25, v, 2.0, 1.9, 5.0, WHITE); box(u, 1.0, v, 2.04, 0.3, 5.04, '#c2261e'); box(u, 1.75, v + 1.8, 1.8, 0.7, 1.2, '#39424c'); box(u, 2.3, v + 1.2, 0.9, 0.18, 0.3, '#2f6fe0'); for (const a of [-0.9, 0.9]) for (const b of [-1.6, 1.6]) { const [x, z] = W(u + a, v + b); g.sphere(x, 0.36, z, 0.36, '#151517', 0.4, 1, 1); } const [x, z] = W(u, v); k.solid.push([x, z, 2.2, 2.2]); }
      for (let i = 0; i < 4; i++) { const u = -34 + i * 3.4, v = 9.5; box(u, 0.75, v, 1.8, 0.9, 4.2, ['#d9d9de', '#3a3a3e', '#8a1f1f', '#2a4a8a'][i]); box(u, 1.45, v - 0.2, 1.6, 0.6, 2.2, '#2a2e34'); for (const a of [-0.8, 0.8]) for (const b of [-1.3, 1.3]) { const [x, z] = W(u + a, v + b); g.sphere(x, 0.32, z, 0.32, '#151517', 0.4, 1, 1); } const [x, z] = W(u, v); k.solid.push([x, z, 1.9, 1.5]); }
      for (let i = 0; i < 9; i++) { const u = -58 + i * 1.5; box(u, 0.55, 9.5, 0.35, 0.5, 1.5, ['#1c1c1e', '#8a1f1f', '#2a4a8a', '#5a5a5e'][i % 4]); box(u, 0.95, 9.3, 0.3, 0.14, 0.7, '#1c1c1e'); for (const dv of [-0.6, 0.6]) { const [x, z] = W(u, 9.5 + dv); g.sphere(x, 0.3, z, 0.3, '#151517', 0.35, 1, 1); } }
      plane(27, 3.4, 5.2, 7, 1.6, banner(1400, 320, '#b3201a', '#ffffff', [{ text: 'आकस्मिक चिकित्सा · EMERGENCY', size: 96, color: '#ffffff', y: 150 }, { text: '24 घंटे · 24 HOURS', size: 56, color: '#f6e27a', y: 260 }]), OUT, 0.14); for (const du of [-3.3, 3.3]) { const [x, z] = W(27 + du, 5.15); g.cyl(x, 0, z, 0.06, 4.2, '#55504a', 6); }
      for (const [u, v] of [[-20, 16], [-44, 16], [16, 24], [40, 24]] as P2[]) { const [x, z] = W(u, v); k.bench(x, z, ry); }
      { const u = 50, v = 8; box(u, 0.8, v, 1.9, 0.5, 1.1, '#3a6ab0'); box(u, 1.15, v, 1.6, 0.2, 0.9, '#c9ccd0'); box(u, 2.0, v, 2.1, 0.05, 1.5, '#c2261e'); for (const s of [-0.9, 0.9]) { const [x, z] = W(u + s, v); g.cyl(x, 0, z, 0.03, 2, '#9a8a6a', 5); } const [x, z] = W(u, v); k.solid.push([x, z, 1.1, 1.6]); }
      for (const [u, v] of [[-12, 10], [12, 10], [-50, 30], [34, 38], [-30, 38], [56, 22]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 4.4); } }
    // ---- the road side: the pink wall under a railing, the banded kerb, the gate pillars with the name
    { const GU = -2, GH = 5.5; for (const [a, b] of [[U0, GU - GH], [GU + GH, U1]] as P2[]) { const run: P2[] = [W(a, VG), W(b, VG)]; mb.slab(run, 0.3, 0, 1.1, C(PINK)); mb.slab(run, 0.36, 1.1, 1.2, C(YEL)); k.rail(run, 2.1, '#6a6a6e'); k.rings.push({ ring: run, h: 2.1, thin: true }); for (let s = 0; s * 2 < b - a; s++) { const q = [W(a + s * 2, VG + 1.2), W(Math.min(b, a + s * 2 + 2), VG + 1.2)]; mb.slab(q as P2[], 0.3, 0, 0.3, C(s % 2 ? '#1c1c1e' : '#f2c22a')); } }
      for (const run of [[W(U0, 2), W(U0, VG)], [W(U1, 2), W(U1, VG)]] as P2[][]) { mb.slab(run, 0.3, 0, 2.2, C(PINK)); k.rings.push({ ring: run, h: 2.2, thin: true }); }
      for (const s of [-1, 1]) { box(GU + s * GH, 2.0, VG, 1.1, 4.0, 1.1, PINK); box(GU + s * GH, 4.1, VG, 1.3, 0.22, 1.3, YEL); const [x, z] = W(GU + s * GH, VG); k.solid.push([x, z, 0.8, 4]); g.sphere(x, 4.5, z, 0.3, WHITE, 1, 1, 1); if (NIGHT) k.bulbs.add(x, 4.5, z, '#fff0d0', -1, 7); }
      const bt = banner(1600, 420, '#f6efe0', '#7a1f2a', [{ text: 'उर्सला हॉर्समैन मेमोरियल चिकित्सालय', size: 104, color: '#7a1f2a', y: 170 }, { text: 'जिला चिकित्सालय (पुरुष) · कानपुर नगर', size: 66, color: '#1f3a6a', y: 310 }]);
      plane(GU - GH - 5.6, 2.5, VG + 0.25, 8, 2.1, bt, OUT, 0.1); plane(GU - GH - 5.6, 2.5, VG - 0.25, 8, 2.1, bt, IN, 0.1); box(GU - GH - 5.6, 2.5, VG, 8.2, 2.3, 0.3, '#7a1f2a'); mb.polygon([W(GU - GH, VG - 3), W(GU + GH, VG - 3), W(GU + GH, VG + 4), W(GU - GH, VG + 4)], 0.06, C('#6f6a62')); }
    k.finish();
  }
}
