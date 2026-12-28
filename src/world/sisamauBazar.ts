import * as THREE from 'three';
import { parkedKind } from './chandraGupta';
import { addFigures, ONLOOKER, type Pose, type Spot } from './figures';
import { Geo, litMat, rnd } from './geo';
import { grimeMat } from './grime';
import { groundDecals, type Decal } from './roadDirt';
import { pointInPoly, type MapData, type P2, type Road } from './types';

/*
 Sisamau Bazar (the user's notes, 2026-12-22: "small lane where lallan runs with bike, is sisamau bazar", then "should look
 realistic ... broken roads, litter everything ... create entire bazar"; from videos of walks through it and along P Road):
 in Harsh Nagar, the block between Ganges Club Lane and the tapri's lane, west of Bips's house, and the road on its west.
   P Road      the block's west road made the bazaar's main street: 10.4 m from front to front, old houses of two to
               four floors on both sides with a shop open under each (its steps, its board, a hoarding over that, an
               awning), mannequins in a row, handcarts and racks of garments, motorcycles parked nose in, banners
               across, poles with their tangle of wires. Along the far half of its west side the patri market: stalls
               of bamboo and tarpaulin heaped with cloth before a brick wall and blue tin sheets
   the lanes   3.4 m between the shop fronts, too tight for the police van to do more than crawl (stage 4, mission 8):
               one in from Ganges Club Lane, a cross lane from P Road to the far side road, and a second on from it to
               the tapri's lane, set 12 m to the side of the first. Broken concrete underfoot, a drain down one side
               under slabs (some gone), sheets of tarpaulin tied across overhead, wires along the fronts
   the shops   wall to wall, open to the lane: the goods on a sloping table and up the back wall (bangles, suiting,
               sarees, footwear, jewellery, lehengas, cosmetics, readymades), the keeper behind, a floor or two of
               stained plaster or bare brick over most (windows with shutters, jali, balconies with washing), some
               with the shutter down
   underfoot   paper, polythene, wrappers and cartons everywhere, thickest along the fronts; heaps of refuse in the
               gaps and at the corners; patches, potholes, puddles and mud
 The bazaar's and the road's names are their own; every shop's name is made up. Built in every stage.
*/

interface Frame { o: P2; u: P2; n: P2 }
const at = (F: Frame, s: number, d: number): P2 => [F.o[0] + F.u[0] * s + F.n[0] * d, F.o[1] + F.u[1] * s + F.n[1] * d];
const inF = (F: Frame, x: number, z: number): [number, number] => { const dx = x - F.o[0], dz = z - F.o[1]; return [dx * F.u[0] + dz * F.u[1], dx * F.n[0] + dz * F.n[1]]; };
const sub = (F: Frame, s: number, d: number, u: P2, n: P2): Frame => ({ o: at(F, s, d), u, n });

/** the block: along its west road from Ganges Club Lane (s = 0) to the tapri's lane (s = 187); d > 0 is into it (east) */
const KU: P2 = [0.5019, 0.8649];
const K: Frame = { o: [9, -559], u: KU, n: [KU[1], -KU[0]] };
const HALF = 1.7, DEP = 5, OPEN = 2.6, H1 = 3.3, PLINTH = 0.22;
const L1_D = 18, L2_D = 30, CH_S = 95, L1_S0 = -0.4, L2_S1 = 183.1, CH_D1 = 60.7;
/** P Road: the map's road down the block's west side (its middle 0.4 m west of the block's line); the fronts PHALF from it */
const PR: Frame = sub(K, 0, -0.4, K.u, K.n);
const PHALF = 5.2, PDEP = 6.3, P_S0 = 4.2, P_S1 = 181.2, PATRI_S0 = 107, PATRI_S1 = 178, P_ROAD = 44135921;
/** a row of shops: on `side` of a lane's frame, their fronts `hf` from its middle, `dep` deep; `big`: P Road's houses */
interface Row { F: Frame; side: number; hf: number; dep: number; big: boolean }
/** a lane: its frame (s along it, d across), the length of it, the stretches of each side the shops stand on */
interface Lane { F: Frame; from: number; len: number; rows: [side: number, s0: number, s1: number][] }
const L1: Lane = { F: sub(K, 0, L1_D, K.u, K.n), from: 0, len: CH_S, rows: [[-1, 3.6, CH_S - HALF], [1, 3.6, CH_S - HALF]] };
const L2: Lane = { F: sub(K, 0, L2_D, K.u, K.n), from: CH_S, len: L2_S1, rows: [[-1, CH_S + HALF, 179.6], [1, CH_S + HALF, 179.6]] };
/** the cross lane: s along it is the block's d; its d > 0 side is toward Ganges Club Lane */
const CH: Lane = {
  F: sub(K, CH_S, 0, K.n, [-K.u[0], -K.u[1]]), from: 0, len: CH_D1,
  rows: [[1, 5.0, L1_D - HALF - DEP], [1, L1_D + HALF + DEP, 57.4], [-1, 5.0, L2_D - HALF - DEP], [-1, L2_D + HALF + DEP, 57.4]],
};
const LANES = [L1, L2, CH];
/** P Road's rows of houses: the east side either side of the cross lane's mouth, the west side as far as the patri market */
const PROWS: [side: number, s0: number, s1: number][] = [[1, P_S0, 88.2], [1, 101.8, P_S1], [-1, P_S0, 104]];
const ROAD_ID = 990000101;

/** the block's frame for a story (stage 6's rally): s along P Road, d into the block; the lanes' measures */
export const SISAMAU_K = { at: (s: number, d: number): P2 => at(K, s, d), in: (x: number, z: number): [number, number] => inF(K, x, z), u: K.u, n: K.n, road: -0.4, half: PHALF, cross: CH_S, lane1: L1_D, lane2: L2_D, end: L2_S1 };
/** a stretch of P Road (s0, s1) kept clear before the houses: no dummies, motorcycles, handcarts nor racks there (stage 6's rally) */
let rallyClear: [number, number] | null = null;
export function clearForRally(s0: number, s1: number): void { rallyClear = [s0, s1]; }
/** where the bazaar opens on Ganges Club Lane (the story points the chase at it) */
export const SISAMAU = { mouth: at(K, 2, L1_D), far: at(K, L2_S1 - 2, L2_D) };

const strip = (x: number, z: number, pad: number): boolean => {
  const [s, d] = inF(K, x, z);
  if (s > 3.4 - pad && s < 182 + pad && d > -12.1 - pad && d < 11.3 + pad) return true;      // P Road and its two rows
  const w = HALF + DEP + pad;
  if (Math.abs(d - L1_D) < w && s > 0.5 - pad && s < CH_S + w) return true;
  if (Math.abs(d - L2_D) < w && s > CH_S - w && s < 180.5 + pad) return true;
  return Math.abs(s - CH_S) < w && d > 3 - pad && d < 57.8 + pad;
};
/** its own ground: no weeds, no street tree or pole, no vendor's cart */
export const sisamauGround = (x: number, z: number): boolean => strip(x, z, 0.3);
export const sisamauKeepOff = (x: number, z: number): boolean => strip(x, z, 2);

/** the lanes on the map, P Road widened, the map's own houses off them (before the city is built) */
export function dressSisamau(map: MapData): void {
  if (map.roads.some((r) => r.id === ROAD_ID)) return;
  const like = map.roads.find((r) => r.id === P_ROAD) ?? map.roads[0];
  if (!like) return;
  const road = (id: number, pts: P2[]): Road => ({ ...like, id, pts, w: HALF * 2, cls: 'living_street', sidewalk: '', name: 'Sisamau Bazar', lanes: 1, oneway: false, bridge: false, layer: 0, divider: false });
  map.roads.push(
    road(ROAD_ID, [at(K, L1_S0, L1_D), at(K, CH_S, L1_D)]),
    road(ROAD_ID + 1, [at(K, CH_S, 0), at(K, CH_S, L1_D), at(K, CH_S, L2_D), at(K, CH_S, CH_D1)]),
    road(ROAD_ID + 2, [at(K, CH_S, L2_D), at(K, L2_S1, L2_D)]),
  );
  if (like.id === P_ROAD) { like.w = 9; like.sidewalk = ''; like.name = 'P Road'; }
  // a house with a corner on the bazaar's ground, or standing over a piece of it, goes
  const probes: P2[] = [];
  for (const L of LANES) for (let s = L.from + 2; s < L.len; s += 2.5) for (const d of [-5, -2.5, 0, 2.5, 5]) { const p = at(L.F, s, d); if (strip(p[0], p[1], 0)) probes.push(p); }
  for (let s = 5; s < 181; s += 2.5) for (let d = -11.5; d <= 11; d += 2.5) probes.push(at(K, s, d));
  map.buildings = map.buildings.filter((b) => !b.pts.some(([x, z]) => strip(x, z, 0.6)) && !probes.some(([x, z]) => pointInPoly(x, z, b.pts)));
  map.furniture = map.furniture.filter((f) => !strip(f.p[0], f.p[1], 1));
}

// ---------------------------------------------------------------- the pictures: goods and boards, one sheet of each

const DEVA = "'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',Arial,sans-serif";
const BRIGHT = ['#e23b3b', '#f2a21b', '#f4d23a', '#35a853', '#1f9bd1', '#7a3fc0', '#e0489a', '#ff7a1a', '#12b5a5', '#c9182b', '#f7f1e3', '#2b4fa8', '#8fd13f', '#ff5f8a'];
const RICH = ['#b0122a', '#7a0f2e', '#d4336a', '#0f6b4a', '#c2571a', '#1c3f94', '#8a1f6a', '#d9a520'];
const SUIT = ['#1d2a44', '#2f3b52', '#4a4f5a', '#6b5a48', '#2a3a34', '#3a3052', '#7a7f88', '#252a30', '#51627a', '#8a7b66'];
const pick = (a: string[], k: number): string => a[Math.floor(rnd(k) * a.length) % a.length];
const KINDS = 8;
/** what each kind of shop is called on its board */
const TRADE = ['चूड़ी भंडार', 'सूटिंग शर्टिंग', 'साड़ी सेंटर', 'फुटवियर', 'ज्वैलर्स', 'लहंगा हाउस', 'कॉस्मेटिक्स', 'गारमेंट्स'];
const TRADE2 = ['बैंगल स्टोर', 'क्लॉथ हाउस', 'साड़ी संसार', 'शू पैलेस', 'आर्ट ज्वैलरी', 'दुल्हन कलेक्शन', 'श्रृंगार केंद्र', 'रेडीमेड'];
const NAMES = ['गुप्ता', 'राधे', 'नवरंग', 'लक्ष्मी', 'श्रृंगार', 'सुहाग', 'पायल', 'बालाजी', 'मीना', 'रूपम', 'अनमोल', 'शिवम', 'पूजा', 'संगम', 'कृष्णा', 'न्यू भारत'];
const SUBS = ['सीसामऊ बाज़ार, कानपुर', 'थोक एवं फुटकर विक्रेता', 'फिक्स रेट · एक दाम', 'शादी का सम्पूर्ण सामान', 'नया स्टॉक आ गया है', 'किफ़ायती दाम, उम्दा माल'];
const BOARD_COL: [string, string, string][] = [['#f4cf2a', '#c4161c', '#1c3f94'], ['#c4161c', '#ffe27a', '#ffffff'], ['#1c3f94', '#ffffff', '#ffd34a'], ['#ffffff', '#c4161c', '#1d4d2a'], ['#0f6b4a', '#ffe27a', '#ffffff'], ['#f08a1c', '#ffffff', '#5a1010'], ['#e0489a', '#ffffff', '#fff2a8'], ['#111111', '#ffd34a', '#ffffff']];
const BOARDS = 64;

