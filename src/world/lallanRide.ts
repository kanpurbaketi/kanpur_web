import * as THREE from 'three';
import { parkedKind } from './chandraGupta';
import { banner, Geo, litMat, rnd } from './geo';
import { grimeMat } from './grime';
import { canvasTex } from './srinivasHome';
import type { MapData, P2 } from './types';

/*
 Stage 4's ride with Bips (the user's script, 2026-12-22), the three places it goes to, in Harsh Nagar:
   the parking   on BS Park Lane south of the stadium's gate, its west side: a house's own parking behind a low wall and
                 a gate, the bikes nose in under a tin shade, the black Bullet standing out in the middle, in the open, facing the gate;
                 the house at the back, two floors, its door on the parking (the owner and his son come out of it).
                 A board on the gate: private parking
   Bips's house  on Ganges Club Lane, its south side, past the spokes: a cream bungalow behind its boundary wall, an
                 iron gate, a little lawn, a porch over the door
   the tapri     on the lane west of BS Park Lane (the one from the stadium's corner to Ganges Club Lane), its south
                 side: a tin-roofed chai stall, a board ("Bhole Chai, vishva prasiddh"), its stove and kettle on the
                 counter, the chaiwala's room behind it (a door in its side), two benches before it. About the lane:
                 two cars parked, a handcart, drums, a heap of bricks, a bit of broken wall, a transformer (stage 4's
                 gang gets down behind them)
 Every name on them is made up. Built in every stage (the city's own now); stage4b.ts puts the people in them.
*/

interface Frame { o: P2; u: P2; n: P2; ry: number }
const mk = (o: P2, b: P2): Frame => { const dx = b[0] - o[0], dz = b[1] - o[1], l = Math.hypot(dx, dz), u: P2 = [dx / l, dz / l]; return { o, u, n: [-u[1], u[0]], ry: Math.atan2(-u[1], u[0]) }; };
const at = (F: Frame, s: number, d: number): P2 => [F.o[0] + F.u[0] * s + F.n[0] * d, F.o[1] + F.u[1] * s + F.n[1] * d];
const ring = (F: Frame, s0: number, s1: number, d0: number, d1: number): P2[] => [at(F, s0, d0), at(F, s1, d0), at(F, s1, d1), at(F, s0, d1)];
const inF = (F: Frame, x: number, z: number): [number, number] => { const dx = x - F.o[0], dz = z - F.o[1]; return [dx * F.u[0] + dz * F.u[1], dx * F.n[0] + dz * F.n[1]]; };
/** the heading (StoryBike's: forward is (sin h, cos h)) of a way along `v` */
const heading = (v: P2): number => Math.atan2(v[0], v[1]);

/** the road under the metro from BS Park Lane's crossing at the stadium's gate on south-west (the map's own points, the
 other way): d > 0 is its south-east side, past the walled woods' corner */
const LOT = mk([286.1, -382.2], [348.7, -434.2]);
/** Ganges Club Lane, its stretch past the second spoke: d > 0 is its south side */
const GC = mk([110.9, -623.5], [137.1, -640.2]);
/** the lane from BS Park Lane's crossing at the stadium (102.7, -396.7) on to its bend: d > 0 is its south side */
const TL = mk([102.7, -396.7], [154.1, -437.2]);

const LOT_S0 = 2, LOT_S1 = 22, LOT_D0 = 5.6, LOT_D1 = 21.5, GATE_S0 = 7, GATE_S1 = 17, LOT_MID = 12;
const HOUSE_D1 = 30.5;
const BIPS_S0 = -18, BIPS_S1 = 0, BIPS_D0 = 5.6, BIPS_D1 = 22, BIPS_GATE: [number, number] = [-10.6, -7.4], BIPS_MID = -9;
const TAPRI_S0 = 40, TAPRI_S1 = 53, TAPRI_D0 = 4.4, TAPRI_D1 = 10;
/** the stall: open at the back of its counter (the chaiwala's room), its walls and roof; along the lane s, across it d */
const STALL_S0 = 45.0, STALL_S1 = 49.2, COUNTER_D0 = 7.4, COUNTER_D1 = 8.05, STALL_D1 = 9.9, COUNTER_H = 1.0, STALL_H = 2.3;
/** its side door (in the wall toward the stadium): d from, to */
const DOOR_D0 = 8.85, DOOR_D1 = 9.65;
/** what stands about the lane by the tapri (stage 4's fight: the gang's cover, in sight of the counter; the house across
 *  the lane comes out to d -2.3 .. -0.9 between s 40 and 55): s0, s1, d0, d1, height, what it is */
const CLUTTER: { s0: number; s1: number; d0: number; d1: number; h: number; kind: 'wall' | 'cart' | 'drums' | 'bricks' | 'transformer' | 'maruti' | 'swift' }[] = [
  { s0: 31.5, s1: 34.5, d0: -3.65, d1: -3.35, h: 1.2, kind: 'wall' },
  { s0: 36.0, s1: 39.4, d0: -2.95, d1: -1.45, h: 1.4, kind: 'maruti' },
  { s0: 41.0, s1: 43.2, d0: -0.2, d1: 0.8, h: 1.0, kind: 'cart' },
  { s0: 51.6, s1: 53.2, d0: 0.4, d1: 1.1, h: 0.95, kind: 'drums' },
  { s0: 54.6, s1: 57.0, d0: 1.2, d1: 2.2, h: 0.9, kind: 'bricks' },
  { s0: 56.6, s1: 60.5, d0: -2.9, d1: -1.1, h: 1.45, kind: 'swift' },
  { s0: 70.0, s1: 71.6, d0: -4.6, d1: -3.4, h: 1.7, kind: 'transformer' },
];

