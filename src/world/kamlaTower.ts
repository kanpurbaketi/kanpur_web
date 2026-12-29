import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Kamla Tower (the forty-seventh of Kanpur's places built from references, 2026-12-29), the clock tower of 1934 on
 the old head office in the bazaars of the old city, in the Chowk part. OpenStreetMap has nothing of it and no
 coordinates were found for it; visitors' pages say the Jain Glass Temple stands behind it, so it is set by
 estimate on a plot of 16 by 17 m between two lanes just east of that temple's place, the houses the map has on
 the plot taken out. The look is from frames of one visitor's video (YouTube id sfcHifaJWu8; two other videos
 found were drawings and a news item on other clocks, and were not used):

   the tower      tall and square in brown stone, corner piers, a cornice at every stage, a pair of cream arched
                  windows in every stage, a clock on each face near the top, corner pinnacles and a pointed cap
   the wing       four floors in pink with round bays under cream hoods, the name in a blue arch on the parapet
   the front      a long tin roof on posts, a porch under a dark pointed roof, silver iron railings and gates
                  between pillars with lamps, two parked cars
*/

const AREA = 'kidwai_nagar_7';
const W = (u: number, v: number): P2 => [113 + u, 342 - v];                  // u east, v north
const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
const TW: [number, number, number, number] = [-8, -2.4, -1, 4.6], WG: [number, number, number, number] = [-2.4, 8, -1, 6], TH = 34, WH = 14.5;
export const KAMLA_TOWER: Building[] = [];
let ON = false;

/** before the city is built: the houses on the plot taken out, the tower and the wing kept for collision, the vendors kept off */
export function prepareKamlaTower(map: MapData): void {
  KAMLA_TOWER.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const u = x - 113, v = 342 - z; return u > -10 && u < 10 && v > -11 && v < 8; };
  map.buildings = map.buildings.filter((b) => !inZone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  KAMLA_TOWER.push({ pts: rect(...TW), h: TH, name: '', kind: 'yes' } as unknown as Building, { pts: rect(...WG), h: WH, name: '', kind: 'yes' } as unknown as Building);
  clearQuad(W(-10, -11), W(10, -11), W(-10, 8), 4);
}

