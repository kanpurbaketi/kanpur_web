import * as THREE from 'three';
import type { BsPark, Batch, mats } from './bsPark';
import { STAGE_F0, STAGE_F1, STAGE_H } from './bsPark';
import { halos, type LightSource } from './night';

/*
 The programme's venue in Brijendra Swaroop Park (stage 2 part 2; plans/12-stage2-part2.md), laid out after the
 user's map: three rings round the seating, one inside the other, and a gate through all of them.

   the outer kanat     a cloth sheet wall (2.4 m, striped panels on bamboo) round everything; its front corners cut
                       where the roads come close
   the inner kanat     a second sheet wall inside it; between the two, on the stage's right, the generator room
   the barrier         steel crowd fencing round the chairs, the sofas, the stage and the speakers; the poor crowd
                       stands between it and the inner kanat, and jumps it (mission 4)
   the gate            the marigold arch (bsPark.ts), then a corridor in through both sheets to the barrier's own gap
                       at the chairs: kanat walls from the arch to the outer sheet, steel barrier from there on (the poor
                       crowd stands either side of it in both bands, and climbs it at the VIPs: crowdControl.ts);
                       metal-detector frames at the outer gate; a staff gap in the corridor's right barrier, between the
                       two sheets, the way to the generator room
   inside              the speakers and a woofer stack left of the stage, two tents behind them, a kanat partition
                       right of the stage, a mixing desk at the back of the chairs
   the generator room  a brick shed with a tin roof, its door facing the inner kanat; the generator inside, its cables
                       under both sheets to the stage; diesel drums outside the door. The inner kanat's panel opposite
                       the door is the one that tears (beat 28)
   the night's lights  bulb strings along both kanats and the shamiana, two follow-spot stands: off until switched

 All in the park's own frame (x: the park's +x, to the left going in; f: in from the gate), built into the park's
 batches; its walls in world rings.
*/

type P2 = [number, number];
type Ctx = {
  B: Batch;
  M: ReturnType<typeof mats>;
  box: (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, ry?: number) => void;
  rod: (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, sides?: number) => void;
  V: (x: number, y: number, z: number) => THREE.Vector3;
};

/** the generator's place (in its room): f in from the gate, x across */
export const GEN_F = 45.5, GEN_X = -26;
const KANAT_H = 2.4, BARRIER_H = 1.1;

/** the rings (x, f), each an open polyline from one side of its gate round to the other */
export const OUTER: P2[] = [[-2.8, 4.5], [-17, 4.5], [-30, 12], [-30, 53.5], [26, 53.5], [26, 17], [18, 4.5], [2.8, 4.5]];
export const INNER: P2[] = [[-2.8, 8.5], [-21.5, 8.5], [-21.5, 43.2], [-21.5, 46.2], [-21.5, 49.5], [21.5, 49.5], [21.5, 8.5], [2.8, 8.5]];
export const BARRIER: P2[] = [[-2, 12.5], [-15, 12.5], [-15, 45.5], [16.5, 45.5], [16.5, 12.5], [2, 12.5]];
/** the corridor's barriers (x, f), from the outer sheet in to the barrier's gap; the right one broken by the staff gap */
export const CORRIDOR: P2[][] = [[[2.8, 4.5], [2.8, 12], [2, 12.5]], [[-2.8, 4.5], [-2.8, 5.9]], [[-2.8, 7.3], [-2.8, 12], [-2, 12.5]]];
/** the inner kanat's panel that tears (from, to), opposite the generator room's door */
// (its middle, f 44.7, is where the guard comes through it: stage2f.ts FLY; the hole in the torn cloth is there)
const TEAR: [P2, P2] = [[-21.5, 43.2], [-21.5, 46.2]];
/** the generator room: x0..x1, f0..f1; its door on the x1 wall, f from DOOR[0] to DOOR[1] */
const ROOM = { x0: -28.5, x1: -23.5, f0: 43, f1: 48 }, DOOR = [44.6, 45.9] as const, ROOM_H = 2.8;
/** the story's places at the generator room (x, f): where Lallan stands for each job and what he faces, where the baksa
 goes down, the exhaust's top */
export const SPOT = {
  panel: { stand: [-24.3, 46.6], face: [-23.6, 46.6] },
  cable: { stand: [-22.55, 45.0], face: [-22.4, 45.95] },
  genset: { stand: [-24.55, 45.6], face: [-26, 45.6] },
  baksa: [-22.9, 44.1],
  exhaust: [GEN_X - 0.3, 3.25, GEN_F - 0.9],
} as const;