/** where the story stands its people and bikes */
export const RIDE = {
  lot: {
    /** in the gate, on the lane's side; the middle of the parking */
    gate: at(LOT, LOT_MID, LOT_D0 - 0.6), middle: at(LOT, LOT_MID, 13),
    /** the black Bullet: where it stands, facing the gate */
    bike: at(LOT, LOT_MID, 11.2), bikeHeading: heading([-LOT.n[0], -LOT.n[1]]),
    /** the house's door (outside it), the way out of it */
    door: at(LOT, LOT_MID, LOT_D1 - 0.7), out: [-LOT.n[0], -LOT.n[1]] as P2,
    /** the lane before the gate (where he comes in from), along it toward the stadium */
    lane: at(LOT, LOT_MID, 1.5), along: LOT.u,
    /** from where the parking is seen whole (a camera: x, z) */
    view: at(LOT, LOT_MID - 8, 2.5),
  },
  bips: {
    /** her door (outside it), her gate, where a bike stops for her (on her side of the lane, coming from the junction) */
    door: at(GC, BIPS_MID, 10.4), gate: at(GC, BIPS_MID, BIPS_D0 - 0.4), kerb: at(GC, BIPS_MID, 1.6),
    /** the way a bike stopped at the kerb faces (back toward the spokes: coming from the junction) */
    kerbHeading: heading([-GC.u[0], -GC.u[1]]),
    /** along the lane toward the junction (the police come from there) */
    toJunction: GC.u, out: GC.n,
  },
  tapri: {
    /** where a bike stands, the benches (a seat on each: x, z, the way they face), the chaiwala behind his counter */
    kerb: at(TL, 46.5, 2.0), kerbHeading: heading(TL.u),
    seatL: at(TL, 42.75, 5.58), seatR: at(TL, 41.8, 5.58), face: heading([-TL.n[0], -TL.n[1]]),
    wala: at(TL, 47.2, 8.6), counter: at(TL, 47.2, 7.7),
    view: at(TL, 42, 2.2),
    /** the other bench (the one who stares sits on it), the lane's middle before the tapri, along the lane */
    seatFar: at(TL, 51.2, 5.58), lane: at(TL, 47, 0), along: TL.u, toLane: [-TL.n[0], -TL.n[1]] as P2,
    /** behind the counter, down out of the shooting: Lallan, Bips, the chaiwala; the counter's top (m) */
    hideL: at(TL, 46.9, 8.75), hideB: at(TL, 45.75, 9.35), hideW: at(TL, 48.55, 9.2), counterH: COUNTER_H,
    /** the stall's side door, out of it (x, z) */
    door: at(TL, STALL_S0 - 0.6, (DOOR_D0 + DOOR_D1) / 2),
    /** what the gang gets down behind: each its middle and half its size along the lane (u) and across it (n) */
    cover: CLUTTER.map((c) => ({ at: at(TL, (c.s0 + c.s1) / 2, (c.d0 + c.d1) / 2), hs: (c.s1 - c.s0) / 2, hd: (c.d1 - c.d0) / 2, h: c.h, kind: c.kind })),
    u: TL.u, n: TL.n,
  },
};

const inRect = (F: Frame, x: number, z: number, s0: number, s1: number, d0: number, d1: number, pad: number): boolean => {
  const [s, d] = inF(F, x, z);
  return s > s0 - pad && s < s1 + pad && d > d0 - pad && d < d1 + pad;
};
const places = (x: number, z: number, pad: number): boolean =>
  inRect(LOT, x, z, LOT_S0, LOT_S1, LOT_D0, HOUSE_D1, pad) || inRect(GC, x, z, BIPS_S0, BIPS_S1, BIPS_D0, BIPS_D1, pad) || inRect(TL, x, z, TAPRI_S0, TAPRI_S1, TAPRI_D0, TAPRI_D1, pad);

/** the map's houses off them (before the city is built) */
export function dressRide(map: MapData): void {
  map.buildings = map.buildings.filter((b) => !b.pts.some(([x, z]) => places(x, z, 0.5)));
}

const clutter = (x: number, z: number, pad: number): boolean => CLUTTER.some((c) => inRect(TL, x, z, c.s0, c.s1, c.d0, c.d1, pad));
/** no street tree or pole on them (their crowns over the roofs, a pole through the shade) */
export const rideKeepOff = (x: number, z: number): boolean => places(x, z, 2.5) || clutter(x, z, 1.2);
/** kept clear for the story: their plots and the kerb before them (no vendor's cart, no stall) */
export const rideClear = (x: number, z: number): boolean => places(x, z, 5.5) || clutter(x, z, 2.5);
/** their own ground (no weeds on the paving, the lawn) */
export const rideGround = (x: number, z: number): boolean => places(x, z, 0);

type Wall = { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean };

const DEVA = "'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',Arial,sans-serif";

