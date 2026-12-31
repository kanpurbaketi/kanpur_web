import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 The Indian Institute of Pulses Research (the sixty-ninth of Kanpur's places built from references,
 2026-12-31), the national research institute for pulses on the GT Road at Kalyanpur, in the Armapur East
 part. OpenStreetMap has the campus's outline (about 140 hectares, most of it farm), its drives and the
 footprints of its buildings; the nineteen larger blocks of the office end are kept on their own footprints
 and given the institute's look, the small ones are left as the city draws them, the gate is set where the
 entrance drive crosses the campus's edge, and the lawn, the parking, the trial plots' places and what
 stands among them are my own arrangement. The look is from frames of three visitors' and the institute's
 own videos (YouTube ids zEFn1EiiMKU, BZSkM2Q1U1I, aVyA29rUKHQ):

   the blocks     salmon pink with darker upright piers, cream bands along every floor and grey-blue windows
                  in cream frames; the main one of four floors with the institute's name in red letters
                  along its top and a flat canopy on pillars over white steps
   the grounds    a gate of cream pillars with dark iron leaves and a guard's cabin under a tiled roof, a
                  lawn with clipped shrubs and royal palms, a banded pedestal on a round island, parked cars
   the farm       trial plots of low green crops in rows between earth paths, net houses, a steel grain
                  silo beside a low white shed
*/

const AREA = 'armapur_6';
const MAIN: P2 = [208, -444];
const M: P2 = [210.3, -429.35], A: P2 = [0.885, 0.466], NN: P2 = [-0.466, 0.885];      // the middle of the main block's porch face, along it, out from it
const D0: P2 = [142, -446], DD: P2 = [0.87, 0.493], DN: P2 = [-0.493, 0.87];             // the loop drive in front of the main block, along it, out to the lawn
const G0: P2 = [155, -521], GD: P2 = [0.894, 0.447], GN: P2 = [0.447, -0.894], GS = 21.8; // the campus's edge at the gate, along it, out to the road, the gate's place along it
export const PULSES: Building[] = [];
const PLOTS: { x: number; z: number; kind: number }[] = [];
const PW = 30, PD = 22;
let ON = false;

