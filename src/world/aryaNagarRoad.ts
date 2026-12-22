import * as THREE from 'three';
import { Geo, banner, litMat, rnd } from './geo';
import { grimeMat } from './grime';
import { FOOTPATHS } from './footpaths';
import { makeTrees, TREE, type TreeSpot } from './trees';
import { parkedKind } from './chandraGupta';
import { canvasTex, flag } from './srinivasHome';
import { pointInPoly, type Building, type MapData, type P2, type Road } from './types';

/*
 The way to the ATM (stage 5, mission 1), after the user's Street View screenshots (2026-12-20, taken in order along the
 way) and their map with the route drawn on it: out of the lane home, right up BS Park Lane past Palika Stadium
 (palikaStadium.ts has that stretch: the fence, the cream and white walls across from it), and from the stadium's far
 corner on:
   the lane's mouth   Parasuram Vatika Lane behind an orange gate under an arch board with the flag across its middle
                      (the leaves stand open here: the lane is a road on the map), a cream wall of old posters, a big
                      tree in a round platform painted in green and white checks
   BS Park Lane, NE   a wide paved footpath behind a yellow and black kerb, a row of big trees in it, a long orange wall
                      in panels; a white room behind it; at the far end a low orange brick wall and a trough, then
                      Rajrajeshwar temple faced in white tiles (teal doors, a red folding grille, the name along its
                      fascia, a flag), crazy paving before it, a red cage of a verandah hung with banners, a low
                      painted wall, and on the corner a transformer on two poles behind white lattice screens, a little
                      orange spire behind
   BS Park Lane, SW   brick wall painted orange, bare brick, white wall; a tall concrete wall with a paan masala
                      hoarding and a blue sheet gate between two very tall posts; a long wall orange below and grey
                      above; a yellow wall with a painted astrologer's ad and old posters; the police outpost (a small
                      yellow room, a cooler box in its wall, a notice board, a tin shade); a bamboo screen; a black
                      stone plaque on the corner
   the junction       Ganges Club Lane crossing (it goes on north-east here: the map's road stopped at its edge)
   Sabzi Mandi Road   (the map had only its first metres) the bazaar on to the crossing with James Princep Street:
                      houses over shops wall to wall on both sides, the white corner house with rounded balconies and a
                      doctor's board, a mobile shop, a chemist, the hospital in dark cladding (hospital.ts: its ward), a namkeen shop under a
                      striped awning, a bakery, an ice cream parlour; across, the long cream house with brown shutters,
                      a kirana store, the old corner house, a concrete lane, and past the lane the ATM (atmBooth.ts
                      stands there now, where the map's pin is); then sweets, paan, toys, a jeweller with a round pillar
                      on the corner, a sweet shop in tan panels across from it, fruit under a yellow sheet
 dressAryaNagar(map), before the city is built: the roads (Sabzi Mandi Road, the lanes off it, Ganges Club Lane's
 north-east arm), the map's houses off this ground, the rows' footprints (the city builds them as it builds any shop
 row). buildAryaNagar() adds what the city does not draw: the walls, the temple, the boards, the awnings. Every shop's
 name is made up.
*/

interface Frame { o: P2; u: P2; n: P2; ry: number }
const mk = (o: P2, dx: number, dz: number): Frame => { const l = Math.hypot(dx, dz), u: P2 = [dx / l, dz / l]; return { o, u, n: [-u[1], u[0]], ry: Math.atan2(-u[1], u[0]) }; };
/** `s` m along the frame, `d` m to its right going along it (the stadium's side of BS Park Lane, the ATM's of the bazaar) */
const at = (F: Frame, s: number, d: number): P2 => [F.o[0] + F.u[0] * s + F.n[0] * d, F.o[1] + F.u[1] * s + F.n[1] * d];
const ring = (F: Frame, s0: number, s1: number, d0: number, d1: number): P2[] => [at(F, s0, d0), at(F, s1, d0), at(F, s1, d1), at(F, s0, d1)];

/** BS Park Lane at Parasuram Vatika Lane (the stadium's far corner) and at Ganges Club Lane: the map's own points */
const A0: P2 = [265.27, -545.17], A1: P2 = [164.61, -657.72];
const BS_ID = 44135092, GANGES_ID = 44135091;
export const SABZI_ID = 990000031;
const B = mk(A0, A1[0] - A0[0], A1[1] - A0[1]);
const BL = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]);
/** Sabzi Mandi Road from the junction (the way the map's stub of it pointed), Ganges Club Lane's two arms */
const S = mk(A1, 157.1 - 164.61, -665.86 + 657.72);
const GE = mk(A1, 176.78 - 164.61, -665.86 + 657.72), GW = mk(A1, 137.11 - 164.61, -640.21 + 657.72);
/** along the bazaar: the lane by the ATM, the crossing with James Princep Street, the road's end */
const LANE_S = 77.5, CROSS_S = 144.5, END_S = 178;
const AL = mk(at(S, LANE_S, 0), S.n[0], S.n[1]), JP = mk(at(S, CROSS_S, 0), S.n[0], S.n[1]), LL = mk(at(S, CROSS_S, 0), -S.n[0], -S.n[1]);
/** the bazaar's fronts from the road's middle (a 7 m road, the footpath, a step) */
const FRONT = 6.2;

/** the ATM (atmBooth.ts): its middle on the road's line, along the road, out to its side */
export const ATM_PLACE: { c: P2; t: P2; n: P2 } = { c: at(S, 85, 0), t: S.u, n: S.n };
const ATM_LOT: [number, number] = [79.8, 90.2];
/** the hospital on the bazaar's left (the ward he wakes in: hospital.ts): the ward's middle, along its back wall, outside its door */
export const HOSPITAL_PLACE: { c: P2; u: P2; door: P2 } = { c: at(S, 46.5, -(FRONT + 4.2)), u: S.u, door: at(S, 46.5, -4.7) };
let atmStands = false;
/** stage 5: the booth stands on its lot (else a shuttered shop does) */
export const setAtmStage = (on: boolean): void => { atmStands = on; };

interface Lot { s0: number; s1: number; fl: number; col: string; depth?: number; brick?: boolean; plain?: boolean; round?: boolean;
  board?: [bg: string, fg: string, text: string, sub?: string, subCol?: string]; up?: [bg: string, fg: string, text: string, sub?: string];
  awn?: [string, string] }
const LEFT: Lot[] = [
  { s0: 5, s1: 17, fl: 3, col: '#f2f0ea', round: true, board: ['#efe9d6', '#1a1a1a', 'डा. राकेश सक्सेना', 'M.B.B.S.  ·  DR. RAKESH SAXENA', '#8a1f1a'] },
  { s0: 17, s1: 25, fl: 3, col: '#ece8dc' },
  { s0: 25, s1: 33, fl: 3, col: '#d9cdb4', board: ['#e8b92c', '#15306e', 'GOYAL MOBILE POINT', 'Mobile · Accessories · Repairing', '#3a2a10'] },
  { s0: 33, s1: 42, fl: 3, col: '#efe9dc', board: ['#f6f4ee', '#c8261a', '✚ शिवा मेडिकल्स', 'अंग्रेजी दवाखाना  ·  आर्य नगर', '#1c2f7a'], up: ['#c9764a', '#fff6e6', 'A-ONE HOME TUTORS', 'Teacher at your doorstep · All classes'] },
  { s0: 42, s1: 51, fl: 3, col: '#dbbcb6', board: ['#4b4d52', '#e4e6ea', '✚ आरोग्य हॉस्पिटल', 'AROGYA HOSPITAL  ·  EMERGENCY 24 x 7', '#ff8a7a'] },
  { s0: 51, s1: 59, fl: 2, col: '#efe4c8', board: ['#1f3f9a', '#f4d35e', 'Gujarat Namkeen Bhandar', 'Specialist in Gujarati Namkeen, Dhokla & Khasta', '#ffffff'], up: ['#ece6d2', '#3a3a3a', 'Make milk delicious', 'MODERN BAKERS'], awn: ['#2c3f7c', '#e9e2c8'] },
  { s0: 59, s1: 65.5, fl: 3, col: '#b9b3a6', board: ['#2456b8', '#ffffff', 'MODERN BAKERS', 'Patties · Pastries · Cake · Ice Cream', '#f4d35e'] },
  { s0: 65.5, s1: 72, fl: 3, col: '#b9b3a6', board: ['#d5342b', '#ffffff', 'Himalaya ICE CREAM', 'FAST FOOD', '#ffe9a8'] },
  { s0: 72, s1: 80, fl: 3, col: '#e7c3c8', board: ['#1c3f94', '#ffffff', 'DR. S. K. GOEL', 'Eye & Retina Clinic', '#cfe0ff'] },
  { s0: 80, s1: 89, fl: 3, col: '#efece4', board: ['#f2f2ee', '#1c3f94', 'आर्य मेडिकल स्टोर', 'दवाइयाँ · सर्जिकल', '#c8261a'] },
  { s0: 89, s1: 97, fl: 2, col: '#c8281e', board: ['#b01f18', '#ffffff', 'DESI SWAAD', 'Namkeen · Masale · Achaar', '#ffd9a0'] },
  { s0: 97, s1: 107, fl: 3, col: '#aaa69c', brick: true },
  { s0: 107, s1: 117, fl: 3, col: '#e9e3d2', board: ['#2a2f3a', '#f2c21b', 'KISHAN RADIO & ELECTRICALS', 'Fans · Coolers · Wiring', '#ffffff'], awn: ['#d9cfb4', '#cfc4a6'] },
  { s0: 117, s1: 133, fl: 1, col: '#c79a64', depth: 12, board: ['#c9965a', '#f6e7b8', 'NAVRATAN BHOG', 'Sweets & Namkeen', '#5a3210'] },
  { s0: 133, s1: 141.6, fl: 2, col: '#d9d2c2', brick: true },
  { s0: 147.4, s1: 160, fl: 3, col: '#e8e2d2' },
  { s0: 160, s1: END_S, fl: 3, col: '#efe6cf' },
];
const RIGHT: Lot[] = [
  { s0: 5, s1: 30, fl: 2, col: '#ead9bd', depth: 11 },
  { s0: 30, s1: 41, fl: 3, col: '#e9cfc6', board: ['#1c3f94', '#ffffff', 'Kanpur Surgicals Pvt. Ltd.', 'Medical · Surgical · Lab', '#f4d35e'], awn: ['#2f8a5e', '#2a7c54'] },
  { s0: 41, s1: 52, fl: 3, col: '#e6dcc6' },
  { s0: 52, s1: 63, fl: 2, col: '#d8cfbd', board: ['#efe8d2', '#1f7a3a', 'शुभम किराना स्टोर', 'आटा · दाल · तेल · मसाले', '#8a1f1a'], up: ['#2f9a3c', '#fff7c2', '100% शुद्ध', 'सरसों का तेल'], awn: ['#e4dcc8', '#d9d0ba'] },
  { s0: 63, s1: 75.4, fl: 2, col: '#ead8b4', depth: 12, board: ['#d8d2c0', '#2a2a2a', 'TIME WATCH SPECIALIST', 'Repairing · Cells · Straps', '#8a1f1a'], awn: ['#b5433c', '#d9d0c4'] },
  { s0: 90.4, s1: 100, fl: 3, col: '#e7c3c8', board: ['#e2871f', '#ffffff', 'गोपाल नमकीन एण्ड स्वीट्स', '', '#8a1f1a'], awn: ['#e9e4d8', '#8a6a4a'] },
  { s0: 100, s1: 110, fl: 3, col: '#efede6', board: ['#1b3d8f', '#ffffff', 'SHANKAR PAAN', '& MOCKTAIL', '#f4d35e'] },
  { s0: 110, s1: 120, fl: 2, col: '#a9a498', brick: true },
  { s0: 120, s1: 132, fl: 3, col: '#e4e0d6', board: ['#e3d84a', '#1d4d2a', 'PLAY N JOY  TOYS & GIFTS', 'Arya Nagar', '#8a1f1a'], up: ['#1c3f94', '#ffffff', 'SMILE DENTAL CLINIC', 'Dr. Sangeeta Mehra'], awn: ['#7fa06a', '#e2dcc4'] },
  { s0: 132, s1: 141.6, fl: 3, col: '#efe9dc', board: ['#8f1f1a', '#f2d27a', 'AGARWAL JEWELLERS', '', '#f2d27a'] },
  { s0: 147.4, s1: 160, fl: 2, col: '#e9e6de', board: ['#1b1b1b', '#f4f4f0', 'Kanchan', 'DRY CLEANERS & DYERS', '#f4f4f0'], awn: ['#2b62b5', '#2759a6'] },
  { s0: 160, s1: END_S, fl: 3, col: '#e6dcc6' },
];
const PALETTE = ['#eee8da', '#f1ede4', '#e8dfca', '#efe6cf', '#e4d9c3', '#f3efe6', '#e9d27f', '#e7c3c8', '#cfe0e8', '#ddd3bf'];

