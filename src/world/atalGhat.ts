import * as THREE from 'three';
import { banner, Geo, rnd } from './geo';
import { LEVEL } from './ganga';
import { grimeMat } from './grime';
import { onNightLevel } from './night';
import { makeShrubs, makeTrees, TREE, type ShrubLump, type TreeSpot } from './trees';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapData, P2 } from './types';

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
const ORANGE = '#e0602a';
// the colours of the real ghat: red sandstone steps and bands, grey concrete, white walls trimmed in red
const RED = '#b65446', RED2 = '#a84b3e', NOSE = '#dcbcaa', PLANTER = '#b23a2f', CONC = '#a29e95', WHITE = '#e6e1d6', TRIM = '#b8362c';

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
    return new AtalGhat([mx + a[0] * k, mz + a[1] * k], a, n);
  }

  constructor(o: P2, a: P2, n: P2) {
    this.o = o; this.a = a; this.n = n;
    this.ry = Math.atan2(-a[1], a[0]);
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
  private v3(u: number, v: number, y: number): THREE.Vector3 { const [x, z] = this.at(u, v); return new THREE.Vector3(x, y, z); }
  private ring(u0: number, u1: number, v0: number, v1: number) { return [this.at(u0, v0), this.at(u1, v0), this.at(u1, v1), this.at(u0, v1)] as P2[]; }

  private build(): void {
    const g = new Geo(), steel = new Geo(), paint = new Geo(), brick = new Geo(), green = new Geo(), bark = new Geo();
    // ---- the grounds: the parking (dusty earth, packed hard), the promenade (grey concrete in red sandstone bands)
    this.box(g, 4, (GATE_V + PARK_V) / 2, 0, 0.04, 70, -PARK_V + GATE_V, '#b3a084');
    this.group.add(this.paving(-50, 60, GATE_V + 0.2, -0.5));
    // the promenade's river edge: a solid wall of old concrete from the paving down into the river (no gap to fall in)
    this.box(g, 5, -0.25, -10.6, 0.06, 110, 0.5, CONC);
    // ---- the riverside railing (stainless, three rails) on a red kerb, open over the steps
    for (const [u0, u1] of [[-50, U0], [U1, 60]] as [number, number][]) {
      this.box(paint, (u0 + u1) / 2, -0.3, 0, 0.3, u1 - u0, 0.35, RED2);
      for (let u = u0; u <= u1; u += 2) this.box(steel, u, -0.3, 0.3, 1.25, 0.06, 0.06, '#d9dde0');
      for (const y of [0.65, 0.95, 1.22]) this.box(steel, (u0 + u1) / 2, -0.3, y, y + 0.05, u1 - u0, 0.05, '#d9dde0');
      this.walls.push({ ring: this.ring(u0, u1, -0.5, -0.1), h: 1.25, base: 0, camH: 0, thin: true });
    }
    // ---- the steps: red sandstone, each a solid block down to the bed, a pale line along each step's edge
    for (let k = 0; k < STEPS; k++) {
      const top = -(k + 1) * RISE, v0 = k * TREAD;
      this.box(g, (U0 + U1) / 2, v0 + TREAD / 2, -10.6, top, U1 - U0, TREAD, k % 2 ? RED : RED2);
      this.box(paint, (U0 + U1) / 2, v0 + 0.035, top - 0.02, top + 0.006, U1 - U0, 0.07, NOSE);
    }
    // the side walls of the flight (grey concrete, a red coping), stepped down with it, and their railings
    for (const u of [U0 - 0.4, U1 + 0.4]) {
      for (let k = 0; k < STEPS; k += 1) {
        this.box(g, u, k * TREAD + TREAD / 2, -10.6, -(k + 1) * RISE + 0.55, 0.8, TREAD, CONC);
        this.box(paint, u, k * TREAD + TREAD / 2, -(k + 1) * RISE + 0.55, -(k + 1) * RISE + 0.6, 0.86, TREAD, RED2);
      }
      for (let k = 0; k <= STEPS; k += 3) this.box(steel, u, k * TREAD, -k * RISE + 0.6 - RISE, -k * RISE + 1.5 - RISE, 0.06, 0.06, '#d9dde0');
      steel.rod(this.v3(u, 0, 1.5), this.v3(u, STEPS * TREAD, 1.5 - STEPS * RISE), 0.03, '#d9dde0', 5);
      this.walls.push({ ring: this.ring(u - 0.4, u + 0.4, 0, STEPS * TREAD), h: 2, base: -7, camH: 0, thin: true });
    }
    // a middle handrail down the flight
    for (const u of [(U0 + U1) / 2 - 6, (U0 + U1) / 2 + 6]) {
      for (let k = 1; k < STEPS; k += 4) this.box(steel, u, k * TREAD, -(k + 1) * RISE, -(k + 1) * RISE + 0.95, 0.05, 0.05, '#d9dde0');
      steel.rod(this.v3(u, TREAD, 0.6), this.v3(u, (STEPS - 1) * TREAD, 0.65 - STEPS * RISE), 0.025, '#d9dde0', 5);
    }
    // walkable: the flight
    this.floors.push((x, z) => {
      const [u, v] = this.local(x, z);
      if (u < U0 || u > U1 || v < 0 || v > STEPS * TREAD) return null;
      return -(Math.floor(v / TREAD) + 1) * RISE;
    });
    // ---- the aarti building (downstream of the steps): two floors, white, red pillars and red bands, a railed roof
    {
      const u0 = U1 + 4, u1 = U1 + 24, v0 = -22, v1 = -6;
      this.box(g, (u0 + u1) / 2, (v0 + v1) / 2, 0, 3.3, u1 - u0, v1 - v0, WHITE);
      this.box(paint, (u0 + u1) / 2, (v0 + v1) / 2, 3.3, 3.6, u1 - u0 + 0.4, v1 - v0 + 0.4, TRIM);
      this.box(g, (u0 + u1) / 2, (v0 + v1) / 2 - 1, 3.6, 6.6, u1 - u0, v1 - v0 - 2, WHITE);
      this.box(paint, (u0 + u1) / 2, (v0 + v1) / 2 - 1, 6.6, 6.9, u1 - u0 + 0.4, v1 - v0 - 1.6, TRIM);
      this.box(paint, (u0 + u1) / 2, v1 + 0.02, 0, 0.5, u1 - u0, 0.05, TRIM);
      // red pillars down the front, upstairs too; between them dark doors and barred windows
      for (let u = u0 + 0.4; u <= u1 - 0.3; u += 2.4) {
        this.box(paint, u, v1 + 0.15, 0, 3.3, 0.7, 0.3, TRIM);
        this.box(paint, u, v1 - 1.85, 3.6, 6.6, 0.6, 0.3, TRIM);
      }
      for (let u = u0 + 1.6; u < u1 - 1; u += 2.4) {
        const door = Math.round((u - u0) / 2.4) % 3 === 1;
        if (door) this.box(steel, u, v1 + 0.03, 0, 2.3, 1.1, 0.04, '#2f4a3e');
        else { this.box(steel, u, v1 + 0.03, 1.0, 2.2, 1.0, 0.04, '#33383b'); for (let b = -0.4; b <= 0.41; b += 0.2) this.box(steel, u + b, v1 + 0.06, 1.0, 2.2, 0.025, 0.025, '#8c9296'); }
        this.box(steel, u, v1 - 1.97, 4.2, 5.8, 1.1, 0.04, '#2f4a3e');
      }
      for (let u = u0; u <= u1; u += 1.5) this.box(steel, u, v1 - 0.1, 3.6, 4.6, 0.05, 0.05, '#d9dde0');
      this.box(steel, (u0 + u1) / 2, v1 - 0.1, 4.55, 4.62, u1 - u0, 0.06, '#d9dde0');
      for (let u = u0; u <= u1; u += 1.5) this.box(steel, u, v1 - 2.1, 6.9, 7.9, 0.05, 0.05, '#d9dde0');
      this.box(steel, (u0 + u1) / 2, v1 - 2.1, 7.85, 7.92, u1 - u0, 0.06, '#d9dde0');
      // the red plinth steps in front, down to the promenade
      for (let k = 0; k < 3; k++) {
        this.box(g, (u0 + u1) / 2, v1 + 0.5 + k * 0.4, 0, 0.45 - k * 0.15, u1 - u0, 0.4, k % 2 ? RED : RED2);
        this.box(paint, (u0 + u1) / 2, v1 + 0.68 + k * 0.4, 0.43 - k * 0.15, 0.455 - k * 0.15, u1 - u0, 0.05, NOSE);
      }
      this.walls.push({ ring: this.ring(u0, u1, v0, v1), h: 7, base: 0, camH: 7, thin: false, bullet: true });
    }
    // ---- the viewing platform: round, out over the water on columns, its parapet painted blue (faded)
    {
      const pu = -32, pv = 4, R = 4.2;
      const [cx, cz] = this.at(pu, pv);
      g.cyl(cx, -0.45, cz, R, 0.45, CONC, 24);
      paint.cyl(cx, 0, cz, R - 0.3, 0.07, RED, 24);
      for (let k = 0; k < 24; k++) {
        const t = ((k + 0.5) / 24) * Math.PI * 2;
        if (Math.cos(t) * this.n[0] + Math.sin(t) * this.n[1] < -0.6) continue;       // open on the land side
        const x = cx + Math.cos(t) * (R - 0.1), z = cz + Math.sin(t) * (R - 0.1);
        paint.box(x, 0.5, z, 1.15, 1.0, 0.22, '#5e8fb5', -t + Math.PI / 2);
      }
      for (const [du, dv] of [[-2.4, -1], [2.4, -1], [-2.4, 2.4], [2.4, 2.4], [0, 3.4]]) {
        const [x, z] = this.at(pu + du, pv + dv);
        g.cyl(x, -10.6, z, 0.35, 10.2, CONC, 10);
      }
      this.floors.push((x, z) => (Math.hypot(x - cx, z - cz) < R - 0.2 ? 0 : null));
      for (let k = 0; k < 24; k++) {
        const t0 = (k / 24) * Math.PI * 2, t1 = ((k + 1) / 24) * Math.PI * 2;
        const back = Math.cos((t0 + t1) / 2) * this.n[0] + Math.sin((t0 + t1) / 2) * this.n[1] < -0.6;   // open on the land side
        if (back) continue;
        const r0 = R - 0.25, r1 = R + 0.05;
        this.walls.push({ ring: [[cx + Math.cos(t0) * r0, cz + Math.sin(t0) * r0], [cx + Math.cos(t1) * r0, cz + Math.sin(t1) * r0], [cx + Math.cos(t1) * r1, cz + Math.sin(t1) * r1], [cx + Math.cos(t0) * r1, cz + Math.sin(t0) * r1]], h: 1, base: 0, camH: 0, thin: true });
      }
    }
    // ---- planters: long low beds painted red, rounded at the ends, thick with shrubs; young trees in some
    const trees: TreeSpot[] = [];
    let i = 0;
    for (let u = -44; u < 56; u += 10) for (const v of [-30, -19]) {
      if (u > -32 && u < -14 && v === -19) continue;            // the tea stall's corner
      if (u > U1 + 1 && u < U1 + 27) continue;                 // the aarti building
      if (u > -6 && u < 10 && v === -30) continue;             // the path from the gate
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
      this.palm(bark, green, u + (rnd(u) - 0.5) * 2, -1.6, 6.5 + rnd(u * 1.7) * 2.5, pk++);
    }
    // and a few inland, between the planters
    for (const [u, v] of [[-40, -25], [-4, -24], [30, -34], [50, -24]] as [number, number][]) this.palm(bark, green, u, v, 7 + rnd(u * 2.9) * 2, pk++);
    // ---- big trees: a belt of neem and peepal behind the promenade, thick at both ends of the grounds, along the parking
    for (let u = -48; u < 60; u += 9) {
      if (u > -7 && u < 12) continue;                          // the gate's view
      trees.push([...this.at(u + (rnd(u + 1) - 0.5) * 4, -36 + rnd(u + 2) * 2), rnd(u * 2.3), rnd(u + 5) < 0.5 ? TREE.neem : TREE.avenue]);
    }
    for (const eu of [-59, 68]) for (let v = -6; v > PARK_V - 2; v -= 7) {
      trees.push([...this.at(eu + (rnd(v + eu) - 0.5) * 4, v + rnd(v * 3 + eu) * 3), rnd(v * 1.9 + eu), rnd(v + eu * 2) < 0.3 ? TREE.eucalyptus : rnd(v - eu) < 0.6 ? TREE.avenue : TREE.neem]);
    }
    for (let u = -50; u < 62; u += 13) trees.push([...this.at(u + rnd(u * 4) * 3, PARK_V - 4), rnd(u * 5.5), rnd(u * 6) < 0.5 ? TREE.neem : TREE.small]);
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
    // ---- the boundary: a low white wall, a red coping, a black railing, the gate in it; broken in two places
    const BREAKS: [number, number][] = [[-41, -37.4], [31, 33.8]];
    for (const [u0, u1] of [[-55, -3], [7, 64]] as [number, number][]) {
      for (const [a, b] of spans(u0, u1, BREAKS)) {
        this.box(g, (a + b) / 2, GATE_V, 0, 0.7, b - a, 0.35, WHITE);
        this.box(paint, (a + b) / 2, GATE_V, 0.7, 0.78, b - a, 0.42, TRIM);
        for (let u = a + 0.25; u < b; u += 0.5) this.box(steel, u, GATE_V, 0.78, 1.6, 0.04, 0.04, '#1f2224');
        this.box(steel, (a + b) / 2, GATE_V, 1.58, 1.64, b - a, 0.06, '#1f2224');
        this.box(steel, (a + b) / 2, GATE_V, 1.15, 1.19, b - a, 0.04, '#1f2224');
        for (let u = a; u <= b; u += 3) this.box(paint, Math.min(u, b - 0.2), GATE_V, 0, 1.75, 0.4, 0.42, TRIM);
        this.walls.push({ ring: this.ring(a, b, GATE_V - 0.2, GATE_V + 0.2), h: 1.6, base: 0, camH: 0, thin: true });
      }
    }
    for (const [a, b] of BREAKS) this.breach(g, brick, a, b, GATE_V, 0.35, 0.7, true);
    // the plaster fallen off here and there: the brick under it
    for (let k = 0; k < 14; k++) {
      const u = -52 + rnd(k * 9.1) * 112;
      if (u > -5 && u < 9) continue;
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
        this.box(plaster ? g : brick, u, (v0 + v1) / 2, 0, h, 0.35, v1 - v0 + 0.01, plaster ? '#cfc8ba' : '#a0503a');
        // broken teeth along the top
        if (!fallen) for (let j = 0; j < 3; j++) this.box(brick, u, v0 + (j + 0.5) * (v1 - v0) / 3, h, h + rnd(u + k * 3 + j) * 0.35, 0.35, (v1 - v0) / 3, '#a0503a');
        if (fallen) this.rubble(brick, g, u, (v0 + v1) / 2, 1.4, 2.6, k * 11 + u);
      }
      this.walls.push({ ring: this.ring(u - 0.2, u + 0.2, GATE_V, -0.3), h: 1.6, base: 0, camH: 0, thin: true });
    }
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

  /** a planter: a long low bed, rounded ends, painted red with a red coping, heaped with shrubs of a few greens */
  private planter(paint: Geo, green: Geo, u: number, v: number, len: number, d: number, seed: number): void {
    const r = d / 2, flat = len - d;
    this.box(paint, u, v, 0, 0.45, flat, d, PLANTER);
    this.box(paint, u, v, 0.45, 0.52, flat, d + 0.1, RED2);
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
      this.box(brick, (a + b) / 2, v, 0, top, b - a, th, '#a0503a');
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
      (lump ? g : brick).box(x, s * 0.3, z, s * (lump ? 1.6 : 1.3), s * 0.6, s * (lump ? 1.2 : 0.6), lump ? '#c9c1b2' : '#9a4b36', rnd(seed + k) * 3);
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

  /** the parking's shed: iron posts, a roof of red clay tiles; bikes stand under it */
  private parkingShed(steel: Geo): void {
    const u0 = -34, u1 = -16, v0 = GATE_V - 13, v1 = GATE_V - 6;
    for (let u = u0; u <= u1 + 0.01; u += 4.5) for (const v of [v0, v1]) this.box(steel, u, v, 0, v === v1 ? 3.2 : 2.6, 0.12, 0.12, '#6a3a2a');
    this.box(steel, (u0 + u1) / 2, v1, 3.1, 3.25, u1 - u0, 0.15, '#6a3a2a');
    this.box(steel, (u0 + u1) / 2, v0, 2.5, 2.65, u1 - u0, 0.15, '#6a3a2a');
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const x = c.getContext('2d')!;
    for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) {
      const gr = x.createLinearGradient(k * 32, 0, k * 32 + 32, 0);
      const l = 0.85 + rnd(r * 8 + k) * 0.2;
      gr.addColorStop(0, `rgb(${120 * l | 0},${42 * l | 0},${28 * l | 0})`);
      gr.addColorStop(0.5, `rgb(${196 * l | 0},${78 * l | 0},${50 * l | 0})`);
      gr.addColorStop(1, `rgb(${110 * l | 0},${38 * l | 0},${26 * l | 0})`);
      x.fillStyle = gr;
      x.fillRect(k * 32, r * 32, 32, 32);
      x.fillStyle = 'rgba(40,20,12,0.45)';
      x.fillRect(k * 32, r * 32 + 28, 32, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const W = u1 - u0 + 1.2, D = Math.hypot(v1 - v0 + 1.2, 0.6);
    tex.repeat.set(W / 2.2, D / 2.2);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W, 0.05, D), grimeMat({ map: tex, roughness: 0.85 }, { dirt: 0.7, streak: 0, crack: 0, grain: 0.3 }));
    const [rx, rz] = this.at((u0 + u1) / 2, (v0 + v1) / 2);
    roof.position.set(rx, 2.95, rz);
    roof.rotation.set(0, this.ry, 0);
    roof.rotateX(Math.atan2(0.6, v1 - v0) * (this.n[0] * this.a[1] - this.n[1] * this.a[0] > 0 ? -1 : 1));
    roof.castShadow = roof.receiveShadow = true;
    this.group.add(roof);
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

  /** the promenade's paving: grey concrete panels 6 m square, a band of red sandstone round each, cut in 1.5 m slabs */
  private paving(u0: number, u1: number, v0: number, v1: number): THREE.Mesh {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const x = c.getContext('2d')!;
    const px = 512 / 6;                            // px per m
    x.fillStyle = '#b4b5b0';
    x.fillRect(0, 0, 512, 512);
    // speckle: the aggregate in the concrete
    for (let k = 0; k < 9000; k++) {
      const l = 120 + rnd(k * 1.31) * 70 | 0;
      x.fillStyle = `rgba(${l},${l + 3},${l + 2},0.35)`;
      x.fillRect(rnd(k * 2.17) * 512, rnd(k * 3.71) * 512, 1.5, 1.5);
    }
    // each slab a little different
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      x.fillStyle = `rgba(${rnd(i * 5 + j) < 0.5 ? '60,58,52' : '220,220,214'},${0.03 + rnd(i * 7 + j * 3) * 0.07})`;
      x.fillRect(i * 1.5 * px, j * 1.5 * px, 1.5 * px, 1.5 * px);
    }
    x.strokeStyle = 'rgba(55,52,48,0.5)';
    x.lineWidth = 1.5;
    for (let k = 1; k < 4; k++) {
      x.beginPath(); x.moveTo(k * 1.5 * px, 0); x.lineTo(k * 1.5 * px, 512); x.stroke();
      x.beginPath(); x.moveTo(0, k * 1.5 * px); x.lineTo(512, k * 1.5 * px); x.stroke();
    }
    // the red band, 30 cm, on two sides (the tiling makes it a grid)
    const b = 0.3 * px;
    for (let k = 0; k < 20; k++) {
      const l = 0.9 + rnd(k * 3.3) * 0.15;
      x.fillStyle = `rgb(${150 * l | 0},${72 * l | 0},${58 * l | 0})`;
      x.fillRect(k * 512 / 20, 0, 512 / 20, b);
      x.fillRect(0, k * 512 / 20, b, 512 / 20);
    }
    x.fillStyle = 'rgba(50,30,25,0.5)';
    for (let k = 0; k < 20; k++) { x.fillRect(k * 512 / 20, 0, 1, b); x.fillRect(0, k * 512 / 20, b, 1); }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const W = u1 - u0, D = v1 - v0;
    tex.repeat.set(W / 6, D / 6);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), grimeMat({ map: tex, roughness: 0.9 }, { dirt: 0.45, streak: 0, crack: 0.6, grain: 0.2 }));
    const [x0, z0] = this.at((u0 + u1) / 2, (v0 + v1) / 2);
    m.position.set(x0, 0.06, z0);
    m.rotation.set(-Math.PI / 2, this.ry, 0, 'YXZ');
    m.receiveShadow = true;
    return m;
  }

  /** the gate: two orange pillars and an arch, the name across it, a trident on each pillar, dolphins in the corners */
  private gateArch(): void {
    const W = 10, H = 6.6, c = document.createElement('canvas');
    c.width = 640; c.height = 420;
    const x = c.getContext('2d')!;
    const sx = 64;           // px per m
    x.clearRect(0, 0, 640, 420);
    // the frame: pillars and the head, the arch's underside cut in scallops
    x.fillStyle = ORANGE;
    x.fillRect(0, 0, 640, 140);
    x.fillRect(0, 0, 1.25 * sx, 420);
    x.fillRect(640 - 1.25 * sx, 0, 1.25 * sx, 420);
    x.globalCompositeOperation = 'destination-out';
    x.beginPath();
    x.moveTo(1.25 * sx, 420); x.lineTo(1.25 * sx, 170);
    x.quadraticCurveTo(1.6 * sx, 150, 2.1 * sx, 150);
    for (let k = 0; k < 5; k++) { const a = 2.1 * sx + k * 1.16 * sx; x.quadraticCurveTo(a + 0.58 * sx, 105, a + 1.16 * sx, 150); }
    x.quadraticCurveTo(640 - 1.6 * sx, 150, 640 - 1.25 * sx, 170); x.lineTo(640 - 1.25 * sx, 420);
    x.closePath(); x.fill();
    x.globalCompositeOperation = 'source-over';
    // the roof's red rim and a darker band
    x.fillStyle = '#b8401c'; x.fillRect(0, 0, 640, 14);
    x.fillStyle = '#f2ece0'; x.fillRect(0, 14, 640, 4);
    // the name
    x.fillStyle = '#ffffff';
    x.font = "bold 92px 'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',sans-serif";
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('अटल', 200, 78);
    x.fillText('घाट', 440, 78);
    x.font = "bold 26px 'Noto Sans Devanagari','Kohinoor Devanagari',sans-serif";
    x.fillText('कानपुर', 580, 118);
    // tridents on the pillars
    x.strokeStyle = '#ffffff'; x.lineWidth = 6;
    for (const px of [40, 600]) {
      x.beginPath(); x.moveTo(px, 380); x.lineTo(px, 190);
      x.moveTo(px - 22, 205); x.quadraticCurveTo(px - 22, 240, px, 245); x.quadraticCurveTo(px + 22, 240, px + 22, 205);
      x.stroke();
      x.fillStyle = '#ffffff';
      x.beginPath(); x.arc(px, 300, 8, 0, Math.PI * 2); x.fill();
    }
    // dolphins in the arch's top corners
    x.fillStyle = '#7fb6de';
    for (const [px, flip] of [[120, 1], [520, -1]] as [number, number][]) {
      x.save(); x.translate(px, 128); x.scale(flip, 1);
      x.beginPath(); x.moveTo(-34, 10); x.quadraticCurveTo(-10, -26, 30, -6); x.quadraticCurveTo(40, 2, 28, 4);
      x.quadraticCurveTo(0, -4, -26, 16); x.lineTo(-38, 22); x.closePath(); x.fill();
      x.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 });
    const [gx, gz] = this.at(2, GATE_V);
    for (const dv of [-0.36, 0.36]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
      const [px, pz] = this.at(2, GATE_V + dv);
      plane.position.set(px, H / 2, pz);
      plane.rotation.y = this.face(0, dv < 0 ? -1 : 1);
      plane.castShadow = true;
      this.group.add(plane);
    }
    // the pillars' and the head's bulk between the two faces
    const g = new Geo();
    this.box(g, 2 - W / 2 + 0.62, GATE_V, 0, H, 1.25, 0.7, ORANGE);
    this.box(g, 2 + W / 2 - 0.62, GATE_V, 0, H, 1.25, 0.7, ORANGE);
    this.box(g, 2, GATE_V, H - 2.15, H, W, 0.7, ORANGE);
    this.box(g, 2, GATE_V, H, H + 0.2, W + 0.6, 1.2, '#b8401c');
    const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    m.castShadow = true;
    this.group.add(m);
    for (const du of [-W / 2 + 0.62, W / 2 - 0.62]) this.walls.push({ ring: this.ring(2 + du - 0.62, 2 + du + 0.62, GATE_V - 0.35, GATE_V + 0.35), h: H, base: 0, camH: H, thin: false, bullet: true });
    void gx; void gz;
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
