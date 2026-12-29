import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 The Cawnpore Kotwali (the fifty-fifth of Kanpur's places built from references, 2026-12-29), the old city
 police station at Bada Chauraha, in the Coolie Bazar part. OpenStreetMap has nothing of it; a visitor's video
 shows it across the road from Z Square on the road to the Kachehri, so it is set by estimate on that road's
 east side about 40 m north of the mall's corner, on a plot of 38 by 24 m with every house that reaches onto it
 taken out. Its sizes are my own. The look is from frames of that video (YouTube id Ts9gTUNEOqA) and one frame
 of a news video (hreLS1j6wco):

   the building   two floors in white with red trim: red-framed openings below, deep verandahs with white
                  balustrades above, a scalloped parapet with little domed kiosks at the corners
   the middle     a taller block with CAWNPORE KOTWALI in grey letters, the gateway under it between pillars
                  painted red over blue, and a square clock tower above with a clock on each face and a kiosk
   the front      a green and black railing along the road, a blue police board, two jeeps, a barrier, lamps
*/

const AREA = 'kidwai_nagar_3';
const O: P2 = [-136, 522], U: P2 = [0.6, -0.8], N: P2 = [0.8, 0.6];              // u along the road, v into the plot
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const HU = 17, V0 = 9, V1 = 22, H = 9.4;
export const KOTWALI: Building[] = [];
let ON = false;

/** before the city is built: every house that reaches onto the plot taken out, the building kept for collision, the vendors kept off */
export function prepareKotwali(map: MapData): void {
  KOTWALI.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1]; return Math.abs(u) < HU + 3 && v > 4.5 && v < V1 + 3; };
  map.buildings = map.buildings.filter((b) => !b.pts.some((p) => inZone(p[0], p[1])));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  KOTWALI.push({ pts: [W(-HU, V0), W(HU, V0), W(HU, V1), W(-HU, V1)], h: H, name: '', kind: 'yes' } as unknown as Building);
  clearQuad(W(-HU - 2, 4), W(HU + 2, 4), W(-HU - 2, V1 + 2), 5);
}

