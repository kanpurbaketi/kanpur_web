import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Dhruv Teela (the fiftieth of Kanpur's places built from references, 2026-12-29), the mound at Bithoor where the
 child Dhruv is said to have done his penance. It lay north of the Bithoor Town part, so a new map part is added
 for it (kanpur_grid_n13_w4, "Bithoor North", declared by hand and built with build_part.py). OpenStreetMap has
 nothing of it; Wikipedia's coordinates put it at the end of a village lane, so it is set there on open ground of
 about 58 by 46 m, and the arrangement and every size are my own. The game's ground is flat, so the mound itself
 is not raised. The look is from frames of two visitors' videos (YouTube ids DaxYF6jpO7s, Bny7KnfdHr4):

   the old temple   a high whitewashed block like a small fort, plain walls streaked with age, a turret at each
                    corner, the doorway in a tall panel under a cusped arch with a blue and yellow frame
   the ashram hall  low, with a yellow arched front, red writing over it and an orange room inside
   the open shrine  red pillars under a flat roof, a Shiva linga with Nandi before it
   the yard         bare sandy earth, a round well, a red hand pump, a low brick parapet on the river side,
                    old trees, saffron flags, a name board where the lane comes in
*/

const AREA = 'kanpur_grid_n13_w4';
const W = (u: number, v: number): P2 => [220 + u, 330 - v];                   // u east, v north
const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
const TM: [number, number, number, number] = [-8, 6, 8, 20], HL: [number, number, number, number] = [12, 25, 3, 12], TH = 8.5, HH = 4.4;
export const DHRUV_TEELA: Building[] = [];
let ON = false;

/** before the city is built: the ground cleared, the temple and hall kept for collision, old trees planted, the vendors kept off */
export function prepareDhruvTeela(map: MapData): void {
  DHRUV_TEELA.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const u = x - 220, v = 330 - z; return u > -32 && u < 30 && v > -20 && v < 29; };
  map.buildings = map.buildings.filter((b) => !inZone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  DHRUV_TEELA.push({ pts: rect(...TM), h: TH, name: '', kind: 'yes' } as unknown as Building, { pts: rect(...HL), h: HH, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-24, 20], [-26, 6], [-14, 23], [12, 22], [26, 20], [-4, -12], [8, -6], [-22, -13], [20, -10], [-12, 2]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'dhruv' });
  clearQuad(W(-30, -18), W(28, -18), W(-30, 27), 6);
}