function sheet(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** the goods up a shop's back wall (512 x 512, drawn at the origin) */
function wallArt(x: CanvasRenderingContext2D, k: number): void {
  const shelf = (bg: string, rows: number, line: string): void => {
    x.fillStyle = bg; x.fillRect(0, 0, 512, 512);
    x.fillStyle = line; for (let r = 1; r <= rows; r++) x.fillRect(0, r * (512 / rows) - 6, 512, 6);
  };
  if (k === 0) {                                                   // bangles: stacks on glass shelves, band on band
    shelf('#f3ecdf', 6, '#bfb5a2');
    for (let r = 0; r < 6; r++) for (let i = 0; i < 30; i++) {
      const c = pick(BRIGHT, r * 31 + i * 1.7), h = 52 + rnd(i + r * 9) * 22, px = 4 + i * 17, py = (r + 1) * 85.3 - 6 - h;
      x.fillStyle = c; x.fillRect(px, py, 14, h);
      x.fillStyle = 'rgba(255,225,120,0.85)'; for (let b = 3; b < h; b += 7) x.fillRect(px, py + b, 14, 1.5);
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(px + 3, py, 2.5, h);
    }
  } else if (k === 1) {                                            // suiting: bolts on end, shelf over shelf
    shelf('#d9d2c4', 3, '#8a7b66');
    for (let r = 0; r < 3; r++) for (let i = 0; i < 46; i++) {
      x.fillStyle = rnd(i * 3.1 + r) < 0.75 ? pick(SUIT, i * 1.3 + r * 7) : pick(BRIGHT, i * 2.9 + r);
      x.fillRect(4 + i * 11, r * 170.6 + 10, 9.5, 152);
      x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(4 + i * 11, r * 170.6 + 10, 3, 152);
    }
    for (const sx of [128, 256, 384]) { x.fillStyle = '#8a7b66'; x.fillRect(sx - 3, 0, 6, 512); }
  } else if (k === 2) {                                            // sarees: hung open above, folded in piles below
    x.fillStyle = '#e8dccb'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      const c = pick(BRIGHT, i * 4.3 + 2), px = 4 + i * 63;
      x.fillStyle = c; x.fillRect(px, 6, 58, 236);
      x.fillStyle = '#e8c24a'; x.fillRect(px, 6, 7, 236); x.fillRect(px + 51, 6, 7, 236); x.fillRect(px, 216, 58, 26);
      x.fillStyle = 'rgba(255,255,255,0.5)'; for (let j = 0; j < 14; j++) x.fillRect(px + 12 + rnd(i + j * 2.1) * 34, 18 + rnd(i * 3 + j) * 190, 3, 3);
    }
    x.fillStyle = '#9a8a70'; x.fillRect(0, 250, 512, 8); x.fillRect(0, 380, 512, 6);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) for (let j = 0; j < 12; j++) { x.fillStyle = pick(BRIGHT, i * 7 + j * 3.3 + r * 11); x.fillRect(5 + i * 56.5, 262 + r * 128 + j * 9.5, 50, 8); }
  } else if (k === 3) {                                            // footwear: pair on pair up the wall
    x.fillStyle = '#efe7d8'; x.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 11; r++) for (let i = 0; i < 9; i++) {
      const c = pick(BRIGHT, r * 5.1 + i * 2.3), cx = 30 + i * 56.5, cy = 26 + r * 46;
      x.fillStyle = 'rgba(60,45,30,0.25)'; x.beginPath(); x.ellipse(cx + 2, cy + 5, 24, 9, -0.25, 0, 7); x.fill();
      x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, 24, 9, -0.25, 0, 7); x.fill();
      x.strokeStyle = rnd(r + i * 3) < 0.5 ? '#e8c24a' : '#ffffff'; x.lineWidth = 4; x.beginPath(); x.moveTo(cx - 8, cy - 8); x.lineTo(cx + 8, cy + 5); x.moveTo(cx + 6, cy - 9); x.lineTo(cx - 4, cy + 6); x.stroke();
    }
  } else if (k === 4) {                                            // jewellery: sets on white busts, a wall of velvet
    x.fillStyle = '#5b1420'; x.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
      const cx = 64 + i * 128, cy = 120 + r * 250;
      x.fillStyle = '#f4f1ea'; x.beginPath(); x.moveTo(cx - 44, cy + 96); x.quadraticCurveTo(cx - 50, cy - 20, cx - 16, cy - 84); x.lineTo(cx + 16, cy - 84); x.quadraticCurveTo(cx + 50, cy - 20, cx + 44, cy + 96); x.closePath(); x.fill();
      for (let a = 0; a < 3; a++) { x.strokeStyle = '#d9a520'; x.lineWidth = 6 - a; x.setLineDash([5, 3]); x.beginPath(); x.arc(cx, cy - 60, 30 + a * 16, 0.25, Math.PI - 0.25); x.stroke(); }
      x.setLineDash([]);
      x.fillStyle = pick(['#c9182b', '#0f6b4a', '#e8c24a'], i + r * 3); x.beginPath(); x.arc(cx, cy + 4, 9, 0, 7); x.fill();
    }
    x.fillStyle = '#d9a520'; for (let i = 0; i < 26; i++) { const px = 10 + i * 19.5; x.fillRect(px, 232, 2, 14); x.beginPath(); x.arc(px + 1, 252, 6, 0, 7); x.fill(); }
  } else if (k === 5) {                                            // lehengas hung in a row, zari along every hem
    x.fillStyle = '#3a2a22'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5; i++) {
      const c = pick(RICH, i * 3.7 + 1), cx = 52 + i * 102;
      x.fillStyle = c; x.fillRect(cx - 26, 20, 52, 70);
      x.beginPath(); x.moveTo(cx - 22, 96); x.lineTo(cx + 22, 96); x.lineTo(cx + 50, 500); x.lineTo(cx - 50, 500); x.closePath(); x.fill();
      x.fillStyle = '#e8c24a'; x.fillRect(cx - 26, 82, 52, 8); x.fillRect(cx - 50, 470, 100, 30);
      for (let j = 0; j < 60; j++) { const t = rnd(i * 9 + j * 1.3), yy = 110 + t * 350, w = 22 + (yy - 96) / 404 * 28; x.fillRect(cx - w + rnd(j * 2.7 + i) * w * 2, yy, 3, 3); }
      x.fillStyle = 'rgba(0,0,0,0.18)'; for (let j = -2; j <= 2; j++) x.fillRect(cx + j * 14 - 1, 100, 2, 400);
    }
  } else if (k === 6) {                                            // cosmetics and gift boxes
    shelf('#f6e9ef', 7, '#d7b9c6');
    for (let r = 0; r < 7; r++) for (let i = 0; i < 16; i++) {
      const w = 22 + rnd(i * 2.1 + r) * 8, h = 28 + rnd(i * 3.3 + r * 5) * 36, px = 6 + i * 31.6, py = (r + 1) * 73.1 - 6 - h;
      x.fillStyle = pick(['#f4a6c4', '#ffffff', '#e0489a', '#c9182b', '#f7d6e2', '#b7e0e8', '#f4d23a', '#7a3fc0'], i * 1.9 + r * 4.1); x.fillRect(px, py, w, h);
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(px + 3, py + h * 0.35, w - 6, 3);
    }
  } else {                                                         // readymades: frocks and kurtas on hangers
    x.fillStyle = '#e9e4da'; x.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 2; r++) {
      x.fillStyle = '#6b6258'; x.fillRect(0, 14 + r * 250, 512, 5);
      for (let i = 0; i < 9; i++) {
        const c = pick(BRIGHT, i * 2.7 + r * 13), cx = 30 + i * 56.5, y0 = 22 + r * 250;
        x.fillStyle = c; x.beginPath(); x.moveTo(cx - 12, y0); x.lineTo(cx + 12, y0); x.lineTo(cx + 22, y0 + 40); x.lineTo(cx + 14, y0 + 46); x.lineTo(cx + 26, y0 + 214); x.lineTo(cx - 26, y0 + 214); x.lineTo(cx - 14, y0 + 46); x.lineTo(cx - 22, y0 + 40); x.closePath(); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(cx - 24, y0 + 196, 48, 6); x.fillRect(cx - 8, y0, 16, 5);
      }
    }
  }
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(0,0,0,0.22)'); g.addColorStop(0.2, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
}

/** the goods laid out on the table at a shop's front, seen from above (512 x 512) */
function tableArt(x: CanvasRenderingContext2D, k: number): void {
  x.fillStyle = k === 4 ? '#6a1824' : k === 0 ? '#c4202a' : '#e6dfd0'; x.fillRect(0, 0, 512, 512);
  if (k === 0 || k === 4) {
    for (let r = 0; r < 7; r++) for (let i = 0; i < 10; i++) {
      const cx = 28 + i * 51, cy = 38 + r * 72;
      x.strokeStyle = k === 4 ? '#e2b13a' : pick(BRIGHT, r * 3.3 + i * 5.1); x.lineWidth = k === 4 ? 5 : 10;
      for (let j = 0; j < 3; j++) { x.beginPath(); x.ellipse(cx, cy - j * 7, 19, 26, 0, 0, 7); x.stroke(); }
      x.strokeStyle = 'rgba(255,230,140,0.9)'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(cx, cy - 14, 19, 26, 0, 0, 7); x.stroke();
    }
    return;
  }
  const cols = k === 3 ? 9 : 6, rows = k === 3 ? 8 : 5, cw = 512 / cols, ch = 512 / rows;
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const c = k === 1 ? (rnd(i + r * 3.3) < 0.6 ? pick(SUIT, i * 2.3 + r) : pick(BRIGHT, i + r * 5)) : k === 5 ? pick(RICH, i * 1.7 + r * 3) : pick(BRIGHT, i * 3.1 + r * 7.7 + k);
    const px = i * cw + 4, py = r * ch + 4, w = cw - 8, h = ch - 8;
    if (k === 3) {
      x.fillStyle = c; x.beginPath(); x.ellipse(px + w * 0.3, py + h / 2, w * 0.2, h * 0.44, 0.1, 0, 7); x.ellipse(px + w * 0.72, py + h / 2, w * 0.2, h * 0.44, -0.1, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(px + w * 0.16, py + h * 0.3, w * 0.28, 4); x.fillRect(px + w * 0.58, py + h * 0.3, w * 0.28, 4);
      continue;
    }
    x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(px + 3, py + 4, w, h);
    x.fillStyle = c; x.fillRect(px, py, w, h);
    x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(px, py, w, h * 0.3);
    x.fillStyle = k === 2 || k === 5 ? '#e8c24a' : 'rgba(0,0,0,0.2)'; x.fillRect(px, py + h - 7, w, 5);
    if (k === 6) { x.fillStyle = '#ffffff'; x.fillRect(px + w * 0.25, py + h * 0.4, w * 0.5, h * 0.2); }
  }
}

function boardArt(x: CanvasRenderingContext2D, i: number): void {
  const kind = i % KINDS, [bg, fg, sub] = BOARD_COL[Math.floor(rnd(i * 3.71 + 0.4) * BOARD_COL.length) % BOARD_COL.length];
  const name = `${NAMES[(i * 7 + Math.floor(i / KINDS) * 3) % NAMES.length]} ${(Math.floor(i / KINDS) % 2 ? TRADE2 : TRADE)[kind]}`;
  x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = fg; x.lineWidth = 5; x.strokeRect(5, 5, 502, 118);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = fg; x.font = `bold 58px ${DEVA}`; x.fillText(name, 256, 50, 480);
  x.fillStyle = sub; x.font = `bold 24px ${DEVA}`; x.fillText(SUBS[Math.floor(rnd(i * 1.37) * SUBS.length) % SUBS.length], 256, 100, 470);
  for (let j = 0; j < 14; j++) { x.fillStyle = `rgba(60,50,40,${rnd(i + j * 1.3) * 0.1})`; x.fillRect(rnd(i * 2 + j) * 512, rnd(i + j * 2.1) * 128, 10 + rnd(j * 3.3) * 50, 3 + rnd(j * 4.7) * 8); }
}

// ---------------------------------------------------------------- the pictures: old fronts, tin, shutters, the lane's floor

const PLASTER = ['#efe6d6', '#e9d9bd', '#ead0c4', '#d6e0e4', '#e6d58c', '#dcd3c2', '#d3dcc6', '#e8c9a6', '#c6cfdb', '#e3bfc4', '#cfc6b4', '#f0ead8'];
const SHUT = ['#2f5d4a', '#3b5f8a', '#6b4a2e', '#5a6a6e', '#7a2f2a', '#3d6a66'];

