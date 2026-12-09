import * as THREE from 'three';
import { banner, Geo, rnd } from './geo';
import { LEVEL } from './ganga';
import { grimeMat } from './grime';
import { onNightLevel } from './night';
import { makeShrubs, makeTrees, TREE, type ShrubLump, type TreeSpot } from './trees';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { roughAt, type RoughOpts } from './rough';
import { DRIVABLE, type MapData, type P2, type Road } from './types';

/*
 Atal Ghat, on the Ganga's west bank below the barrage (stage 3, plans/14-stage3-srinivas.md), from the user's videos (the
 second, "Atal ghat kanpur", for its colours and wear):
   - the gate: an orange arch on two pillars, "अटल घाट" across it, a trident on each pillar and dolphins in the arch's
     corners, set in a low white wall with a red coping and a black railing (broken through in two places); the police
     chowki beside it; the parking in front, dusty earth, a shed roofed in red clay tiles;
   - inside, a promenade of grey concrete in red sandstone bands, long red planters thick with shrubs, palms along the
     river's steel railing, box lanterns on iron tripods, neem and peepal trees behind, dirt trodden in;
   - the ghat's steps: a broad flight of red sandstone down to the water, a pale line on each step's edge, grey concrete
     walls at the sides; beside it the aarti building, white with red pillars and bands, a railed roof;
   - the grounds' ends: old brick walls, the plaster mostly gone, their tops broken, a stretch fallen in;
   - a round viewing platform out over the water; painted wooden boats moored at the foot of the steps (some under arches
     of flowers), two white speedboats;
   - the tea stall (the story starts there): a tin-roofed stall, a kettle on the stove, kulhads, two benches facing the river.
 Everything of stone and concrete wears grime.ts: dirt, rain streaks, cracks, the river's silt line.
 Local frame: u along the bank (southward, downstream), v out toward the river; (0, 0) on the water's edge in front of the
 steps. The ground is at 0 back to v = 0; the river's bank falls away past it (src/world/ganga.ts), except under the
 steps, which go down to the water as one solid flight (steep: the river is deep in front of them).
*/
const RISE = 0.3, TREAD = 0.55, STEPS = 21;           // down to LEVEL - 0.3
const U0 = -12, U1 = 22;                               // the steps' sides
const GATE_V = -40, PARK_V = -64;
// the colours of the real ghat: pink sandstone treads on dark red risers, red bands, white walls trimmed in red
const RED2 = '#a84b3e', PLANTER = '#b23a2f', CONC = '#a29e95', WHITE = '#e6e1d6', TRIM = '#b8362c';
const TREAD_C = '#bf8a7a', RISER_C = '#8f4436', TERRA = '#b8765c', IRON = '#1d1e1f', STEEL = '#d9dde0';
/** the terrace in the parking (blue mural wall, the curved yellow one, a tin shed on top): its corner, its height */
const TER = { u0: 26, u1: 46, v0: -60, v1: -48, h: 1.3, R: 6, su0: 40.5, su1: 45 };

/** a colour a little off (each stone its own) */
function tint(c: string, seed: number, k = 0.08): THREE.Color {
  const col = new THREE.Color(c);
  col.multiplyScalar(1 + (rnd(seed) - 0.5) * 2 * k);
  col.offsetHSL((rnd(seed * 1.7 + 3) - 0.5) * 0.02, 0, 0);
  return col;
}

/** [a, b] less the breaks in it */
function spans(a: number, b: number, breaks: [number, number][]): [number, number][] {
  let out: [number, number][] = [[a, b]];
  for (const [x, y] of breaks) out = out.flatMap(([p, q]) => (y <= p || x >= q ? [[p, q]] : [[p, x], [y, q]].filter(([m, n]) => n - m > 0.1)) as [number, number][]);
  return out;
}

export class AtalGhat {
  readonly group = new THREE.Group();
  readonly walls: { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean }[] = [];
  readonly floors: ((x: number, z: number) => number | null)[] = [];
  /** along the bank (u) and out to the river (v), and the frame's origin on the edge */
  readonly a: P2; readonly n: P2; readonly o: P2;
  private ry: number;
  private boats: { m: THREE.Object3D; ph: number; y: number }[] = [];
  private lumps: ShrubLump[] = [];
  private t = 0;

  /** the story's places, in world (x, z) */
  readonly spots: {
    /** the tea stall's counter front, and the benches where the friends sit (each [x, z, facing]) */
    tea: P2; benches: [number, number, number][];
    /** the top of the steps (mid), and where they go into the water */
    stepsTop: P2; stepsFoot: P2;
    /** the gate (on the parking side), the parking's middle, where the scooter stands */
    gate: P2; parking: P2; scooter: [number, number, number];
  };