const tinTex = (base: string): THREE.CanvasTexture => canvasTex(256, 256, (x) => {
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 16) { const g = x.createLinearGradient(i, 0, i + 16, 0); g.addColorStop(0, 'rgba(0,0,0,0.25)'); g.addColorStop(0.5, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0.25)'); x.fillStyle = g; x.fillRect(i, 0, 16, 256); }
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${120 + rnd(i) * 60},${60 + rnd(i * 3) * 30},20,${0.08 + rnd(i * 7) * 0.12})`; x.fillRect(rnd(i * 5) * 256, rnd(i * 9) * 256, 6 + rnd(i * 2) * 30, 4 + rnd(i * 4) * 40); }
});
const bayTex = (): THREE.CanvasTexture => canvasTex(512, 256, (x) => {
  x.fillStyle = '#8f8c86'; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 900; i++) { const v = 110 + rnd(i * 1.7) * 60; x.fillStyle = `rgba(${v},${v - 4},${v - 10},0.35)`; x.fillRect(rnd(i) * 512, rnd(i * 3.3) * 256, 2, 2); }
  x.strokeStyle = 'rgba(240,236,220,0.85)'; x.lineWidth = 5;
  for (let s = 0; s <= 512; s += 64) { x.beginPath(); x.moveTo(s, 0); x.lineTo(s, 110); x.stroke(); }
  x.fillStyle = 'rgba(40,30,20,0.18)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(32 + i * 60, 60 + rnd(i) * 30, 14, 26, 0, 0, 7); x.fill(); }
});
const grassTex = (): THREE.CanvasTexture => canvasTex(256, 256, (x) => {
  x.fillStyle = '#5f7f3a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(${60 + rnd(i) * 50},${100 + rnd(i * 2) * 60},${30 + rnd(i * 3) * 20},0.6)`; x.fillRect(rnd(i * 1.3) * 256, rnd(i * 2.9) * 256, 1.5, 3); }
});
/** a window: dark glass behind a frame, a grille over it */
const windowTex = (frame: string): THREE.CanvasTexture => canvasTex(128, 160, (x) => {
  x.fillStyle = frame; x.fillRect(0, 0, 128, 160);
  const g = x.createLinearGradient(0, 0, 128, 160); g.addColorStop(0, '#2d3a42'); g.addColorStop(0.6, '#56686f'); g.addColorStop(1, '#22292e');
  x.fillStyle = g; x.fillRect(10, 10, 108, 140);
  x.fillStyle = frame; x.fillRect(60, 10, 8, 140); x.fillRect(10, 76, 108, 6);
  x.strokeStyle = '#2a2a2a'; x.lineWidth = 3; for (let i = 26; i < 128; i += 22) { x.beginPath(); x.moveTo(i, 10); x.lineTo(i, 150); x.stroke(); }
});
const doorTex = (wood: string): THREE.CanvasTexture => canvasTex(128, 256, (x) => {
  x.fillStyle = wood; x.fillRect(0, 0, 128, 256);
  x.strokeStyle = 'rgba(0,0,0,0.45)'; x.lineWidth = 4; x.strokeRect(4, 4, 120, 248); x.beginPath(); x.moveTo(64, 4); x.lineTo(64, 252); x.stroke();
  for (const [y, h] of [[18, 70], [104, 60], [180, 60]]) for (const sx of [12, 72]) x.strokeRect(sx, y, 44, h);
  x.fillStyle = '#c9a24a'; x.fillRect(54, 128, 6, 18); x.fillRect(68, 128, 6, 18);
});

export interface RideBuild { group: THREE.Group; walls: Wall[] }

