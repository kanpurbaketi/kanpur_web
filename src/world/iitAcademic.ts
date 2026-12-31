import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 The academic area of IIT Kanpur (the seventieth of Kanpur's places built from references, 2026-12-31), the
 lecture halls, laboratories, faculty building and auditorium round the library, in the IIT part.
 OpenStreetMap has the footprints and the names of the academic buildings; the forty-two larger ones are
 kept on their own footprints and given the campus's looks, each with its own name on a concrete tablet on
 its longest wall, and the open-air theatre's place, the auditorium's forecourt and the lawn round the
 Silver Jubilee landmark (whose point the map has) are my own arrangement. The library is its own place
 (iitLibrary.ts). The look is from frames of three visitors' videos (YouTube ids VTr9JgUQU3s, ef5D1bvg6Nw,
 xk5drW_T5Zs):

   the laboratories   exposed red brick between concrete bands, ribbons of dark windows in steel bars
   the tall blocks    a grey concrete frame with brick panels and a window in every bay
   the lecture halls  blank red brick under a concrete cap, upright concrete fins
   the newer blocks   cream with blue-grey panels under bands of windows
   the grounds        an open-air theatre of brick steps round a concrete stage with a painted back wall, the
                      auditorium's canopy on concrete columns over wide steps, cycles in rows, a lawn with
                      a white mound and a steel spire for the Silver Jubilee, benches and globe lamps
*/

const AREA = 'kanpur_grid_n3_w7';
export const IIT_ACADEMIC: Building[] = [];
interface Blk { b: Building; look: 'A' | 'B' | 'C' | 'D'; floors: number; name: string; plaque: boolean }
const BLOCKS: Blk[] = [];
let ON = false;

/** before the city is built: the academic buildings' footprints taken from the map and kept, the theatre's, the forecourt's and the landmark's ground cleared */
export function prepareIitAcademic(map: MapData): void {
  IIT_ACADEMIC.length = 0; BLOCKS.length = 0; ON = false;
  if (map.area !== AREA) return;
  const area = (p: P2[]): number => Math.abs(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) / 2;
  const own = new Set<Building>();
  for (const b of map.buildings) { const n = b.name ?? ''; if (!n || n === 'P K Kelkar Library' || area(b.pts as P2[]) < 500) continue; if ((b.kind as string) !== 'university' && !/Auditorium/.test(n)) continue; own.add(b); }
  if (!own.size) return;
  ON = true;
  for (const b of own) { const n = b.name ?? '';
    const look: Blk['look'] = /Lecture Hall|Tutorial|Auditorium/.test(n) ? 'C' : b.h >= 20 ? 'B' : /New |Diamond|Environmental|Sustainable|Flexible/.test(n) ? 'D' : 'A';
    const floors = look === 'C' ? 1 : Math.max(2, Math.round(b.h / 3.2)), h = look === 'C' ? Math.max(7.5, b.h) : floors * 3.4;
    const kept = { pts: b.pts, h, name: '', kind: 'yes' } as unknown as Building;
    IIT_ACADEMIC.push(kept); BLOCKS.push({ b: kept, look, floors, name: n, plaque: !/Samtel|SIDBI|Main Auditorium/.test(n) }); }
  map.buildings = map.buildings.filter((b) => !own.has(b));
  const zone = (x: number, z: number): boolean => (x > 148 && x < 179 && z > -130 && z < -90) || Math.hypot(x - 182, z + 60) < 20 || Math.hypot(x + 44, z - 52) < 10;
  map.furniture = map.furniture.filter((q) => !zone(q.p[0], q.p[1]));
  // the auditorium's grounds: the city's own scatter of trees off (it would plant them on the theatre's steps), my own planted round the theatre
  const park = map.parks.find((pk) => pk.name === 'Auditorium Grounds');
  if (park) { park.kind = 'woods'; for (let x = 163; x <= 239; x += 12.5) for (let z = -73; z <= -6; z += 11) { const px = x + (((x * 7 + z * 13) % 5) - 2), pz = z + (((x * 3 + z * 11) % 5) - 2); if (Math.hypot(px - 182, pz + 58) > 21) map.furniture.push({ t: 'tree', p: [px, pz], src: 'iitacad' }); } }
  for (const p of [[-56, 60], [-33, 62], [152, -134]] as P2[]) map.furniture.push({ t: 'tree', p, src: 'iitacad' });
}

