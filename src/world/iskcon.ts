import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 ISKCON Kanpur, Sri Sri Radha Madhav Mandir (the twenty-second of Kanpur's places built from references, 2026-12-28), off
 the Bithoor road. OpenStreetMap has the campus as one seven-cornered outline of about 2.3 hectares and the service road
 along its south side; the outline is kept as the campus's ground and wall, and what stands on it is arranged by me.
 The look is from frames of three visitors' videos (YouTube ids QsGNGk262es, qjLU7p74sN0, GUyodTul3sw):

   the temple     a long block of white marble, two floors with dark teal windows (one drawn bay repeated), a portico
                  of tall columns over broad steps and a brown arched door, a set-back stage on the roof and on it the
                  tall white spire with smaller spires either side and domed kiosks at the corners
   the gate       a white gatehouse on the road: a great arch between two lesser ones, black iron leaves, the name
   the way in     a paved walk on the temple's axis, the Garuda pillar's shrine on a marble platform with pierced
                  railings, hedge arches over the garden walks, lawns, trees, lamps
   and            the pink guest house behind, the prasadam stall under a tin roof, the white wall round it all
*/

const AREA = 'bithoor_15';
const O: P2 = [-394.3, -368.8], U: P2 = [0.932, 0.365], V: P2 = [0.365, -0.932];    // the road side's middle; along the road; into the campus
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
const AX = -20;                                                  // the temple's axis, along the road side
const T0 = AX - 36, T1 = AX + 36, TV0 = 80, TV1 = 106, TH = 10;   // the temple's block
export const ISKCON: Building[] = [];
let RING: P2[] = [];
let seed = 91; const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** before the city is built: the map's one great box for the campus out, own footprints and trees in */
export function prepareIskcon(map: MapData): void {
  ISKCON.length = 0; RING = [];
  if (map.area !== AREA) return;
  const b = map.buildings.find((q) => (q as unknown as { name?: string }).name === 'ISKCON Temple');
  if (!b) return;
  RING = b.pts.map((p) => [p[0], p[1]] as P2);
  map.buildings = map.buildings.filter((q) => q !== b);
  const mk = (u0: number, u1: number, v0: number, v1: number, h: number): void => { ISKCON.push({ pts: [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], h, name: '', kind: 'yes' } as unknown as Building); };
  mk(T0, T1, TV0, TV1, TH); mk(-74, -44, 116, 130, 13); mk(AX - 11, AX - 4, 1, 6, 8); mk(AX + 4, AX + 11, 1, 6, 8);
  const trees: P2[] = [[-70, 12], [-58, 30], [-72, 52], [-64, 74], [-50, 14], [8, 14], [22, 34], [10, 56], [44, 12], [70, 14], [72, 44], [46, 66], [28, 68], [-80, 100], [-84, 132], [0, 120], [20, 138], [-30, 138], [26, 104], [-40, 50], [-2, 30]];
  for (const [u, v] of trees) map.furniture.push({ t: 'tree', p: W(u, v), src: 'iskcon' });
}

/** one bay of the marble wall: joints, two floors of teal windows in white frames, a cornice */
function bayTexture(): THREE.CanvasTexture {
  const Wd = 256, H = 512, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, Wd, H);
  g.strokeStyle = 'rgba(120,120,125,0.28)'; g.lineWidth = 1;
  for (let y = 0; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(Wd, y); g.stroke(); for (let x = (y / 32) % 2 ? 0 : 32; x < Wd; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
  for (const y0 of [70, 316]) {
    g.fillStyle = '#ffffff'; g.fillRect(70, y0 - 10, 116, 124);
    g.fillStyle = '#17323a'; g.fillRect(80, y0, 96, 104);
    g.fillStyle = '#2b5560'; g.fillRect(80, y0, 96, 30);
    g.fillStyle = '#eef0ee'; g.fillRect(126, y0, 4, 104); g.fillRect(80, y0 + 50, 96, 4);
    g.fillStyle = '#dcdad4'; g.fillRect(64, y0 + 114, 128, 8);
  }
  g.fillStyle = '#e4e2dc'; g.fillRect(0, 0, Wd, 22); g.fillRect(0, 248, Wd, 12);
  g.fillStyle = '#ffffff'; g.fillRect(0, 22, Wd, 6);
  g.fillStyle = '#d9d6cf'; g.fillRect(0, 496, Wd, 16);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class Iskcon {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): Iskcon | null { return map.area === AREA && RING.length ? new Iskcon() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]);
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const line = (w: P2[]): P2[] => w.map(([u, v]) => W(u, v));
    const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
    const face = (u: number, y: number, v: number, w: number, h: number, mat: THREE.Material, du: number, dv: number): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v), nx = U[0] * du + V[0] * dv, nz = U[1] * du + V[1] * dv;
      m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    const walls = (r: P2[], y0: number, y1: number, bay: number, tex: THREE.Texture): void => {
      const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < r.length; i++) { const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / bay)); pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az); uv.push(0, 0, nb, 0, nb, 1, 0, 0, nb, 1, 0, 1); }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#3a3a40' : '#000000') }));
      m.castShadow = m.receiveShadow = true; this.group.add(m);
    };
    const MARBLE = '#f4f2ed', TRIM = '#e2dfd8', GOLD = '#d8b24a';
    // ---- the ground: grass over the campus, the wall round it (open at the gate)
    mb.polygon(RING, 0.035, C('#6f9a4e'));
    { const a = RING[1], bb = RING[2], gate0 = W(AX - 11, 0), gate1 = W(AX + 11, 0);
      k.wall([a, gate0], '#efece4'); k.wall([gate1, bb, ...RING.slice(3), RING[0], a], '#efece4'); }
    // ---- the walks: the axis from the gate to the steps, a cross walk, the garden's loop
    const PAVE = '#cfc8ba', PAVE2 = '#d9c3a6';
    k.walk(line([[AX, 2], [AX, TV0 - 6]]), 9, PAVE);
    k.walk(line([[-70, 70], [34, 70]]), 5, PAVE);
    k.walk(line([[34, 70], [34, 16], [72, 16], [72, 60], [34, 60]]), 3, PAVE2);
    k.walk(line([[-66, 70], [-66, 112]]), 4, PAVE);
    for (const d of [-1, 1]) k.hedge(line([[AX + d * 5.6, 9], [AX + d * 5.6, 30]]), 0.8, 0.9);
    for (const d of [-1, 1]) k.hedge(line([[AX + d * 5.6, 50], [AX + d * 5.6, 66]]), 0.8, 0.9);
    // ---- the temple: the marble block, the roof's stage, spires, kiosks
    const TB = rect(T0, T1, TV0, TV1);
    walls(TB, 0.6, TH, 4, bayTexture());
    mb.slab([...TB, TB[0]], 0.7, 0, 0.6, C(TRIM));
    mb.polygon(TB, TH - 0.02, C('#d8d5ce'));
    mb.slab([...TB, TB[0]], 0.7, TH, TH + 0.35, C('#ffffff'));
    mb.slab([...TB, TB[0]], 0.25, TH + 0.35, TH + 1.1, C(MARBLE));
    const VC = (TV0 + TV1) / 2;
    box(AX, TH + 2.5, VC, 22, 5, 16, MARBLE); box(AX, TH + 5.15, VC, 23, 0.3, 17, '#ffffff');
    const spire = (u: number, v: number, y0: number, r0: number, h: number): void => {
      const [x, z] = W(u, v), n = 9;
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, ra = r0 * (1 - Math.pow(t0, 1.7) * 0.86), rb = r0 * (1 - Math.pow(t1, 1.7) * 0.86); g.cyl(x, y0 + t0 * h, z, ra, h / n, i % 2 ? '#f7f5f0' : '#ebe8e1', 8, rb); }
      g.sphere(x, y0 + h + r0 * 0.1, z, r0 * 0.3, '#f7f5f0', 1, 0.5, 1).cyl(x, y0 + h + r0 * 0.2, z, r0 * 0.1, r0 * 0.5, GOLD, 6, 0.01).sphere(x, y0 + h + r0 * 0.3, z, r0 * 0.1, GOLD);
    };
    box(AX, TH + 6.3, VC, 10, 2, 10, MARBLE);
    spire(AX, VC, TH + 7.3, 4.6, 19);
    for (const d of [-1, 1]) { box(AX + d * 8.2, TH + 5.8, VC, 4.6, 1, 4.6, MARBLE); spire(AX + d * 8.2, VC, TH + 6.3, 2.1, 8); }
    for (const d of [-1, 1]) for (const v of [TV0 + 3, TV1 - 3]) {
      const u = d < 0 ? T0 + 3 : T1 - 3, [x, z] = W(u, v);
      for (const [du, dv] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) { const [px, pz] = W(u + du, v + dv); g.cyl(px, TH + 1.1, pz, 0.14, 2.4, MARBLE, 6); }
      g.box(x, TH + 3.6, z, 3.6, 0.2, 3.6, '#ffffff', ry).sphere(x, TH + 3.7, z, 1.4, MARBLE, 1, 0.85, 1).cyl(x, TH + 4.8, z, 0.05, 0.7, GOLD, 4, 0.01);
    }
    for (const d of [-1, 1]) { box(AX + d * 24, TH + 2, VC, 9, 3, 12, MARBLE); spire(AX + d * 24, VC, TH + 3.5, 1.9, 6.5); }
    { const [fx, fz] = W(AX, VC - 6); g.cyl(fx, TH + 5.3, fz, 0.04, 4, '#c9c9c9', 4).box(fx + 0.6, TH + 8.8, fz, 1.2, 0.8, 0.02, '#e8862a', ry); }
    // the portico: steps, columns, the door
    for (let i = 0; i < 6; i++) box(AX, (0.6 - i * 0.1 + 0.0) / 2 + 0.0, TV0 - 3.3 - i * 0.45, 26 + i * 0.6, Math.max(0.1, 0.6 - i * 0.1), 0.45, i % 2 ? '#e9e6df' : '#f4f2ed');
    box(AX, 0.3, TV0 - 1.55, 24, 0.6, 3.1, '#f4f2ed');
    for (const du of [-10.5, -6.3, -2.6, 2.6, 6.3, 10.5]) { const [x, z] = W(AX + du, TV0 - 2.6); g.cyl(x, 0.6, z, 0.5, 0.4, TRIM, 10).cyl(x, 1, z, 0.36, 7.2, '#fbfaf7', 10, 0.32).cyl(x, 8.2, z, 0.5, 0.35, TRIM, 10); k.solid.push([x, z, 0.5, 8]); }
    box(AX, 9.05, TV0 - 1.7, 24, 1, 3.6, MARBLE); box(AX, 9.7, TV0 - 1.7, 25, 0.3, 4.2, '#ffffff');
    face(AX, 2.6, TV0 - 0.03, 3, 4, new THREE.MeshStandardMaterial({ color: '#6b4426', roughness: 0.7 }), 0, -1);
    face(AX, 4.9, TV0 - 0.04, 3.6, 0.6, new THREE.MeshStandardMaterial({ color: '#8a5a30' }), 0, -1);
    { const tex = banner(1024, 200, '#f4f2ed', '#d8b24a', [{ text: 'श्री श्री राधा माधव मंदिर', size: 84, color: '#8a1f14', y: 86 }, { text: 'ISKCON KANPUR', size: 54, color: '#2a3a6a', y: 160 }]);
      face(AX, 9.05, TV0 - 3.55, 12, 0.9, bannerMat(tex, NIGHT ? 0.6 : 0.05), 0, -1); }
    if (NIGHT) for (const du of [-8, 0, 8]) { const [x, z] = W(AX + du, TV0 - 2); k.bulbs.add(x, 8.3, z, '#ffe9c0', -1, 6); }
    // ---- the gatehouse on the road
    for (const d of [-1, 1]) { box(AX + d * 7.5, 4, 3.5, 7, 8, 5, MARBLE); box(AX + d * 7.5, 8.15, 3.5, 7.6, 0.3, 5.6, '#ffffff'); face(AX + d * 7.5, 2.4, 0.97, 3, 4.2, new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.5 }), 0, -1); face(AX + d * 7.5, 2.4, 6.03, 3, 4.2, new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.5 }), 0, 1); }
    box(AX, 8.4, 3.5, 8, 2.2, 5, MARBLE); box(AX, 9.65, 3.5, 23, 0.3, 5.8, '#ffffff'); box(AX, 10.4, 3.5, 10, 1.2, 4.4, MARBLE);
    for (const d of [-1, 1]) { const [x, z] = W(AX + d * 9, 3.5); g.sphere(x, 9.8, z, 1.3, MARBLE, 1, 0.9, 1).cyl(x, 10.9, z, 0.05, 0.7, GOLD, 4, 0.01); }
    for (const d of [-1, 1]) box(AX + d * 3.9, 2.6, 2.2, 0.08, 5, 2.2, '#17171a');        // the iron leaves, standing open
    { const tex = banner(1024, 200, '#f4f2ed', '#d8b24a', [{ text: 'इस्कॉन कानपुर', size: 96, color: '#8a1f14', y: 92 }, { text: 'ISKCON  ·  SRI SRI RADHA MADHAV MANDIR', size: 44, color: '#2a3a6a', y: 164 }]);
      face(AX, 8.4, 0.96, 7.4, 1.45, bannerMat(tex, NIGHT ? 0.6 : 0.05), 0, -1); }
    // ---- the Garuda pillar's shrine on its platform, pierced railings
    { const gv = 40, [x, z] = W(AX, gv);
      box(AX, 0.25, gv, 11, 0.5, 9, '#e9e6df'); box(AX, 0.65, gv, 9.6, 0.3, 7.6, MARBLE);
      for (const d of [-1, 1]) { box(AX + d * 4.6, 1.3, gv, 0.2, 1, 7.4, '#f7f5f0'); box(AX, 1.3, gv + d * 3.6, d < 0 ? 0 : 9.2, 1, 0.2, '#f7f5f0'); }
      for (const [du, dv] of [[-4.6, -3.6], [4.6, -3.6], [4.6, 3.6], [-4.6, 3.6], [-1.6, -3.6], [1.6, -3.6]]) { const [px, pz] = W(AX + du, gv + dv); g.cyl(px, 0.8, pz, 0.26, 1.7, MARBLE, 6).sphere(px, 2.6, pz, 0.3, MARBLE); }
      g.box(x, 1.5, z, 2.2, 1.4, 2.2, MARBLE, ry).box(x, 3.4, z, 1.5, 2.4, 1.5, '#fbfaf7', ry).box(x, 4.75, z, 2.2, 0.3, 2.2, '#ffffff', ry).sphere(x, 4.9, z, 0.85, MARBLE, 1, 1.1, 1).cyl(x, 5.8, z, 0.04, 0.6, GOLD, 4, 0.01);
      face(AX, 3.4, gv - 0.77, 0.9, 1.6, new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: 0.4 }), 0, -1);
      k.solid.push([x, z, 4.4, 1.6]); }
    // ---- hedge arches over the garden's walk, benches, lamps
    for (const [u, v, along] of [[34, 40, 0], [53, 16, 1], [72, 38, 0], [53, 60, 1]] as [number, number, number][]) {
      for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI, o = Math.cos(a) * 2.1, y = Math.sin(a) * 2.9 + 0.3, [x, z] = along ? W(u, v + o) : W(u + o, v); g.sphere(x, y, z, 0.5, i % 2 ? '#3f7a3d' : '#4a8a44'); }
    }
    for (const v of [14, 30, 52, 66]) for (const d of [-1, 1]) { const [x, z] = W(AX + d * 6.6, v); k.lamp(x, z, 4.4); }
    for (const [u, v] of [[40, 22], [66, 22], [66, 54], [40, 54]]) { const [x, z] = W(u, v); k.bench(x, z, ry); }
    for (const [u, v, col] of [[AX - 9, 62, '#d8437a'], [AX + 9, 62, '#f2c41c'], [AX - 9, 20, '#f2c41c'], [AX + 9, 20, '#d8437a'], [44, 38, '#e8862a'], [62, 38, '#d8437a']] as [number, number, string][]) { const [x, z] = W(u, v); k.shrub(x, z, col); }
    for (const [u, v] of [[-34, 74], [-6, 74], [-48, 74], [8, 74]]) { const [x, z] = W(u, v); k.palm(x, z); }
    // ---- the pink guest house behind; the prasadam stall under a tin roof
    { const GB = rect(-74, -44, 116, 130); mb.slab([...GB, GB[0]], 0.3, 0, 13, C('#e7b9b0')); mb.polygon(GB, 13, C('#bdb5aa')); mb.slab([...GB, GB[0]], 0.5, 13, 13.4, C('#f3ece0'));
      for (let f = 0; f < 4; f++) for (let u = -72; u < -45; u += 3.4) { const m = new THREE.MeshStandardMaterial({ color: NIGHT && (f + Math.round(u)) % 3 === 0 ? '#ffd98a' : '#26343a', emissive: new THREE.Color(NIGHT && (f + Math.round(u)) % 3 === 0 ? '#aa7a2a' : '#000000') }); face(u + 1.2, 1.9 + f * 3.1, 115.82, 1.6, 1.5, m, 0, -1); } }
    { const su = 58, sv = 64;
      for (const [du, dv] of [[-5, -2.4], [5, -2.4], [5, 2.4], [-5, 2.4]]) { const [x, z] = W(su + du, sv + dv); g.cyl(x, 0, z, 0.07, 3, '#8d9399', 6); }
      box(su, 3.1, sv, 11, 0.1, 5.8, '#9aa3ab'); box(su, 0.5, sv - 1.6, 9, 1, 0.9, '#d9d6cf'); box(su, 1.03, sv - 1.6, 9.2, 0.06, 1.1, '#5a5650'); box(su, 1.5, sv + 2.3, 10, 3, 0.1, '#aeb6bd');
      const tex = banner(1024, 180, '#8a1f14', '#f0c23a', [{ text: 'गोविन्दा प्रसादम्', size: 92, color: '#ffe9a8', y: 84 }, { text: 'PRASADAM  ·  PURE VEG', size: 46, color: '#ffffff', y: 150 }]);
      face(su, 3.5, sv - 2.9, 8, 1.2, bannerMat(tex, NIGHT ? 0.6 : 0.05), 0, -1);
      const [x, z] = W(su, sv); k.solid.push([x - 3, z, 2.4, 1.2], [x + 3, z, 2.4, 1.2]); if (NIGHT) k.bulbs.add(x, 2.8, z, '#ffe9c0', -1, 6); }
    for (let i = 0; i < 30; i++) { const u = 38 + rnd() * 32, v = 20 + rnd() * 36, [x, z] = W(u, v); if (Math.abs(u - 53) > 3) g.sphere(x, 0.12, z, 0.3 + rnd() * 0.3, rnd() > 0.5 ? '#f2c41c' : '#e05a7a', 1, 0.4, 1); }
    k.finish();
  }
}
