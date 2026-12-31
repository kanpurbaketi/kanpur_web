import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Dr. Murari Lal Chest Hospital (the sixty-seventh of Kanpur's places built from references, 2026-12-31), the
 government chest and tuberculosis hospital behind the cardiology institute, in the Swaroop Nagar part.
 OpenStreetMap has the hospital's point, the footprint of its building (two wings that meet at a corner) and
 a short road that ends at the open side of the court between the wings; the building is kept on that
 footprint, the gate is set where that road ends, and the court, the gate and everything in the court are
 my own arrangement, with the small houses the map had on the court taken out. The look is from frames of
 two visitors' videos (YouTube ids TxrloG7F5kM, stY0ymwH2tI):

   the building   white with red upright piers and bands of grey-blue windows on every floor, a red band
                  along its foot; a porch with the hospital's name in red letters
   the court      a white gate frame with the name in red, a concrete drive, the founder's bust on a white
                  pedestal, a tall white oxygen tank inside a black fence, a steel shed under a green roof
                  over parked motorcycles, an ambulance, cars, benches, old trees
*/

const AREA = 'kanpur_grid_n0_w1';
const H = 12.6, GX = -204, GZ = -324;
const M1: P2 = [-241.7, -312.2], A1: P2 = [-0.766, -0.643], N1: P2 = [0.643, -0.766];      // the middle of the first wing's court face, along it, out from it
export const CHEST: Building[] = [];
let ON = false;

/** before the city is built: the hospital's own footprint taken from the map and kept, the court cleared, trees planted */
export function prepareChestHospital(map: MapData): void {
  CHEST.length = 0; ON = false;
  if (map.area !== AREA) return;
  const cen = (b: Building): P2 => [b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length];
  const big = map.buildings.find((b) => { const c = cen(b); return b.pts.length >= 12 && Math.hypot(c[0] + 258, c[1] + 332) < 14; });
  if (!big) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => x > -250 && x < -198 && z > -356 && z < -292;
  map.buildings = map.buildings.filter((b) => { if (b === big) return false; const c = cen(b); return !inZone(c[0], c[1]); });
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  CHEST.push({ pts: big.pts, h: H, name: '', kind: 'yes' } as unknown as Building);
  for (const p of [[-209, -297], [-220, -309], [-208, -334], [-223, -338], [-207, -350], [-236, -330]] as P2[]) map.furniture.push({ t: 'tree', p, src: 'chest' });
  clearQuad([-248, -352], [-204, -352], [-248, -296], 4);
}

export class ChestHospital {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): ChestHospital | null { return map.area === AREA && ON ? new ChestHospital() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, RED = '#c2382a', WHITE = '#f1efe8', GLASS = '#5f7f93';
    this.group = k.group;
    const plane = (x: number, y: number, z: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06): void => { const mat = bannerMat(t, NIGHT ? 0.45 : glow); mat.side = THREE.FrontSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    // ---- the building on its own footprint: white, red upright piers, bands of grey-blue windows, a red band along its foot
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 768; const c = cv.getContext('2d')!; c.fillStyle = WHITE; c.fillRect(0, 0, 256, 768);
      c.fillStyle = RED; c.fillRect(0, 0, 256, 20);
      for (let f = 0; f < 3; f++) { const y = 40 + f * 236; c.fillStyle = '#d8d6cf'; c.fillRect(40, y + 22, 216, 150); c.fillStyle = NIGHT && f !== 1 ? '#ffe7a6' : GLASS; c.fillRect(46, y + 28, 204, 138); c.fillStyle = '#d8d6cf'; for (const x of [112, 180]) c.fillRect(x, y + 28, 5, 138); c.fillRect(46, y + 70, 204, 5); c.fillStyle = '#c9c7c0'; c.fillRect(40, y + 196, 216, 6); }
      c.fillStyle = RED; c.fillRect(0, 0, 34, 768); c.fillStyle = '#9c2a20'; c.fillRect(34, 0, 4, 768); c.fillStyle = RED; c.fillRect(0, 728, 256, 40);
      const base = new THREE.CanvasTexture(cv); base.colorSpace = THREE.SRGBColorSpace; base.anisotropy = 8;
      const mats = new Map<number, THREE.Material>(); const mat = (n: number): THREE.Material => { let m = mats.get(n); if (!m) { const t = base.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); t.needsUpdate = true; m = bannerMat(t, NIGHT ? 0.3 : 0.06); mats.set(n, m); } return m; };
      for (const b of CHEST) { const p = b.pts as P2[], sgn = Math.sign(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) || 1;
        for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.4) continue; const nx = ((q[1] - a[1]) / l) * sgn, nz = (-(q[0] - a[0]) / l) * sgn, m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), mat(Math.max(1, Math.round(l / 4.4)))); m.position.set((a[0] + q[0]) / 2 + nx * 0.03, H / 2, (a[1] + q[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); }
        mb.polygon(p, H, C('#8f8c84')); mb.slab([...p, p[0]], 0.3, H, H + 0.6, C(RED)); } }
    // ---- the porch on the first wing: the canopy on two red pillars, the name in red letters, the door, the steps
    { const ry = -Math.atan2(A1[1], A1[0]), at = (a: number, o: number): P2 => [M1[0] + A1[0] * a + N1[0] * o, M1[1] + A1[1] * a + N1[1] * o];
      const box = (a: number, y: number, o: number, sa: number, sy: number, so: number, col: string): void => { const [x, z] = at(a, o); g.box(x, y, z, sa, sy, so, col, ry); };
      box(0, 3.9, 2.4, 10, 0.35, 4.8, '#dcd9d0'); box(0, 4.7, 4.7, 10, 1.25, 0.2, WHITE);
      { const [x, z] = at(0, 4.82); plane(x, 4.7, z, 9.8, 1.1, banner(1960, 220, '#f4f1e8', '#c2382a', [{ text: 'डॉ. मुरारी लाल चेस्ट चिकित्सालय', size: 112, color: '#b3201a', y: 142 }]), N1, 0.12); }
      for (const s of [-4.5, 4.5]) { box(s, 1.86, 4.4, 0.6, 3.72, 0.6, RED); const [x, z] = at(s, 4.4); k.solid.push([x, z, 0.45, 3.7]); }
      { const [x, z] = at(0, 0.08); plane(x, 1.6, z, 4.6, 3.2, banner(460, 320, '#1f2529', '#d8d6cf', []), N1, 0.08); }
      for (const s of [-1, 1]) { const [x, z] = at(s * 3.7, 0.08); plane(x, 2.1, z, 1.6, 1.3, banner(400, 325, s < 0 ? '#1f7a3f' : '#1d4f9a', '#ffffff', [{ text: s < 0 ? 'ओ.पी.डी.' : 'पंजीकरण', size: 76, color: '#ffffff', y: 120 }, { text: s < 0 ? 'कक्ष 1 – 6' : 'काउंटर', size: 54, color: '#ffe9a0', y: 230 }]), N1, 0.1); }
      for (let i = 0; i < 3; i++) box(0, 0.06 + (2 - i) * 0.07, 5.2 + i * 0.35, 10, 0.14 + (2 - i) * 0.14, 0.35, '#b9b4a8');
      for (const s of [-7, 7]) { const [x, z] = at(s, 2.2); k.bench(x, z, ry); }
      if (NIGHT) { const [x, z] = at(0, 3); k.bulbs.add(x, 3.5, z, '#fff0d0', -1, 14); } }
    // ---- the court: the concrete drive, the founder's bust, the oxygen tank in its fence, the shed over the motorcycles, the ambulance, cars
    { mb.polygon([[-226, -299], [-255, -327.5], [-231, -351.5], [GX, -351.5], [GX, -296]], 0.05, C('#a9a69c'));
      { const x = -230, z = -323; mb.disc(x, z, 2.6, 0.07, C('#6f8a4a'), 20); g.box(x, 0.2, z, 1.6, 0.4, 1.6, '#cfc9bb', 0.4); g.box(x, 1.1, z, 0.9, 1.5, 0.9, WHITE, 0.4); g.box(x, 2.05, z, 0.7, 0.42, 0.42, '#c8782a', 0.4); g.sphere(x, 2.52, z, 0.27, '#c8782a', 1, 1.1, 1); g.sphere(x, 2.72, z, 0.25, '#e8e4da', 1.05, 0.55, 1.05);
        plane(x + 0.47 * Math.cos(0.4), 1.2, z - 0.47 * Math.sin(0.4), 0.8, 0.7, banner(320, 280, '#f1efe8', '#3a3a3e', [{ text: 'डॉ. मुरारी लाल', size: 44, color: '#1c1c1e', y: 120 }, { text: 'संस्थापक', size: 32, color: '#3a3a3e', y: 200 }]), [Math.cos(0.4), -Math.sin(0.4)], 0.08); k.solid.push([x, z, 0.9, 2.8]);
        for (let i = 0; i < 6; i++) k.shrub(x + Math.cos(i * 1.05) * 1.9, z + Math.sin(i * 1.05) * 1.9, i % 2 ? '#d0563a' : '#e0b030', 0.35); }
      { const x = -212, z = -303; g.box(x, 0.25, z, 3.6, 0.5, 3.6, '#bdb9ae', 0); g.cyl(x, 0.5, z, 1.25, 6.6, WHITE, 16); g.sphere(x, 7.1, z, 1.25, WHITE, 1, 0.5, 1); g.box(x, 4.4, z + 1.27, 1.3, 1.6, 0.04, '#3f78c9', 0); g.cyl(x + 1.5, 0.5, z + 0.6, 0.06, 5.2, '#9aa4ad', 6); k.solid.push([x, z, 1.5, 7.6]);
        const run: P2[] = [[x - 3.4, z - 3.4], [x + 3.4, z - 3.4], [x + 3.4, z + 3.4], [x - 3.4, z + 3.4], [x - 3.4, z - 3.4]]; k.rail(run, 1.7, '#1c1c1e'); k.rings.push({ ring: run, h: 1.7, thin: true });
        plane(x, 1.1, z + 3.46, 2.4, 0.9, banner(720, 270, '#f4f1e8', '#1d4f9a', [{ text: 'ऑक्सीजन प्लान्ट', size: 78, color: '#1d4f9a', y: 120 }, { text: 'प्रवेश निषेध', size: 56, color: '#b3201a', y: 215 }]), [0, 1], 0.1); }
      { const x = -216, z = -344, w = 10, d = 5; for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) g.cyl(x + sx * (w / 2 - 0.2), 0, z + sz * (d / 2 - 0.2), 0.06, 2.8, '#2f8f8a', 6); g.box(x, 2.9, z, w + 0.6, 0.1, d + 0.8, '#2f7a52', 0); g.box(x, 2.78, z, w, 0.08, 0.08, '#2f8f8a', 0);
        for (let i = 0; i < 7; i++) { const mx = x - 4.2 + i * 1.4; g.box(mx, 0.55, z, 0.35, 0.5, 1.5, ['#1c1c1e', '#8a1f1f', '#2a4a8a', '#5a5a5e'][i % 4], 0); g.box(mx, 0.95, z + 0.2, 0.3, 0.14, 0.7, '#1c1c1e', 0); for (const dz of [-0.6, 0.6]) g.sphere(mx, 0.3, z + dz, 0.3, '#151517', 0.35, 1, 1); } }
      { const x = -211, z = -316; g.box(x, 1.25, z, 5.0, 1.9, 2.0, WHITE, 0); g.box(x, 1.0, z, 5.04, 0.3, 2.04, RED, 0); g.box(x + 1.8, 1.75, z, 1.2, 0.7, 1.8, '#39424c', 0); g.box(x + 1.2, 2.3, z, 0.3, 0.18, 0.9, '#2f6fe0', 0); for (const a of [-1.6, 1.6]) for (const b of [-0.9, 0.9]) g.sphere(x + a, 0.36, z + b, 0.36, '#151517', 1, 1, 0.4); k.solid.push([x, z, 2.2, 2]); }
      for (let i = 0; i < 3; i++) { const x = -212 - i * 0.2, z = -330.5 - i * 3.3; g.box(x, 0.75, z, 4.2, 0.9, 1.8, ['#d9d9de', '#3a3a3e', '#f4f3ee'][i], 0); g.box(x - 0.2, 1.45, z, 2.2, 0.6, 1.6, '#2a2e34', 0); for (const a of [-1.3, 1.3]) for (const b of [-0.8, 0.8]) g.sphere(x + a, 0.32, z + b, 0.32, '#151517', 1, 1, 0.4); k.solid.push([x, z, 1.9, 1.5]); }
      for (const [x, z] of [[-222, -302], [-226, -344], [-238, -339]] as P2[]) k.bench(x, z, 0.7);
      for (const [x, z] of [[-221, -315], [-224, -332], [-236, -344], [-208, -309], [-208, -340]] as P2[]) k.lamp(x, z, 4.4); }
    // ---- the open side: a low wall under a dark railing, the white gate frame with the name in red
    { for (const [z0, z1] of [[-352, GZ - 4.4], [GZ + 4.4, -296]] as P2[]) { const run: P2[] = [[GX, z0], [GX, z1]]; mb.slab(run, 0.3, 0, 0.8, C('#d8d2c4')); mb.slab(run, 0.36, 0.8, 0.95, C(RED)); k.rail(run, 2.0, '#2a2422'); k.rings.push({ ring: run, h: 2.0, thin: true }); }
      for (const s of [-1, 1]) { g.box(GX, 2.7, GZ + s * 4.4, 0.7, 5.4, 0.7, WHITE, 0); k.solid.push([GX, GZ + s * 4.4, 0.55, 5.4]); if (NIGHT) k.bulbs.add(GX, 5.9, GZ + s * 4.4, '#fff0d0', -1, 7); }
      g.box(GX, 4.75, GZ, 0.5, 1.3, 9.5, WHITE, 0);
      const bt = banner(1900, 260, '#f4f1e8', '#c2382a', [{ text: 'डॉ. मुरारी लाल चेस्ट चिकित्सालय', size: 120, color: '#b3201a', y: 130 }, { text: 'DR. MURARI LAL CHEST HOSPITAL · KANPUR', size: 50, color: '#1d3f8a', y: 218 }]);
      plane(GX + 0.27, 4.75, GZ, 8.0, 1.1, bt, [1, 0], 0.14); plane(GX - 0.27, 4.75, GZ, 8.0, 1.1, bt, [-1, 0], 0.1);
      mb.polygon([[GX - 1, GZ - 4], [GX + 6, GZ - 4], [GX + 6, GZ + 4], [GX - 1, GZ + 4]], 0.06, C('#8f8c84')); }
    k.finish();
  }
}
