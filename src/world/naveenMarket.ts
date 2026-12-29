import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 Naveen Market (the forty-fifth of Kanpur's places built from references, 2026-12-29), the clothes market on the
 Mall Road, in the Parmat part by its metro station. OpenStreetMap has the market's lanes: four short lanes that
 run north from the Mall Road to a back lane, about 50 m apart, and a ragged scatter of footprints between them.
 The lanes are kept; the footprints between them are replaced by three blocks of shop houses of my own, so every
 shop's width and height is mine. The look is from frames of three visitors' videos (YouTube ids zdCOc5a36yQ,
 _RgS_DO7XOE, -3u4myPxv1c):

   the blocks     shop houses of three and four floors wall to wall, a glass front or a shutter under a bright
                  signboard on every one (every name made up), windows and air-conditioners above
   the lanes      motorcycles parked in rows, racks of clothes and tables of sandals out on the paving,
                  big coloured umbrellas, lamp posts
   the road side  a row of low stalls under tin awnings hung with bags and garments along the Mall Road,
                  hoardings on the roofs (made up), a board with the market's name at the first lane
*/

const AREA = 'kidwai_nagar_2';
const O: P2 = [398, 551], U: P2 = [0.985, 0.172], N: P2 = [0.172, -0.985];     // U east along the Mall Road, N north up the lanes
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * N[0] + (z - O[1]) * N[1]];
const LANES = [0, 51.8, 98.5, 145.2], V0 = 9.5, V1 = 56, GAP = 5.4;
type Shop = { u0: number; u1: number; v0: number; v1: number; side: number; fl: number; wall: string; name: [string, string, string, string] };
const NAMES: [string, string, string, string][] = [
  ['रूपसी साड़ी', 'SAREES · SUITS', '#a01f4a', '#fff3c4'], ['Zeenat Collection', 'LADIES WEAR', '#1c1c1e', '#f2c41c'], ['चाँदनी फुटवियर', 'FOOTWEAR', '#1f5fb0', '#ffffff'], ['Step Style', 'SHOES & SANDALS', '#c2262d', '#ffffff'],
  ['Meher Boutique', 'DESIGNER SUITS', '#5a2a7a', '#f2e6c4'], ['Bagwala', 'BAGS · LUGGAGE', '#2e6b3a', '#ffffff'], ['नूर गारमेंट्स', 'KIDS WEAR', '#e8641c', '#ffffff'], ['Kanha Kurti House', 'KURTIS', '#c2356a', '#ffffff'],
  ['Royal Tailors', 'SUITING · SHIRTING', '#27323a', '#e8d8a8'], ['Sitara Bangles', 'BANGLES · COSMETICS', '#b8201a', '#f2c41c'], ['Denim Adda', 'JEANS · T-SHIRTS', '#1f3a5f', '#ffffff'], ['लाडली ड्रेसेज़', 'GIRLS DRESSES', '#d94a8a', '#ffffff'],
  ['Chhota Bazaar', 'GIFTS · TOYS', '#f2c41c', '#1c1c1e'], ['Gulnaaz Dupatta', 'DUPATTA · STOLES', '#2f8a8a', '#ffffff'], ['Shagun Lehenga', 'BRIDAL WEAR', '#8a1f2a', '#f2c41c'], ['Mobile Point', 'COVERS · REPAIR', '#1c1c1e', '#4fd0ff'],
];
const WALLS = ['#e9dcc4', '#d9c9d0', '#cfd9dc', '#e6d2b8', '#d8dcc8', '#e3e0da', '#e0c8bc', '#8a4a3a'];
const SHOPS: Shop[] = [];
export const NAVEEN: Building[] = [];
let ON = false;

/** before the city is built: the footprints between the lanes out, my own shop houses in for collision */
export function prepareNaveenMarket(map: MapData): void {
  NAVEEN.length = 0; SHOPS.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return u > 1 && u < LANES[3] - 1 && v > 5.2 && v < V1 + 2.6; };
  map.buildings = map.buildings.filter((b) => !inZone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => { const [u, v] = loc(q.p[0], q.p[1]); return !(u > -3 && u < LANES[3] + 3 && v > 5.2 && v < V1 + 1); });
  let sd = 57, ni = 0; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let b = 0; b < 3; b++) { const a = LANES[b] + GAP, c = LANES[b + 1] - GAP, mid = (a + c) / 2;
    for (const side of [-1, 1]) { let v = V0; while (v < V1 - 3) { const w = Math.min(6.5 + Math.round(rnd() * 3), V1 - v), d = V1 - v - w < 4 ? V1 - v : w;
        SHOPS.push({ u0: side < 0 ? a : mid, u1: side < 0 ? mid : c, v0: v, v1: v + d, side, fl: 3 + Math.floor(rnd() * 1.7), wall: WALLS[ni % WALLS.length], name: NAMES[ni % NAMES.length] }); ni++; v += d; } } }
  for (const s of SHOPS) NAVEEN.push({ pts: [W(s.u0, s.v0), W(s.u1, s.v0), W(s.u1, s.v1), W(s.u0, s.v1)], h: s.fl * 3.3, name: '', kind: 'yes' } as unknown as Building);
}