export class KamlaTower {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): KamlaTower | null { return map.area === AREA && ON ? new KamlaTower() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, BROWN = '#a06a48', DARK = '#7c4e34', CREAM = '#efe6cc', PINK = '#d9a48e', SILVER = '#b8bec4';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, 0); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, face: 's' | 'n' | 'e' | 'w', glow = 0.05): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.5 : glow)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face]; this.group.add(m); };
    mb.polygon(rect(-9, 9, -10, 7), 0.05, C('#a9a297'));
    // ---- the tower: brown stone, corner piers, a cornice at every stage, paired cream windows, the clocks, pinnacles and cap
    { const [u0, u1, v0, v1] = TW, um = (u0 + u1) / 2, vm = (v0 + v1) / 2, s = u1 - u0, [x, z] = W(um, vm);
      box(um, TH / 2, vm, s, TH, s, BROWN); for (const du of [u0, u1]) for (const dv of [v0, v1]) box(du, TH / 2, dv, 0.9, TH, 0.9, DARK);
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 1536; const c = cv.getContext('2d')!; c.fillStyle = BROWN; c.fillRect(0, 0, 256, 1536); c.strokeStyle = 'rgba(60,30,15,0.28)'; c.lineWidth = 1; for (let y = 0; y < 1536; y += 7) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); }
      const win = (cx: number, y: number): void => { c.fillStyle = DARK; c.fillRect(cx - 32, y - 14, 64, 118); c.fillStyle = CREAM; c.beginPath(); c.moveTo(cx - 24, y + 96); c.lineTo(cx - 24, y + 24); c.arc(cx, y + 24, 24, Math.PI, 0); c.lineTo(cx + 24, y + 96); c.fill(); c.fillStyle = NIGHT ? '#e8c874' : '#5f7482'; c.fillRect(cx - 16, y + 22, 13, 62); c.fillRect(cx + 3, y + 22, 13, 62); };
      for (let st = 0; st < 6; st++) { const y = 1536 - (st + 1) * 220; c.fillStyle = DARK; c.fillRect(0, y - 8, 256, 16); c.fillStyle = '#b8845c'; c.fillRect(0, y + 8, 256, 6); if (st > 0 && st < 5) { win(84, y + 60); win(172, y + 60); } if (st === 0) { c.fillStyle = '#4a2e1e'; c.beginPath(); c.moveTo(80, y + 220); c.lineTo(80, y + 110); c.arc(128, y + 110, 48, Math.PI, 0); c.lineTo(176, y + 220); c.fill(); } }
      c.fillStyle = DARK; c.beginPath(); c.arc(128, 120, 92, 0, 7); c.fill(); c.fillStyle = NIGHT ? '#fff4d0' : '#f4f1e8'; c.beginPath(); c.arc(128, 120, 78, 0, 7); c.fill(); c.strokeStyle = '#1c1c1e'; c.lineWidth = 5; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.beginPath(); c.moveTo(128 + Math.cos(a) * 60, 120 + Math.sin(a) * 60); c.lineTo(128 + Math.cos(a) * 72, 120 + Math.sin(a) * 72); c.stroke(); } c.lineWidth = 7; c.beginPath(); c.moveTo(128, 120); c.lineTo(128 + 34, 120 - 28); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(128, 120); c.lineTo(128 - 18, 120 - 58); c.stroke();
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const w = s - 0.9;
      plane(um, TH / 2, v0 - 0.03, w, TH, t, 's', 0.06); plane(um, TH / 2, v1 + 0.03, w, TH, t, 'n', 0.06); plane(u1 + 0.03, TH / 2, vm, w, TH, t, 'e', 0.06); plane(u0 - 0.03, TH / 2, vm, w, TH, t, 'w', 0.06);
      for (let st = 1; st <= 6; st++) box(um, (st * 220 / 1536) * TH, vm, s + 0.7, 0.35, s + 0.7, DARK); box(um, TH + 0.3, vm, s + 1.1, 0.6, s + 1.1, DARK);
      for (const du of [u0, u1]) for (const dv of [v0, v1]) { const [px, pz] = W(du, dv); g.cyl(px, TH + 0.6, pz, 0.5, 1.6, BROWN, 6).cyl(px, TH + 2.2, pz, 0.55, 1.8, DARK, 6, 0.04); }
      g.cyl(x, TH + 0.6, z, s * 0.62, 5.2, DARK, 4, 0.1).cyl(x, TH + 5.8, z, 0.06, 1.8, '#c9a23a', 5); g.sphere(x, TH + 5.9, z, 0.3, '#c9a23a'); if (NIGHT) k.bulbs.add(x, TH - 2.6, z - s / 2 - 1, '#fff2d0', -1, 12); }
    // ---- the wing: four floors in pink, round bays under cream hoods, the name in a blue arch on the parapet
    { const [u0, u1, v0, v1] = WG, um = (u0 + u1) / 2, vm = (v0 + v1) / 2; box(um, WH / 2, vm, u1 - u0, WH, v1 - v0, PINK); box(um, WH + 0.35, vm, u1 - u0 + 0.5, 0.7, v1 - v0 + 0.5, '#c98a72');
      const cv = document.createElement('canvas'); cv.width = 768; cv.height = 1024; const c = cv.getContext('2d')!; c.fillStyle = PINK; c.fillRect(0, 0, 768, 1024);
      for (let f = 0; f < 4; f++) { const y = 1024 - (f + 1) * 256; c.fillStyle = '#c98a72'; c.fillRect(0, y, 768, 10); for (let b = 0; b < 3; b++) { const cx = 128 + b * 256; if (f === 0) { c.fillStyle = '#4a2e1e'; c.fillRect(cx - 70, y + 70, 140, 186); continue; } c.fillStyle = NIGHT && (f + b) % 2 ? '#e8c874' : '#5f7482'; c.fillRect(cx - 60, y + 70, 120, 110); c.strokeStyle = CREAM; c.lineWidth = 8; c.strokeRect(cx - 60, y + 70, 120, 110); c.beginPath(); c.moveTo(cx, y + 70); c.lineTo(cx, y + 180); c.stroke();
          c.fillStyle = CREAM; c.beginPath(); c.ellipse(cx, y + 66, 84, 34, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 80, y + 180, 160, 44); c.fillStyle = '#c9b88a'; for (let i = 0; i < 9; i++) c.fillRect(cx - 74 + i * 18, y + 186, 6, 32); } }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(um, WH / 2, v0 - 0.03, u1 - u0, WH, t, 's'); plane(u1 + 0.03, WH / 2, vm, v1 - v0, WH, t, 'e'); plane(um, WH / 2, v1 + 0.03, u1 - u0, WH, t, 'n');
      for (let f = 1; f < 4; f++) for (let b = 0; b < 3; b++) { const [x, z] = W(u0 + (u1 - u0) * (b + 0.5) / 3, v0 - 0.2); g.cyl(x, f * WH / 4 + 0.2, z, 1.1, 0.25, CREAM, 10); }
      { const cv2 = document.createElement('canvas'); cv2.width = 512; cv2.height = 200; const d = cv2.getContext('2d')!; d.fillStyle = '#1f4f8f'; d.beginPath(); d.ellipse(256, 200, 250, 190, 0, Math.PI, 0); d.fill(); d.strokeStyle = CREAM; d.lineWidth = 10; d.stroke(); d.fillStyle = '#ffffff'; d.textAlign = 'center'; d.font = 'bold 44px serif'; d.fillText('1934', 256, 70); d.font = 'bold 64px serif'; d.fillText('Kamla Tower', 256, 150);
        const t2 = new THREE.CanvasTexture(cv2); t2.colorSpace = THREE.SRGBColorSpace; const mat = bannerMat(t2, NIGHT ? 0.6 : 0.1); mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.0), mat), [x, z] = W(um, v0 - 0.1); m.position.set(x, WH + 1.7, z); this.group.add(m); } }
    // ---- the front: the long tin roof on posts, the porch under its dark pointed roof, silver railings and gates, lamps, cars
    { const [x, z] = W(3, -3.4); g.add(new THREE.BoxGeometry(10.4, 0.1, 5.0), '#7f8a94', new THREE.Matrix4().makeTranslation(x, 3.9, z).multiply(new THREE.Matrix4().makeRotationX(-0.12))); for (const u of [-1.8, 3, 7.8]) { box(u, 1.8, -5.6, 0.16, 3.6, 0.16, SILVER); const [px, pz] = W(u, -5.6); k.solid.push([px, pz, 0.2, 4]); } }
    { const [x, z] = W(-5.2, -3.6); for (const du of [-1.9, 1.9]) for (const dv of [-1.9, 1.9]) { g.cyl(x + du, 0, z + dv, 0.14, 3.4, '#5a3a28', 8); k.solid.push([x + du, z + dv, 0.2, 4]); } g.box(x, 3.5, z, 4.6, 0.3, 4.6, '#5a3a28', 0); g.cyl(x, 3.65, z, 3.7, 1.4, '#4a2e22', 4, 2.0).cyl(x, 5.05, z, 2.0, 2.6, '#4a2e22', 4, 0.1).cyl(x, 7.6, z, 0.05, 0.9, '#c9a23a', 5); }
    for (const [u0, u1] of [[-9, -3], [1, 9]]) { k.rail([W(u0, -9.2), W(u1, -9.2)], 2.0, SILVER); for (let u = u0; u <= u1 + 0.01; u += 0.5) box(u, 1.0, -9.2, 0.05, 2.0, 0.05, SILVER); }
    for (const u of [-9, -3, 1, 9]) { box(u, 1.4, -9.2, 0.6, 2.8, 0.6, '#d8d4ca'); const [x, z] = W(u, -9.2); g.sphere(x, 3.05, z, 0.28, NIGHT ? '#fff2d0' : '#f1ede4'); k.solid.push([x, z, 0.45, 3]); if (NIGHT) k.bulbs.add(x, 3.1, z, '#ffe2a8', -1, 6); }
    for (const [u, a] of [[-3, -1], [1, 1]] as P2[]) { const [x, z] = W(u + a * 1.0, -8.3); g.box(x, 1.0, z, 2.0, 2.0, 0.08, SILVER, a * 1.1); }
    for (const [u, col] of [[4.5, '#f1f1ee'], [-0.2, '#c8ccd0']] as [number, string][]) { box(u, 0.62, -7.3, 4.0, 0.75, 1.7, col); box(u - 0.2, 1.26, -7.3, 2.2, 0.56, 1.5, '#27323a'); for (const du of [-1.3, 1.3]) for (const dv of [-0.86, 0.86]) { const [x, z] = W(u + du, -7.3 + dv); g.add(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 10), '#18181a', new THREE.Matrix4().makeTranslation(x, 0.32, z).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); } const [x, z] = W(u, -7.3); k.solid.push([x, z, 1.8, 1.5]); }
    plane(-5.2, 1.6, -9.52, 2.6, 0.8, banner(768, 236, '#1f4f8f', '#ffffff', [{ text: 'कमला टावर', size: 110, color: '#ffffff', y: 110 }, { text: 'KAMLA TOWER · 1934', size: 60, color: '#f2c41c', y: 200 }]), 's', 0.1);
    k.finish();
  }
}