export class DhruvTeela {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): DhruvTeela | null { return map.area === AREA && ON ? new DhruvTeela() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, WHITE = '#e9e6dc', RED = '#b3261e';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, 0); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, face: 's' | 'n' | 'e' | 'w', glow = 0.05): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.4 : glow)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face]; this.group.add(m); };
    // ---- the yard: bare sandy earth, the way in from the lane
    mb.polygon(rect(-30, 28, -18, 27), 0.05, C('#c9b592')); mb.polygon([W(20, -18), W(26, -18), W(27, -24), W(23, -25)], 0.05, C('#c9b592'));
    for (const [u, v, r] of [[-6, -4, 6], [14, -10, 4], [-20, 14, 5], [4, 24, 4]] as [number, number, number][]) { const [x, z] = W(u, v); mb.disc(x, z, r, 0.07, C('#bfa983'), 14); }
    // ---- the old temple: a high whitewashed block, corner turrets, the doorway in a tall panel under a cusped arch
    { const [u0, u1, v0, v1] = TM, um = (u0 + u1) / 2, vm = (v0 + v1) / 2, su = u1 - u0, sv = v1 - v0; box(um, TH / 2, vm, su, TH, sv, WHITE); box(um, TH + 0.25, vm, su + 0.3, 0.5, sv + 0.3, '#dcd8cc');
      for (const u of [u0, u1]) for (const v of [v0, v1]) { const [x, z] = W(u, v); g.cyl(x, 0, z, 0.8, TH + 0.5, WHITE, 8).cyl(x, TH + 0.5, z, 0.95, 0.25, '#dcd8cc', 8).cyl(x, TH + 0.75, z, 0.8, 1.1, WHITE, 8, 0.1); k.solid.push([x, z, 0.85, TH]); }
      const wall = (door: boolean): THREE.Texture => { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640; const c = cv.getContext('2d')!; c.fillStyle = WHITE; c.fillRect(0, 0, 1024, 640);
        for (let i = 0; i < 46; i++) { const x = (i * 97) % 1024, w = 6 + (i * 13) % 26, h = 80 + (i * 53) % 380; const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(70,70,62,0.34)'); gr.addColorStop(1, 'rgba(70,70,62,0)'); c.fillStyle = gr; c.fillRect(x, 0, w, h); }
        c.fillStyle = 'rgba(90,100,70,0.22)'; c.fillRect(0, 590, 1024, 50);
        if (door) { c.fillStyle = '#f1eee6'; c.fillRect(352, 90, 320, 550); c.strokeStyle = '#c9c4b6'; c.lineWidth = 6; c.strokeRect(352, 90, 320, 550); c.fillStyle = '#d6d2c6'; c.beginPath(); c.moveTo(392, 640); c.lineTo(392, 330); for (let i = 0; i < 7; i++) { const a0 = Math.PI - (i / 7) * Math.PI, a1 = Math.PI - ((i + 1) / 7) * Math.PI, am = (a0 + a1) / 2; c.arc(512 + Math.cos(am) * 104, 330 - Math.sin(am) * 110, 30, a0 + 0.6, a1 - 0.6, true); } c.lineTo(632, 640); c.fill();
          c.fillStyle = '#2a6fc2'; c.fillRect(440, 440, 144, 200); c.fillStyle = '#e8b81c'; c.fillRect(450, 450, 124, 190); c.fillStyle = '#3a1c12'; c.fillRect(462, 462, 100, 178); c.fillStyle = RED; c.fillRect(440, 426, 144, 14); c.fillStyle = '#b9b4a6'; c.fillRect(470, 130, 84, 110); c.fillStyle = '#8f8a7c'; c.fillRect(482, 142, 60, 86); }
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const td = wall(true), tp = wall(false); plane(um, TH / 2, v0 - 0.03, su - 1.5, TH, td, 's'); plane(um, TH / 2, v1 + 0.03, su - 1.5, TH, tp, 'n'); plane(u1 + 0.03, TH / 2, vm, sv - 1.5, TH, tp, 'e'); plane(u0 - 0.03, TH / 2, vm, sv - 1.5, TH, tp, 'w');
      for (let i = 0; i < 2; i++) box(um, 0.08 + i * 0.14, v0 - 0.9 + i * 0.36, 3.2, 0.15, 0.4, '#d6d2c6');
      const [x, z] = W(um, vm); g.cyl(x, TH + 0.5, z, 1.6, 0.4, WHITE, 8).cyl(x, TH + 0.9, z, 1.5, 1.4, WHITE, 12, 0.5).cyl(x, TH + 2.3, z, 0.05, 2.4, '#8a8478', 5); g.box(x + 0.45, TH + 4.35, z, 0.9, 0.55, 0.03, '#e8721c', 0); if (NIGHT) { const [bx, bz] = W(um, v0 - 2); k.bulbs.add(bx, 3.6, bz, '#ffe2a8', -1, 9); } }
    // ---- the ashram hall: low, a yellow arched front with red writing, an orange room inside (painted)
    { const [u0, u1, v0, v1] = HL, um = (u0 + u1) / 2, vm = (v0 + v1) / 2; box(um, HH / 2, vm, u1 - u0, HH, v1 - v0, '#f1ecd8'); box(um, HH + 0.1, vm, u1 - u0 + 0.5, 0.2, v1 - v0 + 0.5, '#d9d2b8');
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 352; const c = cv.getContext('2d')!; c.fillStyle = '#f1ecd8'; c.fillRect(0, 0, 1024, 352); c.fillStyle = '#e88a2a'; c.fillRect(70, 110, 884, 242); c.fillStyle = '#c96a1c'; c.fillRect(70, 300, 884, 52);
      c.fillStyle = '#e8c81c'; c.fillRect(380, 170, 110, 180); c.fillStyle = '#7a5a1c'; c.fillRect(392, 182, 86, 168); c.fillStyle = '#5f7482'; c.fillRect(540, 180, 150, 110); c.strokeStyle = RED; c.lineWidth = 6; c.strokeRect(540, 180, 150, 110); c.fillStyle = RED; c.fillRect(330, 170, 30, 180); c.fillRect(510, 170, 20, 180);
      c.fillStyle = '#f2e21c'; c.beginPath(); c.moveTo(0, 0); c.lineTo(1024, 0); c.lineTo(1024, 110); c.lineTo(954, 110); c.quadraticCurveTo(940, 60, 880, 56); c.lineTo(144, 56); c.quadraticCurveTo(84, 60, 70, 110); c.lineTo(0, 110); c.fill(); c.fillStyle = '#f6f2e6'; c.fillRect(0, 110, 70, 242); c.fillRect(954, 110, 70, 242);
      c.fillStyle = RED; c.textAlign = 'center'; c.font = 'bold 40px sans-serif'; c.fillText('॥ श्री राम समर्थ ॥', 512, 42); c.fillStyle = '#e8721c'; c.fillRect(110, 66, 804, 36); c.fillStyle = '#fff6d8'; c.font = 'bold 24px sans-serif'; c.fillText('ध्रुव टीला आश्रम · समाधि मन्दिर', 512, 93);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(um, HH / 2, v0 - 0.03, u1 - u0, HH, t, 's', 0.08); }
    // ---- the open shrine: red pillars under a flat roof, the linga and Nandi
    { const cu = -20, cv2 = 3; box(cu, 0.15, cv2, 6.4, 0.3, 6.4, '#d6d2c6'); for (const du of [-2.8, 2.8]) for (const dv of [-2.8, 2.8]) { box(cu + du, 1.75, cv2 + dv, 0.4, 2.9, 0.4, RED); const [x, z] = W(cu + du, cv2 + dv); k.solid.push([x, z, 0.3, 3.4]); }
      box(cu, 3.35, cv2, 7.0, 0.3, 7.0, '#e9e6dc'); box(cu, 3.55, cv2, 7.2, 0.1, 7.2, RED); box(cu, 0.55, cv2 + 2.9, 6.0, 0.5, 0.5, RED);
      const [x, z] = W(cu, cv2 + 0.6); g.box(x, 0.65, z, 1.1, 0.7, 1.1, '#c9756a', 0); g.cyl(x, 1.0, z, 0.62, 0.14, '#3a3a3c', 14).cyl(x, 1.14, z, 0.22, 0.45, '#2a2a2c', 10); g.sphere(x, 1.6, z, 0.22, '#2a2a2c'); k.solid.push([x, z, 0.7, 1.4]);
      const [nx, nz] = W(cu, cv2 - 1.2); g.box(nx, 0.5, nz, 0.6, 0.4, 0.9, '#d6d2c6', 0); g.sphere(nx, 0.92, nz, 0.3, '#d8a84a', 0.8, 0.8, 1.3); g.sphere(nx, 1.12, nz - 0.42, 0.18, '#d8a84a'); }
    // ---- the well, the hand pump, the brick parapet on the river side, flags, lamps, benches, the name board
    { const [x, z] = W(-12, -9); g.cyl(x, 0, z, 1.5, 0.7, '#a9a294', 16).cyl(x, 0.7, z, 1.2, 0.02, '#1f2a2c', 16); k.solid.push([x, z, 1.5, 0.8]); mb.disc(x, z, 2.6, 0.08, C('#b5ae9f'), 16);
      const [px, pz] = W(-7.5, -10.5); g.box(px, 0.1, pz, 1.4, 0.2, 1.4, '#a9a294', 0); g.cyl(px, 0.2, pz, 0.09, 1.0, RED, 8).cyl(px, 1.2, pz, 0.13, 0.3, RED, 8); k.rod([px, 1.4, pz], [px + 0.8, 1.0, pz], RED, 0.03); k.rod([px, 1.05, pz], [px - 0.3, 0.95, pz], RED, 0.035); k.solid.push([px, pz, 0.3, 1.5]); }
    mb.slab([W(-30, 26.6), W(28, 26.6)], 0.5, 0, 0.75, C('#9a6a50')); mb.slab([W(-30, 26.6), W(28, 26.6)], 0.6, 0.75, 0.85, C('#b9b2a2')); k.rings.push({ ring: [W(-30, 26.6), W(28, 26.6)], h: 0.9, thin: true });
    for (const [u, v] of [[-14, 6], [10, 6], [-24, -6]] as P2[]) { const [x, z] = W(u, v); g.cyl(x, 0, z, 0.03, 5.2, '#8a8478', 5); g.box(x + 0.5, 4.9, z, 1.0, 0.6, 0.03, '#e8721c', 0); }
    for (const [u, v] of [[-11, -1], [18, -4], [-22, 22], [16, 20]] as P2[]) { const [x, z] = W(u, v); k.solarLamp(x, z); }
    for (const [u, v, r] of [[2, -8, 0], [-16, 16, Math.PI / 2]] as [number, number, number][]) { const [x, z] = W(u, v); k.bench(x, z, r); }
    { for (const du of [-1.4, 1.4]) { const [x, z] = W(19 + du, -19); g.cyl(x, 0, z, 0.05, 2.6, '#55504a', 6); } plane(19, 2.0, -19.06, 3.4, 1.3, banner(1024, 392, '#f6e8c0', RED, [{ text: 'ध्रुव टीला', size: 150, color: RED, y: 160 }, { text: 'DHRUV TEELA · BITHOOR', size: 62, color: '#3a2a1c', y: 260 }, { text: 'भक्त ध्रुव की तपोस्थली', size: 62, color: '#3a2a1c', y: 345 }]), 's', 0.1); }
    k.finish();
  }
}