function frontTexture(s: Shop, i: number, wide = false): THREE.CanvasTexture {
  const Wd = wide ? 1024 : 512, H = 512, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const g = cv.getContext('2d')!, fh = H / s.fl; let sd = 11 + i * 17; const r = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  g.fillStyle = s.wall; g.fillRect(0, 0, Wd, H);
  for (let f = 1; f < s.fl; f++) { const y = H - (f + 1) * fh, n = (wide ? 5 : 2) + (i % 2);
    for (let k = 0; k < n; k++) { const x = 30 + k * ((Wd - 60) / n) + 8, w = (Wd - 60) / n - 22; g.fillStyle = NIGHT && r() < 0.5 ? '#e6d49a' : (i + f) % 4 === 0 ? '#5a8aa8' : '#3f4a52'; g.fillRect(x, y + fh * 0.2, w, fh * 0.52); g.strokeStyle = '#f1efe8'; g.lineWidth = 4; g.strokeRect(x, y + fh * 0.2, w, fh * 0.52); if (r() < 0.4) { g.fillStyle = '#e9eef0'; g.fillRect(x + w - 34, y + fh * 0.76, 34, 20); } }
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, y + fh - 6, Wd, 6); }
  const y0 = H - fh, [name, sub, bg, fg] = s.name;
  g.fillStyle = bg; g.fillRect(8, y0 - 10, Wd - 16, fh * 0.36); g.fillStyle = fg; g.textAlign = 'center'; g.font = `bold ${Math.round(fh * 0.17)}px sans-serif`; g.fillText(name, Wd / 2, y0 + fh * 0.13); g.font = `bold ${Math.round(fh * 0.08)}px sans-serif`; g.fillText(sub, Wd / 2, y0 + fh * 0.25);
  if (i % 5 === 4) { g.fillStyle = '#9aa0a5'; g.fillRect(20, y0 + fh * 0.36, Wd - 40, fh * 0.64); g.strokeStyle = '#7c8287'; g.lineWidth = 2; for (let y = y0 + fh * 0.38; y < H; y += 9) { g.beginPath(); g.moveTo(20, y); g.lineTo(Wd - 20, y); g.stroke(); } }
  else { g.fillStyle = NIGHT ? '#fff4d8' : '#dfe8ea'; g.fillRect(20, y0 + fh * 0.36, Wd - 40, fh * 0.64); for (let k = 0; k < (wide ? 60 : 30); k++) { g.fillStyle = ['#c2262d', '#f2c41c', '#1f5fb0', '#2e8b57', '#c2356a', '#e8641c', '#ffffff', '#5a2a7a'][Math.floor(r() * 8)]; g.fillRect(28 + r() * (Wd - 90), y0 + fh * (0.42 + r() * 0.3), 14 + r() * 22, 24 + r() * 44); }
    g.fillStyle = '#27323a'; g.fillRect(Wd / 2 - 30, y0 + fh * 0.5, 60, fh * 0.5); g.strokeStyle = '#8f969c'; g.lineWidth = 4; g.strokeRect(20, y0 + fh * 0.36, Wd - 40, fh * 0.64); }
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(50,40,30,${0.03 + r() * 0.05})`; g.fillRect(r() * Wd, r() * (H - fh), 5 + r() * 26, 10 + r() * 70); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class NaveenMarket {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): NaveenMarket | null { return map.area === AREA && ON ? new NaveenMarket() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]);
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const face = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.5 : 0.04)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const COLS = ['#c2262d', '#f2c41c', '#1f5fb0', '#2e8b57', '#c2356a', '#e8641c', '#5a2a7a', '#f1ede4'];
    // ---- paving between the lanes and the houses, and along the Mall Road
    for (let b = 0; b < 3; b++) { const a = LANES[b] + 2.75, c = LANES[b + 1] - 2.75; mb.polygon([W(a, 5.2), W(c, 5.2), W(c, V1 + 2.4), W(a, V1 + 2.4)], 0.06, C('#b9b2a4')); }
    // ---- the shop houses: a wall, a front with its signboard, an awning, a parapet, tanks on some roofs
    SHOPS.forEach((s, i) => { const h = s.fl * 3.3, uc = (s.u0 + s.u1) / 2, vc = (s.v0 + s.v1) / 2, uf = s.side < 0 ? s.u0 : s.u1, n: P2 = [U[0] * s.side, U[1] * s.side];
      box(uc, h / 2, vc, s.u1 - s.u0, h, s.v1 - s.v0, s.wall); box(uc, h + 0.25, vc, s.u1 - s.u0, 0.5, s.v1 - s.v0, '#c9c2b0'); face(uf + s.side * 0.04, h / 2, vc, s.v1 - s.v0 - 0.1, h, frontTexture(s, i), n);
      box(uf + s.side * 0.8, 3.25, vc, 1.6, 0.1, s.v1 - s.v0 - 0.6, COLS[i % 8]); if (i % 3 === 0) { const [x, z] = W(uc, vc); g.cyl(x, h + 0.5, z, 0.8, 1.4, '#1c1c1e', 10); }
      if (s.v0 === V0) face(uc, h / 2, V0 - 0.04, s.u1 - s.u0 - 0.1, h, frontTexture({ ...s, name: NAMES[(i + 5) % NAMES.length] }, i + 40, true), [-N[0], -N[1]]);
      if (s.v1 === V1) face(uc, h / 2, V1 + 0.04, s.u1 - s.u0 - 0.1, h, frontTexture({ ...s, name: NAMES[(i + 9) % NAMES.length] }, i + 80, true), N);
      if (NIGHT && i % 2 === 0) { const [x, z] = W(uf + s.side * 1.8, vc); k.bulbs.add(x, 2.8, z, '#fff0c8', -1, 7); } });
    // ---- the lanes: motorcycles in rows, racks of clothes, tables of sandals, umbrellas, lamp posts
    const moto = (u: number, v: number, rot: number, col: string): void => { const [x, z] = W(u, v), c = Math.cos(rot), s = Math.sin(rot), P = (a: number): [number, number] => [x + c * a, z + s * a];
      for (const a of [-0.62, 0.62]) { const [wx, wz] = P(a); g.add(new THREE.TorusGeometry(0.28, 0.07, 5, 10), '#151516', new THREE.Matrix4().makeTranslation(wx, 0.35, wz).multiply(new THREE.Matrix4().makeRotationY(-rot))); }
      g.box(x, 0.62, z, 1.0, 0.3, 0.3, col, -rot); const [sx, sz] = P(-0.25); g.box(sx, 0.84, sz, 0.6, 0.1, 0.28, '#1c1c1e', -rot); const [hx, hz] = P(0.5); g.cyl(hx, 0.6, hz, 0.03, 0.5, '#8a8f94', 5); };
    const MC = ['#b8201a', '#1c1c1e', '#1f5fb0', '#8a8f94', '#1c1c1e', '#2e6b3a', '#d9d6cf'], across = Math.atan2(U[1], U[0]);
    let mi = 0;
    for (let b = 0; b < 4; b++) for (const s of [-1, 1]) { if ((b === 0 && s < 0) || (b === 3 && s > 0)) continue; const uu = LANES[b] + s * 3.6;
      for (let v = 12; v < V1 - 2; v += 1.0) { mi++; const seg = Math.floor(v / 9) % 3; if (seg === 0 && mi % 7) moto(uu, v, across + (s > 0 ? 0.2 : Math.PI - 0.2), MC[mi % 7]);
        else if (seg === 1 && mi % 5 === 0) { box(uu + s * 0.4, 1.7, v, 0.05, 0.05, 2.6, '#8a8f94'); for (const dv of [-1.3, 1.3]) box(uu + s * 0.4, 0.85, v + dv, 0.05, 1.7, 0.05, '#8a8f94'); for (let j = 0; j < 9; j++) box(uu + s * 0.4, 1.15, v - 1.15 + j * 0.29, 0.5, 1.0, 0.07, COLS[(mi + j * 3) % 8]); const [x, z] = W(uu + s * 0.4, v); k.solid.push([x, z, 1.3, 1.8]); }
        else if (seg === 2 && mi % 6 === 0) { box(uu + s * 0.3, 0.8, v, 1.3, 0.08, 2.2, '#8a6a48'); for (let j = 0; j < 10; j++) box(uu + s * 0.3 - 0.4 + (j % 2) * 0.8, 0.9, v - 0.9 + Math.floor(j / 2) * 0.45, 0.5, 0.1, 0.22, COLS[(mi + j) % 8]); const [x, z] = W(uu + s * 0.3, v); k.solid.push([x, z, 1.2, 1]);
          g.cyl(x, 0, z, 0.03, 2.6, '#8a8f94', 5).cyl(x, 2.6, z, 1.7, 0.5, COLS[(mi >> 1) % 6], 8, 0.05); } } }
    for (let b = 0; b < 4; b++) for (const v of [14, 34, 52]) { const s = b % 2 ? 1 : -1, [x, z] = W(LANES[b] + s * 2.95, v); if ((b === 0 && s < 0) || (b === 3 && s > 0)) continue; g.cyl(x, 0, z, 0.08, 6.4, '#3a3d40', 6); g.box(x - U[0] * s * 0.7, 6.4, z - U[1] * s * 0.7, 1.5, 0.1, 0.3, NIGHT ? '#fff4d0' : '#e9eef0', ry); if (NIGHT) k.bulbs.add(x - U[0] * s * 0.9, 6.1, z - U[1] * s * 0.9, '#fff0d0', -1, 13); k.solid.push([x, z, 0.2, 6]); }
    // ---- the road side: low stalls under tin awnings hung with bags and garments, the market's board, hoardings on the roofs
    for (let b = 0; b < 3; b++) for (let u = LANES[b] + GAP + 1; u < LANES[b + 1] - GAP - 3; u += 4.2) { const j = Math.round(u * 3);
      for (const du of [0, 3.6]) box(u + du, 1.3, 6.0, 0.08, 2.6, 0.08, '#5a5f64'); box(u + 1.8, 1.3, 8.6, 3.7, 2.6, 0.08, '#8f969c'); { const [x, z] = W(u + 1.8, 6.9); g.add(new THREE.BoxGeometry(4.0, 0.06, 3.6), ['#8f9aa2', '#2f7fd0', '#c2262d'][j % 3], new THREE.Matrix4().makeTranslation(x, 2.7, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(-0.14))); k.solid.push([x, z + 1, 1.6, 2.6]); }
      box(u + 1.8, 0.5, 7.6, 3.4, 1.0, 1.6, '#8a6a48'); for (let i = 0; i < 7; i++) { box(u + 0.3 + i * 0.5, 1.9, 6.3, 0.4, 0.75, 0.2, COLS[(j + i * 3) % 8]); box(u + 0.3 + i * 0.5, 1.25, 7.4 + (i % 2) * 0.5, 0.4, 0.5, 0.4, COLS[(j + i) % 8]); } if (NIGHT && j % 2 === 0) { const [x, z] = W(u + 1.8, 7); k.bulbs.add(x, 2.3, z, '#fff0c8', -1, 6); } }
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.8), bannerMat(banner(1024, 288, '#1f4fa0', '#ffffff', [{ text: 'नवीन मार्केट', size: 120, color: '#ffffff', y: 125 }, { text: 'NAVEEN MARKET', size: 82, color: '#f2c41c', y: 235 }]), NIGHT ? 0.6 : 0.1)), [x, z] = W(0, 6.2); m.position.set(x, 6.3, z); m.rotation.y = Math.atan2(-N[0], -N[1]); m.material.side = THREE.DoubleSide; this.group.add(m);
      for (const du of [-3.4, 3.4]) { const [px, pz] = W(du, 6.2); g.cyl(px, 0, pz, 0.12, 7.2, '#8f969c', 8); k.solid.push([px, pz, 0.25, 7]); } }
    [[28, 'SALE · सेल', 'up to 50% off', '#c2262d'], [76, 'Wedding Season', 'नया कलेक्शन', '#5a2a7a'], [122, 'Winter Fest', 'shawls · jackets', '#1f5fb0']].forEach(([u, a, b2, bg], i) => { const s = SHOPS.find((q) => q.v0 === V0 && q.u0 <= (u as number) && q.u1 >= (u as number)); if (!s) return; const h = s.fl * 3.3, uc = (s.u0 + s.u1) / 2;
      face(uc, h + 3.6, V0 + 1.0, 9, 4.2, banner(768, 360, bg as string, '#ffffff', [{ text: a as string, size: 110, color: '#ffffff', y: 160 }, { text: b2 as string, size: 64, color: '#f2c41c', y: 280 }]), [-N[0], -N[1]]); for (const du of [-3.5, 3.5]) box(uc + du, h + 1.2, V0 + 1.1, 0.12, 1.6, 0.12, '#5a5f64'); void i; });
    k.finish();
  }
}