/** before the city is built: the larger blocks' footprints taken from the map and kept, the trial plots' places found on open ground, trees planted */
export function preparePulsesInstitute(map: MapData): void {
  PULSES.length = 0; PLOTS.length = 0; ON = false;
  if (map.area !== AREA) return;
  const land = (map.landuse as unknown as { name?: string; pts: P2[] }[]).find((l) => (l.name ?? '').includes('Pulses'));
  if (!land) return;
  const inside = (x: number, z: number): boolean => { let r = false; const p = land.pts; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
  const cen = (b: Building): P2 => [b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length];
  const area = (p: P2[]): number => Math.abs(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) / 2;
  const own = new Set<Building>();
  for (const b of map.buildings) { const c = cen(b); if (c[0] > 120 && c[0] < 596 && c[1] > -545 && c[1] < -180 && inside(c[0], c[1]) && area(b.pts as P2[]) >= 230) own.add(b); }
  if (!own.size) return;
  ON = true;
  for (const b of own) { const c = cen(b), main = Math.hypot(c[0] - MAIN[0], c[1] - MAIN[1]) < 6, floors = main ? 4 : Math.max(2, Math.min(4, Math.round(b.h / 3.2))); PULSES.push({ pts: b.pts, h: floors * 3.3, name: '', kind: 'yes' } as unknown as Building); }
  map.buildings = map.buildings.filter((b) => !own.has(b));
  // the trial plots: a grid over the open ground east of the offices, a plot kept only where no drive or building is near it
  const near: P2[] = [];
  for (const r of map.roads) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4); for (let k = 0; k <= n; k++) near.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  for (const b of [...map.buildings, ...PULSES]) for (const p of b.pts as P2[]) near.push(p);
  let n = 0;
  for (let z = -338; z <= -196; z += PD + 5) for (let x = 404; x <= 574; x += PW + 5) {
    if (x < 430 && z < -322) continue;                                                   // the silo's yard
    if (![[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].every(([sx, sz]) => inside(x + (sx * PW) / 2, z + (sz * PD) / 2))) continue;
    if (near.some(([px, pz]) => Math.abs(px - x) < PW / 2 + 5 && Math.abs(pz - z) < PD / 2 + 5)) continue;
    PLOTS.push({ x, z, kind: n++ % 5 });
  }
  map.furniture = map.furniture.filter((q) => !PLOTS.some((p) => Math.abs(q.p[0] - p.x) < PW / 2 + 2 && Math.abs(q.p[1] - p.z) < PD / 2 + 2));
  const L = (t: number, o: number): P2 => [D0[0] + DD[0] * t + DN[0] * o, D0[1] + DD[1] * t + DN[1] * o];
  for (const p of [L(8, 22), L(20, 24), L(31, 22), L(44, 13), [165, -478], [158, -468], [196, -492], [212, -486]] as P2[]) map.furniture.push({ t: 'tree', p, src: 'pulses' });
}

export class PulsesInstitute {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): PulsesInstitute | null { return map.area === AREA && ON ? new PulsesInstitute() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, PINK = '#dba28e', PIER = '#c8826c', CREAM = '#efe6d2', RED = '#b3201a';
    this.group = k.group;
    const plane = (x: number, y: number, z: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06): void => { const mat = bannerMat(t, NIGHT ? 0.45 : glow); mat.side = THREE.FrontSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const car = (x: number, z: number, ry: number, col: string): void => { g.box(x, 0.75, z, 4.2, 0.9, 1.8, col, ry); g.box(x, 1.45, z, 2.2, 0.6, 1.6, '#2a2e34', ry); const cx = Math.cos(ry), sx = Math.sin(ry); for (const a of [-1.3, 1.3]) for (const b of [-0.8, 0.8]) g.sphere(x + a * cx + b * sx, 0.32, z - a * sx + b * cx, 0.32, '#151517', 0.6, 1, 0.6); k.solid.push([x, z, 1.9, 1.5]); };
    // ---- the blocks on their own footprints: salmon pink, darker piers, cream bands, grey-blue windows in cream frames
    { const mats = new Map<string, THREE.Material>();
      const mat = (floors: number, n: number): THREE.Material => { const key = floors + ':' + n; let m = mats.get(key); if (m) return m;
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192 * floors; const c = cv.getContext('2d')!; c.fillStyle = PINK; c.fillRect(0, 0, 256, cv.height);
        for (let f = 0; f < floors; f++) { const y = f * 192; c.fillStyle = CREAM; c.fillRect(0, y, 256, 14); c.fillStyle = '#f3eee0'; c.fillRect(62, y + 48, 150, 108); c.fillStyle = NIGHT && (f + n) % 3 === 0 ? '#ffe7a6' : '#6b8494'; c.fillRect(68, y + 54, 138, 96); c.fillStyle = '#f3eee0'; c.fillRect(135, y + 54, 4, 96); c.fillRect(68, y + 86, 138, 4); c.fillStyle = '#cf917c'; c.fillRect(62, y + 160, 150, 8); }
        c.fillStyle = PIER; c.fillRect(0, 0, 30, cv.height); c.fillStyle = '#b8715c'; c.fillRect(30, 0, 3, cv.height); c.fillStyle = '#b3a294'; c.fillRect(0, cv.height - 26, 256, 26);
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); m = bannerMat(t, NIGHT ? 0.3 : 0.06); mats.set(key, m); return m; };
      for (const b of PULSES) { const p = b.pts as P2[], H = b.h, floors = Math.round(H / 3.3), sgn = Math.sign(p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0)) || 1;
        for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.4) continue; const nx = ((q[1] - a[1]) / l) * sgn, nz = (-(q[0] - a[0]) / l) * sgn, m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), mat(floors, Math.max(1, Math.round(l / 4.2)))); m.position.set((a[0] + q[0]) / 2 + nx * 0.03, H / 2, (a[1] + q[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); }
        mb.polygon(p, H, C('#b9b3a6')); mb.slab([...p, p[0]], 0.3, H, H + 0.7, C(CREAM)); } }
    // ---- the main block's front: the name in red along the top, the flat canopy on pillars, the doors, white steps, potted plants
    { const H = 13.2, ry = -Math.atan2(A[1], A[0]), at = (a: number, o: number): P2 => [M[0] + A[0] * a + NN[0] * o, M[1] + A[1] * a + NN[1] * o];
      const box = (a: number, y: number, o: number, sa: number, sy: number, so: number, col: string): void => { const [x, z] = at(a, o); g.box(x, y, z, sa, sy, so, col, ry); };
      { const [x, z] = at(0, 0.07); plane(x, H - 0.85, z, 12.2, 1.0, banner(2440, 200, PINK, PINK, [{ text: 'INDIAN INSTITUTE OF PULSES RESEARCH', size: 118, color: RED, y: 140 }]), NN, 0.12); }
      box(0, 4.3, 3.4, 10.4, 0.5, 6.8, '#5c6166'); box(0, 4.62, 3.4, 10.6, 0.16, 7.0, CREAM);
      { const [x, z] = at(0, 6.92); plane(x, 4.3, z, 10, 0.46, banner(2000, 92, '#5c6166', '#5c6166', [{ text: 'भारतीय दलहन अनुसंधान संस्थान', size: 62, color: '#ffffff', y: 66 }]), NN, 0.12); }
      for (const s of [-4.6, 4.6]) for (const o of [1.4, 6.2]) { box(s, 2.03, o, 0.55, 4.06, 0.55, CREAM); const [x, z] = at(s, o); k.solid.push([x, z, 0.4, 4]); }
      { const [x, z] = at(0, 0.08); plane(x, 1.75, z, 4.4, 3.0, banner(440, 300, '#2a3238', '#efe6d2', []), NN, 0.08); }
      box(0, 0.24, 3.4, 10.4, 0.48, 6.8, '#e9e6dc'); for (let i = 0; i < 3; i++) box(0, 0.08 + (2 - i) * 0.08, 7.0 + i * 0.4, 10.4 + i * 0.8, 0.16 + (2 - i) * 0.16, 0.4, '#f1efe8');
      for (const s of [-3.4, 3.4]) { const [x, z] = at(s, 6.6); g.cyl(x, 0.48, z, 0.26, 0.4, '#a8482f', 10, 0.32); k.shrub(x, z, '#3f7a3d', 0.34); }
      if (NIGHT) { const [x, z] = at(0, 3.4); k.bulbs.add(x, 3.8, z, '#fff0d0', -1, 14); } }
    // ---- in front: the lawn with clipped shrubs and royal palms, the parking, the banded pedestal on its island, lamps
    { const L = (t: number, o: number): P2 => [D0[0] + DD[0] * t + DN[0] * o, D0[1] + DD[1] * t + DN[1] * o], ry = -Math.atan2(DD[1], DD[0]);
      mb.polygon([L(5, 3.2), L(32, 3.2), L(32, 19), L(5, 19)], 0.06, C('#566f3f')); k.hedge([L(5, 3.2), L(32, 3.2), L(32, 19), L(5, 19), L(5, 3.2)], 0.7, 0.7);
      for (let i = 0; i < 5; i++) { const [x, z] = L(8 + i * 5.2, 6.2); k.palm(x, z); }
      for (let i = 0; i < 4; i++) { const [x, z] = L(9.5 + i * 6, 13); g.sphere(x, 0.9, z, 0.9, '#3f7a3d', 1, 1.1, 1); g.cyl(x, 0, z, 0.08, 0.5, '#4a3626', 6); }
      { const [x, z] = L(18.5, 16.4); mb.disc(x, z, 1.5, 0.09, C('#5b4636'), 16); for (let i = 0; i < 6; i++) k.shrub(x + Math.cos(i * 1.05) * 0.9, z + Math.sin(i * 1.05) * 0.9, ['#d8437a', '#e0b030'][i % 2], 0.36); }
      mb.polygon([L(35, 2.4), L(56, 2.4), L(56, 9.4), L(35, 9.4)], 0.05, C('#a9a69c'));
      ['#f4f3ee', '#3a3a3e', '#d9d9de', '#8a1f1f'].forEach((col, i) => { const [x, z] = L(38.5 + i * 4.8, 6); car(x, z, ry + Math.PI / 2, col); });
      { const x = 200, z = -404; mb.disc(x, z, 1.9, 0.1, C('#3a3a3e'), 20); g.cyl(x, 0.1, z, 1.3, 0.5, '#f1efe8', 16); g.cyl(x, 0.6, z, 1.0, 0.45, '#1c1c1e', 16); g.cyl(x, 1.05, z, 0.75, 0.9, '#f1efe8', 16); g.cyl(x, 1.95, z, 0.95, 0.3, '#1c1c1e', 16); k.solid.push([x, z, 1.4, 2.3]); }
      for (const [t, o] of [[4, 2.6], [33.5, 2.6], [57, 3], [20, 20]] as P2[]) { const [x, z] = L(t, o); k.lamp(x, z, 4.4); } }
    // ---- the gate: cream pillars, dark iron leaves standing open, the wall with the name on boards, the guard's cabin under a tiled roof
    { const E = (s: number, o: number): P2 => [G0[0] + GD[0] * s + GN[0] * o, G0[1] + GD[1] * s + GN[1] * o], ry = -Math.atan2(GD[1], GD[0]), IN: P2 = [-GN[0], -GN[1]];
      for (const [s0, s1] of [[0, GS - 3.8], [GS + 3.8, 31.3]] as P2[]) { const run: P2[] = [E(s0, 0), E(s1, 0)]; mb.slab(run, 0.35, 0, 1.9, C('#e6dcc4')); mb.slab(run, 0.42, 1.9, 2.05, C(PIER)); k.rings.push({ ring: run, h: 2.0, thin: true }); }
      for (const d of [-3.8, 3.8]) { const [x, z] = E(GS + d, 0); g.box(x, 1.7, z, 0.8, 3.4, 0.8, CREAM, ry); g.box(x, 3.5, z, 1.0, 0.2, 1.0, PIER, ry); g.sphere(x, 3.85, z, 0.3, '#f4f1e8'); k.solid.push([x, z, 0.6, 3.6]); if (NIGHT) k.bulbs.add(x, 4.1, z, '#fff0d0', -1, 7);
        const [lx, lz] = E(GS + d, -1.7); g.box(lx, 1.1, lz, 0.07, 2.0, 3.2, '#23262a', ry); g.box(lx, 2.12, lz, 0.1, 0.1, 3.2, '#3a3f45', ry); }
      { const [x, z] = E(GS - 9.5, 0.2); plane(x, 1.15, z, 7.6, 1.3, banner(1520, 260, '#f4f1e8', '#1f7a3f', [{ text: 'भारतीय दलहन अनुसंधान संस्थान, कानपुर', size: 84, color: '#1f6a38', y: 112 }, { text: 'INDIAN INSTITUTE OF PULSES RESEARCH · KANPUR', size: 50, color: '#1c1c1e', y: 206 }]), GN, 0.14); }
      { const [x, z] = E(GS + 6.5, -4.5); g.box(x, 1.3, z, 3.0, 2.6, 3.0, '#e6dcc4', ry); g.box(x, 2.75, z, 3.8, 0.22, 3.8, '#a8482f', ry); g.box(x, 3.0, z, 2.4, 0.3, 2.4, '#96402a', ry); const [wx, wz] = [x + GN[0] * 1.52, z + GN[1] * 1.52]; plane(wx, 1.6, wz, 1.4, 0.9, banner(280, 180, '#3d4a52', '#f4f1e8', []), GN, 0.05); const [dx, dz] = [x + IN[0] * 1.52, z + IN[1] * 1.52]; plane(dx, 1.05, dz, 0.9, 2.0, banner(180, 400, '#5a4632', '#3a2c1e', []), IN, 0.05); k.solid.push([x, z, 1.9, 2.8]); }
      for (const [s, o] of [[GS - 6, -3], [GS + 12, -3]] as P2[]) { const [x, z] = E(s, o); k.lamp(x, z, 4.4); } }
    // ---- the farm: trial plots of low crops in rows, two of them under net houses, the steel silo beside its shed
    { const GREENS = ['#5f8a3a', '#7a9a44', '#4f7a3c', '#8aa052', '#6a8f48'];
      PLOTS.forEach((p, i) => { mb.polygon([[p.x - PW / 2, p.z - PD / 2], [p.x + PW / 2, p.z - PD / 2], [p.x + PW / 2, p.z + PD / 2], [p.x - PW / 2, p.z + PD / 2]], 0.05, C('#7a5f44'));
        if (i % 6 === 2) { g.box(p.x, 1.5, p.z, PW - 4, 3.0, PD - 4, '#cfd6d2', 0); g.box(p.x, 3.35, p.z, PW - 4, 0.7, PD - 10, '#dfe5e1', 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cyl(p.x + (sx * (PW - 4)) / 2, 0, p.z + (sz * (PD - 4)) / 2, 0.07, 3.1, '#8d969c', 6); k.rings.push({ ring: [[p.x - PW / 2 + 2, p.z - PD / 2 + 2], [p.x + PW / 2 - 2, p.z - PD / 2 + 2], [p.x + PW / 2 - 2, p.z + PD / 2 - 2], [p.x - PW / 2 + 2, p.z + PD / 2 - 2], [p.x - PW / 2 + 2, p.z - PD / 2 + 2]], h: 3, thin: true }); return; }
        for (let r = 0; r < 8; r++) { const z = p.z - PD / 2 + 1.6 + r * 2.7; mb.slab([[p.x - PW / 2 + 1, z], [p.x + PW / 2 - 1, z]], 1.3, 0.05, 0.28 + (p.kind % 3) * 0.1, C(GREENS[p.kind])); }
        g.box(p.x - PW / 2 + 0.4, 0.5, p.z + PD / 2 + 0.8, 0.05, 1.0, 0.05, '#8d969c', 0); g.box(p.x - PW / 2 + 0.4, 0.95, p.z + PD / 2 + 0.8, 0.6, 0.4, 0.04, ['#f4f1e8', '#f0d048'][i % 2], 0); });
      { const x = 408, z = -342; mb.polygon([[x - 26, z - 9], [x + 9, z - 9], [x + 9, z + 9], [x - 26, z + 9]], 0.05, C('#a9a69c')); g.cyl(x, 0, z, 3.6, 0.4, '#9a968c', 20); g.cyl(x, 0.4, z, 3.1, 6.6, '#aeb6ba', 20); g.cyl(x, 7.0, z, 3.15, 1.5, '#98a1a6', 20, 0.3); for (let i = 1; i < 6; i++) g.cyl(x, 0.4 + i * 1.1, z, 3.14, 0.06, '#8a9398', 20); k.solid.push([x, z, 3.4, 8]);
        g.box(x - 15, 1.8, z, 14, 3.6, 8, '#eeeae0', 0); g.box(x - 15, 3.75, z, 14.6, 0.3, 8.8, '#9aa3a8', 0); g.box(x - 15, 1.3, z + 4.03, 3.0, 2.6, 0.05, '#6f7a80', 0); k.rings.push({ ring: [[x - 22, z - 4], [x - 8, z - 4], [x - 8, z + 4], [x - 22, z + 4], [x - 22, z - 4]], h: 3.6, thin: false }); } }
    k.finish();
  }
}
