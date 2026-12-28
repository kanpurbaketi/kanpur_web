import * as THREE from 'three';
import { walkAlong } from './city';
import { banner, bannerMat, rnd } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, PAVE, RED, RED_D, V, WHITE, lineDist, smooth } from './parkKit';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Tulsi Upvan (the third of Kanpur's places built from references, 2026-12-28): the park on the left of the park road that
 stage 1 walks down, east of it. From frames of visitors' videos (YouTube: "kanpur motijheel tulshi upwan park", "Tulasi
 Upvan Motijheel Kanpur | Kanpur Best Place", "Musical Fountain Park | Tulsi Upvan, Motijheel") and OpenStreetMap's outline
 (nothing inside it but one service path, so the arrangement within is my own):

   the channel     brown-green water winding down the park between kerbs painted blue, widening to a pond at its south
                   end; two footbridges with yellow and blue rails where the cross walks pass over it
   the walks       grey paving between clipped hedges, globe lamps and solar lamps, rows of royal palms, flowering shrubs
   the shelter     a round roof like a mushroom on one post, a brick-paved floor, a red seat under it
   the fountain    the musical fountain's basin with its rows of jets (coloured and dancing at night, low and white by
                   day), steps of seating facing it, the show's white control block behind, green boards pointing to it
   the statue      Goswami Tulsidas seated, on a round plaza on the main walk (the park is named for him; the statue is
                   not in the frames I had, so its look is my own)
   the gate        on the north side, off the main road: iron bars between pillars, a cabin, the park's board
*/

const GATE: P2 = [79, 16.2];
const PLAZA: P2 = [75, 64];
const CHANNEL: P2[] = [[6, 62], [28, 86], [20, 120], [46, 150], [32, 186], [56, 216], [44, 250], [60, 276]];
const POND_R = 15;
const BRIDGE_Z = [135, 232];
const SHELTER: P2 = [8, 198];
const BASIN: [number, number, number, number] = [104, 180, 5.5, 12];        // centre, half sizes (x, z)
const BLOCK: P2 = [106, 140];
const MAIN: P2[] = [GATE, [79, 48], PLAZA, [73, 100], [77, 150], [77, 215], [84, 262], [82, 296], [56, 312], [0, 310], [-9, 280], [-8, 180], [-9, 100], [-6, 46], [28, 34], [72, 31]];

