import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type MapData, type P2 } from './types';

/*
 Shri Dwarkadhish Mandir (the forty-ninth of Kanpur's places built from references, 2026-12-29), the temple of
 Radha and Krishna on the road named for it by Kamla Tower in the old city, in the Chowk part. OpenStreetMap has
 nothing of it and no coordinates were found for it, so it is set by estimate on a plot of 22 by 22 m on the
 east side of the lane that passes Kamla Tower's place, the houses the map has there taken out. The look is
 from frames of three visitors' videos (YouTube ids Vnl6774L5es, rBw19E602sw, o36v2XaucSE):

   the street front   white marble with panels of dark green marble and pink pilasters, scalloped arched doors,
                      a white doorkeeper either side of the way in, steps with brass handrails, a teal and gold
                      cornice with a row of globe lamps under it, the name over the door
   the court          left open so it can be walked into: a chequered floor of black and white marble, two tiers
                      of carved white cusped arches all round, a chandelier
   the shrine         Radha and Krishna in an arch with a green fan surround, a silver lattice rail before it
*/

const AREA = 'kidwai_nagar_7';
const O: P2 = [131, 347.5], U: P2 = [0.555, -0.832], N: P2 = [0.832, 0.555];
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const HW = 11, V0 = 4.2, V1 = 26, H = 7.6;
let ON = false;

