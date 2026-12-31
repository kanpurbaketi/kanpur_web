import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 The halls of residence of IIT Kanpur (the seventy-first of Kanpur's places built from references,
 2026-12-31), the students' hostels west of the academic area, in the IIT part. OpenStreetMap has the
 outline of every hall, the footprints of its blocks and its mess and the roads between the halls; Halls 1,
 2, 3 and 5 are built here, their blocks and messes kept on their own footprints, and each hall's gate (set
 on the side that faces the road), the wall beside it, the cycle shed, the lawn and the trees are my own
 arrangement. The look is from frames of three visitors' videos (YouTube ids ObgZdsCjrgY, QKGmp_bPmyI,
 pm4e8kvzazc):

   Halls 1, 2 and 5   three floors of red brick with cream piers and a cream band along every floor
   Hall 3             three floors in white with panels of blue-grey brick beside the windows
   the messes         low cream halls with bands of dark windows
   the grounds        cream gate piers with dark iron leaves and a low wall under iron railings, the hall's
                      name in broken white tile inside a blue border, cycles in rows under a tin roof, a lawn
                      inside clipped hedges with benches and a tree on a round brick platform, old trees
*/

const AREA = 'kanpur_grid_n3_w7';
export const IIT_HALLS: Building[] = [];
type Look = 'R' | 'W' | 'M';
interface Blk { b: Building; look: Look; floors: number; label: string }
interface Hall { key: string; roman: string; hindi: string; look: 'R' | 'W'; gx: number; gz: number; n: 1 | -1; z0: number; z1: number; pave: boolean; lawn: P2 | null; shed: -1 | 0 | 1 }
const DEFS: Hall[] = [
  { key: 'Hall of Residence 1', roman: 'I', hindi: '१', look: 'R', gx: -305.2, gz: 280, n: -1, z0: 191, z1: 369, pave: true, lawn: null, shed: 0 },
  { key: 'Hall of Residence 2', roman: 'II', hindi: '२', look: 'R', gx: -323.5, gz: 167, n: 1, z0: 81, z1: 231, pave: true, lawn: null, shed: 0 },
  { key: 'Hall of Residence 3', roman: 'III', hindi: '३', look: 'W', gx: -321.6, gz: 412, n: 1, z0: 327, z1: 489, pave: false, lawn: null, shed: 0 },
  { key: 'Hall of Residence 5', roman: 'V', hindi: '५', look: 'R', gx: -486.6, gz: 268, n: 1, z0: 240, z1: 312, pave: false, lawn: null, shed: 0 },
];
const BLOCKS: Blk[] = [];
const HALLS: Hall[] = [];
const LW = 26, LD = 16;

