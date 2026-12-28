import * as THREE from 'three';
import { walkAlong } from './city';
import { Bulbs, BULB, FEST, Geo, banner, bannerMat, litMat, rnd } from './geo';
import { makeGroundMaterial } from './ground';
import { MeshBuilder } from './meshBuilder';
import { NIGHT } from './night';
import type { SolidRing, Solid } from './solid';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Japani Garden (the second of Kanpur's places built from references, 2026-12-28): the garden on the right of the park road
 that stage 1 walks down, north of the mela's ground. From frames of visitors' videos (YouTube: "Japani garden kanpur full
 tour & ticket price", "Motijheel Japani Garden Kanpur | Hidden Beauty of Kanpur", "Exploring the Serene Beauty of the
 Japanese Garden in Kanpur", "Japanese Garden Kanpur | Magical Ride Toy Train Boating") and OpenStreetMap's outline of it
 (which has nothing inside, so where each thing stands within the outline is my own arrangement):

   the pond        green water in a wall of red stone blocks with a steel rail, pedal boats on it, a paved plaza round it
   the rides       a toy train on a round track, aeroplanes going round on arms, cars on a turning drum, a pool with two
                   clear rollers, an inflatable slide, a row of panda carts, a small red family bus, the ticket counter
   the children's  a play unit with a red mushroom roof and slides, swings, an elephant whose trunk is a slide, open-air
   ground          gym pieces
   the rest        the gate on the north side, a café hut, lawns under big trees, clipped hedges, globe lamps, benches

 The ticket counter's operator is a made-up name. Nobody rides: scenery.
*/

const RED = '#a9543f', RED_D = '#8f4233', PAVE = '#b3aea3', STEEL = '#b9bfc4', GREEN = '#2f5d3a', WHITE = '#efeae0';
const C = (h: string): THREE.Color => new THREE.Color(h);
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// where things stand (metres, the map's; z grows south)
const GATE: P2 = [-96, 19.6];
const POND: [number, number, number, number] = [-128, 132, 30, 21];       // centre, half sizes
const TRAIN: P2 = [-70, 92], PLANES: P2 = [-68, 132], DRUM: P2 = [-70, 166], POOL: P2 = [-72, 198], SLIDE: P2 = [-112, 196];
const COUNTER: P2 = [-86, 58], CAFE: P2 = [-122, 56], BUS: P2 = [-90, 84], PANDAS: P2 = [-104, 78];
const PLAY: P2 = [-172, 122], SWINGS: P2 = [-176, 150], ELEPHANT: P2 = [-166, 176], GYM: P2 = [-148, 196];
const KEEP: [number, number, number][] = [
  [GATE[0], GATE[1] + 8, 10], [GATE[0], 50, 9], [TRAIN[0], TRAIN[1], 14], [PLANES[0], PLANES[1], 12], [DRUM[0], DRUM[1], 10], [POOL[0], POOL[1], 10], [SLIDE[0], SLIDE[1], 9],
  [COUNTER[0], COUNTER[1], 6], [CAFE[0], CAFE[1], 8], [BUS[0], BUS[1], 6], [PANDAS[0], PANDAS[1], 7], [PLAY[0], PLAY[1], 9], [SWINGS[0], SWINGS[1], 7], [ELEPHANT[0], ELEPHANT[1], 6], [GYM[0], GYM[1], 8],
];

const pondRing = (grow = 0): P2[] => {
  const [cx, cz, a, b] = POND, out: P2[] = [];
  for (let i = 0; i < 28; i++) {            // a rounded rectangle (a superellipse)
    const t = (i / 28) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    out.push([cx + Math.sign(c) * Math.abs(c) ** 0.5 * (a + grow), cz + Math.sign(s) * Math.abs(s) ** 0.5 * (b + grow)]);
  }
  return out;
};
const garden = (map: MapData): { pts: P2[]; name: string; kind: string } | undefined => map.area === 'moti_jheel' ? map.parks.find((p) => p.name === 'Japani Garden') : undefined;

/** before the city is built (after the stage-1 route has stepped the garden's edge round the mela): its pond joins the
 *  map's water, and its trees are planted here, off the plaza, the rides and the children's ground */
export function prepareJapaniGarden(map: MapData): void {
  const g = garden(map);
  if (!g) return;
  map.water.push({ pts: pondRing(), name: 'Japani Garden' });
  g.kind = 'woods';
  map.furniture = map.furniture.filter((f) => !(f.t === 'tree' && pointInPoly(f.p[0], f.p[1], g.pts)));
  const plaza = pondRing(9.5);
  for (let x = -200; x < -40; x += 8) for (let z = 16; z < 268; z += 8) {
    const px = x + rnd(x * 1.3 + z * 0.7) * 5, pz = z + rnd(x * 0.4 - z * 1.9) * 5;
    if (rnd(px * 2.3 + pz) > 0.6 || !pointInPoly(px, pz, g.pts) || pointInPoly(px, pz, plaza)) continue;
    if (px > -56 || Math.abs(px - GATE[0]) < 5 && pz < POND[1]) continue;                       // the park road's wall; the main walk
    if (px > PLAY[0] - 13 && px < PLAY[0] + 13 && pz > PLAY[1] - 10 && pz < ELEPHANT[1] + 9) continue;     // the children's ground
    if (KEEP.some(([cx, cz, r]) => Math.hypot(px - cx, pz - cz) < r)) continue;
    map.furniture.push({ t: 'tree', p: [px, pz], src: 'japani_garden' });
  }
}

interface Spin { g: THREE.Object3D; w: number; bob?: number; kids?: THREE.Object3D[] }
interface Boat { g: THREE.Group; rx: number; rz: number; w: number; a0: number }

export class JapaniGarden {
  readonly group = new THREE.Group();
  private mb = new MeshBuilder();
  private geo = new Geo();
  private bulbs = new Bulbs();
  private solid: Solid[] = [];
  private rings: SolidRing[] = [];
  private spins: Spin[] = [];
  private boats: Boat[] = [];
  private train: THREE.Group[] = [];
  private mat = litMat({ roughness: 0.6, metalness: 0.05 });

  static make(map: MapData): JapaniGarden | null {
    const g = garden(map);
    return g ? new JapaniGarden(g.pts) : null;
  }

  private constructor(ring: P2[]) {
    this.walks();
    this.pond();
    this.boundary(ring);
    this.gate();
    this.toyTrain();
    this.planes();
    this.drum();
    this.pool();
    this.slide();
    this.counter();
    this.cafe();
    this.bus();
    this.pandas();
    this.playUnit();
    this.swings();
    this.elephant();
    this.gym();
    const ground = new THREE.Mesh(this.mb.build(), makeGroundMaterial());
    ground.receiveShadow = true;
    const things = new THREE.Mesh(this.geo.build(), litMat({ roughness: 0.8, metalness: 0.04 }));
    things.castShadow = things.receiveShadow = true;
    things.userData.solid = this.solid;
    things.userData.solidRings = this.rings;
    this.group.add(ground, things, this.bulbs.object(0.9));
  }

  /** a part that moves: its own mesh in a group */
  private part(build: (g: Geo) => void, x = 0, y = 0, z = 0): THREE.Group {
    const g = new Geo();
    build(g);
    const out = new THREE.Group(), m = new THREE.Mesh(g.build(), this.mat);
    m.castShadow = true;
    out.add(m); out.position.set(x, y, z);
    this.group.add(out);
    return out;
  }
  private lamp(x: number, z: number, h = 3.6): void {
    this.geo.cyl(x, 0, z, 0.1, 0.5, GREEN, 8, 0.07).cyl(x, 0.5, z, 0.05, h - 0.5, GREEN, 6).sphere(x, h + 0.2, z, 0.24, NIGHT ? '#fff4d0' : '#f4f1e6');
    if (NIGHT) this.bulbs.add(x, h + 0.2, z, '#ffe2a8', -1, 5);
    this.solid.push([x, z, 0.12, h]);
  }
  private bench(x: number, z: number, ry: number): void {
    const g = this.geo, c = Math.cos(ry), s = Math.sin(ry);
    for (const u of [-0.75, 0.75]) g.box(x + s * u, 0.25, z + c * u, 0.06, 0.5, 0.5, '#2c3530', ry);
    for (const v of [-0.14, 0, 0.14]) g.box(x + c * v, 0.47, z - s * v, 0.11, 0.035, 1.7, '#8a6238', ry);
    for (const y of [0.68, 0.84]) g.box(x + c * 0.24, y, z - s * 0.24, 0.035, 0.1, 1.7, '#8a6238', ry);
    this.solid.push([x, z, 0.5, 0.9]);
  }
  private hedge(a: P2, b: P2): void {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(b[0] - a[0], b[1] - a[1]);
    this.geo.box((a[0] + b[0]) / 2, 0.45, (a[1] + b[1]) / 2, 0.8, 0.9, L, '#3f7a3d', ry);
    this.rings.push({ ring: [a, b], h: 0.9, thin: true });
  }
  private pole(a: [number, number, number], b: [number, number, number], col: string, r = 0.04, g = this.geo): void { g.rod(V(...a), V(...b), r, col, 5); }
  private rail(pts: P2[], h = 1.0, col = STEEL): void {
    walkAlong(pts, 2.2, (x, z) => this.geo.cyl(x, 0, z, 0.03, h, col, 5), 0.1);
    for (const y of [h * 0.5, h]) for (let i = 0; i < pts.length - 1; i++) this.pole([pts[i][0], y, pts[i][1]], [pts[i + 1][0], y, pts[i + 1][1]], col, 0.024);
    this.rings.push({ ring: pts, h, thin: true });
  }
  private ringOf(cx: number, cz: number, r: number, n = 20): P2[] { const o: P2[] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; o.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r]); } return o; }

  // ------------------------------------------------------------------------------------------------ walks, pond, edge
  private walks(): void {
    const { mb } = this, [px, pz, , pb] = POND;
    mb.polygon(pondRing(9), 0.062, C(PAVE));                                                       // the plaza round the pond
    mb.ribbon([[GATE[0], GATE[1] - 1], [GATE[0], pz - pb - 4]], 7, 0.064, C(PAVE));                // the main walk from the gate
    mb.ribbon([[GATE[0] - 3.6, GATE[1]], [GATE[0] - 3.6, pz - pb - 9]], 0.4, 0.07, C(RED));
    mb.ribbon([[GATE[0] + 3.6, GATE[1]], [GATE[0] + 3.6, pz - pb - 9]], 0.4, 0.07, C(RED));
    mb.ribbon([[px + 36, pz - 42], [-62, pz - 42], [-58, POOL[1] + 8], [SLIDE[0], POOL[1] + 10], [GYM[0], GYM[1] + 9], [-186, 190], [-184, 110], [-150, 72], [CAFE[0] - 4, 66], [GATE[0], 66]], 3.4, 0.063, C(PAVE));   // the round walk
    for (const [x, z, r] of [[TRAIN[0], TRAIN[1], 12.5], [PLANES[0], PLANES[1], 10], [DRUM[0], DRUM[1], 8], [PLAY[0], PLAY[1] + 14, 0]] as const) if (r) mb.disc(x, z, r, 0.061, C('#a9a397'), 26);
    mb.polygon([[PLAY[0] - 12, PLAY[1] - 9], [PLAY[0] + 12, PLAY[1] - 9], [ELEPHANT[0] + 12, ELEPHANT[1] + 8], [PLAY[0] - 12, ELEPHANT[1] + 8]], 0.06, C('#c2b08a'));   // the children's ground: sand
    for (let i = 0; i < 10; i++) { const z = GATE[1] + 8 + i * 9; if (z < pz - pb - 12) { this.lamp(GATE[0] - 4.4, z); this.lamp(GATE[0] + 4.4, z + 4.5); } }
    this.hedge([GATE[0] - 5.2, 28], [GATE[0] - 5.2, 60]); this.hedge([GATE[0] + 5.2, 28], [GATE[0] + 5.2, 50]);
    walkAlong(pondRing(10.5), 15, (x, z, dx, dz) => { if (Math.abs(x - GATE[0]) > 5 || z > pz) this.bench(x, z, Math.atan2(dx, dz) + Math.PI); }, 4);
    walkAlong(pondRing(10.8), 15, (x, z) => this.lamp(x, z), 11.5);
  }

  /** the pond: a wall of red stone blocks, a steel rail, a deck with boats */
  private pond(): void {
    const { mb, geo } = this, edge = [...pondRing(0.4), pondRing(0.4)[0]], [cx, cz, a, b] = POND;
    mb.slab(edge, 0.8, -0.5, 0.5, C(RED));
    walkAlong(edge, 1.3, (x, z, dx, dz) => geo.box(x, 0.5, z, 0.84, 0.035, 0.04, RED_D, Math.atan2(dx, dz) + Math.PI / 2), 0.6);     // the blocks' joints
    const rail = [...pondRing(1.2), pondRing(1.2)[0]];
    this.rail(rail, 1.05);
    geo.box(cx + a - 3, 0.42, cz, 6.5, 0.12, 3.4, '#8a6a48');                                       // the deck
    const boat = (body: string): THREE.Group => this.part((g) => {
      g.box(0, 0.2, 0, 1.4, 0.4, 2.3, body).box(0, 0.36, 0.7, 1.1, 0.3, 0.7, body).box(0, 0.46, -0.35, 1.1, 0.1, 0.9, '#2b2f36').box(0, 0.7, -0.78, 1.1, 0.42, 0.08, '#2b2f36');
      for (const s of [-1, 1]) g.cyl(s * 0.6, 0.5, 0.3, 0.02, 1.1, WHITE, 4).cyl(s * 0.6, 0.5, -0.8, 0.02, 1.1, WHITE, 4);
      g.box(0, 1.62, -0.25, 1.4, 0.05, 1.5, '#f4f1e6');
    });
    for (const [col, rx, rz, w, a0] of [['#e8862a', a * 0.62, b * 0.55, 0.05, 0.3], ['#2f7fd0', a * 0.4, b * 0.6, -0.04, 2.4], ['#e0528a', a * 0.7, b * 0.35, 0.035, 4.6]] as const) this.boats.push({ g: boat(col), rx, rz, w, a0 });
  }

  /** the garden's own wall: a low wall and grille on the north, west and south-west (the park road's wall and the mela's cloth wall are the rest) */
  private boundary(ring: P2[]): void {
    const { mb, geo } = this;
    const n = ring.length, at = (i: number): P2 => ring[((i % n) + n) % n];
    const runs: P2[][] = [];
    for (let i = 0; i < n; i++) {
      const a = at(i), b = at(i + 1);
      if (a[0] > -60 && b[0] > -60 && Math.abs(a[1] - b[1]) > 100) continue;                        // the east side: the park road's wall
      if (Math.abs(a[1] - b[1]) < 0.5 && a[1] > 235 && a[1] < 245) continue;                        // along the mela's cloth wall
      const north = Math.abs(a[1] - GATE[1]) < 4 && Math.abs(b[1] - GATE[1]) < 4 && (a[0] - GATE[0]) * (b[0] - GATE[0]) < 0;
      if (!north) { runs.push([a, b]); continue; }
      const zAt = (x: number): number => a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
      const e: P2 = [GATE[0] + 4.6, zAt(GATE[0] + 4.6)], w: P2 = [GATE[0] - 4.6, zAt(GATE[0] - 4.6)];
      runs.push(a[0] > b[0] ? [a, e] : [a, w], a[0] > b[0] ? [w, b] : [e, b]);
    }
    for (const run of runs) {
      mb.slab(run, 0.3, 0, 0.8, C('#d9cdb4'));
      mb.slab(run, 0.36, 0.8, 0.87, C(RED_D));
      mb.slab(run, 0.05, 1.78, 1.84, C('#2c3530'));
      walkAlong(run, 3.2, (x, z, dx, dz) => { const ry = Math.atan2(dx, dz); geo.box(x, 1.02, z, 0.42, 2.04, 0.42, '#d9cdb4', ry).box(x, 2.1, z, 0.52, 0.12, 0.52, RED_D, ry); }, 0.2);
      walkAlong(run, 0.16, (x, z) => geo.cyl(x, 0.87, z, 0.012, 0.95, '#2c3530', 3), 0.1);
      this.rings.push({ ring: run, h: 1.9, thin: true });
    }
  }

  /** the gate on the north side: two red stone piers, a beam with the garden's name, a ticket window beside it */
  private gate(): void {
    const g = this.geo, [x, z] = GATE, H = 4.6;
    for (const s of [-1, 1]) {
      g.box(x + s * 4.6, H / 2, z, 1.3, H, 1.3, RED).box(x + s * 4.6, 0.3, z, 1.6, 0.6, 1.6, RED_D).box(x + s * 4.6, H + 0.1, z, 1.6, 0.2, 1.6, RED_D).sphere(x + s * 4.6, H + 0.5, z, 0.32, NIGHT ? '#fff4d0' : '#f1eee2');
      if (NIGHT) this.bulbs.add(x + s * 4.6, H + 0.5, z, '#fff0c0', -1, 7);
      this.solid.push([x + s * 4.6, z, 0.75, H]);
    }
    g.box(x, H - 0.2, z, 8.2, 0.5, 0.7, RED_D).box(x, H + 0.95, z, 7.2, 1.5, 0.16, '#14301f');
    const name = banner(1024, 230, '#14301f', '#e6c76a', [{ text: 'जापानी गार्डन', size: 108, color: '#fff3c8', y: 84 }, { text: 'JAPANI GARDEN  ·  MOTI JHEEL', size: 56, color: '#e6c76a', y: 178 }]);
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 1.4), bannerMat(name, NIGHT ? 0.7 : 0.1)); m.position.set(x, H + 0.95, z - s * 0.09); m.rotation.y = s > 0 ? Math.PI : 0; this.group.add(m); }
    // the gate ticket window: a small cabin inside, on the left going in
    g.box(x - 8.2, 1.3, z + 3.2, 3.0, 2.6, 2.6, '#d9cdb4').box(x - 8.2, 2.7, z + 3.2, 3.5, 0.18, 3.1, RED_D).box(x - 6.68, 1.5, z + 3.2, 0.05, 0.8, 1.3, '#22262b');
    this.solid.push([x - 8.2, z + 3.2, 1.9, 2.8]);
    this.mb.ribbon([[x, z - 9], [x, z + 1]], 8, 0.064, C(PAVE));
  }

  // ---------------------------------------------------------------------------------------------------------- the rides
  /** a toy train on a round track: an engine with a face and three open coaches, inside a low rail */
  private toyTrain(): void {
    const { geo: g } = this, [cx, cz] = TRAIN, R = 8.5;
    for (const r of [R - 0.35, R + 0.35]) { const p = this.ringOf(cx, cz, r, 36); for (let i = 0; i < p.length - 1; i++) this.pole([p[i][0], 0.16, p[i][1]], [p[i + 1][0], 0.16, p[i + 1][1]], '#5a5f66', 0.035); }
    for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; g.box(cx + Math.sin(a) * R, 0.09, cz + Math.cos(a) * R, 1.1, 0.07, 0.16, '#6b4a2e', a + Math.PI / 2); }
    this.rail(this.ringOf(cx, cz, R + 2.6, 22).slice(2), 0.9, '#e9c420');
    g.cyl(cx, 0, cz, 1.6, 0.5, '#3f7a3d', 12).sphere(cx, 0.9, cz, 1.3, '#4b8a44', 1, 0.7, 1);
    this.solid.push([cx, cz, 1.6, 1.4]);
    const cols = ['#2f7fd0', '#e9c420', '#3fae5a', '#e0528a'];
    for (let k = 0; k < 4; k++) this.train.push(this.part((p) => {
      p.box(0, 0.42, 0, 1.0, 0.3, 1.9, cols[k]);
      for (const s of [-1, 1]) for (const t of [-0.6, 0.6]) p.cyl(s * 0.42, 0.17, t, 0.17, 0.08, '#22262b', 8).rod(V(s * 0.38, 0.17, t), V(s * 0.5, 0.17, t), 0.17, '#22262b', 8);
      if (k === 0) {            // the engine: a boiler, a funnel, a cab, a smiling face in front
        p.rod(V(0, 0.95, -0.2), V(0, 0.95, 0.95), 0.42, '#e63946', 10).cyl(0, 1.3, 0.55, 0.12, 0.45, '#22262b', 8, 0.17).box(0, 1.15, -0.62, 0.95, 1.2, 0.7, cols[0]).box(0, 1.8, -0.62, 1.1, 0.08, 0.85, '#e9c420');
        p.sphere(0, 0.95, 0.98, 0.36, '#f3d7b5', 1, 1, 0.3).sphere(-0.13, 1.05, 1.08, 0.05, '#22262b').sphere(0.13, 1.05, 1.08, 0.05, '#22262b').box(0, 0.84, 1.09, 0.2, 0.04, 0.02, '#c0392b');
      } else {
        for (const s of [-1, 1]) p.box(s * 0.48, 0.78, 0, 0.05, 0.42, 1.8, cols[k]);
        p.box(0, 0.78, 0.9, 1.0, 0.42, 0.05, cols[k]).box(0, 0.78, -0.9, 1.0, 0.42, 0.05, cols[k]).box(0, 0.66, 0.35, 0.9, 0.06, 0.4, '#f4f1e6').box(0, 0.66, -0.45, 0.9, 0.06, 0.4, '#f4f1e6');
        for (const s of [-1, 1]) for (const t of [-0.85, 0.85]) p.cyl(s * 0.46, 1.0, t, 0.02, 0.85, '#f4f1e6', 4);
        p.box(0, 1.87, 0, 1.1, 0.05, 1.9, FEST[k + 2]);
      }
    }));
  }

  /** aeroplanes on arms round a pillar, rising and falling */
  private planes(): void {
    const [cx, cz] = PLANES, g = this.geo;
    g.cyl(cx, 0, cz, 2.0, 0.5, '#3fae5a', 16).cyl(cx, 0.5, cz, 0.55, 2.6, '#f4f1e6', 10, 0.4);
    this.rail(this.ringOf(cx, cz, 8.2, 20).slice(2), 0.9, '#3a86ff');
    this.solid.push([cx, cz, 2.0, 3]);
    const hub = this.part((p) => { p.cyl(0, 0, 0, 0.75, 0.6, '#e63946', 10).sphere(0, 0.85, 0, 0.6, '#e9c420', 1, 0.7, 1); }, cx, 3.1, cz);
    const kids: THREE.Object3D[] = [];
    const cols = ['#3fae5a', '#e0528a', '#2f7fd0', '#e9c420', '#e63946', '#9b5de5'];
    for (let i = 0; i < 6; i++) {
      const arm = new THREE.Group(); arm.rotation.y = (i / 6) * Math.PI * 2; hub.add(arm);
      const gg = new Geo();
      gg.rod(V(0, 0, 0.5), V(0, 0, 5.2), 0.07, '#8d9399', 5);
      // the plane: a fat body, a nose with a propeller, wings, a tail, a cockpit rim
      gg.rod(V(-0.9, 0.1, 5.6), V(0.9, 0.1, 5.6), 0.5, cols[i], 10).sphere(1.0, 0.1, 5.6, 0.48, '#f4f1e6', 1, 0.95, 0.95).box(1.42, 0.1, 5.6, 0.05, 1.0, 0.12, '#22262b');
      gg.box(0.1, 0.05, 5.6, 0.8, 0.08, 2.8, '#f4f1e6').box(-1.0, 0.55, 5.6, 0.5, 0.7, 0.08, '#f4f1e6').box(-1.0, 0.2, 5.6, 0.4, 0.06, 1.2, '#f4f1e6').box(0.0, 0.62, 5.6, 0.9, 0.12, 0.7, '#22262b');
      const m = new THREE.Mesh(gg.build(), this.mat); m.castShadow = true;
      arm.add(m); kids.push(m);
      if (NIGHT) this.bulbs.add(cx + Math.sin((i / 6) * Math.PI * 2) * 2.2, 0.7, cz + Math.cos((i / 6) * Math.PI * 2) * 2.2, BULB[i % BULB.length], i * 0.3, 2);
    }
    this.spins.push({ g: hub, w: 0.55, bob: 0.2, kids });
  }

  /** little cars on a turning drum painted like the sea */
  private drum(): void {
    const [cx, cz] = DRUM, g = this.geo;
    g.add(new THREE.CylinderGeometry(5.0, 5.0, 1.0, 28, 1, true), '#2a9bc4', new THREE.Matrix4().makeTranslation(cx, 0.5, cz));
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; g.sphere(cx + Math.sin(a) * 5.02, 0.5, cz + Math.cos(a) * 5.02, 0.3, '#8d9aa6', 1.6, 0.6, 0.25); }
    this.solid.push([cx, cz, 5.0, 1.6]);
    const top = this.part((p) => {
      p.cyl(0, 0, 0, 4.9, 0.1, '#d9d4c8', 28).cyl(0, 0.1, 0, 0.7, 1.4, '#e63946', 10, 0.5);
      const cols = ['#e63946', '#2f7fd0', '#e9c420', '#3fae5a', '#e0528a'];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2, x = Math.sin(a) * 3.3, z = Math.cos(a) * 3.3, ry = a + Math.PI / 2;
        p.box(x, 0.45, z, 1.1, 0.4, 2.0, cols[i], ry).box(x, 0.72, z, 0.95, 0.24, 0.9, '#f1e3b0', ry).box(x + Math.sin(ry) * 0.75, 0.7, z + Math.cos(ry) * 0.75, 0.9, 0.2, 0.05, '#bfe3f2', ry);
        for (const s of [-1, 1]) for (const t of [-0.6, 0.6]) p.sphere(x + Math.cos(ry) * s * 0.52 + Math.sin(ry) * t, 0.26, z - Math.sin(ry) * s * 0.52 + Math.cos(ry) * t, 0.2, '#22262b', 0.5, 1, 1);
      }
    }, cx, 1.0, cz);
    this.spins.push({ g: top, w: 0.7 });
  }

  /** an inflatable pool with two clear rollers on it */
  private pool(): void {
    const [cx, cz] = POOL, g = this.geo, W = 11, D = 8;
    for (const s of [-1, 1]) {
      g.rod(V(cx - W / 2, 0.4, cz + s * D / 2), V(cx + W / 2, 0.4, cz + s * D / 2), 0.42, '#2f7fd0', 10);
      g.rod(V(cx + s * W / 2, 0.4, cz - D / 2), V(cx + s * W / 2, 0.4, cz + D / 2), 0.42, '#2f7fd0', 10);
    }
    this.mb.polygon([[cx - W / 2, cz - D / 2], [cx + W / 2, cz - D / 2], [cx + W / 2, cz + D / 2], [cx - W / 2, cz + D / 2]], 0.45, C('#58b8d6'));
    this.rings.push({ ring: [[cx - W / 2, cz - D / 2], [cx + W / 2, cz - D / 2], [cx + W / 2, cz + D / 2], [cx - W / 2, cz + D / 2], [cx - W / 2, cz - D / 2]], h: 0.9, thin: true });
    const clear = new THREE.MeshStandardMaterial({ color: '#f6c9a0', transparent: true, opacity: 0.45, roughness: 0.2, side: THREE.DoubleSide });
    for (const [dx, col] of [[-2.6, '#e63946'], [2.6, '#2f7fd0']] as const) {
      const r = new THREE.Group(); r.position.set(cx + dx, 1.5, cz); this.group.add(r);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.4, 20, 1, true).rotateX(Math.PI / 2), clear);
      const ends = new Geo();
      for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; ends.rod(V(0, 0, s * 1.2), V(Math.cos(a) * 1.15, Math.sin(a) * 1.15, s * 1.2), 0.02, '#22262b', 3); } ends.cyl(0, -0.02, s * 1.2, 0.75, 0.04, col, 12); }
      r.add(tube, new THREE.Mesh(ends.build(), this.mat));
      this.spins.push({ g: r, w: dx > 0 ? 0.5 : -0.4, bob: -1 });
    }
  }

  /** an inflatable slide: fat tubes in bright colours, steps up one side, the chute down the other */
  private slide(): void {
    const [cx, cz] = SLIDE, g = this.geo;
    g.box(cx, 0.3, cz, 8, 0.6, 6, '#2f7fd0').box(cx - 2, 1.9, cz, 3.4, 2.6, 5.6, '#e9c420');
    g.add(new THREE.BoxGeometry(5.2, 0.4, 5.2), '#e8862a', new THREE.Matrix4().makeRotationZ(-0.52).setPosition(cx + 1.9, 1.75, cz));
    for (const s of [-1, 1]) g.add(new THREE.CylinderGeometry(0.4, 0.4, 5.6, 8).rotateZ(Math.PI / 2 - 0.52), '#e63946', new THREE.Matrix4().makeTranslation(cx + 1.9, 2.2, cz + s * 2.6));
    for (const [dx, dz, col] of [[-3.5, -2.6, '#e63946'], [-3.5, 2.6, '#3fae5a'], [-0.4, -2.6, '#3fae5a'], [-0.4, 2.6, '#e63946']] as const) g.cyl(cx + dx, 0.6, cz + dz, 0.45, 4.6, col, 10).sphere(cx + dx, 5.4, cz + dz, 0.6, '#e9c420');
    g.rod(V(cx - 3.5, 5.0, cz - 2.6), V(cx - 3.5, 5.0, cz + 2.6), 0.4, '#2f7fd0', 8).rod(V(cx - 0.4, 5.0, cz - 2.6), V(cx - 0.4, 5.0, cz + 2.6), 0.4, '#2f7fd0', 8);
    this.solid.push([cx - 1.5, cz, 3.6, 5], [cx + 2.6, cz, 2.6, 1.5]);
  }

  /** the ticket counter: a blue cabin with a price board (the operator's name made up) */
  private counter(): void {
    const [x, z] = COUNTER, g = this.geo;
    g.box(x, 1.3, z, 3.4, 2.6, 2.6, '#2a5ea8').box(x, 2.72, z, 3.9, 0.16, 3.1, '#e9c420').box(x, 1.45, z + 1.32, 1.6, 0.8, 0.05, '#22262b').box(x, 1.0, z + 1.5, 1.8, 0.06, 0.4, '#d9d4c8');
    const tex = banner(768, 512, '#f4ecd2', '#2a5ea8', [
      { text: 'RANGOLI FUN ZONE', size: 54, color: '#2a5ea8', y: 56 }, { text: 'TICKET COUNTER  ·  टिकट घर', size: 44, color: '#c0392b', y: 122 },
      { text: 'Boating  50      Toy Train  40', size: 40, color: '#22262b', y: 200 }, { text: 'Family Bus  50   Aeroplane  40', size: 40, color: '#22262b', y: 262 },
      { text: 'Water Roller  50   Car Ride  40', size: 40, color: '#22262b', y: 324 }, { text: 'Bouncy  40      Panda Cart  50', size: 40, color: '#22262b', y: 386 }, { text: 'प्रवेश शुल्क  ₹ 10', size: 44, color: '#2a5ea8', y: 458 }]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), bannerMat(tex, NIGHT ? 0.6 : 0.1));
    m.position.set(x + 2.9, 1.5, z + 1.2); m.rotation.y = 0.3;
    this.group.add(m);
    g.cyl(x + 2.9, 0, z + 1.15, 0.04, 2.3, '#5a5f66', 5);
    this.solid.push([x, z, 2.2, 2.8]);
  }

  /** a café hut: wooden walls, a sloping roof, tables under umbrellas */
  private cafe(): void {
    const [x, z] = CAFE, g = this.geo;
    g.box(x, 1.4, z, 7, 2.8, 4.4, '#9a6a3c').box(x, 1.5, z + 2.22, 4.6, 1.0, 0.05, '#22262b').box(x, 1.0, z + 2.5, 5.0, 0.08, 0.5, '#6b4a2e');
    g.add(new THREE.BoxGeometry(8, 0.14, 3.2), '#7a3a2c', new THREE.Matrix4().makeRotationX(0.38).setPosition(x, 3.35, z + 1.35));
    g.add(new THREE.BoxGeometry(8, 0.14, 3.2), '#7a3a2c', new THREE.Matrix4().makeRotationX(-0.38).setPosition(x, 3.35, z - 1.35));
    const tex = banner(768, 150, '#14301f', '#e6c76a', [{ text: 'GARDEN CAFÉ  ·  चाय नाश्ता', size: 78, color: '#fff3c8', y: 80 }]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.9), bannerMat(tex, NIGHT ? 0.6 : 0.1)); m.position.set(x, 2.5, z + 2.26); this.group.add(m);
    this.solid.push([x - 1.8, z, 2.4, 3], [x + 1.8, z, 2.4, 3]);
    for (const [dx, col] of [[-3.4, '#e63946'], [0, '#e9c420'], [3.4, '#2f7fd0']] as const) {
      const tx = x + dx, tz = z + 6;
      g.cyl(tx, 0, tz, 0.05, 2.3, '#8d9399', 5).cyl(tx, 0.72, tz, 0.6, 0.05, '#f4f1e6', 12).cyl(tx, 2.1, tz, 1.5, 0.45, col, 10, 0.05);
      for (const a of [0.6, 2.7, 4.5]) g.cyl(tx + Math.sin(a) * 1.0, 0, tz + Math.cos(a) * 1.0, 0.2, 0.45, '#d9d4c8', 8);
      this.solid.push([tx, tz, 0.7, 0.8]);
    }
  }

  /** a small red family bus, parked: two decks of windows, open at the back */
  private bus(): void {
    const [x, z] = BUS, g = this.geo;
    g.box(x, 1.35, z, 1.9, 2.2, 4.4, '#c8261a').box(x, 2.5, z, 2.0, 0.1, 4.5, '#f4f1e6').box(x, 0.5, z + 2.3, 1.7, 0.5, 0.3, '#22262b').box(x, 1.25, z + 2.21, 1.5, 0.7, 0.03, '#bfe3f2');
    for (const s of [-1, 1]) { for (const y of [1.25, 2.0]) for (let i = -1; i <= 1; i++) g.box(x + s * 0.96, y, z + i * 1.25, 0.03, 0.45, 0.9, '#bfe3f2'); for (const t of [-1.4, 1.4]) g.sphere(x + s * 0.9, 0.34, z + t, 0.34, '#22262b', 0.5, 1, 1); }
    const tex = banner(512, 96, '#c8261a', '#f4e9c8', [{ text: 'FAMILY BUS', size: 62, color: '#fff6d8', y: 52 }]);
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.36), bannerMat(tex, 0.15)); m.position.set(x + s * 0.975, 1.62, z); m.rotation.y = s * Math.PI / 2; this.group.add(m); }
    this.solid.push([x, z - 1.1, 1.3, 2.5], [x, z + 1.1, 1.3, 2.5]);
  }

  /** panda carts in a row: a white tub on wheels, a seat, a panda sitting up behind */
  private pandas(): void {
    const g = this.geo;
    for (let i = 0; i < 4; i++) {
      const x = PANDAS[0] - i * 2.1, z = PANDAS[1];
      g.box(x, 0.42, z, 1.0, 0.5, 1.9, '#f4f1e6').cyl(x, 0.3, z + 1.0, 0.36, 0.3, '#f4f1e6', 10).box(x, 0.62, z - 0.15, 0.8, 0.14, 0.6, '#22262b');
      for (const s of [-1, 1]) for (const t of [-0.6, 0.6]) g.sphere(x + s * 0.48, 0.22, z + t, 0.22, '#22262b', 0.5, 1, 1);
      g.sphere(x, 1.0, z - 0.75, 0.48, '#f4f1e6', 1, 1.2, 0.85).sphere(x, 1.75, z - 0.72, 0.36, '#f4f1e6');
      for (const s of [-1, 1]) g.sphere(x + s * 0.27, 2.05, z - 0.74, 0.13, '#22262b').sphere(x + s * 0.14, 1.8, z - 0.42, 0.09, '#22262b', 1, 1.2, 0.5).sphere(x + s * 0.44, 1.1, z - 0.6, 0.17, '#22262b', 1, 1.5, 1);
      g.sphere(x, 1.68, z - 0.4, 0.06, '#22262b');
      this.solid.push([x, z, 0.9, 1.8]);
    }
  }

  // ------------------------------------------------------------------------------------------- the children's ground
  private playUnit(): void {
    const [x, z] = PLAY, g = this.geo, pole = this.pole.bind(this);
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pole([x + dx, 0, z + dz], [x + dx, 3.2, z + dz], '#e9c420', 0.06);
    g.box(x, 1.5, z, 2.2, 0.1, 2.2, '#2f7fd0').cyl(x, 3.2, z, 2.0, 0.7, '#e63946', 12, 0.4).sphere(x, 3.9, z, 0.45, '#e63946');
    for (const [dx, dz] of [[0.6, 0.3], [-0.5, -0.6], [0.2, -0.9], [-0.9, 0.5]]) g.sphere(x + dx * 1.3, 3.55 - Math.hypot(dx, dz) * 0.28, z + dz * 1.3, 0.16, '#f4f1e6', 1, 0.4, 1);
    for (const [s, col] of [[1, '#e9c420'], [-1, '#3a86ff']] as const) {
      g.add(new THREE.BoxGeometry(3.4, 0.06, 0.75), col, new THREE.Matrix4().makeRotationZ(-s * 0.48).setPosition(x + s * 2.6, 0.8, z));
      for (const t of [-0.4, 0.4]) g.add(new THREE.BoxGeometry(3.4, 0.22, 0.05), col, new THREE.Matrix4().makeRotationZ(-s * 0.48).setPosition(x + s * 2.6, 0.92, z + t));
    }
    for (let i = 1; i <= 4; i++) pole([x - 0.5, i * 0.34, z + 1.1 + (5 - i) * 0.2], [x + 0.5, i * 0.34, z + 1.1 + (5 - i) * 0.2], '#2f8f3f', 0.03);
    for (const s of [-0.5, 0.5]) pole([x + s, 0, z + 2.1], [x + s, 1.5, z + 1.1], '#2f8f3f', 0.03);
    this.solid.push([x, z, 1.6, 3.5], [x + 3, z, 1.0, 1.2], [x - 3, z, 1.0, 1.2]);
  }
  private swings(): void {
    const [x, z] = SWINGS, g = this.geo, pole = this.pole.bind(this), L = 6, H = 2.6;
    for (const s of [-1, 0, 1]) for (const t of [-1, 1]) pole([x, H, z + s * L / 2], [x + t * 1.1, 0, z + s * L / 2], s ? '#c0392b' : '#2a5ea8', 0.055);
    pole([x, H, z - L / 2], [x, H, z + L / 2], '#c0392b', 0.055);
    for (const u of [-2.1, -0.9, 0.9, 2.1]) { const sw = u * 0.1; for (const t of [-0.22, 0.22]) pole([x, H, z + u + t], [x + sw, 0.55, z + u + t], '#8d9399', 0.012); g.box(x + sw, 0.52, z + u, 0.2, 0.04, 0.5, '#6b4a2e'); }
    this.solid.push([x, z - L / 2, 0.3, H], [x, z + L / 2, 0.3, H], [x, z, 0.3, H]);
  }
  /** the elephant: grey-blue, his trunk the chute, steps up his back */
  private elephant(): void {
    const [x, z] = ELEPHANT, g = this.geo, COL = '#93a7c4';
    g.sphere(x, 1.9, z, 1.5, COL, 1.25, 1, 0.9);
    for (const [dx, dz] of [[-1.0, -0.6], [-1.0, 0.6], [0.9, -0.6], [0.9, 0.6]]) g.cyl(x + dx, 0, z + dz, 0.36, 1.5, COL, 8);
    g.sphere(x + 1.9, 2.5, z, 0.95, COL, 1, 1.05, 0.95);
    for (const s of [-1, 1]) g.sphere(x + 1.7, 2.6, z + s * 0.95, 0.7, '#8497b6', 0.3, 1, 0.8).sphere(x + 2.55, 2.75, z + s * 0.4, 0.09, '#22262b').rod(V(x + 2.5, 2.1, z + s * 0.45), V(x + 3.0, 1.6, z + s * 0.55), 0.07, '#f4f1e6', 5);
    g.add(new THREE.BoxGeometry(3.6, 0.1, 0.8), '#b9c7dc', new THREE.Matrix4().makeRotationZ(-0.62).setPosition(x + 3.7, 1.25, z));
    for (const t of [-0.42, 0.42]) g.add(new THREE.BoxGeometry(3.6, 0.3, 0.06), COL, new THREE.Matrix4().makeRotationZ(-0.62).setPosition(x + 3.7, 1.38, z + t));
    for (let i = 0; i < 6; i++) g.box(x - 1.9 - (5 - i) * 0.28, 0.2 + i * 0.36, z, 0.3, 0.08, 0.8, '#6b7f9e');
    this.solid.push([x, z, 1.8, 3], [x + 2.4, z, 1.0, 3], [x + 4.2, z, 0.8, 1]);
  }
  /** open-air gym pieces: a pair of bars, a twister, a leg press, in green, yellow and blue */
  private gym(): void {
    const [x, z] = GYM, g = this.geo, pole = this.pole.bind(this);
    for (const s of [-1, 1]) pole([x - 4 + s * 0.6, 0, z], [x - 4 + s * 0.6, 2.4, z], '#2a5ea8', 0.06);
    pole([x - 4.6, 2.4, z], [x - 3.4, 2.4, z], '#2a5ea8', 0.04);
    g.cyl(x, 0, z, 0.08, 1.3, '#2f8f3f', 6).box(x, 1.3, z, 1.5, 0.06, 0.06, '#e9c420');
    for (const s of [-1, 1]) g.cyl(x + s * 0.7, 0.1, z + 0.5, 0.26, 0.06, '#8d9399', 10).cyl(x + s * 0.7, 0, z + 0.5, 0.05, 0.1, '#2f8f3f', 5);
    g.box(x + 4, 0.45, z, 0.5, 0.08, 1.2, '#2f8f3f').box(x + 4, 0.8, z - 0.55, 0.5, 0.7, 0.08, '#2f8f3f').cyl(x + 4, 0, z, 0.06, 0.45, '#e9c420', 6);
    pole([x + 4, 0.5, z + 0.6], [x + 4, 0.9, z + 1.1], '#e9c420', 0.04);
    this.solid.push([x - 4, z, 0.7, 2.4], [x, z, 0.8, 1.3], [x + 4, z, 0.7, 1]);
  }

  /** the rides turn, the train goes round, the boats drift (t: seconds) */
  update(t: number): void {
    for (const s of this.spins) {
      if (s.bob === -1) { s.g.rotation.z = t * s.w; s.g.position.y = 1.5 + Math.sin(t * 1.3 + s.w * 9) * 0.04; continue; }
      s.g.rotation.y = t * s.w;
      if (s.kids) s.kids.forEach((k, i) => { k.position.y = Math.sin(t * 0.9 + i * 1.05) * 1.1 + 0.3; });
    }
    const R = 8.5;
    this.train.forEach((c, k) => { const a = t * 0.22 - k * 0.27; c.position.set(TRAIN[0] + Math.sin(a) * R, 0.06, TRAIN[1] + Math.cos(a) * R); c.rotation.y = a + Math.PI / 2; });
    for (const b of this.boats) {
      const a = b.a0 + t * b.w;
      b.g.position.set(POND[0] + Math.sin(a) * b.rx, 0.04 + Math.sin(t * 1.3 + b.a0) * 0.02, POND[1] + Math.cos(a) * b.rz);
      b.g.rotation.y = Math.atan2(Math.cos(a) * b.rx * b.w, -Math.sin(a) * b.rz * b.w);
    }
  }
}
