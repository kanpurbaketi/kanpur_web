import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 Gumti No. 5 market (the thirtieth of Kanpur's places built from references, 2026-12-29), the shopping street off the
 GT Road in Gumti. OpenStreetMap has the street's line and a ragged scatter of footprints either side, some of them
 standing in the road; the street's line is kept and 115 m of it rebuilt: the map's footprints along that length are
 taken out and two straight rows of shop houses put in their place, so every width and height is mine. The look is
 from frames of three visitors' videos (YouTube ids bvpmZlo3YJ4, FHVPDc1XCMI, HafT-K57xbo):

   the fronts     shop houses of two to four floors wall to wall, a bright signboard over each shop's glass or
                  shutter, awnings, windows, balconies and air-conditioners above (every shop's name made up)
   the street     a wide carriageway with a yellow and black kerb down the middle, motorcycles parked in rows along
                  both sides and the middle, lamps, fruit and snack carts, cones, strings of flags across
   the shrine     a small pink roadside temple with a white spire at the end of the middle kerb
 The gurudwara the market is known for is not built: the videos show only its inside.
*/

const AREA = 'kidwai_nagar_4';
const A: P2 = [-118, -77], U: P2 = [-0.8114, 0.5845], N: P2 = [-0.5845, -0.8114], LEN = 114;
const W = (u: number, v: number): P2 => [A[0] + U[0] * u + N[0] * v, A[1] + U[1] * u + N[1] * v];
const VA = -8.6, VB = 13.4, DEPTH = 10.5;                        // the two rows' fronts; how deep the houses are
interface Shop { u0: number; u1: number; side: number; fl: number; name: string; sub: string; bg: string; fg: string; wall: string }
const NAMES: [string, string, string, string][] = [
  ['Chawla Footwear', 'जूते · चप्पल · सैंडल', '#b8201a', '#ffffff'], ['सरदार जी साड़ी सेंटर', 'Sarees & Suits', '#f2c41c', '#7a1f1f'], ['Preet Hosiery', 'Woollens · Inner Wear', '#1f5fb0', '#ffffff'],
  ['Mohini Collection', 'Ladies Wear', '#16181c', '#f6d23a'], ['गुमटी स्वीट हाउस', 'Sweets · Namkeen · Bakery', '#d9d6cf', '#3a3d40'], ['Royal Step', 'Shoes for Men', '#ffffff', '#c2262d'],
  ['Nanak Cloth House', 'Suiting · Shirting', '#7a1f1f', '#f6d23a'], ['Shilpi Boutique', 'Lehenga · Bridal', '#16181c', '#f2a81c'], ['Veer Opticals', 'चश्मे · लेंस', '#1f6a3a', '#ffffff'],
  ['Kalra Kids Wear', 'बच्चों के कपड़े', '#e8641c', '#ffffff'], ['Apna Mobile Point', 'Mobiles · Recharge · Repair', '#2f6fc4', '#ffffff'], ['Sethi Tailors', 'Gents Tailor', '#efece4', '#1f3f6e'],
  ['Punjab Bartan Bhandar', 'Steel · Crockery', '#c2262d', '#fff3c0'], ['Rangoli Bangles', 'चूड़ी · कॉस्मेटिक', '#c2356a', '#ffffff'], ['Fit Zone Sports', 'Fitness Machines', '#1c1c1e', '#e8281e'],
  ['Madaan General Store', 'किराना · जनरल', '#1f7a3c', '#ffffff'], ['New Lucky Jewellers', 'Gold · Silver', '#5a1a1a', '#f6d23a'], ['Bittu Chaat Corner', 'टिक्की · समोसा · चाय', '#f2c41c', '#b8201a'],
  ['Sahni Electricals', 'Fans · Lights · Wires', '#1f5fb0', '#f6d23a'], ['Guru Kripa Dupatta House', 'दुपट्टा · स्टोल', '#8e44ad', '#ffffff'], ['Milan Bag House', 'Bags · Luggage', '#3a3d40', '#ffffff'],
  ['Khurana Medical Store', 'दवाइयाँ', '#ffffff', '#1f7a3c'], ['Style Hub', 'Jeans · T-Shirts', '#16181c', '#3be6ff'], ['Daily Fresh Juice', 'जूस · शेक', '#e8862a', '#ffffff'],
];
const WALLS = ['#e9dcc4', '#d9c9d0', '#cfd9dc', '#e6d2b8', '#d8dcc8', '#e3e0da', '#e0c8bc', '#c9d3c0'];
const SHOPS: Shop[] = [];
export const GUMTI: Building[] = [];
let ON = false;

/** before the city is built: the map's ragged footprints along the street out, the two rows' own footprints in */
export function prepareGumtiMarket(map: MapData): void {
  GUMTI.length = 0; SHOPS.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const loc = (x: number, z: number): P2 => [(x - A[0]) * U[0] + (z - A[1]) * U[1], (x - A[0]) * N[0] + (z - A[1]) * N[1]];
  const gone = (pts: P2[]): boolean => { const l = pts.map((p) => loc(p[0], p[1])), us = l.map((p) => p[0]), vs = l.map((p) => p[1]); return Math.max(...us) > 1 && Math.min(...us) < LEN - 1 && Math.min(...vs.map(Math.abs)) < 17 && Math.max(...vs) < 30 && Math.min(...vs) > -26; };
  map.buildings = map.buildings.filter((b) => !gone(b.pts as P2[]));
  map.furniture = map.furniture.filter((q) => { const [u, v] = loc(q.p[0], q.p[1]); return !(u > 0 && u < LEN && v > VA - DEPTH && v < VB + DEPTH); });
  let sd = 41, ni = 0; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (const side of [-1, 1]) {
    let u = 2;
    while (u < LEN - 8) {
      const w = Math.min(6.5 + Math.round(rnd() * 5), LEN - 2 - u), fl = 2 + Math.floor(rnd() * 2.6), [name, sub, bg, fg] = NAMES[ni % NAMES.length];
      SHOPS.push({ u0: u, u1: u + w, side, fl, name, sub, bg, fg, wall: WALLS[(ni * 3 + 1) % WALLS.length] });
      const v0 = side < 0 ? VA - DEPTH : VB, v1 = side < 0 ? VA : VB + DEPTH;
      GUMTI.push({ pts: [W(u, v0), W(u + w, v0), W(u + w, v1), W(u, v1)], h: fl * 3.2, name: '', kind: 'yes' } as unknown as Building);
      u += w; ni++;
    }
  }
}

/** one shop house's front: glass or a shutter under the signboard, windows and a balcony on the floors above */
function frontTexture(s: Shop, i: number): THREE.CanvasTexture {
  const Wd = 512, H = 512, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const g = cv.getContext('2d')!, fh = H / s.fl;
  let sd = 7 + i * 13; const r = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  g.fillStyle = s.wall; g.fillRect(0, 0, Wd, H);
  for (let f = 1; f < s.fl; f++) {
    const y = H - (f + 1) * fh, n = 2 + (i % 2);
    for (let k = 0; k < n; k++) { const x = 40 + k * (432 / n) + 10, w = 432 / n - 30; g.fillStyle = NIGHT && r() < 0.5 ? '#e6d49a' : '#3f4a52'; g.fillRect(x, y + fh * 0.22, w, fh * 0.5); g.strokeStyle = '#f1efe8'; g.lineWidth = 4; g.strokeRect(x, y + fh * 0.22, w, fh * 0.5); g.beginPath(); g.moveTo(x + w / 2, y + fh * 0.22); g.lineTo(x + w / 2, y + fh * 0.72); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, y + fh - 10, Wd, 10);
    if ((i + f) % 3 === 0) { g.fillStyle = '#8a8f94'; g.fillRect(30, y + fh * 0.74, Wd - 60, 5); for (let x = 34; x < Wd - 30; x += 14) g.fillRect(x, y + fh * 0.74, 3, fh * 0.22); }
    if ((i + f) % 4 === 1) { g.fillStyle = '#dfe2e4'; g.fillRect(Wd - 110, y + fh * 0.76, 70, fh * 0.18); g.fillStyle = '#9aa0a5'; g.fillRect(Wd - 104, y + fh * 0.8, 58, 4); }
  }
  const y0 = H - fh;                                              // the shop floor
  g.fillStyle = '#2a2e33'; g.fillRect(0, y0, Wd, fh);
  if (i % 4 === 3) { g.fillStyle = '#9aa0a5'; g.fillRect(24, y0 + fh * 0.34, Wd - 48, fh * 0.66); g.strokeStyle = '#7c8287'; g.lineWidth = 2; for (let y = y0 + fh * 0.36; y < H; y += 9) { g.beginPath(); g.moveTo(24, y); g.lineTo(Wd - 24, y); g.stroke(); } }
  else {
    g.fillStyle = NIGHT ? '#f4e8c0' : '#cfd8dc'; g.fillRect(24, y0 + fh * 0.34, Wd - 48, fh * 0.66);
    for (let k = 0; k < 26; k++) { g.fillStyle = ['#c2262d', '#f2c41c', '#1f5fb0', '#2e8b57', '#c2356a', '#e8641c', '#ffffff', '#3a3d40'][Math.floor(r() * 8)]; g.fillRect(34 + r() * (Wd - 110), y0 + fh * (0.4 + r() * 0.5), 18 + r() * 34, 14 + r() * 26); }
    g.fillStyle = '#1c1c1e'; g.fillRect(Wd / 2 - 46, y0 + fh * 0.42, 92, fh * 0.58); g.fillStyle = NIGHT ? '#fff6d8' : '#e9eef0'; g.fillRect(Wd / 2 - 40, y0 + fh * 0.45, 80, fh * 0.55);
  }
  g.fillStyle = s.bg; g.fillRect(8, y0 + 4, Wd - 16, fh * 0.3); g.strokeStyle = s.fg; g.lineWidth = 3; g.strokeRect(12, y0 + 8, Wd - 24, fh * 0.3 - 8);
  g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = Math.min(fh * 0.17, 64); g.font = `bold ${size}px sans-serif`; while (g.measureText(s.name).width > Wd - 50 && size > 14) { size -= 2; g.font = `bold ${size}px sans-serif`; }
  g.fillText(s.name, Wd / 2, y0 + 4 + fh * 0.115); g.font = `${Math.max(13, size * 0.48)}px sans-serif`; g.fillText(s.sub, Wd / 2, y0 + 4 + fh * 0.235);
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(50,40,30,${0.03 + r() * 0.06})`; g.fillRect(r() * Wd, r() * (H - fh), 5 + r() * 26, 10 + r() * 70); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class GumtiMarket {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): GumtiMarket | null { return map.area === AREA && ON ? new GumtiMarket() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]);
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const face = (u: number, y: number, v: number, w: number, h: number, mat: THREE.Material, dv: number): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(N[0] * dv, N[1] * dv); this.group.add(m);
    };
    // ---- the carriageway from front to front, the middle kerb
    mb.polygon([W(0, VA), W(LEN, VA), W(LEN, VB), W(0, VB)], 0.04, C('#4b4d50'));
    mb.polygon([W(1, VA), W(LEN - 1, VA), W(LEN - 1, VA + 1.6), W(1, VA + 1.6)], 0.07, C('#9a968d')); mb.polygon([W(1, VB - 1.6), W(LEN - 1, VB - 1.6), W(LEN - 1, VB), W(1, VB)], 0.07, C('#9a968d'));
    const MV = 5.4;
    for (let u = 10; u < 104; u += 1.5) box(u + 0.75, 0.16, MV, 1.5, 0.32, 0.5, Math.round(u / 1.5) % 2 ? '#f2c41c' : '#1c1c1e');
    { const a = W(10, MV), b = W(104, MV); k.rings.push({ ring: [a, b], h: 0.32, thin: true }); }
    // ---- the two rows of shop houses
    SHOPS.forEach((s, i) => {
      const w = s.u1 - s.u0, h = s.fl * 3.2, uc = (s.u0 + s.u1) / 2, vf = s.side < 0 ? VA : VB, vc = vf + s.side * DEPTH / 2;
      box(uc, h / 2, vc, w - 0.04, h, DEPTH, s.wall); box(uc, h + 0.35, vc, w - 0.04, 0.7, DEPTH, '#bdb7ab');
      const tex = frontTexture(s, i);
      face(uc, h / 2, vf - s.side * 0.03, w - 0.06, h, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: new THREE.Color(NIGHT ? '#8a8270' : '#000000'), emissiveMap: NIGHT ? tex : null }), -s.side);
      if (i % 3 !== 1) box(uc, 3.0, vf - s.side * 0.8, w - 0.6, 0.08, 1.6, ['#b8201a', '#1f5fb0', '#2e8b57', '#e8862a', '#8a8f94'][i % 5]);
      if (i % 5 === 2) { box(uc - w / 2 + 0.6, h + 1.4, vc, 0.9, 1.4, 0.9, '#1c1c1e'); }
      if (NIGHT) { const [x, z] = W(uc, vf - s.side * 1.6); k.bulbs.add(x, 2.6, z, '#fff0c8', -1, 7); }
    });
    // ---- the motorcycles parked in rows, cones, carts
    const moto = (u: number, v: number, rot: number, col: string): void => {
      const [x, z] = W(u, v), c = Math.cos(rot), s = Math.sin(rot), P = (a: number, b: number): [number, number] => [x + c * a - s * b, z + s * a + c * b];
      for (const a of [-0.62, 0.62]) { const [wx, wz] = P(a, 0); g.add(new THREE.TorusGeometry(0.28, 0.07, 5, 10), '#151516', new THREE.Matrix4().makeTranslation(wx, 0.35, wz).multiply(new THREE.Matrix4().makeRotationY(-rot))); }
      g.box(x, 0.62, z, 1.0, 0.3, 0.3, col, -rot); { const [sx, sz] = P(-0.25, 0); g.box(sx, 0.84, sz, 0.6, 0.1, 0.28, '#1c1c1e', -rot); }
      { const [hx, hz] = P(0.5, 0); g.cyl(hx, 0.6, hz, 0.03, 0.5, '#8a8f94', 5).box(hx, 1.1, hz, 0.06, 0.05, 0.6, '#1c1c1e', -rot); }
    };
    const MC = ['#b8201a', '#1c1c1e', '#1f5fb0', '#8a8f94', '#1c1c1e', '#2e6b3a', '#d9d6cf'], across = Math.atan2(N[1], N[0]);
    let mi = 0;
    for (const [v, rot, skip] of [[VA + 2.6, across + 0.15, 9], [VB - 2.6, across + Math.PI - 0.15, 7], [MV - 1.1, across + 0.5, 5], [MV + 1.1, across + Math.PI + 0.5, 6]] as number[][]) for (let u = 6; u < 108; u += 1.0) { mi++; if (mi % skip === 0 || (mi * 7) % 13 < 3 || (Math.abs(v - MV) < 2 && (u < 12 || u > 102))) continue; moto(u, v, rot, MC[mi % MC.length]); }
    for (const u of [20, 34, 48, 62, 76, 90]) { const [a, b] = [W(u - 3, VA + 2.6), W(u + 3, VA + 2.6)]; k.solid.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2.6, 1]); const [c2, d2] = [W(u - 3, VB - 2.6), W(u + 3, VB - 2.6)]; k.solid.push([(c2[0] + d2[0]) / 2, (c2[1] + d2[1]) / 2, 2.6, 1]); }
    for (const u of [4, 7, 107, 110]) { const [x, z] = W(u, MV); g.cyl(x, 0, z, 0.2, 0.05, '#d8531c', 6).cyl(x, 0.05, z, 0.14, 0.62, '#e8641c', 8, 0.03).cyl(x, 0.3, z, 0.105, 0.12, '#ffffff', 8, 0.085); }
    const cart = (u: number, v: number, fruit: boolean): void => {
      const [x, z] = W(u, v); box(u, 0.85, v, 2.2, 0.12, 1.3, '#8a6a48'); for (const [du, dv] of [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]]) { const [wx, wz] = W(u + du, v + dv); g.cyl(wx, 0, wz, 0.04, 0.85, '#5a4634', 5); }
      if (fruit) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const [fx, fz] = W(u - 0.8 + i * 0.52, v - 0.4 + j * 0.4); g.sphere(fx, 1.05, fz, 0.2, ['#e8862a', '#c2262d', '#f2c41c', '#6fae3a'][(i + j) % 4], 1, 0.8, 1); }
      else { box(u, 1.25, v, 1.2, 0.7, 0.8, '#cfd8dc'); box(u + 0.8, 1.0, v, 0.5, 0.2, 0.5, '#3a3d40'); }
      for (const du of [-1, 1]) { const [px, pz] = W(u + du, v); g.cyl(px, 0.9, pz, 0.025, 1.5, '#8a8f94', 4); } box(u, 2.42, v, 2.5, 0.06, 1.6, fruit ? '#2e8b57' : '#c2262d');
      k.solid.push([x, z, 1.3, 1.2]); if (NIGHT) k.bulbs.add(x, 2.2, z, '#ffe9b0', -1, 5);
    };
    cart(15, VB - 3.4, true); cart(58, VA + 3.4, false); cart(84, VB - 3.4, true); cart(100, VA + 3.4, true);
    // ---- lamps on the middle kerb, strings of flags across the street
    for (let u = 16; u <= 100; u += 21) { const [x, z] = W(u, MV); g.cyl(x, 0.3, z, 0.08, 7.2, '#8a8f94', 6); k.rod([x - N[0] * 1.6, 7.4, z - N[1] * 1.6], [x + N[0] * 1.6, 7.4, z + N[1] * 1.6], '#8a8f94', 0.05);
      for (const d of [-1.6, 1.6]) { g.box(x + N[0] * d, 7.32, z + N[1] * d, 0.5, 0.1, 0.25, NIGHT ? '#fff4d0' : '#e9eef0', ry); if (NIGHT) k.bulbs.add(x + N[0] * d, 7, z + N[1] * d, '#fff0d0', -1, 14); } }
    const FL = ['#e8862a', '#ffffff', '#2e8b57', '#c2262d', '#f2c41c', '#1f5fb0'];
    for (const u of [26, 50, 72, 94]) { const a = W(u, VA), b = W(u, VB); k.rod([a[0], 6.2, a[1]], [b[0], 6.2, b[1]], '#3a3d40', 0.015); for (let i = 1; i < 22; i++) { const t = i / 22, [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; g.box(x, 6.0 - Math.sin(t * Math.PI) * 0.5, z, 0.02, 0.36, 0.3, FL[(i + u) % FL.length], ry); } }
    // ---- the small pink temple with its white spire at the end of the middle kerb
    { const u = 108.5, [x, z] = W(u, MV); box(u, 1.3, MV, 2.6, 2.6, 2.6, '#e6a79c'); box(u, 0.2, MV, 3, 0.4, 3, '#c98a7e'); box(u, 2.7, MV, 2.9, 0.2, 2.9, '#f4f1ea');
      for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6; g.cyl(x, 2.8 + t0 * 2.6, z, 1.1 * (1 - Math.pow(t0, 1.6) * 0.85), 2.6 / 6, i % 2 ? '#faf8f3' : '#e9e5dc', 8, 1.1 * (1 - Math.pow(t1, 1.6) * 0.85)); }
      g.cyl(x, 5.4, z, 0.04, 1.2, '#d8b24a', 4, 0.01).box(x + 0.4, 6.3, z, 0.8, 0.5, 0.02, '#c8281e', ry);
      { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.9), new THREE.MeshStandardMaterial({ color: NIGHT ? '#e8c890' : '#3a2a22', emissive: new THREE.Color(NIGHT ? '#8a6a3a' : '#000000') })), [dx, dz] = W(u - 1.31, MV); m.position.set(dx, 1.2, dz); m.rotation.y = Math.atan2(-U[0], -U[1]); this.group.add(m); } k.solid.push([x, z, 1.6, 3]); if (NIGHT) k.bulbs.add(x, 2.2, z, '#ffd9a0', -1, 7); }
    { const t = banner(1024, 200, '#1f5fb0', '#ffffff', [{ text: 'गुमटी नं. 5 बाज़ार', size: 100, color: '#ffffff', y: 90 }, { text: 'GUMTI No. 5 MARKET', size: 54, color: '#f6d23a', y: 164 }]);
      const a = W(3, VA + 1), b = W(3, VB - 1); g.cyl(a[0], 0, a[1], 0.1, 7, '#8a8f94', 6).cyl(b[0], 0, b[1], 0.1, 7, '#8a8f94', 6); k.rod([a[0], 6.9, a[1]], [b[0], 6.9, b[1]], '#8a8f94', 0.08);
      for (const d of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.7), bannerMat(t, NIGHT ? 0.7 : 0.05)), [x, z] = W(3 + d * 0.1, (VA + VB) / 2); m.position.set(x, 6.0, z); m.rotation.y = Math.atan2(U[0] * d, U[1] * d); this.group.add(m); }
      k.solid.push([a[0], a[1], 0.2, 6], [b[0], b[1], 0.2, 6]); }
    k.finish();
  }
}