export function buildRidePlaces(): RideBuild {
  const group = new THREE.Group();
  group.name = 'lallan_ride';
  const walls: Wall[] = [];
  const G = new Geo(), GM = new Geo();
  const bikes = new Map<string, THREE.Matrix4[]>();
  const blk = (g: Geo, F: Frame, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, col: string): void => {
    const [x, z] = at(F, (s0 + s1) / 2, (d0 + d1) / 2);
    g.box(x, (y0 + y1) / 2, z, Math.abs(s1 - s0), y1 - y0, Math.abs(d1 - d0), col, F.ry);
  };
  const solid = (F: Frame, s0: number, s1: number, d0: number, d1: number, h: number, camH = h): void => { walls.push({ ring: ring(F, s0, s1, d0, d1), h, base: 0, camH, thin: false, bullet: true }); };
  const wallAlongS = (F: Frame, s0: number, s1: number, d: number, h: number, col: string, cap: string): void => {
    blk(G, F, s0, s1, d - 0.12, d + 0.12, 0, h, col); blk(G, F, s0 - 0.04, s1 + 0.04, d - 0.16, d + 0.16, h, h + 0.08, cap);
    solid(F, s0, s1, d - 0.18, d + 0.18, h + 0.08);
  };
  const wallAlongD = (F: Frame, s: number, d0: number, d1: number, h: number, col: string, cap: string): void => {
    blk(G, F, s - 0.12, s + 0.12, d0, d1, 0, h, col); blk(G, F, s - 0.16, s + 0.16, d0 - 0.04, d1 + 0.04, h, h + 0.08, cap);
    solid(F, s - 0.18, s + 0.18, d0, d1, h + 0.08);
  };
  const face = (f: P2) => Math.atan2(f[0], f[1]);
  const pic = (tex: THREE.Texture, w: number, h: number, F: Frame, s: number, d: number, y: number, f: P2, o: THREE.MeshStandardMaterialParameters = {}): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, ...o }));
    const [x, z] = at(F, s, d);
    m.position.set(x, y, z); m.rotation.y = face(f); m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const flat = (tex: THREE.Texture, F: Frame, s0: number, s1: number, d0: number, d1: number, y: number, rep: [number, number] | null): void => {
    const t = tex.clone(); t.needsUpdate = true;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, d1 - d0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }));
    const [x, z] = at(F, (s0 + s1) / 2, (d0 + d1) / 2);
    m.position.set(x, y, z); m.rotation.y = F.ry; m.receiveShadow = true;
    group.add(m);
  };
  /** a sloping sheet of tin over (s0..s1, d0..d1), from `y0` at d0 to `y1` at d1, on posts at its low edge */
  const shade = (F: Frame, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, tex: THREE.Texture, posts = true): void => {
    const len = Math.hypot(d1 - d0, y1 - y0);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, len), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.35, side: THREE.DoubleSide }));
    const [x, z] = at(F, (s0 + s1) / 2, (d0 + d1) / 2);
    m.position.set(x, (y0 + y1) / 2, z);
    // the plane's width along the frame, its height up the slope from d0 to d1
    const ax = new THREE.Vector3(F.u[0], 0, F.u[1]);
    const ay = new THREE.Vector3(F.n[0] * (d1 - d0) / len, (y1 - y0) / len, F.n[1] * (d1 - d0) / len);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, ay, new THREE.Vector3().crossVectors(ax, ay)));
    m.castShadow = true;
    group.add(m);
    if (posts) for (const s of [s0 + 0.15, (s0 + s1) / 2, s1 - 0.15]) { const [px, pz] = at(F, s, d0 + 0.15); GM.cyl(px, 0, pz, 0.045, y0, '#5d5a55', 6); }
  };
  const park = (kind: string, F: Frame, s: number, d: number, f: P2, y = 0): void => {
    let l = bikes.get(kind); if (!l) bikes.set(kind, (l = []));
    const [x, z] = at(F, s, d);
    l.push(new THREE.Matrix4().makeRotationY(face(f)).setPosition(x, y, z));
  };
  /** windows along a front (at `d`, facing `f`) on each floor */
  const windows = (F: Frame, ss: number[], d: number, f: P2, ys: number[], frame: string, w = 1.1, h = 1.35): void => {
    const tex = windowTex(frame);
    for (const y of ys) for (const s of ss) {
      pic(tex, w, h, F, s, d, y, f, { roughness: 0.4, metalness: 0.2 });
      blk(G, F, s - w / 2 - 0.08, s + w / 2 + 0.08, d - 0.3, d, y + h / 2 + 0.02, y + h / 2 + 0.12, '#d9d2c2');      // the chhajja over it (the fronts all face the lane: -d)
    }
  };

  // ================================================================ the parking, and the house behind it
  {
    const F = LOT, CREAM = '#ddd3bb', CAP = '#a89c82', PINK = '#d9a79a';
    const toLane: P2 = [-F.n[0], -F.n[1]];
    // the paving, the bays painted on it
    blk(G, F, LOT_S0, LOT_S1, LOT_D0, LOT_D1, 0, 0.05, '#8f8c86');
    flat(bayTex(), F, LOT_S0 + 0.6, LOT_S1 - 0.6, LOT_D1 - 6.2, LOT_D1 - 0.2, 0.056, null);
    // the boundary: the two sides, the front either side of the gate, the gate's pillars and its open leaves
    wallAlongD(F, LOT_S0, LOT_D0, LOT_D1, 1.3, CREAM, CAP);
    wallAlongD(F, LOT_S1, LOT_D0, LOT_D1, 1.3, CREAM, CAP);
    wallAlongS(F, LOT_S0, GATE_S0, LOT_D0, 1.1, CREAM, CAP);
    wallAlongS(F, GATE_S1, LOT_S1, LOT_D0, 1.1, CREAM, CAP);
    for (const s of [GATE_S0, GATE_S1]) { blk(G, F, s - 0.3, s + 0.3, LOT_D0 - 0.3, LOT_D0 + 0.3, 0, 1.75, PINK); blk(G, F, s - 0.36, s + 0.36, LOT_D0 - 0.36, LOT_D0 + 0.36, 1.75, 1.88, CAP); solid(F, s - 0.32, s + 0.32, LOT_D0 - 0.32, LOT_D0 + 0.32, 1.9); }
    for (const [s, e] of [[GATE_S0 + 0.35, 1], [GATE_S1 - 0.35, -1]] as const) {
      // a leaf of the gate, folded back against the wall inside (bars, a frame)
      for (let k = 0; k <= 10; k++) { const [x, z] = at(F, s + e * 0.05, LOT_D0 + 0.35 + k * 0.23); GM.cyl(x, 0.08, z, 0.018, 1.45, '#3b3f44', 5); }
      for (const y of [0.1, 0.8, 1.52]) blk(GM, F, s + e * 0.02, s + e * 0.08, LOT_D0 + 0.3, LOT_D0 + 2.65, y, y + 0.05, '#3b3f44');
    }
    pic(banner(512, 200, '#f3efe2', '#a3201a', [{ text: 'निजी पार्किंग', size: 70, color: '#a3201a', y: 70 }, { text: 'बाहरी वाहन खड़ा करना मना है', size: 34, color: '#222', y: 150 }]), 1.5, 0.6, F, GATE_S0 - 1.9, LOT_D0 - 0.14, 1.45, toLane);
    // the tin shade over the bays, on its posts
    shade(F, LOT_S0 + 0.3, LOT_S1 - 0.3, LOT_D1 - 6.4, LOT_D1, 2.55, 2.95, tinTex('#9aa3a6'));
    // the house: two floors and a parapet, its front on the parking
    const H = 6.6, D0 = LOT_D1, D1 = HOUSE_D1, S0 = 4, S1 = 20, M = LOT_MID;
    blk(G, F, S0, S1, D0, D1, 0, H, '#e8dcc0');
    blk(G, F, S0 - 0.1, S1 + 0.1, D0 - 0.1, D1 + 0.1, H, H + 0.95, '#d3c6a6');
    blk(G, F, S0 - 0.12, S1 + 0.12, D0 - 0.12, D0 + 0.12, 3.25, 3.4, '#b5a27a');                   // the band between the floors
    solid(F, S0, S1, D0, D1, H + 1, H + 1);
    walls.push(...[[S0 - 0.12, LOT_S0, D0], [S1, LOT_S1, D0]].map(([a, b, d]) => ({ ring: ring(F, Math.min(a, b), Math.max(a, b), d - 0.15, d + 0.15), h: 1.38, base: 0, camH: 1.38, thin: false })));
    blk(G, F, LOT_S0, S0, D0 - 0.12, D0 + 0.12, 0, 1.3, CREAM); blk(G, F, S1, LOT_S1, D0 - 0.12, D0 + 0.12, 0, 1.3, CREAM);
    // its door, a step, the name over it; windows; a balcony over the door
    pic(doorTex('#6b3f22'), 1.3, 2.3, F, M, D0 - 0.03, 1.27, toLane, { roughness: 0.6 });
    blk(G, F, M - 1, M + 1, D0 - 0.55, D0, 0, 0.17, '#a8a39a');
    pic(banner(512, 128, '#1f2a3a', '#c9a24a', [{ text: 'त्रिपाठी निवास', size: 70, color: '#f0d98a', y: 64 }]), 1.3, 0.32, F, M, D0 - 0.03, 2.75, toLane);
    windows(F, [M - 5.8, M - 3, M + 3, M + 5.8], D0 - 0.03, toLane, [1.55, 4.85], '#7a4a2a');
    blk(G, F, M - 1.8, M + 1.8, D0 - 1.1, D0, 3.4, 3.55, '#cfc4a8');
    for (let s = M - 1.7; s <= M + 1.7; s += 0.2) { const [x, z] = at(F, s, D0 - 1.05); GM.cyl(x, 3.55, z, 0.014, 0.85, '#3b3f44', 4); }
    blk(GM, F, M - 1.8, M + 1.8, D0 - 1.1, D0 - 1.0, 4.38, 4.44, '#3b3f44');
    pic(doorTex('#6b3f22'), 1.1, 2.1, F, M, D0 - 0.03, 4.55, toLane, { roughness: 0.6 });
    // the bikes in their bays, nose in (the black Bullet is the story's: stage 4 stands it on its own)
    const into: P2 = [F.n[0], F.n[1]];
    for (const [s, kind] of [[3.6, 'scooter'], [5.7, 'pulsar'], [7.7, 'scooter'], [9.8, 'pulsar'], [14.4, 'scooter'], [16.4, 'enfield'], [18.6, 'pulsar'], [20.6, 'scooter']] as [number, string][]) park(kind, F, s, LOT_D1 - 2.2 - rnd(s) * 0.4, into, 0.05);
    // a bucket, a hose, a cycle against the side wall
    GM.cyl(...(() => { const [x, z] = at(F, LOT_S1 - 0.6, 8.2); return [x, 0.05, z] as const; })(), 0.17, 0.32, '#2a62b8', 10);
    park('cycle', F, LOT_S0 + 0.5, 10.5, F.u, 0.05);
  }

  // ================================================================ Bips's house on Ganges Club Lane
  {
    const F = GC, CREAM = '#efe6cf', TRIM = '#7c2a2a';
    const toLane: P2 = [-F.n[0], -F.n[1]];
    blk(G, F, BIPS_S0, BIPS_S1, BIPS_D0, BIPS_D1, 0, 0.04, '#9a968c');
    flat(grassTex(), F, BIPS_S0 + 0.3, BIPS_S1 - 0.3, BIPS_D0 + 0.3, 9.6, 0.05, [4, 1.5]);
    blk(G, F, BIPS_GATE[0], BIPS_GATE[1], BIPS_D0, 10.2, 0.04, 0.09, '#c9c2b2');                   // the path to the door
    // the boundary wall, its gate, the name on a pillar
    wallAlongS(F, BIPS_S0, BIPS_GATE[0], BIPS_D0, 1.5, CREAM, TRIM);
    wallAlongS(F, BIPS_GATE[1], BIPS_S1, BIPS_D0, 1.5, CREAM, TRIM);
    wallAlongD(F, BIPS_S0, BIPS_D0, BIPS_D1, 1.8, CREAM, TRIM);
    wallAlongD(F, BIPS_S1, BIPS_D0, BIPS_D1, 1.8, CREAM, TRIM);
    wallAlongS(F, BIPS_S0, BIPS_S1, BIPS_D1, 1.8, CREAM, TRIM);
    for (const s of BIPS_GATE) { blk(G, F, s - 0.32, s + 0.32, BIPS_D0 - 0.32, BIPS_D0 + 0.32, 0, 2.0, CREAM); blk(G, F, s - 0.38, s + 0.38, BIPS_D0 - 0.38, BIPS_D0 + 0.38, 2.0, 2.14, TRIM); solid(F, s - 0.34, s + 0.34, BIPS_D0 - 0.34, BIPS_D0 + 0.34, 2.15); }
    for (const [s, e] of [[BIPS_GATE[0] + 0.36, 1], [BIPS_GATE[1] - 0.36, -1]] as const) {
      for (let k = 0; k <= 7; k++) { const [x, z] = at(F, s + e * 0.05, BIPS_D0 + 0.3 + k * 0.17); GM.cyl(x, 0.05, z, 0.016, 1.6, '#2c2c2e', 5); }
      for (const y of [0.1, 1.62]) blk(GM, F, s + e * 0.02, s + e * 0.08, BIPS_D0 + 0.28, BIPS_D0 + 1.5, y, y + 0.05, '#2c2c2e');
    }
    pic(banner(256, 128, '#2a2a2a', '#c9a24a', [{ text: 'मल्होत्रा विला', size: 40, color: '#f0d98a', y: 64 }]), 0.6, 0.3, F, BIPS_GATE[0] - 0.33, BIPS_D0 - 0.33, 1.5, toLane);
    // the house: two floors, a terrace parapet, a porch on two columns over the door
    const S0 = -16, S1 = -2, D0 = 10.6, D1 = 20.4, H = 6.8, M = BIPS_MID;
    blk(G, F, S0, S1, D0, D1, 0, H, CREAM);
    blk(G, F, S0 - 0.15, S1 + 0.15, D0 - 0.15, D1 + 0.15, H, H + 0.9, '#e6dcc2');
    blk(G, F, S0 - 0.18, S1 + 0.18, D0 - 0.18, D1 + 0.18, H + 0.9, H + 1.0, TRIM);
    blk(G, F, S0 - 0.15, S1 + 0.15, D0 - 0.15, D0 + 0.15, 3.3, 3.48, TRIM);
    solid(F, S0, S1, D0, D1, H + 1);
    blk(G, F, M - 1.8, M + 1.8, D0 - 2.2, D0, 3.0, 3.25, '#e6dcc2');                                  // the porch roof
    blk(G, F, M - 1.85, M + 1.85, D0 - 2.25, D0 - 2.05, 2.86, 3.0, TRIM);
    for (const s of [M - 1.5, M + 1.5]) { const [x, z] = at(F, s, D0 - 2.0); G.cyl(x, 0, z, 0.13, 3.0, '#f4eedf', 12); walls.push({ ring: [[x - 0.14, z - 0.14], [x + 0.14, z - 0.14], [x + 0.14, z + 0.14], [x - 0.14, z + 0.14]], h: 3, base: 0, camH: 3, thin: false }); }
    blk(G, F, M - 1.6, M + 1.6, D0 - 1.6, D0, 0, 0.15, '#b9b3a6');
    pic(doorTex('#4a2a18'), 1.4, 2.35, F, M, D0 - 0.03, 1.32, toLane, { roughness: 0.55 });
    windows(F, [M - 5.2, M - 3.1, M + 3.1, M + 5.2], D0 - 0.03, toLane, [1.6, 4.9], '#ffffff', 1.2, 1.4);
    windows(F, [M], D0 - 0.03, toLane, [4.9], '#ffffff', 1.5, 1.4);
    // a balcony along the first floor, glass and steel
    blk(G, F, M - 6, M + 6, D0 - 1.0, D0, 3.48, 3.62, '#e6dcc2');
    blk(GM, F, M - 6, M + 6, D0 - 0.98, D0 - 0.92, 3.62, 4.5, '#8fa4ad');
    blk(GM, F, M - 6, M + 6, D0 - 1.0, D0 - 0.9, 4.5, 4.56, '#c8c8c8');
    // pots on the parapet by the gate, a bush or two
    for (const s of [BIPS_S0 + 1, BIPS_S0 + 2.4, BIPS_S1 - 3.4, BIPS_S1 - 1.6]) { const [x, z] = at(F, s, BIPS_D0 + 1.0); GM.cyl(x, 0.05, z, 0.22, 0.38, '#a5532e', 10, 0.16); G.sphere(x, 0.62, z, 0.32, '#3d6b2a', 1, 0.8, 1); }
  }

  // ================================================================ the chai tapri
  {
    const F = TL, toLane: P2 = [-F.n[0], -F.n[1]];
    // the stall: blue tin walls on three sides, its counter out front, the chaiwala's room behind it (a door in its
    // side), a roof; the tin shade over it and over the benches
    const S0 = STALL_S0, S1 = STALL_S1, W = 0.14;
    blk(G, F, S0 + W, S1 - W, COUNTER_D1, STALL_D1 - W, 0, 0.04, '#7d6a58');                     // the floor
    blk(G, F, S0, S1, STALL_D1 - W, STALL_D1, 0, STALL_H, '#3f6f9a');                            // the back
    blk(G, F, S1 - W, S1, COUNTER_D0, STALL_D1, 0, STALL_H, '#3f6f9a');                          // the far side
    blk(G, F, S0, S0 + W, COUNTER_D0, DOOR_D0, 0, STALL_H, '#3f6f9a');                           // the near side, round its door
    blk(G, F, S0, S0 + W, DOOR_D1, STALL_D1, 0, STALL_H, '#3f6f9a');
    blk(G, F, S0, S0 + W, DOOR_D0, DOOR_D1, 2.0, STALL_H, '#3f6f9a');
    blk(G, F, S0 - 0.05, S1 + 0.05, COUNTER_D0 - 0.05, STALL_D1 + 0.05, STALL_H, STALL_H + 0.06, '#5a6670');   // the roof
    blk(G, F, S0 + W, S1 - W, COUNTER_D0 + 0.05, COUNTER_D1, 0, COUNTER_H - 0.05, '#6a4a30');     // the counter
    blk(G, F, S0 + 0.05, S1 - 0.05, COUNTER_D0, COUNTER_D1 + 0.05, COUNTER_H - 0.05, COUNTER_H, '#8a8a84');
    solid(F, S0, S1, COUNTER_D0, COUNTER_D1, COUNTER_H, 0);
    solid(F, S0, S1, STALL_D1 - W - 0.04, STALL_D1, STALL_H);
    solid(F, S1 - W - 0.04, S1, COUNTER_D0, STALL_D1, STALL_H);
    solid(F, S0, S0 + W + 0.04, COUNTER_D0, DOOR_D0, STALL_H);
    solid(F, S0, S0 + W + 0.04, DOOR_D1, STALL_D1, STALL_H);
    // inside: a shelf on the back wall (tins, jars, packets of rusk), the gas cylinder, a crate, a stool
    blk(G, F, S0 + 0.3, S1 - 0.3, STALL_D1 - 0.42, STALL_D1 - W, 1.35, 1.39, '#6a4a30');
    for (let i = 0; i < 9; i++) {
      const [x, z] = at(F, S0 + 0.5 + i * 0.4, STALL_D1 - 0.3);
      if (i % 3 === 1) GM.cyl(x, 1.39, z, 0.07, 0.2, '#cfd8d8', 10); else GM.box(x, 1.5, z, 0.22, 0.22, 0.14, ['#d8a628', '#c8382a', '#e8e0c8'][i % 3], F.ry);
    }
    const [gx, gz] = at(F, S1 - 0.45, STALL_D1 - 0.45); GM.cyl(gx, 0.04, gz, 0.15, 0.62, '#b8261c', 14, 0.12);
    const [rx, rz] = at(F, S1 - 0.5, COUNTER_D1 + 0.4); GM.box(rx, 0.22, rz, 0.45, 0.36, 0.35, '#a07a4a', F.ry);
    const [tx, tz] = at(F, S0 + 1.4, STALL_D1 - 0.55); GM.cyl(tx, 0.04, tz, 0.16, 0.42, '#3a5a8a', 10);
    shade(F, TAPRI_S0 + 0.5, TAPRI_S1 - 0.5, 4.4, 10.1, 2.25, 2.6, tinTex('#8a7d6a'));
    // the stove on the counter, the big kettle on it, the glasses and kulhads, a jar of rusks
    const [kx, kz] = at(F, TAPRI_S0 + 6.1, 7.72);
    GM.cyl(kx, 1.0, kz, 0.17, 0.12, '#2a2a2a', 12);
    GM.cyl(kx, 1.12, kz, 0.16, 0.26, '#b8b4aa', 14, 0.12);
    GM.cyl(kx, 1.38, kz, 0.05, 0.06, '#8c887e', 8);
    for (let i = 0; i < 6; i++) { const [x, z] = at(F, TAPRI_S0 + 7.0 + (i % 3) * 0.13, 7.65 + Math.floor(i / 3) * 0.14); GM.cyl(x, 1.0, z, 0.035, 0.08, '#a4502c', 8, 0.028); }
    for (let i = 0; i < 4; i++) { const [x, z] = at(F, TAPRI_S0 + 7.7 + i * 0.12, 7.62); GM.cyl(x, 1.0, z, 0.03, 0.09, '#d8e2e2', 8); }
    const [jx, jz] = at(F, TAPRI_S0 + 8.6, 7.7); GM.cyl(jx, 1.0, jz, 0.12, 0.3, '#cfd8d8', 10);
    // the board: Bhole Chai, famous the world over
    pic(canvasTex(1024, 256, (x) => {
      x.fillStyle = '#d8261c'; x.fillRect(0, 0, 1024, 256);
      x.fillStyle = '#ffd34a'; x.fillRect(0, 0, 1024, 18); x.fillRect(0, 238, 1024, 18);
      x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `bold 110px ${DEVA}`; x.fillText('भोले चाय', 512, 100, 960);
      x.fillStyle = '#ffd34a'; x.font = `bold 46px ${DEVA}`; x.fillText('★ विश्व प्रसिद्ध ★  कुल्हड़ वाली स्पेशल', 512, 196, 960);
    }), 3.9, 0.95, F, TAPRI_S0 + 7.1, 7.35, 2.85, toLane);
    for (const s of [TAPRI_S0 + 5.15, TAPRI_S0 + 9.05]) { const [x, z] = at(F, s, 7.4); GM.cyl(x, 2.3, z, 0.03, 1.05, '#4a4a48', 5); }
    // two benches before it, under the tin
    for (const [s0, s1] of [[TAPRI_S0 + 0.9, TAPRI_S0 + 3.4], [TAPRI_S0 + 9.8, TAPRI_S0 + 12.2]]) {
      blk(G, F, s0, s1, 5.3, 5.85, 0.42, 0.48, '#7a5a3a');
      for (const s of [s0 + 0.15, s1 - 0.15]) for (const d of [5.38, 5.77]) { const [x, z] = at(F, s, d); GM.cyl(x, 0, z, 0.025, 0.42, '#3b3f44', 5); }
      walls.push({ ring: ring(F, s0, s1, 5.3, 5.85), h: 0.48, base: 0, camH: 0, thin: false });
    }
    // a bench for the stall's own side (they sit on the near one): the far one has a crate of empty kulhads by it
    const [cx, cz] = at(F, TAPRI_S1 - 0.6, 6.4); GM.box(cx, 0.2, cz, 0.5, 0.4, 0.4, '#a07a4a', F.ry);
    // a lamp on the shade's edge
    const [lx, lz] = at(F, TAPRI_S0 + 7.1, 5.0); GM.sphere(lx, 2.2, lz, 0.08, '#fff6d8');
  }

  // ================================================================ about the tapri's lane
  // what a lane has standing about: a bit of broken wall, a handcart, crates, drums, a heap of bricks, a transformer
  {
    const F = TL;
    for (const c of CLUTTER) {
      const { s0, s1, d0, d1, h } = c, sm = (s0 + s1) / 2, dm = (d0 + d1) / 2;
      solid(F, s0, s1, d0, d1, h, 0);
      if (c.kind === 'wall') {
        // plastered brick, broken off: a high bit and a low bit, bricks showing where it broke
        blk(G, F, s0, sm + 0.4, d0, d1, 0, h, '#b8aa90');
        blk(G, F, sm + 0.4, s1, d0, d1, 0, h * 0.72, '#b0a288');
        for (let i = 0; i < 5; i++) blk(G, F, sm + 0.25 + i * 0.12, sm + 0.36 + i * 0.12, d0 - 0.01, d1 + 0.01, h * (0.72 + (4 - i) * 0.05), h * (0.78 + (4 - i) * 0.05), '#9a4a30');
      } else if (c.kind === 'cart') {
        // a wooden thela: its bed on two cycle wheels and a prop, sacks and a heap of onions on it
        blk(G, F, s0, s1, d0, d1, 0.62, 0.7, '#8a6236');
        blk(G, F, s0, s1, d0, d0 + 0.05, 0.7, 0.82, '#7a5530'); blk(G, F, s0, s1, d1 - 0.05, d1, 0.7, 0.82, '#7a5530');
        for (const d of [d0 + 0.05, d1 - 0.05]) {
          const [x, z] = at(F, sm, d);
          GM.add(new THREE.TorusGeometry(0.3, 0.025, 6, 18), '#2a2a2a', new THREE.Matrix4().makeRotationY(Math.atan2(F.n[0], F.n[1])).setPosition(x, 0.32, z));
        }
        for (const s of [s0 + 0.1, s1 - 0.1]) { const [x, z] = at(F, s, dm); GM.cyl(x, 0, z, 0.03, 0.62, '#5d5a55', 6); }
        for (let i = 0; i < 3; i++) { const [x, z] = at(F, s0 + 0.45 + i * 0.6, dm); G.sphere(x, 0.86, z, 0.26, ['#c9b48a', '#b8a078', '#cdb890'][i], 1.1, 0.7, 0.9); }
        const [ox, oz] = at(F, s1 - 0.35, dm); G.sphere(ox, 0.78, oz, 0.22, '#8a3a4a', 1, 0.55, 1);
      } else if (c.kind === 'maruti' || c.kind === 'swift') {
        // a car left at the side of the lane, nose toward the bend
        park(c.kind, F, sm, dm, F.u);
      } else if (c.kind === 'drums') {
        // two blue plastic drums, a third lying on its side
        for (const s of [s0 + 0.4, s1 - 0.4]) { const [x, z] = at(F, s, dm); GM.cyl(x, 0, z, 0.3, h, '#2a5aa8', 16, 0.29); }
      } else if (c.kind === 'bricks') {
        // a heap of bricks for somebody's building, stacked at the back, tumbled at the front
        blk(G, F, s0 + 0.1, s1 - 0.1, dm, d1, 0, h, '#a4553a');
        blk(G, F, s0, s1, d0, dm, 0, h * 0.55, '#9a4c34');
        for (let i = 0; i < 6; i++) { const [x, z] = at(F, s0 + 0.3 + i * 0.35, d0 - 0.15 - (i % 2) * 0.12); GM.box(x, 0.04, z, 0.22, 0.07, 0.1, '#a4553a', F.ry + i * 0.4); }
      } else {
        // the transformer on its brick plinth, its fins, the cables up out of it
        blk(G, F, s0, s1, d0, d1, 0, 0.6, '#9a8a78');
        blk(G, F, s0 + 0.25, s1 - 0.25, d0 + 0.2, d1 - 0.2, 0.6, h, '#5d6a62');
        for (let i = 0; i < 5; i++) blk(GM, F, s0 + 0.35 + i * 0.22, s0 + 0.39 + i * 0.22, d0 + 0.1, d0 + 0.2, 0.7, h - 0.1, '#4d5a52');
        for (const s of [s0 + 0.5, sm, s1 - 0.5]) { const [x, z] = at(F, s, dm); GM.cyl(x, h, z, 0.05, 0.3, '#c8c0b0', 8); }
      }
    }
  }

  // ---- built
  const plain = new THREE.Mesh(G.build(), grimeMat({ vertexColors: true, roughness: 0.92 }, { streak: 0.6, dirt: 0.5, crack: 0.3, grain: 0.6, bump: 1.2, edge: 0.5 }));
  const metal = new THREE.Mesh(GM.build(), litMat({ roughness: 0.6, metalness: 0.2 }));
  for (const m of [plain, metal]) { m.castShadow = m.receiveShadow = true; group.add(m); }
  for (const [kind, mats] of bikes) void parkedKind(group, kind, mats);
  return { group, walls };
}
