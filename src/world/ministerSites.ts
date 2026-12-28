import * as THREE from 'three';
import type { CollisionWorld } from '../player/collide';
import { addFigures, type Pose, type Spot } from './figures';
import { banner, Geo, litMat, rnd } from './geo';
import { grimeMat } from './grime';
import { clearForRally, SISAMAU_K } from './sisamauBazar';
import { canvasTex } from './srinivasHome';
import type { MapData, P2 } from './types';

/*
 Stage 6's places (the user's script, 2026-12-26), both made up, as are the names on them:
   the bungalow   the minister's (Sharma ji, stage 2's): on open ground of Harsh Nagar's map, on the lane from BS Park to
                  the stadium (its north-west side: the metro's viaduct runs down the other). A white wall with a railing, an iron gate between lamp pillars with a guard's cabin either
                  side, a drive to a porch on round columns, two storeys behind it; lawns with a fountain on one side and
                  a garden seat under a tree on the other (where the girl tells Lallan the rest); his cars on the forecourt
   the rally      the opposition's, in Sisamau Bazar (sisamauBazar.ts): a stretch of the bazaar's main street shut at
                  both ends. The stage across it with its backdrop, a podium, chairs; bunting and flags across; the PA's
                  stacks, a sound desk, a generator (what the security get behind when the shooting starts); the way in at
                  the far end through a door-frame metal detector between bamboo barricades. Past the way in, on the left,
                  the cross lane: the cake comes down it, and the two run off up it
 The bungalow in a frame of its own (s along its lane, d from the lane's middle into the lot); the rally in the bazaar's
 (s along the main street, d into the block: SISAMAU_K).
*/

interface Frame { o: P2; u: P2; w: P2 }
const at = (f: Frame, s: number, d: number): P2 => [f.o[0] + f.u[0] * s + f.w[0] * d, f.o[1] + f.u[1] * s + f.w[1] * d];
const ring = (f: Frame, s0: number, s1: number, d0: number, d1: number): P2[] => [at(f, s0, d0), at(f, s1, d0), at(f, s1, d1), at(f, s0, d1)];
const local = (f: Frame, x: number, z: number): [number, number] => [(x - f.o[0]) * f.u[0] + (z - f.o[1]) * f.u[1], (x - f.o[0]) * f.w[0] + (z - f.o[1]) * f.w[1]];
/** a heading (rotation.y) that faces along (fx, fz) */
const head = (f: P2): number => Math.atan2(-f[0], -f[1]);
const neg = (p: P2): P2 => [-p[0], -p[1]];
const V = (f: Frame, s: number, d: number, y = 0): THREE.Vector3 => { const [x, z] = at(f, s, d); return new THREE.Vector3(x, y, z); };

// ------------------------------------------------------------------------------------------------ the bungalow
const B: Frame = { o: [256, -355.7], u: [0.76, -0.65], w: [-0.65, -0.76] };
const B_S1 = 66, B_WALL = 4.6, B_D1 = 58, B_GATE: [number, number] = [30, 36];
const HOUSE: [number, number, number, number] = [12, 54, 34, 52], PORCH: [number, number, number, number] = [27, 39, 28.4, 34];
const inLot = (x: number, z: number, pad = 0): boolean => { const [s, d] = local(B, x, z); return s > -pad && s < B_S1 + pad && d > B_WALL - 0.4 - pad && d < B_D1 + pad; };

// ------------------------------------------------------------------------------------------------ the rally
/** the bazaar's block as a frame (the main street's middle is at d = R_MID) */
const R: Frame = { o: SISAMAU_K.at(0, 0), u: SISAMAU_K.u, w: SISAMAU_K.n };
const R_MID = SISAMAU_K.road, R_HALF = SISAMAU_K.half;
const BACK_S = 50.6, ST_S0 = 53, ST_S1 = 59.5, ST_D0 = -4.0, ST_D1 = 3.2, ST_H = 1.1, ENT_S = 89;
/** the way in: the metal detector's frame, east of the street's middle (the carpet runs from it to the stage's steps) */
const DOOR: [number, number] = [1.3, 2.9];
const STEPS: [number, number, number, number] = [ST_S1, ST_S1 + 1.6, 1.5, 3.1];
const CROSS = SISAMAU_K.cross, LANE2 = SISAMAU_K.lane2, LANE_END = SISAMAU_K.end;
/** what the security get down behind (s, d of where a man kneels: on its far side from the stage) */
const COVER: [number, number][] = [[62.4, -4.5], [62.4, 4.0], [69.6, 3.9], [75.4, -3.9], [82.6, 3.7], [87.2, -4.0], [90.3, -2.4], [90.3, 0.2]];

/** nothing of the city's on the bungalow's lot */
export const ministerGround = (x: number, z: number): boolean => inLot(x, z);
/** before the city is built: the map's sheds off the lot; the bazaar's main street clear before its houses where the rally stands */
export function dressMinister(map: MapData): void {
  map.buildings = map.buildings.filter((b) => !b.pts.some(([x, z]) => inLot(x, z, 1.5)));
  clearForRally(BACK_S - 3, ENT_S + 3);
}

