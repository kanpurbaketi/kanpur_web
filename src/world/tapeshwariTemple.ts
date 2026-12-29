import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type MapData, type P2 } from './types';

/*
 Tapeshwari Devi Mandir (the forty-eighth of Kanpur's places built from references, 2026-12-29), the old temple
 of the goddess on Birhana Road in the old city, in the Chowk part. OpenStreetMap has nothing of it and no
 coordinates were found for it, and the map has no road by Birhana Road's name, so it is set by estimate on a
 plot of 36 by 30 m on the west side of the part's north-south road, the houses the map has there taken out.
 The look is from frames of three visitors' videos (YouTube ids HAOVrhoUDEY, JGiZEX41k8I, BfBjDwikrgo):

   the lane       stalls either side under coloured sheets, hung with red and gold scarves, trays of offerings
   the gateway    a wall of red iron lattice with an arched way in, the temple's name on a board over it, bells
   the court      white marble with red-brown bands, white walls, an old tree on a platform
   the shrine     a pavilion of pale green pillars on a plinth, rows of brass bells on its beams, steel rails
                  tied all over with red scarves, two gilt lions at the steps, the sanctum behind under a white spire
   the sides      a row of white niches with painted images on one wall, an orange Hanuman shrine on the other
*/

const AREA = 'kidwai_nagar_7';
const W = (a: number, b: number): P2 => [-105 - a, 400 + b];                 // a west from the road's edge, b south
let ON = false;

