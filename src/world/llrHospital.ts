import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 LLR Hospital, called Hallet (the twenty-eighth of Kanpur's places built from references, 2026-12-28), Lala Lajpat Rai
 Hospital beside the medical college in Swaroop Nagar. OpenStreetMap has the main block's footprint (nine corners,
 about a hectare), a second block west of it (twelve corners) and the lane that passes their north side; all are
 kept. The look is from frames of three visitors' videos (YouTube ids FcnSIMSSVEQ, gUI1vlIarPA, 3mVBkUfwScU):

   the main block  white, three floors, red bands at every floor and red piers between the windows (one drawn bay
                   repeated), the out-patients' door up steps behind a folding grille, the hospital's name in red
                   over it, boards either side, water tanks on the roof
   the emergency   the west block in blue and white panels, a canopy with a blue-green roof before its door, the
                   red EMERGENCY board, ambulances standing by
   the gate        a plain cream portal over the lane with the name on its beam, red iron leaves standing open
   the court       paving, rows of motorcycles, a waiting shed with benches, a blue board of directions, a yellow
                   barrier, a medical store's window
 The door's place on the north face, the court's furniture and the ambulances are mine; five small kiosks the map
 has before the door are taken out.
*/

const AREA = 'kanpur_grid_n0_w1';
export const LLR: Building[] = [];
let MAIN: P2[] = [], WEST: P2[] = [];

/** before the city is built: the two blocks taken as own footprints, the kiosks before the door out */
export function prepareLlrHospital(map: MapData): void {
  LLR.length = 0; MAIN = []; WEST = [];
  if (map.area !== AREA) return;
  const cen = (b: Building): P2 => [b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length];
  const near = (b: Building, x: number, z: number, r: number): boolean => { const [cx, cz] = cen(b); return Math.hypot(cx - x, cz - z) < r; };
  const main = map.buildings.find((b) => near(b, 547, 90, 8) && b.pts.length === 9), west = map.buildings.find((b) => near(b, 457, 112, 8) && b.pts.length === 12);
  if (!main || !west) return;
  MAIN = main.pts as P2[]; WEST = west.pts as P2[];
  map.buildings = map.buildings.filter((b) => b !== main && b !== west && !(cen(b)[0] > 548 && cen(b)[0] < 602 && cen(b)[1] > 40 && cen(b)[1] < 70));
  map.furniture = map.furniture.filter((q) => !(q.p[0] > 500 && q.p[0] < 600 && q.p[1] > 41 && q.p[1] < 58));
  LLR.push({ pts: MAIN, h: 12, name: '', kind: 'yes' } as unknown as Building, { pts: WEST, h: 9.6, name: '', kind: 'yes' } as unknown as Building);
}