/** the story's places (world x, z; headings as rotation.y) */
export const BUNGALOW = {
  u: B.u, w: B.w,
  /** on the lane before the gate; in the gateway; where he leaves his cycle against the wall, and its heading */
  road: at(B, 33, 1.2), gate: at(B, 33, 5.2), inside: at(B, 33, 10),
  park: [...at(B, 41.5, 3.6), Math.atan2(B.u[0], B.u[1])] as [number, number, number],
  /** the guards: two in the gateway, two on the porch, one out on the lawn, one by the cars (where, facing) */
  guards: [
    [at(B, 30.9, 5.6), head(neg(B.w))], [at(B, 35.1, 5.6), head(neg(B.w))],
    [at(B, 29.2, 29.6), head(neg(B.w))], [at(B, 36.8, 29.6), head(neg(B.w))],
    [at(B, 17, 13), head(B.u)], [at(B, 44.5, 25.5), head(neg(B.u))],
  ] as [P2, number][],
  /** the one who stops him steps out to here */
  stop: at(B, 33.6, 3.4),
  /** the porch's step, the door */
  porch: at(B, 33, 29.4), door: at(B, 33, 33.4),
  /** the garden seat: where the girl stands, where he does, the way out to it from the porch */
  girl: at(B, 50.4, 19.2), lallan: at(B, 49.0, 19.9), walk: [at(B, 33.6, 31), at(B, 41, 27.5), at(B, 48.2, 21.4)] as P2[],
  /** over the house: where the dark room hangs, out of sight */
  room: at(B, 33, 43),
  /** his cars on the forecourt (where, heading) */
  cars: [[...at(B, 25.4, 25.6), Math.atan2(B.u[0], B.u[1])], [...at(B, 41.2, 25.2), Math.atan2(-B.u[0], -B.u[1])]] as [number, number, number][],
  V: (s: number, d: number, y = 0): THREE.Vector3 => V(B, s, d, y),
  at: (s: number, d: number): P2 => at(B, s, d),
};

export const RALLY = {
  u: R.u, n: R.w, mid: R_MID, stageH: ST_H,
  at: (s: number, d: number): P2 => at(R, s, d),
  V: (s: number, d: number, y = 0): THREE.Vector3 => V(R, s, d, y),
  in: (x: number, z: number): [number, number] => local(R, x, z),
  /** a heading along the street (toward the stage: -1; away from it: 1), or across it into the block */
  along: (dir: number): number => Math.atan2(R.u[0] * dir, R.u[1] * dir), across: (dir: number): number => Math.atan2(R.w[0] * dir, R.w[1] * dir),
  /** where he comes up the street to: before the way in, out of the guards' reach; where the cycle is left */
  arrive: at(R, 99.5, R_MID), park: [...at(R, 101.5, -3.4), Math.atan2(-R.u[0], -R.u[1])] as [number, number, number],
  /** the way in: outside it, in the frame, just inside; the guards at it */
  entry: at(R, ENT_S + 2.2, (DOOR[0] + DOOR[1]) / 2), door: at(R, ENT_S, (DOOR[0] + DOOR[1]) / 2), within: at(R, ENT_S - 2.4, (DOOR[0] + DOOR[1]) / 2),
  entryGuards: [[at(R, ENT_S + 0.9, 0.5), 1], [at(R, ENT_S + 0.9, 3.7), 1], [at(R, ENT_S - 1.2, -1.6), 1], [at(R, ENT_S - 1.4, 4.0), 1]] as [P2, number][],
  /** on the stage: the podium, the chairs along its back (the leader, the guest, three more), where the cake stands, where
   the one with the cake stands behind it, where the leader comes to cut it */
  podium: at(R, 58.3, -2.1), chairs: [-0.4, 1.0, -1.8, 2.4, -3.0].map((d) => at(R, 54.7, d)) as P2[],
  cake: at(R, 58.2, 0.7), behindCake: at(R, 57.3, 0.7), cutter: at(R, 58.25, -0.45), beside: at(R, 57.6, 1.9),
  stageGuards: [[at(R, 54.2, -3.5), 1], [at(R, 54.2, 2.8), 1]] as [P2, number][],
  /** the foot of the steps (the cake is wheeled this far), the top of them */
  stepsFoot: at(R, STEPS[1] + 0.9, (STEPS[2] + STEPS[3]) / 2), stepsTop: at(R, ST_S1 - 0.6, (STEPS[2] + STEPS[3]) / 2),
  onStage: (x: number, z: number): boolean => { const [s, d] = local(R, x, z); return s > ST_S0 && s < ST_S1 && d > ST_D0 && d < ST_D1; },
  /** inside the barricades */
  inside: (x: number, z: number): boolean => { const [s, d] = local(R, x, z); return s > BACK_S && s < ENT_S && Math.abs(d - R_MID) < R_HALF + 1; },
  /** the snipers' places on the roofs (s, which side: 1 the block's, -1 across the street) */
  snipers: [[67, 1], [73.5, -1], [80, 1], [85.5, -1]] as [number, number][],
  /** the edge of a roof: how far from the street's middle the fronts stand */
  front: (side: number): number => R_MID + side * (R_HALF + 0.75),
  cover: COVER.map(([s, d]) => at(R, s, d)) as P2[],
  /** the security on the ground when it starts: at the way in, about the ground */
  ground: [[88.2, -1.5], [88.4, 3.6], [79, -2.6], [71, 2.2], [66, -3.2], [84, 0.4]].map(([s, d]) => at(R, s, d)) as P2[],
  /** the people who stand nearest the carpet (live ones, who run) */
  live: (i: number): P2 => at(R, 63.2 + (i % 5) * 4.3 + rnd(i * 3.1) * 1.2, i % 2 ? 0.75 - rnd(i) * 0.5 : -3.9 + rnd(i * 1.7) * 0.6),
  /** the cross lane (the one with the cake waits in it, by a bakery's shutter): its mouth on the street, places along it */
  mouth: at(R, CROSS, 4.2), lane: (d: number, off = 0): P2 => at(R, CROSS + off, d), cakeman: at(R, CROSS - 0.5, 27.0), trolley: at(R, CROSS + 0.2, 25.6),
  /** the chase: up the cross lane, right into the second lane, to its end and round the corner */
  turn1: at(R, CROSS, 6), turn2: at(R, CROSS, LANE2), lane2: (s: number, off = 0): P2 => at(R, s, LANE2 + off), end: at(R, LANE_END - 1.5, LANE2),
  crossS: CROSS, lane2D: LANE2, endS: LANE_END,
};

export interface MinisterBuild {
  group: THREE.Group;
  /** the rally's standing crowd (hidden when the shooting starts), and what keeps a walker out of it */
  crowd: THREE.Group;
  crowdSolid: (on: boolean) => void;
}