  /** from the map: the river's edge near the landmark atal_ghat, fitted to a line */
  static fromMap(map: MapData, rings: P2[][]): AtalGhat | null {
    const g = map.landmarks.atal_ghat;
    if (!g || !rings.length) return null;
    const near: P2[] = [];
    for (const r of rings) for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      for (let k = 0; k <= 10; k++) {
        const x = a[0] + (b[0] - a[0]) * k / 10, z = a[1] + (b[1] - a[1]) * k / 10;
        if (Math.hypot(x - g[0], z - g[1]) < 85) near.push([x, z]);
      }
    }
    if (near.length < 4) return null;
    let mx = 0, mz = 0;
    for (const [x, z] of near) { mx += x; mz += z; }
    mx /= near.length; mz /= near.length;
    let sxx = 0, sxz = 0, szz = 0;
    for (const [x, z] of near) { sxx += (x - mx) ** 2; sxz += (x - mx) * (z - mz); szz += (z - mz) ** 2; }
    const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz);
    let a: P2 = [Math.cos(ang), Math.sin(ang)];
    if (a[1] < 0) a = [-a[0], -a[1]];                 // u runs south (downstream)
    let n: P2 = [-a[1], a[0]];
    // n points at the water: the side the landmark is not on
    if ((g[0] - mx) * n[0] + (g[1] - mz) * n[1] > 0) n = [-n[0], -n[1]];
    // the origin: the landmark's foot on the line, 20 m on downstream (the steps stand south of the gate)
    const k = (g[0] - mx) * a[0] + (g[1] - mz) * a[1] + 20;
    // the power line's towers standing on the grounds (pylons.ts builds them; the ghat keeps its things off them)
    const towers = map.furniture.filter((f) => f.t === 'tower' && Math.hypot(f.p[0] - g[0], f.p[1] - g[1]) < 200).map((f) => f.p);
    const roads = map.roads.filter((r) => DRIVABLE.has(r.cls) && r.pts.some(([x, z]) => Math.hypot(x - g[0], z - g[1]) < 250));
    return new AtalGhat([mx + a[0] * k, mz + a[1] * k], a, n, towers, roads);
  }

  /** the pylons on the grounds, in the frame (u, v) */
  private pylons: P2[] = [];

  /** the city's roads by the grounds (the ghat's trees keep off them) */
  private roads: Road[] = [];

  constructor(o: P2, a: P2, n: P2, towers: P2[] = [], roads: Road[] = []) {
    this.roads = roads;
    this.o = o; this.a = a; this.n = n;
    this.ry = Math.atan2(-a[1], a[0]);
    this.pylons = towers.map(([x, z]) => this.local(x, z));
    const P = (u: number, v: number): P2 => this.at(u, v);
    this.spots = {
      tea: P(-24, -18), benches: [[...P(-28, -12), this.face(0, 1)], [...P(-21, -12), this.face(0, 1)]],
      stepsTop: P((U0 + U1) / 2, -1), stepsFoot: P((U0 + U1) / 2, STEPS * TREAD),
      gate: P(2, GATE_V - 3), parking: P(4, (GATE_V + PARK_V) / 2), scooter: [...P(-8, GATE_V - 5), this.face(-1, 0)],
    };
    this.build();
  }

  at(u: number, v: number): P2 { return [this.o[0] + this.a[0] * u + this.n[0] * v, this.o[1] + this.a[1] * u + this.n[1] * v]; }
  local(x: number, z: number): P2 {
    const rx = x - this.o[0], rz = z - this.o[1];
    return [rx * this.a[0] + rz * this.a[1], rx * this.n[0] + rz * this.n[1]];
  }
  /** a facing (rotation.y, the game's: 0 looks down +z) along frame direction (du, dv) */
  face(du: number, dv: number): number {
    const x = this.a[0] * du + this.n[0] * dv, z = this.a[1] * du + this.n[1] * dv;
    return Math.atan2(x, z);
  }
  /** the river is deep right at the steps (no mud bank in front of them) */
  steep(x: number, z: number): boolean {
    const [u, v] = this.local(x, z);
    return u > U0 - 1 && u < U1 + 1 && v > -12 && v < STEPS * TREAD + 10;      // (inland too: the river's depth grid is 8 m)
  }
  /** the promenade, inland of the edge: solid ground (the river's outline wanders in under it) */
  land(x: number, z: number): boolean {
    const [u, v] = this.local(x, z);
    return u > -62 && u < 70 && v > PARK_V - 8 && v < 0;
  }
  /** the ghat's grounds (the city keeps its houses and trees off them) */
  grounds(x: number, z: number): boolean {
    const [u, v] = this.local(x, z);
    return u > -62 && u < 70 && v > PARK_V - 8 && v < 30;
  }

  private box(g: Geo, u: number, v: number, y0: number, y1: number, lu: number, lv: number, c: string): void {
    const [x, z] = this.at(u, v);
    g.box(x, (y0 + y1) / 2, z, lu, y1 - y0, lv, c, this.ry);
  }
  /** a rough block (roughBox: chamfered, chipped, out of true), as box() */
  private rbox(g: Geo, u: number, v: number, y0: number, y1: number, lu: number, lv: number, c: string | THREE.Color, seed: number, o?: RoughOpts): void {
    const [x, z] = this.at(u, v);
    const [geo, m] = roughAt(x, (y0 + y1) / 2, z, lu, y1 - y0, lv, seed, this.ry, o);
    g.add(geo, c, m);
  }
  /** a course of rough blocks along u from u0 to u1, each len to 1.6 len long, hairline joints, each its own shade */
  private course(g: Geo, u0: number, u1: number, v: number, y0: number, y1: number, lv: number, len: number, c: string, seed: number, o?: RoughOpts, k = 0.08): void {
    let u = u0, i = 0;
    while (u < u1 - 0.02) {
      let L = len * (1 + rnd(seed * 1.9 + i * 1.37) * 0.6);
      if (u1 - (u + L) < len * 0.5) L = u1 - u;
      this.rbox(g, u + L / 2, v, y0, y1, Math.max(0.05, L - 0.012), lv, tint(c, seed * 3.3 + i, k), seed * 7.1 + i, o);
      u += L; i++;
    }
  }
  private v3(u: number, v: number, y: number): THREE.Vector3 { const [x, z] = this.at(u, v); return new THREE.Vector3(x, y, z); }
  private ring(u0: number, u1: number, v0: number, v1: number) { return [this.at(u0, v0), this.at(u1, v0), this.at(u1, v1), this.at(u0, v1)] as P2[]; }

  private build(): void {
    const g = new Geo(), steel = new Geo(), paint = new Geo(), brick = new Geo(), green = new Geo(), bark = new Geo();
    // ---- the grounds: the parking (dusty earth, packed hard), the promenade (grey concrete in red sandstone bands)
    this.box(g, 4, (GATE_V + PARK_V) / 2, 0, 0.04, 70, -PARK_V + GATE_V, '#b3a084');
    this.group.add(this.paving(-50, 60, GATE_V + 0.2, -0.5));
    // the promenade's river edge: a solid wall of old concrete from the paving down into the river (no gap to fall in),
    // its top course in rough blocks
    this.box(g, 5, -0.25, -10.6, -0.5, 110, 0.5, CONC);
    this.course(g, -50, 60, -0.25, -0.5, 0.07, 0.52, 1.6, CONC, 11, { edge: 0.03, chip: 0.2 });
    // ---- the round bastions either side of the steps (white drums out over the water, steel railings round the top)
    const BASTIONS: [number, number, number][] = [[-32, 4, 4.2], [U1 + 8, 3.6, 4]];
    for (const [pu, pv, R] of BASTIONS) this.bastion(g, paint, steel, pu, pv, R);
    // ---- the riverside railing (stainless, three rails) on a red kerb, open over the steps and onto the bastions
    for (const [u0, u1] of spans(-50, 60, [[U0, U1], ...BASTIONS.map(([pu, , R]) => [pu - R + 0.6, pu + R - 0.6] as [number, number])])) {
      this.course(paint, u0, u1, -0.3, 0, 0.3, 0.35, 1.2, RED2, u0 * 3 + 7, { edge: 0.025, chip: 0.25 });
      for (let u = u0; u <= u1; u += 2) this.box(steel, u, -0.3, 0.3, 1.25, 0.06, 0.06, STEEL);
      for (const y of [0.65, 0.95, 1.22]) this.box(steel, (u0 + u1) / 2, -0.3, y, y + 0.05, u1 - u0, 0.05, STEEL);
      this.walls.push({ ring: this.ring(u0, u1, -0.5, -0.1), h: 1.25, base: 0, camH: 0, thin: true });
    }
    // ---- the steps: each a pink sandstone tread, 6 cm thick, its nosing over a riser of darker red stone; the treads
    // laid in slabs a metre or two long, no two quite level or quite the same, the arrises worn round
    const MID = (U0 + U1) / 2;
    for (let k = 0; k < STEPS; k++) {
      const top = -(k + 1) * RISE, v0 = k * TREAD;
      this.box(g, MID, v0 + TREAD / 2, -10.6, top - RISE + 0.01, U1 - U0, TREAD, RISER_C);              // the fill, unseen
      this.course(g, U0, U1, v0 + TREAD / 2 - 0.01, top - RISE, top - 0.055, TREAD - 0.02, 2.2, RISER_C, 300 + k, { edge: 0.018, chip: 0.2 }, 0.1);
      this.course(g, U0, U1, v0 + TREAD / 2 + 0.015, top - 0.065, top, TREAD + 0.03, 1.1, TREAD_C, 100 + k, { edge: 0.028, chip: 0.18 }, 0.09);
    }
    // the side walls of the flight (white plaster, a red coping), stepped down with it, and their railings
    for (const [u, side] of [[U0 - 0.4, -1], [U1 + 0.4, 1]] as [number, number][]) {
      for (let k = 0; k < STEPS; k += 1) {
        const top = -(k + 1) * RISE + 0.55;
        this.box(g, u, k * TREAD + TREAD / 2, -10.6, top - 1.2, 0.8, TREAD, WHITE);
        this.rbox(g, u, k * TREAD + TREAD / 2, top - 1.25, top, 0.8, TREAD + 0.005, tint(WHITE, k * 3 + side, 0.04), k * 17 + side * 3, { edge: 0.03, chip: 0.2 });
        this.rbox(paint, u, k * TREAD + TREAD / 2, top, top + 0.07, 0.88, TREAD + 0.01, tint(RED2, k * 5 + side), k * 19 + side, { edge: 0.02, chip: 0.3 });
      }
      for (let k = 0; k <= STEPS; k += 3) this.box(steel, u, k * TREAD, -k * RISE + 0.6 - RISE, -k * RISE + 1.5 - RISE, 0.06, 0.06, STEEL);
      steel.rod(this.v3(u, 0, 1.5), this.v3(u, STEPS * TREAD, 1.5 - STEPS * RISE), 0.03, STEEL, 5);
      this.walls.push({ ring: this.ring(u - 0.4, u + 0.4, 0, STEPS * TREAD), h: 2, base: -7, camH: 0, thin: true });
    }
    // a middle handrail down the flight
    for (const u of [MID - 6, MID + 6]) {
      for (let k = 1; k < STEPS; k += 4) this.box(steel, u, k * TREAD, -(k + 1) * RISE, -(k + 1) * RISE + 0.95, 0.05, 0.05, STEEL);
      steel.rod(this.v3(u, TREAD, 0.6), this.v3(u, (STEPS - 1) * TREAD, 0.65 - STEPS * RISE), 0.025, STEEL, 5);
    }
    // walkable: the flight
    this.floors.push((x, z) => {
      const [u, v] = this.local(x, z);
      if (u < U0 || u > U1 || v < 0 || v > STEPS * TREAD) return null;
      return -(Math.floor(v / TREAD) + 1) * RISE;
    });
    // marigold petals from the evening's aarti, scattered down the top steps and before the aarti building
    this.petals();
    // ---- the aarti building (downstream of the steps): two floors, white, red pillars and red bands, a railed roof
    {
      const u0 = U1 + 4, u1 = U1 + 24, v0 = -22, v1 = -6;
      this.box(g, (u0 + u1) / 2, (v0 + v1) / 2, 0, 3.3, u1 - u0, v1 - v0, WHITE);
      this.rbox(paint, (u0 + u1) / 2, (v0 + v1) / 2, 3.3, 3.6, u1 - u0 + 0.4, v1 - v0 + 0.4, TRIM, 41, { edge: 0.04 });
      this.box(g, (u0 + u1) / 2, (v0 + v1) / 2 - 1, 3.6, 6.6, u1 - u0, v1 - v0 - 2, WHITE);
      this.rbox(paint, (u0 + u1) / 2, (v0 + v1) / 2 - 1, 6.6, 6.9, u1 - u0 + 0.4, v1 - v0 - 1.6, TRIM, 43, { edge: 0.04 });
      this.box(paint, (u0 + u1) / 2, v1 + 0.02, 0, 0.5, u1 - u0, 0.05, TRIM);
      // red pillars down the front, upstairs too; between them dark doors and barred windows
      let pi = 0;
      for (let u = u0 + 0.4; u <= u1 - 0.3; u += 2.4) {
        this.rbox(paint, u, v1 + 0.15, 0, 3.3, 0.7, 0.3, tint(TRIM, pi), 50 + pi, { edge: 0.03, chip: 0.3 });
        this.rbox(paint, u, v1 - 1.85, 3.6, 6.6, 0.6, 0.3, tint(TRIM, pi + 9), 70 + pi++, { edge: 0.03, chip: 0.3 });
      }
      for (let u = u0 + 1.6; u < u1 - 1; u += 2.4) {
        const door = Math.round((u - u0) / 2.4) % 3 === 1;
        if (door) this.box(steel, u, v1 + 0.03, 0, 2.3, 1.1, 0.04, '#2f4a3e');
        else { this.box(steel, u, v1 + 0.03, 1.0, 2.2, 1.0, 0.04, '#33383b'); for (let b = -0.4; b <= 0.41; b += 0.2) this.box(steel, u + b, v1 + 0.06, 1.0, 2.2, 0.025, 0.025, '#8c9296'); }
        this.box(steel, u, v1 - 1.97, 4.2, 5.8, 1.1, 0.04, '#2f4a3e');
      }
      for (let u = u0; u <= u1; u += 1.5) this.box(steel, u, v1 - 0.1, 3.6, 4.6, 0.05, 0.05, STEEL);
      this.box(steel, (u0 + u1) / 2, v1 - 0.1, 4.55, 4.62, u1 - u0, 0.06, STEEL);
      for (let u = u0; u <= u1; u += 1.5) this.box(steel, u, v1 - 2.1, 6.9, 7.9, 0.05, 0.05, STEEL);
      this.box(steel, (u0 + u1) / 2, v1 - 2.1, 7.85, 7.92, u1 - u0, 0.06, STEEL);
      // the red plinth steps in front, down to the promenade
      for (let k = 0; k < 3; k++) {
        this.course(g, u0, u1, v1 + 0.5 + k * 0.4, 0, 0.45 - k * 0.15, 0.42, 1.3, k % 2 ? TREAD_C : RISER_C, 60 + k * 13, { edge: 0.025, chip: 0.2 });
      }
      this.walls.push({ ring: this.ring(u0, u1, v0, v1), h: 7, base: 0, camH: 7, thin: false, bullet: true });
    }
    // ---- planters: long low beds painted red, rounded at the ends, thick with shrubs; young trees in some
    const trees: TreeSpot[] = [];
    let i = 0;
    for (let u = -44; u < 56; u += 10) for (const v of [-30, -19]) {
      if (u > -32 && u < -14 && v === -19) continue;            // the tea stall's corner
      if (u > U1 + 1 && u < U1 + 27) continue;                 // the aarti building
      if (u > -6 && u < 10 && v === -30) continue;             // the path from the gate
      if (this.nearPylon(u, v, 8)) continue;
      i++;
      const len = 4.5 + rnd(i * 3.1) * 2.5;
      this.planter(paint, green, u, v, len, 1.6, i);
      if (i % 3 === 0) trees.push([...this.at(u + (rnd(i) - 0.5) * 2, v), rnd(i * 7.7), TREE.small]);
    }
    // ---- palms along the river's railing, as at the real ghat
    let pk = 0;
    for (let u = -47; u < 60; u += 7) {
      if (u > U0 - 3 && u < U1 + 3) continue;                   // not over the steps
      if (u > -31 && u < -18) continue;                        // the friends' benches and the tea stall's view
      if (BASTIONS.some(([pu, , R]) => Math.abs(u - pu) < R)) continue;
      this.palm(bark, green, u + (rnd(u) - 0.5) * 2, -1.6, 6.5 + rnd(u * 1.7) * 2.5, pk++);
    }
    // and a few inland, between the planters
    for (const [u, v] of [[-40, -25], [-4, -24], [30, -34], [50, -24]] as [number, number][]) if (!this.nearPylon(u, v, 6)) this.palm(bark, green, u, v, 7 + rnd(u * 2.9) * 2, pk++);
    // ---- big trees: a belt of neem and peepal behind the promenade, thick at both ends of the grounds, along the parking
    for (let u = -48; u < 60; u += 9) {
      if (u > -7 && u < 12) continue;                          // the gate's view
      trees.push([...this.at(u + (rnd(u + 1) - 0.5) * 4, -36 + rnd(u + 2) * 2), rnd(u * 2.3), rnd(u + 5) < 0.5 ? TREE.neem : TREE.avenue]);
    }
    for (const eu of [-59, 68]) for (let v = -6; v > PARK_V - 2; v -= 7) {
      trees.push([...this.at(eu + (rnd(v + eu) - 0.5) * 4, v + rnd(v * 3 + eu) * 3), rnd(v * 1.9 + eu), rnd(v + eu * 2) < 0.3 ? TREE.eucalyptus : rnd(v - eu) < 0.6 ? TREE.avenue : TREE.neem]);
    }
    for (let u = -50; u < 62; u += 13) trees.push([...this.at(u + rnd(u * 4) * 3, PARK_V - 4), rnd(u * 5.5), rnd(u * 6) < 0.5 ? TREE.neem : TREE.small]);
    for (let t = trees.length - 1; t >= 0; t--) { const [tu, tv] = this.local(trees[t][0], trees[t][1]); if (this.nearPylon(tu, tv, 7) || this.onRoad(trees[t][0], trees[t][1], 3)) trees.splice(t, 1); }
    for (const [x, z] of trees) this.walls.push({ ring: [[x - 0.3, z - 0.3], [x + 0.3, z - 0.3], [x + 0.3, z + 0.3], [x - 0.3, z + 0.3]], h: 3, base: 0, camH: 0, thin: true });
    for (const t of makeTrees(trees)) this.group.add(t);
    // ---- lamps: box lanterns on iron tripods along the promenade, and tall poles at the back
    const lit: [number, number, number][] = [];
    for (let u = -46; u < 60; u += 14) {
      const [x, z] = this.at(u, -4.5);
      const H = 2.6;
      for (let k = 0; k < 3; k++) {
        const t = k * 2.094 + 0.4;
        steel.rod(new THREE.Vector3(x + Math.cos(t) * 0.45, 0.06, z + Math.sin(t) * 0.45), new THREE.Vector3(x + Math.cos(t) * 0.12, H, z + Math.sin(t) * 0.12), 0.03, '#3b3632', 4);
      }
      for (const y of [0.9, 1.8]) steel.cyl(x, y, z, 0.3 - y * 0.09, 0.04, '#3b3632', 8);
      for (const s of [-1, 1]) {
        const [lx, lz] = this.at(u + s * 0.27, -4.5);
        lit.push([lx, H + 0.25, lz]);
        steel.box(lx, H + 0.02, lz, 0.5, 0.04, 0.5, '#2a2826', this.ry);
        steel.box(lx, H + 0.5, lz, 0.54, 0.05, 0.54, '#2a2826', this.ry);
      }
    }
    for (let u = -40; u < 60; u += 24) {
      const [x, z] = this.at(u, -38);
      steel.cyl(x, 0, z, 0.1, 9, '#7d8285', 8, 0.07);
      steel.rod(new THREE.Vector3(x, 8.8, z), new THREE.Vector3(...this.v3(u, -36.6, 9.3).toArray() as [number, number, number]), 0.04, '#7d8285', 5);
      const [hx, hz] = this.at(u, -36.4);
      steel.box(hx, 9.25, hz, 0.35, 0.12, 0.7, '#5d6265', this.ry);
    }
    this.lanterns(lit);
    // ---- the boundary: a low white wall in plaster blocks, a red coping, a black railing (jali screens either side of the
    // gate), the gate in it; broken in two places
    const BREAKS: [number, number][] = [[-41, -37.4], [31, 33.8]];
    const JALI: [number, number][] = [[-11, -3], [7, 15]];
    const jaliAt: [number, number][] = [];
    for (const [u0, u1] of [[-55, -3], [7, 64]] as [number, number][]) {
      for (const [a, b] of spans(u0, u1, BREAKS)) {
        this.course(g, a, b, GATE_V, 0, 0.7, 0.35, 2.2, WHITE, a * 5 + 3, { edge: 0.035, chip: 0.3 }, 0.05);
        this.course(paint, a, b, GATE_V, 0.7, 0.79, 0.42, 1.4, TRIM, a * 7 + 1, { edge: 0.025, chip: 0.3 });
        for (const [c, d] of spans(a, b, JALI)) {
          for (let u = c + 0.25; u < d; u += 0.5) this.box(steel, u, GATE_V, 0.78, 1.6, 0.04, 0.04, IRON);
          this.box(steel, (c + d) / 2, GATE_V, 1.58, 1.64, d - c, 0.06, IRON);
          this.box(steel, (c + d) / 2, GATE_V, 1.15, 1.19, d - c, 0.04, IRON);
        }
        for (const [c, d] of JALI) if (c < b && d > a) {
          const lo = Math.max(a, c), hi = Math.min(b, d);
          for (let u = lo; u < hi - 0.3; u += 2) {
            const e = Math.min(hi, u + 2);
            jaliAt.push([u + 0.2, e - 0.2]);
            this.rbox(paint, (u + e) / 2 + 0.0, GATE_V, 1.42, 1.52, e - u, 0.38, tint(TRIM, u), u * 3, { edge: 0.025 });
          }
        }
        let pi = 0;
        for (let u = a; u <= b; u += 2) this.rbox(paint, Math.min(u, b - 0.2), GATE_V, 0, JALI.some(([c, d]) => u >= c && u <= d) ? 1.6 : 1.75, 0.4, 0.42, tint(TRIM, a + pi), a * 11 + pi++, { edge: 0.03, chip: 0.35 });
        this.walls.push({ ring: this.ring(a, b, GATE_V - 0.2, GATE_V + 0.2), h: 1.6, base: 0, camH: 0, thin: true });
      }
    }
    this.jali(jaliAt);
    for (const [a, b] of BREAKS) this.breach(g, brick, a, b, GATE_V, 0.35, 0.7, true);
    // the plaster fallen off here and there: the brick under it
    for (let k = 0; k < 14; k++) {
      const u = -52 + rnd(k * 9.1) * 112;
      if (u > -12 && u < 16) continue;
      if (BREAKS.some(([a, b]) => u > a - 1 && u < b + 1)) continue;
      const w = 0.5 + rnd(k * 2.7) * 1.3, y0 = rnd(k * 4.3) * 0.25, h = 0.2 + rnd(k * 5.9) * 0.35;
      for (const s of [-1, 1]) this.box(brick, u, GATE_V + s * 0.17, y0, Math.min(0.68, y0 + h), w, 0.03, '#a0503a');
    }
    // ---- the grounds' ends: old brick walls, the plaster mostly gone, the top broken, a stretch fallen in
    for (const u of [-55, 64]) {
      const segs = 12, L = -GATE_V - 0.3;
      for (let k = 0; k < segs; k++) {
        const v0 = GATE_V + (k * L) / segs, v1 = GATE_V + ((k + 1) * L) / segs;
        const fallen = k === 5 || k === 6;
        const h = fallen ? 0.35 + rnd(u + k) * 0.3 : 1.7 + rnd(u * 3 + k) * 0.5;
        const plaster = !fallen && rnd(u * 5 + k) < 0.45;
        this.rbox(plaster ? g : brick, u, (v0 + v1) / 2, 0, h, 0.35, v1 - v0 + 0.01, plaster ? tint('#cfc8ba', k + u) : '#a0503a', u * 3 + k, { edge: 0.05, jitter: 0.03, chip: 0.4 });
        // broken teeth along the top
        if (!fallen) for (let j = 0; j < 3; j++) this.rbox(brick, u, v0 + (j + 0.5) * (v1 - v0) / 3, h - 0.05, h + 0.05 + rnd(u + k * 3 + j) * 0.35, 0.33, (v1 - v0) / 3 * (0.7 + rnd(k + j * 7) * 0.3), '#a0503a', u * 7 + k * 3 + j, { edge: 0.06, jitter: 0.05, chip: 0.6 });
        if (fallen) this.rubble(brick, g, u, (v0 + v1) / 2, 1.4, 2.6, k * 11 + u);
      }
      this.walls.push({ ring: this.ring(u - 0.2, u + 0.2, GATE_V, -0.3), h: 1.6, base: 0, camH: 0, thin: true });
    }
    this.terrace(g, paint, steel);
    this.gateArch();
    this.chowki(steel);
    this.teaStall(g, steel);
    this.parkingShed(steel);
    // benches facing the river (by the stall: the story's)
    for (const [bu, bv] of [[-28, -12], [-21, -12], [6, -8], [38, -27]]) {
      this.box(g, bu, bv, 0.38, 0.46, 2.2, 0.5, '#7a5236');
      this.box(g, bu, bv - 0.25, 0.46, 0.9, 2.2, 0.08, '#7a5236');
      for (const du of [-0.9, 0.9]) this.box(g, bu + du, bv, 0, 0.38, 0.08, 0.45, '#3a3a3a');
    }
    // green dustbins by the railing, as at the real one
    for (const u of [-38, 28, 52]) for (const s of [0, 0.75]) {
      const [x, z] = this.at(u + s, -2.4);
      paint.cyl(x, 0, z, 0.3, 0.95, s ? '#2f7d4a' : '#2a6fa0', 10, 0.33);
    }
    this.group.add(this.dirt());
    const shrubs = makeShrubs(this.lumps);
    if (shrubs) this.group.add(shrubs);
    const m = new THREE.Mesh(g.build(), grimeMat({ vertexColors: true, roughness: 0.9 }, { dirt: 0.75, streak: 0.8, crack: 0.6, water: LEVEL, grain: 0.55 }));
    m.castShadow = m.receiveShadow = true;
    const pm = new THREE.Mesh(paint.build(), grimeMat({ vertexColors: true, roughness: 0.75 }, { dirt: 0.5, streak: 0.55, crack: 0.3, water: LEVEL, grain: 0.35 }));
    pm.castShadow = pm.receiveShadow = true;
    const bm = new THREE.Mesh(brick.build(), grimeMat({ vertexColors: true, roughness: 0.95 }, { dirt: 0.6, streak: 0.5, crack: 0, grain: 0.3, brick: true }));
    bm.castShadow = bm.receiveShadow = true;
    const sm = new THREE.Mesh(steel.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.7 }));
    sm.castShadow = true;
    const gm = new THREE.Mesh(green.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    gm.castShadow = gm.receiveShadow = true;
    const km = new THREE.Mesh(bark.build(), grimeMat({ vertexColors: true, roughness: 1 }, { dirt: 0.3, streak: 0, crack: 0.8, grain: 0.8 }));
    km.castShadow = true;
    this.group.add(m, pm, bm, sm, gm, km);
    this.addBoats();
  }

  /** within pad m of a road's edge */
  private onRoad(x: number, z: number, pad: number): boolean {
    return this.roads.some((r) => {
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r.w / 2 + pad) return true;
      }
      return false;
    });
  }

  private nearPylon(u: number, v: number, r: number): boolean {
    return this.pylons.some(([pu, pv]) => Math.abs(u - pu) < r && Math.abs(v - pv) < r);
  }

  /** a round bastion out over the water: a white drum from the river bed, a red coping, a deck of sandstone, a steel
   *  railing round it (open to the promenade) */
  private bastion(g: Geo, paint: Geo, steel: Geo, pu: number, pv: number, R: number): void {
    const [cx, cz] = this.at(pu, pv);
    g.cyl(cx, -10.6, cz, R, 10.5, WHITE, 40);
    paint.cyl(cx, -0.12, cz, R + 0.07, 0.2, RED2, 40);
    paint.cyl(cx, 0.08, cz, R - 0.15, 0.02, TREAD_C, 40);
    this.floors.push((x, z) => (Math.hypot(x - cx, z - cz) < R - 0.1 ? 0.1 : null));
    // the drum keeps swimmers off it (they climb out at the steps)
    const drum: P2[] = [];
    for (let k = 0; k < 20; k++) { const t = (k / 20) * Math.PI * 2; drum.push([cx + Math.cos(t) * R, cz + Math.sin(t) * R]); }
    this.walls.push({ ring: drum, h: 0, base: -7, camH: 0, thin: false });
    const N = Math.round(R * 5), open = (t: number) => Math.cos(t) * this.n[0] + Math.sin(t) * this.n[1] < -0.6;
    const r0 = R - 0.12;
    for (let k = 0; k < N; k++) {
      const t0 = (k / N) * Math.PI * 2, t1 = ((k + 1) / N) * Math.PI * 2;
      if (open((t0 + t1) / 2)) continue;
      const p = (t: number, y: number) => new THREE.Vector3(cx + Math.cos(t) * r0, y, cz + Math.sin(t) * r0);
      steel.rod(p(t0, 0.1), p(t0, 1.1), 0.03, STEEL, 5);
      if (!open(t1)) steel.rod(p(t1, 0.1), p(t1, 1.1), 0.03, STEEL, 5);
      for (const y of [0.45, 0.8, 1.1]) steel.rod(p(t0, y), p(t1, y), 0.022, STEEL, 5);
      const ra = R - 0.25, rb = R + 0.05;
      this.walls.push({ ring: [[cx + Math.cos(t0) * ra, cz + Math.sin(t0) * ra], [cx + Math.cos(t1) * ra, cz + Math.sin(t1) * ra], [cx + Math.cos(t1) * rb, cz + Math.sin(t1) * rb], [cx + Math.cos(t0) * rb, cz + Math.sin(t0) * rb]], h: 1.1, base: 0, camH: 0, thin: true });
    }
  }

  /** marigold petals (the aarti's), thick at the top of the steps, thinning down them, and before the aarti building */
  private petals(): void {
    const at: [number, number, number][] = [];
    for (let k = 0; k < 1300; k++) {
      const r = (n: number) => rnd(k * 7.31 + n * 1.97);
      if (k < 900) {
        const step = Math.floor(Math.pow(r(1), 2.2) * 9);
        const u = U0 + 1 + r(2) * (U1 - U0 - 2), v = step * TREAD + 0.05 + r(3) * (TREAD - 0.1);
        if (r(4) < 0.35 && u < (U0 + U1) / 2) continue;          // more on the aarti side
        at.push([u, v, -(step + 1) * RISE + 0.004]);
      } else {
        const u = U1 + 3 + r(2) * 22, v = -6 + r(3) * 5.5;
        at.push([u, v, 0.07]);
      }
    }
    const geo = new THREE.CircleGeometry(0.018, 5).rotateX(-Math.PI / 2);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), at.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    const SH = ['#f08a1c', '#e8661a', '#f2a72a', '#d9501a'];
    at.forEach(([u, v, y], k) => {
      const [x, z] = this.at(u, v);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(k * 3.3) * 6.28);
      const s = 0.7 + rnd(k * 5.1) * 0.8;
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, 1, s * (0.6 + rnd(k) * 0.5)));
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, c.set(SH[k % 4]));
    });
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  /** jali: white concrete screens, crosses and squares cut through, between the red posts (u0, u1 each) */
  private jali(at: [number, number][]): void {
    if (!at.length) return;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const x = c.getContext('2d')!;
    x.fillStyle = '#e4ded2'; x.fillRect(0, 0, 256, 96);
    for (let k = 0; k < 400; k++) { x.fillStyle = `rgba(90,80,64,${rnd(k) * 0.12})`; x.fillRect(rnd(k * 2.1) * 256, rnd(k * 3.3) * 96, 3, 3); }
    // four panels of crosses, a frame round each (cut out: clearRect)
    for (let p = 0; p < 4; p++) {
      const ox = p * 64 + 6, oy = 8;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
        const cx = ox + 9 + i * 18, cy = oy + 8 + j * 20;
        x.clearRect(cx - 7, cy - 2, 14, 4); x.clearRect(cx - 2, cy - 7, 4, 14);
        x.clearRect(cx + 7, cy + 7, 4, 4);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
    const geos: THREE.BufferGeometry[] = [];
    for (const [u0, u1] of at) for (const dv of [-0.08, 0.08]) {
      const p = new THREE.PlaneGeometry(u1 - u0, 0.64);
      p.rotateY(this.face(0, 1));
      const [px, pz] = this.at((u0 + u1) / 2, GATE_V + dv);
      p.translate(px, 0.79 + 0.32, pz);
      geos.push(p);
    }
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.castShadow = true;
    this.group.add(m);
  }

  /**
   * The terrace in the parking: a raised platform walled in plaster, the wall to the gate painted (blue, the city's
   * murals, a yellow band "नगर निगम कानपुर"), its end rounded and painted yellow with "सोच बदलो स्वच्छ रहो"; red steps up
   * with steel railings; a tin shed on top, its roof red on steel trusses.
   */
  private terrace(g: Geo, paint: Geo, steel: Geo): void {
    const { u0, u1, v0, v1, h, R, su0, su1 } = TER;
    const vm = (v0 + v1) / 2;
    this.box(g, (u0 + u1) / 2, vm, 0, h, u1 - u0, v1 - v0, WHITE);
    const [cx, cz] = this.at(u0, vm);
    g.cyl(cx, 0, cz, R - 0.03, h, '#e0bf48', 32);
    // the deck: rough concrete slabs, a coping along the edges
    this.box(paint, (u0 + u1) / 2, vm, h, h + 0.04, u1 - u0, v1 - v0, '#b3aa9c');
    paint.cyl(cx, h, cz, R + 0.04, 0.05, '#b3aa9c', 32);
    this.course(paint, u0, u1, v1 - 0.15, h - 0.02, h + 0.08, 0.34, 1.2, '#a49c90', 901, { edge: 0.025, chip: 0.3 });
    // the painted faces: the front (to the gate) and the rounded end
    const front = this.muralFront(u1 - u0 - (u1 - su0));
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(su0 - u0, h), grimeMat({ map: front, roughness: 0.85 }, { dirt: 0.45, streak: 0.7, crack: 0.35, grain: 0.3, bump: 0.7 }));
    const [fx, fz] = this.at((u0 + su0) / 2, v1 + 0.012);
    fm.position.set(fx, h / 2, fz);
    fm.rotation.y = this.face(0, 1);
    fm.receiveShadow = true;
    const curve = new THREE.CylinderGeometry(R, R, h, 32, 1, true, Math.PI, Math.PI);
    curve.rotateY(this.ry);
    curve.translate(cx, h / 2, cz);
    const cm = new THREE.Mesh(curve, grimeMat({ map: this.muralCurve(Math.PI * R), roughness: 0.85 }, { dirt: 0.45, streak: 0.7, crack: 0.35, grain: 0.3, bump: 0.7 }));
    cm.receiveShadow = true;
    this.group.add(fm, cm);
    // the steps up, red, at the front's far end; steel railings both sides
    const N = 5, rise = (h + 0.04) / N, tread = 0.48, foot = v1 + N * tread;
    for (let j = 0; j < N; j++) {
      const va = foot - (j + 1) * tread, vb = foot - j * tread;
      this.course(g, su0, su1, (va + vb) / 2, 0, (j + 1) * rise, tread + 0.02, 1.4, j % 2 ? TREAD_C : '#a85546', 950 + j * 7, { edge: 0.025, chip: 0.25 });
    }
    for (const u of [su0 + 0.1, su1 - 0.1]) {
      for (const v of [foot, v1]) this.box(steel, u, v, v === foot ? 0 : h, (v === foot ? 0 : h) + 0.95, 0.05, 0.05, STEEL);
      steel.rod(this.v3(u, foot, 0.95), this.v3(u, v1, h + 0.95), 0.025, STEEL, 5);
    }
    this.floors.push((x, z) => {
      const [u, v] = this.local(x, z);
      if (u >= su0 && u <= su1 && v <= foot && v >= v1) return Math.min(N, Math.floor((foot - v) / tread) + 1) * rise;
      if ((u >= u0 && u <= u1 && v >= v0 && v <= v1) || Math.hypot(u - u0, v - vm) < R) return h + 0.04;
      return null;
    });
    // its walls: open at the steps (and, on top, nothing: walkers up there walk off the edge)
    const W = (ring: P2[]) => this.walls.push({ ring, h, base: 0, camH: 0, thin: true });
    W(this.ring(u0, su0, v1 - 0.1, v1 + 0.05)); W(this.ring(su1, u1, v1 - 0.1, v1 + 0.05));
    W(this.ring(u0, u1, v0 - 0.05, v0 + 0.1)); W(this.ring(u1 - 0.1, u1 + 0.05, v0, v1));
    for (let k = 0; k < 12; k++) {
      const t0 = Math.PI / 2 + (k / 12) * Math.PI, t1 = Math.PI / 2 + ((k + 1) / 12) * Math.PI;
      W([this.at(u0 + Math.cos(t0) * R, vm + Math.sin(t0) * R), this.at(u0 + Math.cos(t1) * R, vm + Math.sin(t1) * R),
        this.at(u0 + Math.cos(t1) * (R - 0.15), vm + Math.sin(t1) * (R - 0.15)), this.at(u0 + Math.cos(t0) * (R - 0.15), vm + Math.sin(t0) * (R - 0.15))]);
    }
    // a plaque before it: a white block, a black stone let into it
    this.rbox(g, u0 + 6, v1 + 3, 0, 1.3, 1.1, 0.5, WHITE, 977, { edge: 0.05, chip: 0.4 });
    this.box(steel, u0 + 6, v1 + 3 + 0.26, 0.3, 1.1, 0.7, 0.03, '#1b1b1b');
    this.walls.push({ ring: this.ring(u0 + 5.4, u0 + 6.6, v1 + 2.7, v1 + 3.3), h: 1.3, base: 0, camH: 0, thin: false });
    // the tin shed on top: steel posts, a truss along each side, the roof sloped to the back
    const sh = { u0: u0 + 2, u1: su0 - 1, v0: v0 + 1.5, v1: v1 - 1.5 };
    for (let u = sh.u0; u <= sh.u1 + 0.01; u += (sh.u1 - sh.u0) / 4) for (const v of [sh.v0, sh.v1]) {
      this.box(steel, u, v, h, h + (v === sh.v1 ? 3.3 : 2.8), 0.1, 0.1, '#4a4440');
      this.walls.push({ ring: this.ring(u - 0.08, u + 0.08, v - 0.08, v + 0.08), h: h + 3, base: h - 0.2, camH: 0, thin: true });
    }
    for (const [v, y] of [[sh.v1, h + 3.2], [sh.v0, h + 2.7]] as [number, number][]) this.truss(steel, sh.u0, sh.u1, v, y, 0.4);
    this.roof(sh.u0 - 0.5, sh.u1 + 0.5, sh.v0 - 0.6, sh.v1 + 0.8, h + 2.85, h + 3.45, '#a8443a', false);
  }

  /** a flat steel truss along u at v: chords top and bottom, a zigzag between */
  private truss(steel: Geo, u0: number, u1: number, v: number, top: number, d: number): void {
    steel.rod(this.v3(u0, v, top), this.v3(u1, v, top), 0.035, '#4a4440', 4);
    steel.rod(this.v3(u0, v, top - d), this.v3(u1, v, top - d), 0.035, '#4a4440', 4);
    const n = Math.max(2, Math.round((u1 - u0) / 0.6));
    for (let k = 0; k < n; k++) {
      const a = u0 + (k / n) * (u1 - u0), b = u0 + ((k + 1) / n) * (u1 - u0);
      steel.rod(this.v3(a, v, k % 2 ? top : top - d), this.v3(b, v, k % 2 ? top - d : top), 0.02, '#4a4440', 4);
    }
  }

  /**
   * A roof of corrugated sheet over u0..u1, v0..v1, from height yLow (at v0) to yHigh (at v1): the ribs run down the slope.
   * `tile`: the clay-tile profile sheet (rows of tile steps, salmon), else plain painted tin (faded red).
   */
  private roof(u0: number, u1: number, v0: number, v1: number, yLow: number, yHigh: number, color: string, tile: boolean): void {
    const W = u1 - u0, D = Math.hypot(v1 - v0, yHigh - yLow);
    const period = tile ? 0.22 : 0.15;
    const nu = Math.round(W / (period / 6)), nd = tile ? Math.round(D / 0.06) : 2;
    const geo = new THREE.PlaneGeometry(W, D, nu, nd);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      let z = Math.sin((x / period) * Math.PI * 2) * (tile ? 0.028 : 0.018);
      if (tile) z += (1 - ((y + D / 2) % 0.35) / 0.35) * 0.02;                      // each row of tiles stepped
      p.setZ(i, z);
    }
    geo.computeVertexNormals();
    geo.rotateX(-Math.PI / 2);                                                      // flat, ribs along z (down the slope)
    geo.rotateX(Math.atan2(yHigh - yLow, v1 - v0));
    const mat = grimeMat({ color: new THREE.Color(color), roughness: tile ? 0.85 : 0.6, metalness: tile ? 0 : 0.35, side: THREE.DoubleSide },
      { dirt: 0.7, streak: 0, crack: 0, grain: 0.35, bump: 0.4, edge: 0 });
    const m = new THREE.Mesh(geo, mat);
    const [x, z] = this.at((u0 + u1) / 2, (v0 + v1) / 2);
    m.position.set(x, (yLow + yHigh) / 2, z);
    // local -z points to v1 (up the slope): the frame's +v is the mesh's -z after the turn
    m.rotation.y = this.face(0, -1);
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
  }

  /** the terrace's front, painted: a blue wall, the river and its trees, a boy with a ball, a yellow band with the city's names */
  private muralFront(_w: number): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    const W = 2048, H = 190;
    c.width = W; c.height = H;
    const x = c.getContext('2d')!;
    const sky = x.createLinearGradient(0, 0, 0, H * 0.7);
    sky.addColorStop(0, '#2f7fd0'); sky.addColorStop(1, '#4f9ae0');
    x.fillStyle = sky; x.fillRect(0, 0, W, H * 0.72);
    // a low green horizon of bushes, the river a paler band
    x.fillStyle = '#7fb8e8'; x.fillRect(0, H * 0.5, W, H * 0.08);
    for (let k = 0; k < 90; k++) {
      x.fillStyle = k % 3 ? '#3f8a3a' : '#2e6f33';
      x.beginPath(); x.ellipse(rnd(k * 3.1) * W, H * 0.47, 14 + rnd(k) * 30, 6 + rnd(k * 2) * 10, 0, 0, Math.PI * 2); x.fill();
    }
    // a boy with a ball, a sadhu in blue: simple painted figures
    const fig = (fx: number, shirt: string) => {
      x.fillStyle = '#f2c79a'; x.beginPath(); x.arc(fx, H * 0.2, 9, 0, Math.PI * 2); x.fill();
      x.fillStyle = shirt; x.fillRect(fx - 9, H * 0.25, 18, 26);
      x.fillStyle = '#26314a'; x.fillRect(fx - 8, H * 0.25 + 26, 7, 22); x.fillRect(fx + 1, H * 0.25 + 26, 7, 22);
    };
    fig(W * 0.3, '#f0f0f0'); fig(W * 0.62, '#e9c43d');
    x.fillStyle = '#f2a232'; x.beginPath(); x.arc(W * 0.62 + 22, H * 0.14, 10, 0, Math.PI * 2); x.fill();
    // the yellow band, the names, a teal strip at the foot
    x.fillStyle = '#e6c544'; x.fillRect(0, H * 0.72, W, H * 0.2);
    x.fillStyle = '#1f6d6a'; x.fillRect(0, H * 0.92, W, H * 0.08);
    x.fillStyle = '#244a9a';
    x.font = "bold 30px 'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',sans-serif";
    x.textBaseline = 'middle';
    x.fillText('2020    नगर निगम - कानपुर', W * 0.05, H * 0.82);
    x.fillText('स्मार्ट सिटी कानपुर', W * 0.55, H * 0.82);
    this.weather(x, W, H, 1);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  /** the rounded end, painted yellow: "सोच बदलो स्वच्छ रहो" in blue, a green-and-teal foot, "स्मार्ट सिटी कानपुर" */
  private muralCurve(_len: number): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    const W = 2048, H = 142;
    c.width = W; c.height = H;
    const x = c.getContext('2d')!;
    x.fillStyle = '#e3c24a'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#1f5f66'; x.fillRect(0, H * 0.7, W, H * 0.3);
    for (let k = 0; k < 140; k++) {
      x.fillStyle = k % 2 ? '#3d8a4a' : '#5aa35a';
      x.beginPath(); x.ellipse(rnd(k * 1.7) * W, H * 0.7, 8 + rnd(k) * 16, 4 + rnd(k * 3) * 8, 0, Math.PI, Math.PI * 2); x.fill();
    }
    x.fillStyle = '#2149b0';
    x.font = "bold 70px 'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',sans-serif";
    x.textBaseline = 'middle'; x.textAlign = 'center';
    x.fillText('सोच बदलो   स्वच्छ रहो', W * 0.5, H * 0.36);
    x.fillStyle = '#f4efe2';
    x.font = "bold 26px 'Noto Sans Devanagari','Kohinoor Devanagari',sans-serif";
    x.fillText('स्मार्ट सिटी कानपुर', W * 0.5, H * 0.85);
    this.weather(x, W, H, 0.8);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  /** paint gone old: faded in patches, flaked to the plaster, dirt splashed up from the ground, rain run down from the top */
  private weather(x: CanvasRenderingContext2D, W: number, H: number, k: number): void {
    for (let i = 0; i < 160 * k; i++) {
      const px = rnd(i * 4.1) * W, py = rnd(i * 5.7) * H, r = 6 + rnd(i * 6.3) * 40;
      const gr = x.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, `rgba(236,230,216,${0.08 + rnd(i) * 0.18})`); gr.addColorStop(1, 'rgba(236,230,216,0)');
      x.fillStyle = gr; x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    for (let i = 0; i < 260 * k; i++) {                                  // flakes, to the plaster
      x.fillStyle = `rgba(222,216,204,${0.5 + rnd(i * 2.2) * 0.4})`;
      x.fillRect(rnd(i * 7.7) * W, rnd(i * 8.9) * H, 1 + rnd(i * 9.1) * 5, 1 + rnd(i * 3.9) * 3);
    }
    const dirt = x.createLinearGradient(0, H, 0, H * 0.7);
    dirt.addColorStop(0, 'rgba(95,78,55,0.45)'); dirt.addColorStop(1, 'rgba(95,78,55,0)');
    x.fillStyle = dirt; x.fillRect(0, H * 0.7, W, H * 0.3);
    for (let i = 0; i < 120 * k; i++) {
      const px = rnd(i * 3.3) * W, len = H * (0.15 + rnd(i * 1.3) * 0.5);
      const gr = x.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(40,36,30,0.22)'); gr.addColorStop(1, 'rgba(40,36,30,0)');
      x.fillStyle = gr; x.fillRect(px, 0, 2 + rnd(i) * 5, len);
    }
  }

  /** a planter: a long low bed, rounded ends, painted red with a red coping, heaped with shrubs of a few greens */
  private planter(paint: Geo, green: Geo, u: number, v: number, len: number, d: number, seed: number): void {
    const r = d / 2, flat = len - d;
    this.rbox(paint, u, v, 0, 0.45, flat, d, tint(PLANTER, seed), seed * 3, { edge: 0.04, chip: 0.4 });
    this.course(paint, u - flat / 2, u + flat / 2, v, 0.44, 0.52, d + 0.1, 0.9, RED2, seed * 5, { edge: 0.025, chip: 0.4 });
    for (const s of [-1, 1]) {
      const [x, z] = this.at(u + s * flat / 2, v);
      paint.cyl(x, 0, z, r, 0.45, PLANTER, 16);
      paint.cyl(x, 0.45, z, r + 0.05, 0.07, RED2, 16);
    }
    // the soil, dark under the leaves; then the shrubs, a lump every 40 cm or so
    this.box(green, u, v, 0.45, 0.6, flat + d * 0.6, d - 0.15, '#2c3a1e');
    const n = Math.round(len * 2.4);
    for (let k = 0; k < n; k++) {
      const a = (k + 0.5) / n, du = (a - 0.5) * (len - 0.55), dv = (rnd(seed * 31 + k) - 0.5) * (d - 0.7);
      const [x, z] = this.at(u + du, v + dv);
      const s = 0.36 + rnd(seed * 7 + k * 3) * 0.24;
      this.lumps.push([x, 0.62 + s * 0.45, z, s, rnd(seed * 3 + (k >> 2))]);
    }
  }

  /** a coconut palm: a ringed trunk leaning a little, a crown of drooping fronds, an old brown one hanging */
  private palm(bark: Geo, green: Geo, u: number, v: number, h: number, seed: number): void {
    const [x, z] = this.at(u, v);
    const la = rnd(seed * 3.3) * Math.PI * 2, lean = 0.3 + rnd(seed * 5.1) * 0.6;
    const pt = (t: number) => new THREE.Vector3(x + Math.cos(la) * lean * t * t, h * t, z + Math.sin(la) * lean * t * t);
    const N = 7;
    for (let k = 0; k < N; k++) {
      const a = pt(k / N), b = pt((k + 1) / N);
      bark.rod(a, b, 0.2 - 0.06 * (k / N), k % 2 ? '#7d6e5c' : '#8c7d68', 7);
      bark.cyl(b.x, b.y - 0.08, b.z, 0.2 - 0.06 * ((k + 1) / N) + 0.02, 0.08, '#6a5c4c', 7);
    }
    const top = pt(1);
    green.sphere(top.x, top.y, top.z, 0.3, '#5d5430', 1, 0.8, 1);
    const box = new THREE.BoxGeometry(0.62, 0.03, 1);
    const m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
    const F = 11;
    for (let f = 0; f < F; f++) {
      const ang = (f / F) * Math.PI * 2 + rnd(seed + f) * 0.4;
      const dead = f === 3;
      let e = dead ? -0.9 : 0.55 - rnd(seed * 2 + f) * 0.35;
      const p = top.clone();
      for (let s = 0; s < 4; s++) {
        const len = dead ? 0.75 : 0.85 - s * 0.08;
        const dir = new THREE.Vector3(Math.cos(ang) * Math.cos(e), Math.sin(e), Math.sin(ang) * Math.cos(e));
        const q = p.clone().addScaledVector(dir, len);
        m.lookAt(q, p, up);
        m.scale(new THREE.Vector3(1 - s * 0.2, 1, len));
        m.setPosition(p.clone().add(q).multiplyScalar(0.5));
        green.add(box, dead ? '#8a7442' : (f % 2 ? '#4a7a2e' : '#5b8a36'), m.clone());
        p.copy(q);
        e -= dead ? 0.15 : 0.32;
      }
    }
    this.walls.push({ ring: [[x - 0.25, z - 0.25], [x + 0.25, z - 0.25], [x + 0.25, z + 0.25], [x - 0.25, z + 0.25]], h: 3, base: 0, camH: 0, thin: true });
  }

  /** a breach in a wall running along u at v: the ends broken back to brick, the bottom of the wall left, rubble about */
  private breach(g: Geo, brick: Geo, u0: number, u1: number, v: number, th: number, h: number, rail: boolean): void {
    for (let k = 0; k < 6; k++) {
      const a = u0 + (k / 6) * (u1 - u0), b = u0 + ((k + 1) / 6) * (u1 - u0);
      const edge = Math.min(k, 5 - k);
      const top = edge === 0 ? h * (0.7 + rnd(u0 + k) * 0.3) : h * (0.15 + rnd(u0 * 2 + k) * 0.25);
      this.rbox(brick, (a + b) / 2, v, 0, top, b - a, th, '#a0503a', u0 * 3 + k, { edge: 0.06, jitter: 0.04, chip: 0.6 });
    }
    // the stumps of the railing's posts, bent
    if (rail) for (const u of [u0 + 0.3, u1 - 0.3]) this.box(g, u, v, 0.7, 1.0, 0.04, 0.04, '#1f2224');
    this.rubble(brick, g, (u0 + u1) / 2, v, u1 - u0, 1.8, u0);
  }

  /** broken bricks and lumps of plaster, scattered round (u, v) over lu by lv */
  private rubble(brick: Geo, g: Geo, u: number, v: number, lu: number, lv: number, seed: number): void {
    for (let k = 0; k < 18; k++) {
      const du = (rnd(seed * 1.3 + k) - 0.5) * lu, dv = (rnd(seed * 2.9 + k * 1.7) - 0.5) * lv;
      const [x, z] = this.at(u + du, v + dv);
      const s = 0.08 + rnd(seed + k * 4.1) * 0.18;
      const lump = k % 4 === 0;
      const [geo, m] = roughAt(x, s * 0.3, z, s * (lump ? 1.6 : 1.3), s * 0.6, s * (lump ? 1.2 : 0.6), seed * 3 + k, rnd(seed + k) * 3, { edge: s * 0.25, jitter: s * 0.12, chip: 0.7 });
      (lump ? g : brick).add(geo, lump ? '#c9c1b2' : '#9a4b36', m);
    }
  }

  /** the lanterns' glass, lit as the evening comes on */
  private lanterns(at: [number, number, number][]): void {
    const mat = new THREE.MeshStandardMaterial({ color: '#efe3c6', emissive: '#ffcf86', emissiveIntensity: 0, roughness: 0.4 });
    onNightLevel((k) => { mat.emissiveIntensity = k > 0.2 ? 0.4 + k * 1.4 : 0; });
    const geos: THREE.BufferGeometry[] = [];
    for (const [x, y, z] of at) {
      const b = new THREE.BoxGeometry(0.46, 0.44, 0.46);
      b.rotateY(this.ry);
      b.translate(x, y, z);
      geos.push(b);
    }
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    this.group.add(m);
  }

  /** the parking's shed: black steel posts and trusses, a roof of clay-tile sheet; the city's red board on its front; a low
   *  wall behind it painted in scallops of colour */
  private parkingShed(steel: Geo): void {
    const u0 = -34, u1 = -16, v0 = GATE_V - 13, v1 = GATE_V - 6;
    const POST = '#262728';
    for (let u = u0; u <= u1 + 0.01; u += 4.5) for (const v of [v0, v1]) { const [x, z] = this.at(u, v); steel.cyl(x, 0, z, 0.07, v === v1 ? 3.3 : 2.75, POST, 8); }
    this.truss(steel, u0 - 0.4, u1 + 0.4, v1, 3.35, 0.45);
    this.truss(steel, u0 - 0.4, u1 + 0.4, v0, 2.8, 0.45);
    for (let u = u0; u <= u1 + 0.01; u += 4.5) steel.rod(this.v3(u, v0, 2.8), this.v3(u, v1, 3.35), 0.04, POST, 4);
    this.roof(u0 - 1, u1 + 1, v0 - 0.6, v1 + 0.6, 2.82, 3.42, '#c8775a', true);
    // the board: "कानपुर नगर निगम पार्किंग स्थल", a P and a car
    const tex = banner(768, 96, '#c9302a', '#f0ece2', [{ text: 'कानपुर नगर निगम पार्किंग स्थल   🅿', size: 52, color: '#ffffff', y: 52 }]);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 0.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    const [sx, sz] = this.at(u0 + 5, v1 + 0.08);
    sign.position.set(sx, 2.95, sz);
    sign.rotation.y = this.face(0, 1);
    this.group.add(sign);
    // the low wall behind, scallops painted along it (yellow, green, orange, red on white), a red coping
    const c = document.createElement('canvas');
    c.width = 512; c.height = 64;
    const x = c.getContext('2d')!;
    x.fillStyle = '#e8e0d0'; x.fillRect(0, 0, 512, 64);
    const SC = ['#e9b934', '#4d9a52', '#e07a2e', '#c9433a', '#7fb2d6'];
    for (let k = 0; k < 8; k++) for (let j = 0; j < 3; j++) {
      x.fillStyle = SC[(k + j) % SC.length];
      x.beginPath(); x.arc(k * 64 + 32, 64, 30 - j * 9, Math.PI, 0); x.fill();
    }
    this.weather(x, 512, 64, 0.3);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set((u1 - u0 + 4) / 4, 1);
    const L = u1 - u0 + 4, wm = grimeMat({ map: t, roughness: 0.9 }, { dirt: 0.6, streak: 0.5, crack: 0.4, grain: 0.3 });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(L, 0.75, 0.3), wm);
    const [wx, wz] = this.at((u0 + u1) / 2, v0 - 1.2);
    wall.position.set(wx, 0.375, wz);
    wall.rotation.y = this.ry;
    wall.castShadow = wall.receiveShadow = true;
    const cop = new Geo();
    this.course(cop, u0 - 2, u1 + 2, v0 - 1.2, 0.75, 0.84, 0.38, 1.2, TRIM, 404, { edge: 0.025, chip: 0.3 });
    const copm = new THREE.Mesh(cop.build(), grimeMat({ vertexColors: true, roughness: 0.8 }, { dirt: 0.5, streak: 0.4, crack: 0.3 }));
    copm.castShadow = copm.receiveShadow = true;
    this.group.add(wall, copm);
    this.walls.push({ ring: this.ring(u0 - 2, u1 + 2, v0 - 1.4, v0 - 1.0), h: 0.84, base: 0, camH: 0, thin: true });
    for (let u = u0; u <= u1 + 0.01; u += 4.5) for (const v of [v0, v1]) this.walls.push({ ring: this.ring(u - 0.1, u + 0.1, v - 0.1, v + 0.1), h: 3, base: 0, camH: 0, thin: true });
  }

  /** dirt: dust and mud trodden into the paving, drifts along the walls and round the planters, the parking's ruts */
  private dirt(): THREE.Mesh {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!;
    for (let k = 0; k < 70; k++) {
      const px = 128 + (rnd(k * 1.7) - 0.5) * 150, py = 128 + (rnd(k * 2.3) - 0.5) * 150, r = 14 + rnd(k * 3.1) * 40;
      const gr = x.createRadialGradient(px, py, 0, px, py, r);
      const a = 0.08 + rnd(k * 4.7) * 0.12;
      gr.addColorStop(0, `rgba(92,74,52,${a})`);
      gr.addColorStop(1, 'rgba(92,74,52,0)');
      x.fillStyle = gr;
      x.fillRect(0, 0, 256, 256);
    }
    // fade it out to the edges, so no square shows
    x.globalCompositeOperation = 'destination-in';
    const fade = x.createRadialGradient(128, 128, 60, 128, 128, 128);
    fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = fade; x.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const spots: [number, number, number, number][] = [];       // u, v, along, across
    for (let k = 0; k < 16; k++) spots.push([-52 + k * 7.5 + rnd(k) * 3, GATE_V + 1.2, 6, 2.2]);          // along the boundary
    for (let k = 0; k < 14; k++) spots.push([-48 + rnd(k * 5) * 106, -32 + rnd(k * 6) * 28, 3 + rnd(k * 7) * 5, 2.5 + rnd(k * 8) * 3]);
    for (let k = 0; k < 10; k++) spots.push([-60 + rnd(k * 9) * 120, (GATE_V + PARK_V) / 2 + (rnd(k * 10) - 0.5) * 18, 8, 4]);   // the parking
    spots.push([2, GATE_V + 2.5, 6, 4], [2, GATE_V - 3, 8, 5], [-24, -16, 6, 4], [(U0 + U1) / 2, -2, 30, 2.5]);
    for (const u of [-53.5, 62.5]) for (let k = 0; k < 6; k++) spots.push([u, GATE_V + 3 + k * 6.3, 1.8, 6]);
    const geos: THREE.BufferGeometry[] = [];
    spots.forEach(([u, v, lu, lv], k) => {
      const p = new THREE.PlaneGeometry(lu, lv);
      p.rotateZ(rnd(k * 3.7) * 0.6 - 0.3);
      p.rotateX(-Math.PI / 2);
      p.rotateY(this.ry);
      const [px, pz] = this.at(u, v);
      p.translate(px, 0.075 + k * 0.0004, pz);
      geos.push(p);
    });
    const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.receiveShadow = true;
    m.renderOrder = 1;
    return m;
  }

  /** the promenade's paving: flags of pink sandstone in rows 60 cm wide, each a metre or so long and its own shade, a band
   *  of darker red every 6 m both ways */
  private paving(u0: number, u1: number, v0: number, v1: number): THREE.Mesh {
    const S = 1024, px = S / 6, c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d')!;
    x.fillStyle = '#5a3a30'; x.fillRect(0, 0, S, S);                       // the joints show through
    const SH = [[196, 152, 136], [186, 140, 124], [204, 164, 146], [178, 128, 112], [200, 158, 140], [170, 122, 108]];
    for (let r = 0; r < 10; r++) {
      let u = 0, i = 0;
      while (u < 6 - 0.01) {
        let L = 0.9 + rnd(r * 13.1 + i * 2.7) * 0.8;
        if (6 - (u + L) < 0.5) L = 6 - u;
        const [R, G, B] = SH[Math.floor(rnd(r * 7.3 + i * 5.1) * SH.length)];
        const l = 0.95 + rnd(r * 3.9 + i) * 0.1;
        x.fillStyle = `rgb(${R * l | 0},${G * l | 0},${B * l | 0})`;
        x.fillRect(u * px + 1.5, r * 0.6 * px + 1.5, L * px - 3, 0.6 * px - 3);
        u += L; i++;
      }
    }
    // the stone's grain: specks and faint veins
    for (let k = 0; k < 26000; k++) {
      const l = rnd(k * 1.31);
      x.fillStyle = l < 0.5 ? `rgba(120,70,60,${0.12 + l * 0.2})` : `rgba(240,214,200,${0.08 + (l - 0.5) * 0.2})`;
      x.fillRect(rnd(k * 2.17) * S, rnd(k * 3.71) * S, 1.5, 1.5);
    }
    x.strokeStyle = 'rgba(150,96,84,0.18)'; x.lineWidth = 1;
    for (let k = 0; k < 60; k++) { const y = rnd(k * 9.1) * S; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(S * 0.3, y + 10, S * 0.6, y - 12, S, y + 4); x.stroke(); }
    // the red bands, 35 cm, along two edges (the tiling makes a grid)
    const b = 0.35 * px;
    for (let k = 0; k < 9; k++) {
      const l = 0.88 + rnd(k * 3.3) * 0.16;
      x.fillStyle = `rgb(${150 * l | 0},${66 * l | 0},${54 * l | 0})`;
      x.fillRect(k * S / 9 + 1.5, 1.5, S / 9 - 3, b - 3);
      x.fillRect(1.5, k * S / 9 + 1.5, b - 3, S / 9 - 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const W = u1 - u0, D = v1 - v0;
    tex.repeat.set(W / 6, D / 6);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), grimeMat({ map: tex, roughness: 0.88 }, { dirt: 0.5, streak: 0, crack: 0.55, grain: 0.25, bump: 1.2 }));
    const [x0, z0] = this.at((u0 + u1) / 2, (v0 + v1) / 2);
    m.position.set(x0, 0.06, z0);
    m.rotation.set(-Math.PI / 2, this.ry, 0, 'YXZ');
    m.receiveShadow = true;
    return m;
  }

  /**
   * The gate, as it stands: a thick arch of faded terracotta on two pillars, its head stepped up in the middle, a hipped
   * cap over it; painted all over and the paint gone old: "अटल घाट" in maroon edged white across the head, dolphins
   * leaping in its corners, a trident and damru up each pillar, the Himalaya under them, a band of green leaves and blue
   * flowers round the feet. Black iron gates in it (the main pair swung open, the small one beside the middle pier shut),
   * red steps before it.
   */
  private gateArch(): void {
    const W = 10, H = 6.4, D = 1.3, GU = 2;
    const s = new THREE.Shape();
    s.moveTo(-W / 2, 0); s.lineTo(-3.75, 0); s.lineTo(-3.75, 3.3);
    s.quadraticCurveTo(-3.75, 4.2, -2.6, 4.2); s.lineTo(-2.6, 4.42); s.lineTo(-1.7, 4.42); s.lineTo(-1.7, 4.78);
    s.lineTo(1.7, 4.78); s.lineTo(1.7, 4.42); s.lineTo(2.6, 4.42); s.lineTo(2.6, 4.2);
    s.quadraticCurveTo(3.75, 4.2, 3.75, 3.3); s.lineTo(3.75, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 2, curveSegments: 10 });
    geo.translate(0, 0, -D / 2);
    // the caps' faces: the back (inside the grounds) first, then the front (to the parking); then the sides
    const caps = geo.groups[0].count, all = geo.attributes.position.count;
    geo.clearGroups();
    geo.addGroup(0, caps / 2, 2); geo.addGroup(caps / 2, caps / 2, 0); geo.addGroup(caps, all - caps, 1);
    const paintTex = (mirror: boolean) => {
      const t = new THREE.CanvasTexture(this.gateCanvas(W, H, mirror));
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      t.repeat.set(1 / W, 1 / H); t.offset.set(0.5, 0);
      return t;
    };
    const wear = { dirt: 0.4, streak: 0.8, crack: 0.45, grain: 0.25, bump: 0.9, edge: 0.4 };
    const mats = [grimeMat({ map: paintTex(false), roughness: 0.85 }, wear), grimeMat({ color: new THREE.Color(TERRA), roughness: 0.9 }, wear), grimeMat({ map: paintTex(true), roughness: 0.85 }, wear)];
    const arch = new THREE.Mesh(geo, mats);
    const [gx, gz] = this.at(GU, GATE_V);
    arch.position.set(gx, 0, gz);
    arch.rotation.y = this.face(0, -1);
    arch.castShadow = arch.receiveShadow = true;
    this.group.add(arch);
    // the cap: a slab overhanging all round, hipped up to a ridge; a finial
    const cap = new Geo();
    const pts: THREE.Vector3[] = [];
    for (const [hw, hd, y] of [[W / 2 + 0.6, D / 2 + 0.5, H], [W / 2 + 0.6, D / 2 + 0.5, H + 0.2], [W / 2 - 0.4, 0.22, H + 0.75]] as [number, number, number][]) {
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(new THREE.Vector3(sx * hw, y, sz * hd));
    }
    cap.add(new ConvexGeometry(pts), '#9a5640', new THREE.Matrix4().makeRotationY(this.ry).setPosition(gx, 0, gz));
    cap.rod(new THREE.Vector3(gx, H + 0.7, gz), new THREE.Vector3(gx, H + 1.4, gz), 0.03, '#6b6258', 4);
    const cm = new THREE.Mesh(cap.build(), grimeMat({ vertexColors: true, roughness: 0.9 }, { dirt: 0.8, streak: 0.6, crack: 0.5, grain: 0.3 }));
    cm.castShadow = cm.receiveShadow = true;
    this.group.add(cm);
    // red steps before and under it
    const stone = new Geo();
    this.course(stone, GU - W / 2 - 0.6, GU + W / 2 + 0.6, GATE_V - 1.4, 0, 0.12, 1.0, 1.4, RISER_C, 211, { edge: 0.025, chip: 0.3 });
    this.course(stone, GU - W / 2 - 0.3, GU + W / 2 + 0.3, GATE_V - 0.1, 0, 0.24, 1.8, 1.4, TREAD_C, 223, { edge: 0.025, chip: 0.3 });
    this.floors.push((x, z) => {
      const [u, v] = this.local(x, z);
      if (Math.abs(u - GU) > W / 2 + 0.6 || v < GATE_V - 1.9 || v > GATE_V + 0.8) return null;
      return v > GATE_V - 1.0 && Math.abs(u - GU) < W / 2 + 0.3 ? 0.24 : 0.12;
    });
    // the middle pier: terracotta, green at its foot
    const PU = GU + 1.6;
    this.rbox(stone, PU, GATE_V, 0.2, 1.4, 0.6, 0.6, '#3f8a62', 231, { edge: 0.04, chip: 0.4 });
    this.rbox(stone, PU, GATE_V, 1.4, 3.0, 0.6, 0.6, TERRA, 233, { edge: 0.04, chip: 0.4 });
    this.rbox(stone, PU, GATE_V, 3.0, 3.12, 0.7, 0.7, '#9a5640', 235, { edge: 0.03 });
    const sm = new THREE.Mesh(stone.build(), grimeMat({ vertexColors: true, roughness: 0.9 }, { dirt: 0.7, streak: 0.5, crack: 0.5, grain: 0.4 }));
    sm.castShadow = sm.receiveShadow = true;
    this.group.add(sm);
    // the iron gates: the pair (hinged on the pillar and the pier) swung back inside, the small one shut
    const iron = new Geo();
    const leaf = (hu: number, hv: number, du: number, dv: number, len: number) => {
      const P = (t: number, y: number) => { const [x, z] = this.at(hu + du * t, hv + dv * t); return new THREE.Vector3(x, y, z); };
      for (const y of [0.3, 1.2, 2.35]) iron.rod(P(0, y), P(len, y), 0.03, IRON, 4);
      for (let t = 0.04; t <= len; t += 0.1) iron.rod(P(t, 0.3), P(t, 2.35), 0.012, IRON, 4);
      for (const t of [0.02, len - 0.02]) iron.rod(P(t, 0.25), P(t, 2.45), 0.035, IRON, 4);
      // the bowed flourish across the middle
      for (let k = 0; k < 8; k++) {
        const a = k / 8, b = (k + 1) / 8, yy = (q: number) => 1.25 + 0.9 * (1 - Math.sin(q * Math.PI));
        iron.rod(P(0.1 + a * (len - 0.2), yy(a)), P(0.1 + b * (len - 0.2), yy(b)), 0.022, IRON, 4);
      }
      this.walls.push({ ring: [this.at(hu - dv * 0.03, hv - du * 0.03), this.at(hu + du * len - dv * 0.03, hv + dv * len - du * 0.03), this.at(hu + du * len + dv * 0.03, hv + dv * len + du * 0.03), this.at(hu + dv * 0.03, hv + du * 0.03)], h: 2.4, base: 0, camH: 0, thin: true });
    };
    leaf(GU - 3.7, GATE_V + D / 2 + 0.05, 0, 1, 2.6);
    leaf(PU - 0.35, GATE_V + D / 2 + 0.05, 0, 1, 2.6);
    leaf(PU + 0.3, GATE_V, 1, 0, GU + 3.75 - PU - 0.3);
    const im = new THREE.Mesh(iron.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5 }));
    im.castShadow = true;
    this.group.add(im);
    // "प्रवेश द्वार" on a little black board on the pier
    const tex = banner(256, 72, '#151515', '#d8d2c4', [{ text: 'प्रवेश द्वार', size: 40, color: '#f0ece0', y: 38 }]);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.18), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    const [sx, sz] = this.at(PU, GATE_V - 0.31);
    sign.position.set(sx, 2.5, sz);
    sign.rotation.y = this.face(0, -1);
    this.group.add(sign);
    for (const du of [-W / 2 + 0.62, W / 2 - 0.62]) this.walls.push({ ring: this.ring(GU + du - 0.62, GU + du + 0.62, GATE_V - D / 2, GATE_V + D / 2), h: H, base: 0, camH: H, thin: false, bullet: true });
    this.walls.push({ ring: this.ring(PU - 0.3, PU + 0.3, GATE_V - 0.3, GATE_V + 0.3), h: 3.1, base: 0, camH: 3.1, thin: false, bullet: true });
  }

  /** the gate's paint, W by H m (100 px a metre); `mirror` for its back face (read from inside) */
  private gateCanvas(W: number, H: number, mirror: boolean): HTMLCanvasElement {
    const P = 100, c = document.createElement('canvas');
    c.width = W * P; c.height = H * P;
    const x = c.getContext('2d')!;
    if (mirror) x.setTransform(-1, 0, 0, 1, W * P, 0);
    const X = (u: number) => (u + W / 2) * P, Y = (y: number) => (H - y) * P;
    const r = (n: number) => rnd(n * 3.17 + (mirror ? 0.5 : 0));
    x.fillStyle = TERRA; x.fillRect(0, 0, W * P, H * P);
    // the wash mottled: darker where it has weathered, paler and pinker where it has been patched
    for (let k = 0; k < 420; k++) {
      const px = r(k) * W * P, py = r(k + 999) * H * P, rr = 10 + r(k + 1999) * 70;
      const gr = x.createRadialGradient(px, py, 0, px, py, rr);
      const dark = r(k + 2999) < 0.55;
      gr.addColorStop(0, dark ? 'rgba(110,60,42,0.13)' : 'rgba(214,150,120,0.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gr; x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
    // the orange repaint, half over the pillars
    for (const [u0, u1] of [[-5, -3.75], [3.75, 5]]) {
      x.fillStyle = 'rgba(214,104,52,0.55)';
      x.beginPath(); x.moveTo(X(u0), Y(5.6));
      for (let k = 0; k <= 10; k++) x.lineTo(X(u0 + (u1 - u0) * k / 10), Y(5.6 - r(k + u0 * 7) * 0.4));
      for (let k = 10; k >= 0; k--) x.lineTo(X(u0 + (u1 - u0) * k / 10), Y(2.3 + r(k + u0 * 9) * 0.6));
      x.closePath(); x.fill();
    }
    // a darker line under the cap, and the head's edge
    x.fillStyle = 'rgba(120,58,40,0.6)'; x.fillRect(0, Y(H), W * P, 0.14 * P);
    // the names: maroon, edged in white
    x.font = `bold ${0.78 * P}px 'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    for (const [t, u] of [['अटल', -2.15], ['घाट', 2.35]] as [string, number][]) {
      x.lineWidth = 12; x.strokeStyle = '#f1ece2'; x.strokeText(t, X(u), Y(5.55));
      x.fillStyle = '#8a3324'; x.fillText(t, X(u), Y(5.55));
    }
    x.font = `bold ${0.2 * P}px 'Noto Sans Devanagari','Kohinoor Devanagari',sans-serif`;
    x.fillStyle = '#8a3324'; x.fillText('कानपुर', X(3.95), Y(5.42));
    // clouds swirled at the pillars' tops
    x.strokeStyle = 'rgba(240,236,228,0.8)'; x.lineWidth = 4;
    for (const u of [-4.4, 4.4]) for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(X(u - 0.3 + k * 0.3), Y(5.95), 12, Math.PI, 0); x.stroke(); }
    // stippled dots in the head, round the dolphins
    x.fillStyle = 'rgba(90,50,35,0.55)';
    for (let k = 0; k < 160; k++) { const u = (r(k + 77) - 0.5) * 6.6, y = 4.3 + r(k + 88) * 0.7; x.fillRect(X(u), Y(y), 3, 3); }
    // the dolphins, leaping from a splash toward the middle
    for (const [u, f] of [[-2.85, 1], [2.85, -1]] as [number, number][]) {
      x.save(); x.translate(X(u), Y(4.62)); x.scale(f, 1); x.rotate(-0.55);
      x.fillStyle = '#6fa1cc';
      x.beginPath(); x.moveTo(-62, 8); x.bezierCurveTo(-30, -26, 30, -24, 60, -4); x.lineTo(78, -10); x.lineTo(66, 2);
      x.bezierCurveTo(30, 14, -20, 16, -50, 20); x.lineTo(-74, 34); x.lineTo(-70, 12); x.closePath(); x.fill();
      x.fillStyle = '#e8eef2'; x.beginPath(); x.moveTo(-40, 14); x.bezierCurveTo(-5, 6, 30, 4, 58, -2); x.bezierCurveTo(30, 10, -5, 14, -40, 18); x.fill();
      x.fillStyle = '#2b3d55'; x.beginPath(); x.arc(44, -8, 3.5, 0, 7); x.fill();
      x.fillStyle = '#4f7fae'; x.beginPath(); x.moveTo(-8, -18); x.lineTo(4, -38); x.lineTo(12, -16); x.fill();
      x.restore();
      x.strokeStyle = 'rgba(220,238,246,0.85)'; x.lineWidth = 3;
      for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(X(u - f * 0.55), Y(4.3)); x.lineTo(X(u - f * (0.55 + (k - 3) * 0.08)), Y(4.3 + 0.2 + r(k + u) * 0.15)); x.stroke(); }
    }
    // up each pillar: a trident and a damru tied to it, white and grey; the Himalaya under them; leaves and flowers at the foot
    for (const u of [-4.38, 4.38]) {
      const cx = X(u);
      x.strokeStyle = '#efe9de'; x.lineWidth = 7; x.lineCap = 'round';
      x.beginPath(); x.moveTo(cx, Y(2.4)); x.lineTo(cx, Y(5.35)); x.stroke();
      x.beginPath(); x.moveTo(cx - 26, Y(5.4)); x.quadraticCurveTo(cx - 26, Y(5.0), cx, Y(5.0)); x.quadraticCurveTo(cx + 26, Y(5.0), cx + 26, Y(5.4)); x.stroke();
      x.fillStyle = '#efe9de';
      for (const dx of [-26, 0, 26]) { x.beginPath(); x.moveTo(cx + dx - 7, Y(5.36)); x.lineTo(cx + dx, Y(5.6)); x.lineTo(cx + dx + 7, Y(5.36)); x.fill(); }
      x.fillStyle = '#d9d2c4'; x.beginPath(); x.moveTo(cx - 24, Y(4.72)); x.lineTo(cx + 24, Y(4.72)); x.lineTo(cx - 24, Y(4.32)); x.lineTo(cx + 24, Y(4.32)); x.closePath(); x.fill();
      x.strokeStyle = '#7a4a3a'; x.lineWidth = 2; x.stroke();
      x.strokeStyle = '#d9d2c4'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx + 24, Y(4.52)); x.quadraticCurveTo(cx + 50, Y(4.3), cx + 30, Y(3.9)); x.stroke();
      // the mountains, snow on blue
      x.fillStyle = '#7f9fc0'; x.beginPath(); x.moveTo(cx - 60, Y(1.55)); x.lineTo(cx - 25, Y(2.35)); x.lineTo(cx, Y(1.9)); x.lineTo(cx + 25, Y(2.45)); x.lineTo(cx + 60, Y(1.55)); x.fill();
      x.fillStyle = '#e8eef4'; x.beginPath(); x.moveTo(cx - 36, Y(2.1)); x.lineTo(cx - 25, Y(2.35)); x.lineTo(cx - 14, Y(2.12)); x.fill();
      x.beginPath(); x.moveTo(cx + 12, Y(2.18)); x.lineTo(cx + 25, Y(2.45)); x.lineTo(cx + 38, Y(2.16)); x.fill();
      // the leaves, thick, and the blue-white flowers
      x.fillStyle = '#2f7656'; x.fillRect(X(u - 0.62), Y(1.55), 1.24 * P, 1.55 * P);
      for (let k = 0; k < 120; k++) {
        const lx = X(u - 0.6 + r(k + u * 13) * 1.2), ly = Y(r(k + u * 17) * 1.6);
        x.strokeStyle = k % 3 ? '#4ea072' : '#7cc497'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx + (r(k + 5) - 0.5) * 20, ly - 14 - r(k + 6) * 10); x.stroke();
      }
      for (let k = 0; k < 60; k++) { x.fillStyle = k % 2 ? '#cfe8f4' : '#a8d4ee'; x.beginPath(); x.arc(X(u - 0.55 + r(k + u * 23) * 1.1), Y(0.2 + r(k + u * 29) * 1.2), 3 + r(k) * 3, 0, 7); x.fill(); }
    }
    // the old paint flaking and the rain's dark runs from under the cap; mud splashed up the feet
    for (let k = 0; k < 500; k++) { x.fillStyle = `rgba(232,214,198,${0.35 + r(k + 501) * 0.4})`; x.fillRect(r(k + 503) * W * P, r(k + 507) * H * P, 1 + r(k + 509) * 6, 1 + r(k + 511) * 3); }
    for (let k = 0; k < 140; k++) {
      const px = r(k + 601) * W * P, len = (0.4 + r(k + 603) * 2.2) * P;
      const gr = x.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(50,32,26,0.28)'); gr.addColorStop(1, 'rgba(50,32,26,0)');
      x.fillStyle = gr; x.fillRect(px, 0, 2 + r(k + 605) * 6, len);
    }
    const mud = x.createLinearGradient(0, Y(0), 0, Y(0.6));
    mud.addColorStop(0, 'rgba(92,72,52,0.55)'); mud.addColorStop(1, 'rgba(92,72,52,0)');
    x.fillStyle = mud; x.fillRect(0, Y(0.6), W * P, 0.6 * P);
    return c;
  }

  /** the police chowki by the gate: a small cabin, blue and white, its board */
  private chowki(steel: Geo): void {
    const g = new Geo();
    const u = 12, v = GATE_V - 4;
    this.box(g, u, v, 0, 2.7, 3.2, 2.6, '#f1eee6');
    this.box(g, u, v, 0, 0.6, 3.25, 2.65, '#2f6db3');
    this.box(g, u, v, 2.7, 2.95, 3.6, 3.0, '#c8352c');
    this.box(g, u - 0.6, v - 1.31, 0, 2.1, 0.9, 0.04, '#6b4a30');
    this.box(steel, u + 0.8, v - 1.32, 1.1, 1.9, 0.9, 0.03, '#9fc2d8');
    const tex = banner(512, 128, '#c8352c', '#ffffff', [{ text: 'पुलिस चौकी  अटल घाट', size: 54, color: '#ffffff', y: 66 }]);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.75), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    const [sx, sz] = this.at(u, v - 1.34);
    sign.position.set(sx, 3.4, sz);
    sign.rotation.y = this.face(0, -1);
    this.box(g, u, v - 1.3, 2.95, 3.85, 3.1, 0.06, '#ffffff');
    this.group.add(new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })), sign);
    this.walls.push({ ring: this.ring(u - 1.6, u + 1.6, v - 1.3, v + 1.3), h: 3, base: 0, camH: 3, thin: false, bullet: true });
  }

  /** the tea stall: a tin-roofed counter, the stove and kettle, kulhads stacked, a board */
  private teaStall(g: Geo, steel: Geo): void {
    const u = -24, v = -20;
    this.box(g, u, v - 1.2, 0, 1.0, 3.0, 1.2, '#6f4a2e');                // the counter (facing the river)
    this.box(g, u, v - 1.2, 1.0, 1.05, 3.1, 1.3, '#cfc7b4');
    this.box(g, u, v - 2.6, 0, 2.3, 3.0, 0.1, '#7d6a52');                // the back
    for (const du of [-1.45, 1.45]) for (const dv of [-0.6, -2.6]) this.box(steel, u + du, v + dv, 0, 2.5, 0.07, 0.07, '#5a5f63');
    // the tin roof, sloped down toward the river
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.04, 3.0), new THREE.MeshStandardMaterial({ color: '#8b9396', metalness: 0.6, roughness: 0.5 }));
    const [rx, rz] = this.at(u, v - 1.3);
    roof.position.set(rx, 2.5, rz);
    roof.rotation.set(0, this.ry, 0);
    roof.rotateX(-0.12);
    roof.castShadow = true;
    this.group.add(roof);
    // the stove, the kettle, kulhads
    const [sx, sz] = this.at(u + 0.8, v - 1.2);
    steel.cyl(sx, 1.05, sz, 0.18, 0.18, '#2a2a2a', 10);
    steel.cyl(sx, 1.23, sz, 0.13, 0.2, '#b7b9b6', 10, 0.1);
    steel.rod(new THREE.Vector3(sx + 0.12, 1.35, sz), new THREE.Vector3(sx + 0.24, 1.42, sz), 0.015, '#b7b9b6', 4);
    for (let k = 0; k < 9; k++) {
      const [kx, kz] = this.at(u - 1.0 + (k % 3) * 0.12, v - 1.0 + Math.floor(k / 3) * 0.12);
      g.cyl(kx, 1.05, kz, 0.035, 0.08, '#a8552e', 7, 0.045);
    }
    const tex = banner(512, 160, '#f2c230', '#c8352c', [{ text: 'चाय  ☕', size: 70, color: '#8a1d12', y: 60 }, { text: 'गंगा किनारे वाली', size: 34, color: '#3a2a1a', y: 122 }]);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    const [bx, bz] = this.at(u, v - 0.55);
    sign.position.set(bx, 2.15, bz);
    sign.rotation.y = this.face(0, 1);
    this.group.add(sign);
    this.walls.push({ ring: this.ring(u - 1.5, u + 1.5, v - 2.65, v - 0.55), h: 2.5, base: 0, camH: 2.5, thin: false, bullet: true });
  }

  /** boats tied at the foot of the steps: wooden ones with orange canopies, two white speedboats */
  private addBoats(): void {
    const wood = (hull: string, band: string, arch: boolean) => {
      const g = new Geo();
      g.box(0, 0.25, 0, 1.7, 0.5, 6.2, hull);
      g.box(0, 0.52, 0, 1.75, 0.08, 6.3, band);
      g.box(0, 0.2, 0, 1.72, 0.08, 6.22, '#f0ece0');
      g.box(0, 0.35, 3.3, 0.9, 0.5, 0.6, hull);
      g.box(0, 0.35, -3.3, 0.9, 0.5, 0.6, hull);
      for (const z of [-2, 0, 2]) g.box(0, 0.55, z, 1.6, 0.06, 0.35, '#7a5236');
      // life jackets heaped in the middle, orange
      for (let k = 0; k < 5; k++) g.box((k % 2 - 0.5) * 0.5, 0.62 + (k >> 1) * 0.12, -0.8 + k * 0.3, 0.5, 0.12, 0.4, '#e8641e');
      if (arch) {
        // an arch of green and flowers over the middle (a wedding-boat's)
        for (let k = 0; k <= 12; k++) {
          const t = (k / 12) * Math.PI;
          g.sphere(Math.cos(t) * 0.85, 0.55 + Math.sin(t) * 1.6, 0.4, 0.17, k % 3 ? '#4f8a34' : (k % 2 ? '#e8d13a' : '#e04a6a'));
        }
      }
      return g;
    };
    const speed = () => {
      const g = new Geo();
      g.box(0, 0.3, 0, 1.6, 0.6, 4.6, '#f2f2ee');
      g.add(new THREE.ConeGeometry(0.8, 1.4, 4), '#f2f2ee', new THREE.Matrix4().makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationZ(Math.PI / 4)).setPosition(0, 0.3, 2.95));
      g.box(0, 0.62, -1.9, 0.5, 0.5, 0.4, '#222426');
      g.box(0, 0.7, 0.6, 1.0, 0.35, 0.08, '#9fc2d8');
      return g;
    };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    const put = (geo: Geo, u: number, v: number, turn: number, ph: number) => {
      const m = new THREE.Mesh(geo.build(), mat);
      const [x, z] = this.at(u, v);
      m.position.set(x, LEVEL - 0.25, z);
      m.rotation.y = this.face(Math.cos(turn), Math.sin(turn));
      m.castShadow = true;
      this.group.add(m);
      this.boats.push({ m, ph, y: LEVEL - 0.25 });
    };
    // moored side by side, bows to the bank, either side of the steps
    const W: [string, string, boolean][] = [['#2f6db3', '#c8352c', true], ['#c8352c', '#2f6db3', false], ['#c95a8c', '#2a8a9a', true],
      ['#2a8a9a', '#e7b52c', false], ['#2f6db3', '#e7b52c', false], ['#c8352c', '#f0ece0', true]];
    W.forEach(([h, b, arch], k) => {
      const u = k < 4 ? U0 - 3 - k * 2.3 : U1 + 9 + (k - 4) * 2.3;
      put(wood(h, b, arch), u, STEPS * TREAD + 4.5 + rnd(k * 3) * 0.6, Math.PI / 2 + (rnd(k * 5) - 0.5) * 0.25, k * 1.3);
    });
    put(speed(), U1 + 2, STEPS * TREAD + 3, -0.1, 2.1);
    put(speed(), U1 + 4.5, STEPS * TREAD + 4.5, -0.25, 0.7);
    void rnd;
  }

  update(dt: number): void {
    this.t += dt;
    for (const b of this.boats) {
      b.m.position.y = b.y + Math.sin(this.t * 1.3 + b.ph) * 0.05;
      b.m.rotation.z = Math.sin(this.t * 0.9 + b.ph) * 0.025;
    }
  }
}