export class Kotwali {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): Kotwali | null { return map.area === AREA && ON ? new Kotwali() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), WHITE = '#f3f1ea', RED = '#c2261e', BLUE = '#1f3f9f', vm = (V0 + V1) / 2;
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const OUT: P2 = [-N[0], -N[1]], IN: P2 = [N[0], N[1]], UP: P2 = [U[0], U[1]], UM: P2 = [-U[0], -U[1]];
    const kiosk = (u: number, y: number, v: number, s: number): void => { const [x, z] = W(u, v); g.box(x, y + 0.1 * s, z, 1.5 * s, 0.2 * s, 1.5 * s, WHITE, ry); for (const du of [-0.55, 0.55]) for (const dv of [-0.55, 0.55]) { const [px, pz] = W(u + du * s, v + dv * s); g.cyl(px, y + 0.2 * s, pz, 0.08 * s, 1.0 * s, RED, 6); } g.box(x, y + 1.28 * s, z, 1.7 * s, 0.16 * s, 1.7 * s, RED, ry); g.cyl(x, y + 1.36 * s, z, 0.75 * s, 0.7 * s, WHITE, 10, 0.2 * s).cyl(x, y + 2.06 * s, z, 0.04 * s, 0.4 * s, RED, 5); };
    mb.polygon([W(-HU - 2, 4.2), W(HU + 2, 4.2), W(HU + 2, V1 + 2), W(-HU - 2, V1 + 2)], 0.05, C('#a8a297'));
    // ---- the building: white with red trim, red-framed openings below, deep verandahs with balustrades above, the scalloped parapet
    box(0, H / 2, vm, HU * 2, H, V1 - V0, WHITE); box(0, H + 0.25, vm, HU * 2 + 0.4, 0.5, V1 - V0 + 0.4, WHITE);
    { const front = (road: boolean): THREE.Texture => { const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 640; const c = cv.getContext('2d')!; c.fillStyle = WHITE; c.fillRect(0, 0, 2048, 640); c.fillStyle = RED; c.fillRect(0, 300, 2048, 10); c.fillRect(0, 56, 2048, 8); c.fillRect(0, 610, 2048, 30);
        for (let i = 0; i < 34; i++) { c.fillStyle = i % 2 ? RED : '#e9b9b2'; c.beginPath(); c.arc(30 + i * 60.2, 56, 26, Math.PI, 0); c.fill(); }
        for (let i = 0; i < 10; i++) { const x = 44 + i * 200; if (road && (i === 4 || i === 5)) continue; c.fillStyle = RED; c.fillRect(x - 6, 90, 132, 196); c.fillStyle = '#3a3230'; c.fillRect(x + 6, 102, 108, 184); c.fillStyle = WHITE; c.fillRect(x + 6, 226, 108, 60); c.fillStyle = '#c9c4b6'; for (let j = 0; j < 8; j++) c.fillRect(x + 12 + j * 13.4, 232, 6, 48); c.fillStyle = RED; c.fillRect(x + 6, 222, 108, 6);
          c.fillStyle = RED; c.fillRect(x + 4, 350, 112, 210); c.fillStyle = '#4a5a66'; c.fillRect(x + 14, 360, 92, 200); c.strokeStyle = WHITE; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 60, 360); c.lineTo(x + 60, 560); c.moveTo(x + 14, 440); c.lineTo(x + 106, 440); c.stroke(); c.fillStyle = RED; c.fillRect(x + 150, 320, 14, 290); c.fillRect(x + 150, 70, 14, 230); }
        if (road) { c.fillStyle = WHITE; c.fillRect(820, 0, 408, 640); c.fillStyle = RED; c.fillRect(820, 300, 408, 10); c.fillStyle = '#8f8d86'; c.textAlign = 'center'; c.font = 'bold 54px sans-serif'; c.fillText('CAWNPORE KOTWALI', 1024, 250); c.fillStyle = RED; c.fillRect(870, 80, 308, 8); c.fillRect(870, 176, 308, 8);
          c.fillStyle = '#2a2624'; c.fillRect(900, 350, 248, 290); c.fillStyle = RED; c.fillRect(860, 330, 52, 310); c.fillRect(1136, 330, 52, 310); c.fillRect(860, 330, 328, 26); c.fillStyle = BLUE; c.fillRect(860, 490, 52, 150); c.fillRect(1136, 490, 52, 150); }
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      plane(0, H / 2, V0 - 0.04, HU * 2, H, front(true), OUT, 0.07); plane(0, H / 2, V1 + 0.04, HU * 2, H, front(false), IN, 0.07);
      const side = front(false); side.repeat.set((V1 - V0) / (HU * 2) * 1.0, 1); side.offset.set(0.02, 0); plane(HU + 0.04, H / 2, vm, V1 - V0, H, side, UP, 0.07); plane(-HU - 0.04, H / 2, vm, V1 - V0, H, side, UM, 0.07); }
    for (const su of [-1, 1]) for (const v of [V0 + 0.9, V1 - 0.9]) kiosk(su * (HU - 0.9), H + 0.5, v, 1);
    // ---- the middle: the taller block, the clock tower above with a clock on each face and a kiosk on top
    { box(0, H + 1.2, V0 + 3.2, 7.4, 2.4, 6.4, WHITE); box(0, H + 2.5, V0 + 3.2, 7.8, 0.3, 6.8, RED); for (const du of [-3.2, 3.2]) kiosk(du, H + 2.65, V0 + 0.9, 0.8);
      const TB = H + 2.6, TT = 19.5, tv = V0 + 3.6; box(0, (TB + TT) / 2, tv, 3.6, TT - TB, 3.6, WHITE); for (const y of [TB + 1.6, TT - 2.2, TT]) box(0, y, tv, 4.1, 0.25, 4.1, RED);
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = WHITE; c.fillRect(0, 0, 256, 256); c.fillStyle = RED; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.fill(); c.fillStyle = NIGHT ? '#fff4d0' : '#f6f4ec'; c.beginPath(); c.arc(128, 128, 90, 0, 7); c.fill(); c.strokeStyle = '#1c1c1e'; c.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.beginPath(); c.moveTo(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70); c.lineTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84); c.stroke(); } c.lineWidth = 9; c.beginPath(); c.moveTo(128, 128); c.lineTo(168, 100); c.stroke(); c.lineWidth = 6; c.beginPath(); c.moveTo(128, 128); c.lineTo(110, 60); c.stroke();
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const cy = TT - 4.4; plane(0, cy, tv - 1.83, 2.4, 2.4, t, OUT, 0.12); plane(0, cy, tv + 1.83, 2.4, 2.4, t, IN, 0.12); plane(1.83, cy, tv, 2.4, 2.4, t, UP, 0.12); plane(-1.83, cy, tv, 2.4, 2.4, t, UM, 0.12);
      for (const [du, dv] of [[0, -1.82], [0, 1.82], [-1.82, 0], [1.82, 0]] as P2[]) box(du, TT - 1.1, tv + dv, du ? 0.06 : 1.0, 1.4, du ? 1.0 : 0.06, '#3a3230');
      kiosk(0, TT + 0.1, tv, 1.7); if (NIGHT) { const [x, z] = W(0, V0 - 3); k.bulbs.add(x, 6, z, '#ffe2a8', -1, 14); } }
    // ---- the front: the green and black railing, the blue police board, two jeeps, a barrier, lamps
    for (const [u0, u1] of [[-HU - 2, -4], [4, HU + 2]] as P2[]) { for (let u = u0; u < u1 - 0.05; u += 1.5) box(u + 0.75, 0.55, 4.6, 1.5, 1.0, 0.06, Math.round((u - u0) / 1.5) % 2 ? '#2e7d4f' : '#1c1c1e'); box((u0 + u1) / 2, 0.08, 4.6, u1 - u0, 0.16, 0.3, '#8f8a80'); k.rings.push({ ring: [W(u0, 4.6), W(u1, 4.6)], h: 1.1, thin: true }); }
    { for (const du of [-1.3, 1.3]) { const [x, z] = W(-9 + du, 6); g.cyl(x, 0, z, 0.05, 3.0, '#55504a', 6); } plane(-9, 2.3, 5.94, 3.2, 1.3, banner(1024, 416, BLUE, RED, [{ text: 'थाना कोतवाली', size: 150, color: '#ffffff', y: 170 }, { text: 'कमिश्नरेट कानपुर नगर', size: 78, color: '#f2c41c', y: 290 }, { text: 'POLICE STATION KOTWALI', size: 58, color: '#ffffff', y: 375 }]), OUT, 0.12); }
    for (const u of [8, 13]) { box(u, 0.95, 6.9, 3.6, 1.1, 1.7, '#f1f1ee'); box(u + 0.2, 1.8, 6.9, 2.4, 0.7, 1.6, '#e8e8e4'); box(u + 0.2, 1.8, 6.03, 1.8, 0.5, 0.04, '#27323a'); box(u, 0.95, 6.03, 3.4, 0.25, 0.04, BLUE); box(u + 0.2, 2.25, 6.9, 0.8, 0.16, 0.3, RED); for (const du of [-1.2, 1.2]) for (const dv of [-0.86, 0.86]) { const [x, z] = W(u + du, 6.9 + dv); g.add(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 10), '#18181a', new THREE.Matrix4().makeTranslation(x, 0.36, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); } const [x, z] = W(u, 6.9); k.solid.push([x, z, 1.6, 2]); }
    for (let i = 0; i < 6; i++) box(-2.5 + i, 0.9, 4.6, 1.0, 0.14, 0.14, i % 2 ? '#f2c41c' : '#1c1c1e'); for (const du of [-3.1, 3.1]) box(du, 0.5, 4.6, 0.12, 1.0, 0.12, '#f2c41c');
    for (const u of [-15, 16]) { const [x, z] = W(u, 6.4); k.lamp(x, z, 4.6); }
    k.finish();
  }
}
