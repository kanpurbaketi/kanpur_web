import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Kanpur's district court, the Kachehri (the fifty-fourth of Kanpur's places built from references, 2026-12-29),
 in the Coolie Bazar part. OpenStreetMap has nothing of it and no coordinates were found; the court's own page
 gives its address as near Bada Chauraha in Civil Lines, so it is set by estimate on a plot of 48 by 36 m about
 250 m north of that crossing, the houses the map has there taken out. The news videos found show little of the
 buildings, so the arrangement and most of the look are my own plain reading of a few frames (YouTube ids
 C7e7yBoYdIk, hreLS1j6wco):

   the gate       an arched board with the court's name on two pillars, iron gates standing open, a cream wall
   the court      two floors in pale cream, a verandah of pale pillars on both, green doors, green boards
   the chambers   two rows of lawyers' sheds under tin roofs: tables, benches, small boards (names made up)
   the yard       rows of parked motorcycles, trees, the national flag on a mast, a notice board, lamps
*/

const AREA = 'kidwai_nagar_3';
const W = (u: number, v: number): P2 => [-54 + u, 369 + v];                    // u east, v south (into the campus)
const CB: [number, number, number, number] = [-20, 22, 23, 33.5], CH = 8.6, GU = -15;
export const KANPUR_COURT: Building[] = [];
let ON = false;

/** before the city is built: the houses on the plot taken out, the court kept for collision, trees planted, the vendors kept off */
export function prepareKanpurCourt(map: MapData): void {
  KANPUR_COURT.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const u = x + 54, v = z - 369; return u > -27 && u < 27 && v > -5 && v < 38; };
  map.buildings = map.buildings.filter((b) => !b.pts.some((p) => inZone(p[0], p[1])));                    // (any house that reaches onto the plot)
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  KANPUR_COURT.push({ pts: [W(CB[0], CB[2]), W(CB[1], CB[2]), W(CB[1], CB[3]), W(CB[0], CB[3])], h: CH, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-2, 3.5], [21, 15], [-21.5, 16]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'kanpur_court' });
  clearQuad(W(-25, -4), W(25, -4), W(-25, 36), 5);
}