function bay(look: Blk['look'], floors: number, n: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = look === 'C' ? 256 : 192 * floors; const c = cv.getContext('2d')!, Hc = cv.height;
  let s = 7 + floors; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const brick = (x0: number, y0: number, w: number, h: number): void => { c.fillStyle = '#834030'; c.fillRect(x0, y0, w, h); for (let y = y0; y < y0 + h; y += 8) for (let x = x0 + ((y / 8) % 2 ? -10 : 0); x < x0 + w; x += 20) { c.fillStyle = `rgba(${r() < 0.5 ? '70,25,18' : '215,130,105'},${0.05 + r() * 0.12})`; c.fillRect(Math.max(x0, x + 1), y + 1, 18, 6); } };
  const CONC = '#b3afa5', LIT = '#ffe7a6';
  if (look === 'C') { brick(0, 0, 256, 256); c.fillStyle = CONC; c.fillRect(0, 0, 256, 26); c.fillRect(0, 238, 256, 18); c.fillRect(0, 0, 16, 256); c.fillStyle = '#8f8b82'; c.fillRect(0, 26, 256, 3); c.fillRect(16, 0, 3, 256); }
  else if (look === 'D') { c.fillStyle = '#e6dfcc'; c.fillRect(0, 0, 256, Hc);
    for (let f = 0; f < floors; f++) { const y = f * 192; c.fillStyle = '#d2cab4'; c.fillRect(0, y, 256, 12); c.fillStyle = NIGHT && (f + n) % 3 === 0 ? LIT : '#3d4a52'; c.fillRect(40, y + 44, 196, 74); c.fillStyle = '#e6dfcc'; for (const x of [88, 138, 188]) c.fillRect(x, y + 44, 4, 74); c.fillStyle = '#8fa3b5'; c.fillRect(40, y + 124, 196, 52); }
    c.fillStyle = '#d2cab4'; c.fillRect(0, 0, 26, Hc); }
  else if (look === 'B') { brick(0, 0, 256, Hc);
    for (let f = 0; f < floors; f++) { const y = f * 192; c.fillStyle = CONC; c.fillRect(0, y, 256, 28); c.fillStyle = '#8f8b82'; c.fillRect(0, y + 28, 256, 3); c.fillStyle = NIGHT && (f * 3 + n) % 4 === 0 ? LIT : '#2c343a'; c.fillRect(84, y + 62, 122, 84); c.fillStyle = '#8d8a82'; c.fillRect(143, y + 62, 4, 84); c.fillRect(84, y + 96, 122, 3); }
    c.fillStyle = CONC; c.fillRect(0, 0, 42, Hc); c.fillStyle = '#8f8b82'; c.fillRect(42, 0, 3, Hc); }
  else { brick(0, 0, 256, Hc);
    for (let f = 0; f < floors; f++) { const y = f * 192; c.fillStyle = CONC; c.fillRect(0, y, 256, 24); c.fillStyle = '#8f8b82'; c.fillRect(0, y + 24, 256, 3); c.fillStyle = NIGHT && (f + n) % 3 === 0 ? LIT : '#2c343a'; c.fillRect(44, y + 62, 196, 70); c.fillStyle = '#8d8a82'; for (let x = 44; x <= 240; x += 49) c.fillRect(x - 2, y + 62, 4, 70); c.fillRect(44, y + 94, 196, 3); } }
  for (let i = 0; i < 50; i++) { c.fillStyle = `rgba(30,30,28,${0.02 + r() * 0.05})`; c.fillRect(r() * 256, r() * Hc, 4 + r() * 30, 6 + r() * 50); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); return t;
}

