import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 Rave@Moti (the thirty-seventh of Kanpur's places built from references, 2026-12-29), the mall by Rawatpur. It stands
 on the line between two map parts (Swaroop Nagar's kanpur_grid_n0_w1 and armapur_12); both maps hold its footprint
 (four corners, about 85 by 58 m) in their margin, so it is built in whichever is loaded, on that footprint exactly.
 The map also has the service lane that passes its long front. The visitors' videos are nearly all of the inside,
 so the outside is a plain reading of a few frames and of the videos' title pictures (YouTube ids tEf1TIXOPW4,
 sFEmmwJ7lc8, 3HhNU14yP_s):

   the front      a tall wall of blue glass in a grid of mullions that swells gently toward the road, shopfronts
                  between red piers at its foot, white cladding above with the mall's name, a great gold ring
                  standing on the roof
   the way in     a red portal frame before the glass with a bright screen over the doors
   the wing       beside the glass, a wall stacked with shop signs in rows (every name made up)
   the rest       pale panelled walls on the other three sides, a parking board, paving, bollards, lamps and a
                  guard's cabin along the lane
*/

const AREAS = ['kanpur_grid_n0_w1', 'armapur_12'];
export const RAVE_MOTI: Building[] = [];
const H = 24, RED = '#b3202a', WHITE = '#e9e6dc';
const SIGNS: [string, string, string][] = [['BAZAAR MART', '#e8792b', '#ffffff'], ['FASHION ADDA', '#f2c41c', '#1c1c1c'], ['CINE STAR', '#14161a', '#f2c41c'], ['ZAIKA FOOD COURT', '#1f7a43', '#ffffff'],
  ['KIDS PLANET', '#2a62b8', '#ffffff'], ['SPORTS HUB', '#c2262d', '#ffffff'], ['MOBILE WORLD', '#f4f1ea', '#2a2a2a'], ['GAME ZONE', '#6a2c91', '#ffffff']];

interface Front { a: P2; d: P2; n: P2; l: number; i: number }
/** the footprint's longest side, with its outward normal: the front on the lane */
function front(pts: P2[]): Front {
  const c: P2 = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  let best = 0, bl = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > bl) { bl = l; best = i; } }
  const a = pts[best], b = pts[(best + 1) % pts.length], d: P2 = [(b[0] - a[0]) / bl, (b[1] - a[1]) / bl];
  let n: P2 = [d[1], -d[0]]; if (n[0] * ((a[0] + b[0]) / 2 - c[0]) + n[1] * ((a[1] + b[1]) / 2 - c[1]) < 0) n = [-n[0], -n[1]];
  return { a, d, n, l: bl, i: best };
}

