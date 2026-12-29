import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Kanpur Airport's new terminal at Chakeri (the forty-third of Kanpur's places built from references, 2026-12-29),
 in a map part added for it (kanpur_grid_s7_e9, "Chakeri Airport"). OpenStreetMap has the terminal's footprint
 (four corners, about 103 by 107 m), the service road that passes along its front, the green before it and the
 road beyond the green; the footprint is read as the roof's outline, the glass hall set back under it, and the
 apron behind, the fountains' places and what stands on the green are my own. The look is from frames of three
 visitors' videos (YouTube ids nqCU9Weu604, RNlwc__Adl8, nPDjepQdhtA):

   the hall       a box of grey-blue glass in a grid, grey panelled sides, doors marked for departure and arrival
   the roof       a great grey roof sweeping up and far out over the drop-off road, dark boards under it, the
                  airport's name on its edge
   the arcade     a cream arcade of tall scalloped arches under a pierced screen, across the road, carrying the roof
   the road       the drop-off lane under the roof, yellow and black kerbs, steel rails by the doors, parked cars
   the green      lawns, two round fountains in rings of flowers, palms, the national flag on a tall mast,
                  a blue board of directions, lamps
   the apron      concrete behind the hall, one white aircraft standing on it (no airline's colours)
*/

const AREA = 'kanpur_grid_s7_e9';
const O: P2 = [104, 285.5], U: P2 = [0.870, 0.493], N: P2 = [-0.493, 0.870];   // O the front's middle, N out to the green
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * N[0] + (z - O[1]) * N[1]];
const HU = 48, V0 = -105, V1 = -6, HH = 12.6;                      // the glass hall: half-length, back, front, height
const FOUNT: P2[] = [[-15, 37], [15, 37]];
export const KANPUR_AIRPORT: Building[] = [];
let ON = false;

/** before the city is built: the map's box for the terminal out, the hall kept for collision, the green's own trees planted */
export function prepareKanpurAirport(map: MapData): void {
  KANPUR_AIRPORT.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  clearQuad(W(-60, -185), W(60, -185), W(-60, 66), 8);
  const inZone = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return u > -62 && u < 62 && v > -180 && v < 66; };
  map.buildings = map.buildings.filter((b) => !inZone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  for (const p of map.parks) { const cx = p.pts.reduce((s, q) => s + q[0], 0) / p.pts.length, cz = p.pts.reduce((s, q) => s + q[1], 0) / p.pts.length; if (inZone(cx, cz)) (p as { kind?: string }).kind = 'woods'; }
  KANPUR_AIRPORT.push({ pts: [W(-HU, V0), W(HU, V0), W(HU, V1), W(-HU, V1)], h: HH, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-44, 24], [-36, 50], [-48, 40], [44, 24], [36, 50], [48, 40], [0, 56], [-28, 58], [28, 58]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'airport' });
}