export interface Venue {
  /** its lights for the city's LightPool (world; their intensity 0 while off); `onLights` is told when they change */
  readonly lightSources: LightSource[];
  onLights: (() => void) | null;
  /** turn the night's lights on or off (the bulb strings, the follow spots' lamps, the par cans' lenses) */
  setLights(on: boolean): void;
  readonly lightsOn: boolean;
  /** the torn panel: the whole one is shown until tear() (beat 28) */
  tear(): void;
  /** world points: the generator room's door (outside it), the outer gate, the staff gap, the barrier's gap */
  readonly genDoor: THREE.Vector3;
  readonly outerGate: THREE.Vector3;
  readonly staffGap: THREE.Vector3;
  readonly barrierGap: THREE.Vector3;
  /** the barrier's sides as world segments (where the poor crowd stands outside and jumps it) */
  readonly barrier: [THREE.Vector3, THREE.Vector3][];
  /** the corridor's barriers (world segments): the poor crowd climbs them at the VIPs */
  readonly corridor: [THREE.Vector3, THREE.Vector3][];
  /** the poor crowd's ground: is this world point between the barrier and the inner kanat? */
  inCrowdBand(x: number, z: number): boolean;
  /** the tear's collision wall's index in park.walls (taken out when it tears) */
  readonly tearWall: number;
}

