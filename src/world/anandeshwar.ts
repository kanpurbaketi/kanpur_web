import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import type { Building, MapData, P2 } from './types';

/*
 Baba Anandeshwar Temple, Parmat (the tenth of Kanpur's places built from references, 2026-12-28), on the Ganga's bank
 in the Parmat North part. From frames of three visitors' videos (YouTube ids vbAuAL8Syxk, 6AUAW6B3Q1A, AjzMrRDx2-o)
 and OpenStreetMap's footprint, kept exactly:

   the temple    cream walls with a red foot and saffron bands, an arched recess in each bay (one drawn bay repeated
                 along every wall); a tin roof over the hall; the white ribbed spire over the sanctum on the river's
                 side, a smaller one each side of it, gold pots and saffron flags on top
   the gate      yellow with red bands, an arched way through, the temple's name over it, a little red dome each side,
                 a trident on top; puja stalls by it under tin awnings: marigolds, sweets, lamps
   the ghat      a stone terrace from the temple to the water, steps going down into the river, a red arcaded building
                 with small domes along its upstream side, a tall trident, saffron flags on poles, lamps

 The footprint has no parts marked: that the sanctum is in the riverside wing and the gate in the wall the lane reaches,
 the terrace's extent and where the arcaded building stands are my own reading.
*/

const AREA = 'kanpur_grid_n1_e2';
export const ANANDESHWAR: Building[] = [];
const CREAM = '#f1ead8', RED = '#b5462f', SAFFRON = '#e8862a', H = 6.5;

interface Frame { ox: number; oz: number; ax: number; az: number; bx: number; bz: number }
/** the footprint's own axes: `a` from its south corner toward the river, `b` along the bank upstream */
function frame(b: Building): Frame {
  const p = b.pts, l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), ax = (p[1][0] - p[0][0]) / l, az = (p[1][1] - p[0][1]) / l;
  return { ox: p[0][0], oz: p[0][1], ax, az, bx: az, bz: -ax };
}
const TERRACE: P2[] = [[31.4, -2], [64, -2], [55, 40], [31.4, 40]];      // in the frame: from the temple to the water
const inRect = (a: number, b: number, a0: number, a1: number, b0: number, b1: number): boolean => a > a0 && a < a1 && b > b0 && b < b1;

/** before the city is built: the temple out of the city's build, the terrace, the arcade's place and the stalls' corner cleared */
export function prepareAnandeshwar(map: MapData): void {
  if (map.area !== AREA) return;
  const t = map.buildings.find((b) => b.name === 'Baba Anandeshwar Temple');
  ANANDESHWAR.length = 0;
  if (!t || t.pts.length < 8) return;
  ANANDESHWAR.push(t);
  const f = frame(t), loc = (x: number, z: number): P2 => [(x - f.ox) * f.ax + (z - f.oz) * f.az, (x - f.ox) * f.bx + (z - f.oz) * f.bz];
  const gone = (x: number, z: number): boolean => { const [a, b] = loc(x, z); return inRect(a, b, 31, 66, -3, 46) || inRect(a, b, 21, 33, -7, 4.5) || inRect(a, b, -1, 33, -11, 0); };
  map.buildings = map.buildings.filter((b) => b !== t && !gone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !gone(q.p[0], q.p[1]));
}

