import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import type { Building, MapData, P2 } from './types';

/*
 Z Square Mall (the twelfth of Kanpur's places built from references, 2026-12-28), on the Mall Road. It stands on the
 line between two parts of the city's map (Chowk and Civil Lines), and both maps hold its footprint whole, so it is built
 in whichever of the two is loaded. From frames of three visitors' videos (YouTube ids crxb_iu9GF4, xyEC4i1dLgY,
 ERF5QrTJLi4) and OpenStreetMap's footprint, kept exactly:

   the block     seven floors' height of beige stone panels in a grid over a band of dark shopfront glass (one drawn bay
                 repeated along every wall), a grey band and an overhanging rim at the top, plant on the roof
   the corner    where the wall curves to the crossing: the great round window, dark glass in a red ring
   the front     on the Mall Road: the glass entrance box under a canopy, the mall's name high over it, shop signs on
                 the wall (every shop's name made up), a strip of warm light over the shopfronts
   the forecourt paving, royal palms in a row, a hedge, lamp posts, the yellow security booth and yellow barriers at the
                 drive, the tall sign pylon by the road, the way down to the parking in the side wall

 Which wall carries the entrance and which the round window is read from the footprint and the roads; the signs' places,
 the forecourt's depth and the parking's way in are my own.
*/

const AREAS = ['kidwai_nagar_7', 'kidwai_nagar_3'];
export const Z_SQUARE: Building[] = [];
const H = 26, STONE = '#d6cdb8';
const SHOPS: [string, string, string][] = [['VASTRA', '#b0261e', '#ffffff'], ['CINE NINE', '#14161a', '#f2c41c'], ['ZAIKA COURT', '#f2c41c', '#1c1c1c'], ['KIDOZ', '#2a62b8', '#ffffff'], ['BAZAAR 24', '#1f7a43', '#ffffff'], ['LUXE & CO', '#f4f1ea', '#2a2a2a']];

const mid = (pts: P2[]): P2 => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
interface Edge { a: P2; b: P2; l: number; dx: number; dz: number; nx: number; nz: number }
function edge(pts: P2[], i: number): Edge {
  const a = pts[i % pts.length], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, c = mid(pts);
  let nx = dz, nz = -dx; if (nx * ((a[0] + b[0]) / 2 - c[0]) + nz * ((a[1] + b[1]) / 2 - c[1]) < 0) { nx = -nx; nz = -nz; }
  return { a, b, l, dx, dz, nx, nz };
}
/** a point on an edge: t along it (0..1), `out` m off the wall */
const on = (e: Edge, t: number, out: number): P2 => [e.a[0] + (e.b[0] - e.a[0]) * t + e.nx * out, e.a[1] + (e.b[1] - e.a[1]) * t + e.nz * out];

/** before the city is built: the mall out of the city's build, the street's trees off its forecourt */
export function prepareZSquare(map: MapData): void {
  if (!AREAS.includes(map.area)) return;
  const mall = map.buildings.find((b) => b.name === 'Z Square Mall');
  Z_SQUARE.length = 0;
  if (!mall || mall.pts.length < 17) return;
  Z_SQUARE.push(mall);
  map.buildings = map.buildings.filter((b) => b !== mall);
  const fronts = [edge(mall.pts, 15), edge(mall.pts, 16)];
  map.furniture = map.furniture.filter((f) => !fronts.some((e) => { const t = (f.p[0] - e.a[0]) * e.dx + (f.p[1] - e.a[1]) * e.dz, o = (f.p[0] - e.a[0]) * e.nx + (f.p[1] - e.a[1]) * e.nz; return t > -4 && t < e.l + 4 && o > -1 && o < 17; }));
}