function bayTexture(blue: boolean): THREE.CanvasTexture {
  const Wd = 256, H = 256, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = blue ? '#e9edf0' : '#efece4'; g.fillRect(0, 0, Wd, H);
  if (blue) { g.fillStyle = '#2f6fc4'; g.fillRect(0, 0, 60, H); g.fillRect(196, 0, 60, H); g.fillStyle = '#255aa3'; g.fillRect(58, 0, 3, H); g.fillRect(195, 0, 3, H); g.fillRect(0, 126, 60, 3); g.fillRect(196, 126, 60, 3); }
  g.fillStyle = NIGHT ? '#e3d49a' : '#39454d'; g.fillRect(78, 70, 100, 110);
  g.fillStyle = blue ? '#cfd6db' : '#d9d4c8'; g.fillRect(126, 70, 4, 110); g.fillRect(78, 122, 100, 4);
  g.strokeStyle = '#8a8f94'; g.lineWidth = 1; for (let x = 84; x < 178; x += 8) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 180); g.stroke(); }
  g.fillStyle = blue ? '#255aa3' : '#b8281e'; g.fillRect(0, 0, Wd, blue ? 10 : 16); g.fillRect(70, 184, 116, 6);
  if (!blue) { g.fillRect(0, 0, 14, H); g.fillRect(Wd - 14, 0, 14, H); g.fillStyle = '#d9d4c8'; g.fillRect(70, 58, 116, 8); }
  let s = blue ? 3 : 8; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(60,55,45,${0.03 + r() * 0.06})`; g.fillRect(r() * Wd, r() * H, 4 + r() * 20, 10 + r() * 60); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class LlrHospital {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): LlrHospital | null { return map.area === AREA && LLR.length ? new LlrHospital() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb;
    this.group = k.group;
    const RED = '#b8281e', WHITE = '#efece4', TEAL = '#2f9a92';
    const rect = (x0: number, x1: number, z0: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const face = (x: number, y: number, z: number, w: number, h: number, mat: THREE.Material, nx: number, nz: number): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    const walls = (r: P2[], y1: number, rows: number, tex: THREE.Texture, bay: number, roof: string): void => {
      const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < r.length; i++) { const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / bay)); pos.push(ax, 0, az, bx, 0, bz, bx, y1, bz, ax, 0, az, bx, y1, bz, ax, y1, az); uv.push(0, 0, nb, 0, nb, rows, 0, 0, nb, rows, 0, rows); }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#6a6248' : '#000000'), emissiveMap: NIGHT ? tex : null }));
      m.castShadow = m.receiveShadow = true; this.group.add(m);
      mb.polygon(r, y1 - 0.02, C(roof)); mb.slab([...r, r[0]], 0.35, y1, y1 + 0.7, C(WHITE));
    };
    // ---- the two blocks on their footprints; tanks and a lift room on the main roof
    walls(MAIN, 12, 3, bayTexture(false), 4.2, '#a8a59c'); walls(WEST, 9.6, 3, bayTexture(true), 4, '#9ea4a8');
    for (const [x, z] of [[530, 80], [572, 96], [548, 140]] as P2[]) { for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.cyl(x + dx, 12, z + dz, 0.1, 1.6, '#8a8f94', 5); g.cyl(x, 13.6, z, 1.7, 1.9, '#1c1c1e', 12); }
    g.box(556, 13.4, 118, 7, 2.8, 6, '#dcd8cc');
    // ---- the out-patients' door on the north face: steps, the grille, the porch's beam with the name, boards
    const A: P2 = [518, 51], B: P2 = [591, 58], L = Math.hypot(B[0] - A[0], B[1] - A[1]), U: P2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], N: P2 = [U[1], -U[0]];   // along the face; out of it, to the lane
    const F = (s: number, o: number): P2 => [A[0] + U[0] * s + N[0] * o, A[1] + U[1] * s + N[1] * o], ry = -Math.atan2(U[1], U[0]);
    const fbox = (s: number, y: number, o: number, su: number, sy: number, so: number, col: string): void => { const [x, z] = F(s, o); g.box(x, y, z, su, sy, so, col, ry); };
    const fface = (s: number, y: number, o: number, w: number, h: number, mat: THREE.Material): void => { const [x, z] = F(s, o); face(x, y, z, w, h, mat, N[0], N[1]); };
    const DS = 30;                                                 // the door's place along the face
    for (let i = 0; i < 4; i++) fbox(DS, 0.1 + i * 0.1, 2.2 - i * 0.45, 11, 0.2 + i * 0.2, 0.45, i % 2 ? '#b9b4a8' : '#a8a398');
    fbox(DS, 0.4, 0.45, 11, 0.8, 0.9, '#b9b4a8');
    for (const d of [-5.2, 0, 5.2]) fbox(DS + d, 2.3, 1.1, 0.5, 3.8, 0.5, RED);
    fbox(DS, 4.5, 0.9, 12.4, 1.2, 1.9, WHITE); fbox(DS, 5.16, 0.9, 12.8, 0.14, 2.2, RED); fbox(DS, 3.86, 0.9, 12.4, 0.12, 1.95, RED);
    { const t = banner(1024, 110, '#efece4', '#efece4', [{ text: 'लाला लाजपत राय चिकित्सालय · बाह्य रोगी विभाग', size: 62, color: '#b8201a', y: 76 }]); fface(DS, 4.5, 1.87, 11.6, 1.05, bannerMat(t, NIGHT ? 0.6 : 0.04)); }
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d')!;
      c.fillStyle = '#1a1c1e'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#8a8f94'; c.lineWidth = 3;
      for (let x = 0; x <= 256; x += 22) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 11, 64); c.lineTo(x, 128); c.lineTo(x + 11, 192); c.lineTo(x, 256); c.stroke(); c.beginPath(); c.moveTo(x + 11, 0); c.lineTo(x, 64); c.lineTo(x + 11, 128); c.lineTo(x, 192); c.lineTo(x + 11, 256); c.stroke(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      for (const d of [-2.6, 2.6]) fface(DS + d, 2.3, 0.03, 4.4, 3.0, bannerMat(t, 0.02)); }
    const board = (s: number, y: number, w: number, h: number, bg: string, fg: string, lines: [string, number][]): void => {
      const ph = Math.round(512 * h / w), t = banner(512, ph, bg, fg, lines.map(([text, size], i) => ({ text, size, color: fg, y: ph * (i + 1) / (lines.length + 1) + size * 0.35 })));
      fface(s, y, 0.06, w, h, bannerMat(t, NIGHT ? 0.5 : 0.04));
    };
    board(DS - 9.5, 3, 3.2, 1.6, '#f2e6b8', '#7a1f1f', [['पर्चा काउंटर', 64], ['सुबह 8 से 2 बजे तक', 44]]);
    board(DS + 9.5, 3, 3.2, 1.6, '#1f5fb0', '#ffffff', [['मेडिकल स्टोर', 64], ['जेनेरिक दवाएँ', 48]]);
    board(DS + 15, 2.6, 2.2, 2.6, '#ffffff', '#b8201a', [['+', 150], ['औषधि', 70], ['केंद्र', 70]]);
    fface(DS + 9.5, 1.3, 0.05, 2.6, 1.5, new THREE.MeshStandardMaterial({ color: NIGHT ? '#d8caa0' : '#39454d', roughness: 0.5, emissive: new THREE.Color(NIGHT ? '#7a6f4a' : '#000000') }));
    if (NIGHT) { const [x, z] = F(DS, 2.4); k.bulbs.add(x, 3.4, z, '#fff0c8', -1, 10); }
    // ---- the court before the door: paving, the motorcycles, the waiting shed, the blue board, the barrier
    mb.polygon([F(-18, 0.2), F(L + 4, 0.2), F(L + 4, 9.5), F(-18, 9.5)], 0.045, C('#aaa69c'));
    const moto = (x: number, z: number, rot: number, col: string): void => {
      const c = Math.cos(rot), s = Math.sin(rot), P = (a: number, b: number): [number, number] => [x + c * a - s * b, z + s * a + c * b];
      for (const a of [-0.62, 0.62]) { const [wx, wz] = P(a, 0); g.add(new THREE.TorusGeometry(0.28, 0.07, 5, 12), '#151516', new THREE.Matrix4().makeTranslation(wx, 0.35, wz).multiply(new THREE.Matrix4().makeRotationY(-rot))); }
      g.box(x, 0.62, z, 1.0, 0.3, 0.3, col, -rot); { const [sx, sz] = P(-0.25, 0); g.box(sx, 0.84, sz, 0.6, 0.1, 0.28, '#1c1c1e', -rot); }
      { const [hx, hz] = P(0.5, 0); g.cyl(hx, 0.6, hz, 0.03, 0.5, '#8a8f94', 5).box(hx, 1.1, hz, 0.06, 0.05, 0.6, '#1c1c1e', -rot); }
    };
    const MC = ['#b8201a', '#1c1c1e', '#1f5fb0', '#8a8f94', '#2e6b3a', '#1c1c1e'];
    for (let i = 0; i < 16; i++) { if (i % 7 === 5) continue; const [x, z] = F(4 + i * 0.95, 6.2); moto(x, z, Math.atan2(N[1], N[0]) + 0.12, MC[i % MC.length]); }
    { const s0 = 48, s1 = 62;
      for (const s of [s0, (s0 + s1) / 2, s1]) for (const o of [3, 6.4]) { const [x, z] = F(s, o); g.cyl(x, 0, z, 0.06, 2.9, '#6f757b', 6); }
      fbox((s0 + s1) / 2, 2.98, 4.7, s1 - s0 + 1, 0.08, 4.6, '#8f979d'); fbox((s0 + s1) / 2, 2.9, 2.5, s1 - s0 + 1, 0.3, 0.06, RED);
      for (const s of [51.5, 55, 58.5]) { fbox(s, 0.42, 4.2, 2.6, 0.08, 0.5, '#3f6a8a'); fbox(s, 0.75, 3.95, 2.6, 0.5, 0.06, '#3f6a8a'); fbox(s - 1.1, 0.2, 4.2, 0.06, 0.4, 0.4, '#8a8f94'); fbox(s + 1.1, 0.2, 4.2, 0.06, 0.4, 0.4, '#8a8f94'); }
      const [x, z] = F(55, 4.7); k.solid.push([x, z, 2.4, 1]); if (NIGHT) k.bulbs.add(x, 2.6, z, '#ffe9b0', -1, 7); }
    { const [x, z] = F(-6, 8); for (const d of [-1.1, 1.1]) g.cyl(x + U[0] * d, 0, z + U[1] * d, 0.05, 3.8, '#6f757b', 5);
      const t = banner(512, 512, '#1f5fb0', '#ffffff', [{ text: 'बाल रोग चिकित्सालय  →', size: 44, color: '#ffffff', y: 100 }, { text: 'जच्चा बच्चा चिकित्सालय  →', size: 44, color: '#ffffff', y: 200 }, { text: 'ओ.पी.डी. पर्चा काउंटर  ↑', size: 44, color: '#ffffff', y: 300 }, { text: '←  आकस्मिक विभाग', size: 44, color: '#ffffff', y: 400 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), bannerMat(t, NIGHT ? 0.5 : 0.04)); m.position.set(x, 2.6, z); m.rotation.y = Math.atan2(N[0], N[1]); this.group.add(m); const m2 = m.clone(); m2.rotation.y += Math.PI; this.group.add(m2); k.solid.push([x, z, 1.2, 3]); }
    { const [x, z] = F(24, 8.6); fbox(24, 0.75, 8.6, 3.2, 0.9, 0.05, '#f2c41c'); for (const d of [-1.5, 1.5]) g.cyl(x + U[0] * d, 0, z + U[1] * d, 0.04, 1.3, '#f2c41c', 5);
      const t = banner(512, 150, '#5a3a1e', '#f2c41c', [{ text: 'ठहरिये', size: 96, color: '#ffffff', y: 106 }]); const [bx, bz] = F(24, 8.64); face(bx, 0.75, bz, 2.6, 0.75, bannerMat(t, NIGHT ? 0.4 : 0.03), N[0], N[1]); k.solid.push([x, z, 1.6, 1.2]); }
    // ---- the emergency: the canopy before the west block's north end, the red board, ambulances
    { const cx = 462, z0 = 49.5, z1 = 60;
      for (const x of [454.5, 469.5]) for (const z of [z0 + 0.6, z1 - 0.8]) { g.cyl(x, 0, z, 0.09, 4.2, '#dfe2e4', 6); k.solid.push([x, z, 0.2, 4]); }
      g.box(cx, 4.3, (z0 + z1) / 2, 16.4, 0.12, z1 - z0 + 0.6, TEAL); g.box(cx, 4.9, (z0 + z1) / 2, 0.14, 1.1, z1 - z0 + 0.6, '#27837c'); g.box(cx - 4.1, 4.62, (z0 + z1) / 2, 8.3, 0.1, z1 - z0 + 0.6, TEAL); g.box(cx + 4.1, 4.62, (z0 + z1) / 2, 8.3, 0.1, z1 - z0 + 0.6, TEAL);
      mb.polygon(rect(452, 472, 44, 60.2), 0.05, C('#a39f95'));
      const t = banner(1024, 200, '#b8201a', '#ffffff', [{ text: 'आकस्मिक विभाग · EMERGENCY', size: 80, color: '#ffffff', y: 128 }]);
      face(cx, 5.2, z0 - 0.34, 9, 1.5, bannerMat(t, NIGHT ? 0.9 : 0.06), 0, -1);
      face(cx, 1.6, 59.94, 4.2, 3.0, new THREE.MeshStandardMaterial({ color: NIGHT ? '#cfe2ea' : '#4a5d68', roughness: 0.4, emissive: new THREE.Color(NIGHT ? '#6a8088' : '#000000') }), 0, -1);
      if (NIGHT) k.bulbs.add(cx, 3.8, 55, '#eaf6ff', -1, 12); }
    const ambulance = (x: number, z: number, rot: number): void => {
      const c = Math.cos(rot), s = Math.sin(rot), P = (a: number, b: number): [number, number] => [x + c * a - s * b, z + s * a + c * b];
      g.box(x, 1.05, z, 3.9, 1.5, 1.7, '#f4f4f1', -rot); { const [fx, fz] = P(1.7, 0); g.box(fx, 0.7, fz, 0.9, 0.8, 1.66, '#f4f4f1', -rot); g.box(fx - c * 0.2, 1.3, fz - s * 0.2, 0.08, 0.6, 1.5, '#2c343a', -rot); }
      g.box(x, 0.95, z, 3.92, 0.22, 1.72, '#c8281e', -rot); { const [bx, bz] = P(0.3, 0); g.box(bx, 1.88, bz, 0.5, 0.16, 1.0, '#2f6fc4', -rot); }
      for (const a of [-1.2, 1.3]) for (const b of [-0.8, 0.8]) { const [wx, wz] = P(a, b); g.add(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 10), '#151516', new THREE.Matrix4().makeTranslation(wx, 0.33, wz).multiply(new THREE.Matrix4().makeRotationY(-rot)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); }
      const t = banner(256, 64, '#f4f4f1', '#f4f4f1', [{ text: 'AMBULANCE', size: 40, color: '#c8281e', y: 46 }]);
      for (const sd of [-1, 1]) { const [px, pz] = P(-0.4, sd * 0.86); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.4), bannerMat(t, 0.03)); m.position.set(px, 1.45, pz); m.rotation.y = -rot + (sd > 0 ? 0 : Math.PI); this.group.add(m); }
      k.solid.push([x, z, 1.9, 1.9]);
    };
    ambulance(476.5, 47, Math.PI / 2 + 0.05); ambulance(480.4, 47.3, Math.PI / 2 - 0.04); ambulance(486.5, 56.5, 0.1);
    // ---- the gate over the lane: a cream portal, the name on its beam, red iron leaves standing open
    { const gx = 541, gz = 38.6, ux = 0.99, uz = 0.136, nx = -uz, nz = ux, gry = -Math.atan2(uz, ux);
      for (const d of [-4.6, 4.6]) { const x = gx + nx * d, z = gz + nz * d; g.box(x, 3, z, 0.9, 6, 1.1, '#e9dfc4', gry); g.box(x, 0.4, z, 1.05, 0.8, 1.25, '#3a3d40', gry); k.solid.push([x, z, 0.7, 6]);
        for (let i = 0; i < 9; i++) g.box(x + ux * (0.6 + i * 0.36), 1.25, z + uz * (0.6 + i * 0.36), 0.05, 2.3, 0.05, RED); g.box(x + ux * 2.1, 2.36, z + uz * 2.1, 3.3, 0.07, 0.07, RED, gry); g.box(x + ux * 2.1, 0.2, z + uz * 2.1, 3.3, 0.07, 0.07, RED, gry); }
      g.box(gx, 6.5, gz, 0.9, 1.2, 10.6, '#e9dfc4', gry); g.box(gx, 7.16, gz, 1.1, 0.14, 11, '#cfc4a6', gry);
      const t = banner(1024, 128, '#e9dfc4', '#e9dfc4', [{ text: 'लाला लाजपत राय चिकित्सालय, कानपुर', size: 70, color: '#3a1a14', y: 86 }]);
      face(gx - ux * 0.47, 6.5, gz - uz * 0.47, 9, 1.0, bannerMat(t, NIGHT ? 0.5 : 0.04), -ux, -uz); face(gx + ux * 0.47, 6.5, gz + uz * 0.47, 9, 1.0, bannerMat(t, NIGHT ? 0.5 : 0.04), ux, uz); }
    for (const [x, z] of [F(2, 8.8), F(40, 8.8), F(70, 8.6)]) { k.lamp(x, z, 4.2); if (NIGHT) k.bulbs.add(x, 4.4, z, '#ffe9b0', -1, 9); }
    k.finish();
  }
}