const DEVA = "'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',Arial,sans-serif";

export function buildMinisterSites(world: CollisionWorld | null): MinisterBuild {
  const group = new THREE.Group();
  group.name = 'minister_sites';
  const G = new Geo(), GM = new Geo(), GL = new Geo(), GC = new Geo();
  const rot = (f: Frame): number => Math.atan2(-f.u[1], f.u[0]);
  const blk = (g: Geo, f: Frame, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, col: string): void => {
    const [x, z] = at(f, (s0 + s1) / 2, (d0 + d1) / 2);
    g.box(x, (y0 + y1) / 2, z, Math.abs(s1 - s0), y1 - y0, Math.abs(d1 - d0), col, rot(f));
  };
  const solid = (f: Frame, s0: number, s1: number, d0: number, d1: number, h: number, base = 0, thin = false): void => { world?.addWall(ring(f, s0, s1, d0, d1), h, !thin, thin ? 0 : h, thin, base); };
  const floor = (f: Frame, s0: number, s1: number, d0: number, d1: number, h: number): void => {
    world?.addFloor((x, z) => { const [s, d] = local(f, x, z); return s >= s0 && s <= s1 && d >= d0 && d <= d1 ? h : null; });
  };
  const pic = (f: Frame, tex: THREE.Texture, w: number, h: number, s: number, d: number, y: number, n: P2, o: THREE.MeshStandardMaterialParameters = {}): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, ...o }));
    const [x, z] = at(f, s, d);
    m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]);
    group.add(m);
    return m;
  };
  const flat = (f: Frame, tex: THREE.Texture, s0: number, s1: number, d0: number, d1: number, rep: [number, number], y = 0.035): void => {
    const t = tex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, d1 - d0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
    const [x, z] = at(f, (s0 + s1) / 2, (d0 + d1) / 2);
    m.position.set(x, y, z); m.rotation.y = rot(f); m.receiveShadow = true;
    group.add(m);
  };
  const speckle = (base: string, dots: [number, number, number][], n = 1600): THREE.CanvasTexture => canvasTex(256, 256, (x) => {
    x.fillStyle = base; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) { const [r, g, b] = dots[i % dots.length]; x.fillStyle = `rgba(${r},${g},${b},${0.06 + Math.random() * 0.16})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 4, 1 + Math.random() * 5); }
  });
  const grass = speckle('#4f7a34', [[30, 70, 20], [110, 150, 60], [60, 100, 30], [150, 170, 80]], 2600);
  const paved = canvasTex(256, 256, (x) => {
    x.fillStyle = '#a9a295'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 150 + Math.random() * 24; x.fillStyle = `rgb(${v},${v - 5},${v - 14})`; x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  });
  /** a tree: its trunk, its head (an ashoka's tall cone, or a round one) */
  const tree = (f: Frame, s: number, d: number, tall: boolean, k = 1): void => {
    const [x, z] = at(f, s, d);
    if (tall) { G.cyl(x, 0, z, 0.1 * k, 1.2 * k, '#5a4632', 6); GL.cyl(x, 0.9 * k, z, 0.75 * k, 6.2 * k, '#2f5a2c', 8, 0.05); }
    else { G.cyl(x, 0, z, 0.2 * k, 2.6 * k, '#5a4632', 7, 0.14 * k); GL.sphere(x, 4.0 * k, z, 2.3 * k, '#3a6a30', 1, 0.8, 1).sphere(x + 1.1 * k, 3.5 * k, z + 0.5 * k, 1.5 * k, '#44763a', 1, 0.8, 1).sphere(x - 0.9 * k, 3.6 * k, z - 0.7 * k, 1.6 * k, '#33602c', 1, 0.8, 1); }
    world?.addPost(x, z, tall ? 0.25 : 0.3, 3);
  };

  // ======================================================================================= the minister's bungalow
  {
    const f = B, toRoad = neg(f.w), WALL = '#f0ece2', TRIM = '#b0623c', HOUSE_C = '#f4f1ea', IRON = '#1b1c20';
    flat(f, grass, 0, B_S1, B_WALL + 0.1, B_D1, [22, 18]);
    flat(f, paved, B_GATE[0] - 0.4, B_GATE[1] + 0.4, B_WALL - 1.6, 24, [3, 10], 0.05);
    flat(f, paved, 21, 45, 22, 34, [10, 5], 0.05);
    // the boundary: a white wall coped in terracotta, an iron railing with spear points on it; the gateway's two pillars
    // with lamps, the name on a stone by it, its leaves swung open
    const wallRun = (s0: number, s1: number, d0: number, d1: number): void => {
      blk(G, f, s0, s1, d0, d1, 0, 1.9, WALL); blk(G, f, s0 - 0.03, s1 + 0.03, d0 - 0.03, d1 + 0.03, 1.9, 2.0, TRIM);
      const alongS = Math.abs(s1 - s0) > Math.abs(d1 - d0), n = Math.round((alongS ? s1 - s0 : d1 - d0) / 0.22);
      for (let q = 0; q <= n; q++) {
        const t = q / n, s = alongS ? s0 + (s1 - s0) * t : (s0 + s1) / 2, d = alongS ? (d0 + d1) / 2 : d0 + (d1 - d0) * t, [x, z] = at(f, s, d);
        GM.cyl(x, 2.0, z, 0.012, 0.75, IRON, 4, 0.002);
      }
      if (alongS) blk(GM, f, s0, s1, (d0 + d1) / 2 - 0.015, (d0 + d1) / 2 + 0.015, 2.5, 2.53, IRON); else blk(GM, f, (s0 + s1) / 2 - 0.015, (s0 + s1) / 2 + 0.015, d0, d1, 2.5, 2.53, IRON);
      solid(f, s0, s1, d0, d1, 2.75);
    };
    wallRun(0, B_GATE[0] - 0.5, B_WALL, B_WALL + 0.3); wallRun(B_GATE[1] + 0.5, B_S1, B_WALL, B_WALL + 0.3);
    wallRun(0, 0.3, B_WALL, B_D1); wallRun(B_S1 - 0.3, B_S1, B_WALL, B_D1); wallRun(0, B_S1, B_D1 - 0.3, B_D1);
    for (const s of [B_GATE[0] - 0.25, B_GATE[1] + 0.25]) {
      blk(G, f, s - 0.4, s + 0.4, B_WALL - 0.25, B_WALL + 0.55, 0, 3.1, '#e6dfd0'); blk(G, f, s - 0.48, s + 0.48, B_WALL - 0.33, B_WALL + 0.63, 3.1, 3.26, TRIM);
      const [x, z] = at(f, s, B_WALL + 0.15);
      GM.cyl(x, 3.26, z, 0.05, 0.25, IRON, 6); GC.sphere(x, 3.68, z, 0.2, '#fff4cf');
      solid(f, s - 0.4, s + 0.4, B_WALL - 0.25, B_WALL + 0.55, 3.2);
    }
    pic(f, canvasTex(512, 256, (x) => {
      x.fillStyle = '#2a2420'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#c8a24a'; x.lineWidth = 8; x.strokeRect(8, 8, 496, 240);
      x.fillStyle = '#e9cf7a'; x.textAlign = 'center'; x.font = `bold 84px ${DEVA}`; x.fillText('शर्मा निवास', 256, 112);
      x.fillStyle = '#d8d0bc'; x.font = 'bold 34px Georgia,serif'; x.fillText('SHARMA NIWAS', 256, 166);
      x.font = `26px ${DEVA}`; x.fillText('माननीय मंत्री, उत्तर प्रदेश', 256, 214);
    }), 1.5, 0.75, B_GATE[1] + 1.9, B_WALL - 0.02, 1.25, toRoad, { roughness: 0.5 });
    for (const [s, dir] of [[B_GATE[0] + 0.15, 1], [B_GATE[1] - 0.15, -1]] as const) {
      const w = (B_GATE[1] - B_GATE[0]) / 2 - 0.25;
      for (let k = 0; k <= 14; k++) blk(GM, f, s - 0.02, s + 0.02, B_WALL + 0.3 + (k / 14) * w, B_WALL + 0.34 + (k / 14) * w, 0.12, 2.5 + Math.sin((k / 14) * Math.PI) * 0.35, IRON);
      for (const y of [0.3, 1.25, 2.3]) blk(GM, f, s - 0.03, s + 0.03, B_WALL + 0.3, B_WALL + 0.3 + w, y, y + 0.07, IRON);
      blk(GM, f, s - 0.012, s + 0.012, B_WALL + 0.3, B_WALL + 0.3 + w, 0.12, 1.25, '#24262b');
      solid(f, s - 0.05, s + 0.05, B_WALL + 0.3, B_WALL + 0.3 + w, 2.6, 0, true);
      void dir;
    }
    // a guard's cabin either side of the drive, inside the wall; a boom's post
    for (const [s0, s1] of [[25.6, 28.6], [37.4, 40.4]] as const) {
      blk(G, f, s0, s1, 5.6, 8.4, 0, 2.5, '#d9d4c6'); blk(G, f, s0 - 0.2, s1 + 0.2, 5.4, 8.6, 2.5, 2.64, TRIM);
      blk(GM, f, s0 < 30 ? s1 : s0 - 0.04, s0 < 30 ? s1 + 0.04 : s0, 6.1, 7.9, 1.0, 2.1, '#2a343c');
      solid(f, s0, s1, 5.6, 8.4, 2.6);
    }
    // the house: two storeys, white, terracotta bands; a porch on four round columns, a balcony over it; tall windows
    const [h0, h1, hd0, hd1] = HOUSE, H = 7.6;
    blk(G, f, h0, h1, hd0, hd1, 0, H, HOUSE_C);
    blk(G, f, h0 - 0.25, h1 + 0.25, hd0 - 0.25, hd1 + 0.25, H, H + 0.25, '#e2dccd'); blk(G, f, h0 - 0.1, h1 + 0.1, hd0 - 0.1, hd1 + 0.1, H + 0.25, H + 1.0, HOUSE_C);
    for (const y of [0, 3.7]) blk(G, f, h0, h1, hd0 - 0.04, hd0, y, y + (y ? 0.25 : 0.7), y ? TRIM : '#cfc7b6');
    for (let r = 0; r < 2; r++) for (let s = h0 + 2.6; s < h1 - 1; s += 3.9) {
      if (r === 0 && s > PORCH[0] + 3 && s < PORCH[1] - 3) continue;
      const y = 1.0 + r * 3.75;
      blk(G, f, s - 0.72, s + 0.72, hd0 - 0.09, hd0, y - 0.08, y + 2.0, '#fbf9f3');
      blk(GM, f, s - 0.62, s + 0.62, hd0 - 0.13, hd0 - 0.05, y, y + 1.9, rnd(s * 3.7 + r) < 0.35 ? '#3c4a56' : '#26303a');
      blk(G, f, s - 0.03, s + 0.03, hd0 - 0.15, hd0 - 0.1, y, y + 1.9, '#fbf9f3'); blk(G, f, s - 0.62, s + 0.62, hd0 - 0.15, hd0 - 0.1, y + 1.2, y + 1.26, '#fbf9f3');
      blk(G, f, s - 0.85, s + 0.85, hd0 - 0.5, hd0, y + 2.1, y + 2.2, '#e2dccd');
    }
    const [p0, p1, pd0, pd1] = PORCH;
    blk(G, f, p0, p1, pd0, pd1, 0, 0.3, '#cfc7b6'); blk(G, f, p0 + 0.6, p1 - 0.6, pd0 - 0.4, pd0, 0, 0.15, '#cfc7b6');
    blk(G, f, p0 - 0.2, p1 + 0.2, pd0 - 0.2, pd1, 3.5, 3.85, '#e9e4d7');
    for (const s of [p0 + 0.5, p0 + 4.2, p1 - 4.2, p1 - 0.5]) { const [x, z] = at(f, s, pd0 + 0.5); G.cyl(x, 0.3, z, 0.27, 3.2, '#fbf9f3', 14, 0.23).cyl(x, 0.3, z, 0.36, 0.22, '#e2dccd', 14).cyl(x, 3.3, z, 0.34, 0.2, '#e2dccd', 14); world?.addPost(x, z, 0.3, 3.5); }
    for (let q = 0; q <= 40; q++) { const [x, z] = at(f, p0 - 0.1 + (q / 40) * (p1 - p0 + 0.2), pd0 - 0.1); GM.cyl(x, 3.85, z, 0.02, 0.85, '#e9e4d7', 5); }
    blk(G, f, p0 - 0.15, p1 + 0.15, pd0 - 0.16, pd0 - 0.04, 4.7, 4.78, '#e9e4d7');
    blk(GM, f, 32.0, 34.0, hd0 - 0.1, hd0, 0.3, 2.9, '#3a2416'); blk(G, f, 31.8, 34.2, hd0 - 0.12, hd0 - 0.02, 2.9, 3.05, '#c8a24a');
    for (const s of [32.5, 33.5]) { const [x, z] = at(f, s, hd0 - 0.13); GC.sphere(x, 1.5, z, 0.035, '#e9cf7a'); }
    for (const s of [p0 + 2.3, p1 - 2.3]) { const [x, z] = at(f, s, pd1 - 0.2); GC.sphere(x, 3.3, z, 0.14, '#fff4cf'); }
    solid(f, h0, h1, hd0, hd1, H + 1);
    floor(f, p0, p1, pd0, pd1, 0.3); floor(f, p0 + 0.6, p1 - 0.6, pd0 - 0.4, pd0, 0.15);
    // the drive's borders: clipped hedges, flowers in beds, lamps
    for (const s of [B_GATE[0] - 1.3, B_GATE[1] + 0.7]) {
      blk(GL, f, s, s + 0.6, 10.5, 21.5, 0, 0.75, '#2f5e2a'); solid(f, s, s + 0.6, 10.5, 21.5, 0.75);
      for (let d = 11; d < 21.5; d += 3.4) { const [x, z] = at(f, s + (s < 33 ? -0.9 : 1.5), d); GM.cyl(x, 0, z, 0.035, 1.05, IRON, 6); GC.sphere(x, 1.14, z, 0.11, '#fff4cf'); }
    }
    for (const [s0, s1, d0, d1] of [[4, 24, 9.2, 10.4], [42, 62, 9.2, 10.4], [14, 22, 30.6, 32.2], [44, 52, 30.6, 32.2]] as const) {
      blk(G, f, s0, s1, d0, d1, 0, 0.14, '#6a4a34');
      for (let i = 0; i < (s1 - s0) * 5; i++) { const [x, z] = at(f, s0 + 0.2 + rnd(i * 1.3 + s0) * (s1 - s0 - 0.4), d0 + 0.15 + rnd(i * 2.9 + s0) * (d1 - d0 - 0.3)); GL.sphere(x, 0.26 + rnd(i) * 0.14, z, 0.11, ['#d8383a', '#f0c22a', '#f2f0ea', '#e06aa0', '#f08a2a'][i % 5]); if (i % 3 === 0) GL.sphere(x, 0.18, z, 0.16, '#3a6a30'); }
    }
    // ashokas along the front wall, shade trees at the corners and over the seat
    for (const s of [3.5, 8.5, 13.5, 18.5, 23.5, 42.5, 47.5, 52.5, 57.5, 62.5]) tree(f, s, 7.2, true, 0.9 + rnd(s) * 0.25);
    tree(f, 6, 46, false, 1.15); tree(f, 60.5, 47, false, 1.2); tree(f, 53.8, 16.6, false, 1.0); tree(f, 8, 26, false, 0.9);
    // the west lawn: a fountain in a round basin
    { const [x, z] = at(f, 15.5, 18.5);
      G.cyl(x, 0, z, 2.3, 0.5, '#d9d4c6', 22).cyl(x, 0.5, z, 0.22, 1.15, '#d9d4c6', 10, 0.14).cyl(x, 1.6, z, 0.95, 0.16, '#d9d4c6', 16, 0.5).cyl(x, 1.76, z, 0.1, 0.5, '#d9d4c6', 8, 0.05);
      GM.cyl(x, 0.5, z, 2.05, 0.02, '#4a86a0', 22).cyl(x, 1.74, z, 0.78, 0.02, '#4a86a0', 16);
      world?.addPost(x, z, 2.3, 0.9); }
    // the east lawn: a garden seat under the tree, a round table, two cane chairs
    { const [x, z] = at(f, 51.2, 17.6);
      G.box(x, 0.42, z, 1.7, 0.07, 0.5, '#f2efe6', rot(f)).box(x - f.w[0] * 0.24, 0.72, z - f.w[1] * 0.24, 1.7, 0.5, 0.06, '#f2efe6', rot(f));
      for (const e of [-0.75, 0.75]) G.box(x + f.u[0] * e, 0.21, z + f.u[1] * e, 0.08, 0.42, 0.46, '#d9d4c6', rot(f));
      solid(f, 50.3, 52.1, 17.2, 17.95, 0.75); }
    { const [x, z] = at(f, 46.6, 17.2); G.cyl(x, 0, z, 0.05, 0.7, '#f2efe6', 6).cyl(x, 0.7, z, 0.55, 0.05, '#f2efe6', 16); world?.addPost(x, z, 0.5, 0.75); }
    // where his cars stand (the story puts them there): kept solid
    for (const [x, z, h] of BUNGALOW.cars) { const fx = Math.sin(h), fz = Math.cos(h); world?.addWall([[x + fx * 2.2 - fz * 0.9, z + fz * 2.2 + fx * 0.9], [x + fx * 2.2 + fz * 0.9, z + fz * 2.2 - fx * 0.9], [x - fx * 2.2 + fz * 0.9, z - fz * 2.2 - fx * 0.9], [x - fx * 2.2 - fz * 0.9, z - fz * 2.2 + fx * 0.9]], 1.5); }
  }

  // ======================================================================================= the rally in the bazaar
  const crowd = new THREE.Group();
  crowd.name = 'rally_crowd';
  {
    const f = R, BLUE = '#1f4fa8', GOLD = '#f2c230', toCrowd: P2 = f.u, toStage: P2 = neg(f.u);
    const w0 = R_MID - R_HALF, w1 = R_MID + R_HALF;
    // underfoot: matting before the stage, a red carpet from the way in to the steps
    flat(f, speckle('#3e6a4a', [[30, 60, 40], [80, 120, 90], [20, 40, 30]]), ST_S1, ENT_S - 0.5, R_MID - 4.1, DOOR[0] - 0.2, [14, 3], 0.085);
    flat(f, speckle('#a3211f', [[120, 20, 20], [200, 60, 50], [90, 10, 14]]), ST_S1, ENT_S + 2.5, DOOR[0], DOOR[1] + 0.2, [14, 1], 0.09);
    // the road shut behind the stage: police barricades, yellow, boarded
    const barricade = (s: number, d0: number, d1: number, face: P2): void => {
      for (let d = d0; d < d1 - 0.5; d += 2.05) {
        const e = Math.min(d + 1.95, d1);
        blk(GM, f, s - 0.03, s + 0.03, d, e, 0.95, 1.02, '#e0b422'); blk(GM, f, s - 0.03, s + 0.03, d, e, 0.25, 0.31, '#e0b422');
        for (const q of [d + 0.04, e - 0.04]) { blk(GM, f, s - 0.03, s + 0.03, q - 0.03, q + 0.03, 0, 1.02, '#e0b422'); blk(GM, f, s - 0.28, s + 0.28, q - 0.03, q + 0.03, 0, 0.05, '#e0b422'); }
        pic(f, banner(256, 96, '#f4f1e6', '#b3221f', [{ text: 'पुलिस  POLICE', size: 38, color: '#1b2a6a', y: 44 }, { text: 'कानपुर नगर', size: 22, color: '#b3221f', y: 78 }]), e - d - 0.2, 0.56, (d + e) / 2, s + face[0] * 0 + 0.045 * Math.sign(face[0] * f.u[0] + face[1] * f.u[1]), 0.64, face);
      }
      solid(f, s - 0.1, s + 0.1, d0, d1, 1.1, 0, true);
    };
    barricade(BACK_S, w0 + 0.3, w1 - 0.3, toStage);
    // the stage: a deck on scaffolding behind a pleated skirt, the steps at its front corner
    blk(G, f, ST_S0, ST_S1, ST_D0, ST_D1, ST_H - 0.08, ST_H, '#7a5a3a');
    blk(GC, f, ST_S0 + 0.1, ST_S1 - 0.1, ST_D0 + 0.1, ST_D1 - 0.1, ST_H, ST_H + 0.012, '#8a1f24');
    for (const [a, b, c, e] of [[ST_S1 - 0.03, ST_S1, ST_D0, ST_D1], [ST_S0, ST_S1, ST_D0, ST_D0 + 0.03], [ST_S0, ST_S1, ST_D1 - 0.03, ST_D1]] as const) blk(GC, f, a, b, c, e, 0, ST_H - 0.08, '#f2ead2');
    for (let d = ST_D0 + 0.3; d < ST_D1; d += 0.6) blk(GC, f, ST_S1, ST_S1 + 0.012, d - 0.05, d + 0.05, 0, ST_H - 0.08, BLUE);
    solid(f, ST_S0, ST_S1, ST_D0, ST_D1, ST_H);
    floor(f, ST_S0, ST_S1, ST_D0, ST_D1, ST_H);
    for (let k = 0; k < 4; k++) {
      const a = STEPS[0] + k * 0.4, y = ST_H - (k + 1) * (ST_H / 5);
      blk(G, f, a, a + 0.4, STEPS[2], STEPS[3], 0, y, '#7a5a3a'); floor(f, a, a + 0.4, STEPS[2], STEPS[3], y);
    }
    // its backdrop: a flex sheet on bamboo, the party's name, the day's two reasons
    for (const d of [ST_D0 + 0.15, ST_D1 - 0.15]) { const [x, z] = at(f, ST_S0 + 0.12, d); G.cyl(x, 0, z, 0.06, 5.6, '#b89a5a', 6); }
    blk(G, f, ST_S0 + 0.08, ST_S0 + 0.16, ST_D0 + 0.15, ST_D1 - 0.15, 5.1, 5.2, '#b89a5a');
    pic(f, canvasTex(1024, 560, (x) => {
      const g = x.createLinearGradient(0, 0, 0, 560); g.addColorStop(0, '#1b3f8e'); g.addColorStop(1, '#0f2a66');
      x.fillStyle = g; x.fillRect(0, 0, 1024, 560);
      x.fillStyle = GOLD; x.fillRect(0, 0, 1024, 16); x.fillRect(0, 544, 1024, 16);
      x.beginPath(); x.arc(512, 300, 250, 0, 7); x.fillStyle = 'rgba(242,194,48,0.13)'; x.fill();
      x.textAlign = 'center'; x.fillStyle = GOLD; x.font = `bold 96px ${DEVA}`; x.fillText('जन क्रांति मोर्चा', 512, 126);
      x.fillStyle = '#ffffff'; x.font = `bold 74px ${DEVA}`; x.fillText('विशाल जनसभा', 512, 232);
      x.font = `44px ${DEVA}`; x.fillText('सीसामऊ बाज़ार, कानपुर', 512, 300);
      x.fillStyle = GOLD; x.font = `bold 50px ${DEVA}`; x.fillText('हमारे प्रिय नेताजी को जन्मदिन की हार्दिक बधाई', 512, 400, 960);
      x.fillStyle = '#e8eefc'; x.font = `40px ${DEVA}`; x.fillText('मुख्य अतिथि : समाजसेवी श्री दिनेश कपाड़िया', 512, 478, 960);
    }), ST_D1 - ST_D0 - 0.4, 3.75, ST_S0 + 0.2, (ST_D0 + ST_D1) / 2, ST_H + 2.05, toCrowd, { roughness: 0.6 });
    // on it: the podium with its mic, chairs along the back under white covers
    { const [x, z] = RALLY.podium;
      G.box(x, ST_H + 0.55, z, 0.6, 1.1, 0.5, '#5a3a22', rot(f) + Math.PI / 2); GC.box(x + f.u[0] * 0.26, ST_H + 0.62, z + f.u[1] * 0.26, 0.5, 0.7, 0.02, BLUE, rot(f) + Math.PI / 2);
      GM.rod(new THREE.Vector3(x, ST_H + 1.1, z), new THREE.Vector3(x - f.u[0] * 0.12, ST_H + 1.42, z - f.u[1] * 0.12), 0.01, '#2a2a2c', 5).sphere(x - f.u[0] * 0.13, ST_H + 1.45, z - f.u[1] * 0.13, 0.035, '#18181a');
      world?.addWall(ring(f, 58.05, 58.55, -2.4, -1.8), 1.1, false, 0, false, ST_H); }
    for (const [x, z] of RALLY.chairs) {
      GC.box(x, ST_H + 0.24, z, 0.52, 0.48, 0.5, '#f4f1e8', rot(f)).box(x - f.u[0] * 0.24, ST_H + 0.74, z - f.u[1] * 0.24, 0.52, 0.56, 0.06, '#f4f1e8', rot(f) + Math.PI / 2);
      const [s, d] = local(f, x, z); world?.addWall(ring(f, s - 0.35, s + 0.25, d - 0.26, d + 0.26), 0.6, false, 0, false, ST_H);
    }
    // the PA: a stack of boxes at each front corner of the stage, horns on a pole further down; the sound desk under a
    // sheet; the generator; a stack of plastic chairs
    const stack = (s: number, d: number): void => { for (let k = 0; k < 3; k++) { blk(GM, f, s - 0.4, s + 0.4, d - 0.45, d + 0.45, k * 0.72, k * 0.72 + 0.7, '#1c1c1f'); const [x, z] = at(f, s + 0.41, d); GM.cyl(x, k * 0.72 + 0.13, z, 0.02, 0.44, '#3a3a3e', 12, 0.02); pic(f, canvasTex(64, 64, (c) => { c.fillStyle = '#1c1c1f'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#2e2e33'; c.beginPath(); c.arc(32, 32, 26, 0, 7); c.fill(); c.fillStyle = '#121214'; c.beginPath(); c.arc(32, 32, 10, 0, 7); c.fill(); }), 0.62, 0.62, s + 0.405, d, k * 0.72 + 0.35, toCrowd); } solid(f, s - 0.4, s + 0.4, d - 0.45, d + 0.45, 2.16); };
    stack(61.2, -4.6); stack(61.2 + 0.9, 4.0);
    blk(G, f, 68.3, 70.1, 3.5, 4.3, 0, 0.95, '#3d6f9e'); blk(GM, f, 68.5, 69.9, 3.6, 4.2, 0.95, 1.2, '#d8dde0'); solid(f, 68.3, 70.1, 3.5, 4.3, 1.2);     // the water cooler on its stand
    blk(G, f, 74.2, 76.2, -4.9, -4.1, 0, 0.8, '#5a4632'); blk(GM, f, 74.4, 76.0, -4.8, -4.2, 0.8, 0.95, '#2a2c30'); solid(f, 74.2, 76.2, -4.9, -4.1, 1.15);     // the sound desk
    for (const s of [74.1, 76.3]) for (const d of [-5.0, -4.0]) { const [x, z] = at(f, s, d); G.cyl(x, 0, z, 0.025, 2.3, '#b89a5a', 5); }
    blk(GC, f, 74.0, 76.4, -5.1, -3.9, 2.3, 2.33, '#e8c21a');
    blk(G, f, 81.4, 83.4, 3.4, 4.4, 0, 1.15, '#2c5a8a'); blk(GM, f, 81.6, 82.2, 3.38, 3.42, 0.3, 0.9, '#1a1a1c'); solid(f, 81.4, 83.4, 3.4, 4.4, 1.2);       // the generator
    for (let k = 0; k < 14; k++) blk(GC, f, 86.5, 87.1, -4.6, -4.05, 0.4 + k * 0.06, 0.44 + k * 0.06, k % 2 ? '#b3221f' : '#c9282b');
    blk(GC, f, 86.5, 86.56, -4.6, -4.05, 0, 0.4, '#b3221f'); blk(GC, f, 87.04, 87.1, -4.6, -4.05, 0, 0.4, '#b3221f'); solid(f, 86.4, 87.2, -4.7, -4.0, 1.25);
    { const [x, z] = at(f, 77, w0 + 0.6); GM.cyl(x, 0, z, 0.05, 6.2, '#8a8478', 6); for (const a of [-0.5, 0.5]) GM.cyl(x + f.u[0] * a * 0.4, 5.7, z + f.u[1] * a * 0.4, 0.3, 0.5, '#9aa0a4', 10, 0.08); }
    // bunting across the street, the party's flags on bamboos along it
    for (let s = 62; s < ENT_S; s += 4.6) {
      const y = 5.4 + rnd(s) * 0.6;
      GM.rod(V(f, s, w0, y + 0.3), V(f, s, w1, y + 0.3), 0.006, '#d8d2c2', 3);
      for (let d = w0 + 0.3; d < w1; d += 0.42) { const [x, z] = at(f, s, d), sag = Math.sin(((d - w0) / (w1 - w0)) * Math.PI) * 0.32; GC.box(x, y + 0.16 - sag, z, 0.02, 0.3, 0.26, [BLUE, GOLD, '#f2f0ea'][Math.round(d / 0.42) % 3 < 0 ? 0 : Math.abs(Math.round(d / 0.42)) % 3], rot(f)); }
    }
    for (let s = 63; s < ENT_S; s += 6.5) for (const sd of [-1, 1]) {
      const [x, z] = at(f, s + (sd > 0 ? 2.2 : 0), R_MID + sd * (R_HALF - 0.35));
      G.cyl(x, 0, z, 0.03, 4.3, '#b89a5a', 5); GC.box(x + f.u[0] * 0.36, 3.95, z + f.u[1] * 0.36, 0.7, 0.46, 0.015, sd > 0 ? BLUE : GOLD, rot(f));
    }
    // the way in: bamboo barricades across, the metal detector's frame in the gap, a table by it; the welcome over it
    for (const [d0, d1] of [[w0 + 0.2, DOOR[0] - 0.15], [DOOR[1] + 0.15, w1 - 0.2]] as const) {
      for (const y of [0.45, 0.85, 1.25]) GM.rod(V(f, ENT_S, d0, y), V(f, ENT_S, d1, y), 0.035, '#b89a5a', 5);
      for (let d = d0; d <= d1 + 0.01; d += (d1 - d0) / Math.max(1, Math.round((d1 - d0) / 1.5))) { const [x, z] = at(f, ENT_S, d); G.cyl(x, 0, z, 0.045, 1.5, '#b89a5a', 5); }
      solid(f, ENT_S - 0.1, ENT_S + 0.1, d0, d1, 1.5, 0, true);
    }
    for (const d of DOOR) { blk(GM, f, ENT_S - 0.3, ENT_S + 0.3, d - 0.08, d + 0.08, 0, 2.15, '#c9ced2'); world?.addPost(...at(f, ENT_S, d), 0.14, 2.2); }
    blk(GM, f, ENT_S - 0.3, ENT_S + 0.3, DOOR[0] - 0.08, DOOR[1] + 0.08, 2.15, 2.35, '#aeb4b8');
    { const [x, z] = at(f, ENT_S + 0.31, (DOOR[0] + DOOR[1]) / 2); GC.sphere(x, 2.25, z, 0.03, '#39d353'); }
    blk(G, f, ENT_S + 0.5, ENT_S + 1.6, 3.5, 4.2, 0.72, 0.76, '#7a5a3a'); for (const s of [ENT_S + 0.6, ENT_S + 1.5]) for (const d of [3.6, 4.1]) { const [x, z] = at(f, s, d); G.cyl(x, 0, z, 0.025, 0.72, '#5a4632', 5); }
    solid(f, ENT_S + 0.5, ENT_S + 1.6, 3.5, 4.2, 0.8);
    for (const d of [w0 + 0.25, w1 - 0.25]) { const [x, z] = at(f, ENT_S + 0.4, d); G.cyl(x, 0, z, 0.06, 4.9, '#b89a5a', 6); }
    for (const [face, ds] of [[toCrowd, 0.44], [toStage, 0.36]] as const) pic(f, banner(1024, 150, '#1b3f8e', GOLD, [
      { text: 'स्वागतम्  ·  जन क्रांति मोर्चा  ·  विशाल जनसभा', size: 58, color: '#ffffff', y: 70 },
      { text: 'सुरक्षा जाँच में सहयोग करें', size: 30, color: GOLD, y: 122 },
    ]), w1 - w0 - 0.6, 1.3, ENT_S + ds, R_MID, 4.15, face, { side: THREE.DoubleSide });

    // the people: rows of them on the matting, clapping and cheering toward the stage
    const POSES: Pose[] = ['stand', 'clap_a', 'stand_b', 'cheer_b', 'clap_b', 'stand_c', 'talk', 'cheer_a', 'stand', 'clap_a', 'whistle', 'stand_b'];
    const spots: Spot[] = [];
    let n = 0;
    for (let s = 63.4; s < 85.5; s += 1.05) for (let d = R_MID - 3.3; d < DOOR[0] - 0.75; d += 0.82) {
      if (rnd(n * 1.9 + 3) < 0.16) { n++; continue; }
      const [x, z] = at(f, s + (rnd(n * 3.3) - 0.5) * 0.45, d + (rnd(n * 5.1) - 0.5) * 0.3);
      spots.push({ x, y: 0, z, ry: head(toStage) + (rnd(n * 2.3) - 0.5) * 0.35, pose: POSES[Math.floor(rnd(n * 7.7) * POSES.length) % POSES.length], n: n * 3 + 11, kind: (['uncle', 'boy', 'uncle', 'boy', 'aunty', 'uncle'] as const)[n % 6] });
      n++;
    }
    addFigures(crowd, spots);
    group.add(crowd);
  }
  const crowdSolid = world?.addHull(ring(R, 62.9, 85.9, R_MID - 3.8, DOOR[0] - 0.35), 1.8, 0) ?? ((): void => undefined);

  const m = new THREE.Mesh(G.build(), grimeMat({ vertexColors: true, roughness: 0.85 }, { dirt: 0.2, streak: 0.22, crack: 0.08, grain: 0.3 }));
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  const metal = new THREE.Mesh(GM.build(), litMat({ roughness: 0.45, metalness: 0.2 }));
  metal.castShadow = true;
  const leaves = new THREE.Mesh(GL.build(), litMat({ roughness: 0.95 }));
  leaves.castShadow = true;
  const cloth = new THREE.Mesh(GC.build(), litMat({ roughness: 0.9, side: THREE.DoubleSide }));
  cloth.castShadow = true;
  group.add(metal, leaves, cloth);
  return { group, crowd, crowdSolid };
}
