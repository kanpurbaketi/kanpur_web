import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Chandra Shekhar Azad Park (the fifty-seventh of Kanpur's places built from references, 2026-12-30), the
 neighbourhood park of Azad Nagar, near the zoo. OpenStreetMap has the park's outline, a block of about
 0.8 hectares with a lane along three sides and the main road along the fourth, and nothing inside it; the
 gate's place on the main road and the arrangement inside are my own. The look is from frames of one visitor's
 video (YouTube id S_xyGpmrqls):

   the bust       Azad in white on a stepped pedestal of red granite with green plaques, under a flat canopy
                  on cream pillars with orange beams, on a round of blue tiles
   the walks      pink patterned paving between yellow and red kerbs, clipped hedges, black lamp posts
   the garden     a cream and orange pergola over the walk, a children's ground with a slide and swings,
                  lawns with a ring of small shrubs, bougainvillea, benches and old trees
*/

const AREA = 'kanpur_grid_n2_w1';
const O: P2 = [71.9, -75.4], U: P2 = [0.605, -0.796], N: P2 = [0.796, 0.605];        // u down the park to the main road, v across it
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const BU = -22, LOOP: P2[] = [[-44, -16], [40, -16], [40, 16], [-44, 16], [-44, -16]];
let RING: P2[] = [];

/** before the city is built: anything the map has inside the park taken out, its own trees planted clear of the walks */
export function prepareAzadPark(map: MapData): void {
  RING = [];
  if (map.area !== AREA) return;
  const park = map.parks.find((p) => (p.name ?? '').startsWith('Chandra Shekhar Azad'));
  if (!park || park.pts.length < 4) return;
  park.kind = 'woods';
  const cx = park.pts.reduce((s, p) => s + p[0], 0) / park.pts.length, cz = park.pts.reduce((s, p) => s + p[1], 0) / park.pts.length;
  const sc = (f: number): P2[] => park.pts.map((p) => [cx + (p[0] - cx) * f, cz + (p[1] - cz) * f] as P2);
  RING = sc(0.88);
  const zone = sc(0.94), inner = sc(0.8);
  map.buildings = map.buildings.filter((b) => !b.pts.some((p) => pointInPoly(p[0], p[1], zone)));
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], zone));
  let sd = 71; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let u = -50; u < 52; u += 8.5) for (let v = -32; v < 33; v += 8.5) { const tu = u + rnd() * 5, tv = v + rnd() * 5, [x, z] = W(tu, tv);
    if (!pointInPoly(x, z, inner) || Math.abs(Math.abs(tv) - 16) < 3.2 || Math.abs(tv) < 3.4 || Math.abs(tu + 44) < 3 || Math.abs(tu - 40) < 3 || Math.hypot(tu - BU, tv) < 9 || (tu > 18 && tu < 40 && tv > 3 && tv < 16) || rnd() < 0.25) continue;
    map.furniture.push({ t: 'tree', p: [x, z], src: 'azad_park' }); }
  clearQuad(RING[3], RING[0], RING[2], 7);
}