export function buildVenue(park: BsPark, c: Ctx): Venue {
  const { B, box, rod, V } = c;
  const W = (x: number, f: number, y = 0) => park.at(f, x, y);
  const K = kanatMaterials();
  const wallSeg = (a: P2, b: P2, h: number, thick = 0.12): number => {
    const dx = b[0] - a[0], df = b[1] - a[1], L = Math.hypot(dx, df) || 1, nx = (-df / L) * thick / 2, nf = (dx / L) * thick / 2;
    const ring = [[a[0] + nx, a[1] + nf], [b[0] + nx, b[1] + nf], [b[0] - nx, b[1] - nf], [a[0] - nx, a[1] - nf]].map(([x, f]) => {
      const w = W(x, f);
      return [w.x, w.z] as P2;
    });
    park.walls.push({ ring, h, base: 0, camH: 0, thin: true });
    return park.walls.length - 1;
  };

  // ---------------- a kanat: a strip of cloth along a polyline, its panels' pattern repeating every 3 m, bamboo poles
  const sheetGeo = (a: P2, b: P2): THREE.BufferGeometry => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const g = new THREE.PlaneGeometry(L, KANAT_H);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 3);
    const ry = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return g.applyMatrix4(new THREE.Matrix4().makeRotationY(-ry).premultiply(new THREE.Matrix4().makeTranslation((a[0] + b[0]) / 2, KANAT_H / 2 + 0.05, (a[1] + b[1]) / 2)));
  };
  const kanat = (pts: P2[], skip?: [P2, P2]) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (skip && a === skip[0] && b === skip[1]) continue;
      B.add(sheetGeo(a, b), K.kanat, new THREE.Matrix4());
      wallSeg(a, b, KANAT_H);
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3));
      for (let k = 0; k <= n; k++) {
        const x = a[0] + (b[0] - a[0]) * k / n, f = a[1] + (b[1] - a[1]) * k / n;
        rod(V(x, 0, f), V(x, KANAT_H + 0.25, f), 0.035, c.M.bamboo, 5);
      }
      rod(V(a[0], KANAT_H + 0.1, a[1]), V(b[0], KANAT_H + 0.1, b[1]), 0.02, c.M.bamboo, 4);   // the rope along the top
    }
  };
  kanat(OUTER);
  const seg = (pts: P2[], i: number) => [pts[i], pts[i + 1]] as [P2, P2];
  kanat(INNER, [INNER[2], INNER[3]]);
  // the corridor from the arch to the outer sheet (barrier from there in: below)
  kanat([[2.8, 0], [2.8, 4.5]]);
  kanat([[-2.8, 0], [-2.8, 4.5]]);
  // the partition right of the stage, between it and the barrier's far side (the steps are inside it)
  kanat([[-10.6, STAGE_F1 - 4.5], [-10.6, 45.5]]);

  // the tear: a panel of its own, whole until tear(); its torn self hidden
  const [ta, tb] = TEAR;
  const whole = new THREE.Mesh(sheetGeo(ta, tb), K.kanat);
  const torn = new THREE.Mesh(sheetGeo(ta, tb), K.torn);
  torn.visible = false;
  for (const m of [whole, torn]) { m.castShadow = m.receiveShadow = true; park.group.add(m); }
  const tearWall = wallSeg(ta, tb, KANAT_H);
  void seg;

  // ---------------- the barrier: steel crowd fencing, panels 2.2 m, bars, angled feet; round the chairs, and the corridor's
  const fence = (pts: P2[]) => { for (let i = 0; i + 1 < pts.length; i++) fenceSeg(pts[i], pts[i + 1]); };
  const fenceSeg = (a: P2, b: P2) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.2));
    const ux = (b[0] - a[0]) / L, uf = (b[1] - a[1]) / L;
    for (let k = 0; k < n; k++) {
      const s0 = (k * L) / n + 0.04, s1 = ((k + 1) * L) / n - 0.04;
      const p = (s: number, y: number) => V(a[0] + ux * s, y, a[1] + uf * s);
      for (const y of [0.12, BARRIER_H]) rod(p(s0, y), p(s1, y), 0.022, K.galv, 6);
      for (const s of [s0, s1]) rod(p(s, 0.04), p(s, BARRIER_H), 0.022, K.galv, 6);
      for (let s = s0 + 0.13; s < s1 - 0.05; s += 0.13) rod(p(s, 0.12), p(s, BARRIER_H), 0.009, K.galv, 4);
      // the feet: a flat bar across under each end
      for (const s of [s0 + 0.05, s1 - 0.05]) { const q = p(s, 0.02); rod(V(q.x + uf * 0.35, 0.02, q.z - ux * 0.35), V(q.x - uf * 0.35, 0.02, q.z + ux * 0.35), 0.02, K.galv, 4); }
    }
    wallSeg(a, b, BARRIER_H, 0.1);
  };
  fence(BARRIER);
  for (const c of CORRIDOR) fence(c);

  // ---------------- the gate's security: two door-frame metal detectors at the outer gate, a table
  for (const x of [-1.2, 1.2]) {
    box(0.12, 2.15, 0.5, x - 0.45, 1.075, 4.5, K.dfmd); box(0.12, 2.15, 0.5, x + 0.45, 1.075, 4.5, K.dfmd);
    box(1.02, 0.18, 0.5, x, 2.2, 4.5, K.dfmd);
    box(0.5, 0.06, 0.02, x, 2.2, 4.24, K.dfmdLed);
  }
  box(1.2, 0.05, 0.6, 2.0, 0.76, 6.5, c.M.whiteCloth); for (const dx of [-0.5, 0.5]) for (const dz of [-0.25, 0.25]) box(0.04, 0.76, 0.04, 2.0 + dx, 0.38, 6.5 + dz, c.M.steel);

  // ---------------- the sound: a woofer stack and two line-array towers left of the stage; the mixing desk
  const SX = 11.3, SF = STAGE_F0 + 0.2;
  for (const [dx, k] of [[-0.65, 0], [0.65, 0], [-0.65, 1], [0.65, 1]] as const) {
    box(1.25, 0.72, 0.8, SX + dx, 0.36 + k * 0.73, SF, c.M.speaker);
    B.add(new THREE.CircleGeometry(0.27, 20).rotateY(Math.PI), c.M.cone, new THREE.Matrix4().makeTranslation(SX + dx, 0.36 + k * 0.73, SF - 0.41));
    B.add(new THREE.CircleGeometry(0.08, 12).rotateY(Math.PI), K.dustcap, new THREE.Matrix4().makeTranslation(SX + dx, 0.36 + k * 0.73, SF - 0.415));
  }
  for (const dx of [-0.65, 0.65]) {
    rod(V(SX + dx, 1.46, SF), V(SX + dx, 1.9, SF), 0.035, c.M.steel);
    for (let k = 0; k < 5; k++) {
      box(0.95, 0.3, 0.55, SX + dx, 2.05 + k * 0.31, SF + 0.05, c.M.speaker, 0);
      box(0.8, 0.12, 0.01, SX + dx, 2.05 + k * 0.31, SF - 0.23, K.grille);
    }
  }
  park.walls.push({ ring: park.ring(SX, SF, 2.7, 1.0), h: 3.5, base: 0, camH: 0, thin: false });
  // the mixing desk at the back of the chairs, under its own little canopy
  box(1.8, 0.08, 0.9, 6.2, 0.8, 12.9 + 0.9, K.desk); box(1.7, 0.75, 0.8, 6.2, 0.38, 13.8, K.deskCloth);
  box(1.4, 0.1, 0.6, 6.2, 0.9, 13.8, c.M.speaker, 0);
  for (const dx of [-0.95, 0.95]) for (const dz of [-0.5, 0.5]) rod(V(6.2 + dx, 0, 13.8 + dz), V(6.2 + dx, 2.3, 13.8 + dz), 0.025, c.M.bamboo);
  box(2.1, 0.03, 1.2, 6.2, 2.3, 13.8, c.M.pinkCloth);

  // ---------------- two tents behind the speakers (the green room and the tent house's store)
  for (const [x, f] of [[11.2, 40.4], [14.6, 40.4]] as const) tent(c, K, x, f);
  for (const [x, f] of [[11.2, 40.4], [14.6, 40.4]] as const) park.walls.push({ ring: park.ring(x, f, 3.0, 3.0), h: 2.6, base: 0, camH: 0, thin: false });

  // ---------------- the generator room: brick walls, a tin roof, the door toward the inner kanat
  const { x0, x1, f0, f1 } = ROOM, T = 0.23;
  const brick = (ax: number, af: number, bx: number, bf: number, h0 = 0, h1 = ROOM_H) => {
    const w = Math.abs(bx - ax) || T, d = Math.abs(bf - af) || T;
    const g = new THREE.BoxGeometry(w, h1 - h0, d);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(w, d) / 0.8, uv.getY(i) * (h1 - h0) / 0.8);
    B.add(g, K.brick, new THREE.Matrix4().makeTranslation((ax + bx) / 2, (h0 + h1) / 2, (af + bf) / 2));
    park.walls.push({ ring: park.ring((ax + bx) / 2, (af + bf) / 2, w, d), h: h1, base: h0, camH: h1, thin: false });
  };
  brick(x0, f0, x1, f0); brick(x0, f1, x1, f1); brick(x0, f0, x0, f1);
  brick(x1, f0, x1, DOOR[0]); brick(x1, DOOR[1], x1, f1); brick(x1, DOOR[0], x1, DOOR[1], 2.1, ROOM_H);
  // the roof: corrugated tin, sloping down to the back, overhanging
  const roof = new THREE.PlaneGeometry(x1 - x0 + 0.8, f1 - f0 + 0.6).rotateX(-Math.PI / 2);
  const ruv = roof.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i) * 3, ruv.getY(i) * 2);
  B.add(roof, K.tin, new THREE.Matrix4().makeRotationZ(-0.12).premultiply(new THREE.Matrix4().makeTranslation((x0 + x1) / 2, ROOM_H + 0.12, (f0 + f1) / 2)));
  // the door: a steel one, swung open into the room; the panel board inside beside it; a bulb over it
  box(0.04, 2.05, 1.25, x1 - 0.65, 1.03, DOOR[0] + 0.02, K.door, Math.PI / 2 - 0.3);
  box(0.5, 0.7, 0.18, x1 - 0.2, 1.5, DOOR[1] + 0.7, K.panel);
  box(0.03, 0.42, 0.14, x1 - 0.1, 1.5, DOOR[1] + 0.7, K.panelFace);
  // the generator, in on its trolley, long side along the room
  const GX = GEN_X, GF = GEN_F;
  box(1.4, 1.7, 3.2, GX, 1.25, GF, c.M.genset);
  box(1.6, 0.12, 3.6, GX, 0.38, GF, c.M.steel);
  for (const dx of [-0.75, 0.75]) for (const dz of [-1.3, 1.3]) B.add(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 14).rotateZ(Math.PI / 2), c.M.tyre, new THREE.Matrix4().makeTranslation(GX + dx, 0.3, GF + dz));
  rod(V(GX - 0.3, 2.1, GF - 0.9), V(GX - 0.3, ROOM_H + 0.4, GF - 0.9), 0.06, c.M.steel);   // the exhaust, out through the roof
  park.walls.push({ ring: park.ring(GX, GF, 1.7, 3.6), h: 2.1, base: 0, camH: 0, thin: false });
  // diesel drums: two behind the room, one tipped over by the way to its door
  for (const [x, f, tip] of [[-29.25, 44.2, 0], [-29.25, 44.9, 0], [-22.4, 42.6, 1]] as const) {
    const g = new THREE.CylinderGeometry(0.29, 0.29, 0.88, 16);
    const m = tip ? new THREE.Matrix4().makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(x, 0.29, f)) : new THREE.Matrix4().makeTranslation(x, 0.44, f);
    B.add(g, K.drum, m);
    park.walls.push({ ring: park.ring(x, f, 0.6, tip ? 0.9 : 0.6), h: tip ? 0.58 : 0.88, base: 0, camH: 0, thin: false });
  }
  // the cables: out of the door, under both sheets, along the barrier's far side to the stage
  for (let k = 0; k < 3; k++) {
    const o = k * 0.14;
    const cv = new THREE.CatmullRomCurve3([V(GX + 0.7, 0.7, GF + 0.6 + o), V(GX + 1.4, 0.04, GF + 0.2 + o), V(x1 + 0.2, 0.03, DOOR[0] + 0.6 + o), V(-21.5, 0.03, 46.2 + o), V(-15, 0.03, 44.8 - o),
      V(-10.6, 0.03, 44 - o), V(-7.6, 0.03, STAGE_F1 - 0.6 - o), V(-7.05, STAGE_H + 0.03, STAGE_F1 - 0.7 - o)]);
    B.add(new THREE.TubeGeometry(cv, 60, 0.025, 5), c.M.cable, new THREE.Matrix4());
  }

  // ---------------- the night's lights: bulb strings on the kanats' tops and the shamiana's edge, follow spots
  const bulbs: { x: number; y: number; z: number; color: THREE.Color; size: number; phase?: number }[] = [];
  const BULB = ['#ffd27a', '#ff6a3d', '#7ad0ff', '#9dff7a', '#ff7ae0'].map((h) => new THREE.Color(h));
  const string = (pts: P2[], y: number, step: number, phase: boolean) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < L; s += step) {
        const k = s / L, n = bulbs.length;
        bulbs.push({ x: a[0] + (b[0] - a[0]) * k, y: y - 0.12 * Math.sin((s % 3) / 3 * Math.PI), z: a[1] + (b[1] - a[1]) * k, color: BULB[n % BULB.length], size: 0.75, phase: phase ? (n % 4) / 4 : undefined });
      }
    }
  };
  string(OUTER, KANAT_H + 0.25, 1.0, true);
  string(INNER.filter((_, i) => i !== 3), KANAT_H + 0.25, 1.0, true);
  string([[-10, 14], [10, 14], [10, 34], [-10, 34], [-10, 14]], 4.15, 0.7, false);
  string([[-2.8, 0], [-2.8, 8.5]], KANAT_H + 0.3, 0.6, true); string([[2.8, 0], [2.8, 8.5]], KANAT_H + 0.3, 0.6, true);
  // the floods: halogens on the shamiana's corner poles, washes from the truss, the gate, the crowd's ground, the generator's bulb
  const SRC: [number, number, number, string, number, number][] = [   // x, f, y, colour, intensity, range
    [-10, 14, 4.1, '#ffe2b8', 140, 28], [10, 14, 4.1, '#ffe2b8', 140, 28], [-10, 34, 4.1, '#ffe2b8', 120, 26], [10, 34, 4.1, '#ffe2b8', 120, 26],
    [-4, STAGE_F0 + 0.3, 6.6, '#ff5fa8', 170, 16], [0, STAGE_F0 + 0.3, 6.6, '#ffc25a', 190, 16], [4, STAGE_F0 + 0.3, 6.6, '#6aa8ff', 170, 16],
    [0, 4.5, 4.6, '#ffd9a0', 90, 16], [-18.2, 29, 2.9, '#e8f0ff', 70, 16], [19, 29, 2.9, '#e8f0ff', 70, 16], [0, 47.5, 2.9, '#e8f0ff', 60, 16],
    [-23.2, (DOOR[0] + DOOR[1]) / 2, 2.75, '#ffd59a', 10, 7],
  ];
  const lightSources: LightSource[] = SRC.map(([x, f, y, col]) => { const w = W(x, f, y); return { x: w.x, y: w.y, z: w.z, color: new THREE.Color(col), intensity: 0, range: 1 }; });
  for (const [x, f, y, col, i] of SRC) bulbs.push({ x, y, z: f, color: new THREE.Color(col), size: i < 20 ? 0.5 : 1.6 });
  const bulbPts = halos(bulbs, 1.0);
  bulbPts.visible = false;
  bulbPts.frustumCulled = false;
  park.group.add(bulbPts);
  // the follow spots: on tripods at the back corners inside the barrier, turned to the stage
  const spotLamps: THREE.Mesh[] = [];
  for (const x of [-12.5, 13.5]) {
    const top = V(x, 3.1, 14.5);
    for (const [dx, dz] of [[0.6, 0], [-0.3, 0.5], [-0.3, -0.5]]) rod(V(x + dx, 0, 14.5 + dz), top, 0.025, c.M.blackMetal, 5);
    box(1.0, 2.0, 1.0, x, 1.0, 14.5, K.platform);       // a scaffold box for the operator to stand on
    const yaw = Math.atan2(0 - x, STAGE_F0 + 2 - 14.5);
    B.add(new THREE.CylinderGeometry(0.2, 0.16, 0.9, 12).rotateX(Math.PI / 2), c.M.blackMetal, new THREE.Matrix4().makeRotationY(yaw).premultiply(new THREE.Matrix4().makeTranslation(x, 3.35, 14.5)));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), K.lamp.clone());
    lens.position.set(x + Math.sin(yaw) * 0.46, 3.35, 14.5 + Math.cos(yaw) * 0.46);
    lens.rotation.y = yaw;
    park.group.add(lens);
    spotLamps.push(lens);
    park.walls.push({ ring: park.ring(x, 14.5, 1.1, 1.1), h: 2.0, base: 0, camH: 0, thin: false });
  }

  // ---------------- the world points the story wants
  const inv = new THREE.Matrix4();
  const local = (x: number, z: number): P2 => {
    park.group.updateMatrixWorld();
    inv.copy(park.group.matrixWorld).invert();
    const p = new THREE.Vector3(x, 0, z).applyMatrix4(inv);
    return [p.x, p.z];
  };
  let lightsOn = false;
  return {
    lightSources,
    onLights: null,
    setLights(on: boolean) {
      lightsOn = on;
      lightSources.forEach((s, i) => { s.intensity = on ? SRC[i][4] : 0; s.range = SRC[i][5]; });
      this.onLights?.();
      bulbPts.visible = on;
      for (const l of spotLamps) (l.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 3 : 0;
      (c.M.lens as THREE.MeshStandardMaterial).emissive.set(on ? '#fff1c8' : '#000000');
      (c.M.lens as THREE.MeshStandardMaterial).emissiveIntensity = on ? 2 : 0;
    },
    get lightsOn() { return lightsOn; },
    tear() { whole.visible = false; torn.visible = true; },
    genDoor: W(x1 + 1.0, (DOOR[0] + DOOR[1]) / 2),
    outerGate: W(0, 4.5),
    staffGap: W(-2.8, 6.6),
    barrierGap: W(0, 12.5),
    barrier: BARRIER.slice(0, -1).map((a, i) => [W(a[0], a[1]), W(BARRIER[i + 1][0], BARRIER[i + 1][1])] as [THREE.Vector3, THREE.Vector3]),
    corridor: CORRIDOR.flatMap((c) => c.slice(0, -1).map((a, i) => [W(a[0], a[1]), W(c[i + 1][0], c[i + 1][1])] as [THREE.Vector3, THREE.Vector3])),
    inCrowdBand(x: number, z: number) {
      const [lx, lf] = local(x, z);
      const inInner = lx > -21.5 && lx < 21.5 && lf > 8.5 && lf < 49.5;
      const inBarrier = lx > -15 && lx < 16.5 && lf > 12.5 && lf < 45.5;
      const inCorridor = Math.abs(lx) < 2.8 && lf < 12.5;
      return inInner && !inBarrier && !inCorridor;
    },
    tearWall,
  };
}

