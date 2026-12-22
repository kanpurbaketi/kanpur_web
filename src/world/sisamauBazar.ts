import * as THREE from 'three';
import { parkedKind } from './chandraGupta';
import { addFigures, type Pose, type Spot } from './figures';
import { Geo, litMat, rnd } from './geo';
import { grimeMat } from './grime';
import { pointInPoly, type MapData, type P2, type Road } from './types';

/*
 Sisamau Bazar (the user's note, 2026-12-22: "small lane where lallan runs with bike, is sisamau bazar", and a video of a
 walk through it): the lanes Lallan loses the police van in (stage 4, mission 8), in Harsh Nagar, in the block between
 Ganges Club Lane and the tapri's lane, west of Bips's house.
   the lanes   3.4 m between the shop fronts, too tight for the van to do more than crawl: one in from Ganges Club Lane,
               a cross lane (the chowk) from side road to side road, and a second on from it to the tapri's lane, set
               12 m to the side of the first: nobody sees from one end to the other
   the shops   wall to wall on both sides of every lane, open to it: a plinth, the goods on a sloping table at the front
               and up the back wall (bangles, suiting, sarees, footwear, jewellery, lehengas, cosmetics, readymades),
               the keeper behind his table, a board over the opening, an awning of cloth, a floor of rooms over most.
               Here and there a gap with scooters or a handcart in it
   overhead    sheets of tarpaulin tied across from roof to roof (yellow, blue, orange, green), the sky in strips between
 The bazaar's name is its own; every shop's name is made up. Built in every stage.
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
/** a lane: its frame (s along it, d across), the length of it, the stretches of each side the shops stand on */
interface Lane { F: Frame; from: number; len: number; rows: [side: number, s0: number, s1: number][] }
const L1: Lane = { F: sub(K, 0, L1_D, K.u, K.n), from: 0, len: CH_S, rows: [[-1, 3.6, CH_S - HALF], [1, 3.6, CH_S - HALF]] };
const L2: Lane = { F: sub(K, 0, L2_D, K.u, K.n), from: CH_S, len: L2_S1, rows: [[-1, CH_S + HALF, 179.6], [1, CH_S + HALF, 179.6]] };
/** the chowk's lane: s along it is the block's d; its d > 0 side is toward Ganges Club Lane */
const CH: Lane = {
  F: sub(K, CH_S, 0, K.n, [-K.u[0], -K.u[1]]), from: 0, len: CH_D1,
  rows: [[1, 3.4, L1_D - HALF - DEP], [1, L1_D + HALF + DEP, 57.4], [-1, 3.4, L2_D - HALF - DEP], [-1, L2_D + HALF + DEP, 57.4]],
};
const LANES = [L1, L2, CH];
const ROAD_ID = 990000101;

/** where the bazaar opens on Ganges Club Lane (the story points the chase at it) */
export const SISAMAU = { mouth: at(K, 2, L1_D), far: at(K, L2_S1 - 2, L2_D) };

const strip = (x: number, z: number, pad: number): boolean => {
  const [s, d] = inF(K, x, z);
  const w = HALF + DEP + pad;
  if (Math.abs(d - L1_D) < w && s > 0.5 - pad && s < CH_S + w) return true;
  if (Math.abs(d - L2_D) < w && s > CH_S - w && s < 180.5 + pad) return true;
  return Math.abs(s - CH_S) < w && d > 3 - pad && d < 57.8 + pad;
};
/** its own ground: no weeds, no street tree or pole, no vendor's cart */
export const sisamauGround = (x: number, z: number): boolean => strip(x, z, 0.3);
export const sisamauKeepOff = (x: number, z: number): boolean => strip(x, z, 2);