function bricks(x: CanvasRenderingContext2D, rx: number, ry: number, rw: number, rh: number, k: number): void {
  x.fillStyle = '#b9ab95'; x.fillRect(rx, ry, rw, rh);
  for (let r = 0; r * 13 < rh; r++) for (let i = -1; i * 30 < rw; i++) {
    x.fillStyle = pick(['#9a5238', '#84412e', '#a85f44', '#8f4a34', '#7a3a2a', '#a0563c'], r * 3.7 + i * 1.9 + k);
    const px = rx + i * 30 + (r % 2) * 15, py = ry + r * 13;
    x.fillRect(Math.max(rx, px), py, Math.min(28, rx + rw - px), Math.min(11, ry + rh - py));
  }
}
/** the weather on a wall: blotches, the black runs of the rains from the top and from every ledge, the dark foot */
function wear(x: CanvasRenderingContext2D, k: number, much: number): void {
  for (let j = 0; j < 50; j++) {
    x.fillStyle = `rgba(${70 + rnd(j + k) * 40},${60 + rnd(j * 2 + k) * 30},${45 + rnd(j * 3 + k) * 20},${(0.03 + rnd(k * 3.1 + j) * 0.07) * much})`;
    x.beginPath(); x.ellipse(rnd(j * 1.7 + k) * 512, rnd(j * 2.9 + k) * 512, 20 + rnd(j * 4.1) * 70, 14 + rnd(j * 5.3) * 60, rnd(j) * 3, 0, 7); x.fill();
  }
  for (let j = 0; j < 30; j++) {
    const px = rnd(j * 3.3 + k * 7) * 512, len = 50 + rnd(j * 1.9 + k) * 330, w = 3 + rnd(j * 2.7 + k) * 12;
    const g = x.createLinearGradient(0, 0, 0, len); g.addColorStop(0, `rgba(36,30,24,${0.42 * much})`); g.addColorStop(1, 'rgba(36,30,24,0)');
    x.fillStyle = g; x.fillRect(px, 0, w, len);
  }
  const g = x.createLinearGradient(0, 430, 0, 512); g.addColorStop(0, 'rgba(40,34,26,0)'); g.addColorStop(1, `rgba(40,34,26,${0.4 * much})`);
  x.fillStyle = g; x.fillRect(0, 430, 512, 82);
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 502, 512, 10); x.fillStyle = 'rgba(255,255,255,0.2)'; x.fillRect(0, 0, 512, 7);
}
/** a window: its frame, two leaves of louvred shutter (one sometimes open on the dark and its grill), the run under its sill */
function win(x: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, k: number): void {
  const g = x.createLinearGradient(0, cy + h / 2, 0, cy + h / 2 + 150); g.addColorStop(0, 'rgba(36,30,24,0.4)'); g.addColorStop(1, 'rgba(36,30,24,0)');
  x.fillStyle = g; x.fillRect(cx - w / 2 + 6, cy + h / 2 + 8, w - 12, 150);
  x.fillStyle = '#cfc8b8'; x.fillRect(cx - w / 2 - 9, cy - h / 2 - 9, w + 18, h + 22);
  x.fillStyle = '#16181a'; x.fillRect(cx - w / 2, cy - h / 2, w, h);
  const c = pick(SHUT, k * 2.3 + 0.4), open = rnd(k * 5.1 + cx) < 0.4;
  for (const e of [0, 1]) {
    if (open && e === 1) { x.strokeStyle = '#6a6a66'; x.lineWidth = 2; for (let j = 1; j < 6; j++) { x.beginPath(); x.moveTo(cx + j * w / 12, cy - h / 2); x.lineTo(cx + j * w / 12, cy + h / 2); x.stroke(); } continue; }
    const px = cx - w / 2 + e * w / 2 + 2;
    x.fillStyle = c; x.fillRect(px, cy - h / 2 + 2, w / 2 - 4, h - 4);
    x.fillStyle = 'rgba(0,0,0,0.3)'; for (let yy = cy - h / 2 + 8; yy < cy + h / 2 - 6; yy += 7) x.fillRect(px + 5, yy, w / 2 - 14, 2.5);
    x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(px, cy - h / 2 + 2, 3, h - 4);
  }
  x.fillStyle = '#b9b2a2'; x.fillRect(cx - w / 2 - 16, cy + h / 2 + 6, w + 32, 9);
  x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(cx - w / 2 - 16, cy + h / 2 + 15, w + 32, 5);
}
const pipe = (x: CanvasRenderingContext2D, px: number): void => { x.fillStyle = '#5a554e'; x.fillRect(px, 0, 11, 512); x.fillStyle = 'rgba(255,255,255,0.2)'; x.fillRect(px + 2, 0, 3, 512); for (let yy = 60; yy < 512; yy += 150) { x.fillStyle = '#3a3630'; x.fillRect(px - 3, yy, 17, 7); } };

/** one floor of a house front, 512 x 512 (drawn pale: the wall's own colour is laid over it), or a sheet of tin, a shutter */
function frontArt(x: CanvasRenderingContext2D, t: number): void {
  x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, 512, 512);
  if (t === 0) { win(x, 136, 250, 124, 196, 1); win(x, 376, 250, 124, 196, 2); }
  else if (t === 1) {
    x.fillStyle = '#cfc8b8'; x.fillRect(86, 150, 148, 362); x.fillStyle = pick(SHUT, 3.1); x.fillRect(96, 160, 128, 352);
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(158, 160, 4, 352); for (let yy = 180; yy < 500; yy += 80) x.strokeRect(104, yy, 48, 62), x.strokeRect(168, yy, 48, 62);
    win(x, 380, 260, 120, 170, 4);
  } else if (t === 2) {
    x.fillStyle = '#d9d2c4'; x.fillRect(36, 50, 440, 150);
    for (let r = 0; r < 7; r++) for (let i = 0; i < 21; i++) { x.fillStyle = '#1d1f20'; x.beginPath(); const cx = 48 + i * 21, cy = 62 + r * 21; x.moveTo(cx, cy - 7); x.lineTo(cx + 7, cy); x.lineTo(cx, cy + 7); x.lineTo(cx - 7, cy); x.closePath(); x.fill(); }
    win(x, 256, 350, 150, 150, 5);
  } else if (t === 3) {
    x.fillStyle = '#cfc8b8'; x.fillRect(96, 130, 320, 230); x.fillStyle = '#16181a'; x.fillRect(106, 140, 300, 210);
    x.fillStyle = 'rgba(120,150,165,0.35)'; x.fillRect(106, 140, 300, 210);
    x.strokeStyle = '#8a8880'; x.lineWidth = 3; for (let j = 0; j <= 12; j++) { x.beginPath(); x.moveTo(106 + j * 25, 140); x.lineTo(106 + j * 25, 350); x.stroke(); } for (let j = 1; j < 4; j++) { x.beginPath(); x.moveTo(106, 140 + j * 52); x.lineTo(406, 140 + j * 52); x.stroke(); }
    pipe(x, 462);
  } else if (t === 4) { bricks(x, 0, 0, 512, 512, 1.3); win(x, 256, 250, 130, 170, 6); }
  else if (t === 5) {
    for (const [px, py, r] of [[110, 400, 95], [420, 120, 80], [300, 470, 60]] as const) {
      x.save(); x.beginPath(); for (let j = 0; j < 14; j++) { const a = j / 14 * 6.283, rr = r * (0.6 + rnd(j * 1.9 + px) * 0.55); x.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.8); } x.closePath(); x.clip();
      bricks(x, px - r, py - r, r * 2, r * 2, px); x.restore();
    }
    win(x, 250, 240, 130, 180, 7);
  } else if (t === 6) {
    x.fillStyle = '#1c4f9c'; x.fillRect(40, 110, 400, 250); x.strokeStyle = '#f2d23a'; x.lineWidth = 8; x.strokeRect(48, 118, 384, 234);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.font = `bold 62px ${DEVA}`; x.fillText('दुकान / गोदाम', 240, 190, 360);
    x.fillStyle = '#f2d23a'; x.font = `bold 50px ${DEVA}`; x.fillText('किराये के लिए खाली', 240, 285, 360);
    pipe(x, 474);
  } else if (t === 7) {
    x.fillStyle = '#e9e6df'; x.fillRect(0, 0, 512, 512); x.strokeStyle = 'rgba(120,115,105,0.5)'; x.lineWidth = 2; for (let j = 0; j <= 8; j++) { x.beginPath(); x.moveTo(j * 64, 0); x.lineTo(j * 64, 512); x.moveTo(0, j * 64); x.lineTo(512, j * 64); x.stroke(); }
    const g = x.createLinearGradient(60, 120, 450, 380); g.addColorStop(0, '#31424e'); g.addColorStop(0.5, '#6f8794'); g.addColorStop(1, '#27343d');
    x.fillStyle = g; x.fillRect(60, 120, 392, 260); x.strokeStyle = '#d0d0d0'; x.lineWidth = 5; x.strokeRect(60, 120, 392, 260); x.beginPath(); x.moveTo(190, 120); x.lineTo(190, 380); x.moveTo(322, 120); x.lineTo(322, 380); x.stroke();
  } else if (t === 8) {
    x.fillStyle = '#16181a'; x.fillRect(380, 90, 70, 46); x.fillStyle = '#8a8880'; for (let j = 0; j < 5; j++) x.fillRect(384, 94 + j * 9, 62, 3);
    x.strokeStyle = 'rgba(40,34,26,0.7)'; x.lineWidth = 2; x.beginPath(); x.moveTo(120, 0); for (let j = 1; j < 14; j++) x.lineTo(120 + (rnd(j * 2.1) - 0.4) * 60 + j * 9, j * 38); x.stroke();
    wear(x, 8.8, 1.3);
  } else if (t === 9) {
    win(x, 150, 230, 130, 180, 9); win(x, 372, 230, 110, 180, 10);
    x.strokeStyle = '#3a3630'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 372); x.quadraticCurveTo(256, 396, 512, 372); x.stroke();
    for (let j = 0; j < 9; j++) { const px = 16 + j * 55 + rnd(j * 3.1) * 14, wd = 30 + rnd(j * 1.7) * 22, hh = 50 + rnd(j * 2.9) * 60; x.fillStyle = pick(BRIGHT, j * 3.9 + 1); x.fillRect(px, 378 + Math.sin(j / 8 * 3.14) * 12, wd, hh); x.fillStyle = 'rgba(0,0,0,0.15)'; x.fillRect(px + wd * 0.5, 378, 2, hh); }
  } else if (t === 10) {
    for (const cx of [106, 256, 406]) {
      x.fillStyle = '#cfc8b8'; x.beginPath(); x.moveTo(cx - 46, 400); x.lineTo(cx - 46, 170); x.arc(cx, 170, 46, Math.PI, 0); x.lineTo(cx + 46, 400); x.closePath(); x.fill();
      x.fillStyle = '#16181a'; x.beginPath(); x.moveTo(cx - 36, 392); x.lineTo(cx - 36, 172); x.arc(cx, 172, 36, Math.PI, 0); x.lineTo(cx + 36, 392); x.closePath(); x.fill();
      x.fillStyle = pick(SHUT, cx); x.fillRect(cx - 34, 180, 32, 210); x.fillRect(cx + 2, 180, 32, 210);
      x.fillStyle = 'rgba(0,0,0,0.3)'; for (let yy = 188; yy < 384; yy += 7) { x.fillRect(cx - 30, yy, 24, 2.5); x.fillRect(cx + 6, yy, 24, 2.5); }
    }
  } else if (t === 11) {
    x.fillStyle = '#1b1d1e'; x.fillRect(20, 110, 472, 300);
    x.fillStyle = 'rgba(200,170,110,0.25)'; x.fillRect(300, 150, 120, 180);
    x.strokeStyle = '#7d7a72'; x.lineWidth = 2.5; for (let j = 0; j <= 36; j++) { x.beginPath(); x.moveTo(20 + j * 13.1, 110); x.lineTo(20 + j * 13.1, 410); x.stroke(); } for (const yy of [110, 200, 300, 410]) { x.beginPath(); x.moveTo(20, yy); x.lineTo(492, yy); x.stroke(); }
    x.fillStyle = '#e4dfd2'; for (const px of [10, 246, 482]) x.fillRect(px, 100, 20, 320);
  } else if (t === 12 || t === 15) {                                // a sheet of tin: blue paint, or bare and rusted
    x.fillStyle = t === 12 ? '#1f63bb' : '#8a8a86'; x.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 32; j++) { x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(j * 16, 0, 5, 512); x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(j * 16 + 9, 0, 5, 512); }
    for (let j = 0; j < 40; j++) { x.fillStyle = `rgba(${110 + rnd(j) * 40},${55 + rnd(j * 2) * 25},30,${t === 12 ? 0.2 + rnd(j * 3) * 0.3 : 0.35 + rnd(j * 3) * 0.4})`; x.beginPath(); x.ellipse(rnd(j * 1.3 + t) * 512, t === 12 ? 512 - rnd(j * 2.1) * rnd(j * 4.7) * 260 : rnd(j * 2.1) * 512, 8 + rnd(j * 5.1) * 40, 10 + rnd(j * 6.3) * 60, 0, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(254, 0, 4, 512);
    return;
  } else if (t === 13) {                                            // a shop's shutter, down
    x.fillStyle = '#7d8790'; x.fillRect(0, 0, 512, 512);
    for (let yy = 0; yy < 512; yy += 15) { x.fillStyle = 'rgba(255,255,255,0.2)'; x.fillRect(0, yy, 512, 4); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(0, yy + 10, 512, 4); }
    for (let j = 0; j < 26; j++) { x.fillStyle = `rgba(90,60,35,${0.12 + rnd(j * 1.9) * 0.2})`; x.beginPath(); x.ellipse(rnd(j * 3.1) * 512, 512 - rnd(j * 2.3) * rnd(j * 1.1) * 300, 10 + rnd(j) * 50, 8 + rnd(j * 7) * 40, 0, 0, 7); x.fill(); }
    x.fillStyle = '#2a2c2e'; x.fillRect(236, 470, 40, 26); x.fillRect(40, 478, 26, 18); x.fillRect(446, 478, 26, 18);
    x.fillStyle = 'rgba(20,30,90,0.75)'; x.font = `bold 44px ${DEVA}`; x.textAlign = 'center'; x.fillText('104/212', 256, 200);
    return;
  } else {                                                          // (14) a brick wall, its foot plastered, pasted with bills
    bricks(x, 0, 0, 512, 512, 4.4); x.fillStyle = 'rgba(200,192,176,0.9)'; x.fillRect(0, 380, 512, 132);
    for (let j = 0; j < 9; j++) {
      const px = 10 + rnd(j * 2.7) * 400, py = 90 + rnd(j * 3.9) * 250, wd = 70 + rnd(j * 1.3) * 60, hh = 90 + rnd(j * 5.1) * 50;
      x.save(); x.translate(px, py); x.rotate((rnd(j * 7.7) - 0.5) * 0.12); x.fillStyle = pick(['#f1e9d2', '#f4d23a', '#f2a6b6', '#bfe0c8', '#ffffff', '#f08a1c'], j * 1.9); x.fillRect(0, 0, wd, hh);
      x.fillStyle = pick(['#c4161c', '#1c3f94', '#111111'], j * 2.3); x.fillRect(6, 8, wd - 12, 16); for (let q = 0; q < 4; q++) x.fillRect(6, 34 + q * 13, (wd - 12) * (0.5 + rnd(j + q) * 0.5), 5);
      x.restore();
    }
    wear(x, 14.2, 1); return;
  }
  wear(x, t * 1.7 + 0.3, t === 7 ? 0.5 : 1);
}