export class KanpurCourt {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): KanpurCourt | null { return map.area === AREA && ON ? new KanpurCourt() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, CREAM = '#ece3c6', PALE = '#f3efe2', GREEN = '#2e6a4a';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, 0); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, face: 'n' | 's' | 'e' | 'w', glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face]; this.group.add(m); };
    const q4 = (u0: number, u1: number, v0: number, v1: number): P2[] => [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
    mb.polygon(q4(-24, 24, -4.5, 36), 0.05, C('#a8a297')); mb.polygon(q4(GU - 3, GU + 3, -4.5, 23), 0.06, C('#8f8a80'));
    // ---- the wall and the gate: cream with a grille, the arched board with the court's name on two pillars, the gates open
    for (const [u0, u1] of [[-24, GU - 3], [GU + 3, 24]] as P2[]) { box((u0 + u1) / 2, 0.7, 0, u1 - u0, 1.4, 0.3, CREAM); for (let u = u0 + 0.2; u < u1; u += 0.25) box(u, 1.9, 0, 0.04, 1.0, 0.04, '#3a3a3c'); box((u0 + u1) / 2, 2.4, 0, u1 - u0, 0.06, 0.06, '#3a3a3c'); k.rings.push({ ring: [W(u0, 0), W(u1, 0)], h: 2.4, thin: true }); }
    for (const [p, q, a, b, sa, sb] of [[[-24, 0], [-24, 36], -24, 18, 0.3, 36], [[24, 0], [24, 36], 24, 18, 0.3, 36], [[-24, 36], [24, 36], 0, 36, 48, 0.3]] as [P2, P2, number, number, number, number][]) { box(a, 1.2, b, sa, 2.4, sb, CREAM); k.rings.push({ ring: [W(p[0], p[1]), W(q[0], q[1])], h: 2.4, thin: true }); }
    for (const s of [-1, 1]) { box(GU + s * 3.3, 2.5, 0, 0.8, 5.0, 0.8, PALE); box(GU + s * 3.3, 5.1, 0, 1.0, 0.2, 1.0, '#c9b37a'); const [x, z] = W(GU + s * 3.3, 0); k.solid.push([x, z, 0.6, 5]); const [gx, gz] = W(GU + s * 2.8, 1.7); g.box(gx, 1.3, gz, 0.06, 2.6, 3.2, '#3a3a3c', 0); for (let i = 0; i < 7; i++) g.box(gx, 1.3, gz - 1.5 + i * 0.5, 0.08, 2.6, 0.05, '#55504a', 0); k.rings.push({ ring: [W(GU + s * 2.8, 0.2), W(GU + s * 2.8, 3.3)], h: 2.6, thin: true }); }
    { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const c = cv.getContext('2d')!; c.clearRect(0, 0, 1024, 256); c.fillStyle = '#1f3f7a'; c.beginPath(); c.moveTo(0, 256); c.lineTo(0, 200); c.quadraticCurveTo(512, -90, 1024, 200); c.lineTo(1024, 256); c.fill(); c.strokeStyle = '#f2c41c'; c.lineWidth = 10; c.beginPath(); c.moveTo(5, 250); c.lineTo(5, 200); c.quadraticCurveTo(512, -84, 1019, 200); c.lineTo(1019, 250); c.closePath(); c.stroke(); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = 'bold 76px sans-serif'; c.fillText('जिला एवं सत्र न्यायालय', 512, 160); c.font = 'bold 50px sans-serif'; c.fillText('कानपुर नगर', 512, 228);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(GU, 5.95, -0.05, 7.4, 1.85, t, 'n', 0.14, true); if (NIGHT) { const [x, z] = W(GU, -3); k.bulbs.add(x, 4.6, z, '#ffe2a8', -1, 10); } }
    // ---- the court: two floors in pale cream, a verandah of pale pillars on both, green doors and green boards
    { const [u0, u1, v0, v1] = CB, um = (u0 + u1) / 2, su = u1 - u0; box(um, CH / 2, (v0 + v1) / 2, su, CH, v1 - v0, CREAM); box(um, CH + 0.3, (v0 + v1) / 2, su + 0.6, 0.6, v1 - v0 + 0.6, '#d9cfa8');
      const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 416; const c = cv.getContext('2d')!; c.fillStyle = PALE; c.fillRect(0, 0, 2048, 416); c.fillStyle = '#d9cfa8'; c.fillRect(0, 200, 2048, 14);
      for (let f = 0; f < 2; f++) for (let i = 0; i < 10; i++) { const x = 30 + i * 202, y = 30 + f * 208; c.fillStyle = GREEN; c.fillRect(x + 20, y + 40, 62, 140); c.fillStyle = '#255a3e'; c.fillRect(x + 49, y + 40, 4, 140); c.fillStyle = '#5f7482'; c.fillRect(x + 112, y + 60, 60, 70); c.strokeStyle = '#8f8a7c'; c.lineWidth = 4; c.strokeRect(x + 112, y + 60, 60, 70); c.fillStyle = '#1f5a3a'; c.fillRect(x + 8, y + 2, 86, 32); c.fillStyle = '#ffffff'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText('न्यायालय कक्ष ' + (f * 10 + i + 1), x + 51, y + 24); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(um, CH / 2, v0 - 0.03, su, CH, t, 'n', 0.07);
      const back = banner(512, 256, CREAM, '#d9cfa8', [{ text: '', size: 10, color: CREAM, y: 10 }]); plane(um, CH / 2, v1 + 0.03, su, CH, back, 's'); plane(u1 + 0.03, CH / 2, (v0 + v1) / 2, v1 - v0, CH, back, 'e'); plane(u0 - 0.03, CH / 2, (v0 + v1) / 2, v1 - v0, CH, back, 'w');
      box(um, 0.2, v0 - 1.4, su, 0.4, 2.8, '#c9c4b6'); box(um, 4.3, v0 - 1.4, su, 0.3, 2.8, '#d9cfa8'); box(um, CH + 0.1, v0 - 1.4, su + 0.4, 0.3, 3.2, '#d9cfa8'); box(um, 4.95, v0 - 2.75, su, 1.0, 0.1, PALE);
      for (let u = u0 + 0.3; u <= u1; u += 4.14) { const [x, z] = W(u, v0 - 2.6); g.cyl(x, 0.4, z, 0.2, 3.75, PALE, 8).cyl(x, 4.45, z, 0.2, 4.0, PALE, 8); k.solid.push([x, z, 0.3, CH]); }
      if (NIGHT) for (const u of [-12, 1, 14]) { const [x, z] = W(u, v0 - 1.4); k.bulbs.add(x, 3.6, z, '#fff2d0', -1, 8); }
      const [fx, fz] = W(um, v0 - 5.5); g.cyl(fx, 0, fz, 0.9, 0.4, '#c9c4b6', 12).cyl(fx, 0.4, fz, 0.06, 9.6, '#c8ccd0', 6); for (const [dy, col] of [[9.7, '#f29a2e'], [9.4, '#ffffff'], [9.1, '#1f8f3f']] as [number, string][]) g.box(fx + 0.68, dy, fz, 1.3, 0.3, 0.03, col, 0); k.solid.push([fx, fz, 0.9, 2]); }
    // ---- the lawyers' chambers: two rows of sheds under tin roofs with tables, benches and small boards (names made up)
    { const NAMES = ['चैम्बर 12 · अधिवक्ता', 'टाइपिंग · फोटोकॉपी', 'नोटरी · शपथ पत्र', 'चैम्बर 27 · अधिवक्ता', 'स्टाम्प विक्रेता', 'चैम्बर 31 · अधिवक्ता', 'चाय · नाश्ता', 'चैम्बर 8 · अधिवक्ता'];
      [[-9, 21, 7.5], [-9, 21, 14.5]].forEach(([u0, u1, vc], r) => { box((u0 + u1) / 2, 0.08, vc, u1 - u0, 0.16, 4.2, '#b9b4a6'); for (let u = u0; u <= u1 + 0.01; u += 5) for (const dv of [-2, 2]) { const [x, z] = W(u, vc + dv); g.cyl(x, 0, z, 0.06, 2.9, '#6a6f74', 6); k.solid.push([x, z, 0.15, 3]); }
        for (const s of [-1, 1]) { const [x, z] = W((u0 + u1) / 2, vc + s * 1.15); g.add(new THREE.BoxGeometry(u1 - u0 + 0.8, 0.05, 2.5), '#7f8a94', new THREE.Matrix4().makeTranslation(x, 3.15, z).multiply(new THREE.Matrix4().makeRotationX(s * 0.2))); }
        for (let i = 0; i < 6; i++) { const u = u0 + 2.5 + i * 5; box(u, 0.75, vc, 1.6, 0.08, 0.9, '#6f5540'); for (const du of [-0.7, 0.7]) box(u + du, 0.4, vc, 0.08, 0.7, 0.8, '#55402e'); box(u, 0.5, vc + 1.1, 1.5, 0.08, 0.4, '#3c6a8a'); box(u - 0.4, 0.95, vc - 0.1, 0.4, 0.3, 0.35, '#2a2a2c'); const [x, z] = W(u, vc); k.solid.push([x, z, 0.9, 1]);
          plane(u, 2.55, vc - 2.03, 2.4, 0.5, banner(512, 106, ['#f6f1e0', '#1f5a3a', '#f2c41c'][(i + r) % 3], '#3a2a1c', [{ text: NAMES[(i + r * 3) % 8], size: 44, color: (i + r) % 3 === 1 ? '#ffffff' : '#3a2a1c', y: 72 }]), 'n', 0.08); } }); }
    // ---- the yard: rows of parked motorcycles, a notice board, lamps
    for (const [u0, n, v] of [[-23, 8, 19.5], [-23, 8, 6], [-8, 20, 18.6]] as [number, number, number][]) { for (let i = 0; i < n; i++) { const u = u0 + i * 1.2; if (Math.abs(u - GU) < 3.2) continue; box(u, 0.6, v, 0.5, 0.6, 1.7, ['#1c1c1e', '#b3261e', '#2a4a8a', '#5a5a5c', '#c8ccd0'][i % 5]); box(u, 1.0, v - 0.4, 0.45, 0.2, 0.7, '#2a2a2c'); } }
    { for (const du of [-1.2, 1.2]) { const [x, z] = W(-21 + du, 22); g.cyl(x, 0, z, 0.05, 2.4, '#55504a', 6); } plane(-21, 1.7, 21.95, 2.6, 1.3, banner(512, 256, '#1f5a3a', '#f6f1e0', [{ text: 'सूचना पट्ट', size: 64, color: '#f6f1e0', y: 80 }, { text: 'आज की वाद सूची', size: 44, color: '#f6f1e0', y: 160 }, { text: 'कक्ष 1 से 20', size: 40, color: '#f2c41c', y: 220 }]), 'n', 0.08); }
    for (const [u, v] of [[-19, 3], [10, 3], [22, 20], [-10, 11]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 4.4); }
    k.finish();
  }
}