/** the channel's middle line, its half width at each point (widening to the pond at the south end) */
function channel(): { mid: P2[]; half: number[] } {
  const mid = smooth(CHANNEL, 10), n = mid.length;
  const half = mid.map((_, i) => { const t = Math.max(0, (i - (n - 14)) / 13); return 3.2 + (POND_R - 3.2) * Math.sin(t * Math.PI / 2) ** 1.5; });
  return { mid, half };
}
/** the water: the channel cut in three by the two bridges (a land gap under each), as rings */
function waters(): { rings: P2[][]; bridges: { p: P2; dir: P2 }[] } {
  const { mid, half } = channel(), n = mid.length;
  const side = (i: number, s: number): P2 => {
    const a = mid[Math.max(0, i - 1)], b = mid[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [mid[i][0] + s * half[i] * (b[1] - a[1]) / L, mid[i][1] - s * half[i] * (b[0] - a[0]) / L];
  };
  const cuts = BRIDGE_Z.map((z) => { let k = 0; mid.forEach((p, i) => { if (Math.abs(p[1] - z) < Math.abs(mid[k][1] - z)) k = i; }); return k; });
  const bridges = cuts.map((k) => { const a = mid[k - 1], b = mid[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { p: mid[k], dir: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] as P2 }; });
  const rings: P2[][] = [];
  let from = 0;
  for (const to of [...cuts.map((k) => k - 1), n - 1]) {
    const idx: number[] = []; for (let i = from; i <= to; i++) idx.push(i);
    const ring = [...idx.map((i) => side(i, 1)), ...idx.reverse().map((i) => side(i, -1))];
    if (to === n - 1) {                         // the pond's round end
      const [ex, ez] = mid[n - 1], a0 = Math.atan2(side(n - 1, 1)[0] - ex, side(n - 1, 1)[1] - ez), cap: P2[] = [];
      for (let k = 1; k < 10; k++) { const a = a0 - (k / 10) * Math.PI; cap.push([ex + Math.sin(a) * POND_R, ez + Math.cos(a) * POND_R]); }
      ring.splice(idx.length, 0, ...cap);
    }
    rings.push(ring);
    from = to + 3;
  }
  return { rings, bridges };
}
const park = (map: MapData): { pts: P2[]; name: string; kind: string } | undefined => map.area === 'moti_jheel' ? map.parks.find((p) => p.name === 'Tulsi Upvan') : undefined;
const crossWalks = (): P2[][] => waters().bridges.map(({ p }) => [[-8, p[1]], [p[0] - 8, p[1]], p, [p[0] + 8, p[1]], [77, p[1]]] as P2[]);

/** before the city is built: the channel joins the map's water, the map's path through the park goes, the trees are planted here */
export function prepareTulsiUpvan(map: MapData): void {
  const g = park(map);
  if (!g) return;
  const { rings } = waters(), { mid, half } = channel();
  for (const pts of rings) map.water.push({ pts, name: 'Tulsi Upvan' });
  map.roads = map.roads.filter((r) => r.pts.filter(([x, z]) => pointInPoly(x, z, g.pts)).length < r.pts.length * 0.6);
  g.kind = 'woods';
  map.furniture = map.furniture.filter((f) => !(f.t === 'tree' && pointInPoly(f.p[0], f.p[1], g.pts)));
  const walks = [MAIN, ...crossWalks()];
  for (let x = -24; x < 124; x += 8) for (let z = 16; z < 336; z += 8) {
    const px = x + rnd(x * 1.3 + z * 0.7) * 5, pz = z + rnd(x * 0.4 - z * 1.9) * 5;
    if (rnd(px * 2.3 + pz) > 0.62 || !pointInPoly(px, pz, g.pts) || px < -17) continue;
    if (walks.some((w) => lineDist(px, pz, w) < 4.2) || lineDist(px, pz, [...MAIN.slice(-1), MAIN[0]]) < 4.2) continue;
    let near = false; mid.forEach((p, i) => { if (Math.hypot(px - p[0], pz - p[1]) < half[i] + 5.5) near = true; });
    if (near || Math.hypot(px - PLAZA[0], pz - PLAZA[1]) < 10 || Math.hypot(px - SHELTER[0], pz - SHELTER[1]) < 6 || Math.hypot(px - GATE[0], pz - GATE[1]) < 10) continue;
    if (px > BASIN[0] - 22 && pz > BLOCK[1] - 10 && pz < BASIN[1] + BASIN[3] + 6) continue;        // the fountain, its seats, the block
    map.furniture.push({ t: 'tree', p: [px, pz], src: 'tulsi_upvan' });
  }
}

interface Jet { m: THREE.Mesh; h: number; ph: number }

export class TulsiUpvan {
  readonly group: THREE.Group;
  private k = new ParkKit();
  private jets: Jet[] = [];

  static make(map: MapData): TulsiUpvan | null {
    const g = park(map);
    return g ? new TulsiUpvan(g.pts) : null;
  }

  private constructor(ring: P2[]) {
    this.group = this.k.group;
    this.walks();
    this.water();
    this.statue();
    this.shelter();
    this.fountain();
    this.gate();
    this.boundary(ring);
    this.k.finish();
  }

  private walks(): void {
    const k = this.k, loop = [...MAIN, MAIN[0]];
    k.walk(smooth(loop.slice(0, 3), 2), 5); k.walk(smooth(loop.slice(2), 6), 3.4);
    k.mb.disc(PLAZA[0], PLAZA[1], 8, 0.066, C(PAVE), 28);
    for (const w of crossWalks()) k.walk(w, 3.0);
    // hedges down both sides of the main walk from the gate, and along the east walk; lamps in turn
    for (const s of [-1, 1]) k.hedge([[GATE[0] + s * 3.4, 22], [GATE[0] + s * 3.4, 50]]);
    const east = smooth(MAIN.slice(3, 8), 6);
    let n = 0;
    walkAlong(east, 11, (x, z, dx, dz) => { const s = n++ % 2 ? 1 : -1; if (s > 0) k.lamp(x + dz * 2.4, z - dx * 2.4); else k.solarLamp(x - dz * 2.6, z + dx * 2.6, Math.atan2(dz, -dx)); }, 3);
    walkAlong(smooth(MAIN.slice(8), 6), 14, (x, z, dx, dz) => { const i = n++; if (i % 3 === 0) k.bench(x + dz * 2.4, z - dx * 2.4, Math.atan2(dx, dz)); else k.lamp(x - dz * 2.4, z + dx * 2.4); }, 5);
    for (let z = 24; z < 50; z += 8.5) { k.lamp(GATE[0] - 4.6, z); k.lamp(GATE[0] + 4.6, z + 4); }
    // flowering shrubs here and there on the lawns by the walks
    for (const [x, z, col] of [[52, 96, '#d8437a'], [86, 116, '#e8862a'], [60, 168, '#d8437a'], [20, 60, '#f2c230'], [-2, 150, '#d8437a'], [18, 268, '#e8862a'], [92, 236, '#d8437a'], [36, 300, '#f2c230']] as const) k.shrub(x, z, col);
  }

  /** the channel: blue kerbs, palms along it, the two bridges */
  private water(): void {
    const k = this.k, { rings, bridges } = waters(), { mid, half } = channel();
    for (const r of rings) {
      const ring = [...r, r[0]];
      k.mb.slab(ring, 0.36, -0.5, 0.42, C('#2a8fd0'));
      k.mb.slab(ring, 0.44, 0.42, 0.46, C('#63b4e6'));
      k.rings.push({ ring, h: 0.46, thin: true });
    }
    // royal palms in a row down the west bank, hedges on the east bank where it is narrow
    mid.forEach((p, i) => {
      if (i % 6 !== 3 || i > mid.length - 12 || bridges.some((b) => Math.hypot(p[0] - b.p[0], p[1] - b.p[1]) < 7)) return;
      const a = mid[i - 1], b = mid[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
      k.palm(p[0] + nx * (half[i] + 2.6), p[1] + nz * (half[i] + 2.6));
      if (i % 12 === 3) k.palm(p[0] - nx * (half[i] + 2.8), p[1] - nz * (half[i] + 2.8));
    });
    const [ex, ez] = mid[mid.length - 1];
    for (let i = 0; i < 9; i++) { const a = 0.4 + (i / 9) * Math.PI * 1.7; if (i % 3 === 1) k.bench(ex + Math.sin(a) * (POND_R + 4), ez + Math.cos(a) * (POND_R + 4), a + Math.PI / 2 + Math.PI / 2); else k.palm(ex + Math.sin(a) * (POND_R + 3.4), ez + Math.cos(a) * (POND_R + 3.4)); }
    // the bridges: the walk over a culvert, arched parapets of blue with yellow and blue rails
    for (const { p, dir } of bridges) {
      const [nx, nz] = [dir[1], -dir[0]], ry = Math.atan2(nx, nz), W = 3.4, L = 9;
      k.mb.ribbon([[p[0] - nx * L / 2, p[1] - nz * L / 2], [p[0] + nx * L / 2, p[1] + nz * L / 2]], W, 0.09, C('#c9c3b6'));
      for (const s of [-1, 1]) {
        const ox = p[0] + dir[0] * s * (W / 2 + 0.1), oz = p[1] + dir[1] * s * (W / 2 + 0.1);
        for (let i = -4; i <= 4; i++) {            // the parapet, higher at the middle: an arch
          const u = i / 4, h = 0.35 + Math.cos(u * 1.4) * 0.45;
          k.geo.box(ox + nx * u * L / 2, h / 2, oz + nz * u * L / 2, 0.3, h, L / 8 + 0.05, '#2a8fd0', ry);
        }
        const rail: P2[] = []; for (let i = -4; i <= 4; i++) rail.push([ox + nx * (i / 4) * L / 2, oz + nz * (i / 4) * L / 2]);
        for (let i = 0; i < rail.length; i++) { const u = (i - 4) / 4, h = 0.35 + Math.cos(u * 1.4) * 0.45; k.geo.cyl(rail[i][0], h, rail[i][1], 0.035, 0.7, i % 2 ? '#e9c420' : '#2a5ea8', 5); if (i) { const v = (i - 5) / 4, h0 = 0.35 + Math.cos(v * 1.4) * 0.45; k.rod([rail[i - 1][0], h0 + 0.7, rail[i - 1][1]], [rail[i][0], h + 0.7, rail[i][1]], '#e9c420', 0.03); k.rod([rail[i - 1][0], h0 + 0.38, rail[i - 1][1]], [rail[i][0], h + 0.38, rail[i][1]], '#2a5ea8', 0.022); } }
        k.rings.push({ ring: rail, h: 1.3, thin: true });
        k.geo.box(ox, -0.1, oz, 0.34, 0.5, 2.2, '#1c2329', ry);                                       // the culvert's mouth
      }
    }
  }

  /** Goswami Tulsidas, seated with his book, on a round plinth in the plaza (my own figure: not in the frames) */
  private statue(): void {
    const g = this.k.geo, [x, z] = PLAZA, BR = '#8a6a3a', BR_D = '#6f5430';
    g.cyl(x, 0, z, 2.6, 0.4, RED, 20).cyl(x, 0.4, z, 2.0, 0.5, RED_D, 20).cyl(x, 0.9, z, 1.3, 1.3, WHITE, 16).cyl(x, 2.2, z, 1.5, 0.14, RED_D, 16);
    const y = 2.34;
    g.sphere(x, y + 0.28, z - 0.15, 0.78, BR, 1.15, 0.42, 0.95);                       // crossed legs
    g.cyl(x, y + 0.3, z, 0.4, 0.85, BR, 10, 0.34).sphere(x, y + 1.18, z, 0.4, BR, 1.05, 0.5, 0.8);
    g.cyl(x, y + 1.25, z, 0.1, 0.16, BR, 6).sphere(x, y + 1.56, z, 0.22, BR, 0.95, 1.08, 0.95).sphere(x, y + 1.72, z + 0.06, 0.1, BR_D);   // head, the top-knot
    g.sphere(x, y + 1.42, z - 0.16, 0.14, BR_D, 1, 1.5, 0.7);                           // the beard
    for (const s of [-1, 1]) g.rod(V(x + s * 0.4, y + 1.1, z), V(x + s * 0.3, y + 0.62, z - 0.34), 0.085, BR, 5);
    g.box(x, y + 0.6, z - 0.42, 0.55, 0.05, 0.36, BR_D);                                // the book on his lap
    g.box(x, 1.5, z - 1.31, 0.9, 0.5, 0.03, '#22262b');
    this.k.solid.push([x, z, 2.6, 4]);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; this.k.lamp(x + Math.sin(a) * 6.8, z + Math.cos(a) * 6.8, 3.2); }
    for (const a of [Math.PI / 2, -Math.PI / 2]) this.k.bench(x + Math.sin(a) * 6.6, z + Math.cos(a) * 6.6, a);
  }

  /** the shelter: a round roof on one post, like a mushroom; a brick floor; a red seat */
  private shelter(): void {
    const k = this.k, g = k.geo, [x, z] = SHELTER;
    k.mb.disc(x, z, 4.4, 0.066, C('#a8604a'), 22);
    g.cyl(x, 0, z, 0.3, 2.9, '#7a5a3c', 10, 0.22).sphere(x, 2.9, z, 3.4, '#6b4a34', 1, 0.34, 1).cyl(x, 2.75, z, 3.4, 0.12, '#5a3d2a', 22);
    g.box(x + 1.4, 0.24, z + 1.0, 2.0, 0.48, 0.8, '#b5483a', 0.6);
    k.solid.push([x, z, 0.35, 3], [x + 1.4, z + 1.0, 0.9, 0.5]);
  }

  /** the musical fountain: a long basin of jets, steps of seating facing it, the control block, boards pointing to it */
  private fountain(): void {
    const k = this.k, g = k.geo, [cx, cz, hx, hz] = BASIN;
    const rect: P2[] = [[cx - hx, cz - hz], [cx + hx, cz - hz], [cx + hx, cz + hz], [cx - hx, cz + hz], [cx - hx, cz - hz]];
    k.mb.slab(rect, 0.4, 0, 0.6, C('#5a6068'));
    k.mb.polygon(rect.slice(0, 4), 0.42, C('#2f5f78'));
    k.mb.polygon([[cx - hx - 14, cz - hz - 3], [cx + hx + 3, cz - hz - 3], [cx + hx + 3, cz + hz + 3], [cx - hx - 14, cz + hz + 3]], 0.064, C(PAVE));
    k.rings.push({ ring: rect, h: 0.6, thin: true });
    k.rail([[cx - hx - 1.6, cz - hz - 1], [cx - hx - 1.6, cz + hz + 1]], 1.0);
    // the seats: four steps facing the basin
    for (let i = 0; i < 4; i++) g.box(cx - hx - 5 - i * 1.5, 0.22 + i * 0.22, cz, 1.5, 0.44 + i * 0.44, hz * 2, i % 2 ? '#bdb7ab' : '#a9a397');
    k.solid.push([cx - hx - 8.6, cz - 6, 2.4, 1.8], [cx - hx - 8.6, cz + 6, 2.4, 1.8], [cx - hx - 8.6, cz, 2.4, 1.8]);
    // the jets: two rows; by day low and white, at night tall, coloured, rising and falling
    const cols = ['#ff3b4a', '#3bff7a', '#4a7bff', '#ffd23b', '#ff4ae0', '#3be6ff'];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) {
      const x = cx - 2 + r * 4, z = cz - hz + 2.4 + i * ((hz * 2 - 4.8) / 8);
      g.cyl(x, 0.42, z, 0.07, 0.2, '#8d9399', 5);
      const col = NIGHT ? cols[(i + r * 3) % cols.length] : '#eef6fa';
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.13, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: NIGHT ? 0.7 : 0.45, depthWrite: false, blending: NIGHT ? THREE.AdditiveBlending : THREE.NormalBlending }));
      m.position.set(x, 0.6, z);
      this.group.add(m);
      this.jets.push({ m, h: NIGHT ? 3.2 + (i % 3) * 1.1 : 1.1, ph: i * 0.7 + r * 1.6 });
      if (NIGHT) k.bulbs.add(x, 0.7, z, col, -1, 3);
    }
    // the show's control block: low, white, air conditioners on its wall
    const [bx, bz] = BLOCK;
    g.box(bx, 1.9, bz, 14, 3.8, 8, '#e9e5dc').box(bx, 3.9, bz, 14.6, 0.2, 8.6, '#cfc9bb').box(bx - 2, 1.2, bz + 4.02, 1.2, 2.4, 0.05, '#5a4630');
    for (const dx of [-5, 1.5, 5]) g.box(bx + dx, 2.7, bz + 4.2, 0.9, 0.6, 0.35, '#d9d9d6').box(bx + dx + 0.1, 1.6, bz + 4.03, 1.4, 1.0, 0.04, '#2a3340');
    k.solid.push([bx - 4, bz, 4.2, 4], [bx + 4, bz, 4.2, 4], [bx, bz, 4.2, 4]);
    // green boards on the walk
    const tex = banner(768, 300, '#1f8f3f', '#f4f1e6', [{ text: 'लाइट एण्ड साउण्ड शो', size: 84, color: '#ffffff', y: 86 }, { text: 'LIGHT & SOUND SHOW', size: 66, color: '#ffffff', y: 178 }, { text: 'म्यूज़िकल फाउण्टेन  →', size: 56, color: '#fff6a8', y: 252 }]);
    const mat = bannerMat(tex, NIGHT ? 0.5 : 0.1);
    k.board(72.6, 104, Math.PI / 2, 1.9, 0.75, 2.0, mat);
    k.board(GATE[0] + 6, 30, 0, 1.9, 0.75, 2.0, mat);
  }

  /** the gate on the north side: iron bars between cream pillars, open; a cabin; the park's board over it */
  private gate(): void {
    const k = this.k, g = k.geo, [x, z] = GATE, H = 3.6;
    for (const s of [-1, 1]) {
      g.box(x + s * 3.2, H / 2, z, 0.9, H, 0.9, '#e6dfcf').box(x + s * 3.2, H + 0.1, z, 1.1, 0.2, 1.1, RED_D).sphere(x + s * 3.2, H + 0.45, z, 0.26, NIGHT ? '#fff4d0' : '#f1eee2');
      if (NIGHT) k.bulbs.add(x + s * 3.2, H + 0.45, z, '#fff0c0', -1, 6);
      k.solid.push([x + s * 3.2, z, 0.55, H]);
      // each leaf swung open inward
      for (let i = 0; i < 9; i++) g.cyl(x + s * 2.75, 0.1, z + 0.3 + i * 0.3, 0.02, 2.5, '#2c3530', 4);
      for (const y of [0.2, 1.4, 2.55]) g.box(x + s * 2.75, y, z + 1.5, 0.05, 0.06, 2.6, '#2c3530');
    }
    g.box(x, H + 1.0, z, 7.4, 0.12, 0.12, '#2c3530');
    const tex = banner(1024, 230, '#1f6f3a', '#f4f1e6', [{ text: 'तुलसी उपवन', size: 112, color: '#ffffff', y: 86 }, { text: 'TULSI UPVAN  ·  नगर निगम कानपुर', size: 54, color: '#fff6a8', y: 180 }]);
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.3), bannerMat(tex, NIGHT ? 0.6 : 0.1)); m.position.set(x, H + 0.95, z - s * 0.08); m.rotation.y = s > 0 ? Math.PI : 0; this.group.add(m); }
    for (const s of [-1, 1]) g.cyl(x + s * 3.2, H + 0.2, z, 0.04, 1.4, '#2c3530', 5);
    g.box(x - 6.6, 1.25, z + 2.6, 2.6, 2.5, 2.6, '#d9cdb4').box(x - 6.6, 2.58, z + 2.6, 3.1, 0.16, 3.1, RED_D).box(x - 5.28, 1.5, z + 2.6, 0.05, 0.8, 1.2, '#22262b');
    k.solid.push([x - 6.6, z + 2.6, 1.7, 2.6]);
    k.walk([[x, z - 6], [x, z + 1]], 6);
  }

  /** the park's own wall: north (but the gate), east and south (the park road's wall is the west) */
  private boundary(ring: P2[]): void {
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      if (a[0] < -15 && b[0] < -15) continue;                                             // the west side: the park road's wall
      const north = Math.abs(a[1] - GATE[1]) < 5 && Math.abs(b[1] - GATE[1]) < 5 && (a[0] - GATE[0]) * (b[0] - GATE[0]) < 0;
      if (!north) { this.k.wall([a, b]); continue; }
      const zAt = (x: number): number => a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
      const e: P2 = [GATE[0] + 3.7, zAt(GATE[0] + 3.7)], w: P2 = [GATE[0] - 3.7, zAt(GATE[0] - 3.7)];
      this.k.wall(a[0] > b[0] ? [a, e] : [a, w]); this.k.wall(a[0] > b[0] ? [w, b] : [e, b]);
    }
  }

  /** the fountain plays (t: seconds) */
  update(t: number): void {
    for (const j of this.jets) j.m.scale.y = j.h * (NIGHT ? 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + j.ph)) : 0.8 + 0.2 * Math.sin(t * 3 + j.ph));
  }
}