/** one bay of wall, top to bottom: the grey band, stone panels in a grid, the steel line, the shopfront glass */
function wallTexture(): THREE.CanvasTexture {
  const W = 256, HH = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = HH;
  const g = cv.getContext('2d')!;
  let s = 17; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.fillStyle = STONE; g.fillRect(0, 0, W, HH);
  for (let row = 0; row < 11; row++) for (let col = 0; col < 2; col++) { const v = Math.round((r() - 0.5) * 14); g.fillStyle = `rgb(${214 + v},${205 + v},${184 + v})`; g.fillRect(col * 128 + 1, 70 + row * 68 + 1, 126, 66); }
  g.strokeStyle = 'rgba(70,60,40,0.55)'; g.lineWidth = 2;
  for (let row = 0; row <= 11; row++) { g.beginPath(); g.moveTo(0, 70 + row * 68); g.lineTo(W, 70 + row * 68); g.stroke(); }
  for (const x of [0, 128, 256]) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 818); g.stroke(); }
  g.fillStyle = '#8f9499'; g.fillRect(0, 0, W, 70); g.fillStyle = '#6f7479'; g.fillRect(0, 62, W, 8);
  g.fillStyle = '#b9bec2'; g.fillRect(0, 818, W, 14);
  g.fillStyle = NIGHT ? '#4a5a66' : '#27313a'; g.fillRect(0, 832, W, 192);
  g.fillStyle = 'rgba(190,210,225,0.16)'; g.fillRect(8, 840, 112, 150); g.fillRect(136, 840, 112, 150);
  g.fillStyle = '#9aa0a5'; for (const x of [0, 124, 252]) g.fillRect(x, 832, 4, 192); g.fillRect(0, 996, W, 28);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** the great round window: dark glass in panes, a red ring round it */