/** before the city is built: the houses on the plot taken out, the tree planted, the vendors kept off */
export function prepareTapeshwari(map: MapData): void {
  ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const a = -105 - x, b = z - 400; return a > -2 && a < 39 && b > -17 && b < 17; };
  map.buildings = map.buildings.filter((q) => !inZone(q.pts.reduce((s, p) => s + p[0], 0) / q.pts.length, q.pts.reduce((s, p) => s + p[1], 0) / q.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  map.furniture.push({ t: 'tree', p: W(15, 9.5), src: 'tapeshwari' });
  clearQuad(W(-1, -16), W(38, -16), W(-1, 16), 5);
}

export class TapeshwariTemple {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): TapeshwariTemple | null { return map.area === AREA && ON ? new TapeshwariTemple() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, WHITE = '#f1eee6', GREEN = '#b9d3c2', RED = '#b3261e', BRASS = '#c9a23a', STEEL = '#b8bec4';
    this.group = k.group;
    const box = (a: number, y: number, b: number, sa: number, sy: number, sb: number, col: string): void => { const [x, z] = W(a, b); g.box(x, y, z, sa, sy, sb, col, 0); };
    const plane = (a: number, y: number, b: number, w: number, h: number, t: THREE.Texture, face: 'e' | 'w' | 's' | 'n', glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(a, b); m.position.set(x, y, z); m.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face]; this.group.add(m); };
    const thin = (p: P2, q: P2, h: number): void => { k.rings.push({ ring: [W(p[0], p[1]), W(q[0], q[1])], h, thin: true }); };
    const rect = (a0: number, a1: number, b0: number, b1: number): P2[] => [W(a0, b0), W(a1, b0), W(a1, b1), W(a0, b1)];
    const bell = (a: number, y: number, b: number, s = 0.16): void => { const [x, z] = W(a, b); g.cyl(x, y - s * 1.5, z, s, s * 1.5, BRASS, 8, s * 0.35); g.cyl(x, y, z, 0.012, 0.25, '#55504a', 4); };
    // ---- the ground: the lane of brick, the court of white marble with red-brown bands
    mb.polygon(rect(0, 9, -9, 9), 0.05, C('#9c8f80'));
    mb.polygon(rect(9, 36, -15, 15), 0.06, C('#ece9e2'));
    for (let a = 12; a < 36; a += 6) mb.polygon(rect(a, a + 0.35, -15, 15), 0.07, C('#8a3a2c'));
    for (const b of [-7.5, 7.5]) mb.polygon(rect(9, 36, b, b + 0.35), 0.07, C('#8a3a2c'));
    // ---- the lane's stalls: coloured sheets on poles, red and gold scarves hung in rows, trays of offerings
    { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d')!; c.clearRect(0, 0, 512, 256);
      for (let i = 0; i < 16; i++) { c.fillStyle = ['#c21f1f', '#d8432a', '#b3161e', '#e0a21c'][i % 4]; c.fillRect(i * 32 + 2, 0, 28, 190 + (i * 37) % 60); c.fillStyle = '#f2c41c'; c.fillRect(i * 32 + 2, 170 + (i * 37) % 60, 28, 12); c.fillRect(i * 32 + 2, 30, 28, 5); }
      const chunri = new THREE.CanvasTexture(cv); chunri.colorSpace = THREE.SRGBColorSpace;
      const SHEET = ['#d8a81c', '#c2382c', '#2e7fb8', '#d86a1c', '#3c9a5a', '#c2382c'];
      [-6.6, 6.6].forEach((b, s) => { for (let i = 0; i < 3; i++) { const a = 1.6 + i * 2.7, sg = Math.sign(b), [x, z] = W(a, b);
          box(a, 0.45, b, 2.3, 0.9, 2.0, '#6f5540'); box(a, 0.95, b, 2.2, 0.1, 1.9, ['#e8d9b0', '#d9c08a'][i % 2]);
          for (let j = 0; j < 4; j++) { const [tx, tz] = W(a - 0.8 + j * 0.52, b - sg * 0.4); g.cyl(tx, 1.0, tz, 0.2, 0.14, ['#e8a21c', '#c2382c', '#f1eee6', '#e0721c'][(i + j) % 4], 8); }
          for (const da of [-1.15, 1.15]) for (const db of [-1.1, 1.1]) g.cyl(x + da, 0, z + db, 0.035, 2.7, '#6a5a48', 5);
          g.add(new THREE.BoxGeometry(2.6, 0.05, 3.2), SHEET[s * 3 + i], new THREE.Matrix4().makeTranslation(x, 2.72, z - sg * 0.4).multiply(new THREE.Matrix4().makeRotationX(sg * 0.14)));
          plane(a, 1.85, b - sg * 1.05, 2.3, 1.5, chunri, sg > 0 ? 'n' : 's', 0.12, true); k.solid.push([x, z, 1.3, 2]); } });
      // the same scarves tied along the shrine's rails
      for (const [a, b, w, f] of [[18.4, -2.6, 3.0, 'e'], [18.4, 2.6, 3.0, 'e'], [21.5, -5.6, 6, 'n'], [21.5, 5.6, 6, 's']] as [number, number, number, 'e' | 'n' | 's'][]) plane(a, 0.72, b, w, 0.75, chunri, f, 0.12, true); }
    // ---- the gateway: a wall of red iron lattice with an arched way in, the name over it, two bells
    { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384; const c = cv.getContext('2d')!; c.fillStyle = '#e9e2d4'; c.fillRect(0, 0, 1024, 384); c.fillStyle = 'rgba(179,38,30,0.16)'; c.fillRect(40, 120, 944, 264);
      c.strokeStyle = RED; c.lineWidth = 5; for (let i = -400; i < 1100; i += 26) { c.beginPath(); c.moveTo(i, 384); c.lineTo(i + 264, 120); c.stroke(); c.beginPath(); c.moveTo(i, 120); c.lineTo(i + 264, 384); c.stroke(); }
      c.fillStyle = '#e9e2d4'; c.fillRect(0, 0, 1024, 120); c.fillRect(0, 120, 40, 264); c.fillRect(984, 120, 40, 264); c.fillRect(380, 120, 264, 264); c.fillStyle = RED; c.fillRect(0, 108, 1024, 12);
      c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(410, 384); c.lineTo(410, 220); c.arc(512, 220, 102, Math.PI, 0); c.lineTo(614, 384); c.fill(); c.globalCompositeOperation = 'source-over';
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(9, 2.4, 0, 12.8, 4.8, t, 'e', 0.06, true);
      for (const b of [-6.4, 6.4]) { box(9, 2.5, b, 0.5, 5.0, 0.5, '#e9e2d4'); const [x, z] = W(9, b); k.solid.push([x, z, 0.4, 5]); }
      thin([9, -15], [9, -1.3], 4.8); thin([9, 1.3], [9, 15], 4.8); for (const s of [-1, 1]) box(9, 2.2, s * 10.7, 0.3, 4.4, 8.6, WHITE);
      plane(8.9, 5.5, 0, 7.0, 1.5, banner(1024, 220, '#fbf6ea', RED, [{ text: 'माता तपेश्वरी मन्दिर', size: 120, color: RED, y: 150 }]), 'e', 0.14); box(9, 5.5, 0, 0.14, 1.6, 7.2, '#8a8478');
      bell(8.7, 3.6, -0.5, 0.2); bell(8.7, 3.6, 0.5, 0.2); }
    // ---- the court's walls, white, with the niches of images on the north and the orange Hanuman shrine on the south
    for (const [p, q, a, b, sa, sb] of [[[9, -15], [36, -15], 22.5, -15, 27, 0.3], [[9, 15], [36, 15], 22.5, 15, 27, 0.3], [[36, -15], [36, 15], 36, 0, 0.3, 30]] as [P2, P2, number, number, number, number][]) { box(a, 2.2, b, sa, 4.4, sb, WHITE); box(a, 4.45, b, sa + 0.1, 0.12, sb + 0.1, '#8a3a2c'); thin(p, q, 4.4); }
    { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = WHITE; c.fillRect(0, 0, 1024, 256);
      const COL = ['#2a6fc2', '#c2382c', '#e8a21c', '#d85a8a', '#3c9a5a', '#e0721c'];
      for (let i = 0; i < 6; i++) { const x = 30 + i * 166; c.fillStyle = '#d8d4ca'; c.fillRect(x, 30, 136, 200); c.fillStyle = '#8a3a2c'; for (let j = 0; j < 6; j++) c.fillRect(x + 4, 40 + j * 32, 10, 14), c.fillRect(x + 122, 40 + j * 32, 10, 14);
        c.fillStyle = COL[i]; c.beginPath(); c.ellipse(x + 68, 170, 34, 46, 0, 0, 7); c.fill(); c.fillStyle = '#e8c9a0'; c.beginPath(); c.arc(x + 68, 104, 20, 0, 7); c.fill(); c.fillStyle = '#f2c41c'; c.fillRect(x + 50, 76, 36, 10); c.fillStyle = '#e8721c'; c.fillRect(x + 30, 214, 76, 8); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(20, 1.9, -14.82, 14, 3.0, t, 's', 0.1); box(20, 0.25, -14.3, 14.4, 0.5, 1.0, '#d8d4ca'); }
    { box(28, 1.6, 13.9, 3.0, 3.2, 1.8, '#e8e4da'); box(28, 3.3, 13.9, 3.3, 0.2, 2.1, '#8a3a2c'); const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = '#7a1d14'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#f26a1c'; c.beginPath(); c.ellipse(128, 160, 62, 80, 0, 0, 7); c.fill(); c.beginPath(); c.arc(128, 70, 40, 0, 7); c.fill(); c.fillRect(40, 120, 176, 30); c.fillStyle = '#c8ccd0'; c.fillRect(100, 40, 56, 10); c.fillRect(70, 190, 116, 8);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; plane(28, 1.7, 12.97, 2.2, 2.4, t, 'n', 0.12); const [x, z] = W(28, 13.9); k.solid.push([x, z, 1.7, 3.3]); }
    // ---- the old tree's platform
    { const [x, z] = W(15, 9.5); g.cyl(x, 0, z, 2.3, 0.7, WHITE, 16).cyl(x, 0.7, z, 2.35, 0.08, '#8a3a2c', 16); k.solid.push([x, z, 2.3, 0.8]); }
    // ---- the shrine: the plinth, pale green pillars, beams with rows of bells, the sanctum under a white spire, lions, rails
    { box(23.5, 0.25, 0, 10, 0.5, 11, '#e2ded4'); for (let i = 0; i < 2; i++) box(18.2 - i * 0.35, 0.09 + (1 - i) * 0.17, 0, 0.36, 0.17 + (1 - i) * 0.17, 3.4, '#d8d4ca');
      const PA = [19.2, 23, 27.8], PB = [-4.8, -1.7, 1.7, 4.8];
      for (const a of PA) for (const b of PB) { if (a > 22 && a < 27 && Math.abs(b) < 2) continue; const [x, z] = W(a, b); g.cyl(x, 0.5, z, 0.3, 0.4, '#8fb3a0', 8).cyl(x, 0.9, z, 0.22, 3.0, GREEN, 8).cyl(x, 3.9, z, 0.32, 0.25, '#8fb3a0', 8); k.solid.push([x, z, 0.32, 4.4]); }
      box(23.5, 4.3, 0, 10.2, 0.4, 11.2, GREEN); box(23.5, 4.62, 0, 10.6, 0.24, 11.6, '#8fb3a0'); for (const b of [-5.4, 5.4]) for (let a = 19; a <= 28; a += 0.5) box(a, 4.95, b, 0.3, 0.42, 0.18, WHITE);
      for (let b = -5.4; b <= 5.4; b += 0.5) box(18.5, 4.95, b, 0.18, 0.42, 0.3, WHITE);
      for (const b of [-4.8, -1.7, 1.7, 4.8]) for (let a = 19.9; a < 27.5; a += 0.62) bell(a, 4.1, b, 0.1 + ((a * 7) % 3) * 0.02);
      for (let b = -4.2; b <= 4.2; b += 0.6) bell(19.2, 4.1, b, 0.13);
      box(26.2, 2.6, 0, 3.6, 4.2, 4.2, '#e8ecea'); { const [x, z] = W(26.2, 0); k.solid.push([x, z, 2.3, 5]); g.cyl(x, 4.74, z, 2.6, 0.5, WHITE, 4).cyl(x, 5.24, z, 2.3, 3.2, WHITE, 8, 1.1).cyl(x, 8.44, z, 1.1, 1.4, WHITE, 8, 0.35).cyl(x, 9.84, z, 0.5, 0.3, RED, 10).cyl(x, 10.1, z, 0.06, 1.3, BRASS, 5); g.sphere(x, 10.3, z, 0.26, BRASS); g.box(x - 0.3, 11.1, z, 0.6, 0.4, 0.03, '#e0721c', 0); }
      { const cv = document.createElement('canvas'); cv.width = 384; cv.height = 512; const c = cv.getContext('2d')!; c.fillStyle = '#e8ecea'; c.fillRect(0, 0, 384, 512); c.fillStyle = '#5a1410'; c.beginPath(); c.moveTo(70, 512); c.lineTo(70, 210); c.arc(192, 210, 122, Math.PI, 0); c.lineTo(314, 512); c.fill(); c.strokeStyle = BRASS; c.lineWidth = 12; c.stroke();
        c.fillStyle = '#c21f1f'; c.beginPath(); c.moveTo(192, 190); c.lineTo(290, 470); c.lineTo(94, 470); c.fill(); c.fillStyle = '#f2c41c'; c.fillRect(100, 440, 184, 16); c.fillStyle = '#e8c9a0'; c.beginPath(); c.arc(192, 250, 34, 0, 7); c.fill(); c.fillStyle = BRASS; c.beginPath(); c.moveTo(150, 226); c.lineTo(192, 160); c.lineTo(234, 226); c.fill(); c.fillStyle = '#e8a21c'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(96 + i * 24, 330 + Math.sin(i / 8 * Math.PI) * 60, 12, 0, 7); c.fill(); }
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(24.37, 2.5, 0, 3.0, 3.8, t, 'e', 0.18); if (NIGHT) { const [x, z] = W(22.5, 0); k.bulbs.add(x, 3.6, z, '#ffd9a0', -1, 9); } }
      for (const b of [-2.4, 2.4]) { const [x, z] = W(18.9, b); g.box(x, 0.75, z, 0.9, 0.5, 0.6, '#d8d4ca', 0); g.sphere(x, 1.35, z, 0.36, BRASS, 1.5, 0.9, 0.8); g.sphere(x + 0.5, 1.62, z, 0.3, BRASS); for (const d of [-0.3, 0.3]) g.cyl(x + d, 1.0, z, 0.08, 0.3, BRASS, 5); }
      k.rail([W(18.4, -1.7), W(18.4, -5.6), W(24.5, -5.6)], 1.1, STEEL); k.rail([W(18.4, 1.7), W(18.4, 5.6), W(24.5, 5.6)], 1.1, STEEL); }
    for (const [a, b] of [[12, -11], [32, -9], [32, 9], [12, 3]] as P2[]) { const [x, z] = W(a, b); k.lamp(x, z, 3.4); }
    k.finish();
  }
}