/** every plot this module builds on or keeps for itself (the map's own houses with a corner in one go) */
function grounds(): P2[][] {
  return [
    ring(B, -12, BL + 4, -16, 21),
    ring(S, -8, END_S + 12, -22, 24), ring(GE, 0, 70, -16, 16), ring(GW, 0, 60, -4, 16),
    ring(AL, 0, 48, -9, 9), ring(JP, 0, 54, -12, 12), ring(LL, 0, 44, -11, 11),
  ];
}
const inB = (x: number, z: number): [number, number] => { const dx = x - B.o[0], dz = z - B.o[1]; return [dx * B.u[0] + dz * B.u[1], dx * B.n[0] + dz * B.n[1]]; };
const inS = (x: number, z: number): [number, number] => { const dx = x - S.o[0], dz = z - S.o[1]; return [dx * S.u[0] + dz * S.u[1], dx * S.n[0] + dz * S.n[1]]; };
/** its own paving: no weeds, no park trees */
export function aryaGround(x: number, z: number): boolean {
  const [s, d] = inB(x, z);
  if (s > 3 && s < BL - 2 && d > 6 && d < 15.5) return true;
  if (s > -4 && s < 4 && d > 4 && d < 16) return true;
  const [s2, d2] = inS(x, z);
  return s2 > 0 && s2 < END_S + 10 && Math.abs(d2) < FRONT + 0.4;
}
/** none of the street's own trees on the wide footpath (it has its row) or in the bazaar */
export function aryaKeepOff(x: number, z: number, what: 'tree' | 'pole'): boolean {
  const [s, d] = inB(x, z);
  if (s > -12 && s < BL + 6 && d > -9 && d < 12) return what === 'tree' || (d > 6.3 && s > 104);
  const [s2, d2] = inS(x, z);
  return what === 'tree' && s2 > -6 && s2 < END_S + 10 && Math.abs(d2) < 10;
}