/** a 3 x 3 m tent: four poles, walls of striped canvas, a pyramid roof, the front's flap tied back */
function tent(c: Ctx, K: ReturnType<typeof kanatMaterials>, x: number, f: number): void {
  const { B, rod, V } = c, h = 2.2, r = 1.5;
  for (const [dx, df] of [[-r, -r], [r, -r], [r, r], [-r, r]]) rod(V(x + dx, 0, f + df), V(x + dx, h, f + df), 0.03, c.M.steel, 5);
  const side = (ax: number, af: number, bx: number, bf: number, ry: number, open = false) => {
    const L = Math.hypot(bx - ax, bf - af);
    if (open) {
      for (const s of [-1, 1]) B.add(new THREE.PlaneGeometry(L * 0.22, h).rotateY(ry), K.tent, new THREE.Matrix4().makeTranslation((ax + bx) / 2 + s * (bx - ax) * 0.39, h / 2, (af + bf) / 2 + s * (bf - af) * 0.39));
      return;
    }
    B.add(new THREE.PlaneGeometry(L, h).rotateY(ry), K.tent, new THREE.Matrix4().makeTranslation((ax + bx) / 2, h / 2, (af + bf) / 2));
  };
  side(x - r, f - r, x + r, f - r, 0, true);          // the front (toward the gate) open, the flaps tied back
  side(x - r, f + r, x + r, f + r, 0);
  side(x - r, f - r, x - r, f + r, Math.PI / 2);
  side(x + r, f - r, x + r, f + r, Math.PI / 2);
  const roof = new THREE.ConeGeometry(r * Math.SQRT2 + 0.15, 1.1, 4, 1, true).rotateY(Math.PI / 4);
  B.add(roof, K.tent, new THREE.Matrix4().makeTranslation(x, h + 0.55, f));
  B.add(new THREE.PlaneGeometry(r * 2 - 0.1, r * 2 - 0.1).rotateX(-Math.PI / 2), K.durrie, new THREE.Matrix4().makeTranslation(x, 0.02, f));
}