const inP = (x: number, z: number, P: P2[]): boolean => { let r = false; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
const dSeg = (x: number, z: number, a: P2, b: P2): number => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0; return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const dPoly = (x: number, z: number, P: P2[]): number => { if (inP(x, z, P)) return 0; let d = 1e9; for (let i = 0; i < P.length; i++) d = Math.min(d, dSeg(x, z, P[i], P[(i + 1) % P.length])); return d; };

/** before the city is built: the halls' blocks and messes taken from the map and kept, the gates', sheds' and lawns' ground found and cleared, the trees planted */
export function prepareIitHalls(map: MapData): void {
  IIT_HALLS.length = 0; BLOCKS.length = 0; HALLS.length = 0;
  if (map.area !== AREA) return;
  const area = (p: P2[]): number => Math.abs(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) / 2;
  const cen = (p: P2[]): P2 => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  const gone = new Set<Building>();
  for (const def of DEFS) {
    const lu = map.landuse.find((l) => l.name === def.key); if (!lu) continue;
    const out = lu.pts as P2[], hall: Hall = { ...def };
    const inside = map.buildings.filter((b) => { const c = cen(b.pts as P2[]); return inP(c[0], c[1], out); });
    const seen = new Set<string>(), solid: P2[][] = [];
    for (const b of [...inside].sort((a, q) => (q.name ? 1 : 0) - (a.name ? 1 : 0))) { const p = b.pts as P2[], a = area(p), c = cen(p), key = Math.round(c[0] / 3) + ',' + Math.round(c[1] / 3);
      if (a < 60) { solid.push(p); continue; }
      gone.add(b); if (seen.has(key)) continue; seen.add(key); solid.push(p);
      const n = b.name ?? '', dorm = (b.kind as string) === 'dormitory' || /Block/.test(n), look: Look = dorm ? def.look : 'M', floors = dorm ? 3 : 1, h = dorm ? 9.6 : a > 700 ? 5.6 : 3.8;
      const kept = { pts: b.pts, h, name: '', kind: 'yes' } as unknown as Building;
      IIT_HALLS.push(kept); BLOCKS.push({ b: kept, look, floors, label: n.replace(/^Hall ?\d+ /, '').toUpperCase() }); }
    const free = (x: number, z: number, m: number): boolean => inP(x, z, out) && solid.every((p) => dPoly(x, z, p) > m) && map.roads.every((r) => { for (let i = 0; i < r.pts.length - 1; i++) if (dSeg(x, z, r.pts[i] as P2, r.pts[i + 1] as P2) < r.w / 2 + 2) return false; return true; });
    const rect = (cx: number, cz: number, hw: number, hd: number, m: number): boolean => { for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) if (!free(cx - hw + (i * hw) / 2, cz - hd + (j * hd) / 2, m)) return false; return true; };
    // the cycle shed beside the gate, on whichever side is clear
    for (const s of [1, -1] as const) if (rect(hall.gx - hall.n * 4.2, hall.gz + s * 12, 1.6, 5.2, 1.2)) { hall.shed = s; break; }
    // the lawn: the clear ground nearest the hall's middle
    { const c = cen(out); let best = 1e9; const xs = out.map((p) => p[0]), zs = out.map((p) => p[1]);
      for (let x = Math.max(-580, Math.min(...xs)) + LW / 2; x < Math.max(...xs); x += 5) for (let z = Math.min(...zs) + LD / 2; z < Math.max(...zs); z += 5) { const d = Math.hypot(x - c[0], z - c[1]); if (d < best && Math.hypot(x - hall.gx, z - hall.gz) > 26 && rect(x, z, LW / 2 + 1, LD / 2 + 1, 2.5)) { best = d; hall.lawn = [x, z]; } } }
    const taken = (x: number, z: number): boolean => { const d = (hall.gx - x) * hall.n; if (d > -3 && d < 20 && Math.abs(z - hall.gz) < 19) return true; return !!hall.lawn && Math.abs(x - hall.lawn[0]) < LW / 2 + 1.5 && Math.abs(z - hall.lawn[1]) < LD / 2 + 1.5; };
    map.furniture = map.furniture.filter((q) => !(inP(q.p[0], q.p[1], out) && taken(q.p[0], q.p[1])));
    for (const b of inside) if (!gone.has(b)) { const c = cen(b.pts as P2[]); if (taken(c[0], c[1])) gone.add(b); }
    const xs = out.map((p) => p[0]), zs = out.map((p) => p[1]);
    for (let x = Math.max(-592, Math.min(...xs)) + 5; x < Math.max(...xs); x += 15) for (let z = Math.min(...zs) + 5; z < Math.max(...zs); z += 14) { const px = x + ((Math.abs(Math.round(x * 7 + z * 13)) % 7) - 3), pz = z + ((Math.abs(Math.round(x * 3 + z * 11)) % 7) - 3); if (!taken(px, pz) && free(px, pz, 3.6)) map.furniture.push({ t: 'tree', p: [px, pz], src: 'iithalls' }); }
    if (hall.lawn) map.furniture.push({ t: 'tree', p: [hall.lawn[0], hall.lawn[1]], src: 'iithalls' });
    HALLS.push(hall);
  }
  map.buildings = map.buildings.filter((b) => !gone.has(b));
}

