import * as THREE from 'three';
import { walkAlong } from './city';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, lineDist } from './parkKit';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Nana Rao Park (the old Company Bagh; the thirteenth of Kanpur's places built from references, 2026-12-28), beside Phool
 Bagh in the Phool Bagh part. OpenStreetMap has two outlines of that name: a very large one that takes in streets and
 houses, and inside it a clean plot of about 127 by 145 m; the park is built on the plot (the large one keeps its trees,
 replanted off the plot). The arrangement inside is my own; the look of each thing is from frames of three visitors'
 videos (YouTube ids U3lkY6-JdRs, 3thJr4HYCGU, nZVhuPdU3Vs):

   the plaza      red and pink paving, a round pool in a red sandstone balustrade with ball finials, the tiered white
                  fountain in it, a red sandstone wall of niches behind, pots of flowers, clipped bushes
   the pillar     the tall white memorial pillar on red steps, in a round of flowers
   the walks      wide and grey, their kerbs painted in many colours, hedges, black lantern posts, benches; old trees
                  with bands of colour painted round their trunks
   and            the freedom fighters' statues in a railed yard with white boards, the Valmiki Vatika pavilion, the
                  children's swings under rainbow arches, the open-air gym, a giraffe of white wire on the lawn, the
                  gate with the park's name, the ticket window, the wall
*/

const AREA = 'kidwai_nagar_8';
interface Frame { ox: number; oz: number; ux: number; uz: number; pts: P2[] }
let FR: Frame | null = null;
const W = (f: Frame, u: number, v: number): P2 => [f.ox + f.ux * u + f.uz * v, f.oz + f.uz * u - f.ux * v];
const GU = 52, V0 = -64.5;                                   // the gate, along the plot's south-west side
const PLAZA: P2 = [10, 0], PILLAR: P2 = [-40, 0];
const WALKS: P2[][] = [[[GU, V0], [GU, 0]], [[-60, 0], [58, 0]], [[-60, -50], [58, -50], [58, 50], [-60, 50], [-60, -50]], [[-40, -50], [-40, 50]], [[10, 14], [10, 50]]];
const RECTS: [number, number, number, number][] = [[-34, -6, 22, 40], [26, 54, 22, 42], [-56, -22, -44, -18], [-18, 8, -44, -24], [22, 38, -36, -20], [40, 64, -66, -44]];   // statues, pavilion, swings, gym, giraffe, gate and ticket window
const KERB = ['#d9432f', '#f2c41c', '#2f9a4e', '#2a62b8', '#e8862a', '#c8227a'];

/** is (u, v) free for a tree: off the walks, the plaza, the pillar's round and the yards */
function free(u: number, v: number): boolean {
  if (Math.hypot(u - PLAZA[0], v - PLAZA[1]) < 19 || Math.hypot(u - PILLAR[0], v - PILLAR[1]) < 9) return false;
  if (RECTS.some(([u0, u1, v0, v1]) => u > u0 - 2 && u < u1 + 2 && v > v0 - 2 && v < v1 + 2)) return false;
  return WALKS.every((w) => lineDist(u, v, w) > 4.6);
}

/** before the city is built: the plot's own trees, the pool into the map's water, the large outline's trees kept off the plot */
export function prepareNanaRaoPark(map: MapData): void {
  FR = null;
  if (map.area !== AREA) return;
  const plot = map.parks.find((p) => p.name === 'Nanarao Park' && p.pts.length === 4), big = map.parks.find((p) => p.name === 'Nana Rao park');
  if (!plot) return;
  const [a, , , d] = plot.pts, l = Math.hypot(d[0] - a[0], d[1] - a[1]);
  const f: Frame = { ox: plot.pts.reduce((s, p) => s + p[0], 0) / 4, oz: plot.pts.reduce((s, p) => s + p[1], 0) / 4, ux: (d[0] - a[0]) / l, uz: (d[1] - a[1]) / l, pts: plot.pts };
  FR = f;
  const loc = (x: number, z: number): P2 => [(x - f.ox) * f.ux + (z - f.oz) * f.uz, (x - f.ox) * f.uz - (z - f.oz) * f.ux];
  map.buildings = map.buildings.filter((b) => !pointInPoly(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length, f.pts));
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], f.pts));
  let sd = 23; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  plot.kind = 'woods';
  for (let u = -78; u < 82; u += 9.5) for (let v = -62; v < 66; v += 9.5) {
    const tu = u + rnd() * 6, tv = v + rnd() * 6, [x, z] = W(f, tu, tv);
    if (!pointInPoly(x, z, f.pts) || !free(tu, tv)) continue;
    const e = Math.min(...f.pts.map((p, i) => { const q = f.pts[(i + 1) % 4]; return lineDist(x, z, [p, q]); }));
    if (e > 2.5) map.furniture.push({ t: 'tree', p: [x, z], src: 'nana_rao_park' });
  }
  if (big && big.kind !== 'woods') {                       // the city would scatter the large outline's trees over the plot too
    big.kind = 'woods';
    const xs = big.pts.map((p) => p[0]), zs = big.pts.map((p) => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 10.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 10.5) {
      const tx = x + rnd() * 8, tz = z + rnd() * 8, [u, v] = loc(tx, tz);
      if (pointInPoly(tx, tz, big.pts) && !(Math.abs(u) < 92 && Math.abs(v) < 76)) map.furniture.push({ t: 'tree', p: [tx, tz], src: 'nana_rao_big' });
    }
  }
  const [px, pz] = W(f, PLAZA[0], PLAZA[1]);
  map.water.push({ pts: Array.from({ length: 24 }, (_, i): P2 => [px + Math.cos((i / 24) * Math.PI * 2) * 8.4, pz + Math.sin((i / 24) * Math.PI * 2) * 8.4]), name: 'Nana Rao Park' });
}

