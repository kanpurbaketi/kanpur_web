import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 Panki Thermal Power Station (the thirty-eighth of Kanpur's places built from references, 2026-12-29), the power house
 at the city's west end. OpenStreetMap has the plant's outline (about 79 hectares, in the Panki 7 part), the round
 footprint of the cooling tower (about 150 m across) and the footprint of the main plant, both kept exactly, the
 service road that enters from the road on the west, and the pylons. The gate's place on that service road, the
 chimneys' places, the switchyard's ground and the wall's line are my own. The look is from frames of three
 visitors' videos (YouTube ids 9yPiXccySmw, jsyWUP-uZNQ, 46dfQ3NuZA4):

   the cooling tower   one great waisted shell of ribbed concrete on a ring of slanted legs, steam over its mouth
   the main plant      the turbine hall in blue ribbed cladding, the boiler house a tall steel frame with blue-clad
                       boxes high in it, an inclined blue conveyor gallery climbing to it
   the chimneys        a tall grey stack banded red and white at its top, an older, shorter one banded all the way
   the switchyard      rows of steel gantries with lines strung between, transformers, a fence, on gravel
   the gate            a red roof on orange pillars over the road with the station's name, a guard's room, steel
                       gates standing open; a pink wall with red piers along the road, kerbs in yellow and black
*/

const AREA = 'panki_7';
export const PANKI_THERMAL: Building[] = [];
const TOWER: P2 = [411, 568], CHIM: P2 = [548, 428], OLD: P2 = [455, 330];
const GS: P2 = [208, 165], GD: P2 = [0.668, 0.744], GP: P2 = [-0.744, 0.668], G: P2 = [GS[0] + GD[0] * 27, GS[1] + GD[1] * 27];   // the service road's start, its way in, across it, the gate
const SO: P2 = [250, 360], SU: P2 = [-0.29, 0.957], SN: P2 = [0.957, 0.29];                                                      // the switchyard: its middle, along it, across it
const area = (p: P2[]): number => Math.abs(p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0)) / 2;
const mid = (p: P2[]): P2 => [p.reduce((s, a) => s + a[0], 0) / p.length, p.reduce((s, a) => s + a[1], 0) / p.length];
const inYard = (x: number, z: number): boolean => { const u = (x - SO[0]) * SU[0] + (z - SO[1]) * SU[1], v = (x - SO[0]) * SN[0] + (z - SO[1]) * SN[1]; return Math.abs(u) < 60 && Math.abs(v) < 40; };
let HALL: P2[] | null = null;