export function dressAryaNagar(map: MapData): void {
  if (map.roads.some((r) => r.id === SABZI_ID)) return;
  const bs = map.roads.find((r) => r.id === BS_ID), gc = map.roads.find((r) => r.id === GANGES_ID);
  const near = (p: P2, q: P2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.5;
  if (!bs || !gc || !near(bs.pts[1], A1)) return;
  // ---- the roads
  const j: P2 = [...bs.pts[1]] as P2;
  bs.pts = bs.pts.slice(1);                                         // (its stub past the junction is Sabzi Mandi Road now)
  const road = (id: number, pts: P2[], w: number, cls: string, sidewalk: string, name: string): Road =>
    ({ ...bs, id, pts, w, cls, sidewalk, name, lanes: w > 6 ? 2 : 1, oneway: false, bridge: false, layer: 0, divider: false, median: undefined, medianRuns: undefined });
  const lane = at(S, LANE_S, 0), cross = at(S, CROSS_S, 0);
  map.roads.push(
    road(SABZI_ID, [j, lane, cross, at(S, END_S, 0)], 7, 'residential', 'both', 'Sabzi Mandi Road'),
    road(SABZI_ID + 1, [[...lane] as P2, at(AL, 38, 0)], 4, 'service', '', ''),
    road(SABZI_ID + 2, [[...cross] as P2, at(JP, 44, 0)], 5.5, 'residential', '', 'James Princep Street'),
    road(SABZI_ID + 3, [[...cross] as P2, at(LL, 34, 0)], 4.5, 'living_street', '', ''),
  );
  if (near(gc.pts[gc.pts.length - 2], A1)) gc.pts[gc.pts.length - 1] = at(GE, 62, 0);
  // ---- the map's own houses and furniture off this ground
  const G = grounds();
  const on = (x: number, z: number) => G.some((g) => pointInPoly(x, z, g));
  map.buildings = map.buildings.filter((b) => !b.pts.some(([x, z]) => on(x, z)));
  map.furniture = map.furniture.filter((f) => !on(f.p[0], f.p[1]));
  // ---- the rows
  let k = 1;
  const put = (pts: P2[], fl: number, col: string, shop: boolean, o: { brick?: boolean; kept?: boolean } = {}): void => {
    const seed = rnd(k++ * 7.31 + 0.37);
    const b: Building = { pts, h: fl * map.floor_h + (fl === 1 ? 1.2 : 0), base: 0, name: '', src: 'arya', hsrc: '', kind: '', roof: 'flat', style: 'main_road', color: col, front: [0], shop, seed, brick: !!o.brick };
    b.kept = !b.brick && (o.kept ?? seed < 0.8);
    map.buildings.push(b);
  };
  /** a plot on a frame's side: its front edge first */
  const plot = (F: Frame, side: number, s0: number, s1: number, front: number, depth: number): P2[] =>
    [at(F, s0, side * front), at(F, s1, side * front), at(F, s1, side * (front + depth)), at(F, s0, side * (front + depth))];
  for (const [side, lots] of [[-1, LEFT], [1, RIGHT]] as [number, Lot[]][]) for (const l of lots) {
    const D = l.depth ?? 9 + rnd(l.s0 * 1.3 + side) * 4;
    let pts = plot(S, side, l.s0 + 0.05, l.s1 - 0.05, FRONT, D);
    if (l.round) {                                                  // the corner house: its corner to the junction rounded
      const R = 3.6, arc: P2[] = [];
      for (let i = 0; i <= 6; i++) { const t = (i / 6) * Math.PI / 2; const c = at(S, l.s0 + R, side * (FRONT + R)); arc.push([c[0] - side * S.n[0] * R * Math.cos(t) - S.u[0] * R * Math.sin(t), c[1] - side * S.n[1] * R * Math.cos(t) - S.u[1] * R * Math.sin(t)]); }
      // (front edge first: from the far end of the front back to the arc, round it, down the lane's side)
      pts = [at(S, l.s1, side * FRONT), ...arc, at(S, l.s0, side * (FRONT + D)), at(S, l.s1, side * (FRONT + D))];
    }
    put(pts, l.fl, l.col, true, { brick: l.brick, kept: !l.brick });
  }
  // the ATM's lot: houses behind it; a shuttered shop on it when the booth is not there
  put(plot(S, 1, ATM_LOT[0], ATM_LOT[1], 14.2, 8), 3, '#e9e2d0', false);
  if (!atmStands) put(plot(S, 1, ATM_LOT[0], ATM_LOT[1], FRONT, 8), 1, '#ddd6c4', true);
  /** a plain row along a lane: houses wall to wall, a shop now and then */
  const row = (F: Frame, side: number, s0: number, s1: number, front: number, shops = 0.3): void => {
    for (let s = s0; s < s1 - 3;) {
      const w = Math.min(s1 - s, 5.5 + rnd(s * 0.91 + side + F.o[0]) * 5), h = rnd(s * 2.3 + F.o[1]);
      put(plot(F, side, s, s + w - 0.1, front, 8 + h * 4), 2 + (h < 0.6 ? 1 : 0), PALETTE[Math.floor(rnd(s * 5.1 + side) * PALETTE.length)], rnd(s * 3.7) < shops);
      s += w;
    }
  };
  row(GW, 1, 18, 56, 4.0, 0.15); row(GE, -1, 19, 60, 4.0, 0.1);
  row(AL, -1, 19, 38, 2.6, 0); row(AL, 1, 23.5, 38, 2.6, 0);
  row(JP, -1, 17, 44, 3.7, 0.5); row(JP, 1, 17, 44, 3.7, 0.5);
  row(LL, -1, 17, 34, 3.1, 0.4); row(LL, 1, 17, 34, 3.1, 0.4);
  // where a road stops, a house stands across it (the street going on round a bend)
  const cap = (F: Frame, s: number, half: number): void => put([at(F, s, half), at(F, s, -half), at(F, s + 9, -half), at(F, s + 9, half)], 3, PALETTE[Math.floor(rnd(s) * PALETTE.length)], false);
  cap(S, END_S + 1, 12); cap(AL, 39, 7); cap(JP, 45, 9); cap(LL, 35, 8); cap(GE, 63, 9);
}

// ---------------------------------------------------------------- what the city does not draw

type Wall = { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean };
export interface AryaNagarBuild { group: THREE.Group; walls: Wall[] }

const DEVA = "'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',Arial,sans-serif";

/** a shop's board: its name, a line under it */
function boardTex(bg: string, fg: string, text: string, sub = '', subCol = fg): THREE.CanvasTexture {
  const lines = sub ? [{ text, size: 92, color: fg, y: 84 }, { text: sub, size: 44, color: subCol, y: 176 }] : [{ text, size: 110, color: fg, y: 116 }];
  return banner(1024, 232, bg, bg, lines);
}
const stripes = (a: string, b: string): THREE.CanvasTexture => canvasTex(256, 64, (x) => {
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(i * 32, 0, 32, 64); }
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(60,50,40,${rnd(i * 1.3) * 0.12})`; x.fillRect(rnd(i) * 256, rnd(i * 2.1) * 64, 6 + rnd(i * 3.3) * 30, 2 + rnd(i * 4.7) * 8); }
});
/** a lattice of holes in a white sheet */
const jaliTex = (): THREE.CanvasTexture => {
  const t = canvasTex(256, 256, (x) => {
    x.fillStyle = '#e9e7e0'; x.fillRect(0, 0, 256, 256);
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.beginPath(); x.ellipse(i * 32 + 16 + (j % 2) * 16, j * 32 + 16, 10, 12, 0, 0, 7); x.fill(); }
    x.globalCompositeOperation = 'source-over';
    x.strokeStyle = '#d2cfc6'; x.lineWidth = 6; x.strokeRect(0, 0, 256, 256);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
/** bars of red steel, squares open between them; `banners`: flex sheets hung behind */
const cageTex = (banners: boolean): THREE.CanvasTexture => canvasTex(512, 256, (x) => {
  x.clearRect(0, 0, 512, 256);
  if (banners) {
    const B: [number, number, number, number, string, string][] = [[150, 14, 330, 60, '#7a2a22', 'वास्तु सेमिनार'], [170, 84, 300, 150, '#3b4f6a', 'ज्योतिष परामर्श']];
    for (const [bx, by, bw, bh, c, s] of B) { x.fillStyle = c; x.fillRect(bx, by, bw, bh); x.fillStyle = '#f3e9c8'; x.font = `bold 36px ${DEVA}`; x.textAlign = 'center'; x.fillText(s, bx + bw / 2, by + bh / 2 + 12, bw * 0.9); }
  }
  x.strokeStyle = '#c63a26'; x.lineWidth = 2;
  for (let i = 0; i <= 512; i += 13) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); }
  for (let j = 0; j <= 256; j += 13) { x.beginPath(); x.moveTo(0, j); x.lineTo(512, j); x.stroke(); }
  x.lineWidth = 9;
  for (const i of [0, 128, 256, 384, 512]) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); }
  for (const j of [4, 128, 252]) { x.beginPath(); x.moveTo(0, j); x.lineTo(512, j); x.stroke(); }
});
/** the temple's front: white tiles, two teal doors, the red folding grille between them, a cooler box, a black board */
const templeTex = (): THREE.CanvasTexture => canvasTex(1024, 256, (x) => {
  x.fillStyle = '#e7e5df'; x.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 34; i++) for (let j = 0; j < 9; j++) { x.fillStyle = `rgba(${rnd(i * 3 + j) < 0.5 ? '255,255,255' : '120,112,100'},${0.04 + rnd(i * 1.7 + j * 2.3) * 0.08})`; x.fillRect(i * 30 + 1, j * 30 + 1, 28, 28); }
  x.strokeStyle = 'rgba(90,84,74,0.35)'; x.lineWidth = 1;
  for (let i = 0; i <= 1024; i += 30) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); }
  for (let j = 0; j <= 256; j += 30) { x.beginPath(); x.moveTo(0, j); x.lineTo(1024, j); x.stroke(); }
  const door = (x0: number, w: number) => { x.fillStyle = '#1f4a50'; x.fillRect(x0, 46, w, 190); x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(x0 + 8, 60, w - 16, 60); x.strokeStyle = '#17383d'; x.lineWidth = 3; x.strokeRect(x0, 46, w, 190); };
  door(100, 170); door(790, 170);
  x.fillStyle = '#1a1412'; x.fillRect(370, 40, 300, 200);                      // the shrine's dark, through the grille
  x.strokeStyle = '#d2381c'; x.lineWidth = 3;
  for (let i = 370; i <= 670; i += 12) { x.beginPath(); x.moveTo(i, 40); x.lineTo(i, 240); x.stroke(); }
  for (let i = 0; i < 12; i++) for (const j of [70, 140, 210]) { x.beginPath(); x.moveTo(370 + i * 25, j - 25); x.lineTo(382 + i * 25, j); x.lineTo(370 + i * 25, j + 25); x.stroke(); }
  x.lineWidth = 8; x.strokeRect(370, 40, 300, 200); x.beginPath(); x.moveTo(520, 40); x.lineTo(520, 240); x.stroke();
  x.fillStyle = '#d9d6cc'; x.fillRect(832, 70, 96, 46); x.strokeStyle = '#8f8b80'; x.lineWidth = 2;   // the cooler box
  for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(838, 76 + i * 5); x.lineTo(922, 76 + i * 5); x.stroke(); }
  x.fillStyle = '#15171a'; x.fillRect(296, 130, 56, 60);
  x.fillStyle = '#d8d4c8'; x.font = `10px ${DEVA}`; x.textAlign = 'center';
  for (let i = 0; i < 4; i++) x.fillText('समय सारणी', 324, 146 + i * 12);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(70,60,48,${rnd(i * 2.9) * 0.1})`; x.fillRect(rnd(i) * 1024, 200 + rnd(i * 1.9) * 56, 10 + rnd(i * 3.1) * 60, 3 + rnd(i * 4.3) * 10); }
});
/** crazy paving: chips of white and grey marble in cement */
const mosaicTex = (): THREE.CanvasTexture => {
  const t = canvasTex(256, 256, (x) => {
    x.fillStyle = '#8f8a80'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 150; i++) {
      const cx = rnd(i * 1.37) * 256, cy = rnd(i * 2.91) * 256, r = 11 + rnd(i * 4.3) * 11, n = 4 + Math.floor(rnd(i * 5.9) * 3), a0 = rnd(i * 7.7) * 6;
      const v = 205 + Math.floor(rnd(i * 3.3) * 45);
      x.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
      x.beginPath();
      for (let k2 = 0; k2 < n; k2++) { const a = a0 + (k2 / n) * Math.PI * 2, rr = r * (0.75 + rnd(i + k2 * 1.9) * 0.4); x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      x.closePath(); x.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const checkTex = (): THREE.CanvasTexture => {
  const t = canvasTex(64, 64, (x) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#e9e7df' : '#2f6b3f'; x.fillRect(i * 32, j * 32, 32, 32); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 1.5);
  return t;
};
/** a leaf of the orange gate: sheet below, a lattice above with a sunburst */
const leafTex = (): THREE.CanvasTexture => canvasTex(256, 256, (x) => {
  x.clearRect(0, 0, 256, 256);
  x.fillStyle = '#d9682e'; x.fillRect(0, 128, 256, 128);
  x.strokeStyle = '#b9531f'; x.lineWidth = 3; x.strokeRect(8, 136, 240, 112);
  x.strokeStyle = '#d9682e'; x.lineWidth = 4;
  for (let i = -8; i < 16; i++) { x.beginPath(); x.moveTo(i * 22, 128); x.lineTo(i * 22 + 70, 58); x.stroke(); x.beginPath(); x.moveTo(i * 22 + 70, 128); x.lineTo(i * 22, 58); x.stroke(); }
  for (let i = 0; i <= 12; i++) { const a = Math.PI * (i / 12); x.beginPath(); x.moveTo(128, 58); x.lineTo(128 + Math.cos(a) * 150, 58 - Math.sin(a) * 54); x.stroke(); }
  x.lineWidth = 9; x.strokeRect(4, 4, 248, 248); x.beginPath(); x.moveTo(0, 128); x.lineTo(256, 128); x.moveTo(0, 58); x.lineTo(256, 58); x.stroke();
});
/** old bills pasted on a wall: `n` sheets of faded colours */
const billsTex = (n: number, bg: string): THREE.CanvasTexture => canvasTex(512, 256, (x) => {
  x.fillStyle = bg; x.fillRect(0, 0, 512, 256);
  const C2 = ['#f3e7c4', '#e9d8e0', '#d8e6ef', '#f0c9c4', '#e4efcf', '#ffffff', '#f7d98a'];
  for (let i = 0; i < n; i++) {
    const w = 40 + rnd(i * 1.9) * 60, h = 50 + rnd(i * 2.7) * 70, px = rnd(i * 3.3) * (512 - w), py = 20 + rnd(i * 4.1) * (220 - h);
    x.fillStyle = C2[Math.floor(rnd(i * 5.3) * C2.length)]; x.fillRect(px, py, w, h);
    x.fillStyle = 'rgba(40,40,60,0.55)';
    for (let l = 0; l < 5; l++) x.fillRect(px + 5, py + 8 + l * (h / 6), (w - 10) * (0.5 + rnd(i + l * 1.3) * 0.5), 3);
  }
  for (let i = 0; i < 50; i++) { x.fillStyle = `rgba(70,60,48,${rnd(i * 2.9) * 0.12})`; x.fillRect(rnd(i) * 512, rnd(i * 1.9) * 256, 10 + rnd(i * 3.1) * 60, 3 + rnd(i * 4.3) * 12); }
});

export function buildAryaNagar(): AryaNagarBuild {
  const group = new THREE.Group();
  group.name = 'arya_nagar_road';
  const walls: Wall[] = [];
  const G = new Geo(), GB = new Geo(), GM = new Geo();
  const trees: TreeSpot[] = [];
  const bikes = new Map<string, THREE.Matrix4[]>();
  /** a block on a frame: s0..s1 along, d0..d1 across, y0..y1 */
  const blk = (g: Geo, F: Frame, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, col: string): void => {
    const [x, z] = at(F, (s0 + s1) / 2, (d0 + d1) / 2);
    g.box(x, (y0 + y1) / 2, z, Math.abs(s1 - s0), y1 - y0, Math.abs(d1 - d0), col, F.ry);
  };
  const solid = (F: Frame, s0: number, s1: number, d0: number, d1: number, h: number, camH = h): void => { walls.push({ ring: ring(F, s0, s1, d0, d1), h, base: 0, camH, thin: false, bullet: true }); };
  /** a wall along a frame at `d`: with piers every `step` m (0: none), solid */
  const wall = (g: Geo, F: Frame, s0: number, s1: number, d: number, h: number, col: string, step = 0, pier = col, th = 0.24): void => {
    blk(g, F, s0, s1, d - th / 2, d + th / 2, 0, h, col);
    if (step) for (let s = s0; s <= s1 + 0.01; s += (s1 - s0) / Math.max(1, Math.round((s1 - s0) / step))) blk(g, F, s - 0.18, s + 0.18, d - th / 2 - 0.06, d + th / 2 + 0.06, 0, h + 0.12, pier);
    solid(F, s0, s1, d - 0.2, d + 0.2, h);
  };
  const face = (f: P2) => Math.atan2(f[0], f[1]);
  /** a picture standing up: its middle at (s, d, y) on a frame, looking along `f` */
  const pic = (tex: THREE.Texture, w: number, h: number, F: Frame, s: number, d: number, y: number, f: P2, o: THREE.MeshStandardMaterialParameters = {}): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, ...o }));
    const [x, z] = at(F, s, d);
    m.position.set(x, y, z); m.rotation.y = face(f); m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const neg = (p: P2): P2 => [-p[0], -p[1]];
  /** a cloth or tin shade sloping out from a front: its top edge at (d, y), `out` m toward the road and `drop` m down */
  const awning = (tex: THREE.Texture, F: Frame, side: number, s0: number, s1: number, d: number, y: number, out: number, drop: number): void => {
    const L = Math.hypot(out, drop), m = new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, L), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
    const [x, z] = at(F, (s0 + s1) / 2, side * (d - out / 2));
    m.position.set(x, y - drop / 2, z);
    m.rotation.set(-(Math.PI / 2 - Math.atan2(drop, out)), face(side > 0 ? neg(F.n) : F.n), 0, 'YXZ');
    m.castShadow = true;
    group.add(m);
    for (const s of [s0 + 0.1, s1 - 0.1]) { const [px, pz] = at(F, s, side * (d - out)); GM.cyl(px, 0.16, pz, 0.025, y - drop - 0.16, '#6f6a60', 5); }
  };
  /** flat on the ground: a paved patch with a texture, `rep` m to a tile */
  const floor = (tex: THREE.Texture, F: Frame, s0: number, s1: number, d0: number, d1: number, y: number, rep: number): void => {
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set((s1 - s0) / rep, (d1 - d0) / rep);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, d1 - d0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
    const [x, z] = at(F, (s0 + s1) / 2, (d0 + d1) / 2);
    m.position.set(x, y, z); m.rotation.y = F.ry; m.receiveShadow = true;
    group.add(m);
  };
  const tree = (F: Frame, s: number, d: number, kind: number, ringCol?: string): void => {
    const [x, z] = at(F, s, d);
    trees.push([x, z, rnd(s * 0.37 + d), kind]);
    if (ringCol) G.cyl(x, 0, z, 0.36, 0.95, ringCol, 10);
    walls.push({ ring: [[x - 0.35, z - 0.35], [x + 0.35, z - 0.35], [x + 0.35, z + 0.35], [x - 0.35, z + 0.35]], h: 4, base: 0, camH: 0, thin: false, bullet: true });
  };
  const park = (kind: string, F: Frame, s: number, d: number, turn: number, y = 0): void => {
    let l = bikes.get(kind); if (!l) bikes.set(kind, (l = []));
    const [x, z] = at(F, s, d);
    l.push(new THREE.Matrix4().makeRotationY(Math.atan2(F.u[0], F.u[1]) + turn).setPosition(x, y, z));
  };

  const ORANGE = '#e07a3c', ORANGE_D = '#cf6a30', CEMENT = '#a8a39a', WHITE = '#e9e7e0', GREY = '#9d9a92';

  // ================================================================ BS Park Lane, the stadium's side (north-east)
  // ---- the mouth of Parasuram Vatika Lane: the gate under its arch, set back from the road
  {
    const GD = 14;
    for (const e of [-1, 1]) {
      blk(G, B, e * 3.1 - 0.32, e * 3.1 + 0.32, GD - 0.32, GD + 0.32, 0, 4.3, ORANGE_D);
      solid(B, e * 3.1 - 0.35, e * 3.1 + 0.35, GD - 0.35, GD + 0.35, 4.3);
      // the councillors' posters down the pillars
      pic(banner(128, 512, '#b3261e', '#f2d27a', [{ text: 'नगर', size: 40, color: '#fff', y: 60 }, { text: 'निगम', size: 40, color: '#fff', y: 120 }, { text: 'स्वच्छ', size: 34, color: '#f2d27a', y: 300 }, { text: 'कानपुर', size: 34, color: '#f2d27a', y: 350 }]), 0.56, 3.3, B, e * 3.1, GD - 0.34, 2.2, neg(B.n));
      // a leaf, standing open along the lane's side
      const leaf = pic(leafTex(), 2.8, 2.9, B, e * 2.95, GD + 0.3 + 1.4, 1.5, [-e * B.u[0], -e * B.u[1]], { alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.3, roughness: 0.6 });
      leaf.castShadow = true;
    }
    blk(G, B, -3.7, 3.7, GD - 0.2, GD + 0.2, 4.3, 5.05, '#8f1f1a');
    pic(canvasTex(1024, 128, (x) => {
      x.fillStyle = '#8f1f1a'; x.fillRect(0, 0, 1024, 128);
      x.fillStyle = '#f08a24'; x.fillRect(330, 14, 364, 34); x.fillStyle = '#f4f4f0'; x.fillRect(330, 48, 364, 32); x.fillStyle = '#1f8a3a'; x.fillRect(330, 80, 364, 34);
      x.strokeStyle = '#1c2f8a'; x.lineWidth = 3; x.beginPath(); x.arc(512, 64, 13, 0, 7); x.stroke();
      x.fillStyle = '#f6e9c8'; x.font = `bold 40px ${DEVA}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('परशुराम वाटिका', 165, 64, 300); x.fillText('नगर निगम कानपुर', 860, 64, 300);
    }), 7.3, 0.72, B, 0, GD - 0.22, 4.68, neg(B.n));
    // the cream wall of old bills down the lane's side to the road, a black board on it; the stadium's corner made good
    blk(G, B, 3.3, 3.6, 9.9, GD - 0.3, 0, 2.4, '#e3dcc6'); solid(B, 3.2, 3.7, 9.9, GD, 2.4);
    pic(billsTex(16, '#e3dcc6'), 3.9, 2.1, B, 3.28, 11.9, 1.2, neg(B.u));
    pic(banner(256, 256, '#1d2420', '#3a4a40', [{ text: 'सूचना', size: 44, color: '#d8e0d0', y: 50 }, { text: 'वाटिका खुलने का समय', size: 22, color: '#d8e0d0', y: 110 }, { text: 'प्रातः 5 से 9', size: 24, color: '#d8e0d0', y: 160 }, { text: 'सायं 4 से 8', size: 24, color: '#d8e0d0', y: 205 }]), 0.8, 0.8, B, 3.26, 10.6, 1.5, neg(B.u));
    blk(G, B, -4.6, -3.4, GD - 0.15, GD + 0.15, 0, 2.6, '#d8cfb8'); solid(B, -4.6, -3.4, GD - 0.2, GD + 0.2, 2.6);
    pic(banner(256, 160, '#e8c23a', '#8a5a10', [{ text: 'परशुराम वाटिका', size: 34, color: '#5a1a10', y: 50 }, { text: 'कृपया स्वच्छता बनाये रखें', size: 20, color: '#2a2a2a', y: 110 }]), 1.3, 0.8, B, -4.0, GD - 0.18, 1.7, neg(B.n));
    // the tree in its round platform, painted in checks
    const [tx, tz] = at(B, 8, 6.9);
    const ringM = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.6, 28, 1, true), new THREE.MeshStandardMaterial({ map: checkTex(), roughness: 0.9 }));
    ringM.position.set(tx, 0.3, tz); ringM.castShadow = ringM.receiveShadow = true; group.add(ringM);
    G.cyl(tx, 0, tz, 1.88, 0.58, CEMENT, 28);
    trees.push([tx, tz, 0.71, TREE.neem]);
    walls.push({ ring: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [tx + Math.cos(i * Math.PI / 4) * 1.9, tz + Math.sin(i * Math.PI / 4) * 1.9] as P2), h: 0.6, base: 0, camH: 0, thin: false });
  }
  // ---- the long orange wall in panels behind the wide footpath, its trees, the kerb in yellow and black
  {
    const s0 = 3.6, s1 = 108, D = 9.8;
    blk(G, B, s0, s1, D - 0.12, D + 0.12, 0, 1.9, ORANGE);
    blk(G, B, s0, s1, D - 0.16, D + 0.16, 1.9, 1.98, ORANGE_D);
    for (let s = s0; s <= s1; s += 3.05) blk(G, B, s - 0.2, s + 0.2, D - 0.2, D + 0.2, 0, 2.08, ORANGE_D);
    solid(B, s0, s1, D - 0.2, D + 0.2, 1.98);
    blk(G, B, 10, 132, 6.2, D - 0.12, 0, 0.16, '#b3ac9e');                     // the paving, out to the street's own footpath
    FOOTPATHS.add([at(B, 10, 7.95), at(B, 132, 7.95)], 3.5, 0.16);
    for (let s = 11, i = 0; s < 131; s += 0.9, i++) blk(GM, B, s, s + 0.88, 3.86, 4.1, 0, 0.21, i % 2 ? '#d9a92a' : '#2a2a2c');
    for (let s = 15, i = 0; s < 104; s += 8.6 + rnd(s) * 2.4, i++) tree(B, s, 7.0 + rnd(s * 1.9) * 0.9, i % 3 === 1 ? TREE.avenue : TREE.neem, i % 2 ? undefined : '#d9d5ca');
    // the white room behind the wall, an orange band along its eaves; trees over the wall further on
    blk(G, B, 6, 22, 12.6, 20, 0, 3.7, WHITE); blk(G, B, 5.8, 22.2, 12.4, 20.2, 3.7, 4.0, ORANGE_D);
    blk(GM, B, 10, 11.1, 12.54, 12.62, 2.2, 3.0, '#22262a'); solid(B, 6, 22, 12.6, 20, 4);
    for (let s = 30; s < 106; s += 11 + rnd(s * 3.1) * 5) trees.push([...at(B, s, 14 + rnd(s) * 4), rnd(s * 0.77), rnd(s) < 0.5 ? TREE.neem : TREE.avenue]);
    // the low orange brick wall at the end, the trough by it
    blk(G, B, s1, 113.2, D - 0.18, D + 0.18, 0, 1.45, ORANGE); solid(B, s1, 113.2, D - 0.2, D + 0.2, 1.45);
    blk(G, B, 109.2, 111.8, 8.5, 9.4, 0.16, 0.72, ORANGE); blk(G, B, 109.4, 111.6, 8.65, 9.25, 0.6, 0.74, '#5a4a3a'); solid(B, 109.2, 111.8, 8.5, 9.4, 0.75, 0);
  }
  // ---- the temple faced in white tiles, the cage beside it
  {
    const s0 = 113.6, s1 = 126, D0 = 9.1, D1 = 15.2, H = 3.35, sm = (s0 + s1) / 2;
    blk(G, B, s0, s1, D0, D1, 0, H, WHITE); solid(B, s0, s1, D0, D1, H + 0.6);
    pic(templeTex(), s1 - s0, 3.1, B, sm, D0 - 0.03, 1.72, neg(B.n));
    blk(G, B, s0 - 0.25, s1 + 0.25, D0 - 0.55, D1 + 0.1, H, H + 0.14, '#dcd9d0');          // the slab's edge, out over the front
    blk(G, B, s0 - 0.25, s1 + 0.25, D0 - 0.55, D0 - 0.4, H + 0.14, H + 0.72, WHITE);       // the fascia
    pic(canvasTex(1024, 64, (x) => {
      x.fillStyle = '#ecebe6'; x.fillRect(0, 0, 1024, 64);
      x.fillStyle = '#c8301c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `bold 34px ${DEVA}`;
      for (const px of [60, 200, 824, 964]) x.fillText('ॐ', px, 34);
      for (const px of [130, 894]) { x.beginPath(); x.arc(px, 32, 13, 0, 7); x.fill(); x.fillStyle = '#f2c21b'; x.beginPath(); x.arc(px, 32, 6, 0, 7); x.fill(); x.fillStyle = '#c8301c'; }
      x.font = `bold 40px ${DEVA}`; x.fillText('श्री राजराजेश्वर मन्दिर', 512, 34, 520);
    }), s1 - s0 + 0.5, 0.58, B, sm, D0 - 0.57, H + 0.43, neg(B.n));
    blk(G, B, sm - 1.9, sm + 1.9, D0 - 1.0, D0, 0.16, 0.36, '#dedbd2');                    // the step, a green mat on it
    blk(GM, B, sm - 1.1, sm + 1.1, D0 - 0.85, D0 - 0.15, 0.36, 0.375, '#3f8a4a');
    floor(mosaicTex(), B, 108, 132.2, 6.2, D0 - 0.02, 0.175, 2.2);
    tree(B, sm - 1.6, D0 - 1.7, TREE.neem);
    const f = flag(2.4, 0.18); const [fx, fz] = at(B, s1 - 1.2, D0 + 0.3); f.position.set(fx, H + 0.14, fz); f.rotation.y = B.ry; group.add(f);
    const [kx, kz] = at(B, s0 + 1.4, D1 - 1.4); G.cyl(kx, H, kz, 0.6, 1.2, '#1b1b1d', 12);  // the water tank on the roof
    // the red cage of a verandah, banners behind its bars
    const c0 = 126.2, c1 = 132.2, CD = 8.7;
    pic(cageTex(true), c1 - c0, 3.0, B, (c0 + c1) / 2, CD, 1.66, neg(B.n), { alphaTest: 0.4, side: THREE.DoubleSide });
    pic(cageTex(false), 3.4, 3.0, B, c1, CD + 1.7, 1.66, B.u, { alphaTest: 0.4, side: THREE.DoubleSide });
    blk(G, B, c0, c1, 12.2, 12.5, 0, 3.2, '#b9b4a8'); blk(G, B, c0, c1, CD, 12.2, 0.16, 0.34, '#cfcabf');
    blk(GM, B, c0 - 0.05, c1 + 0.05, CD - 0.04, 12.3, 3.16, 3.22, '#b23a26');
    solid(B, c0, c1, CD - 0.1, 12.5, 3.2);
  }
  // ---- the low painted wall, then the corner: the transformer on its poles behind white lattices, the orange spire
  {
    blk(G, B, 132.4, 140.6, 8.6, 8.9, 0, 1.0, '#c9a25a'); solid(B, 132.4, 140.6, 8.5, 9.0, 1.9, 1.0);
    pic(canvasTex(512, 128, (x) => {
      x.fillStyle = '#c9a25a'; x.fillRect(0, 0, 512, 128);
      for (const cx of [90, 256, 420]) {
        x.fillStyle = '#3f7a3f'; x.beginPath(); x.ellipse(cx, 104, 54, 12, 0, 0, 7); x.fill();
        for (let i = -2; i <= 2; i++) { x.fillStyle = i % 2 ? '#e58aa0' : '#f2b3c0'; x.beginPath(); x.ellipse(cx + i * 15, 70 - Math.abs(i) * -6, 12, 34, i * 0.35, 0, 7); x.fill(); }
      }
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(70,60,48,${rnd(i * 2.9) * 0.14})`; x.fillRect(rnd(i) * 512, rnd(i * 1.9) * 128, 10 + rnd(i * 3.1) * 50, 3 + rnd(i * 4.3) * 10); }
    }), 8.2, 1.0, B, 136.5, 8.58, 0.5, neg(B.n));
    for (let s = 132.5; s <= 140.6; s += 0.16) blk(GM, B, s, s + 0.022, 8.74, 8.76, 1.0, 1.9, '#8a8d90');
    blk(GM, B, 132.4, 140.6, 8.73, 8.77, 1.86, 1.9, '#8a8d90');
    tree(B, 137.5, 11.2, TREE.small);
    // the transformer
    const P0 = 142.3, P1 = 145.3, PD = 8.3;
    for (const s of [P0, P1]) { const [x, z] = at(B, s, PD); GM.cyl(x, 0, z, 0.15, 8.6, '#8b867c', 8, 0.11); walls.push({ ring: [[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]], h: 6, base: 0, camH: 0, thin: false, bullet: true }); }
    for (const y of [2.7, 5.9, 6.9, 7.8]) blk(GM, B, P0 - 0.5, P1 + 0.5, PD - 0.06, PD + 0.06, y, y + 0.1, '#5a5148');
    blk(GM, B, P0 + 0.7, P1 - 0.7, PD - 0.5, PD + 0.5, 2.8, 4.1, '#5f7480');
    for (let i = 0; i < 6; i++) blk(GM, B, P0 + 0.62, P0 + 0.7, PD - 0.4 + i * 0.16, PD - 0.34 + i * 0.16, 2.9, 4.0, '#4d606b');
    for (const e of [-0.5, 0, 0.5]) { const [x, z] = at(B, (P0 + P1) / 2 + e, PD); GM.cyl(x, 4.1, z, 0.05, 0.5, '#6a3a2a', 6); }
    const jali = jaliTex();
    for (const [a, b, d, f] of [[141.3, 143.6, 6.7, neg(B.n)], [144.0, 146.6, 6.7, neg(B.n)]] as [number, number, number, P2][]) {
      const t = jali.clone(); t.needsUpdate = true; t.repeat.set((b - a) / 1.1, 2);
      pic(t, b - a, 2.3, B, (a + b) / 2, d, 1.2, f, { alphaTest: 0.5, side: THREE.DoubleSide });
      solid(B, a, b, d - 0.08, d + 0.08, 2.3, 0);
    }
    { const t = jali.clone(); t.needsUpdate = true; t.repeat.set(3, 2); pic(t, 3.4, 2.3, B, 146.7, 8.4, 1.2, B.u, { alphaTest: 0.5, side: THREE.DoubleSide }); solid(B, 146.6, 146.8, 6.7, 10.1, 2.3, 0); }
    blk(G, B, 141.3, 146.7, 6.8, 10, 0, 0.3, CEMENT);
    // the little shrine with its orange spire
    const [sx, sz] = at(B, 143.4, 12.6);
    blk(G, B, 142.0, 144.8, 11.2, 14.0, 0, 3.0, ORANGE); solid(B, 142.0, 144.8, 11.2, 14.0, 3);
    for (let i = 0; i < 7; i++) G.cyl(sx, 3.0 + i * 0.55, sz, 1.25 - i * 0.15, 0.56, i % 2 ? ORANGE_D : ORANGE, 12, 1.12 - i * 0.15);
    G.sphere(sx, 7.0, sz, 0.2, '#e8b92c'); GM.cyl(sx, 7.1, sz, 0.02, 0.6, '#e8b92c', 5);
    for (let s = 110; s < 146; s += 9) trees.push([...at(B, s + rnd(s) * 3, 18 + rnd(s * 2.1) * 4), rnd(s * 0.41), TREE.neem]);
  }

  // ================================================================ BS Park Lane, across from it (south-west)
  {
    const D = -7.6;
    // brick painted orange (green tin sheets over a stretch), bare brick with piers, then white
    wall(G, B, -10, 12, D, 2.5, ORANGE);
    blk(GM, B, 1, 7, D - 0.05, D + 0.05, 2.5, 3.6, '#3f8f5a');
    for (let s = 1; s < 7; s += 0.25) blk(GM, B, s, s + 0.04, D + 0.05, D + 0.08, 2.5, 3.6, '#357c4d');
    blk(GB, B, 12, 30, D - 0.14, D + 0.14, 0, 2.7, '#a0563e'); solid(B, 12, 30, D - 0.2, D + 0.2, 2.7);
    for (let s = 12; s <= 30.01; s += 4.5) blk(GB, B, s - 0.24, s + 0.24, D - 0.22, D + 0.22, 0, 2.85, '#a0563e');
    blk(GM, B, 14, 15.4, D + 0.3, D + 0.9, 0.16, 0.6, '#2c5fb0'); blk(GM, B, 13.4, 14.6, D + 0.2, D + 0.3, 0.16, 1.2, '#8a6a48');   // a crate and a board left against it
    wall(G, B, 30, 50, D, 2.6, WHITE, 3.3, '#dcdad2');
    // the tall concrete wall and its hoarding, the blue gate between two very tall posts
    blk(G, B, 50, 62, D - 0.18, D + 0.18, 0, 4.6, GREY); solid(B, 50, 62, D - 0.2, D + 0.2, 4.6);
    pic(banner(768, 512, '#141414', '#c9a23a', [{ text: 'शुद्ध स्वाद', size: 120, color: '#f4f0e6', y: 120 }, { text: 'पान मसाला', size: 78, color: '#e8b92c', y: 250 }, { text: 'सबकी जुबां पर', size: 64, color: '#f4f0e6', y: 380 }, { text: 'स्वाद है', size: 56, color: '#e8b92c', y: 455 }]), 4.5, 3.0, B, 56.2, D + 0.2, 2.1, B.n);
    for (const s of [62.5, 68.9]) { blk(G, B, s - 0.5, s + 0.5, D - 0.5, D + 0.5, 0, 6.3, '#aaa69d'); solid(B, s - 0.5, s + 0.5, D - 0.5, D + 0.5, 6.3); }
    blk(GM, B, 63, 68.4, D - 0.33, D - 0.27, 0.1, 3.3, '#2f7fb5'); solid(B, 63, 68.4, D - 0.4, D - 0.2, 3.3);
    for (let s = 63.05; s < 68.4; s += 0.21) blk(GM, B, s, s + 0.07, D - 0.27, D - 0.24, 0.1, 3.3, '#3b8fc6');
    blk(GM, B, 63, 68.4, D - 0.27, D - 0.22, 3.2, 3.32, '#1f5f8c'); blk(GM, B, 65.66, 65.74, D - 0.27, D - 0.21, 0.1, 3.3, '#1f5f8c');
    blk(G, B, 63, 68.4, D + 0.5, -4.05, 0, 0.05, '#9c978c');                                  // the apron, a grating across its foot
    blk(GM, B, 63, 68.4, -4.75, -4.05, 0.04, 0.07, '#4b4b4d');
    for (let s = 63.1; s < 68.4; s += 0.14) blk(GM, B, s, s + 0.05, -4.75, -4.05, 0.07, 0.085, '#77777a');
    // the long wall, orange below and grey above
    blk(G, B, 69.4, 112, D - 0.14, D + 0.14, 0, 1.9, ORANGE); blk(G, B, 69.4, 112, D - 0.13, D + 0.13, 1.9, 2.9, '#aaa69d');
    blk(G, B, 69.4, 112, D - 0.17, D + 0.17, 1.86, 1.94, '#8f8b82'); solid(B, 69.4, 112, D - 0.2, D + 0.2, 2.9);
    for (let s = 75; s < 110; s += 12 + rnd(s) * 5) trees.push([...at(B, s, D - 4 - rnd(s * 1.7) * 4), rnd(s * 0.53), rnd(s) < 0.6 ? TREE.neem : TREE.avenue]);
    for (let s = -4; s < 48; s += 10 + rnd(s + 9) * 5) trees.push([...at(B, s, D - 4 - rnd(s * 1.3) * 5), rnd(s * 0.29 + 3), TREE.neem]);
    // the yellow wall: the astrologer's ad painted on it, old posters, brick showing at its foot
    blk(G, B, 112, 126, D - 0.14, D + 0.14, 0, 2.7, '#d9b64a'); solid(B, 112, 126, D - 0.2, D + 0.2, 2.7);
    blk(GB, B, 112, 126, D + 0.1, D + 0.2, 0, 0.55, '#a0563e');
    pic(canvasTex(1024, 320, (x) => {
      x.fillStyle = '#dcb94c'; x.fillRect(0, 0, 1024, 320);
      x.strokeStyle = '#1a1a1a'; x.lineWidth = 3; x.strokeRect(6, 6, 1012, 308);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `bold 150px ${DEVA}`; x.lineWidth = 10; x.strokeStyle = '#e9e06a'; x.strokeText('पं. रामेश्वर', 512, 100, 960); x.fillStyle = '#c8301c'; x.fillText('पं. रामेश्वर', 512, 100, 960);
      x.font = `bold 84px ${DEVA}`; x.fillStyle = '#1a1a1a'; x.fillText('शास्त्री  ·  98XXX X2433', 512, 245, 960);
      for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(90,70,40,${rnd(i * 2.9) * 0.16})`; x.fillRect(rnd(i) * 1024, rnd(i * 1.9) * 320, 10 + rnd(i * 3.1) * 90, 3 + rnd(i * 4.3) * 16); }
    }), 6.6, 2.05, B, 115.6, D + 0.16, 1.55, B.n);
    pic(banner(256, 256, '#101418', '#2fb3a8', [{ text: 'FITLINE', size: 56, color: '#f4f4f0', y: 70 }, { text: 'GYM', size: 64, color: '#f4f4f0', y: 135 }, { text: 'ROAD TO FITNESS', size: 24, color: '#2fb3a8', y: 195 }, { text: 'आर्य नगर', size: 24, color: '#f4f4f0', y: 232 }]), 1.5, 1.5, B, 121.3, D + 0.17, 1.55, B.n);
    pic(billsTex(7, '#d9b64a'), 2.6, 1.5, B, 124.2, D + 0.165, 1.6, B.n);
    // the police outpost: a small yellow room
    const c0 = 126, c1 = 135.4, CD = -7.3;
    blk(G, B, c0, c1, CD, -13, 0, 3.2, '#d8bf55'); solid(B, c0, c1, -13, CD, 3.2);
    blk(GB, B, c0, c1, CD - 0.02, CD + 0.05, 0, 0.5, '#a0563e');
    blk(GM, B, c0 - 0.3, c1 + 0.3, CD + 0.5, -13.3, 3.2, 3.32, '#cfd2d0');                   // its sheet roof
    blk(GM, B, 132.6, 133.6, CD, CD + 0.05, 0.3, 2.35, '#8f9296'); blk(G, B, 132.3, 133.9, CD, CD + 0.7, 0, 0.3, CEMENT);   // the door, its step
    blk(GM, B, 129.6, 130.7, CD, CD + 0.42, 1.5, 2.2, '#d9d6cc'); blk(GM, B, 129.7, 130.6, CD + 0.42, CD + 0.44, 1.56, 2.14, '#7d7f80');   // the cooler box in the wall
    pic(banner(512, 360, '#f1efe8', '#c8301c', [{ text: 'कानपुर कमिश्नरेट पुलिस', size: 36, color: '#1a1a1a', y: 50 }, { text: 'आपकी सेवा में तत्पर', size: 30, color: '#1a1a1a', y: 100 }, { text: 'पुलिस चौकी', size: 64, color: '#c8301c', y: 180 }, { text: 'सुरक्षा आपकी, संकल्प हमारा', size: 30, color: '#c8301c', y: 300 }]), 1.9, 1.34, B, 128.0, CD + 0.03, 1.95, B.n);
    pic(banner(256, 256, '#20262a', '#3c464c', [{ text: 'बीट सूचना', size: 36, color: '#cfd6d0', y: 50 }, { text: '· · · · ·', size: 30, color: '#cfd6d0', y: 120 }, { text: '· · · · ·', size: 30, color: '#cfd6d0', y: 180 }]), 0.8, 0.9, B, 131.6, CD + 0.03, 1.85, B.n);
    pic(banner(512, 128, '#d8bf55', '#d8bf55', [{ text: 'चौकी ईदगाह', size: 84, color: '#1c2f7a', y: 68 }]), 3.2, 0.8, B, 128.4, CD + 0.03, 0.95, B.n);
    awning(stripes('#a9aaa6', '#b9bab5'), B, -1, 131.6, 135.2, -CD, 2.75, 1.3, 0.35);
    // the bamboo screen, the plaque on the corner, a board on two posts
    pic(canvasTex(256, 128, (x) => {
      for (let i = 0; i < 64; i++) { const v = rnd(i * 1.7); x.fillStyle = `rgb(${190 + v * 30},${160 + v * 30},${96 + v * 30})`; x.fillRect(i * 4, 0, 4, 128); x.fillStyle = 'rgba(60,40,20,0.35)'; x.fillRect(i * 4, 0, 1, 128); }
      x.fillStyle = 'rgba(70,50,30,0.5)'; for (const j of [18, 64, 108]) x.fillRect(0, j, 256, 3);
    }), 7.4, 2.5, B, 139.2, -7.5, 1.25, B.n, { side: THREE.DoubleSide });
    solid(B, 135.5, 142.9, -7.6, -7.4, 2.5);
    const [px, pz] = at(B, 145.0, -6.7), pry = Math.atan2(B.n[0] - B.u[0], B.n[1] - B.u[1]);
    G.box(px, 0.75, pz, 1.4, 1.5, 0.55, '#b3afa5', pry);
    walls.push({ ring: [[px - 0.7, pz - 0.7], [px + 0.7, pz - 0.7], [px + 0.7, pz + 0.7], [px - 0.7, pz + 0.7]], h: 1.5, base: 0, camH: 0, thin: false });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.95), new THREE.MeshStandardMaterial({ map: banner(256, 256, '#141414', '#3a3a3a', [{ text: 'शिलान्यास', size: 34, color: '#d8d4c8', y: 40 }, { text: 'मार्ग का निर्माण', size: 24, color: '#d8d4c8', y: 90 }, { text: 'नगर निगम कानपुर', size: 24, color: '#d8d4c8', y: 135 }, { text: 'के सौजन्य से', size: 22, color: '#d8d4c8', y: 178 }, { text: 'माननीय पार्षद', size: 22, color: '#d8d4c8', y: 220 }]), roughness: 0.5 }));
    pl.position.set(px + Math.sin(pry) * 0.285, 0.9, pz + Math.cos(pry) * 0.285); pl.rotation.y = pry; group.add(pl);
    tree(B, 144.2, -9.0, TREE.neem);
    for (const e of [-0.55, 0.55]) { const [x, z] = at(B, 147.0, -6.2 + e); GM.cyl(x, 0, z, 0.03, 3.1, '#1b1b1d', 6); }
    pic(banner(256, 256, '#e8c62a', '#1a1a1a', [{ text: 'डा. सोमेश गुप्ता', size: 34, color: '#1a1a1a', y: 60 }, { text: 'दन्त चिकित्सक', size: 30, color: '#b0281c', y: 120 }, { text: 'गैंजेस क्लब लेन', size: 26, color: '#1a1a1a', y: 180 }, { text: '➜', size: 40, color: '#1a1a1a', y: 228 }]), 1.2, 1.2, B, 146.98, -6.2, 2.5, neg(B.u));
  }

  // ================================================================ Ganges Club Lane, off the junction
  {
    // south-west arm: a compound wall and trees behind the outpost, a school's and a jeweller's boards on posts
    wall(G, GW, 9, 52, -4.2, 2.2, '#cfc8b4', 3.6, '#bdb6a2');
    for (let s = 12; s < 52; s += 7 + rnd(s * 1.1) * 4) trees.push([...at(GW, s, -7 - rnd(s) * 3), rnd(s * 0.61), rnd(s * 3) < 0.5 ? TREE.neem : TREE.avenue]);
    const sign = (s: number, y: number, w: number, h: number, t: THREE.Texture) => {
      for (const e of [-w / 2 + 0.05, w / 2 - 0.05]) { const [x, z] = at(GW, s, -3.5 + e); GM.cyl(x, 0, z, 0.035, y + h / 2, '#1b1b1d', 6); }
      pic(t, w, h, GW, s - 0.02, -3.5, y, neg(GW.u)); pic(t, w, h, GW, s + 0.02, -3.5, y, GW.u);
    };
    sign(10.5, 2.5, 2.0, 1.3, banner(512, 332, '#e8c62a', '#1c2f7a', [{ text: 'BAL BHARTI', size: 56, color: '#1c2f7a', y: 60 }, { text: 'ENGLISH SCHOOL', size: 50, color: '#1c2f7a', y: 130 }, { text: 'ADMISSION OPEN', size: 40, color: '#b0281c', y: 210 }, { text: 'Nursery to VIII', size: 34, color: '#1a1a1a', y: 280 }]));
    sign(15.5, 2.2, 1.6, 1.0, banner(512, 320, '#1c3f94', '#f4f4f0', [{ text: 'RADHIKA', size: 86, color: '#ffffff', y: 110 }, { text: 'JEWELS', size: 64, color: '#f2d27a', y: 220 }]));
    park('swift', GW, 20, -2.4, Math.PI); park('maruti', GW, 31, 2.4, 0);
    // north-east arm: stalls under blue sheets by the transformer, an orange compound wall, trees; cars along the kerb
    awning(stripes('#2b62b5', '#2f6ec4'), GE, 1, 8.5, 15, 7.2, 2.6, 2.6, 0.5);
    blk(G, GE, 9, 14.5, 5.0, 6.6, 0, 0.9, '#8a6a48'); solid(GE, 9, 14.5, 5.0, 6.6, 0.9, 0);
    wall(G, GE, 16, 61, 4.6, 2.0, ORANGE, 3.05, ORANGE_D);
    for (let s = 12; s < 60; s += 8 + rnd(s * 1.9) * 4) tree(GE, s, 3.5 + rnd(s) * 0.4, rnd(s * 2.3) < 0.5 ? TREE.neem : TREE.avenue, s % 2 < 1 ? '#d9d5ca' : undefined);
    for (let s = 20; s < 60; s += 10 + rnd(s) * 4) trees.push([...at(GE, s, 9 + rnd(s * 0.9) * 5), rnd(s * 0.83), TREE.neem]);
    park('swift', GE, 24, -2.3, Math.PI); park('maruti', GE, 31, -2.3, Math.PI); park('swift', GE, 44, -2.3, 0); park('eeco', GE, 37.5, 2.2, 0);
    // the banyan on the corner by the long cream house
    tree(S, 3.2, 8.2, TREE.avenue);
  }

  // ================================================================ Sabzi Mandi Road: what hangs on the rows
  {
    const y0 = 2.5, CH = 0.96;                                                  // (the boards hang on the shade's edge over the shutters)
    const mid = (l: Lot) => (l.s0 + l.s1) / 2;
    for (const [side, lots] of [[-1, LEFT], [1, RIGHT]] as [number, Lot[]][]) for (const l of lots) {
      const toRoad: P2 = side > 0 ? neg(S.n) : S.n, w = l.s1 - l.s0 - 0.3;
      // the plinth: a step up from the footpath, each house's a little different
      const ph = 0.26 + rnd(l.s0 * 1.7 + side) * 0.2;
      blk(G, S, l.s0 + 0.1, l.s1 - 0.1, side * 5.7, side * (FRONT + 0.02), 0, ph, rnd(l.s0) < 0.5 ? '#aaa59a' : '#9c968a');
      if (l.board) {
        const hgt = l.s1 - l.s0 > 12 ? 1.25 : 0.95;
        pic(boardTex(...l.board), Math.min(w, 11), hgt, S, mid(l), side * (FRONT - CH), y0 + hgt / 2 + 0.05, toRoad);
        blk(GM, S, mid(l) - Math.min(w, 11) / 2, mid(l) + Math.min(w, 11) / 2, side * (FRONT - CH + 0.03), side * (FRONT - CH + 0.09), y0 + 0.03, y0 + hgt + 0.07, '#3a3a3c');
      }
      if (l.up) pic(boardTex(l.up[0], l.up[1], l.up[2], l.up[3]), Math.min(w, 6.5), 1.25, S, mid(l), side * (FRONT - 0.5), 4.75, toRoad);
      if (l.awn) awning(stripes(l.awn[0], l.awn[1]), S, side, l.s0 + 0.4, l.s1 - 0.4, FRONT - CH - 0.05, y0 + 0.1, 1.7, 0.55);
    }
    const L = S.n, Rt = neg(S.n);                                               // (looking out of the left row, out of the right one)
    // ---- left: the corner house's rounded balconies, the doctor's old board
    {
      const l = LEFT[0], R = 3.6, c = at(S, l.s0 + R, -(FRONT + R)), th0 = Math.atan2(-S.u[0], -S.u[1]);
      for (const y of [3.2, 6.4]) {
        const slab = new THREE.Mesh(new THREE.CylinderGeometry(R + 1.0, R + 1.0, 0.14, 14, 1, false, th0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e6e3da', roughness: 0.9 }));
        slab.position.set(c[0], y + 0.03, c[1]); slab.castShadow = slab.receiveShadow = true; group.add(slab);
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.98, R + 0.98, 0.9, 14, 1, true, th0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#efede6', roughness: 0.9, side: THREE.DoubleSide }));
        rail.position.set(c[0], y + 0.55, c[1]); rail.castShadow = true; group.add(rail);
        blk(G, S, l.s0 + R, l.s1 - 0.1, -FRONT, -(FRONT - 1.0), y - 0.04, y + 0.1, '#e6e3da');
        blk(G, S, l.s0 + R, l.s1 - 0.1, -(FRONT - 0.92), -(FRONT - 1.0), y + 0.1, y + 1.0, '#efede6');
      }
      blk(GM, S, 13.2, 15.2, -(FRONT - 0.06), -(FRONT - 0.01), 0.45, 2.4, '#e4e1d8');          // the clinic's white door
      for (let i = 0; i < 3; i++) blk(GM, S, 9.2 + i * 0.5, 9.65 + i * 0.5, -(FRONT - 0.5), -(FRONT - 0.1), 0.45, 0.45 + 0.3 * (3 - i), '#b3322a');   // crates stacked
    }
    // a repair man's board on the footpath, the mobile shop's glass, the chemist's
    pic(banner(256, 384, '#1a1f4a', '#f2c21b', [{ text: 'MOBILE', size: 44, color: '#f2c21b', y: 50 }, { text: 'REPAIRING', size: 40, color: '#f2c21b', y: 105 }, { text: 'HARDWARE &', size: 30, color: '#ffffff', y: 170 }, { text: 'SOFTWARE', size: 30, color: '#ffffff', y: 215 }, { text: 'LAPTOP · WATCH', size: 26, color: '#f2c21b', y: 290 }, { text: 'REPAIRING', size: 26, color: '#f2c21b', y: 335 }]), 0.9, 1.3, S, 21, -5.2, 0.85, neg(S.u), { side: THREE.DoubleSide });
    const glass = new THREE.MeshStandardMaterial({ color: '#3a4a52', roughness: 0.15, metalness: 0.6, transparent: true, opacity: 0.75 });
    const shopGlass = (s0: number, s1: number, side: number) => {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, 1.9), glass); const [x, z] = at(S, (s0 + s1) / 2, side * (FRONT - 0.07));
      g.position.set(x, 1.4, z); g.rotation.y = face(side > 0 ? Rt : L); group.add(g);
      for (let s = s0; s <= s1 + 0.01; s += (s1 - s0) / 4) blk(GM, S, s - 0.03, s + 0.03, side * (FRONT - 0.1), side * (FRONT - 0.04), 0.45, 2.38, '#c9ccce');
      blk(GM, S, s0, s1, side * (FRONT - 0.1), side * (FRONT - 0.04), 0.4, 0.5, '#c9ccce');
    };
    shopGlass(25.5, 32.5, -1); shopGlass(33.5, 41.5, -1);
    blk(GM, S, 28, 28.9, -5.5, -4.9, 0.16, 0.8, '#e4e4e0');                                      // a cooler put out on the footpath
    // the polyclinic: dark cladding round its shutter, steps and a ramp
    blk(G, S, 42.2, 50.8, -(FRONT + 0.02), -(FRONT - 0.12), 0.4, y0, '#4b4d52');
    blk(GM, S, 44.4, 48.4, -(FRONT - 0.12), -(FRONT - 0.15), 0.5, 2.35, '#6b6e73');
    for (let i = 0; i < 3; i++) blk(G, S, 44, 48.8, -(FRONT - 0.2 - i * 0.3), -(FRONT - 0.5 - i * 0.3), 0, 0.45 - i * 0.13, '#8f8a80');
    // the namkeen shop: open under its awning, shelves of packets, a counter out front; the bakery's freezers
    blk(G, S, 51.4, 58.6, -(FRONT + 0.02), -(FRONT - 0.1), 0.4, y0, '#2a2420');
    for (let j = 0; j < 4; j++) { blk(GM, S, 51.6, 54.6, -(FRONT - 0.1), -(FRONT - 0.35), 0.7 + j * 0.42, 0.74 + j * 0.42, '#c9c2b0'); for (let i = 0; i < 9; i++) blk(GM, S, 51.7 + i * 0.32, 51.95 + i * 0.32, -(FRONT - 0.14), -(FRONT - 0.32), 0.74 + j * 0.42, 1.0 + j * 0.42, ['#e2a52a', '#c8402e', '#e9d27f', '#5f9a4a', '#d9742a'][(i + j * 2) % 5]); }
    blk(GM, S, 55.6, 57.6, -5.5, -4.8, 0.16, 1.15, '#c9ccce'); blk(GM, S, 55.6, 57.6, -5.5, -4.78, 0.75, 1.1, '#d9b23a');
    for (const s of [60, 61.8]) { blk(GM, S, s, s + 1.5, -5.6, -4.9, 0.16, 0.95, '#e9e9e6'); blk(GM, S, s, s + 1.5, -4.92, -4.88, 0.25, 0.85, '#c8281e'); }
    blk(GM, S, 63.6, 64.3, -5.6, -5.0, 0.16, 1.9, '#c8201a');                                     // a cola fridge
    pic(banner(512, 160, '#d5342b', '#ffffff', [{ text: 'KULFI · CONE · CUP', size: 54, color: '#ffffff', y: 80 }]), 5.8, 0.9, S, 62.2, -(FRONT - 0.5), 4.7, L);
    // a white column and steps at the medical store, rubble before the shut house, buckets at the electricals
    { const [x, z] = at(S, 84.6, -5.6); G.cyl(x, 0.16, z, 0.22, 3.0, '#ecebe6', 12); }
    for (let i = 0; i < 3; i++) blk(G, S, 80.6, 84, -(FRONT - 0.1 - i * 0.3), -(FRONT - 0.4 - i * 0.3), 0, 0.5 - i * 0.14, '#b9b4a8');
    for (let i = 0; i < 12; i++) { const [x, z] = at(S, 98 + rnd(i * 1.3) * 7, -(4.4 + rnd(i * 2.7) * 1.2)); G.box(x, 0.2 + rnd(i) * 0.12, z, 0.3 + rnd(i * 3.1) * 0.5, 0.14 + rnd(i * 4.9) * 0.3, 0.3 + rnd(i * 5.3) * 0.4, i % 3 ? '#8f8a82' : '#a0563e', rnd(i) * 3); }
    for (let i = 0; i < 5; i++) { const [x, z] = at(S, 108 + i * 0.55, -5.2); GM.cyl(x, 0.16, z, 0.2, 0.34, ['#2f8f7a', '#c8402e', '#2c5fb0', '#e2a52a', '#3f8f5a'][i], 10, 0.25); }
    // the sweet shop in tan panels: gold letters, glass, a counter, the pink terrazzo of the old front over it
    blk(G, S, 117.1, 132.9, -(FRONT + 0.03), -(FRONT - 0.14), y0, y0 + 1.4, '#c9965a');
    for (let s = 117.1; s <= 132.9; s += 2.26) blk(GM, S, s - 0.015, s + 0.015, -(FRONT - 0.14), -(FRONT - 0.15), y0, y0 + 1.4, '#a97a44');
    blk(G, S, 117.1, 132.9, -(FRONT + 0.05), -(FRONT - 0.3), 3.9, 4.25, '#a8503e');
    shopGlass(118, 123.5, -1); shopGlass(125, 129, -1);
    blk(GM, S, 119, 121.6, -5.55, -4.95, 0.16, 1.05, '#2a2420'); blk(GM, S, 119, 121.6, -5.5, -5.0, 1.05, 1.4, '#c9ccce');
    for (const s of [117.2, 124.2, 129.6, 132.7]) blk(G, S, s, s + 0.4, -(FRONT + 0.02), -(FRONT - 0.2), 0, y0, '#b05540');
    // fruit under a yellow sheet and a camouflage umbrella before the old shop
    {
      const t = canvasTex(64, 64, (x) => { x.fillStyle = '#e8c62a'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(120,90,10,${rnd(i) * 0.18})`; x.fillRect(rnd(i * 2) * 64, rnd(i * 3) * 64, 14, 5); } });
      awning(t, S, -1, 133.4, 139.6, 5.9, 2.75, 3.0, 0.75);
      blk(GM, S, 134, 138.6, -4.9, -3.7, 0.55, 0.62, '#2c5fb0'); blk(GM, S, 134.1, 138.5, -4.8, -3.8, 0.1, 0.55, '#5a4a3a');
      for (let i = 0; i < 46; i++) { const [x, z] = at(S, 134.2 + rnd(i * 1.7) * 4.2, -(3.85 + rnd(i * 2.9) * 0.95)); GM.sphere(x, 0.7 + rnd(i * 0.7) * 0.06, z, 0.07 + rnd(i * 4.1) * 0.03, ['#e2a52a', '#c8402e', '#8fae3a', '#e9d27f', '#d9742a'][i % 5]); }
      const [ux, uz] = at(S, 140.6, -4.3);
      GM.cyl(ux, 0, uz, 0.025, 2.5, '#8f8a82', 6);
      const um = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.6, 10, 1, true), new THREE.MeshStandardMaterial({ map: canvasTex(128, 32, (x) => { x.fillStyle = '#8f9a4a'; x.fillRect(0, 0, 128, 32); for (let i = 0; i < 40; i++) { x.fillStyle = ['#5f7a3a', '#c9c28a', '#4a5a2a'][i % 3]; x.beginPath(); x.ellipse(rnd(i) * 128, rnd(i * 3) * 32, 5 + rnd(i * 5) * 7, 3 + rnd(i * 7) * 3, rnd(i) * 3, 0, 7); x.fill(); } }), roughness: 0.9, side: THREE.DoubleSide }));
      um.position.set(ux, 2.6, uz); um.castShadow = true; group.add(um);
    }
    // ---- right: the long cream house (brown shutters under a board strip, steps, round vents under its parapet)
    {
      for (let i = 0; i < 5; i++) { const a = 8 + i * 4.3; blk(GM, S, a, a + 3.4, FRONT - 0.09, FRONT - 0.03, 0.5, 2.5, i === 4 ? '#7a4a2a' : '#8a5a36'); for (let y = 0.6; y < 2.5; y += 0.12) blk(GM, S, a, a + 3.4, FRONT - 0.11, FRONT - 0.09, y, y + 0.03, '#6f4526'); }
      pic(banner(1024, 96, '#e9e4d6', '#2456b8', [{ text: 'श्याम ट्रेडर्स  ·  Prop. Vishnu Tandon  ·  आर्य नगर', size: 46, color: '#2456b8', y: 50 }]), 9, 0.6, S, 16, FRONT - CH, 2.85, Rt);
      for (let i = 0; i < 3; i++) blk(G, S, 21, 26.5, FRONT - 0.1 - i * 0.32, FRONT - 0.42 - i * 0.32, 0, 0.5 - i * 0.14, '#b05540');
      for (const s of [9.5, 17.5, 25.5]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.33, 16), new THREE.MeshStandardMaterial({ color: '#3a342c', roughness: 1 })); const [x, z] = at(S, s, FRONT - 0.03); m.position.set(x, 5.6, z); m.rotation.y = face(Rt); group.add(m); }
      // the house on the corner behind the banyan: a lattice gate
      const t = jaliTex().clone(); t.needsUpdate = true; t.repeat.set(2, 2);
      pic(t, 2.2, 2.1, S, 6.2, FRONT - 0.06, 1.3, Rt, { alphaTest: 0.5 });
    }
    // the school's board, a square on its corner up a pole by the kerb
    {
      const [x, z] = at(S, 33, 4.0); GM.cyl(x, 0, z, 0.06, 4.6, '#d8d8d4', 8);
      const t = banner(256, 256, '#b3261e', '#1c2f7a', [{ text: 'BAL VIDYA', size: 40, color: '#ffffff', y: 80 }, { text: 'PUBLIC SCHOOL', size: 30, color: '#ffffff', y: 125 }, { text: 'ADMISSION OPEN', size: 26, color: '#f2d27a', y: 170 }]);
      for (const f of [neg(S.u), S.u]) { const m = pic(t, 1.5, 1.5, S, 33 + (f === S.u ? 0.03 : -0.03), 4.0, 3.7, f); m.rotation.z = Math.PI / 4; }
    }
    // the kirana store's painted shutter, the old corner house's blue doors and a masala hoarding over them
    pic(banner(256, 256, '#d9d4c8', '#d9d4c8', [{ text: 'अशोक', size: 70, color: '#c8301c', y: 70 }, { text: 'छोले', size: 54, color: '#1f7a3a', y: 150 }, { text: 'मसाला', size: 54, color: '#c8301c', y: 215 }]), 2.6, 1.9, S, 60.5, FRONT - 0.05, 1.45, Rt);
    blk(GM, S, 66.5, 69.6, FRONT - 0.08, FRONT - 0.03, 0.5, 2.5, '#c9a93a');
    blk(GM, S, 70.2, 71.2, FRONT - 0.08, FRONT - 0.03, 0.5, 2.5, '#5a2f24');
    blk(G, S, 71.6, 75.2, FRONT - 0.14, FRONT + 0.02, 0.4, 3.1, '#2f6fc0');
    for (const s of [72.1, 73.5]) { blk(GM, S, s, s + 1.25, FRONT - 0.18, FRONT - 0.14, 0.5, 2.5, '#2a62b0'); blk(GM, S, s + 0.12, s + 1.13, FRONT - 0.2, FRONT - 0.18, 1.5, 2.3, '#245aa6'); blk(GM, S, s + 0.12, s + 1.13, FRONT - 0.2, FRONT - 0.18, 0.65, 1.35, '#245aa6'); }
    pic(banner(512, 256, '#e8872a', '#c8301c', [{ text: 'स्वाद मसाले', size: 84, color: '#ffffff', y: 90 }, { text: 'हर खाने की जान', size: 46, color: '#fff3b0', y: 190 }]), 3.4, 1.7, S, 73.4, FRONT - 0.5, 4.2, Rt);
    // the lane by the ATM: concrete, a bollard at its mouth, a length of pipe left lying
    blk(G, AL, 5.8, 37, -2.0, 2.0, 0, 0.035, '#b3aea2');
    { const [x, z] = at(AL, 6.3, 1.7); G.cyl(x, 0, z, 0.16, 0.8, '#8f8a82', 8); const [qx, qz] = at(AL, 6.6, -2.4); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.2, 10), new THREE.MeshStandardMaterial({ color: '#a9a498', roughness: 1 })); p.rotation.set(0, S.ry + 0.3, Math.PI / 2, 'YXZ'); p.position.set(qx, 0.36, qz); p.castShadow = true; group.add(p); }
    // ---- past the ATM: the sweet shop's cloth, the paan shop's blade board, a chemist's cross, the photocopier's board
    pic(banner(256, 256, '#1b3d8f', '#f4d35e', [{ text: 'SHANKAR', size: 46, color: '#ffffff', y: 70 }, { text: 'PAAN', size: 70, color: '#f4d35e', y: 140 }, { text: '& MOCKTAIL', size: 32, color: '#ffffff', y: 210 }]), 1.3, 1.3, S, 100.6, 4.9, 3.9, neg(S.u), { side: THREE.DoubleSide });
    pic(banner(128, 256, '#c8201a', '#ffffff', [{ text: '✚', size: 80, color: '#ffffff', y: 70 }, { text: 'दवा', size: 50, color: '#ffffff', y: 180 }]), 0.6, 1.2, S, 104.5, 5.1, 5.2, neg(S.u), { side: THREE.DoubleSide });
    pic(banner(256, 320, '#f4f4f0', '#1c3f94', [{ text: 'राधे राधे', size: 48, color: '#c8301c', y: 50 }, { text: 'Photo Copy', size: 36, color: '#1c3f94', y: 120 }, { text: 'Print Out', size: 36, color: '#1c3f94', y: 170 }, { text: 'Urgent Photo', size: 34, color: '#1c3f94', y: 220 }, { text: 'Lamination', size: 34, color: '#1c3f94', y: 270 }]), 1.0, 1.25, S, 119.4, 5.0, 3.4, neg(S.u), { side: THREE.DoubleSide });
    // ice cream bunting and a freezer at the toy shop, the jeweller's round pillar on the corner
    for (let i = 0; i < 9; i++) pic(banner(64, 80, i % 2 ? '#d5342b' : '#f4f4f0', '#d5342b', [{ text: '♥', size: 40, color: i % 2 ? '#ffffff' : '#d5342b', y: 40 }]), 0.42, 0.5, S, 121 + i * 0.6, FRONT - CH - 1.76, 2.05, Rt, { side: THREE.DoubleSide });
    blk(GM, S, 126.5, 128.3, 4.9, 5.6, 0.16, 1.0, '#e9e9e6'); blk(GM, S, 126.5, 128.3, 4.88, 4.92, 0.25, 0.9, '#c8281e');
    { const [x, z] = at(S, 141.2, 5.3); G.cyl(x, 0.16, z, 0.42, 0.75, '#7a2a26', 14); G.cyl(x, 0.9, z, 0.3, 2.3, '#ecebe6', 14); solid(S, 140.8, 141.6, 4.9, 5.7, 3); }
    // across the crossing: the dry cleaner's sheet, a junction box, a tea table and drums
    blk(GM, S, 152.5, 153.9, 4.6, 5.5, 0.16, 1.75, '#9aa39a'); solid(S, 152.5, 153.9, 4.6, 5.5, 1.75, 0);
    blk(GM, S, 149, 150.6, 4.7, 5.4, 0.16, 0.9, '#b23a26');
    for (const [s, c] of [[148.2, '#2c5fb0'], [151.4, '#2c5fb0'], [151.9, '#e9e9e6']] as [number, string][]) { const [x, z] = at(S, s, 4.6); GM.cyl(x, 0.16, z, 0.26, 0.8, c, 10); }
    // ---- scooters and motorcycles left on the footpaths
    for (const [s, side, kind] of [[19, -1, 'scooter'], [26.5, -1, 'pulsar'], [29.5, -1, 'scooter'], [36, -1, 'scooter'], [47, 1, 'scooter'], [49, 1, 'pulsar'], [67, -1, 'pulsar'], [78, -1, 'enfield'], [86.5, -1, 'pulsar'], [94, -1, 'scooter'], [95.2, -1, 'pulsar'], [102, 1, 'scooter'], [104, 1, 'scooter'], [112, -1, 'scooter'], [123, -1, 'scooter'], [124.4, -1, 'pulsar'], [136, 1, 'pulsar'], [155, 1, 'scooter']] as [number, number, string][])
      park(kind, S, s, side * (4.55 + rnd(s) * 0.4), side * (Math.PI / 2) + (rnd(s * 3.3) - 0.5) * 0.5, 0.16);
    park('swift', S, 41, 2.45, Math.PI); park('maruti', S, 132, 2.5, Math.PI); park('swift', S, 158, -2.45, 0);
  }

  // ---- built
  const plain = new THREE.Mesh(G.build(), grimeMat({ vertexColors: true, roughness: 0.95 }, { streak: 0.8, dirt: 0.7, crack: 0.5, grain: 0.7, bump: 1.4, edge: 0.6 }));
  const bricks = new THREE.Mesh(GB.build(), grimeMat({ vertexColors: true, roughness: 1 }, { brick: true, dirt: 0.8, crack: 0.5, bump: 2, streak: 0.6 }));
  const metal = new THREE.Mesh(GM.build(), litMat({ roughness: 0.7, metalness: 0.15 }));
  for (const m of [plain, bricks, metal]) { m.castShadow = m.receiveShadow = true; group.add(m); }
  for (const t of makeTrees(trees)) group.add(t);
  for (const [kind, mats] of bikes) void parkedKind(group, kind, mats);
  return { group, walls };
}