/** before the city is built: the mall out of the city's build (its footprint kept as the mall's own), the lane's side cleared */
export function prepareRaveMoti(map: MapData): void {
  RAVE_MOTI.length = 0;
  if (!AREAS.includes(map.area)) return;
  const mall = map.buildings.find((b) => b.name === 'Rave@Moti');
  if (!mall || mall.pts.length < 4) return;
  RAVE_MOTI.push({ pts: mall.pts, h: H, name: '', kind: 'yes' } as unknown as Building);
  map.buildings = map.buildings.filter((b) => b !== mall);
  const f = front(mall.pts as P2[]);
  map.furniture = map.furniture.filter((q) => { const t = (q.p[0] - f.a[0]) * f.d[0] + (q.p[1] - f.a[1]) * f.d[1], o = (q.p[0] - f.a[0]) * f.n[0] + (q.p[1] - f.a[1]) * f.n[1]; return !(t > -4 && t < f.l + 4 && o > -1 && o < 9); });
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class RaveMoti {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): RaveMoti | null { return AREAS.includes(map.area) && RAVE_MOTI.length ? new RaveMoti() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ring = RAVE_MOTI[0].pts as P2[], f = front(ring), ry = -Math.atan2(f.d[1], f.d[0]), face = Math.atan2(f.n[0], f.n[1]);
    this.group = k.group;
    const W = (u: number, v: number): P2 => [f.a[0] + f.d[0] * u + f.n[0] * v, f.a[1] + f.d[1] * u + f.n[1] * v];
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const matOf = (t: THREE.Texture, glow: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#8fa8c8' : '#000000'), emissiveMap: NIGHT ? t : null, emissiveIntensity: glow });
    const walls = (mat: THREE.Material, list: [P2, P2, number, number, number][]): void => {
      const pos: number[] = [], uv: number[] = [];
      for (const [a, b, y0, y1, n] of list) { pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]); uv.push(0, 0, n, 0, n, 1, 0, 0, n, 1, 0, 1); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.computeVertexNormals();
      const m = new THREE.Mesh(bg, mat); m.castShadow = m.receiveShadow = true; this.group.add(m);
    };
    const sign = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, glow = 0.06): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.8 : glow)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = face; this.group.add(m); };

    // ---- the other three sides: pale panels in a grid, a dark band of windows high up
    const panel = canvasTex(256, 1024, (c) => { c.fillStyle = WHITE; c.fillRect(0, 0, 256, 1024); c.strokeStyle = 'rgba(90,90,84,0.5)'; c.lineWidth = 2;
      for (let y = 0; y <= 1024; y += 86) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); } for (const x of [0, 128]) { c.beginPath(); c.moveTo(x + 1, 0); c.lineTo(x + 1, 1024); c.stroke(); }
      c.fillStyle = NIGHT ? '#c9b46a' : '#3a4650'; c.fillRect(20, 190, 216, 60); c.fillStyle = '#8f9499'; c.fillRect(0, 930, 256, 94); });
    walls(matOf(panel, 0.35), ring.map((a, i): [P2, P2, number, number, number] => { const b = ring[(i + 1) % ring.length]; return [a, b, 0, H, Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5))]; }).filter((_, i) => i !== f.i));
    mb.polygon(ring, H, C('#9a9a94'));
    // ---- the front: blue glass in a grid of mullions swelling toward the lane, shopfronts between red piers below, white cladding above
    const GL = Math.min(58, f.l - 24), BULGE = 2.0;
    const glass = canvasTex(256, 1024, (c) => { const gr = c.createLinearGradient(0, 130, 0, 800); gr.addColorStop(0, '#6fa6d8'); gr.addColorStop(1, '#2f66a4'); c.fillStyle = gr; c.fillRect(0, 0, 256, 1024);
      c.fillStyle = WHITE; c.fillRect(0, 0, 256, 130); c.strokeStyle = 'rgba(220,232,244,0.75)'; c.lineWidth = 3;
      for (let y = 130; y <= 800; y += 56) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); } for (const x of [1, 86, 171]) { c.beginPath(); c.moveTo(x, 130); c.lineTo(x, 800); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,0.10)'; c.beginPath(); c.moveTo(0, 520); c.lineTo(256, 300); c.lineTo(256, 420); c.lineTo(0, 640); c.fill();
      c.fillStyle = '#8f9499'; c.fillRect(0, 800, 256, 22); c.fillStyle = NIGHT ? '#e8d59a' : '#1d2a36'; c.fillRect(0, 822, 256, 202); c.fillStyle = RED; c.fillRect(0, 822, 22, 202); c.fillStyle = '#6a6a66'; c.fillRect(0, 1004, 256, 20); });
    { const pts: P2[] = Array.from({ length: 17 }, (_, i): P2 => W((GL * i) / 16, BULGE * Math.sin((Math.PI * i) / 16)));
      walls(matOf(glass, 0.45), pts.slice(0, -1).map((a, i): [P2, P2, number, number, number] => [a, pts[i + 1], 0, H, 1]));
      mb.polygon([...pts, W(GL, -0.2), W(0, -0.2)], H, C('#9a9a94')); mb.polygon([...pts, W(GL, -0.2), W(0, -0.2)], 0.12, C('#b9b4a8')); }
    sign(GL / 2, H - 1.55, BULGE + 0.12, 17, 2.5, banner(1024, 150, WHITE, WHITE, [{ text: 'RAVE @ MOTI', size: 112, color: RED, y: 112 }]));
    // ---- the gold ring standing on the roof
    { const [x, z] = W(GL * 0.2, -5); g.add(new THREE.TorusGeometry(4.2, 0.5, 10, 40), '#d9a520', new THREE.Matrix4().makeTranslation(x, H + 4.4, z).multiply(new THREE.Matrix4().makeRotationY(face + 0.35)).multiply(new THREE.Matrix4().makeRotationX(-0.5)));
      for (const s of [-1, 1]) box(GL * 0.2 + s * 2.2, H + 0.9, -5, 0.25, 1.8, 0.25, '#6a6a66'); }
    // ---- the way in: the red portal frame before the glass, the bright screen over the doors
    { const u = GL / 2, v0 = BULGE, D = 2.2; for (const s of [-1, 1]) box(u + s * 7.2, 4.9, v0 + D / 2, 1.3, 9.8, D, RED); box(u, 9.1, v0 + D / 2, 15.7, 1.4, D, RED);
      box(u, 2.0, v0 + 0.25, 13, 4.0, 0.12, NIGHT ? '#e8d59a' : '#1d2a36'); for (let i = -2; i <= 2; i++) box(u + i * 2.6, 2.0, v0 + 0.33, 0.1, 4.0, 0.1, '#c8ccd0');
      sign(u, 6.2, v0 + 0.5, 13, 4.2, banner(1024, 330, '#14161a', '#f2c41c', [{ text: 'MEGA MONSOON SALE', size: 96, color: '#f2c41c', y: 120 }, { text: 'FLAT 50% OFF  ·  FOOD COURT ON LEVEL 3', size: 50, color: '#ffffff', y: 210 }, { text: 'स्वागत है  ·  WELCOME', size: 54, color: '#ff8a3a', y: 290 }]), 0.35);
      for (let i = 0; i < 2; i++) box(u, 0.07 + i * 0.07, v0 + D + 0.5 - i * 0.3, 13 - i, 0.14, 1.2 - i * 0.3, '#b9b4a8'); }
    // ---- the wing: a wall stacked with shop signs in rows, shopfronts below
    { const u0 = GL, u1 = f.l, w = (u1 - u0) / 2;
      box((u0 + u1) / 2, 2.1, 0.06, u1 - u0, 4.2, 0.12, NIGHT ? '#e8d59a' : '#1d2a36'); for (let u = u0; u <= u1 + 0.1; u += w / 2) box(u, 2.1, 0.12, 0.5, 4.2, 0.24, RED);
      box((u0 + u1) / 2, H / 2 + 2.1, 0.04, u1 - u0, H - 4.2, 0.08, WHITE);
      SIGNS.forEach(([name, bg, fg], i) => sign(u0 + w * (0.5 + (i % 2)), 6.0 + Math.floor(i / 2) * 3.4, 0.14, w - 0.5, 3.0, banner(1024, 256, bg, bg, [{ text: name, size: name.length > 12 ? 92 : 120, color: fg, y: 165 }]))); }
    // ---- the parking's board on the far side wall, the forecourt: paving, bollards, lamps, the guard's cabin
    { const j = (f.i + 1) % ring.length, a = ring[j], b = ring[(j + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], c: P2 = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
      let n: P2 = [d[1], -d[0]]; if (n[0] * ((a[0] + b[0]) / 2 - c[0]) + n[1] * ((a[1] + b[1]) / 2 - c[1]) < 0) n = [-n[0], -n[1]];
      const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.2), bannerMat(banner(1024, 320, '#1f4fa0', '#ffffff', [{ text: 'P  पार्किंग · PARKING', size: 104, color: '#ffffff', y: 150 }, { text: 'BASEMENT  →', size: 70, color: '#f2c41c', y: 260 }]), NIGHT ? 0.7 : 0.05));
      m.position.set(a[0] + d[0] * 9 + n[0] * 0.15, 5.4, a[1] + d[1] * 9 + n[1] * 0.15); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m);
      const [gx, gz] = [a[0] + d[0] * 9 + n[0] * 0.1, a[1] + d[1] * 9 + n[1] * 0.1]; g.box(gx, 1.7, gz, 6, 3.4, 0.2, '#16181c', -Math.atan2(d[1], d[0])); }
    mb.polygon([W(-1, 0), W(f.l + 1, 0), W(f.l + 1, 4.8), W(-1, 4.8)], 0.05, C('#a9a69d'));
    for (let u = 2; u < f.l; u += 5) { if (Math.abs(u - GL / 2) < 7) continue; const [x, z] = W(u, 4.6); g.cyl(x, 0, z, 0.12, 0.8, '#f2c41c', 8); k.solid.push([x, z, 0.2, 0.8]); }
    for (const u of [6, GL / 2 - 10, GL / 2 + 10, GL + 6, f.l - 5]) { const [x, z] = W(u, 4.2); k.lamp(x, z); }
    { box(-2.2, 1.25, 3.2, 2.0, 2.5, 2.0, '#f2c41c'); box(-2.2, 2.6, 3.2, 2.4, 0.2, 2.4, '#3a3d40'); box(-2.2, 1.6, 4.22, 1.2, 0.9, 0.06, '#1d2a36'); const [x, z] = W(-2.2, 3.2); k.solid.push([x, z, 1.4, 2.6]); }
    if (NIGHT) for (let u = 4; u < f.l; u += 8) { const [x, z] = W(u, 2.6); k.bulbs.add(x, 4.6, z, '#ffe9c0', -1, 6); }
    k.finish();
  }
}