/** the lanes on the map, the map's own houses off them (before the city is built) */
export function dressSisamau(map: MapData): void {
  if (map.roads.some((r) => r.id === ROAD_ID)) return;
  const like = map.roads.find((r) => r.id === 44135921) ?? map.roads[0];
  if (!like) return;
  const road = (id: number, pts: P2[]): Road => ({ ...like, id, pts, w: HALF * 2, cls: 'living_street', sidewalk: '', name: 'Sisamau Bazar', lanes: 1, oneway: false, bridge: false, layer: 0, divider: false });
  map.roads.push(
    road(ROAD_ID, [at(K, L1_S0, L1_D), at(K, CH_S, L1_D)]),
    road(ROAD_ID + 1, [at(K, CH_S, 0), at(K, CH_S, L1_D), at(K, CH_S, L2_D), at(K, CH_S, CH_D1)]),
    road(ROAD_ID + 2, [at(K, CH_S, L2_D), at(K, L2_S1, L2_D)]),
  );
  // a house with a corner on the bazaar's ground, or standing over a piece of it, goes
  const probes: P2[] = [];
  for (const L of LANES) for (let s = L.from + 2; s < L.len; s += 2.5) for (const d of [-5, -2.5, 0, 2.5, 5]) { const p = at(L.F, s, d); if (strip(p[0], p[1], 0)) probes.push(p); }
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

/** quads on one sheet, gathered into one mesh */
class Quads {
  private pos: number[] = []; private uv: number[] = [];
  /** corners: bottom left, bottom right, top right, top left (as it is looked at); `r`: the sheet's u0, v0, u1, v1 */
  add(bl: THREE.Vector3, br: THREE.Vector3, tr: THREE.Vector3, tl: THREE.Vector3, r: [number, number, number, number]): void {
    for (const p of [bl, br, tr, bl, tr, tl]) this.pos.push(p.x, p.y, p.z);
    const [u0, v0, u1, v1] = r;
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }
  mesh(tex: THREE.Texture, glow: number): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: glow }));
    m.receiveShadow = true;
    return m;
  }
}

type Wall = { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean };
export interface SisamauBuild { group: THREE.Group; walls: Wall[] }

const UPPER = ['#eee8da', '#e8dfca', '#e4d9c3', '#e9d27f', '#e7c3c8', '#cfe0e8', '#ddd3bf', '#d9e3cf', '#f0d9b8', '#c9d3e0'];
const TARP = ['#e8c21a', '#1f6fd0', '#e2661a', '#2f9a4a', '#d9d4c6', '#c9282b', '#f0e04a', '#3aa3d8'];
const KEEPER: Pose[] = ['stand', 'stand_b', 'talk', 'stand_c', 'talk_b'];