export class AzadPark {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): AzadPark | null { return map.area === AREA && RING.length ? new AzadPark() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), CREAM = '#ead9b4', ORANGE = '#d9772c', GRANITE = '#8a3f38', PAVE = '#c9a29a';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const face = (x: number, y: number, z: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.5 : glow)); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const run = (pts: P2[]): P2[] => pts.map((p) => W(p[0], p[1]));
    mb.polygon(RING, 0.04, C('#5f8f47'));
    // ---- the wall and the gate on the main road
    const a1 = RING[1], a2 = RING[2], el = Math.hypot(a2[0] - a1[0], a2[1] - a1[1]), E: P2 = [(a2[0] - a1[0]) / el, (a2[1] - a1[1]) / el], dG = ((O[0] - a1[0]) * E[0] + (O[1] - a1[1]) * E[1]), G: P2 = [a1[0] + E[0] * dG, a1[1] + E[1] * dG];
    let OUT: P2 = [E[1], -E[0]]; if ((G[0] - O[0]) * OUT[0] + (G[1] - O[1]) * OUT[1] < 0) OUT = [-OUT[0], -OUT[1]];
    const at = (e: number, o: number): P2 => [G[0] + E[0] * e + OUT[0] * o, G[1] + E[1] * e + OUT[1] * o], rye = -Math.atan2(E[1], E[0]), GW = 2.6;
    k.wall([RING[0], RING[1]]); k.wall([RING[1], at(-GW, 0)]); k.wall([at(GW, 0), RING[2]]); k.wall([RING[2], RING[3]]); k.wall([RING[3], RING[0]]);
    mb.polygon([at(-GW, -2), at(GW, -2), at(GW, 7), at(-GW, 7)], 0.06, C(PAVE));
    for (const s of [-1, 1]) { const [x, z] = at(s * GW, 0); g.box(x, 1.6, z, 0.7, 3.2, 0.7, CREAM, rye); g.box(x, 3.3, z, 0.9, 0.2, 0.9, ORANGE, rye); g.sphere(x, 3.65, z, 0.24, '#f4f1ea'); k.solid.push([x, z, 0.55, 3.2]);
      const [lx, lz] = at(s * (GW - 0.3), -1.25); g.box(lx, 1.1, lz, 0.06, 2.0, 2.3, '#2c2f33', rye); }
    { const [x, z] = at(0, 0); g.box(x, 3.85, z, GW * 2 + 0.9, 0.9, 0.2, CREAM, rye);
      const t = banner(1280, 200, '#f3ead2', ORANGE, [{ text: 'चन्द्रशेखर आज़ाद पार्क', size: 96, color: '#8a2a1f', y: 88 }, { text: 'CHANDRA SHEKHAR AZAD PARK · AZAD NAGAR', size: 46, color: '#1f4f2f', y: 162 }]);
      const [ox, oz] = at(0, 0.12), [ix, iz] = at(0, -0.12); face(ox, 3.85, oz, GW * 2 + 0.7, 0.82, t, OUT, 0.08); face(ix, 3.85, iz, GW * 2 + 0.7, 0.82, t, [-OUT[0], -OUT[1]], 0.08); }
    // ---- the walks: pink paving between yellow and red kerbs, hedges, lamps and benches
    const gu = (G[0] - O[0]) * U[0] + (G[1] - O[1]) * U[1], main: P2[] = [[gu - 1, 0], [BU + 5, 0]];
    k.walk(run(main), 3.6, PAVE, 0.07); k.walk(run(LOOP), 2.6, PAVE, 0.07); k.walk(run([[BU - 5, 0], [-44, 0]]), 2.6, PAVE, 0.07);
    for (const s of [-1, 1]) { const kerb = run([[gu - 2, s * 1.9], [BU + 6, s * 1.9]]); mb.slab(kerb, 0.2, 0, 0.2, C(s > 0 ? '#e2b93a' : '#b5372c')); }
    for (const s of [-1, 1]) { k.hedge(run([[42, s * 3.2], [4, s * 3.2]]), 0.9, 0.8); k.hedge(run([[-2, s * 3.2], [BU + 9, s * 3.2]]), 0.9, 0.8); }
    for (const [u, v] of [[46, 2.6], [30, -2.6], [14, 2.6], [-2, -2.6], [-36, 2.2], [-44, -16], [40, -16], [40, 16], [-44, 16], [0, -17.8], [0, 17.8], [-22, -17.8], [-22, 17.8], [20, 17.8]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 4.2); }
    for (const [u, v, r] of [[24, 2.4, 0], [8, -2.4, Math.PI], [-10, 18.2, 0], [12, -18.2, Math.PI], [-30, -18.2, Math.PI], [-32, 18.2, 0], [-12, 8.5, Math.PI], [-12, -8.5, 0]] as [number, number, number][]) { const [x, z] = W(u, v); k.bench(x, z, ry + r); }
    // ---- the bust: Azad in white on red granite with green plaques, under a flat canopy on cream pillars, on a round of blue tiles
    { const [x, z] = W(BU, 0); mb.disc(x, z, 6.2, 0.08, C('#d9d4c6'), 40); mb.disc(x, z, 5.2, 0.1, C('#3f8fc4'), 40); mb.disc(x, z, 3.9, 0.12, C('#e7edf0'), 36);
      box(BU, 0.3, 0, 4.6, 0.36, 3.4, '#c9c2b2'); box(BU, 1.38, 0, 3.8, 1.8, 2.6, GRANITE); box(BU, 2.4, 0, 3.0, 0.3, 2.1, '#e3d6b4'); box(BU, 2.8, 0, 1.8, 0.5, 1.3, '#efe6cc');
      const pc = document.createElement('canvas'); pc.width = 512; pc.height = 256; const c = pc.getContext('2d')!; c.fillStyle = GRANITE; c.fillRect(0, 0, 512, 256);
      for (const [px, pw] of [[26, 110], [180, 152], [376, 110]] as P2[]) { c.fillStyle = '#1f5a3c'; c.beginPath(); c.moveTo(px, 236); c.lineTo(px, 70); c.quadraticCurveTo(px + pw / 2, 20, px + pw, 70); c.lineTo(px + pw, 236); c.closePath(); c.fill(); c.fillStyle = '#d7e6d2'; for (let i = 0; i < 9; i++) c.fillRect(px + 14, 84 + i * 16, pw - 28 - (i % 3) * 10, 5); }
      const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; const [fx, fz] = W(BU + 1.92, 0); face(fx, 1.38, fz, 2.5, 1.7, pt, [U[0], U[1]], 0.07);
      const [bx, bz] = W(BU, 0); g.sphere(bx, 3.5, bz, 0.5, '#f6f5f0', 0.75, 1, 1.25); g.cyl(bx, 3.9, bz, 0.12, 0.2, '#f6f5f0', 8); g.sphere(bx, 4.3, bz, 0.26, '#f6f5f0', 1, 1.1, 1); box(BU + 0.24, 4.24, 0, 0.04, 0.05, 0.26, '#3a3230'); k.solid.push([bx, bz, 2.6, 3]);
      for (const su of [-1, 1]) for (const sv of [-1, 1]) { const [px, pz] = W(BU + su * 2.9, sv * 2.4); g.box(px, 2.6, pz, 0.36, 5.2, 0.36, CREAM, ry); k.solid.push([px, pz, 0.3, 5]); }
      for (const sv of [-1, 1]) box(BU, 5.3, sv * 2.4, 6.8, 0.36, 0.4, ORANGE); for (const su of [-1, 1]) box(BU + su * 2.9, 5.3, 0, 0.4, 0.36, 5.6, ORANGE); box(BU, 5.6, 0, 7.2, 0.2, 6.0, '#f1ead6');
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3, [sx, sz] = W(BU + Math.cos(a) * 7.4, Math.sin(a) * 7.4); if (Math.abs(Math.sin(a) * 7.4) > 2.4) k.shrub(sx, sz, i % 2 === 0 ? '#d8437a' : '#f1c232', 0.7); }
      if (NIGHT) k.bulbs.add(bx, 5, bz, '#ffe9bf', -1, 10); }
    // ---- the pergola over the walk: cream pillars, orange beams
    { for (let u = 8; u <= 20; u += 4) for (const v of [-17.6, -14.4]) { const [px, pz] = W(u, v); g.box(px, 1.5, pz, 0.3, 3.0, 0.3, CREAM, ry); } for (const v of [-17.6, -14.4]) box(14, 3.1, v, 13.2, 0.22, 0.28, ORANGE); for (let u = 7.6; u <= 20.5; u += 1.1) box(u, 3.3, -16, 0.14, 0.16, 4.6, CREAM); }
    // ---- the children's ground: sand, a slide and swings
    { mb.polygon(run([[20, 4.4], [38, 4.4], [38, 14.4], [20, 14.4]]), 0.07, C('#d2bf95'));
      const [tx, tz] = W(24, 9.5); for (const [du, dv] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]] as P2[]) { const [px, pz] = W(24 + du, 9.5 + dv); g.cyl(px, 0, pz, 0.05, 2.9, '#2f6fb5', 6); } box(24, 2.0, 9.5, 1.4, 0.1, 1.2, '#e2b93a'); box(24, 3.0, 9.5, 1.5, 0.1, 1.3, '#c2261e');
      const [sx, sz] = W(28.6, 9.5); k.rod([tx, 2.0, tz], [sx, 0.25, sz], '#e3e6e8', 0.34); const [lx, lz] = W(22.2, 9.5); k.rod([tx, 2.0, tz], [lx, 0.1, lz], '#2f6fb5', 0.06);
      const a = W(31, 7), b = W(36, 7), a2p = W(31, 12), b2p = W(36, 12); for (const [p, q] of [[a, b], [a2p, b2p]] as [P2, P2][]) { k.rod([p[0], 2.4, p[1]], [q[0], 2.4, q[1]], '#c2261e', 0.05); for (const e of [p, q]) g.cyl(e[0], 0, e[1], 0.05, 2.4, '#c2261e', 6);
        for (const f of [0.3, 0.7]) { const x = p[0] + (q[0] - p[0]) * f, z = p[1] + (q[1] - p[1]) * f; k.rod([x, 2.4, z], [x, 0.55, z], '#55504a', 0.015); g.box(x, 0.52, z, 0.5, 0.05, 0.22, '#2c2f33', ry); } } }
    // ---- lawns: a ring of small shrubs, bougainvillea along the wall side
    { for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, [x, z] = W(-8 + Math.cos(a) * 4.5, 9.5 + Math.sin(a) * 3.4); k.shrub(x, z, '#e9e4d2', 0.45); } const [cx2, cz2] = W(-8, 9.5); k.shrub(cx2, cz2, '#c2261e', 0.9);
      for (const [u, v] of [[-34, -8], [-30, 9], [4, -9], [30, -8], [44, -10], [44, 10], [-46, -8], [-46, 8]] as P2[]) { const [x, z] = W(u, v); k.shrub(x, z, '#c93c9c', 1.0); } }
    k.finish();
  }
}