/** before the city is built: the houses on the plot taken out, the vendors kept off */
export function prepareDwarkadhish(map: MapData): void {
  ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1]; return Math.abs(u) < HW + 2.5 && v > 1.5 && v < V1 + 2.5; };
  map.buildings = map.buildings.filter((q) => !inZone(q.pts.reduce((s, p) => s + p[0], 0) / q.pts.length, q.pts.reduce((s, p) => s + p[1], 0) / q.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  clearQuad(W(-HW - 1, 0), W(HW + 1, 0), W(-HW - 1, V1 + 1), 5);
}

export class DwarkadhishTemple {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): DwarkadhishTemple | null { return map.area === AREA && ON ? new DwarkadhishTemple() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), WHITE = '#f3f1ec', GREENM = '#1f3a30', PINK = '#d99a8a', BRASS = '#c9a23a';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const thin = (p: P2, q: P2): void => { k.rings.push({ ring: [W(p[0], p[1]), W(q[0], q[1])], h: H, thin: true }); };
    const NF: P2 = [-N[0], -N[1]], NB: P2 = [N[0], N[1]], NL: P2 = [-U[0], -U[1]], NR: P2 = [U[0], U[1]];
    const cusp = (c: CanvasRenderingContext2D, cx: number, y0: number, w: number, h: number): void => { const r = w / 2; c.beginPath(); c.moveTo(cx - r, y0 + h); c.lineTo(cx - r, y0 + r * 0.9); for (let i = 0; i < 5; i++) { const a0 = Math.PI - (i / 5) * Math.PI, a1 = Math.PI - ((i + 1) / 5) * Math.PI, mx = cx + Math.cos((a0 + a1) / 2) * r * 0.86, my = y0 + r * 0.9 - Math.sin((a0 + a1) / 2) * r * 0.9; c.arc(mx, my, r * 0.3, a0 + 0.5, a1 - 0.5, true); } c.lineTo(cx + r, y0 + h); c.closePath(); };
    // ---- the floor: the footpath before the door, black and white marble inside
    mb.polygon([W(-HW, 1.8), W(HW, 1.8), W(HW, V0), W(-HW, V0)], 0.06, C('#b9b2a6'));
    { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const c = cv.getContext('2d')!; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { c.fillStyle = (i + j) % 2 ? '#1c1c1e' : '#f1efe9'; c.fillRect(i * 32, j * 32, 32, 32); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - 0.4, V1 - V0 - 0.4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 })), [x, z] = W(0, (V0 + V1) / 2); m.rotation.order = 'YXZ'; m.rotation.y = ry; m.rotation.x = -Math.PI / 2; m.position.set(x, 0.42, z); this.group.add(m); box(0, 0.2, (V0 + V1) / 2, HW * 2, 0.4, V1 - V0, '#e2ded4'); }
    // ---- the street front: white marble, dark green panels, pink pilasters, three scalloped doors, the cornice and lamps
    { const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 704; const c = cv.getContext('2d')!; c.fillStyle = WHITE; c.fillRect(0, 0, 2048, 704);
      for (let i = 0; i < 6; i++) { const x = 60 + i * 340; { c.fillStyle = GREENM; c.fillRect(x + 60, 170, 170, 470); c.strokeStyle = 'rgba(160,200,180,0.35)'; c.lineWidth = 2; for (let j = 0; j < 9; j++) { c.beginPath(); c.moveTo(x + 60 + (j * 53) % 170, 170); c.lineTo(x + 60 + (j * 91) % 170, 640); c.stroke(); } } c.fillStyle = PINK; c.fillRect(x, 150, 44, 520); c.fillRect(x + 246, 150, 44, 520); c.fillStyle = '#c9c4ba'; c.fillRect(x - 6, 140, 56, 14); c.fillRect(x + 240, 140, 56, 14); }
      for (const cx of [545, 1024, 1503]) { c.fillStyle = WHITE; c.fillRect(cx - 150, 150, 300, 554); c.fillStyle = '#d6d2c8'; cusp(c, cx, 210, 250, 494); c.fill(); c.fillStyle = cx === 1024 ? '#000' : '#5a4030'; cusp(c, cx, 250, 190, 454); if (cx === 1024) { c.globalCompositeOperation = 'destination-out'; c.fill(); c.globalCompositeOperation = 'source-over'; } else { c.fill(); c.strokeStyle = '#3a2618'; c.lineWidth = 4; for (let j = 0; j < 5; j++) c.strokeRect(cx - 80 + (j % 2) * 84, 380 + Math.floor(j / 2) * 100, 76, 90); } }
      c.fillStyle = '#1f8f8a'; c.fillRect(0, 60, 2048, 60); c.fillStyle = BRASS; c.fillRect(0, 52, 2048, 10); c.fillRect(0, 118, 2048, 8); for (let i = 0; i < 34; i++) { c.fillStyle = BRASS; c.beginPath(); c.moveTo(20 + i * 60, 120); c.lineTo(50 + i * 60, 120); c.lineTo(35 + i * 60, 150); c.fill(); }
      c.fillStyle = '#e8e4da'; c.fillRect(0, 0, 2048, 52);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(0, H / 2 + 0.0, V0, HW * 2, H, t, NF, 0.06, true);
      for (const s of [-1, 1]) box(s * 6.25, H / 2, V0 + 0.25, 9.5, H, 0.4, WHITE); box(0, H - 1.1, V0 + 0.25, 3.0, 2.2, 0.4, WHITE); box(0, H + 0.2, V0 + 0.2, HW * 2 + 0.4, 0.4, 0.8, '#e8e4da');
      thin([-HW, V0], [-1.2, V0]); thin([1.2, V0], [HW, V0]);
      for (let i = 0; i < 9; i++) { const [x, z] = W(-9.6 + i * 2.4, V0 - 0.45); g.sphere(x, H - 1.45, z, 0.17, NIGHT ? '#fff2d0' : '#f6f2e6'); g.cyl(x, H - 1.3, z, 0.015, 0.3, BRASS, 4); if (NIGHT && i % 2 === 0) k.bulbs.add(x, H - 1.5, z, '#ffe2a8', -1, 6); }
      plane(0, H - 0.95, V0 - 0.03, 5.6, 0.9, banner(1024, 170, '#fbf6ea', '#b3261e', [{ text: 'श्री द्वारकाधीश मन्दिर', size: 104, color: '#b3261e', y: 122 }]), NF, 0.14);
      for (let i = 0; i < 3; i++) box(0, 0.07 + i * 0.13, V0 - 1.1 + i * 0.36, 3.6, 0.14, 0.4, '#e8e4da');
      for (const s of [-1, 1]) { const [x, z] = W(s * 2.2, V0 - 0.5); g.box(x, 0.3, z, 0.7, 0.6, 0.7, '#e8e4da', ry); g.cyl(x, 0.6, z, 0.3, 0.9, WHITE, 8, 0.16).cyl(x, 1.5, z, 0.17, 0.55, WHITE, 8); g.sphere(x, 2.2, z, 0.17, WHITE); g.cyl(x, 2.32, z, 0.12, 0.2, WHITE, 6, 0.03); k.solid.push([x, z, 0.4, 2.4]);
        k.rod([W(s * 1.5, V0 - 1.2)[0], 0.95, W(s * 1.5, V0 - 1.2)[1]], [W(s * 1.5, V0 - 0.1)[0], 1.4, W(s * 1.5, V0 - 0.1)[1]], BRASS, 0.025); const [px, pz] = W(s * 1.5, V0 - 1.2); g.cyl(px, 0, pz, 0.025, 0.95, BRASS, 5); } }
    // ---- the court's other three walls: two tiers of carved white cusped arches inside, plain cream outside
    { const cv = document.createElement('canvas'); cv.width = 1536; cv.height = 512; const c = cv.getContext('2d')!; c.fillStyle = WHITE; c.fillRect(0, 0, 1536, 512); c.strokeStyle = 'rgba(120,120,125,0.3)'; c.lineWidth = 2;
      for (let x = 0; x < 1536; x += 16) for (let y = 0; y < 512; y += 16) { c.beginPath(); c.arc(x + 8, y + 8, 5, 0, 7); c.stroke(); }
      for (let tier = 0; tier < 2; tier++) for (let i = 0; i < 6; i++) { const cx = 128 + i * 256, y0 = 30 + tier * 250; c.fillStyle = WHITE; c.fillRect(cx - 100, y0 - 6, 200, 226); c.fillStyle = tier ? '#9aa3a8' : '#c8ccd0'; cusp(c, cx, y0 + 16, 160, 204); c.fill(); c.strokeStyle = '#b9b6ae'; c.lineWidth = 5; c.stroke(); c.fillStyle = '#e2ded4'; c.fillRect(cx - 118, y0, 22, 220); c.fillRect(cx + 96, y0, 22, 220); if (!tier) { c.fillStyle = '#d6d2c8'; for (let j = 0; j < 8; j++) c.fillRect(cx - 76 + j * 20, y0 + 170, 8, 50); c.fillRect(cx - 80, y0 + 164, 160, 8); } c.lineWidth = 2; c.strokeStyle = 'rgba(120,120,125,0.3)'; }
      c.fillStyle = '#d6d2c8'; c.fillRect(0, 250, 1536, 16); c.fillRect(0, 0, 1536, 14);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const d = V1 - V0, vm = (V0 + V1) / 2;
      for (const s of [-1, 1]) { box(s * HW, H / 2, vm, 0.4, H, d, '#e9e2d0'); plane(s * (HW - 0.22), H / 2 + 0.2, vm, d - 0.4, H - 0.4, t, s < 0 ? NR : NL, 0.08); thin([s * HW, V0], [s * HW, V1]); }
      box(0, H / 2, V1, HW * 2 + 0.4, H, 0.4, '#e9e2d0'); plane(0, H / 2 + 0.2, V1 - 0.22, HW * 2 - 0.4, H - 0.4, t, NF, 0.08); thin([-HW, V1], [HW, V1]);
      const tf = t.clone(); tf.needsUpdate = true; for (const s of [-1, 1]) plane(s * 6.25, H / 2 + 0.2, V0 + 0.47, 9.1, H - 0.4, tf, NB, 0.08); }
    // ---- the shrine: Radha and Krishna in an arch with a green fan surround, on a marble step behind a silver lattice rail
    { box(0, 0.6, V1 - 1.6, 7.0, 0.4, 2.8, WHITE); box(0, 3.3, V1 - 0.5, 5.4, 5.4, 0.5, WHITE);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 640; const c = cv.getContext('2d')!; c.fillStyle = WHITE; c.fillRect(0, 0, 512, 640); c.fillStyle = '#2f6a4a'; cusp(c, 256, 30, 440, 610); c.fill(); c.strokeStyle = '#7fb08f'; c.lineWidth = 4; for (let i = 0; i < 11; i++) { const a = Math.PI * (0.08 + i * 0.084); c.beginPath(); c.moveTo(256, 330); c.lineTo(256 + Math.cos(a) * 240, 330 - Math.sin(a) * 280); c.stroke(); }
      c.fillStyle = NIGHT ? '#ffe9c0' : '#f6e6cc'; cusp(c, 256, 150, 300, 490); c.fill(); c.strokeStyle = '#d8432a'; c.lineWidth = 10; c.stroke();
      for (const [x, col, skin] of [[196, '#e0a21c', '#3a4a8a'], [316, '#c21f4a', '#f0d8c0']] as [number, string, string][]) { c.fillStyle = col; c.beginPath(); c.moveTo(x, 330); c.lineTo(x + 64, 600); c.lineTo(x - 64, 600); c.fill(); c.fillStyle = skin; c.beginPath(); c.arc(x, 310, 30, 0, 7); c.fill(); c.fillStyle = BRASS; c.beginPath(); c.moveTo(x - 30, 292); c.lineTo(x, 230); c.lineTo(x + 30, 292); c.fill(); c.fillStyle = '#f2c41c'; c.fillRect(x - 58, 572, 116, 12); c.fillStyle = '#e8721c'; for (let j = 0; j < 7; j++) { c.beginPath(); c.arc(x - 36 + j * 12, 380 + Math.sin(j / 6 * Math.PI) * 50, 8, 0, 7); c.fill(); } }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(0, 3.4, V1 - 0.78, 4.4, 5.2, t, NF, 0.2);
      for (let u = -3.4; u <= 3.4; u += 0.34) box(u, 1.25, V1 - 3.1, 0.05, 0.9, 0.05, '#c8ccd0'); for (const y of [0.85, 1.7]) box(0, y, V1 - 3.1, 7.0, 0.07, 0.07, '#c8ccd0'); k.rings.push({ ring: [W(-3.5, V1 - 3.1), W(3.5, V1 - 3.1)], h: 1.8, thin: true });
      const [x, z] = W(0, V1 - 0.4); g.cyl(x, H + 0.4, z, 2.2, 0.4, WHITE, 8).cyl(x, H + 0.8, z, 1.9, 3.4, WHITE, 8, 0.5).cyl(x, H + 4.2, z, 0.5, 0.3, '#b3261e', 10).cyl(x, H + 4.5, z, 0.05, 1.2, BRASS, 5); g.sphere(x, H + 4.7, z, 0.24, BRASS);
      if (NIGHT) { const [bx, bz] = W(0, V1 - 3); k.bulbs.add(bx, 4.2, bz, '#ffd9a0', -1, 10); } }
    // ---- the chandelier on a beam across the court
    { box(0, H - 0.3, 14, HW * 2, 0.3, 0.3, '#e2ded4'); const [x, z] = W(0, 14); g.cyl(x, 5.0, z, 0.02, H - 5.3, BRASS, 4).cyl(x, 4.5, z, 0.75, 0.5, '#e8f0f4', 12, 0.25).cyl(x, 4.1, z, 0.25, 0.4, '#e8f0f4', 10, 0.05); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.sphere(x + Math.cos(a) * 0.8, 5.05, z + Math.sin(a) * 0.8, 0.09, NIGHT ? '#fff2d0' : '#f6f2e6'); } if (NIGHT) k.bulbs.add(x, 4.6, z, '#fff2d0', -1, 12); }
    k.finish();
  }
}