export function buildSisamau(): SisamauBuild {
  const group = new THREE.Group();
  group.name = 'sisamau_bazar';
  const walls: Wall[] = [];
  const G = new Geo(), GC = new Geo(), GM = new Geo();
  const goods = new Quads(), boards = new Quads();
  const bikes = new Map<string, THREE.Matrix4[]>();
  const spots: Spot[] = [];
  const V = (F: Frame, s: number, d: number, y: number): THREE.Vector3 => { const [x, z] = at(F, s, d); return new THREE.Vector3(x, y, z); };
  const ryOf = (F: Frame): number => Math.atan2(-F.u[1], F.u[0]);
  const blk = (g: Geo, F: Frame, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, col: string): void => {
    const [x, z] = at(F, (s0 + s1) / 2, (d0 + d1) / 2);
    g.box(x, (y0 + y1) / 2, z, Math.abs(s1 - s0), y1 - y0, Math.abs(d1 - d0), col, ryOf(F));
  };
  const solid = (F: Frame, s0: number, s1: number, d0: number, d1: number, h: number): void => {
    const a = Math.min(d0, d1), b = Math.max(d0, d1);
    walls.push({ ring: [at(F, s0, a), at(F, s1, a), at(F, s1, b), at(F, s0, b)], h, base: 0, camH: h, thin: false, bullet: true });
  };
  /** a sheet of cloth: `w` along the lane, `l` along `dir` (a unit vector, it may dip), its middle at `c` */
  const cloth = (c: THREE.Vector3, along: THREE.Vector3, dir: THREE.Vector3, w: number, l: number, col: string): void => {
    const up = new THREE.Vector3().crossVectors(dir, along).normalize();
    GC.add(new THREE.BoxGeometry(w, 0.025, l), col, new THREE.Matrix4().makeBasis(along, up, dir).setPosition(c));
  };
  const cell = (i: number): [number, number, number, number] => { const cx = i % 4, cy = Math.floor(i / 4); return [cx / 4, 1 - (cy + 1) / 4, (cx + 1) / 4, 1 - cy / 4]; };
  const bcell = (i: number): [number, number, number, number] => { const cx = i % 4, cy = Math.floor(i / 4); return [cx / 4, 1 - (cy + 1) / 16, (cx + 1) / 4, 1 - cy / 16]; };
  let nth = 0;

  /** a shop on `side` of a lane, from s0 to s1: `e` below is the depth in from its front */
  const shop = (F: Frame, side: number, s0: number, s1: number): void => {
    const i = nth++, kind = Math.floor(rnd(i * 5.13 + 0.7) * KINDS) % KINDS, seed = rnd(i * 2.71 + 3.3);
    const D = (e: number): number => side * (HALF + e);
    const along = new THREE.Vector3(F.u[0], 0, F.u[1]), out = new THREE.Vector3(-side * F.n[0], 0, -side * F.n[1]);
    // as it is looked at from the lane, s runs to the right on one side and to the left on the other
    const sl = side > 0 ? s0 : s1, sr = side > 0 ? s1 : s0, e1 = side > 0 ? 1 : -1;
    const up = seed < 0.78, H = up ? H1 + 2.9 + rnd(i * 1.9) * 0.9 : H1 + 0.35;
    const wallCol = pick(UPPER, i * 3.3 + 1.1);
    // the plinth, the partitions, the store behind the back wall, the lintel over the opening
    blk(G, F, s0, s1, D(0), D(DEP), 0, PLINTH, '#a39d92');
    blk(G, F, s0, s0 + 0.14, D(0.05), D(OPEN), PLINTH, H1, '#d8d1c2');
    blk(G, F, s1 - 0.14, s1, D(0.05), D(OPEN), PLINTH, H1, '#d8d1c2');
    blk(G, F, s0, s1, D(OPEN), D(DEP), PLINTH, H1, '#cfc7b6');
    blk(G, F, s0, s1, D(0), D(OPEN), 2.72, H1, '#c9c1b0');
    // the floor over it (or a parapet on a shop of one floor)
    blk(G, F, s0 + 0.02, s1 - 0.02, D(0.04), D(DEP), H1, H, wallCol);
    blk(G, F, s0, s1, D(-0.1), D(0.2), H1, H1 + 0.14, '#b5ab98');
    if (up) {
      const n = s1 - s0 > 3.9 ? 2 : 1;
      for (let w = 0; w < n; w++) {
        const sc = s0 + (s1 - s0) * (w + 0.5) / n;
        blk(GM, F, sc - 0.5, sc + 0.5, D(-0.01), D(0.06), H1 + 0.95, H1 + 2.15, rnd(i + w * 3.1) < 0.4 ? '#3a4a44' : '#2a3038');
        blk(G, F, sc - 0.62, sc + 0.62, D(-0.28), D(0.05), H1 + 2.18, H1 + 2.27, '#c9c1b0');
      }
      if (rnd(i * 4.4) < 0.4) { blk(G, F, s0 + 0.1, s1 - 0.1, D(-0.7), D(0.05), H1 + 0.02, H1 + 0.14, '#bdb4a2'); blk(GM, F, s0 + 0.1, s1 - 0.1, D(-0.7), D(-0.64), H1 + 0.14, H1 + 0.95, '#4a4038'); }
    }
    solid(F, s0, s1, D(0), D(DEP), H);
    // the goods: up the back wall, and on the table sloping up from the front
    goods.add(V(F, sl + e1 * 0.14, D(OPEN - 0.02), PLINTH + 0.25), V(F, sr - e1 * 0.14, D(OPEN - 0.02), PLINTH + 0.25), V(F, sr - e1 * 0.14, D(OPEN - 0.02), 2.72), V(F, sl + e1 * 0.14, D(OPEN - 0.02), 2.72), cell(kind));
    const t0 = 0.12, t1 = 1.15, ty0 = PLINTH + 0.6, ty1 = PLINTH + 0.98;
    goods.add(V(F, sl + e1 * 0.3, D(t0), ty0), V(F, sr - e1 * 0.3, D(t0), ty0), V(F, sr - e1 * 0.3, D(t1), ty1), V(F, sl + e1 * 0.3, D(t1), ty1), cell(8 + kind));
    blk(G, F, s0 + 0.3, s1 - 0.3, D(t0), D(t0 + 0.05), PLINTH, ty0, '#7d6a50');
    blk(G, F, s0 + 0.3, s1 - 0.3, D(t1 - 0.05), D(t1), PLINTH, ty1, '#7d6a50');
    // things hung along the opening's top: garments at a cloth shop, strings of bangles and bags at the others
    const hang = kind === 2 || kind === 5 || kind === 7 ? 0.95 : 0.4;
    for (let s = s0 + 0.4; s < s1 - 0.35; s += kind === 5 ? 0.7 : 0.5) {
      const l = hang * (0.7 + rnd(s * 3.3 + i) * 0.5);
      cloth(V(F, s, D(-0.08 - rnd(s + i) * 0.1), 2.7 - l / 2), along, new THREE.Vector3(0, -1, 0), kind === 5 ? 0.55 : 0.36, l, pick(kind === 5 ? RICH : BRIGHT, s * 7.7 + i));
    }
    // the board over the opening, the awning of cloth under it
    const b = (kind + KINDS * (Math.floor(rnd(i * 9.1) * (BOARDS / KINDS)) % (BOARDS / KINDS))) % BOARDS;
    const bh = Math.min(0.95, (s1 - s0) * 0.26);
    boards.add(V(F, sl, D(-0.12), H1 - 0.3), V(F, sr, D(-0.12), H1 - 0.3), V(F, sr, D(-0.12), H1 - 0.3 + bh), V(F, sl, D(-0.12), H1 - 0.3 + bh), bcell(b));
    if (rnd(i * 6.7 + 2) < 0.72) {
      const dip = 0.22 + rnd(i * 1.3) * 0.2, reach = 0.75 + rnd(i * 8.3) * 0.3;
      const dir = out.clone().multiplyScalar(Math.cos(dip)).add(new THREE.Vector3(0, -Math.sin(dip), 0));
      cloth(V(F, (s0 + s1) / 2, D(-0.14), H1 - 0.36).addScaledVector(dir, reach / 2), along, dir, s1 - s0 - 0.1, reach, pick(TARP, i * 2.9 + 0.3));
    }
    // a bulb under the lintel
    { const [x, z] = at(F, (s0 + s1) / 2, D(0.5)); GM.sphere(x, 2.62, z, 0.07, '#fff3c4'); }
    // the keeper behind his table; now and then somebody looking at the goods
    const face = (fx: number, fz: number): number => Math.atan2(-fx, -fz);
    { const [x, z] = at(F, s0 + (s1 - s0) * (0.35 + seed * 0.3), D(1.75)); spots.push({ x, y: PLINTH, z, ry: face(out.x, out.z), pose: KEEPER[i % KEEPER.length], n: i * 3 + 1 }); }
    if (rnd(i * 7.9 + 1) < 0.3) { const [x, z] = at(F, s0 + (s1 - s0) * (0.3 + rnd(i) * 0.4), D(-0.32)); spots.push({ x, y: 0, z, ry: face(-out.x, -out.z), pose: rnd(i * 2.2) < 0.5 ? 'stand' : 'talk', n: i * 5 + 2, kind: rnd(i * 3.9) < 0.7 ? 'aunty' : 'girl' }); }
  };
  /** a gap in the row: a blank wall at its back, pasted with bills; scooters or a handcart standing in it */
  const gap = (F: Frame, side: number, s0: number, s1: number): void => {
    const i = nth++, D = (e: number): number => side * (HALF + e);
    blk(G, F, s0, s1, D(2.9), D(DEP), 0, 2.9 + rnd(i) * 1.5, '#b9ae9a');
    solid(F, s0, s1, D(2.9), D(DEP), 3);
    const into: P2 = [side * F.n[0], side * F.n[1]];
    if (rnd(i * 3.1) < 0.6) {
      for (let s = s0 + 0.55; s < s1 - 0.4; s += 0.85) {
        const kind = rnd(s * 2.3 + i) < 0.65 ? 'scooter' : 'pulsar';
        let l = bikes.get(kind); if (!l) bikes.set(kind, (l = []));
        const [x, z] = at(F, s, D(1.25 + rnd(s) * 0.3));
        l.push(new THREE.Matrix4().makeRotationY(Math.atan2(into[0], into[1]) + (rnd(s * 5) - 0.5) * 0.3).setPosition(x, 0, z));
      }
      solid(F, s0 + 0.2, s1 - 0.2, D(0.35), D(2.3), 1.0);
    } else {
      // a handcart heaped with cloth
      const sc = (s0 + s1) / 2;
      blk(G, F, sc - 0.95, sc + 0.95, D(0.5), D(1.6), 0.78, 0.9, '#7a5a3a');
      for (const [a, e] of [[-0.8, 0.55], [0.8, 0.55], [-0.8, 1.55], [0.8, 1.55]]) { const [x, z] = at(F, sc + a, D(e)); GM.cyl(x, 0, z, 0.03, 0.78, '#4a4038', 5); }
      for (let k = 0; k < 14; k++) blk(GC, F, sc - 0.85 + rnd(k * 1.7 + i) * 1.2, sc - 0.85 + rnd(k * 1.7 + i) * 1.2 + 0.5, D(0.58 + rnd(k * 2.9) * 0.6), D(0.58 + rnd(k * 2.9) * 0.6 + 0.36), 0.9 + (k % 3) * 0.07, 0.97 + (k % 3) * 0.07, pick(BRIGHT, k * 3.7 + i));
      solid(F, sc - 0.95, sc + 0.95, D(0.5), D(1.6), 1.0);
    }
  };

  for (const L of LANES) {
    for (const [side, s0, s1] of L.rows) {
      for (let s = s0, k = 0; s < s1 - 1.6; k++) {
        const left = s1 - s;
        let w = 3.0 + rnd(s * 1.91 + side * 3 + L.F.o[0]) * 1.5;
        if (left - w < 2.6) w = left;
        if (k % 8 === 5 && left > 9) { w = 3.2; gap(L.F, side, s, s + w); } else shop(L.F, side, s, s + w);
        s += w;
      }
    }
    // the sheets tied across the lane from roof to roof
    const along = new THREE.Vector3(L.F.u[0], 0, L.F.u[1]);
    for (let s = L.from + 7; s < L.len - 6; s += 5.5 + rnd(s * 1.7 + L.F.o[1]) * 4.5) {
      if (!strip(...at(L.F, s, HALF + 2), 0) || !strip(...at(L.F, s, -HALF - 2), 0) || rnd(s * 3.9 + L.len) < 0.22) continue;
      const roll = (rnd(s * 2.3) - 0.5) * 0.24, len = 2.8 + rnd(s * 4.1) * 2.6, y = 4.25 + rnd(s * 5.3) * 0.7;
      const dir = new THREE.Vector3(L.F.n[0] * Math.cos(roll), Math.sin(roll), L.F.n[1] * Math.cos(roll));
      cloth(V(L.F, s, 0, y), along, dir, len, HALF * 2 + 1.1, pick(TARP, s * 1.37 + L.len));
      for (const e of [-1, 1]) for (const a of [-len / 2, len / 2]) GM.rod(V(L.F, s + a, e * (HALF + 0.55), y + e * Math.sin(roll) * (HALF + 0.55)), V(L.F, s + a, e * (HALF + 0.9), y + 0.5), 0.008, '#d8d2c2', 3);
    }
  }
  // the bazaar's name over its two mouths, on a strip of cloth between two bamboos
  for (const [L, s, look] of [[L1, 4.2, -1], [L2, 179.0, 1]] as [Lane, number, number][]) {
    for (const e of [-1, 1]) { const [x, z] = at(L.F, s, e * (HALF - 0.08)); GM.cyl(x, 0, z, 0.05, 5.0, '#b89a5a', 6); }
    // (read from outside: coming in along +u at the first mouth, along -u at the far one)
    const l = look < 0 ? 1 : -1, d = HALF - 0.1, sb = s + look * 0.06;
    boards.add(V(L.F, sb, l * d, 4.0), V(L.F, sb, -l * d, 4.0), V(L.F, sb, -l * d, 4.82), V(L.F, sb, l * d, 4.82), bcell(BOARDS - 1));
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
  group.add(goods.mesh(goodsTex, 0.38), boards.mesh(boardTex, 0.22));
  const plain = new THREE.Mesh(G.build(), grimeMat({ vertexColors: true, roughness: 0.92 }, { streak: 0.7, dirt: 0.6, crack: 0.35, grain: 0.6, bump: 1.2, edge: 0.5 }));
  const cloths = new THREE.Mesh(GC.build(), litMat({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));
  const metal = new THREE.Mesh(GM.build(), litMat({ roughness: 0.6, metalness: 0.2 }));
  for (const m of [plain, cloths, metal]) { m.castShadow = m.receiveShadow = true; group.add(m); }
  for (const [kind, mats] of bikes) void parkedKind(group, kind, mats);
  addFigures(group, spots);
  return { group, walls };
}