/** before the city is built: the cooling tower's and the main plant's boxes out (their footprints kept), the gate, chimneys and switchyard cleared */
export function preparePankiThermal(map: MapData): void {
  PANKI_THERMAL.length = 0; HALL = null;
  if (map.area !== AREA) return;
  const big = map.buildings.filter((b) => area(b.pts as P2[]) > 15000 && Math.hypot(mid(b.pts as P2[])[0] - 500, mid(b.pts as P2[])[1] - 540) < 220);
  const tower = big.find((b) => Math.hypot(mid(b.pts as P2[])[0] - TOWER[0], mid(b.pts as P2[])[1] - TOWER[1]) < 40), hall = big.find((b) => Math.hypot(mid(b.pts as P2[])[0] - 613, mid(b.pts as P2[])[1] - 507) < 60);
  if (!tower || !hall) return;
  HALL = hall.pts as P2[];
  PANKI_THERMAL.push({ pts: tower.pts, h: 100, name: '', kind: 'yes' } as unknown as Building, { pts: hall.pts, h: 26, name: '', kind: 'yes' } as unknown as Building);
  const clear = (x: number, z: number): boolean => inYard(x, z) || Math.hypot(x - G[0], z - G[1]) < 30 || Math.hypot(x - CHIM[0], z - CHIM[1]) < 16 || Math.hypot(x - OLD[0], z - OLD[1]) < 14 || Math.hypot(x - TOWER[0], z - TOWER[1]) < 84;
  map.buildings = map.buildings.filter((b) => !big.includes(b) && !clear(...mid(b.pts as P2[])));
  map.furniture = map.furniture.filter((q) => q.t === 'tower' || !clear(q.p[0], q.p[1]));
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class PankiThermal {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): PankiThermal | null { return map.area === AREA && PANKI_THERMAL.length && HALL ? new PankiThermal(HALL) : null; }

  private constructor(hall: P2[]) {
    const k = this.k, g = k.geo, mb = k.mb, BLUE = '#3f6fae', STEEL = '#7d8388', ORANGE = '#e8792b', RED = '#b3382c';
    this.group = k.group;
    // ---- the cooling tower: a waisted shell of ribbed concrete on a ring of slanted legs, its basin, steam over its mouth
    { const [x, z] = TOWER, HT = 118, prof: [number, number][] = [[70, 9], [64, 22], [56, 42], [49, 62], [44.5, 80], [43, 92], [44, 104], [46.5, HT]];
      const rib = canvasTex(64, 256, (c) => { c.fillStyle = '#b4b0a6'; c.fillRect(0, 0, 64, 256); c.fillStyle = 'rgba(70,66,58,0.28)'; c.fillRect(0, 0, 5, 256); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(30, 0, 6, 256);
        for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(60,56,50,${0.03 + ((i * 37) % 10) / 160})`; c.fillRect(0, (i * 53) % 256, 64, 6 + ((i * 17) % 22)); } });
      rib.repeat.set(72, 1);
      const shell = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 64), new THREE.MeshStandardMaterial({ map: rib, roughness: 0.95, side: THREE.DoubleSide }));
      shell.position.set(x, 0, z); shell.castShadow = shell.receiveShadow = true; this.group.add(shell);
      g.add(new THREE.TorusGeometry(46.5, 0.7, 6, 64), '#9a968c', new THREE.Matrix4().makeTranslation(x, HT, z).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
      g.add(new THREE.TorusGeometry(70, 0.9, 6, 64), '#9a968c', new THREE.Matrix4().makeTranslation(x, 9, z).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
      for (let i = 0; i < 40; i++) { const a0 = (i / 40) * Math.PI * 2, a1 = ((i + 0.5) / 40) * Math.PI * 2, a2 = ((i + 1) / 40) * Math.PI * 2, top: [number, number, number] = [x + Math.cos(a1) * 70, 9, z + Math.sin(a1) * 70];
        k.rod([x + Math.cos(a0) * 73.5, 0.4, z + Math.sin(a0) * 73.5], top, '#a8a49a', 0.75); k.rod([x + Math.cos(a2) * 73.5, 0.4, z + Math.sin(a2) * 73.5], top, '#a8a49a', 0.75); }
      mb.disc(x, z, 77, 0.35, C('#a8a49a'), 48); mb.disc(x, z, 72, 0.4, C('#3d4a4c'), 48);
      g.add(new THREE.TorusGeometry(76.5, 0.8, 6, 64), '#a8a49a', new THREE.Matrix4().makeTranslation(x, 0.8, z).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
      const sm = new THREE.MeshBasicMaterial({ color: NIGHT ? '#343a42' : '#f2f2f0', transparent: true, opacity: NIGHT ? 0.4 : 0.5, depthWrite: false });
      for (const [dx, dy, dz, r] of [[0, 6, 0, 40], [10, 30, 4, 36], [26, 56, 10, 34], [46, 80, 18, 30], [70, 100, 26, 26]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), sm); s.position.set(x + dx, HT + dy, z + dz); s.scale.y = 0.75; this.group.add(s); } }
    // ---- the main plant: the turbine hall in blue ribbed cladding on its footprint
    const cx = mid(hall), U: P2 = [0.651, 0.759], N: P2 = [0.759, -0.651], ry = -Math.atan2(U[1], U[0]), HH = 26;
    const W = (u: number, v: number): P2 => [cx[0] + U[0] * u + N[0] * v, cx[1] + U[1] * u + N[1] * v];
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    { const clad = canvasTex(128, 512, (c) => { c.fillStyle = BLUE; c.fillRect(0, 0, 128, 512); for (let x = 0; x < 128; x += 8) { c.fillStyle = 'rgba(10,25,50,0.28)'; c.fillRect(x, 0, 2, 512); c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(x + 4, 0, 1, 512); }
        c.fillStyle = '#c9ced2'; c.fillRect(0, 150, 128, 34); c.fillStyle = NIGHT ? '#e8d59a' : '#2a3540'; for (let x = 10; x < 128; x += 40) c.fillRect(x, 156, 26, 22); c.fillStyle = '#8f9499'; c.fillRect(0, 452, 128, 60); }), pos: number[] = [], uv: number[] = [];
      hall.forEach((a, i) => { const b = hall[(i + 1) % hall.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8)); pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], HH, b[1], a[0], 0, a[1], b[0], HH, b[1], a[0], HH, a[1]); uv.push(0, 0, n, 0, n, 1, 0, 0, n, 1, 0, 1); });
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.computeVertexNormals();
      const m = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: clad, roughness: 0.7, metalness: 0.2, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#55606a' : '#000000'), emissiveMap: NIGHT ? clad : null, emissiveIntensity: 0.4 })); m.castShadow = m.receiveShadow = true; this.group.add(m);
      mb.polygon(hall, HH, C('#aab4bc')); }
    // ---- the boiler house: a tall steel frame, blue-clad boxes high in it, ducts, the stair tower
    { const BU = 26, BV = 22, BT = 82;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) box(-BU + (i * 2 * BU) / 4, HH + (BT - HH) / 2, -BV + (j * 2 * BV) / 3, 1.1, BT - HH, 1.1, STEEL);
      for (let y = HH + 9; y <= BT; y += 9.2) { for (let j = 0; j < 4; j++) box(0, y, -BV + (j * 2 * BV) / 3, 2 * BU + 1, 0.7, 0.7, STEEL); for (let i = 0; i < 5; i++) box(-BU + (i * 2 * BU) / 4, y, 0, 0.7, 0.7, 2 * BV + 1, STEEL); }
      box(0, 67, 0, 2 * BU - 6, 26, 2 * BV - 8, BLUE); box(0, 80.6, 0, 2 * BU - 4, 1.2, 2 * BV - 6, '#c9ced2'); box(-6, 42, 0, 26, 18, 22, '#8f9499'); box(16, 40, -8, 12, 14, 12, BLUE); box(-BU - 3, HH + 28, BV - 4, 5, 56, 5, '#c9ced2');
      box(0, BT + 0.4, 0, 2 * BU + 2, 0.5, 2 * BV + 2, STEEL); for (const s of [-1, 1]) box(s * 14, BT + 4, 0, 3, 7, 3, '#c9ced2');
      if (NIGHT) for (const [u, y, v] of [[-BU, BT, -BV], [BU, BT, BV], [-BU, 54, BV], [BU, 54, -BV], [0, BT + 7, 0]]) { const [x, z] = W(u, v); k.bulbs.add(x, y + 1, z, '#ffe9c0', -1, 5); }
      // the conveyor's inclined gallery from the transfer house to the boiler
      const [ax, az] = W(-92, 34), [bx, bz] = W(-BU - 1, 8); k.rod([ax, 13, az], [bx, 58, bz], BLUE, 2.0);
      for (const t of [0.25, 0.5, 0.75]) { const px = ax + (bx - ax) * t, pz = az + (bz - az) * t, py = 13 + 45 * t; g.box(px, (py - 2) / 2, pz, 0.9, py - 2, 0.9, STEEL, ry); k.solid.push([px, pz, 0.9, 6]); } }
    // ---- the chimneys: the tall grey stack banded red and white at its top, the older one banded all the way
    { const stack = (p: P2, h: number, r0: number, r1: number, plain: number, base: string): void => { const n = Math.round(h / 10), hb = h / n;
        for (let i = 0; i < n; i++) { const y = i * hb, ra = r0 + ((r1 - r0) * i) / n, rb = r0 + ((r1 - r0) * (i + 1)) / n; g.cyl(p[0], y, p[1], ra, hb, y < plain ? base : (n - i) % 2 ? '#c0392b' : '#f1efe9', 24, rb); }
        g.cyl(p[0], h, p[1], r1 + 0.4, 0.8, '#3a3d40', 24); k.solid.push([p[0], p[1], r0 + 0.5, 30]); if (NIGHT) for (const y of [h * 0.5, h]) k.bulbs.add(p[0], y + 1.5, p[1], '#ff3b30', -1, 5); };
      stack(CHIM, 160, 8.5, 4.8, 110, '#a8a49a'); stack(OLD, 96, 5.2, 3.0, 0, '#a8a49a'); }
    // ---- the switchyard: gravel, rows of steel gantries with lines strung between, transformers, a fence
    { const S = (u: number, v: number): P2 => [SO[0] + SU[0] * u + SN[0] * v, SO[1] + SU[1] * u + SN[1] * v], sry = -Math.atan2(SU[1], SU[0]);
      mb.polygon([S(-56, -36), S(56, -36), S(56, 36), S(-56, 36)], 0.05, C('#b5b1a6'));
      const rows = [-45, -15, 15, 45], cols = [-30, -10, 10, 30];
      for (const u of rows) { for (const v of cols) { const [x, z] = S(u, v); g.box(x, 7, z, 0.6, 14, 0.6, STEEL, sry); g.box(x, 0.3, z, 1.6, 0.6, 1.6, '#a8a49a', sry); for (let y = 2; y < 14; y += 3) g.box(x, y, z, 1.3, 0.12, 0.12, STEEL, sry + (y % 2 ? 0.6 : -0.6)); k.solid.push([x, z, 0.6, 14]); }
        const [x, z] = S(u, 0); g.box(x, 14, z, 1.0, 1.0, 62, STEEL, sry); for (const v of [-20, 0, 20]) { const [ix, iz] = S(u, v); g.cyl(ix, 11.6, iz, 0.22, 2.0, '#7a4a32', 8); } }
      for (let i = 0; i + 1 < rows.length; i++) for (const v of [-22, -20, -18, -2, 0, 2, 18, 20, 22]) { const [ax, az] = S(rows[i], v), [bx, bz] = S(rows[i + 1], v); k.rod([ax, 11.6, az], [bx, 11.6, bz], '#2a2c30', 0.05); }
      for (const v of [-20, 0, 20]) { const [x, z] = S(0, v); g.box(x, 2.4, z, 5, 4.0, 3.6, '#8f9499', sry); g.box(x, 2.2, z, 6.2, 3.0, 2.6, '#6f757a', sry); for (const s of [-1, 0, 1]) { const [bx, bz] = S(s * 1.4, v); g.cyl(bx, 4.4, bz, 0.18, 1.6, '#e3ded0', 8); } k.solid.push([x, z, 3.2, 4.4]); }
      k.rail([S(-56, -36), S(56, -36), S(56, 36), S(-56, 36), S(-56, -36)], 2.2, STEEL);
      const [bx, bz] = S(-56.3, 0), m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.5), bannerMat(banner(1024, 360, '#f2c41c', '#1c1c1c', [{ text: 'खतरा · DANGER', size: 120, color: '#b3202a', y: 140 }, { text: '220 kV SWITCHYARD', size: 84, color: '#1c1c1c', y: 280 }]), NIGHT ? 0.4 : 0.04)); m.position.set(bx, 1.5, bz); m.rotation.y = Math.atan2(-SU[0], -SU[1]); this.group.add(m); }
    // ---- the gate: a red roof on orange pillars over the road with the station's name, the guard's room, steel gates standing open
    { const P = (a: number, b: number): P2 => [G[0] + GD[0] * a + GP[0] * b, G[1] + GD[1] * a + GP[1] * b], gry = -Math.atan2(GD[1], GD[0]);
      k.walk([P(-14, 0), P(16, 0)], 13, '#4d4d50', 0.07);
      for (const a of [-3.5, 3.5]) for (const b of [-7.5, 7.5]) { const [x, z] = P(a, b); g.box(x, 4.2, z, 1.3, 8.4, 1.3, ORANGE, gry); g.box(x, 0.5, z, 1.7, 1.0, 1.7, RED, gry); k.solid.push([x, z, 1.0, 8]); }
      { const [x, z] = P(0, 0); g.box(x, 8.9, z, 11, 1.0, 19.5, RED, gry); g.box(x, 9.6, z, 9, 0.5, 17, '#c9ced2', gry); for (const b of [-7.5, 7.5]) { const [dx, dz] = P(-4.2, b); g.add(new THREE.BoxGeometry(0.1, 1.4, 1.4), '#f4f1ea', new THREE.Matrix4().makeTranslation(dx, 6.2, dz).multiply(new THREE.Matrix4().makeRotationY(gry)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 4))); } }
      for (const s of [-1, 1]) { const t = banner(2048, 200, RED, RED, [{ text: 'पनकी तापीय विद्युत गृह  ·  PANKI THERMAL POWER STATION', size: 92, color: '#ffffff', y: 132 }]), m = new THREE.Mesh(new THREE.PlaneGeometry(18.5, 0.95), bannerMat(t, NIGHT ? 0.6 : 0.05)), [x, z] = P(s * 5.56, 0); m.position.set(x, 8.9, z); m.rotation.y = Math.atan2(s * GD[0], s * GD[1]); this.group.add(m); }
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const [x, z] = P(0.4 + i * 0.5, s * 6.6); g.cyl(x, 0.1, z, 0.04, 2.6, '#3a3d40', 5); if (i === 0 || i === 8) g.cyl(x, 0.1, z, 0.08, 2.9, '#3a3d40', 6); }
      { const [x, z] = P(4, 13); g.box(x, 1.8, z, 6, 3.6, 5, ORANGE, gry); g.box(x, 3.75, z, 6.6, 0.3, 5.6, RED, gry); const [wx, wz] = P(0.95, 13); g.box(wx, 1.9, wz, 0.08, 1.2, 2.4, NIGHT ? '#e8d59a' : '#26303a', gry); k.solid.push([x, z, 3.6, 3.6]); }
      { const [x, z] = P(-8, 2.2); g.box(x, 0.55, z, 0.3, 1.1, 0.3, '#f2c41c', gry); const [x2, z2] = P(-8, -3); g.box(x2, 1.05, z2, 0.14, 0.14, 10, '#f2c41c', gry); }
      if (NIGHT) for (const b of [-5, 5]) { const [x, z] = P(0, b); k.bulbs.add(x, 8.2, z, '#ffe9c0', -1, 7); }
      // the pink wall with red piers along the road, its kerb in yellow and black
      const runs: P2[][] = [[P(0, 9.6), [204, 200], [185, 258], [152, 366], [140, 403], [137, 416], [133, 520]], [P(0, -9.6), [240, 150], [330, 45]]];
      for (const run of runs) { mb.slab(run, 0.35, 0, 3.0, C('#e6b9aa')); mb.slab(run, 0.45, 3.0, 3.15, C(RED));
        for (let i = 0; i + 1 < run.length; i++) { const [a, b] = [run[i], run[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 8)), wr = -Math.atan2(b[1] - a[1], b[0] - a[0]);
          for (let j = 0; j <= n; j++) g.box(a[0] + ((b[0] - a[0]) * j) / n, 1.7, a[1] + ((b[1] - a[1]) * j) / n, 0.7, 3.4, 0.7, RED, wr);
          for (let j = 0; j < Math.round(l / 2); j++) { const t = (j + 0.5) / Math.round(l / 2); g.box(a[0] + (b[0] - a[0]) * t, 0.15, a[1] + (b[1] - a[1]) * t, 2.0, 0.3, 0.9, j % 2 ? '#f2c41c' : '#1c1c1c', wr); } } }
      for (const [a, b] of [[14, 9], [14, -9], [40, 9]] as P2[]) { const [x, z] = P(a, b); k.lamp(x, z, 6); } }
    k.finish();
  }
}