// ---------------------------------------------------------------- the materials, painted here

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  return [cv, cv.getContext('2d')!];
}
function tex(cv: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** one 3 m panel of kanat: the tent house's printed cloth, maroon and saffron and green, a border band top and
 bottom, a block-printed motif in the middle, dust up from the ground */
function paintKanat(x: CanvasRenderingContext2D, W: number, H: number): void {
  const cols = ['#9b1b30', '#e39a1b', '#9b1b30', '#2f6b3a'];
  const pw = W / 4;
  cols.forEach((col, i) => { x.fillStyle = col; x.fillRect(i * pw, 0, pw, H); });
  // the borders
  for (const y0 of [0, H - 34]) {
    x.fillStyle = '#f2e6c8'; x.fillRect(0, y0, W, 34);
    x.fillStyle = '#9b1b30';
    for (let i = 0; i < W; i += 16) { x.beginPath(); x.moveTo(i, y0 + 6); x.lineTo(i + 8, y0 + 28); x.lineTo(i + 16, y0 + 6); x.fill(); }
  }
  // a printed motif in each panel: a paisley-ish drop and dots
  for (let i = 0; i < 4; i++) {
    const cx = i * pw + pw / 2;
    for (let y = 80; y < H - 60; y += 70) {
      x.fillStyle = i % 2 ? '#9b1b30' : '#f2e6c8';
      x.beginPath(); x.ellipse(cx, y, 9, 15, 0.4, 0, 7); x.fill();
      x.beginPath(); x.arc(cx - 16, y + 22, 3, 0, 7); x.arc(cx + 16, y + 22, 3, 0, 7); x.fill();
    }
  }
  // seams between the panels, dust and stains from the ground up
  x.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 1; i < 4; i++) x.fillRect(i * pw - 1, 0, 2, H);
  const g = x.createLinearGradient(0, H, 0, H * 0.65);
  g.addColorStop(0, 'rgba(110,88,60,0.55)'); g.addColorStop(1, 'rgba(110,88,60,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
}

function kanatMaterials() {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  // the kanat: flipY means the canvas' top is the sheet's top
  const [kc, kx] = canvas(256, 256);
  paintKanat(kx, 256, 256);
  const kanatTex = tex(kc);
  // the torn one: the same cloth with a ragged hole a man went through, hanging flaps
  const [tc, tx] = canvas(256, 256);
  paintKanat(tx, 256, 256);
  // the hole in the panel's middle, chest high, as big as the man and ragged; round it the cloth's frayed edge, darker
  // (its threads, its shadow), and rips running out from it
  const cx = 128, cy = 146;
  const ragged = (grow: number) => {
    tx.beginPath();
    for (let k = 0; k <= 28; k++) {
      const a = (k / 28) * Math.PI * 2, r = ((k % 2 ? 44 : 66) * (0.8 + 0.4 * Math.abs(Math.sin(k * 7.3))) + grow);
      tx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 1.3);
    }
    tx.closePath();
  };
  ragged(7); tx.fillStyle = 'rgba(40,24,16,0.5)'; tx.fill();
  ragged(3); tx.fillStyle = 'rgba(235,225,200,0.55)'; tx.fill();
  tx.globalCompositeOperation = 'destination-out';
  ragged(0); tx.fill();
  tx.lineCap = 'round';
  for (const [a, len, w] of [[0.5, 46, 5], [2.3, 38, 4], [3.6, 52, 5], [5.4, 34, 4], [1.5, 30, 3]]) {   // rips out from it
    tx.lineWidth = w;
    tx.beginPath();
    tx.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 60);
    tx.lineTo(cx + Math.cos(a + 0.12) * (40 + len), cy + Math.sin(a + 0.12) * (60 + len));
    tx.stroke();
  }
  tx.globalCompositeOperation = 'source-over';
  const tornTex = tex(tc);
  const [bc, bx] = canvas(128, 128);
  bx.fillStyle = '#8d8578'; bx.fillRect(0, 0, 128, 128);          // old mortar, grey with dirt
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < 8; r++) for (let k = 0; k < 4; k++) {
    const off = r % 2 ? 16 : 0;
    const v = 95 + Math.floor(rnd() * 35);
    bx.fillStyle = `rgb(${v + 38},${v - 8},${v - 30})`;
    bx.fillRect(((k * 32 + off) % 128) + 1, r * 16 + 1, 30, 14);
  }
  const soot = bx.createLinearGradient(0, 128, 0, 60);            // damp and dirt up from the ground
  soot.addColorStop(0, 'rgba(50,40,30,0.45)'); soot.addColorStop(1, 'rgba(50,40,30,0)');
  bx.fillStyle = soot; bx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) { bx.fillStyle = rnd() < 0.5 ? 'rgba(30,25,20,0.18)' : 'rgba(220,210,190,0.1)'; bx.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 3, 1 + rnd() * 3); }
  const brickTex = tex(bc);
  const [rc, rx] = canvas(128, 128);
  for (let i = 0; i < 128; i++) { const v = 120 + 40 * Math.sin((i / 128) * Math.PI * 2 * 8); rx.fillStyle = `rgb(${v},${v + 4},${v + 8})`; rx.fillRect(i, 0, 1, 128); }
  for (let i = 0; i < 30; i++) { rx.fillStyle = `rgba(130,70,30,${0.2 + ((i * 37) % 10) / 25})`; rx.fillRect((i * 53) % 128, (i * 91) % 128, 4 + (i * 7) % 18, 4 + (i * 11) % 12); }
  const tinTex = tex(rc);
  const [sc, sx] = canvas(128, 128);
  for (let i = 0; i < 128; i += 16) { sx.fillStyle = (i / 16) % 2 ? '#f2ede0' : '#b3262e'; sx.fillRect(i, 0, 16, 128); }
  const tentTex = tex(sc); tentTex.repeat.set(2, 1);
  const [dc, dx] = canvas(64, 64);
  for (let i = 0; i < 64; i += 8) { dx.fillStyle = (i / 8) % 2 ? '#2b4f8a' : '#c0392b'; dx.fillRect(0, i, 64, 8); }
  const durrieTex = tex(dc); durrieTex.repeat.set(3, 3);
  return {
    kanat: std({ map: kanatTex, side: THREE.DoubleSide }),
    torn: std({ map: tornTex, side: THREE.DoubleSide, alphaTest: 0.5 }),
    galv: std({ color: '#a9adb0', metalness: 0.75, roughness: 0.4 }),
    dfmd: std({ color: '#5f6670', metalness: 0.3, roughness: 0.5 }),
    dfmdLed: std({ color: '#1a1a1a', emissive: '#30ff60', emissiveIntensity: 0.8 }),
    dustcap: std({ color: '#111111', roughness: 0.4 }),
    grille: std({ color: '#2a2a2a', metalness: 0.5, roughness: 0.5 }),
    desk: std({ color: '#3b3b3b' }),
    deskCloth: std({ color: '#1d1d1d' }),
    brick: std({ map: brickTex }),
    tin: std({ map: tinTex, metalness: 0.4, roughness: 0.6, side: THREE.DoubleSide }),
    door: std({ color: '#3f5f7a', metalness: 0.5, roughness: 0.6 }),
    panel: std({ color: '#8a8f94', metalness: 0.5, roughness: 0.5 }),
    panelFace: std({ color: '#cfcfcf' }),
    drum: std({ color: '#2f5aa8', metalness: 0.5, roughness: 0.55 }),
    tent: std({ map: tentTex, side: THREE.DoubleSide }),
    durrie: std({ map: durrieTex }),
    platform: std({ color: '#6b6f74', metalness: 0.6, roughness: 0.5 }),
    lamp: std({ color: '#222222', emissive: '#fff4d6', emissiveIntensity: 0 }),
  };
}