export class IitAcademic {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): IitAcademic | null { return map.area === AREA && ON ? new IitAcademic() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, BRICK = '#834030', CONC = '#b3afa5';
    this.group = k.group;
    const plane = (x: number, y: number, z: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06): void => { const mat = bannerMat(t, NIGHT ? 0.45 : glow); mat.side = THREE.FrontSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const cycle = (x: number, z: number, ry: number, col: string): void => { g.box(x, 0.62, z, 1.2, 0.06, 0.05, col, ry); g.box(x, 0.86, z, 0.5, 0.05, 0.05, col, ry); const cx = Math.cos(ry), sx = Math.sin(ry); for (const a of [-0.55, 0.55]) g.sphere(x + a * cx, 0.34, z - a * sx, 0.34, '#1c1c1e', Math.abs(cx) * 0.85 + 0.15, 1, Math.abs(sx) * 0.85 + 0.15); };
    // ---- the buildings on their own footprints, each in its look, its name on a concrete tablet on its longest wall
    { const mats = new Map<string, THREE.Material>();
      const mat = (look: Blk['look'], floors: number, n: number): THREE.Material => { const key = look + floors + ':' + n; let m = mats.get(key); if (!m) { m = bannerMat(bay(look, floors, n), NIGHT ? 0.3 : 0.06); mats.set(key, m); } return m; };
      for (const blk of BLOCKS) { const p = blk.b.pts as P2[], H = blk.b.h, w = blk.look === 'C' ? 4 : blk.look === 'B' ? 4.4 : 5, sgn = Math.sign(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) || 1;
        let best = { l: 0, x: 0, z: 0, nx: 0, nz: 1 };
        for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.4) continue; const nx = ((q[1] - a[1]) / l) * sgn, nz = (-(q[0] - a[0]) / l) * sgn, m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), mat(blk.look, blk.floors, Math.max(1, Math.round(l / w)))); m.position.set((a[0] + q[0]) / 2 + nx * 0.03, H / 2, (a[1] + q[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); if (l > best.l) best = { l, x: (a[0] + q[0]) / 2, z: (a[1] + q[1]) / 2, nx, nz }; }
        mb.polygon(p, H, C('#a9a59b')); mb.slab([...p, p[0]], 0.3, H, H + 0.7, C(blk.look === 'D' ? '#d2cab4' : CONC));
        if (blk.plaque && best.l > 9) { const txt = blk.name.toUpperCase(), wd = Math.min(best.l - 2, Math.max(4, txt.length * 0.3 + 1)), px = Math.round(wd * 200); plane(best.x + best.nx * 0.08, 2.5, best.z + best.nz * 0.08, wd, 0.8, banner(px, 160, '#c2beb4', '#8f8b82', [{ text: txt, size: Math.min(84, Math.floor((px - 60) / (txt.length * 0.6))), color: '#2a2622', y: 106 }]), [best.nx, best.nz], 0.1); } } }
    // ---- the open-air theatre: brick steps in a half round, a concrete stage, the back wall in its concrete frame with a painted panel
    { const x0 = 182, z0 = -58;
      mb.disc(x0, z0, 17.5, 0.05, C('#a9a59b'), 28); g.cyl(x0, 0, z0, 6.2, 0.5, '#bdb9ae', 24); k.solid.push([x0, z0, 6.2, 0.5]);
      for (let i = 0; i < 5; i++) { const r = 8 + i * 1.8, n = 14; for (let j = 0; j < n; j++) { const a = Math.PI + (j + 0.5) * (Math.PI / n), x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; g.box(x, (0.42 * (i + 1)) / 2, z, (r * Math.PI) / n + 0.25, 0.42 * (i + 1), 1.8, j % 7 === 3 ? CONC : BRICK, Math.PI / 2 - a); } k.rings.push({ ring: Array.from({ length: 15 }, (_, j) => [x0 + Math.cos(Math.PI + (j * Math.PI) / 14) * r, z0 + Math.sin(Math.PI + (j * Math.PI) / 14) * r] as P2), h: 0.42 * (i + 1), thin: true }); }
      g.box(x0, 3.0, z0 + 6.6, 15, 6.0, 0.5, CONC, 0); for (const s of [-7.2, 7.2]) g.box(x0 + s, 3.6, z0 + 6.6, 0.7, 7.2, 0.9, '#a39f95', 0); g.box(x0, 7.0, z0 + 6.6, 15.4, 0.6, 1.0, '#a39f95', 0); k.rings.push({ ring: [[x0 - 7.5, z0 + 6.6], [x0 + 7.5, z0 + 6.6]], h: 6, thin: true });
      { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384; const c = cv.getContext('2d')!; c.fillStyle = '#f0c63a'; c.fillRect(0, 0, 1024, 384); const cols = ['#d0453a', '#2f7fd0', '#3aa06a', '#f08a2a', '#7a4fb0']; for (let i = 0; i < 24; i++) { c.fillStyle = cols[i % 5]; c.beginPath(); c.moveTo(512, 384); c.lineTo(512 + Math.cos(Math.PI + (i * Math.PI) / 24) * 900, 384 + Math.sin(Math.PI + (i * Math.PI) / 24) * 900); c.lineTo(512 + Math.cos(Math.PI + ((i + 0.5) * Math.PI) / 24) * 900, 384 + Math.sin(Math.PI + ((i + 0.5) * Math.PI) / 24) * 900); c.closePath(); c.fill(); } c.fillStyle = '#f4f1e8'; c.beginPath(); c.arc(512, 384, 120, Math.PI, 0); c.fill();
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; plane(x0, 2.9, z0 + 6.32, 12, 4.4, t, [0, -1], 0.12); }
      for (const s of [-1, 1]) k.lamp(x0 + s * 17, z0 + 3, 4.2);
      if (NIGHT) k.bulbs.add(x0, 6.2, z0 + 4, '#fff0d0', -1, 18); }
    // ---- the auditorium's forecourt: paving, the canopy on concrete columns, wide steps, the name in letters, cycles in rows
    { const xf = 178.7, zc = -110;
      mb.polygon([[150, -128.5], [xf, -128.5], [xf, -91], [150, -91]], 0.05, C('#b5b1a6'));
      g.box(xf - 5, 5.6, zc, 10, 0.6, 26, CONC, 0); g.box(xf - 9.8, 5.0, zc, 0.5, 1.2, 26, '#a39f95', 0);
      for (const dz of [-11, -3.7, 3.7, 11]) { g.box(xf - 9, 2.65, zc + dz, 0.7, 5.3, 0.7, '#a39f95', 0); k.solid.push([xf - 9, zc + dz, 0.5, 5.3]); }
      plane(xf - 10.07, 5.0, zc, 15, 0.95, banner(3000, 190, '#a39f95', '#a39f95', [{ text: 'MAIN AUDITORIUM · मुख्य सभागार', size: 120, color: '#3a1f18', y: 132 }]), [-1, 0], 0.12);
      for (let i = 0; i < 3; i++) g.box(xf - 3.6 - i * 0.45, 0.08 + (2 - i) * 0.08, zc, 0.45, 0.16 + (2 - i) * 0.16, 22, '#c2beb4', 0); g.box(xf - 1.7, 0.24, zc, 3.4, 0.48, 22, '#c2beb4', 0);
      for (const dz of [-6, 0, 6]) plane(xf - 0.08, 1.9, zc + dz, 3.4, 2.8, banner(340, 280, '#3a2620', '#8f8b82', []), [-1, 0], 0.06);
      for (let i = 0; i < 14; i++) cycle(153.5, -126 + i * 0.75, 0, ['#1c1c1e', '#a3262a', '#2a4a8a', '#4a7a3a'][i % 4]);
      for (let i = 0; i < 10; i++) cycle(153.5, -101 + i * 0.75, 0, ['#2a4a8a', '#1c1c1e', '#8a6a1f'][i % 3]);
      for (const z of [-124, -96]) { k.bench(160, z, Math.PI / 2); k.lamp(165, z, 4.2); }
      if (NIGHT) k.bulbs.add(xf - 5, 5.0, zc, '#fff0d0', -1, 16); }
    // ---- the Silver Jubilee landmark: a white mound and a steel spire on a round lawn inside a low hedge, a tablet, benches
    { const x = -44, z = 52;
      mb.disc(x, z, 8.5, 0.06, C('#566f3f'), 28); k.hedge(Array.from({ length: 21 }, (_, j) => [x + Math.cos(0.5 + (j * (Math.PI * 2 - 1)) / 20) * 8.5, z + Math.sin(0.5 + (j * (Math.PI * 2 - 1)) / 20) * 8.5] as P2), 0.6, 0.6);
      g.sphere(x, 0.1, z, 2.6, '#f1efe8', 1, 0.5, 1); g.cyl(x, 1.1, z, 0.16, 6.4, '#c9d0d4', 10, 0.02); for (let i = 0; i < 3; i++) { const a = i * 2.094; k.rod([x + Math.cos(a) * 1.9, 0.7, z + Math.sin(a) * 1.9], [x, 4.2, z], '#aeb6ba', 0.04); } k.solid.push([x, z, 2.4, 2]);
      g.box(x + 6.4, 0.45, z - 1.6, 1.3, 0.9, 0.3, '#c2beb4', 0.6); plane(x + 6.4 + Math.sin(0.6) * 0.16, 0.5, z - 1.6 + Math.cos(0.6) * 0.16, 1.1, 0.6, banner(440, 240, '#c2beb4', '#8f8b82', [{ text: 'SILVER JUBILEE', size: 46, color: '#2a2622', y: 100 }, { text: '1984 – 85', size: 40, color: '#2a2622', y: 170 }]), [Math.sin(0.6), Math.cos(0.6)], 0.08);
      for (const a of [1.2, 2.6, 4.2]) k.bench(x + Math.cos(a) * 6, z + Math.sin(a) * 6, -a + Math.PI / 2);
      for (const a of [0.2, 2.2, 4.3]) k.lamp(x + Math.cos(a) * 9.6, z + Math.sin(a) * 9.6, 3.8); }
    k.finish();
  }
}