/** one bay of wall: an arched recess, a foot, bands */
function bayTexture(wall: string, foot: string, band: string, dark: string): THREE.CanvasTexture {
  const W = 256, HH = 384, cv = document.createElement('canvas'); cv.width = W; cv.height = HH;
  const g = cv.getContext('2d')!;
  g.fillStyle = wall; g.fillRect(0, 0, W, HH);
  let s = 9; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '70,50,30'},${0.02 + r() * 0.05})`; g.fillRect(r() * W, r() * HH, 6 + r() * 46, 3 + r() * 26); }
  g.fillStyle = foot; g.fillRect(0, 316, W, 68);
  g.fillStyle = band; g.fillRect(0, 0, W, 16); g.fillRect(0, 44, W, 8); g.fillRect(0, 308, W, 8);
  for (const x of [0, 240]) { g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(x, 16, 16, 292); }
  const arch = (x0: number, x1: number, top: number, spring: number, base: number): void => { const m = (x0 + x1) / 2; g.beginPath(); g.moveTo(x0, base); g.lineTo(x0, spring); g.bezierCurveTo(x0, top + 20, m - 18, top + 6, m, top); g.bezierCurveTo(m + 18, top + 6, x1, top + 20, x1, spring); g.lineTo(x1, base); g.closePath(); };
  g.fillStyle = band; arch(62, 194, 76, 160, 316); g.fill();
  g.fillStyle = dark; arch(74, 182, 92, 164, 316); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.16)'; for (let y = 176; y < 316; y += 22) g.fillRect(74, y, 108, 2); for (let x = 96; x < 182; x += 22) g.fillRect(x, 150, 2, 166);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class Anandeshwar {
  readonly group: THREE.Group;
  private k = new ParkKit();
  private flags: THREE.Mesh[] = [];

  static make(map: MapData): Anandeshwar | null { return map.area === AREA && ANANDESHWAR.length ? new Anandeshwar(ANANDESHWAR[0]) : null; }

  private constructor(bld: Building) {
    const k = this.k, g = k.geo, mb = k.mb, f = frame(bld), ry = -Math.atan2(f.az, f.ax);
    this.group = k.group;
    const L = (a: number, b: number): P2 => [f.ox + f.ax * a + f.bx * b, f.oz + f.az * a + f.bz * b];
    const box = (a: number, y: number, b: number, sa: number, sy: number, sb: number, col: string): void => { const [x, z] = L(a, b); g.box(x, y, z, sa, sy, sb, col, ry); };
    const wallsOn = (pts: P2[], y0: number, y1: number, bay: number, tex: THREE.Texture): void => {
      const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / bay));
        pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az); uv.push(0, 0, n, 0, n, 1, 0, 0, n, 1, 0, 1);
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#2c261c' : '#000000') }));
      m.castShadow = m.receiveShadow = true; this.group.add(m);
    };
    /** a saffron flag on a pole */
    const flag = (x: number, z: number, y0: number, h: number): void => {
      g.cyl(x, y0, z, 0.035, h, '#c9b68a', 5);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95, 6, 1), new THREE.MeshStandardMaterial({ color: SAFFRON, side: THREE.DoubleSide, roughness: 0.9 }));
      m.geometry.translate(0.75, 0, 0); m.position.set(x, y0 + h - 0.55, z); m.rotation.y = ry + 0.6; this.group.add(m); this.flags.push(m);
    };
    /** a trident: shaft, cross-piece, three prongs, a little drum tied below */
    const trident = (x: number, z: number, y0: number, h: number, col: string): void => {
      g.cyl(x, y0, z, h * 0.012, h, col, 6).box(x, y0 + h * 0.72, z, h * 0.3, h * 0.02, h * 0.02, col, ry);
      for (const d of [-1, 0, 1]) { const px = x + Math.cos(ry) * d * h * 0.14, pz = z - Math.sin(ry) * d * h * 0.14; g.cyl(px, y0 + h * 0.72, pz, h * 0.014, h * (d ? 0.2 : 0.3), col, 5, 0.003); }
      g.cyl(x, y0 + h * 0.55, z, h * 0.035, h * 0.05, '#8a2a1c', 7);
    };
    const spire = (a: number, b: number, base: number, r: number, h: number): void => {
      const [x, z] = L(a, b), WH = '#f4f1ea';
      g.box(x, base + r * 0.45, z, r * 2.2, r * 0.9, r * 2.2, WH, ry).box(x, base + r * 0.93, z, r * 2.4, 0.14, r * 2.4, SAFFRON, ry);
      const prof: THREE.Vector2[] = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(r * (1 - t ** 1.6) * 0.95 + r * 0.14, t * h)); }
      g.add(new THREE.LatheGeometry(prof, 12), WH, new THREE.Matrix4().makeTranslation(x, base + r * 0.9, z));
      for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; for (const t of [0.1, 0.36]) { const rr = r * (1 - t ** 1.6) * 0.95 + r * 0.2; g.add(new THREE.ConeGeometry(r * 0.2, h * 0.24, 4), '#e9e5db', new THREE.Matrix4().makeTranslation(x + Math.sin(an) * rr, base + r * 0.9 + t * h + h * 0.1, z + Math.cos(an) * rr)); } }
      const top = base + r * 0.9 + h;
      g.sphere(x, top + r * 0.12, z, r * 0.4, '#e9e5db', 1, 0.4, 1).sphere(x, top + r * 0.42, z, r * 0.2, '#d8b24a').cyl(x, top + r * 0.55, z, r * 0.05, r * 0.5, '#d8b24a', 5, 0.01);
      flag(x, z, top + r * 0.5, 2.6);
      if (NIGHT) k.bulbs.add(x, top + r * 0.6, z, '#ffe2a8', -1, 7);
    };
    // ---- the temple on its footprint; a tin roof over the hall; the spires over the riverside wing
    wallsOn(bld.pts, 0, H, 3.6, bayTexture(CREAM, RED, SAFFRON, '#3b2a22'));
    const ring = [...bld.pts, bld.pts[0]];
    mb.slab(ring, 0.5, H, H + 0.35, C(RED));
    mb.slab(ring, 0.25, H + 0.35, H + 0.95, C(CREAM));
    mb.polygon(bld.pts, H + 0.2, C('#b9b4a8'));
    { const y0 = H + 0.9, y1 = H + 2.9, TIN = C('#a9b0b5'), TIN_D = C('#939a9f');                 // the hall's tin roof: two slopes off a ridge
      const p = (a: number, b: number, y: number): [number, number, number] => { const [x, z] = L(a, b); return [x, y, z]; };
      mb.tri(p(1.5, 1.5, y0), p(14, 1.5, y0), p(14, 12.5, y1), [0, 1, 0], TIN); mb.tri(p(1.5, 1.5, y0), p(14, 12.5, y1), p(1.5, 12.5, y1), [0, 1, 0], TIN);
      mb.tri(p(1.5, 23.5, y0), p(14, 23.5, y0), p(14, 12.5, y1), [0, 1, 0], TIN_D); mb.tri(p(1.5, 23.5, y0), p(14, 12.5, y1), p(1.5, 12.5, y1), [0, 1, 0], TIN_D);
      for (const a of [1.5, 14]) { mb.tri(p(a, 1.5, y0), p(a, 23.5, y0), p(a, 12.5, y1), [a < 5 ? -f.ax : f.ax, 0, a < 5 ? -f.az : f.az], C('#d9d2c0')); }
    }
    spire(24.5, 19.5, H, 4.1, 14.5);
    spire(24.5, 8.6, H, 2.6, 8.5);
    spire(24.5, 30.2, H, 2.6, 8.5);
    // ---- the gate, in the wall the lane reaches: yellow, red bands, an arched way, the name, two little domes, a trident
    { const GA = 10.6, YEL = '#e7b928';
      box(GA - 2.9, 3.7, -0.9, 2.2, 7.4, 1.8, YEL); box(GA + 2.9, 3.7, -0.9, 2.2, 7.4, 1.8, YEL); box(GA, 6.1, -0.9, 3.6, 2.6, 1.8, YEL);
      box(GA, 2.4, -0.2, 3.6, 4.8, 0.3, '#2a201c');                                         // the way through, dark
      for (const y of [0.25, 4.85, 7.5]) box(GA, y, -0.9, 8.3, y > 7 ? 0.4 : 0.22, 2.1, RED);
      for (const d of [-1, 1]) { const [x, z] = L(GA + d * 2.9, -0.9); g.cyl(x, 7.7, z, 0.75, 0.5, RED, 8).sphere(x, 8.2, z, 0.8, RED, 1, 0.85, 1).cyl(x, 8.8, z, 0.05, 0.6, '#d8b24a', 4, 0.01); k.solid.push([x, z, 1.3, 7]); box(GA + d * 1.9, 2.4, -1.82, 0.18, 4.8, 0.06, RED); }
      { const [x, z] = L(GA, -0.9); trident(x, z, 7.7, 3.2, '#d8b24a'); }
      const tex = banner(1024, 300, '#8a1f14', '#f0c23a', [{ text: 'बाबा आनंदेश्वर मंदिर', size: 112, color: '#ffe9a8', y: 118 }, { text: 'परमट  ·  कानपुर', size: 74, color: '#ffffff', y: 232 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.64), bannerMat(tex, NIGHT ? 0.6 : 0.06)); const [x, z] = L(GA, -1.83); m.position.set(x, 6.1, z); m.rotation.y = Math.atan2(-f.bx, -f.bz); this.group.add(m);
      { const [bx, bz] = L(GA, -1.2); g.cyl(bx, 4.2, bz, 0.02, 0.6, '#7a6a3a', 4).cyl(bx, 3.75, bz, 0.26, 0.45, '#c9a23a', 8, 0.1); }      // the bell in the way
      // the court before it, paved; the stalls
      mb.polygon([L(-1, -9), L(33, -9), L(33, 4.4), L(21.4, 4.4), L(21.4, 0), L(-1, 0)], 0.06, C('#bdb7aa'));
      const stall = (a: number, b: number, turn: number, goods: string[]): void => {
        const [x, z] = L(a, b), yy = ry + turn, cx = Math.cos(yy), sx = -Math.sin(yy), put = (u: number, v: number): P2 => [x + cx * u - sx * v, z + sx * u + cx * v];
        g.box(x, 0.45, z, 3, 0.9, 1.1, '#7b5a3c', yy).box(x, 0.93, z, 3.1, 0.06, 1.2, '#b0261e', yy);
        for (const [u, v] of [[-1.5, -0.7], [1.5, -0.7], [-1.5, 0.9], [1.5, 0.9]]) { const [px, pz] = put(u, v); g.cyl(px, 0, pz, 0.035, v < 0 ? 2.5 : 2.1, '#6b6e72', 5); }
        const roof = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.05, 2.1), new THREE.MeshStandardMaterial({ color: '#a9b0b5', roughness: 0.6, metalness: 0.3 }));
        const [rx, rz] = put(0, 0.1); roof.position.set(rx, 2.32, rz); roof.rotation.order = 'YXZ'; roof.rotation.y = yy; roof.rotation.x = 0.19; roof.castShadow = true; this.group.add(roof);
        goods.forEach((col, i) => { const [px, pz] = put(-1.1 + i * 0.75, 0); g.sphere(px, 1.08, pz, 0.3, col, 1, 0.55, 1); });
        for (let i = 0; i < 5; i++) { const [px, pz] = put(-1.3 + i * 0.65, 0.92); g.cyl(px, 1.45, pz, 0.05, 0.62, i % 2 ? '#f0a020' : '#f2d21c', 5); }      // garlands hung along the front
        k.solid.push([x, z, 1.3, 1]);
      };
      stall(24.5, -4.2, 0, ['#f08a1c', '#f2d21c', '#f08a1c', '#c8227a']);
      stall(29, 1.2, Math.PI / 2, ['#f2d21c', '#e9dcc0', '#f08a1c', '#b0261e']);
      stall(3.2, -4.6, 0, ['#e9dcc0', '#d9a24a', '#f08a1c', '#f2d21c']);
      stall(17.6, -5.4, 0, ['#f08a1c', '#c8227a', '#f2d21c', '#e9dcc0']);
    }
    // ---- the ghat: the terrace to the water, steps going down into it, the red arcaded building, the trident, flags, lamps
    mb.polygon(TERRACE.map(([a, b]) => L(a, b)), 0.07, C('#c2bbac'));
    for (let i = 0; i < 4; i++) { const p0 = L(64 + i * 0.7, -2), p1 = L(55 + i * 0.7, 40), mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2, l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); g.box(mx, -0.2 - i * 0.16, mz, l, 0.5, 0.75, i % 2 ? '#b3ac9d' : '#a8a192', -Math.atan2(p1[1] - p0[1], p1[0] - p0[0])); }
    { const AR: P2[] = [L(33, 40.2), L(52.5, 40.2), L(52.5, 45), L(33, 45)], AH = 5.2, R2 = '#c0573f';
      wallsOn(AR, 0, AH, 3.2, bayTexture(R2, '#9c4130', '#e8d3b8', '#3a221c'));
      mb.slab([...AR, AR[0]], 0.5, AH, AH + 0.3, C('#e8d3b8')); mb.slab([...AR, AR[0]], 0.25, AH + 0.3, AH + 0.9, C(R2)); mb.polygon(AR, AH + 0.2, C('#a89a8c'));
      for (const a of [35.5, 42.75, 50]) { const [x, z] = L(a, 42.6); g.cyl(x, AH + 0.3, z, 1.25, 0.7, R2, 8).sphere(x, AH + 1, z, 1.3, '#d98a80', 1, 0.8, 1).cyl(x, AH + 2, z, 0.06, 0.7, '#d8b24a', 4, 0.01); }
      for (let a = 34; a < 52; a += 3) { const [x, z] = L(a, 42.6); k.solid.push([x, z, 2.5, AH]); }
    }
    { const [x, z] = L(47, 14); g.cyl(x, 0, z, 1.3, 0.5, '#8d877a', 12).cyl(x, 0.5, z, 0.9, 0.35, '#a39c8e', 12); trident(x, z, 0.85, 6.5, '#2b2b2e'); k.solid.push([x, z, 1.3, 6]); }
    for (const [a, b] of [[36, 2], [36, 36], [56, 4], [50, 34]] as P2[]) { const [x, z] = L(a, b); flag(x, z, 0, 5.2); }
    for (const [a, b] of [[40, 8], [40, 30], [56, 18]] as P2[]) { const [x, z] = L(a, b); k.lamp(x, z, 4.2); }
    for (const b of [10, 20, 28]) { const [x, z] = L(32.2, b); g.cyl(x, 0, z, 0.22, 0.3, '#a8553a', 7, 0.3).sphere(x, 0.36, z, 0.2, '#f08a1c', 1, 0.5, 1); }       // marigold bowls at the temple's river door
    box(31.5, 2.3, 19.5, 0.2, 4.6, 3.4, '#2a201c'); box(31.56, 4.75, 19.5, 0.3, 0.3, 4.2, SAFFRON);
    k.finish();
  }

  update(t: number): void {
    for (let i = 0; i < this.flags.length; i++) {
      const pos = this.flags[i].geometry.attributes.position as THREE.BufferAttribute;
      for (let j = 0; j < pos.count; j++) { const x = pos.getX(j); pos.setZ(j, Math.sin(t * 3.2 + x * 3.4 + i) * 0.14 * x); }
      pos.needsUpdate = true;
    }
  }
}