export class NanaRaoPark {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): NanaRaoPark | null { return map.area === AREA && FR ? new NanaRaoPark(FR, map) : null; }

  private constructor(f: Frame, map: MapData) {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(f.uz, f.ux), RS = '#b5604c', RS_D = '#9c4f3d';
    this.group = k.group;
    const P = (u: number, v: number): P2 => W(f, u, v);
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = P(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const line = (w: P2[]): P2[] => w.map(([u, v]) => P(u, v));
    // ---- the walks, their painted kerbs, hedges, lantern posts, benches
    /** a line d m to one side of another (each corner moved along the mean of its two sides' normals) */
    const aside = (pts: P2[], d: number): P2[] => pts.map((p, i) => {
      const a0 = pts[Math.max(0, i - 1)], b0 = pts[Math.min(pts.length - 1, i + 1)], closed = pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
      const pa = i === 0 && closed ? pts[pts.length - 2] : a0, pb = i === pts.length - 1 && closed ? pts[1] : b0;
      const n1 = norm(pa, p), n2 = norm(p, pb), mx = n1[0] + n2[0], mz = n1[1] + n2[1], ml = Math.hypot(mx, mz) || 1, k2 = d / Math.max(0.5, (mx * n2[0] + mz * n2[1]) / ml);
      return [p[0] + (mx / ml) * k2, p[1] + (mz / ml) * k2];
    });
    const norm = (a0: P2, b0: P2): P2 => { const l = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]); return l < 1e-6 ? [0, 0] : [(b0[1] - a0[1]) / l, -(b0[0] - a0[0]) / l]; };
    WALKS.forEach((w, i) => {
      const wide = i < 2 ? 6 : 3.6, pts = line(w);
      k.walk(pts, wide, '#b9b5ab');
      let n = i * 2;
      for (const side of [-1, 1]) walkAlong(aside(pts, side * (wide / 2 + 0.13)), 1.25, (x, z, dx, dz) => { g.box(x, 0.14, z, 1.2, 0.2, 0.26, KERB[n++ % KERB.length], -Math.atan2(dz, dx)); }, 0.6);
    });
    for (const v of [-4.6, 4.6]) { k.hedge(line([[-58, v], [-49, v]]), 0.7, 0.8); k.hedge(line([[-31, v], [-9, v]]), 0.7, 0.8); k.hedge(line([[29, v], [48, v]]), 0.7, 0.8); }
    for (const [u, v] of [[-58, 3.8], [-26, -3.8], [34, 3.8], [55.6, -30], [48.4, -52], [-20, -52.6], [20, 52.6], [-42.6, 30], [-42.6, -28], [56, 30]] as P2[]) this.lantern(...P(u, v));
    for (const [u, v, t] of [[-22, 4.2, 0], [38, -4.2, Math.PI], [-52, -47.4, 0], [0, -47.4, 0], [30, 47.4, Math.PI], [-30, 47.4, Math.PI], [55.4, 16, -Math.PI / 2], [-57.4, -20, Math.PI / 2]] as [number, number, number][]) { const [x, z] = P(u, v); k.bench(x, z, ry + t); }
    // ---- the plaza: paving in rings, the pool in its balustrade, the tiered fountain, the wall of niches
    { const [x, z] = P(PLAZA[0], PLAZA[1]);
      mb.disc(x, z, 16.5, 0.066, C('#c98d7c'), 40); mb.disc(x, z, 14.2, 0.07, C('#e3c2b4'), 40); mb.disc(x, z, 12.4, 0.074, C('#b96f5c'), 40);
      const ring = Array.from({ length: 33 }, (_, i): P2 => [x + Math.cos((i / 32) * Math.PI * 2) * 9.6, z + Math.sin((i / 32) * Math.PI * 2) * 9.6]);
      mb.slab(ring, 0.5, 0, 0.55, C(RS)); mb.slab(ring, 0.62, 0.55, 0.68, C(RS_D));
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, bx = x + Math.cos(a) * 9.6, bz = z + Math.sin(a) * 9.6; g.box(bx, 0.6, bz, 0.5, 1.2, 0.5, RS, -a).sphere(bx, 1.42, bz, 0.3, RS_D); }
      k.rings.push({ ring, h: 0.7, thin: true });
      g.cyl(x, 0, z, 1.5, 0.7, '#f1efe9', 12).cyl(x, 0.7, z, 0.34, 3.9, '#f1efe9', 8);
      for (const [yy, r] of [[1.2, 2.9], [2.5, 2.0], [3.6, 1.25]]) g.cyl(x, yy, z, r * 0.45, 0.28, '#f1efe9', 14, r).cyl(x, yy + 0.28, z, r, 0.07, '#e3e0d8', 14);
      g.sphere(x, 4.75, z, 0.32, '#f1efe9');
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.cyl(x + Math.cos(a) * 2.7, 1.5, z + Math.sin(a) * 2.7, 0.03, 0.9, '#eaf4f8', 4, 0.01); }
      k.solid.push([x, z, 1.6, 4]);
      // the red wall of niches behind it, pots on its ledge; clipped bushes, a round of flower pots
      box(PLAZA[0], 1.5, PLAZA[1] + 19.2, 34, 3, 0.7, RS); box(PLAZA[0], 3.08, PLAZA[1] + 19.2, 34.6, 0.16, 1, RS_D);
      for (let u = -15; u <= 15; u += 3) { box(PLAZA[0] + u, 1.7, PLAZA[1] + 18.82, 1.5, 1.7, 0.08, '#e3c2b4'); const [nx, nz] = P(PLAZA[0] + u, PLAZA[1] + 18.6); g.cyl(nx, 0.9, nz, 0.16, 0.26, '#a8553a', 6, 0.22).sphere(nx, 1.36, nz, 0.26, u % 2 ? '#d8437a' : '#f2a020', 1, 0.8, 1); }
      for (let u = -16; u <= 16; u += 4) { const [sx, sz] = P(PLAZA[0] + u, PLAZA[1] + 19.2); k.solid.push([sx, sz, 2.1, 3]); }
      for (const [u, v] of [[-13, 12], [13, 12], [-13, -12], [13, -12]]) { const [bx, bz] = P(PLAZA[0] + u, PLAZA[1] + v); g.cyl(bx, 0, bz, 0.07, 0.9, '#6b4a2e', 5).sphere(bx, 1.2, bz, 0.7, '#3f7a3d').cyl(bx, 1.7, bz, 0.05, 0.5, '#6b4a2e', 5).sphere(bx, 2.35, bz, 0.5, '#3f7a3d'); k.solid.push([bx, bz, 0.5, 2.5]); }
      { const [cx, cz] = P(PLAZA[0] + 22, PLAZA[1] - 9); mb.disc(cx, cz, 2.6, 0.07, C('#e3c2b4'), 20); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, rr = i % 2 ? 1.9 : 1.1; g.cyl(cx + Math.cos(a) * rr, 0.07, cz + Math.sin(a) * rr, 0.2, 0.26, '#2a2a2a', 7, 0.26).sphere(cx + Math.cos(a) * rr, 0.5, cz + Math.sin(a) * rr, 0.3, ['#d9432f', '#f2a020', '#c8227a', '#f4f1ea'][i % 4], 1, 0.7, 1); } }
    }
    // ---- the tall white memorial pillar on red steps, in a round of flowers
    { const [x, z] = P(PILLAR[0], PILLAR[1]);
      mb.disc(x, z, 7.6, 0.07, C('#c98d7c'), 32);
      for (let i = 0; i < 3; i++) g.cyl(x, i * 0.35, z, 3.4 - i * 0.8, 0.35, i % 2 ? RS_D : RS, 8);
      g.box(x, 1.85, z, 1.9, 1.6, 1.9, '#f1efe9', ry).cyl(x, 2.65, z, 0.9, 19, '#f4f2ec', 12, 0.5).cyl(x, 21.65, z, 0.75, 0.3, '#e3e0d8', 12).cyl(x, 21.95, z, 0.5, 0.9, '#f4f2ec', 12, 0.05);
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; g.sphere(x + Math.cos(a) * 5.6, 0.3, z + Math.sin(a) * 5.6, 0.42, i % 2 ? '#f2a020' : '#d8437a', 1, 0.6, 1); }
      const tex = banner(512, 256, '#f4f2ec', RS_D, [{ text: 'शहीदों को नमन', size: 70, color: '#7a2a1c', y: 110 }, { text: '1857', size: 78, color: '#7a2a1c', y: 204 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), bannerMat(tex, 0.04)); const [bx, bz] = P(PILLAR[0] + 0.97, PILLAR[1]); m.position.set(bx, 1.9, bz); m.rotation.y = Math.atan2(f.ux, f.uz); this.group.add(m);
      if (NIGHT) k.bulbs.add(x, 22.6, z, '#fff2cc', -1, 9);
      k.solid.push([x, z, 3.4, 20]); }
    // ---- the freedom fighters' statues in a railed yard, a white board by each
    { const [u0, u1, v0, v1] = RECTS[0], yard = line([[u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0]]);
      mb.polygon(yard.slice(0, 4), 0.06, C('#c9c3b6'));
      k.rail([...line([[u0 + 16, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0], [u0 + 12, v0]])], 1.0, '#b03a2e');
      for (let i = 0; i < 4; i++) {
        const u = u0 + 4 + i * 6.6, [x, z] = P(u, v1 - 4), BR = '#2e2a26';
        g.box(x, 0.6, z, 1.3, 1.2, 1.3, RS, ry).box(x, 1.26, z, 1.5, 0.12, 1.5, RS_D, ry);
        g.box(x, 1.75, z, 0.5, 0.9, 0.32, BR, ry).box(x, 2.6, z, 0.62, 0.85, 0.36, BR, ry).sphere(x, 3.25, z, 0.2, BR).sphere(x, 3.42, z, 0.24, BR, 1, 0.5, 1);
        if (i % 2) { const [sx, sz] = P(u + 0.42, v1 - 4.2); g.cyl(sx, 2.2, sz, 0.03, 1.5, BR, 4); }
        k.solid.push([x, z, 0.9, 3]);
        const tex = banner(256, 330, '#f6f4ee', '#2a62b8', [{ text: ['नाना साहब', 'तात्या टोपे', 'रानी लक्ष्मीबाई', 'अज़ीमुल्ला खाँ'][i], size: 34, color: '#1e4f9a', y: 70 }, { text: '1857', size: 46, color: '#7a2a1c', y: 150 }, { text: '— — — —', size: 30, color: '#555', y: 220 }, { text: '— — —', size: 30, color: '#555', y: 270 }]);
        const [bx, bz] = P(u + 2.4, v1 - 6.5); k.board(bx, bz, ry + Math.PI, 0.9, 1.15, 1.25, bannerMat(tex, 0.04));
      } }
    // ---- Valmiki Vatika: an open pavilion, brick-red pillars, a green and yellow roof, its red board
    { const [u0, u1, v0, v1] = RECTS[1], cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, [x, z] = P(cu, cv);
      mb.polygon(line([[cu - 6, cv - 5], [cu + 6, cv - 5], [cu + 6, cv + 5], [cu - 6, cv + 5]]), 0.12, C('#c9c3b6'));
      for (const du of [-5.2, 0, 5.2]) for (const dv of [-4.2, 4.2]) { const [px, pz] = P(cu + du, cv + dv); g.box(px, 1.7, pz, 0.45, 3.4, 0.45, du ? '#a8452f' : '#e3d36a', ry); k.solid.push([px, pz, 0.35, 3.4]); }
      g.box(x, 3.55, z, 12.4, 0.3, 10.2, '#e3d36a', ry).box(x, 3.95, z, 11.2, 0.5, 9, '#2f8a4e', ry).box(x, 4.4, z, 8, 0.4, 6, '#2f8a4e', ry).box(x, 4.72, z, 4, 0.24, 3, '#e3d36a', ry);
      const tex = banner(768, 200, '#b0261e', '#ffffff', [{ text: 'वाल्मीकि वाटिका', size: 120, color: '#ffffff', y: 138 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.4), bannerMat(tex, NIGHT ? 0.4 : 0.05)); const [bx, bz] = P(cu, cv - 5.12); m.position.set(bx, 2.9, bz); m.rotation.y = Math.atan2(f.uz * -1, f.ux); this.group.add(m);
      const [sx, sz] = P(cu, cv + 2); g.box(sx, 0.6, sz, 1.2, 1.2, 1.2, '#f1efe9', ry).box(sx, 1.7, sz, 0.5, 1, 0.34, '#d9d2c0', ry).sphere(sx, 2.4, sz, 0.22, '#d9d2c0'); k.solid.push([sx, sz, 0.8, 2]); }
    // ---- the children's swings under rainbow arches, on sand
    { const [u0, u1, v0, v1] = RECTS[2];
      mb.polygon(line([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), 0.06, C('#d6c9a6'));
      for (let i = 0; i < 3; i++) {
        const cu = u0 + 6 + i * 11, cv = (v0 + v1) / 2;
        for (const [dv, col] of [[-1.3, '#d9432f'], [0, '#f2c41c'], [1.3, '#2a62b8']] as [number, string][]) {
          let prev: THREE.Vector3 | null = null;
          for (let s = 0; s <= 10; s++) { const a = (s / 10) * Math.PI, [x, z] = P(cu + Math.cos(a) * 3.4, cv + dv); const p = new THREE.Vector3(x, 0.06 + Math.sin(a) * 2.9, z); if (prev) g.rod(prev, p, 0.05, col, 5); prev = p; }
        }
        for (const du of [-1, 1]) { const [x, z] = P(cu + du, cv); g.cyl(x, 0.9, z, 0.012, 1.9, '#3a3a3a', 3).box(x, 0.86, z, 0.5, 0.06, 0.24, i % 2 ? '#2f9a4e' : '#d9432f', ry); }
        const [x, z] = P(cu, cv); k.solid.push([x, z, 0.4, 1]);
      } }
    // ---- the open-air gym: painted steel pieces on a paved pad
    { const [u0, u1, v0, v1] = RECTS[3];
      mb.polygon(line([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), 0.06, C('#bdb7aa'));
      for (let i = 0; i < 4; i++) {
        const [x, z] = P(u0 + 4 + i * 6, (v0 + v1) / 2 + (i % 2 ? 3 : -3)), col = ['#f2c41c', '#2a62b8', '#d9432f', '#2f9a4e'][i];
        g.cyl(x, 0, z, 0.07, 1.9, col, 6).box(x, 1.9, z, 1.6, 0.08, 0.08, col, ry + i).cyl(x + 0.7, 0, z + 0.4, 0.05, 1.1, '#3a3f45', 5).box(x + 0.35, 1.1, z + 0.2, 0.9, 0.06, 0.4, '#3a3f45', ry + i).cyl(x - 0.5, 0.9, z - 0.3, 0.3, 0.06, col, 10);
        k.solid.push([x, z, 0.6, 1.9]);
      } }
    // ---- a giraffe of white wire on the lawn
    { const [u0, u1, v0, v1] = RECTS[4], [x, z] = P((u0 + u1) / 2, (v0 + v1) / 2), WH = '#f4f4f0', V = (a: number, b: number, c: number): THREE.Vector3 => new THREE.Vector3(x + f.ux * a, b, z + f.uz * a + c);
      for (const [a, c] of [[-0.7, -0.3], [-0.7, 0.3], [0.7, -0.3], [0.7, 0.3]]) g.rod(V(a, 0, c), V(a, 2, c), 0.035, WH, 4);
      for (const c of [-0.3, 0.3]) { g.rod(V(-0.7, 2, c), V(0.7, 2.2, c), 0.035, WH, 4).rod(V(-0.7, 2.6, c), V(0.7, 2.9, c), 0.035, WH, 4).rod(V(0.7, 2.9, c), V(1.3, 5.2, c * 0.5), 0.035, WH, 4).rod(V(0.7, 2.2, c), V(1.1, 5, c * 0.5), 0.035, WH, 4); for (let i = 0; i < 5; i++) g.rod(V(-0.7 + i * 0.35, 2 + i * 0.05, c), V(-0.7 + i * 0.35, 2.6 + i * 0.075, c), 0.02, WH, 3); }
      for (let i = 0; i < 6; i++) g.rod(V(0.75 + i * 0.1, 2.5 + i * 0.5, -0.2 + i * 0.02), V(0.75 + i * 0.1, 2.5 + i * 0.5, 0.2 - i * 0.02), 0.02, WH, 3);
      g.rod(V(1.2, 5.1, 0), V(1.9, 5.0, 0), 0.06, WH, 4).rod(V(1.25, 5.2, -0.1), V(1.2, 5.6, -0.12), 0.02, WH, 3).rod(V(1.25, 5.2, 0.1), V(1.2, 5.6, 0.12), 0.02, WH, 3);
      k.solid.push([x, z, 1, 5]); }
    // ---- the gate, the ticket window, the wall
    { const [a, , , d] = f.pts, l = Math.hypot(d[0] - a[0], d[1] - a[1]), tg = (GU + ((f.ox - a[0]) * f.ux + (f.oz - a[1]) * f.uz)) / l, at = (t: number): P2 => [a[0] + (d[0] - a[0]) * t, a[1] + (d[1] - a[1]) * t], w = 3.6 / l;
      k.wall([at(tg + w), f.pts[3], f.pts[2], f.pts[1], f.pts[0], at(tg - w)], '#d9cdb4');
      for (const s of [-1, 1]) { const [x, z] = at(tg + s * w); g.box(x, 2.1, z, 1, 4.2, 1, RS, ry).box(x, 4.3, z, 1.3, 0.2, 1.3, RS_D, ry).sphere(x, 4.75, z, 0.42, RS_D); k.solid.push([x, z, 0.7, 4]); }
      const [gx, gz] = at(tg); g.box(gx, 5.1, gz, 8.4, 1.3, 0.4, RS, ry).box(gx, 5.82, gz, 9, 0.16, 0.7, RS_D, ry);
      const tex = banner(1024, 180, '#f6f1e4', RS_D, [{ text: 'नाना राव पार्क  ·  NANA RAO PARK', size: 78, color: '#7a2a1c', y: 118 }]);
      for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.05), bannerMat(tex, NIGHT ? 0.4 : 0.04)); m.position.set(gx + f.uz * 0.22 * s, 5.1, gz - f.ux * 0.22 * s); m.rotation.y = Math.atan2(f.uz * s, -f.ux * s); this.group.add(m); }
      // the way in from the lane; the ticket window inside the gate
      const lane = map.roads.flatMap((r) => r.pts).reduce((b, p) => (Math.hypot(p[0] - gx, p[1] - gz) < Math.hypot(b[0] - gx, b[1] - gz) ? p : b), [gx + 1e4, gz] as P2);
      if (Math.hypot(lane[0] - gx, lane[1] - gz) < 40) k.walk([lane, [gx, gz]], 6, '#b9b5ab');
      box(GU + 7, 1.4, V0 + 4, 3, 2.8, 2.6, '#e3d36a'); box(GU + 7, 2.9, V0 + 4, 3.5, 0.2, 3.1, '#2f8a4e'); box(GU + 5.47, 1.6, V0 + 4, 0.06, 0.8, 1.2, '#22292e');
      const tk = banner(512, 256, '#f2c41c', '#1c1c1c', [{ text: 'टिकट घर', size: 92, color: '#1c1c1c', y: 104 }, { text: 'टिकट ₹10', size: 78, color: '#b0261e', y: 210 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), bannerMat(tk, 0.05)); const [tx, tz] = P(GU + 5.46, V0 + 4); m.position.set(tx, 2.35, tz); m.rotation.y = Math.atan2(-f.ux, -f.uz); this.group.add(m);
      const [kx, kz] = P(GU + 7, V0 + 4); k.solid.push([kx, kz, 1.9, 2.8]); }
    // ---- bands of colour painted round the trunks of the trees by the walks
    let n = 0;
    for (const t of map.furniture) {
      if (t.src !== 'nana_rao_park') continue;
      const u = (t.p[0] - f.ox) * f.ux + (t.p[1] - f.oz) * f.uz, v = (t.p[0] - f.ox) * f.uz - (t.p[1] - f.oz) * f.ux;
      if (WALKS.every((w) => lineDist(u, v, w) > 9)) continue;
      for (let i = 0; i < 3; i++) g.cyl(t.p[0], 0.5 + i * 0.36, t.p[1], 0.42, 0.34, KERB[(n + i) % KERB.length], 9);
      n++;
    }
    k.finish();
  }

  /** a black post with a lantern */
  private lantern(x: number, z: number): void {
    const k = this.k, g = k.geo;
    g.cyl(x, 0, z, 0.14, 0.5, '#1c1e20', 8, 0.08).cyl(x, 0.5, z, 0.05, 2.9, '#1c1e20', 6).box(x, 3.62, z, 0.36, 0.5, 0.36, NIGHT ? '#fff0c4' : '#e9e6da').box(x, 3.92, z, 0.5, 0.08, 0.5, '#1c1e20').cyl(x, 3.96, z, 0.2, 0.22, '#1c1e20', 4, 0.02);
    if (NIGHT) k.bulbs.add(x, 3.62, z, '#ffe2a8', -1, 5);
    k.solid.push([x, z, 0.2, 3.8]);
  }
}