/** the lane's floor (512 x 512, a tile 3 m across): old concrete in slabs, cracked, patched with cement, broken down to the earth */
function floorArt(x: CanvasRenderingContext2D): void {
  x.fillStyle = '#8b8477'; x.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 60; j++) { x.fillStyle = `rgba(${rnd(j) < 0.5 ? '60,54,46' : '176,168,150'},${0.05 + rnd(j * 2.3) * 0.1})`; x.beginPath(); x.ellipse(rnd(j * 1.7) * 512, rnd(j * 2.9) * 512, 20 + rnd(j * 4.1) * 80, 14 + rnd(j * 5.3) * 60, rnd(j) * 3, 0, 7); x.fill(); }
  for (let j = 0; j < 5; j++) {                                     // broken down to the earth and the old brick, rubble in it
    const px = rnd(j * 3.7 + 1) * 512, py = rnd(j * 5.1 + 2) * 512, r = 30 + rnd(j * 2.2) * 50;
    x.fillStyle = pick(['#5e5142', '#6a5a48', '#54493c'], j); x.beginPath(); for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283, rr = r * (0.5 + rnd(q * 1.9 + j) * 0.6); x.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.7); } x.closePath(); x.fill();
    for (let q = 0; q < 16; q++) { x.fillStyle = pick(['#8f4a34', '#a59c8c', '#77705f', '#9a5238'], q + j); x.fillRect(px + (rnd(q * 3.3 + j) - 0.5) * r, py + (rnd(q * 4.1 + j) - 0.5) * r * 0.7, 3 + rnd(q) * 7, 3 + rnd(q * 2) * 5); }
  }
  for (let j = 0; j < 4; j++) { x.fillStyle = `rgba(150,146,138,${0.55 + rnd(j) * 0.3})`; x.fillRect(rnd(j * 6.1 + 3) * 440, rnd(j * 7.3 + 1) * 440, 50 + rnd(j * 2.1) * 90, 40 + rnd(j * 3.3) * 70); }   // cement patches
  x.strokeStyle = 'rgba(40,36,30,0.55)'; x.lineWidth = 3; for (const p of [0, 256]) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, 512); x.moveTo(0, p + 128); x.lineTo(512, p + 128); x.stroke(); }
  x.lineWidth = 1.6; for (let j = 0; j < 9; j++) { let px = rnd(j * 3.1) * 512, py = rnd(j * 4.3) * 512; x.beginPath(); x.moveTo(px, py); for (let q = 0; q < 9; q++) { px += (rnd(q * 1.7 + j) - 0.5) * 70; py += (rnd(q * 2.9 + j) - 0.3) * 50; x.lineTo(px, py); } x.stroke(); }
  for (let j = 0; j < 2600; j++) { x.fillStyle = rnd(j * 1.1) < 0.5 ? 'rgba(40,36,30,0.25)' : 'rgba(210,204,190,0.25)'; x.fillRect(rnd(j * 3.3) * 512, rnd(j * 7.1) * 512, 1 + rnd(j) * 2.5, 1 + rnd(j * 2) * 2.5); }
}

const WHITE = new THREE.Color('#ffffff');
/** quads on one sheet, gathered into one mesh; each may carry a colour laid over the sheet's */
class Quads {
  private pos: number[] = []; private uv: number[] = []; private col: number[] = [];
  /** corners: bottom left, bottom right, top right, top left (as it is looked at); `r`: the sheet's u0, v0, u1, v1 */
  add(bl: THREE.Vector3, br: THREE.Vector3, tr: THREE.Vector3, tl: THREE.Vector3, r: [number, number, number, number], c: THREE.Color = WHITE): void {
    for (const p of [bl, br, tr, bl, tr, tl]) { this.pos.push(p.x, p.y, p.z); this.col.push(c.r, c.g, c.b); }
    const [u0, v0, u1, v1] = r;
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }
  mesh(tex: THREE.Texture, glow: number, extra: THREE.MeshStandardMaterialParameters = {}): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.88, side: THREE.DoubleSide, ...(glow ? { emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: glow } : {}), ...extra }));
    m.receiveShadow = true;
    return m;
  }
}
/** flat scraps lying on the ground, each its own colour, in one mesh */
class Flats {
  private pos: number[] = []; private col: number[] = [];
  /** a scrap at `c`, reaching `a` and `b` (vectors) either way from it */
  add(c: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, col: THREE.Color): void {
    const p = [c.clone().sub(a).sub(b), c.clone().add(a).sub(b), c.clone().add(a).add(b), c.clone().sub(a).add(b)];
    for (const i of [0, 2, 1, 0, 3, 2]) { this.pos.push(p[i].x, p[i].y, p[i].z); this.col.push(col.r, col.g, col.b); }
  }
  mesh(): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.receiveShadow = true;
    return m;
  }
}

type Wall = { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean };
export interface SisamauBuild { group: THREE.Group; walls: Wall[] }

const TARP = ['#e8c21a', '#1f6fd0', '#e2661a', '#2f9a4a', '#d9d4c6', '#c9282b', '#f0e04a', '#3aa3d8'];
const KEEPER: Pose[] = ['stand', 'stand_b', 'talk', 'stand_c', 'talk_b'];
/** what lies about: paper, polythene (white, black, blue, pink), foil, wrappers, card, peel */
const LIT = ['#e8e6de', '#dcd8cc', '#f1efe8', '#e8e6de', '#d8d0b8', '#cfc8b4', '#b08a5a', '#9a7a52', '#e8e6de', '#1a1a1c', '#2f6fd0', '#e86aa0', '#c8c8cc', '#e0b020', '#c8281e', '#e8781a', '#2f8a46', '#9a7a52', '#b08a5a', '#d8d0b8', '#6a8f3a', '#e89a2a', '#f1efe8'];
const DUST = new THREE.Color('#6e6557');
const FRUIT = ['#e8c21a', '#e2661a', '#c9282b', '#6a8f3a', '#f0e04a', '#8a2f5a'];