export class KanpurAirport {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): KanpurAirport | null { return map.area === AREA && ON ? new KanpurAirport() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), CREAM = '#ece4d0', GREY = '#aeb4ba', ROOF = '#8f969c';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const sign = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.05, alpha = false): void => { const mat = bannerMat(t, NIGHT ? 0.6 : glow); if (alpha) { mat.transparent = false; mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const back: P2 = [-N[0], -N[1]], left: P2 = [-U[0], -U[1]];
    // ---- the hall: grey-blue glass in a grid on the front and back, grey panelled sides, doors marked for departure and arrival
    box(0, HH / 2, (V0 + V1) / 2, HU * 2 - 0.2, HH, V1 - V0 - 0.2, '#5f7482');
    { const glass = (doors: boolean): THREE.CanvasTexture => { const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 256; const c = cv.getContext('2d')!; const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, NIGHT ? '#c9b88a' : '#6f8a9a'); gr.addColorStop(1, NIGHT ? '#e8d8a8' : '#4d6676'); c.fillStyle = gr; c.fillRect(0, 0, 2048, 256);
        c.strokeStyle = '#d8dde2'; c.lineWidth = 3; for (let x = 0; x <= 2048; x += 42.6) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); } for (const y of [2, 70, 140, 200]) { c.beginPath(); c.moveTo(0, y); c.lineTo(2048, y); c.stroke(); }
        if (doors) for (const [x, t, col] of [[560, 'प्रस्थान · DEPARTURE', '#1f4f8f'], [1490, 'आगमन · ARRIVAL', '#1f7a43']] as [number, string, string][]) { c.fillStyle = NIGHT ? '#fff2c8' : '#2c3a44'; c.fillRect(x - 60, 200, 120, 56); c.strokeStyle = '#e8ecef'; c.strokeRect(x - 60, 200, 120, 56); c.beginPath(); c.moveTo(x, 200); c.lineTo(x, 256); c.stroke(); c.fillStyle = col; c.fillRect(x - 130, 150, 260, 42); c.fillStyle = '#ffffff'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText(t, x, 180); }
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      sign(0, HH / 2, V1 + 0.05, HU * 2, HH, glass(true), N, 0.08); sign(0, HH / 2, V0 - 0.05, HU * 2, HH, glass(false), back, 0.08);
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = GREY; c.fillRect(0, 0, 1024, 256); c.strokeStyle = '#8c9298'; c.lineWidth = 3; for (let x = 0; x <= 1024; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); } for (let y = 0; y <= 256; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y); c.stroke(); } c.fillStyle = NIGHT ? '#e8d8a8' : '#4d6676'; c.fillRect(0, 70, 1024, 50);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; sign(HU + 0.05, HH / 2, (V0 + V1) / 2, V1 - V0, HH, t, U); sign(-HU - 0.05, HH / 2, (V0 + V1) / 2, V1 - V0, HH, t, left); }
    // ---- the roof: flat over the hall, then sweeping up and out over the road, dark boards under it, the name on its edge
    box(0, HH + 0.5, (V0 + V1) / 2 - 1, HU * 2 + 10, 1.0, V1 - V0 + 6, ROOF);
    { const v0 = V1 - 1, v1 = 12, y0 = HH + 0.5, y1 = 17.4, len = Math.hypot(v1 - v0, y1 - y0), a = Math.atan2(y1 - y0, v1 - v0), [x, z] = W(0, (v0 + v1) / 2);
      const M = new THREE.Matrix4().makeTranslation(x, (y0 + y1) / 2, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(a));
      g.add(new THREE.BoxGeometry(HU * 2 + 10, 0.9, len), ROOF, M); g.add(new THREE.BoxGeometry(HU * 2 + 9.6, 0.12, len - 0.4), '#5a4030', M.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.5, 0)));
      box(0, y1 + 0.1, v1 + 0.2, HU * 2 + 10, 1.7, 0.5, '#c8ccd0');
      sign(0, y1 + 0.1, v1 + 0.47, 34, 1.6, banner(2048, 96, '#c8ccd0', '#c8ccd0', [{ text: 'कानपुर हवाई अड्डा   ·   KANPUR AIRPORT', size: 78, color: '#1f3a5f', y: 74 }]), N, 0.2); }
    // ---- the arcade across the road: tall cream piers, scalloped arches between them, a pierced screen above
    { const VA = 8.6, n = 14, pitch = (HU * 2 + 2) / n, top = 15.6; for (let i = 0; i <= n; i++) { const u = -HU - 1 + i * pitch; box(u, 5.0, VA, 1.3, 10.0, 1.3, CREAM); box(u, 0.5, VA, 1.7, 1.0, 1.7, '#d8cfb8'); const [x, z] = W(u, VA); k.solid.push([x, z, 0.9, 10]); }
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = CREAM; c.fillRect(0, 0, 256, 256); c.fillStyle = '#b8ad94';
      for (let y = 0; y < 3; y++) for (let x = 0; x < 9; x++) { c.beginPath(); c.arc(14 + x * 28.5, 12 + y * 20, 6, 0, 7); c.fill(); }
      c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(22, 256); c.lineTo(22, 150); for (let j = 0; j < 5; j++) c.arc(22 + 21.2 * (2 * j + 1), 150 - Math.sin(((j + 0.5) / 5) * Math.PI) * 50, 21.2, Math.PI, 0); c.lineTo(234, 256); c.fill(); c.globalCompositeOperation = 'source-over';
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); sign(0, (top + 4.4) / 2, VA, HU * 2 + 2, top - 4.4, t, N, 0.05, true);
      box(0, top + 0.2, VA, HU * 2 + 3.4, 0.5, 1.5, '#d8cfb8'); }
    // ---- the drop-off: paving by the doors, steel rails, yellow and black kerbs, a strip of parked cars
    mb.polygon([W(-56, V1), W(56, V1), W(56, 1.2), W(-56, 1.2)], 0.12, C('#c9c4b8')); mb.polygon([W(-56, 1.2), W(56, 1.2), W(56, 7.4), W(-56, 7.4)], 0.04, C('#6f7175')); mb.polygon([W(-56, 7.4), W(56, 7.4), W(56, 17), W(-56, 17)], 0.1, C('#b9b4a8'));
    for (const v of [1.2, 7.4, 17]) for (let u = -56; u < 56; u += 1.6) box(u + 0.8, 0.13, v, 1.6, 0.26, 0.3, Math.round(u / 1.6) % 2 ? '#f2c41c' : '#1c1c1c');
    for (const u of [-27, -15, 22, 34]) { k.rail([W(u - 4, -1.2), W(u + 4, -1.2)], 1.0, '#c8ccd0'); k.rail([W(u - 4, -3.6), W(u + 4, -3.6)], 1.0, '#c8ccd0'); }
    { const car = (u: number, v: number, col: string): void => { box(u, 0.62, v, 4.2, 0.75, 1.8, col); box(u - 0.2, 1.28, v, 2.3, 0.6, 1.6, '#27323a'); for (const du of [-1.35, 1.35]) for (const dv of [-0.92, 0.92]) { const [x, z] = W(u + du, v + dv); g.add(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 10), '#18181a', new THREE.Matrix4().makeTranslation(x, 0.33, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); } const [x, z] = W(u, v); k.solid.push([x, z, 2.0, 1.5]); };
      const cols = ['#f1f1ee', '#c8ccd0', '#f1f1ee', '#3a3d40', '#a01f1f', '#f1f1ee', '#2a4a7a', '#c8ccd0']; for (let i = 0; i < 8; i++) car(-40 + i * 11.5 + (i % 3) * 1.5, 13.6, cols[i]); }
    // ---- the green: lawns, two round fountains in rings of flowers, palms, the flag on its mast, a blue board, lamps
    mb.polygon([W(-56, 17), W(56, 17), W(56, 64), W(-56, 64)], 0.05, C('#5f8a3c')); mb.polygon([W(-2, 17), W(2, 17), W(2, 64), W(-2, 64)], 0.07, C('#c9998c'));
    for (const [fu, fv] of FOUNT) { const [x, z] = W(fu, fv); mb.disc(x, z, 9.5, 0.07, C('#c9c4b8'), 28); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; k.shrub(x + Math.cos(a) * 8, z + Math.sin(a) * 8, ['#c2262d', '#f2c41c', '#e86aa0', '#7a3fb0'][i % 4], 0.55); }
      g.cyl(x, 0, z, 4.4, 0.6, '#d8d2c4', 24); mb.disc(x, z, 4.0, 0.62, C('#4aa8c8'), 24); g.cyl(x, 0.6, z, 1.5, 0.7, '#d8d2c4', 16).cyl(x, 1.3, z, 0.25, 0.9, '#d8d2c4', 8); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.rod([x + Math.cos(a) * 0.3, 2.2, z + Math.sin(a) * 0.3], [x + Math.cos(a) * 1.3, 2.9, z + Math.sin(a) * 1.3], '#dff2fa', 0.05); k.rod([x + Math.cos(a) * 1.3, 2.9, z + Math.sin(a) * 1.3], [x + Math.cos(a) * 2.6, 0.7, z + Math.sin(a) * 2.6], '#dff2fa', 0.04); }
      k.solid.push([x, z, 4.4, 1]); mb.polygon([W(fu > 0 ? 2 : fu + 9, fv - 1.2), W(fu > 0 ? fu - 9 : -2, fv - 1.2), W(fu > 0 ? fu - 9 : -2, fv + 1.2), W(fu > 0 ? 2 : fu + 9, fv + 1.2)], 0.07, C('#c9998c'));
      if (NIGHT) k.bulbs.add(x, 2.4, z, '#9fe0ff', -1, 9); for (const d of [-12, 12]) { const [px, pz] = W(fu + d * (fu > 0 ? 1 : -1) * 0.9 + (fu > 0 ? 6 : -6), fv + d); k.palm(px, pz); } }
    { const [x, z] = W(0, 26); g.cyl(x, 0, z, 1.6, 0.5, '#d8d2c4', 12).cyl(x, 0.5, z, 0.16, 24, '#c8ccd0', 8, 0.09); k.solid.push([x, z, 1.6, 2]); const [fx, fz] = W(1.9, 26); for (const [dy, col] of [[0.8, '#ff9933'], [0, '#ffffff'], [-0.8, '#138808']] as [number, string][]) g.box(fx, 23.2 + dy, fz, 3.6, 0.8, 0.04, col, ry); g.add(new THREE.TorusGeometry(0.28, 0.05, 5, 14), '#1c2a7a', new THREE.Matrix4().makeTranslation(fx, 23.2, fz).multiply(new THREE.Matrix4().makeRotationY(ry))); }
    sign(-46, 5.2, 60, 4.6, 2.4, banner(768, 400, '#1f4fa0', '#ffffff', [{ text: '← प्रस्थान · Departure', size: 60, color: '#ffffff', y: 95 }, { text: '← Pick up / Drop off', size: 60, color: '#ffffff', y: 195 }, { text: 'पार्किंग · Parking →', size: 60, color: '#ffffff', y: 295 }]), N, 0.1); { const [x, z] = W(-46, 59.9); g.cyl(x, 0, z, 0.1, 4.2, '#c8ccd0', 6); k.solid.push([x, z, 0.3, 5]); }
    for (let u = -48; u <= 48; u += 16) { const [x, z] = W(u, 19); k.lamp(x, z, 6); const [x2, z2] = W(u + 8, 62); k.lamp(x2, z2, 6); }
    for (const u of [-52, 52]) k.hedge([W(u, 19), W(u, 62)], 0.8, 1.0, '#3f7a34');
    // ---- the apron: concrete behind the hall, one white aircraft standing on it
    mb.polygon([W(-90, -185), W(90, -185), W(90, V0 - 3), W(-90, V0 - 3)], 0.05, C('#a8a8a4')); for (const u of [-40, 0, 40]) mb.polygon([W(u - 0.15, -180), W(u + 0.15, -180), W(u + 0.15, V0 - 8), W(u - 0.15, V0 - 8)], 0.07, C('#f2c41c'));
    { const [x, z] = W(6, -142), M = new THREE.Matrix4().makeTranslation(x, 3.3, z).multiply(new THREE.Matrix4().makeRotationY(ry)), at = (dx: number, dy: number, dz: number): THREE.Matrix4 => M.clone().multiply(new THREE.Matrix4().makeTranslation(dx, dy, dz)), RZ = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
      g.add(new THREE.CylinderGeometry(1.75, 1.75, 26, 14), '#f4f4f1', M.clone().multiply(RZ)); g.add(new THREE.SphereGeometry(1.75, 14, 10), '#f4f4f1', at(13, 0, 0).multiply(new THREE.Matrix4().makeScale(1.9, 1, 1))); g.add(new THREE.ConeGeometry(1.75, 7, 14), '#f4f4f1', at(-16.5, 0.5, 0).multiply(RZ));
      g.add(new THREE.BoxGeometry(4.2, 0.35, 28), '#e4e6e8', at(0.5, -0.6, 0)); g.add(new THREE.BoxGeometry(2.4, 0.25, 10), '#e4e6e8', at(-16.5, 1.0, 0)); g.add(new THREE.BoxGeometry(4.4, 5.6, 0.3), '#1f4f8f', at(-16.3, 3.6, 0).multiply(new THREE.Matrix4().makeRotationZ(0.35)));
      for (const s of [-1, 1]) { g.add(new THREE.CylinderGeometry(0.85, 0.75, 3.2, 12), '#8f969c', at(1.6, -1.5, s * 5.2).multiply(RZ)); g.add(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 6), '#3a3d40', at(-0.5, -2.2, s * 2.2)); g.add(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 10), '#18181a', at(-0.5, -2.75, s * 2.2).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); }
      g.add(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), '#3a3d40', at(10.5, -2.2, 0)); g.add(new THREE.CylinderGeometry(0.4, 0.4, 0.4, 10), '#18181a', at(10.5, -2.9, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); g.add(new THREE.BoxGeometry(22, 0.5, 0.06), '#27323a', at(1, 0.5, 1.72)); g.add(new THREE.BoxGeometry(22, 0.5, 0.06), '#27323a', at(1, 0.5, -1.72));
      k.solid.push([x, z, 9, 6]); }
    k.finish();
  }
}