function portholeTexture(): THREE.CanvasTexture {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#b3262b'; g.beginPath(); g.arc(256, 256, 255, 0, 7); g.fill();
  g.fillStyle = '#d9d6cf'; g.beginPath(); g.arc(256, 256, 226, 0, 7); g.fill();
  g.fillStyle = NIGHT ? '#3f6f78' : '#1f3d47'; g.beginPath(); g.arc(256, 256, 212, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(256, 256, 212, 0, 7); g.clip();
  g.strokeStyle = 'rgba(200,215,220,0.6)'; g.lineWidth = 4;
  for (let i = 44; i < S; i += 53) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.moveTo(60, 400); g.lineTo(330, 40); g.lineTo(420, 40); g.lineTo(150, 440); g.fill();
  g.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class ZSquare {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): ZSquare | null { return AREAS.includes(map.area) && Z_SQUARE.length ? new ZSquare(Z_SQUARE[0].pts) : null; }

  private constructor(pts: P2[]) {
    const k = this.k, g = k.geo, mb = k.mb, n = pts.length;
    this.group = k.group;
    const sign = (e: Edge, t: number, y: number, w: number, h: number, tex: THREE.Texture, glow: number, out = 0.08): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(tex, glow)); const [x, z] = on(e, t, out); m.position.set(x, y, z); m.rotation.y = Math.atan2(e.nx, e.nz); this.group.add(m);
    };
    const boxOn = (e: Edge, t: number, out: number, y: number, along: number, sy: number, deep: number, col: string): void => { const [x, z] = on(e, t, out); g.box(x, y, z, along, sy, deep, col, -Math.atan2(e.dz, e.dx)); };
    // ---- the block on its footprint
    { const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < n; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 6)); pos.push(ax, 0, az, bx, 0, bz, bx, H, bz, ax, 0, az, bx, H, bz, ax, H, az); uv.push(0, 0, nb, 0, nb, 1, 0, 0, nb, 1, 0, 1); }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 0.75, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#262320' : '#000000') }));
      m.castShadow = m.receiveShadow = true; this.group.add(m); }
    const ring = [...pts, pts[0]];
    mb.polygon(pts, H - 0.05, C('#9a9c9e'));
    mb.slab(ring, 3.2, H, H + 0.5, C('#8f9499'));                                     // the overhanging rim
    mb.slab(ring, 0.4, H + 0.5, H + 1.4, C('#b9bec2'));
    { const c = mid(pts); for (const [dx, dz, w, d, h] of [[-12, 8, 14, 9, 3.2], [16, -10, 10, 7, 2.6], [-30, -22, 8, 8, 4], [6, 22, 18, 6, 2.2]]) g.box(c[0] + dx, H + h / 2, c[1] + dz, w, h, d, '#a9adb0', 0.35); }
    // ---- the curved corner: the great round window
    { const e = edge(pts, 12), m = new THREE.Mesh(new THREE.CircleGeometry(6.4, 48), new THREE.MeshStandardMaterial({ map: portholeTexture(), roughness: 0.4, emissive: new THREE.Color(NIGHT ? '#1c3a40' : '#000000'), side: THREE.DoubleSide }));
      const [x, z] = on(e, 0.5, 0.22); m.position.set(x, 14.5, z); m.rotation.y = Math.atan2(e.nx, e.nz); this.group.add(m); }
    // ---- the front on the Mall Road: the entrance box, the name, the shops' signs, the strip of light
    const F = edge(pts, 16), F2 = edge(pts, 15);
    boxOn(F, 0.5, 2, 4.2, 13, 8.4, 4, NIGHT ? '#51626e' : '#2c3944');                       // the glass box
    boxOn(F, 0.5, 2, 8.6, 13.6, 0.4, 4.6, '#b9bec2');
    boxOn(F, 0.5, 5.2, 5.6, 17, 0.3, 7, '#c9cdd0');                                       // the canopy on two posts
    for (const d of [-0.13, 0.13]) { const [x, z] = on(F, 0.5 + d, 8.2); g.cyl(x, 0, z, 0.16, 5.5, '#c9cdd0', 8); k.solid.push([x, z, 0.3, 5]); }
    for (const d of [-0.085, -0.03, 0.03, 0.085]) boxOn(F, 0.5 + d, 4.03, 4.2, 0.12, 8.2, 0.08, '#c9cdd0');
    boxOn(F, 0.5, 4.06, 1.7, 5, 3.3, 0.06, '#10161b');                                    // the doors, dark
    sign(F, 0.5, 21.4, 22, 3.6, banner(1536, 256, '#f4f1ea', '#b3262b', [{ text: 'Z  SQUARE', size: 190, color: '#b3262b', y: 190 }]), NIGHT ? 0.9 : 0.1);
    sign(F, 0.5, 9.9, 9, 1.5, banner(1024, 170, '#b3262b', '#ffffff', [{ text: 'Z SQUARE  ·  ज़ेड स्क्वायर', size: 92, color: '#ffffff', y: 116 }]), NIGHT ? 0.9 : 0.1, 4.1);
    SHOPS.forEach(([name, bg, fg], i) => { const e = i < 4 ? F : F2, t = i < 4 ? [0.1, 0.26, 0.74, 0.9][i] : [0.3, 0.7][i - 4]; sign(e, t, i % 2 ? 12.6 : 15.4, 6.4, 2, banner(768, 240, bg, fg, [{ text: name, size: 118, color: fg, y: 160 }]), NIGHT ? 0.8 : 0.06); });
    for (const e of [F, F2]) boxOn(e, 0.5, 0.12, 5.25, e.l, 0.16, 0.14, NIGHT ? '#ffd27a' : '#e2c98a');
    if (NIGHT) for (const e of [F, F2]) for (let t = 0.04; t < 1; t += 0.08) { const [x, z] = on(e, t, 0.4); k.bulbs.add(x, 5.25, z, '#ffd27a', -1, 4); }
    // ---- the forecourt: paving, palms, the hedge, lamps, the booth and barriers, the pylon
    for (const e of [F, F2]) {
      mb.polygon([on(e, 0, 0.1), on(e, 1, 0.1), on(e, 1, 15), on(e, 0, 15)], 0.06, C('#c4beb1'));
      for (let d = 5; d < e.l - 3; d += 9) { const t = d / e.l; if (e === F && Math.abs(t - 0.5) < 0.2) continue; const [x, z] = on(e, t, 6.5); k.palm(x, z); }
      k.hedge([on(e, 0.03, 13.6), on(e, e === F ? 0.3 : 0.97, 13.6)], 0.8, 0.9);
      if (e === F) k.hedge([on(e, 0.7, 13.6), on(e, 0.97, 13.6)], 0.8, 0.9);
      for (const t of [0.2, 0.8]) { const [x, z] = on(e, t, 11); k.lamp(x, z, 4.4); }
    }
    { const [x, z] = on(F, 0.36, 12.6), ry = -Math.atan2(F.dz, F.dx);                         // the security booth, yellow
      g.box(x, 1.25, z, 1.8, 2.5, 1.8, '#f2c41c', ry).box(x, 2.6, z, 2.2, 0.14, 2.2, '#c9a016', ry).box(x + F.nx * 0.92, 1.6, z + F.nz * 0.92, 1.1, 0.9, 0.05, '#2c3944', ry);
      k.solid.push([x, z, 1.2, 2.5]);
      for (let i = 0; i < 5; i++) { const [bx, bz] = on(F, 0.42 + i * 0.04, 13.4); g.box(bx, 0.95, bz, 2, 0.06, 0.06, '#f2c41c', ry).box(bx, 0.5, bz, 2, 0.06, 0.06, '#f2c41c', ry); for (const d of [-0.95, 0, 0.95]) g.box(bx + F.dx * d, 0.5, bz + F.dz * d, 0.06, 1, 0.06, '#f2c41c', ry); if (i === 0 || i === 4) k.solid.push([bx, bz, 1, 1]); } }
    { const [x, z] = on(F, 0.96, 14), ry = -Math.atan2(F.dz, F.dx);                           // the pylon by the road
      g.box(x, 6.5, z, 3.2, 13, 0.7, '#3a3f45', ry).box(x, 13.2, z, 3.6, 0.4, 0.9, '#b3262b', ry);
      for (const side of [1, -1]) {
        const put = (y: number, w: number, h: number, tex: THREE.Texture): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(tex, NIGHT ? 0.8 : 0.08)); m.position.set(x + F.nx * 0.37 * side, y, z + F.nz * 0.37 * side); m.rotation.y = Math.atan2(F.nx * side, F.nz * side); this.group.add(m); };
        put(11.6, 2.9, 1.9, banner(512, 330, '#f4f1ea', '#b3262b', [{ text: 'Z', size: 190, color: '#b3262b', y: 170 }, { text: 'SQUARE', size: 84, color: '#2a2a2a', y: 280 }]));
        SHOPS.slice(0, 5).forEach(([name, bg, fg], i) => put(9.6 - i * 1.7, 2.9, 1.5, banner(512, 260, bg, fg, [{ text: name, size: name.length > 8 ? 76 : 104, color: fg, y: 168 }])));
      }
      k.solid.push([x, z, 1.7, 13]); }
    // ---- the way down to the parking, in the side wall past the front's end
    { const e = edge(pts, 0);
      boxOn(e, 0.12, 0.08, 2.2, 9, 4.4, 0.16, '#15181b'); boxOn(e, 0.12, 0.5, 4.7, 9.6, 0.5, 1.2, '#f2c41c');
      sign(e, 0.12, 5.9, 6, 1.5, banner(768, 190, '#1c4f9a', '#ffffff', [{ text: 'P   PARKING  ·  पार्किंग', size: 96, color: '#ffffff', y: 126 }]), NIGHT ? 0.8 : 0.06);
      mb.polygon([on(e, 0.02, 0.1), on(e, 0.22, 0.1), on(e, 0.22, 9), on(e, 0.02, 9)], 0.06, C('#8f8f8f')); }
    k.finish();
  }
}