export function buildSisamau(): SisamauBuild {
  const group = new THREE.Group();
  group.name = 'sisamau_bazar';
  const walls: Wall[] = [];
  const G = new Geo(), GB = new Geo(), GC = new Geo(), GM = new Geo(), GW = new Geo();
  const goods = new Quads(), boards = new Quads(), fronts = new Quads(), floor = new Quads(), bits = new Flats();
  const bikes = new Map<string, THREE.Matrix4[]>();
  const spots: Spot[] = [];
  const decals: Record<'pothole' | 'puddle' | 'patch' | 'mud' | 'litter', [number, number, number, number, number][]> = { pothole: [], puddle: [], patch: [], mud: [], litter: [] };
  const V3 = THREE.Vector3;
  const V = (F: Frame, s: number, d: number, y: number): THREE.Vector3 => { const [x, z] = at(F, s, d); return new V3(x, y, z); };
  const ryOf = (F: Frame): number => Math.atan2(-F.u[1], F.u[0]);
  const col = (h: string): THREE.Color => new THREE.Color(h);
  const face = (fx: number, fz: number): number => Math.atan2(-fx, -fz);
  const blk = (g: Geo, F: Frame, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, c: string): void => {
    const [x, z] = at(F, (s0 + s1) / 2, (d0 + d1) / 2);
    g.box(x, (y0 + y1) / 2, z, Math.abs(s1 - s0), y1 - y0, Math.abs(d1 - d0), c, ryOf(F));
  };
  const solid = (F: Frame, s0: number, s1: number, d0: number, d1: number, h: number): void => {
    const a = Math.min(d0, d1), b = Math.max(d0, d1);
    walls.push({ ring: [at(F, s0, a), at(F, s1, a), at(F, s1, b), at(F, s0, b)], h, base: 0, camH: h, thin: false, bullet: true });
  };
  /** a sheet of cloth: `w` along the lane, `l` along `dir` (a unit vector, it may dip), its middle at `c` */
  const cloth = (c: THREE.Vector3, along: THREE.Vector3, dir: THREE.Vector3, w: number, l: number, cl: string): void => {
    const up = new V3().crossVectors(dir, along).normalize();
    GC.add(new THREE.BoxGeometry(w, 0.025, l), cl, new THREE.Matrix4().makeBasis(along, up, dir).setPosition(c));
  };
  /** a picture standing along a lane on `side` of it at `d`, as it is read from the lane's middle */
  const vq = (q: Quads, F: Frame, side: number, s0: number, s1: number, d: number, y0: number, y1: number, r: [number, number, number, number], c?: THREE.Color): void => {
    const sl = side > 0 ? s0 : s1, sr = side > 0 ? s1 : s0;
    q.add(V(F, sl, d, y0), V(F, sr, d, y0), V(F, sr, d, y1), V(F, sl, d, y1), r, c);
  };
  const cell = (i: number): [number, number, number, number] => { const cx = i % 4, cy = Math.floor(i / 4); return [cx / 4 + 0.002, 1 - (cy + 1) / 4 + 0.002, (cx + 1) / 4 - 0.002, 1 - cy / 4 - 0.002]; };
  const bcell = (i: number): [number, number, number, number] => { const cx = i % 4, cy = Math.floor(i / 4); return [cx / 4, 1 - (cy + 1) / 16, (cx + 1) / 4, 1 - cy / 16]; };
  const park = (kind: string, p: P2, ry: number): void => { let l = bikes.get(kind); if (!l) bikes.set(kind, (l = [])); l.push(new THREE.Matrix4().makeRotationY(ry).setPosition(p[0], 0, p[1])); };
  /** a wire hanging between two points */
  const wire = (a: THREE.Vector3, b: THREE.Vector3, sag: number, r = 0.011): void => {
    let p = a;
    for (let k = 1; k <= 5; k++) { const t = k / 5, q = a.clone().lerp(b, t); q.y -= sag * 4 * t * (1 - t); GW.rod(p, q, r, '#141414', 3); p = q; }
  };
  /** one scrap of rubbish on the ground at (s, d) of a frame; now and then a knotted bag */
  const strew = (F: Frame, s: number, d: number, y: number, key: number): void => {
    const [x, z] = at(F, s, d), a = rnd(key) * 6.283, k = rnd(key * 1.7 + 0.3);
    const w = k < 0.6 ? 0.025 + rnd(key * 2.1) * 0.035 : k < 0.9 ? 0.05 + rnd(key * 2.1) * 0.05 : 0.09 + rnd(key * 2.1) * 0.08, l = w * (0.5 + rnd(key * 3.3) * 1.1), sk = (rnd(key * 6.7) - 0.5) * 1.2;
    const c = col(pick(LIT, key * 5.1)).lerp(DUST, 0.3 + rnd(key * 7.7) * 0.45), tilt = (rnd(key * 4.3) - 0.5) * 0.5;
    bits.add(new V3(x, y + 0.012 + Math.abs(tilt) * w, z), new V3(Math.cos(a) * w, tilt * w, Math.sin(a) * w), new V3(-Math.sin(a) * l + Math.cos(a) * l * sk, 0, Math.cos(a) * l + Math.sin(a) * l * sk), c);
    if (k > 0.94) GC.add(new THREE.IcosahedronGeometry(0.07 + rnd(key) * 0.07, 0), c, new THREE.Matrix4().makeScale(1, 0.55, 1.25).setPosition(x, y + 0.05, z));
  };
  /** a heap of refuse on its wet stain */
  const heap = (p: P2, r: number, y: number, key: number): void => {
    const [x, z] = p;
    decals.mud.push([x, y, z, r * 3.4, rnd(key) * 6.283]);
    GC.add(new THREE.IcosahedronGeometry(r, 1), '#3b352b', new THREE.Matrix4().makeScale(1, 0.32, 0.85).setPosition(x, y, z));
    for (let k = 0; k < 24; k++) {
      const a = rnd(key + k * 1.3) * 6.283, q = Math.sqrt(rnd(key * 2 + k * 3.1)) * r * 1.1, rr = 0.06 + rnd(key + k * 5.7) * 0.11;
      GC.add(new THREE.IcosahedronGeometry(rr, 0), col(pick(LIT, key + k * 2.9)).lerp(DUST, 0.3), new THREE.Matrix4().makeScale(1.2, 0.6, 1).setPosition(x + Math.cos(a) * q, y + r * 0.3 * Math.max(0, 1 - (q / r) ** 2) + rr * 0.3, z + Math.sin(a) * q * 0.85));
    }
    for (let k = 0; k < 30; k++) strewAt(x + (rnd(key + k * 2.3) - 0.5) * r * 4, z + (rnd(key + k * 3.7) - 0.5) * r * 4, y, key + k * 0.77);
  };
  const O: Frame = { o: [0, 0], u: [1, 0], n: [0, -1] };
  const strewAt = (x: number, z: number, y: number, key: number): void => strew({ ...O, o: [x, z] }, 0, 0, y, key);
  /** a dress dummy on its stand */
  const mannequin = (p: P2, cl: string, key: number): void => {
    const [x, z] = p, T = (y: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(x, y, z), long = rnd(key * 3.1) < 0.6;
    GM.cyl(x, 0, z, 0.19, 0.035, '#4a4640', 8); GM.cyl(x, 0.03, z, 0.022, long ? 0.3 : 0.75, '#9a9a9a', 5);
    if (long) GC.add(new THREE.CylinderGeometry(0.16, 0.27 + rnd(key) * 0.1, 0.86, 8), cl, T(0.73));
    else GC.add(new THREE.CylinderGeometry(0.16, 0.2, 0.4, 8), pick(SUIT, key * 2.2), T(0.96));
    GC.add(new THREE.CylinderGeometry(0.185, 0.155, 0.4, 8), cl, T(1.36));
    GC.add(new THREE.SphereGeometry(0.2, 8, 5), cl, new THREE.Matrix4().makeScale(1.05, 0.3, 0.62).setPosition(x, 1.55, z));
    GM.cyl(x, 1.57, z, 0.042, 0.1, '#ece4d8', 6); GM.sphere(x, 1.76, z, 0.1, '#ece4d8', 1, 1.22, 1);
  };
  /** a four-wheeled handcart: heaped with cloth (0), fruit (1) or trays of trinkets (2) */
  const thela = (F: Frame, s: number, d: number, load: number, key: number): void => {
    const ax = new V3(F.u[0], 0, F.u[1]), an = new V3(-F.n[0], 0, -F.n[1]), upv = new V3(0, 1, 0);
    blk(G, F, s - 0.95, s + 0.95, d - 0.55, d + 0.55, 0.8, 0.88, '#7a5a3a');
    for (const e of [-0.57, 0.57]) blk(G, F, s - 0.95, s + 0.95, d + e - 0.03, d + e + 0.03, 0.88, 0.99, '#6a4c30');
    for (const a of [-0.62, 0.62]) {
      for (const e of [-0.64, 0.64]) GM.add(new THREE.TorusGeometry(0.34, 0.022, 4, 14), '#1e1e1e', new THREE.Matrix4().makeBasis(ax, upv, an).setPosition(V(F, s + a, d + e, 0.36)));
      GM.rod(V(F, s + a, d - 0.64, 0.36), V(F, s + a, d + 0.64, 0.36), 0.02, '#3a3a3a', 4);
      for (const e of [-0.45, 0.45]) GM.rod(V(F, s + a, d + e, 0.36), V(F, s + a, d + e, 0.8), 0.02, '#5a4630', 4);
    }
    if (load === 0) {
      for (let k = 0; k < 30; k++) { const a = s - 0.88 + rnd(k * 1.7 + key) * 1.3, e = d - 0.5 + rnd(k * 2.9 + key) * 0.62, y = 0.88 + (k % 5) * 0.065; blk(GC, F, a, a + 0.46, e, e + 0.36, y, y + 0.065, pick(BRIGHT, k * 3.7 + key)); }
    } else if (load === 1) {
      const c = pick(FRUIT, key * 3.3), c2 = pick(FRUIT, key * 5.9 + 1);
      for (let k = 0; k < 70; k++) { const [x, z] = at(F, s - 0.85 + rnd(k * 1.3 + key) * 1.7, d - 0.48 + rnd(k * 2.1 + key) * 0.96); GC.add(new THREE.IcosahedronGeometry(0.055, 0), k % 2 ? c : c2, new THREE.Matrix4().makeTranslation(x, 0.93 + (k % 3) * 0.06, z)); }
    } else {
      for (let k = 0; k < 12; k++) { const a = s - 0.9 + (k % 4) * 0.45, e = d - 0.5 + Math.floor(k / 4) * 0.34; blk(GC, F, a, a + 0.41, e, e + 0.3, 0.88, 0.95 + rnd(k + key) * 0.05, pick(BRIGHT, k * 2.3 + key)); }
    }
    solid(F, s - 1, s + 1, d - 0.66, d + 0.66, 1.1);
  };
  /** a rail of garments on hangers */
  const rack = (F: Frame, s: number, d: number, key: number): void => {
    GM.rod(V(F, s - 1, d, 1.62), V(F, s + 1, d, 1.62), 0.018, '#a0a0a0', 4);
    for (const a of [-1, 1]) { GM.rod(V(F, s + a, d, 0), V(F, s + a, d, 1.62), 0.018, '#a0a0a0', 4); GM.rod(V(F, s + a, d - 0.3, 0.02), V(F, s + a, d + 0.3, 0.02), 0.018, '#a0a0a0', 4); }
    for (let t = -0.92; t < 0.95; t += 0.08) { const l = 0.7 + rnd(t * 9.1 + key) * 0.35; blk(GC, F, s + t - 0.025, s + t + 0.025, d - 0.21, d + 0.21, 1.58 - l, 1.58, pick(BRIGHT, t * 31.3 + key)); }
    solid(F, s - 1, s + 1, d - 0.3, d + 0.3, 1.6);
  };
  const cartons = (F: Frame, s: number, d: number, key: number): void => {
    for (let k = 0, y = 0; k < 2 + Math.floor(rnd(key) * 3); k++) { const w = 0.4 + rnd(key + k) * 0.14, h = 0.26 + rnd(key * 2 + k) * 0.14, o = (rnd(key * 3 + k) - 0.5) * 0.08; blk(GC, F, s - w / 2 + o, s + w / 2 + o, d - 0.2, d + 0.2, y, y + h, pick(['#a8814f', '#b58c58', '#96703f'], key + k)); y += h; }
  };
  let nth = 0;

  /** a shop in a row, from s0 to s1: `e` below is the depth in from its front */
  const shop = (R: Row, s0: number, s1: number): void => {
    const { F, side, hf, dep, big } = R;
    const i = nth++, kind = Math.floor(rnd(i * 5.13 + 0.7) * KINDS) % KINDS, seed = rnd(i * 2.71 + 3.3), w = s1 - s0, sc = (s0 + s1) / 2;
    const h1 = big ? 3.55 : H1, op = big ? 3.4 : OPEN, pl = big ? 0.36 : PLINTH, lb = h1 - 0.58, FH = 3.05;
    const D = (e: number): number => side * (hf + e);
    const along = new V3(F.u[0], 0, F.u[1]), out = new V3(-side * F.n[0], 0, -side * F.n[1]);
    const floors = big ? 1 + Math.floor(rnd(i * 1.9 + 0.3) * 2.7) : seed < 0.8 ? (rnd(i * 4.7) < 0.42 ? 2 : 1) : 0;
    const H = floors ? h1 + floors * FH + 0.45 : h1 + 0.35;
    const wallCol = pick(PLASTER, i * 3.3 + 1.1), tint = col(wallCol), brick = rnd(i * 7.3 + 0.9) < 0.17;
    const shut = rnd(i * 8.8 + 0.2) < (big ? 0.1 : 0.07);
    // the plinth and its step, the partitions, the store behind the back wall, the lintel over the opening
    blk(G, F, s0, s1, D(0), D(dep), 0, pl, '#a39d92');
    if (big) blk(G, F, s0 + 0.2, s1 - 0.2, D(-0.34), D(0), 0, pl * 0.5, '#9a948a');
    blk(G, F, s0, s0 + 0.16, D(0.05), D(op), pl, h1, '#d8d1c2');
    blk(G, F, s1 - 0.16, s1, D(0.05), D(op), pl, h1, '#d8d1c2');
    blk(G, F, s0, s1, D(op), D(dep), pl, h1, '#cfc7b6');
    blk(G, F, s0, s1, D(0), D(op), lb, h1, '#c9c1b0');
    // the floors over it (or a parapet on a shop of one floor): the body, and a picture of each bay of its front
    blk(brick ? GB : G, F, s0 + 0.02, s1 - 0.02, D(0.04), D(dep), h1, H, brick ? '#b07a60' : wallCol);
    blk(G, F, s0, s1, D(-0.1), D(0.2), h1, h1 + 0.14, '#b5ab98');
    const bays = Math.max(1, Math.round(w / 4.1));
    for (let f = 0; f < floors; f++) {
      const y0 = h1 + f * FH + (f ? 0 : 0.14), y1 = h1 + (f + 1) * FH;
      for (let b = 0; b < bays; b++) {
        const a = s0 + 0.02 + (w - 0.04) * b / bays, c = s0 + 0.02 + (w - 0.04) * (b + 1) / bays, key = i * 6.1 + f * 2.3 + b * 4.7;
        const t = brick ? 4 : [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 0, 1, 9, 5][Math.floor(rnd(key) * 15) % 15];
        vq(fronts, F, side, a, c, D(0.02), y0, y1, cell(t), brick ? WHITE : tint);
        if (rnd(key + 1.7) < (big ? 0.36 : 0.2)) {                  // a balcony: its slab, its rail, the washing on it
          const ya = h1 + f * FH + 0.3, a1 = a + 0.25, c1 = c - 0.25;
          blk(G, F, a1, c1, D(-0.85), D(0.04), ya - 0.12, ya, '#bdb4a2');
          for (const yy of [ya + 0.08, ya + 0.95]) { GM.rod(V(F, a1, D(-0.82), yy), V(F, c1, D(-0.82), yy), 0.018, '#2e2e30', 4); for (const e of [a1, c1]) GM.rod(V(F, e, D(-0.82), yy), V(F, e, D(0.02), yy), 0.018, '#2e2e30', 4); }
          for (let e = a1; e <= c1 + 0.01; e += (c1 - a1) / Math.max(2, Math.round((c1 - a1) / 0.34))) GM.rod(V(F, e, D(-0.82), ya), V(F, e, D(-0.82), ya + 0.95), 0.011, '#2e2e30', 3);
          if (rnd(key + 2.9) < 0.55) for (let e = a1 + 0.3; e < c1 - 0.3; e += 0.42) { const l = 0.35 + rnd(e * 3.1 + key) * 0.4; cloth(V(F, e, D(-0.86), ya + 0.95 - l / 2), along, new V3(0, -1, 0), 0.34, l, pick(BRIGHT, e * 5.3 + key)); }
        } else if (rnd(key + 3.1) < 0.5) blk(G, F, (a + c) / 2 - 1.1, (a + c) / 2 + 1.1, D(-0.5), D(0.04), y0 + FH * 0.76, y0 + FH * 0.76 + 0.07, '#c4bcaa');
        if (rnd(key + 5.3) < 0.13) blk(GM, F, c - 1.15, c - 0.35, D(-0.34), D(0.02), y0 + 0.4, y0 + 0.95, '#d4d4d0');     // an AC's box
      }
    }
    if (floors) {
      blk(G, F, s0, s1, D(-0.07), D(0.12), H - 0.12, H, '#aaa191');
      if (rnd(i * 3.7 + 5) < 0.5) { const [x, z] = at(F, s0 + w * (0.3 + rnd(i * 2.1) * 0.4), D(dep * 0.6)); GM.cyl(x, H, z, 0.5, 0.3, '#8a857a', 6); GM.cyl(x, H + 0.3, z, 0.56, 1.05, '#15171a', 10, 0.5); GM.cyl(x, H + 1.35, z, 0.2, 0.08, '#15171a', 8); }
      if (big && rnd(i * 6.3 + 2) < 0.3) {                          // a hoarding on the roof, on its frame
        const hw = Math.min(w - 0.6, 5), hh = hw * 0.25, y = H + 0.6;
        vq(boards, F, side, sc - hw / 2, sc + hw / 2, D(0.1), y, y + hh, bcell((kind + 8 * (i % 7)) % (BOARDS - 1)));
        for (const e of [-hw / 2 + 0.2, 0, hw / 2 - 0.2]) { GM.rod(V(F, sc + e, D(0.14), H), V(F, sc + e, D(0.14), y + hh), 0.03, '#4a4a48', 4); GM.rod(V(F, sc + e, D(1.2), H), V(F, sc + e, D(0.14), y + hh * 0.7), 0.02, '#4a4a48', 4); }
      }
    }
    solid(F, s0, s1, D(0), D(dep), H);
    // the board over the opening; on a house a second, bigger, up the front; a sign standing out from the wall
    const b = (kind + KINDS * (Math.floor(rnd(i * 9.1) * (BOARDS / KINDS)) % (BOARDS / KINDS))) % (BOARDS - 1);
    const bh = Math.min(big ? 1.25 : 0.95, w * 0.26);
    vq(boards, F, side, s0, s1, D(-0.12), h1 - 0.3, h1 - 0.3 + bh, bcell(b));
    if (big && floors > 1 && rnd(i * 2.9 + 4) < 0.5) { const hw = w - 0.8, hh = Math.min(1.5, hw * 0.25); vq(boards, F, side, sc - hw / 2, sc + hw / 2, D(-0.18), h1 + FH + 0.2, h1 + FH + 0.2 + hh, bcell((b + 13) % (BOARDS - 1))); }
    if (floors && rnd(i * 5.7 + 1) < 0.3) { const y = h1 + 0.9 + rnd(i) * 0.8, e = s0 + 0.2; boards.add(V(F, e, D(-1.55), y), V(F, e, D(-0.15), y), V(F, e, D(-0.15), y + 0.42), V(F, e, D(-1.55), y + 0.42), bcell((b + 5) % (BOARDS - 1))); GM.rod(V(F, e, D(-1.6), y + 0.44), V(F, e, D(0), y + 0.44), 0.015, '#3a3a3a', 4); }
    if (rnd(i * 6.7 + 2) < 0.72) {                                  // the awning: cloth, or on a house sometimes a sheet of tin
      const dip = 0.22 + rnd(i * 1.3) * 0.2, reach = (big ? 1.2 : 0.75) + rnd(i * 8.3) * (big ? 0.6 : 0.3);
      const dir = out.clone().multiplyScalar(Math.cos(dip)).add(new V3(0, -Math.sin(dip), 0));
      cloth(V(F, sc, D(-0.14), h1 - 0.36).addScaledVector(dir, reach / 2), along, dir, w - 0.1, reach, big && rnd(i * 4.1) < 0.35 ? '#8d9296' : pick(TARP, i * 2.9 + 0.3));
    }
    if (shut) { vq(fronts, F, side, s0 + 0.16, s1 - 0.16, D(0.07), pl, lb, cell(13)); if (rnd(i * 3.3) < 0.6) cartons(F, s0 + 0.5, D(-0.25), i); return; }
    // the goods: up the back wall, and on the table sloping up from the front
    vq(goods, F, side, s0 + 0.14, s1 - 0.14, D(op - 0.02), pl + 0.25, lb, cell(kind));
    const t0 = 0.12, t1 = 1.15, ty0 = pl + 0.6, ty1 = pl + 0.98;
    goods.add(V(F, side > 0 ? s0 + 0.3 : s1 - 0.3, D(t0), ty0), V(F, side > 0 ? s1 - 0.3 : s0 + 0.3, D(t0), ty0), V(F, side > 0 ? s1 - 0.3 : s0 + 0.3, D(t1), ty1), V(F, side > 0 ? s0 + 0.3 : s1 - 0.3, D(t1), ty1), cell(8 + kind));
    blk(G, F, s0 + 0.3, s1 - 0.3, D(t0), D(t0 + 0.05), pl, ty0, '#7d6a50');
    blk(G, F, s0 + 0.3, s1 - 0.3, D(t1 - 0.05), D(t1), pl, ty1, '#7d6a50');
    // things hung along the opening's top: garments at a cloth shop, strings of bangles and bags at the others
    const hang = kind === 2 || kind === 5 || kind === 7 ? 0.95 : 0.4;
    for (let s = s0 + 0.4; s < s1 - 0.35 && (!big || hang > 0.5); s += kind === 5 ? 0.7 : 0.5) {
      const l = hang * (0.7 + rnd(s * 3.3 + i) * 0.5);
      cloth(V(F, s, D(-0.08 - rnd(s + i) * 0.1), lb - 0.02 - l / 2), along, new V3(0, -1, 0), kind === 5 ? 0.55 : 0.36, l, pick(kind === 5 ? RICH : BRIGHT, s * 7.7 + i));
    }
    { const [x, z] = at(F, sc, D(0.5)); GM.sphere(x, lb - 0.1, z, 0.07, '#fff3c4'); }
    // the keeper behind his table; somebody looking at the goods
    { const [x, z] = at(F, s0 + w * (0.35 + seed * 0.3), D(1.75)); spots.push({ x, y: pl, z, ry: face(out.x, out.z), pose: KEEPER[i % KEEPER.length], n: i * 3 + 1 }); }
    if (rnd(i * 7.9 + 1) < (big ? 0.6 : 0.42)) { const [x, z] = at(F, s0 + w * (0.3 + rnd(i) * 0.4), D(big ? -0.6 : -0.32)); spots.push({ x, y: 0, z, ry: face(-out.x, -out.z), pose: rnd(i * 2.2) < 0.5 ? 'stand' : 'talk', n: i * 5 + 2, kind: rnd(i * 3.9) < 0.7 ? 'aunty' : 'girl' }); }
    if (!big) { if (rnd(i * 9.7 + 3) < 0.28) cartons(F, s1 - 0.45, D(-0.24), i * 1.3); return; }
    // before a house on P Road: dummies in a row; then motorcycles nose in, a handcart, or a rail of garments
    if (rallyClear && s1 > rallyClear[0] && s0 < rallyClear[1]) return;
    const what = rnd(i * 4.9 + 1.3);
    if (kind === 2 || kind === 5 || kind === 7 || what < 0.25) {
      const n = Math.min(Math.floor((w - 1) / 0.62), 2 + Math.floor(rnd(i * 2.3) * 4));
      for (let m = 0; m < n; m++) mannequin(at(F, s0 + 0.55 + m * 0.62, D(-0.58)), pick(kind === 5 ? RICH : BRIGHT, i * 3.1 + m * 1.7), i + m * 0.37);
      solid(F, s0 + 0.3, s0 + 0.8 + (n - 1) * 0.62, D(-0.85), D(-0.3), 1.8);
    }
    if (what > 0.58) {
      const n = Math.min(Math.floor((w - 0.8) / 0.8), 3 + Math.floor(rnd(i * 3.9) * 3)), a0 = s1 - 0.5 - n * 0.8;
      for (let m = 0; m < n; m++) park(rnd(i + m * 2.3) < 0.55 ? 'scooter' : rnd(i * 3 + m) < 0.85 ? 'pulsar' : 'cycle', at(F, a0 + 0.4 + m * 0.8, D(-1.75 - rnd(m + i) * 0.15)), Math.atan2(side * F.n[0], side * F.n[1]) + (rnd(i * 5 + m) - 0.5) * 0.5);
      solid(F, a0, s1 - 0.5, D(-2.6), D(-0.95), 1.0);
    } else if (what > 0.36) thela(F, s1 - 1.5, D(-1.75), Math.floor(rnd(i * 6.1) * 3) % 3, i);
    else if (what > 0.2) rack(F, s1 - 1.5, D(-1.45), i);
    if (rnd(i * 7.1 + 6) < 0.35) cartons(F, s0 + 0.4, D(-0.3), i * 2.1);
  };
  /** a gap in a lane's row: a blank wall at its back, pasted with bills; scooters or a handcart standing in it, refuse */
  const gap = (F: Frame, side: number, s0: number, s1: number): void => {
    const i = nth++, D = (e: number): number => side * (HALF + e), h = 2.9 + rnd(i) * 1.5;
    blk(GB, F, s0, s1, D(2.9), D(DEP), 0, h, '#b07a60');
    vq(fronts, F, side, s0, s1, D(2.88), 0, Math.min(h, 3.1), cell(rnd(i * 2.7) < 0.6 ? 14 : 15));
    solid(F, s0, s1, D(2.9), D(DEP), 3);
    floor.add(V(F, s0, D(-0.02), 0.07), V(F, s1, D(-0.02), 0.07), V(F, s1, D(2.9), 0.07), V(F, s0, D(2.9), 0.07), [s0 / 3, 0.2, s1 / 3, 1.17]);
    if (rnd(i * 3.1) < 0.6) {
      for (let s = s0 + 0.55; s < s1 - 0.4; s += 0.85) park(rnd(s * 2.3 + i) < 0.65 ? 'scooter' : 'pulsar', at(F, s, D(1.25 + rnd(s) * 0.3)), Math.atan2(side * F.n[0], side * F.n[1]) + (rnd(s * 5) - 0.5) * 0.3);
      solid(F, s0 + 0.2, s1 - 0.2, D(0.35), D(2.3), 1.0);
    } else { thela(F, (s0 + s1) / 2, D(1.1), 0, i); heap(at(F, s0 + 0.6, D(2.3)), 0.5, 0.06, i * 1.9); }
    if (rnd(i * 5.9) < 0.5) heap(at(F, s1 - 0.5, D(2.4)), 0.4 + rnd(i) * 0.25, 0.06, i * 2.7);
  };

  // ---- the lanes: their rows, their floor and drain, what is tied and strung overhead, what lies about
  LANES.forEach((L, li) => {
    const R: Row = { F: L.F, side: 1, hf: HALF, dep: DEP, big: false };
    for (const [side, s0, s1] of L.rows) {
      for (let s = s0, k = 0; s < s1 - 1.6; k++) {
        const left = s1 - s;
        let w = 3.0 + rnd(s * 1.91 + side * 3 + L.F.o[0]) * 1.5;
        if (left - w < 2.6) w = left;
        if (k % 8 === 5 && left > 9) { w = 3.2; gap(L.F, side, s, s + w); } else shop({ ...R, side }, s, s + w);
        s += w;
      }
    }
    const a = L === L1 ? 2.9 : L === L2 ? CH_S - HALF : 4.4, b = L === L1 ? CH_S + HALF : L === L2 ? L2_S1 - 3 : 57.6, fy = 0.075 + li * 0.006, gy = 0.1;
    floor.add(V(L.F, a, -HALF - 0.04, fy), V(L.F, b, -HALF - 0.04, fy), V(L.F, b, HALF + 0.04, fy), V(L.F, a, HALF + 0.04, fy), [a / 3, li * 0.37, b / 3, li * 0.37 + (HALF * 2 + 0.08) / 3]);
    // the drain down one side: slabs over it, here and there one gone and the black water showing
    for (let s = a + 0.6; s < b - 1.2; s += 1.06) {
      const p = at(L.F, s + 0.5, -(HALF - 0.24));
      if (!strip(p[0], p[1], -0.2) && L !== CH) continue;
      if (rnd(s * 3.7 + li) < 0.7) blk(G, L.F, s, s + 1.0 - rnd(s) * 0.06, -(HALF - 0.07), -(HALF - 0.42), fy, fy + 0.04 + rnd(s * 2.1) * 0.02, pick(['#8a857a', '#7d786e', '#96907f'], s));
      else bits.add(V(L.F, s + 0.5, -(HALF - 0.24), gy), new V3(L.F.u[0] * 0.5, 0, L.F.u[1] * 0.5), new V3(L.F.n[0] * 0.15, 0, L.F.n[1] * 0.15), col('#12100c'));
    }
    for (let s = a + 1; s < b - 1; s += 1) {
      const k = s * 1.31 + li * 17, dd = (e: number): number => (rnd(k * e) - 0.5) * 2 * (HALF - 0.5), P = (e: number): [number, number] => at(L.F, s + rnd(k + e), dd(e));
      if (rnd(k) < 0.14) { const [x, z] = P(2.1); decals.patch.push([x, gy, z, 0.5 + rnd(k * 3) * 0.7, rnd(k * 5) * 6.283]); }
      if (rnd(k + 1) < 0.1) { const [x, z] = P(3.3); decals.pothole.push([x, gy, z, 0.55 + rnd(k * 7) * 0.6, rnd(k * 2) * 6.283]); }
      if (rnd(k + 2) < 0.07) { const [x, z] = at(L.F, s, -(HALF - 0.7)); decals.puddle.push([x, gy, z, 0.7 + rnd(k * 4) * 0.7, rnd(k * 6) * 6.283]); }
      for (const e of [-1, 1]) if (rnd(k + e * 3) < 0.5) { const [x, z] = at(L.F, s + rnd(k * e), e * (HALF - 0.35)); decals.mud.push([x, gy, z, 0.8 + rnd(k * 8 + e) * 0.8, rnd(k * 9) * 6.283]); }
      if (rnd(k + 4) < 0.4) { const [x, z] = P(5.7); decals.litter.push([x, gy, z, 0.9 + rnd(k * 2.2) * 0.8, rnd(k * 3.4) * 6.283]); }
      for (let j = 0; j < 22; j++) { const e = rnd(k * 2.3 + j * 7.1); strew(L.F, s + rnd(k + j * 3.3), (rnd(k * 4.1 + j) < 0.5 ? -1 : 1) * HALF * (1 - e * e * 0.95), gy, k + j * 0.618); }
      // loose bricks and broken concrete along the foot of the fronts
      if (rnd(k + 6) < 0.16) for (let j = 0; j < 4; j++) { const [x, z] = at(L.F, s + rnd(k + j) * 0.6, (rnd(k * 6.1) < 0.5 ? -1 : 1) * (HALF - 0.25 - rnd(j + k) * 0.3)); G.add(new THREE.BoxGeometry(0.2, 0.07, 0.1), pick(['#9a5238', '#8a857a', '#84412e'], j + k), new THREE.Matrix4().makeRotationY(rnd(j * 3 + k) * 3).setPosition(x, gy + 0.03, z)); }
    }
    // the sheets tied across the lane from roof to roof
    const along = new V3(L.F.u[0], 0, L.F.u[1]);
    for (let s = L.from + 7; s < L.len - 6; s += 5.5 + rnd(s * 1.7 + L.F.o[1]) * 4.5) {
      const p1 = at(L.F, s, HALF + 2), p2 = at(L.F, s, -HALF - 2), q = inF(K, p1[0], p1[1]);
      if (!strip(p1[0], p1[1], 0) || !strip(p2[0], p2[1], 0) || (L === CH && q[1] < 12) || rnd(s * 3.9 + L.len) < 0.22) continue;
      const roll = (rnd(s * 2.3) - 0.5) * 0.24, len = 2.8 + rnd(s * 4.1) * 2.6, y = 4.25 + rnd(s * 5.3) * 0.7;
      const dir = new V3(L.F.n[0] * Math.cos(roll), Math.sin(roll), L.F.n[1] * Math.cos(roll));
      cloth(V(L.F, s, 0, y), along, dir, len, HALF * 2 + 1.1, pick(TARP, s * 1.37 + L.len));
      for (const e of [-1, 1]) for (const c of [-len / 2, len / 2]) GM.rod(V(L.F, s + c, e * (HALF + 0.55), y + e * Math.sin(roll) * (HALF + 0.55)), V(L.F, s + c, e * (HALF + 0.9), y + 0.5), 0.008, '#d8d2c2', 3);
    }
    // the wires: a bundle along each row of fronts, sagging from bracket to bracket, and now and then one across
    for (let s = a + 2; s < b - 8; s += 7.5) {
      for (const e of [-1, 1]) for (let j = 0; j < 3; j++) wire(V(L.F, s, e * (HALF - 0.05), 3.55 + j * 0.09), V(L.F, s + 7.5, e * (HALF - 0.05), 3.55 + j * 0.09), 0.12 + rnd(s * 3.1 + j + e) * 0.3);
      if (rnd(s * 2.9 + li) < 0.7) wire(V(L.F, s + 2, -(HALF - 0.05), 3.6), V(L.F, s + 2 + rnd(s) * 4, HALF - 0.05, 3.7 + rnd(s * 2) * 1.4), 0.15 + rnd(s * 4) * 0.25);
    }
  });
  // the bazaar's name over the lanes' two mouths, on a strip of cloth between two bamboos
  for (const [L, s, look] of [[L1, 4.2, -1], [L2, 179.0, 1]] as [Lane, number, number][]) {
    for (const e of [-1, 1]) { const [x, z] = at(L.F, s, e * (HALF - 0.08)); GM.cyl(x, 0, z, 0.05, 5.0, '#b89a5a', 6); }
    // (read from outside: coming in along +u at the first mouth, along -u at the far one)
    const l = look < 0 ? 1 : -1, d = HALF - 0.1, sb = s + look * 0.06;
    boards.add(V(L.F, sb, l * d, 4.0), V(L.F, sb, -l * d, 4.0), V(L.F, sb, -l * d, 4.82), V(L.F, sb, l * d, 4.82), bcell(BOARDS - 1));
  }

  // ---- P Road: the houses down both sides
  for (const [side, s0, s1] of PROWS) {
    for (let s = s0; s < s1 - 2; ) {
      const left = s1 - s;
      let w = 4.2 + rnd(s * 2.37 + side * 5) * 3.4;
      if (left - w < 3.6) w = left;
      shop({ F: PR, side, hf: PHALF, dep: PDEP, big: true }, s, s + w);
      s += w;
    }
  }
  // the patri market on the west side: a brick wall and blue tin behind, houses' blank backs over it, the stalls in front
  {
    const D = (e: number): number => -(PHALF + e), along = new V3(PR.u[0], 0, PR.u[1]), out = new V3(PR.n[0], 0, PR.n[1]);
    blk(GB, PR, PATRI_S0, PATRI_S1, D(3.3), D(3.62), 0, 3.3, '#b07a60');
    solid(PR, PATRI_S0, PATRI_S1, D(3.3), D(3.62), 3.3);
    for (let s = PATRI_S0; s < PATRI_S1 - 2.3; s += 2.4) vq(fronts, PR, -1, s, s + 2.4, D(3.27), 0.05, rnd(s * 3.3) < 0.75 ? 2.7 : 3.2, cell(rnd(s * 3.3) < 0.75 ? 12 : rnd(s) < 0.5 ? 14 : 15));
    for (let s = PATRI_S0, k = 0; s < PATRI_S1 - 4; k++) {
      const w = 7 + rnd(k * 3.3 + 0.5) * 5, e = Math.min(s + w, PATRI_S1), h = 6.5 + rnd(k * 2.1) * 5, c = pick(PLASTER, k * 2.7 + 5);
      blk(G, PR, s + 0.1, e - 0.1, D(4.3), D(PDEP), 0, h, c);
      for (let y = 3.4; y + 3 <= h; y += 3.05) for (let a = s + 0.1; a < e - 2.2; a += 4.1) vq(fronts, PR, -1, a, Math.min(a + 4.1, e - 0.1), D(4.28), y, y + 3.05, cell([8, 5, 6, 0, 8, 9][Math.floor(rnd(a * 1.9 + y) * 6) % 6]), col(c));
      solid(PR, s + 0.1, e - 0.1, D(4.3), D(PDEP), h);
      s = e;
    }
    for (let s = PATRI_S0 + 0.3, k = 0; s < PATRI_S1 - 3; s += 3.05, k++) {
      const key = k * 4.7 + 9;
      blk(G, PR, s + 0.3, s + 2.6, D(0.5), D(1.6), 0.7, 0.78, '#7a5a3a');
      cloth(V(PR, s + 1.45, D(0.48), 0.42), along, new V3(0, -1, 0), 2.3, 0.7, pick(TARP, key));
      for (const a of [0.4, 2.5]) for (const e of [0.6, 1.5]) { const [x, z] = at(PR, s + a, D(e)); GM.cyl(x, 0, z, 0.03, 0.7, '#5a4630', 5); }
      for (let j = 0; j < 34; j++) { const a = s + 0.34 + rnd(j * 1.7 + key) * 1.8, e = 0.52 + rnd(j * 2.9 + key) * 0.7, y = 0.78 + (j % 6) * 0.06; blk(GC, PR, a, a + 0.44, D(e), D(e + 0.34), y, y + 0.06, pick(k % 3 === 1 ? RICH : BRIGHT, j * 3.7 + key)); }
      for (const a of [0.12, 2.86]) for (const e of [0.25, 2.7]) { const [x, z] = at(PR, s + a, D(e)); GM.cyl(x, 0, z, 0.035, 2.55, '#b89a5a', 6); }
      const dip = 0.12, dir = out.clone().multiplyScalar(Math.cos(dip)).add(new V3(0, -Math.sin(dip), 0));
      cloth(V(PR, s + 1.5, D(1.3), 2.5), along, dir, 3.0, 3.1, pick(TARP, key * 1.9 + 2));
      GM.rod(V(PR, s + 0.12, D(0.25), 2.3), V(PR, s + 2.86, D(0.25), 2.3), 0.02, '#b89a5a', 4);
      if (k % 2 === 0) for (let a = s + 0.35; a < s + 2.7; a += 0.4) { const l = 0.6 + rnd(a * 3.3 + key) * 0.5; cloth(V(PR, a, D(0.25), 2.28 - l / 2), along, new V3(0, -1, 0), 0.36, l, pick(BRIGHT, a * 7.7 + key)); }
      { const [x, z] = at(PR, s + 1.2 + rnd(key) * 0.6, D(2.15)); spots.push({ x, y: 0, z, ry: face(out.x, out.z), pose: KEEPER[k % KEEPER.length], n: k * 7 + 3, kind: 'uncle' }); }
      if (rnd(key * 1.3) < 0.75) { const [x, z] = at(PR, s + 0.8 + rnd(key * 2) * 1.2, D(-0.15)); spots.push({ x, y: 0, z, ry: face(-out.x, -out.z), pose: rnd(key) < 0.5 ? 'stand_b' : 'talk', n: k * 11 + 5, kind: rnd(key * 3.1) < 0.75 ? 'aunty' : 'girl' }); }
      solid(PR, s + 0.3, s + 2.6, D(0.5), D(1.6), 1.0);
    }
  }
  // the poles and their wires: pole to pole down the road, and from each a spray to the fronts on both sides
  {
    const tops: THREE.Vector3[] = [];
    for (let s = 9, k = 0; s < 180; s += 21, k++) {
      const sd = k % 2 ? 1 : -1, [x, z] = at(PR, s, sd * (PHALF - 0.5));
      GM.cyl(x, 0, z, 0.15, 8.6, '#9d998f', 7, 0.1);
      blk(GM, PR, s - 0.05, s + 0.05, sd * (PHALF - 0.5) - 0.8, sd * (PHALF - 0.5) + 0.8, 8.0, 8.1, '#6a665e');
      blk(GM, PR, s - 0.05, s + 0.05, sd * (PHALF - 0.5) - 0.6, sd * (PHALF - 0.5) + 0.6, 7.2, 7.28, '#6a665e');
      blk(GM, PR, s - 0.2, s + 0.2, sd * (PHALF - 0.62) - 0.12, sd * (PHALF - 0.62) + 0.12, 1.6, 2.2, '#77808a');
      if (k % 3 === 1) blk(GM, PR, s - 0.45, s + 0.45, sd * (PHALF - 0.5) - 0.35, sd * (PHALF - 0.5) + 0.35, 5.2, 6.3, '#5f6a70');
      GW.sphere(x, 7.6, z, 0.3, '#141414', 1, 0.8, 1);
      solid(PR, s - 0.2, s + 0.2, sd * (PHALF - 0.5) - 0.2, sd * (PHALF - 0.5) + 0.2, 8.6);
      tops.push(new V3(x, 8.05, z));
      for (let j = 0; j < 9; j++) { const e = j % 2 ? 1 : -1; wire(new V3(x, 7.4 + rnd(j + k) * 0.6, z), V(PR, s + (rnd(j * 3.1 + k) - 0.5) * 22, e * (PHALF + 0.02), 3.9 + rnd(j * 2.3 + k) * 5), 0.3 + rnd(j * 5.1 + k) * 0.9, 0.009); }
    }
    for (let k = 1; k < tops.length; k++) for (let j = 0; j < 8; j++) { const o = new V3(PR.n[0], 0, PR.n[1]).multiplyScalar((j % 4 - 1.5) * 0.36); o.y = -Math.floor(j / 4) * 0.82 - rnd(j + k) * 0.1; wire(tops[k - 1].clone().add(o), tops[k].clone().add(o), 0.35 + rnd(j * 2.7 + k) * 0.8, j < 4 ? 0.011 : 0.016); }
  }
  // banners across the road, the bazaar's name at its two ends
  for (const [s, b, look] of [[7.5, BOARDS - 1, -1], [38, 9, -1], [82, 26, 1], [128, 43, -1], [177.5, BOARDS - 1, 1]] as const) {
    const l = look < 0 ? 1 : -1, y = 6.3 + rnd(s) * 0.5;
    boards.add(V(PR, s, l * 2.6, y), V(PR, s, -l * 2.6, y), V(PR, s, -l * 2.6, y + 1.3), V(PR, s, l * 2.6, y + 1.3), bcell(b));
    for (const e of [-1, 1]) for (const yy of [y, y + 1.3]) GW.rod(V(PR, s, e * 2.6, yy), V(PR, s, e * (PHALF + 0.05), yy + 0.5), 0.008, '#d8d2c2', 3);
  }
  // what the road is like: patched, holed, wet, the dust and the rubbish thickest along the fronts; heaps at the corners
  for (let s = P_S0; s < P_S1; s += 1) {
    const k = s * 2.17 + 71, P = (e: number, wd = 4.2): [number, number] => at(PR, s + rnd(k + e), (rnd(k * e) - 0.5) * 2 * wd);
    if (rnd(k) < 0.2) { const [x, z] = P(2.1); decals.patch.push([x, 0.07, z, 0.7 + rnd(k * 3) * 1.1, rnd(k * 5) * 6.283]); }
    if (rnd(k + 1) < 0.16) { const [x, z] = P(3.3); decals.pothole.push([x, 0.07, z, 0.7 + rnd(k * 7) * 0.9, rnd(k * 2) * 6.283]); }
    if (rnd(k + 2) < 0.09) { const [x, z] = P(4.7, 4.6); decals.puddle.push([x, 0.07, z, 0.9 + rnd(k * 4) * 1.1, rnd(k * 6) * 6.283]); }
    for (const e of [-1, 1]) {
      if (e < 0 && s > PATRI_S0 ? rnd(k + e) < 0.9 : rnd(k + e) < 0.75) { const [x, z] = at(PR, s + rnd(k * e), e * (PHALF - 0.5 - rnd(k + e * 2) * 1.2)); decals.mud.push([x, 0.07, z, 1.1 + rnd(k * 8 + e) * 1.3, rnd(k * 9) * 6.283]); }
      if (rnd(k + e * 5) < 0.5) { const [x, z] = at(PR, s + rnd(k * e * 2), e * (PHALF - 0.6 - rnd(k + e * 4) * 1.6)); decals.litter.push([x, 0.07, z, 1 + rnd(k * 2.2 + e) * 1.1, rnd(k * 3.4) * 6.283]); }
    }
    for (let j = 0; j < 34; j++) { const e = rnd(k * 2.3 + j * 7.1); strew(PR, s + rnd(k + j * 3.3), (rnd(k * 4.1 + j) < 0.5 ? -1 : 1) * (PHALF - 0.05) * (1 - e * e * 0.9), 0.055, k + j * 0.618); }
  }
  for (const [s, d] of [[5.5, PHALF - 0.9], [90, PHALF - 0.7], [100.6, PHALF - 0.8], [106, -PHALF - 1.5], [141, -PHALF + 0.2], [179, PHALF - 0.9], [60, -PHALF + 0.5]] as const) heap(at(PR, s, d), 0.55 + rnd(s) * 0.3, 0.05, s);
  // people about on the road: before the fronts, in twos and threes
  for (let s = 6; s < 180; s += 2.4) for (const sd of [-1, 1]) {
    const key = s * 3.1 + sd * 1.7;
    if (rnd(key) > 0.5 || (sd < 0 && s > PATRI_S0 - 2)) continue;
    const n = 1 + Math.floor(rnd(key * 2.9) * 2.4), d0 = PHALF - 2.9 - rnd(key * 2.3) * 0.5;
    for (let j = 0; j < n; j++) {
      const [x, z] = at(PR, s + j * 0.55 + rnd(key + j) * 0.3, sd * (d0 + rnd(key * 3 + j) * 0.5));
      spots.push({ x, y: 0, z, ry: n > 1 && j ? face(-PR.u[0], -PR.u[1]) + (rnd(key + j) - 0.5) : face(sd * PR.n[0], sd * PR.n[1]) + (rnd(key * 5 + j) - 0.5) * 1.4, pose: ONLOOKER[Math.floor(rnd(key * 7 + j) * ONLOOKER.length) % ONLOOKER.length], n: Math.floor(key * 13 + j * 7) });
    }
  }

  // ---- built
  const goodsTex = sheet(2048, 2048, (x) => { for (let k = 0; k < KINDS; k++) { x.save(); x.translate((k % 4) * 512, Math.floor(k / 4) * 512); wallArt(x, k); x.restore(); x.save(); x.translate((k % 4) * 512, (2 + Math.floor(k / 4)) * 512); tableArt(x, k); x.restore(); } });
  const boardTex = sheet(2048, 2048, (x) => {
    for (let i = 0; i < BOARDS; i++) {
      x.save(); x.translate((i % 4) * 512, Math.floor(i / 4) * 128);
      if (i === BOARDS - 1) {
        x.fillStyle = '#c4161c'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#ffd34a'; x.fillRect(0, 0, 512, 8); x.fillRect(0, 120, 512, 8);
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.font = `bold 70px ${DEVA}`; x.fillText('सीसामऊ बाज़ार', 256, 66, 490);
      } else boardArt(x, i);
      x.restore();
    }
  });
  const frontTex = sheet(2048, 2048, (x) => { for (let t = 0; t < 16; t++) { x.save(); x.translate((t % 4) * 512, Math.floor(t / 4) * 512); x.beginPath(); x.rect(0, 0, 512, 512); x.clip(); frontArt(x, t); x.restore(); } });
  const floorTex = sheet(512, 512, floorArt);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  const bump = new THREE.TextureLoader().load('textures/concrete_n.webp');
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  const ground = floor.mesh(floorTex, 0, { normalMap: bump, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  group.add(goods.mesh(goodsTex, 0.38), boards.mesh(boardTex, 0.2), fronts.mesh(frontTex, 0), ground, bits.mesh());
  const plain = new THREE.Mesh(G.build(), grimeMat({ vertexColors: true, roughness: 0.92 }, { streak: 0.9, dirt: 0.85, crack: 0.5, grain: 0.7, bump: 1.3, edge: 0.5 }));
  const brick = new THREE.Mesh(GB.build(), grimeMat({ vertexColors: true, roughness: 0.95 }, { streak: 0.8, dirt: 0.8, crack: 0.3, grain: 0.6, bump: 1.4, edge: 0.4, brick: true }));
  const cloths = new THREE.Mesh(GC.build(), litMat({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));
  const metal = new THREE.Mesh(GM.build(), litMat({ roughness: 0.6, metalness: 0.2 }));
  const wires = new THREE.Mesh(GW.build(), litMat({ roughness: 0.8, metalness: 0 }));
  for (const m of [plain, brick, cloths, metal]) { m.castShadow = m.receiveShadow = true; group.add(m); }
  group.add(wires);
  const dirt: Partial<Record<Decal, [number, number, number, number, number][]>> = decals;
  group.add(groundDecals(dirt));
  for (const [kind, mats] of bikes) void parkedKind(group, kind, mats);
  addFigures(group, spots);
  return { group, walls };
}