function bay(look: Look, floors: number, n: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192 * floors; const c = cv.getContext('2d')!, Hc = cv.height;
  let s = 11 + floors; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const brick = (x0: number, y0: number, w: number, h: number, base: string, dk: string, lt: string): void => { c.fillStyle = base; c.fillRect(x0, y0, w, h); for (let y = y0; y < y0 + h; y += 8) for (let x = x0 + ((y / 8) % 2 ? -10 : 0); x < x0 + w; x += 20) { c.fillStyle = `rgba(${r() < 0.5 ? dk : lt},${0.05 + r() * 0.12})`; c.fillRect(Math.max(x0, x + 1), y + 1, Math.min(18, x0 + w - x - 1), 6); } };
  const LIT = '#ffe7a6', lit = (f: number): boolean => NIGHT && (f * 5 + n) % 3 !== 0;
  if (look === 'R') { brick(0, 0, 256, Hc, '#834030', '70,25,18', '215,130,105');
    for (let f = 0; f < floors; f++) { const y = f * 192; c.fillStyle = '#ddd3b8'; c.fillRect(0, y, 256, 20); c.fillStyle = '#b3a98c'; c.fillRect(0, y + 20, 256, 3);
      c.fillStyle = '#ddd3b8'; c.fillRect(72, y + 58, 124, 90); c.fillStyle = lit(f) ? LIT : '#2a3238'; c.fillRect(77, y + 63, 114, 80); c.fillStyle = '#ddd3b8'; c.fillRect(132, y + 63, 4, 80); c.fillRect(77, y + 92, 114, 3); c.fillRect(66, y + 148, 136, 7);
      c.fillStyle = '#2a2a2c'; c.fillRect(212, y + 66, 26, 18); }
    c.fillStyle = '#ddd3b8'; c.fillRect(0, 0, 28, Hc); c.fillStyle = '#b3a98c'; c.fillRect(28, 0, 3, Hc); }
  else if (look === 'W') { c.fillStyle = '#e6e4dc'; c.fillRect(0, 0, 256, Hc);
    for (let f = 0; f < floors; f++) { const y = f * 192; c.fillStyle = '#cfcdc4'; c.fillRect(0, y, 256, 16);
      brick(152, y + 40, 88, 136, '#8a9bb0', '50,62,80', '200,212,226');
      c.fillStyle = '#cfcdc4'; c.fillRect(36, y + 58, 108, 92); c.fillStyle = lit(f) ? LIT : '#2e3840'; c.fillRect(41, y + 63, 98, 82); c.fillStyle = '#e6e4dc'; c.fillRect(88, y + 63, 4, 82); c.fillRect(41, y + 92, 98, 3); }
    c.fillStyle = '#d9d7cf'; c.fillRect(0, 0, 22, Hc); c.fillStyle = '#c2c0b7'; c.fillRect(22, 0, 2, Hc); }
  else { c.fillStyle = '#e3dcc6'; c.fillRect(0, 0, 256, Hc); c.fillStyle = '#c9bf9f'; c.fillRect(0, 0, 256, 22); c.fillStyle = '#b9b09a'; c.fillRect(0, Hc - 16, 256, 16);
    c.fillStyle = NIGHT && n % 2 === 0 ? LIT : '#2e3840'; c.fillRect(56, 58, 150, 80); c.fillStyle = '#e3dcc6'; for (const x of [104, 154]) c.fillRect(x, 58, 4, 80); c.fillRect(56, 84, 150, 3); c.fillStyle = '#c9bf9f'; c.fillRect(50, 138, 162, 6); c.fillRect(0, 0, 20, Hc); }
  for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(30,30,28,${0.02 + r() * 0.05})`; c.fillRect(r() * 256, r() * Hc, 4 + r() * 30, 6 + r() * 50); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); return t;
}

/** the hall's name in broken white tile inside a blue border */
function mosaic(text: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 720; cv.height = 300; const c = cv.getContext('2d')!;
  let s = 29; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  c.fillStyle = '#3a4fa6'; c.fillRect(0, 0, 720, 300); c.fillStyle = '#f1efe8'; c.fillRect(22, 22, 676, 256);
  c.strokeStyle = 'rgba(90,90,96,0.55)'; c.lineWidth = 2; for (let i = 0; i < 150; i++) { const x = 22 + r() * 676, y = 22 + r() * 256; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 70, y + (r() - 0.5) * 70); c.lineTo(x + (r() - 0.5) * 70, y + (r() - 0.5) * 70); c.stroke(); }
  c.fillStyle = '#2c3f8f'; c.font = 'bold 150px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 360, 158);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class IitHalls {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): IitHalls | null { return map.area === AREA && HALLS.length ? new IitHalls() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, CREAM = '#e3dcc6', IRON = '#2a2623', BRICK = '#834030';
    this.group = k.group;
    const plane = (x: number, y: number, z: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06): void => { const mat = bannerMat(t, NIGHT ? 0.45 : glow); mat.side = THREE.FrontSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const cycle = (x: number, z: number, col: string): void => { g.box(x, 0.62, z, 1.2, 0.06, 0.05, col, 0); g.box(x, 0.86, z, 0.5, 0.05, 0.05, col, 0); for (const a of [-0.55, 0.55]) g.sphere(x + a, 0.34, z, 0.34, '#1c1c1e', 1, 1, 0.15); };
    // ---- the blocks and messes on their own footprints, each in its hall's look, its name on a small blue plate
    { const mats = new Map<string, THREE.Material>();
      const mat = (look: Look, floors: number, n: number): THREE.Material => { const key = look + floors + ':' + n; let m = mats.get(key); if (!m) { m = bannerMat(bay(look, floors, n), NIGHT ? 0.3 : 0.06); mats.set(key, m); } return m; };
      for (const blk of BLOCKS) { const p = blk.b.pts as P2[], H = blk.b.h, w = blk.look === 'M' ? 4.2 : 3.6, sgn = Math.sign(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) || 1;
        let best = { l: 0, x: 0, z: 0, nx: 0, nz: 1 };
        for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.4) continue; const nx = ((q[1] - a[1]) / l) * sgn, nz = (-(q[0] - a[0]) / l) * sgn, m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), mat(blk.look, blk.floors, Math.max(1, Math.round(l / w)))); m.position.set((a[0] + q[0]) / 2 + nx * 0.03, H / 2, (a[1] + q[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); if (l > best.l) best = { l, x: (a[0] + q[0]) / 2, z: (a[1] + q[1]) / 2, nx, nz }; }
        mb.polygon(p, H, C('#a9a59b')); mb.slab([...p, p[0]], 0.3, H, H + 0.6, C(blk.look === 'W' ? '#d9d7cf' : '#ddd3b8'));
        if (blk.label && best.l > 8) { const wd = Math.max(1.6, blk.label.length * 0.2 + 0.6), px = Math.round(wd * 200); plane(best.x + best.nx * 0.08, 2.75, best.z + best.nz * 0.08, wd, 0.5, banner(px, 100, '#2c3f8f', '#f1efe8', [{ text: blk.label, size: 54, color: '#f1efe8', y: 68 }]), [best.nx, best.nz], 0.1); } } }
    for (const h of HALLS) { const n = h.n, wx = h.gx, inx = (d: number): number => wx - n * d;
      // ---- the wall along the road side, the gate's piers and iron leaves, the name beside it
      if (h.gz - 3.6 - h.z0 > 2) k.wall([[wx, h.z0], [wx, h.gz - 3.6]], CREAM); if (h.z1 - h.gz - 3.6 > 2) k.wall([[wx, h.gz + 3.6], [wx, h.z1]], CREAM);
      for (const s of [-1, 1]) { g.box(wx, 1.4, h.gz + s * 3.4, 0.8, 2.8, 0.8, CREAM, 0); g.box(wx, 2.86, h.gz + s * 3.4, 0.96, 0.14, 0.96, '#c9bf9f', 0); k.solid.push([wx, h.gz + s * 3.4, 0.6, 2.8]);
        g.box(inx(1.7), 1.05, h.gz + s * 3.05, 2.9, 0.06, 0.06, IRON, 0); g.box(inx(1.7), 2.0, h.gz + s * 3.05, 2.9, 0.06, 0.06, IRON, 0); g.box(inx(1.7), 0.2, h.gz + s * 3.05, 2.9, 0.06, 0.06, IRON, 0); for (let i = 0; i <= 12; i++) g.box(inx(0.3 + i * 0.235), 1.1, h.gz + s * 3.05, 0.03, 1.9, 0.03, IRON, 0); }
      g.box(wx, 1.2, h.gz + 6.6, 0.34, 2.4, 5.2, CREAM, 0);
      plane(wx + n * 0.19, 1.3, h.gz + 6.6, 4.6, 1.7, banner(920, 340, '#e3dcc6', '#c9bf9f', [{ text: 'HALL OF RESIDENCE ' + h.roman, size: 62, color: '#3a1f18', y: 130 }, { text: 'छात्रावास ' + h.hindi, size: 74, color: '#3a1f18', y: 250 }]), [n, 0], 0.12);
      if (h.pave) mb.polygon([[wx + n * 3, h.gz - 2.8], [inx(18), h.gz - 2.8], [inx(18), h.gz + 2.8], [wx + n * 3, h.gz + 2.8]], 0.05, C('#b5b1a6'));
      // ---- the hall's name in broken white tile on a low plinth inside the gate, the guard's cabin
      g.box(inx(4.4), 0.2, h.gz - 7.6, 0.6, 0.4, 3.4, '#c9bf9f', 0); g.box(inx(4.4), 1.05, h.gz - 7.6, 0.24, 1.3, 3.1, '#f1efe8', 0); plane(inx(4.4) + n * 0.13, 1.05, h.gz - 7.6, 3.1, 1.3, mosaic('HALL-' + h.roman), [n, 0], 0.14); k.solid.push([inx(4.4), h.gz - 7.6, 1.5, 1.7]);
      g.box(inx(2.2), 1.2, h.gz - 5.2, 2.0, 2.4, 2.0, CREAM, 0); g.box(inx(2.2), 2.47, h.gz - 5.2, 2.5, 0.14, 2.5, '#c9bf9f', 0); k.solid.push([inx(2.2), h.gz - 5.2, 1.3, 2.4]);
      plane(inx(2.2), 1.5, h.gz - 4.17, 1.1, 0.8, banner(220, 160, '#2e3840', '#c9bf9f', []), [0, 1], 0.05);
      k.lamp(inx(1.4), h.gz + 5.2, 4.2); if (NIGHT) k.bulbs.add(inx(3), 3.2, h.gz, '#fff0d0', -1, 14);
      // ---- cycles in rows under a tin roof beside the gate
      if (h.shed) { const sx = inx(4.2), sz = h.gz + h.shed * 12;
        g.box(sx, 2.3, sz, 3.0, 0.08, 10.4, '#7f8a8c', 0); for (const a of [-1.3, 1.3]) for (const b of [-5, 0, 5]) g.cyl(sx + a, 0, sz + b, 0.05, 2.3, '#5a5f66', 6);
        mb.polygon([[sx - 1.6, sz - 5.3], [sx + 1.6, sz - 5.3], [sx + 1.6, sz + 5.3], [sx - 1.6, sz + 5.3]], 0.04, C('#a9a59b'));
        for (let i = 0; i < 13; i++) cycle(sx, sz - 4.5 + i * 0.75, ['#1c1c1e', '#a3262a', '#2a4a8a', '#4a7a3a', '#8a6a1f'][i % 5]); k.solid.push([sx, sz - 3, 1.5, 1], [sx, sz + 3, 1.5, 1]); }
      // ---- the lawn inside clipped hedges: benches, lamps, a tree on a round brick platform, the flag masts at Hall 3
      if (h.lawn) { const [lx, lz] = h.lawn, hw = LW / 2, hd = LD / 2;
        mb.polygon([[lx - hw, lz - hd], [lx + hw, lz - hd], [lx + hw, lz + hd], [lx - hw, lz + hd]], 0.05, C('#566f3f'));
        k.hedge([[lx - hw, lz - hd], [lx + hw, lz - hd]], 0.6, 0.6); k.hedge([[lx - hw, lz + hd], [lx + hw, lz + hd]], 0.6, 0.6);
        g.cyl(lx, 0, lz, 1.7, 0.45, BRICK, 18); g.cyl(lx, 0.45, lz, 1.8, 0.07, '#ddd3b8', 18);
        for (const s of [-1, 1]) { k.bench(lx + s * 7, lz - hd + 1.6, 0); k.bench(lx + s * 7, lz + hd - 1.6, Math.PI); k.lamp(lx + s * (hw + 0.8), lz, 3.8); }
        if (h.look === 'W') for (const a of [-1.2, 0, 1.2]) { g.cyl(lx - hw + 2, 0, lz + a, 0.05, a ? 6.2 : 7.4, '#c9d0d4', 8); k.solid.push([lx - hw + 2, lz + a, 0.2, 6]); } } }
    k.finish();
  }
}
