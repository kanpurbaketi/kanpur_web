import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CollisionWorld } from '../player/collide';
import { grimeMat, type Grime } from './grime';
import { roughBox, type RoughOpts } from './rough';
import { makeShrubs, makeTrees, TREE, type ShrubLump, type TreeSpot } from './trees';
import { parkedKind } from './chandraGupta';
import { rnd } from './geo';
import { pointInPoly, type MapData, type P2 } from './types';
import { canvasTex, flag } from './srinivasHome';

/*
 The way home (stage 3, mission 3), after the user's Street View photos (2026-12-09), from BS Park Lane under the metro
 into the lane to Srinivas's house (srinivasHome.ts):
   the corner      under the viaduct on BS Park Lane's east side, the generator yard behind a stone-strip plinth and
                   blue-grey spear railings braced with yellow V's, a cream house behind with orange bands; a clothes
                   seller's sheet under a tree; then on the corner Shri Shani Dham, a little temple: salmon walls, red
                   lattice gates on its two faces to the roads, a grey parapet stepped like battlements, the mantra
                   painted along the white fascia, a red spire on four posts, a globe lamp, a framed picture of the gods
   the arch        just past the temple across the lane: a maroon gateway, the temple's posters on its pillars, old
                   bills pasted lower down, the whitewash flaking
   the lane, N     the substation's white wall with orange pilasters (Adarsh Upkendra, its board by the gate), the pale
                   yellow gate standing open, transformers and insulator stacks inside; a tea kiosk with a sacking roof,
                   a coaching banner on the wall (a made-up name), the hand pump; electricity poles with a transformer
   the ground      then the huge open ground in front of the house: bare dust to the metro's viaduct, tyre tracks,
                   litter and rubble at the edges, a few cars left on it, an old roofless room, a lamp post, a bank
                   of earth and scrub along the viaduct
   the lane, S     a row of small houses: a granite-clad house with a brown gate and a balcony of plants, white-washed
                   brick with a blue sheet door, (the road off to the right), a blue one with pots on its ledge and a
                   ladder against it, a yellow one with red dots and a blue door; big peepals on round platforms, their
                   feet whitewashed; past the house a white one with a blue door and a wood-clad one
   the road        off to the right just inside the arch (Eidgah Row going on; added to the map's roads): a two-floor
                   house and a shuttered shop under a tin awning on its east side, motorcycles before it; firewood
                   stacked, an old wall and a cement plaque on its west
   across          on BS Park Lane's west side by the junction, a low grey wall of panels, a paan stall against it and two
                   orange tree rings
 Everything in world coordinates (x east, z south); the map's own buildings and trees on these places are taken out
 (clearEidgahRow, after the site's dressing).
*/

/** the big open ground north of the lane (to the viaduct) */
export const GROUND: P2[] = [[409.5, -415.0], [436, -416.4], [451, -421.2], [466, -428.6], [482, -440], [476, -512], [440, -506], [412, -488], [404, -470], [409, -440]];
/** the generator yard, the cream house, the temple, the substation (north of the lane) */
const YARD: P2[] = [[367.2, -437.5], [380.4, -437.5], [380.4, -422], [372.4, -422]];
const CREAM: P2[] = [[381.4, -431], [390.2, -431], [390.2, -417], [381.4, -417]];
const TEMPLE: P2[] = [[374, -421], [380.2, -421], [380.2, -416.1], [374, -416.1]];
const SUB: P2[] = [[391, -444], [409, -444], [409, -414.8], [391, -414.8]];
/** the houses on the lane's south side: x0, x1, the front (z), depth */
const SOUTH: [number, number, number, number][] = [
  [376.8, 382.6, -406.6, 7], [382.6, 385.0, -406.4, 5], [394.6, 399.2, -406.4, 6],
  [401.6, 407.2, -404.2, 7], [407.2, 416.2, -405.6, 7], [430.2, 435.2, -406.4, 6], [435.2, 444.0, -406.6, 8],
];
/** the road off to the right just inside the arch (Eidgah Row going on, to the lane behind): the map has none */
const ROW: P2[] = [[386, -411.3], [390, -400], [397, -389], [404, -380.3]];
/** the street it makes with the map's road behind, as one line: the houses stand along it, wall to wall */
const ROWC: P2[] = [...ROW, [430, -390], [445, -396], [453, -399]];
type Plot = [seg: number, side: 1 | -1, s0: number, w: number, d: number, kind: string];
/** [stretch of ROWC, side (1 east/north, -1 west/south), start along it, width, depth, what] */
const PLOTS: Plot[] = [
  [1, 1, 5.5, 4, 5, 'brick'], [1, 1, 9.5, 3.5, 5, 'yellow'], [1, -1, 0.5, 12, 0.4, 'oldwall'],
  [2, 1, 0.3, 3.2, 5, 'pink'], [2, 1, 3.5, 3.4, 5, 'shutter'], [2, -1, 0.2, 6.3, 0.4, 'adwall'],
  [3, 1, 8.5, 5, 5, 'green'], [3, 1, 13.5, 5, 5, 'white'], [3, 1, 18.5, 3.5, 4, 'lilac'], [3, 1, 22, 5.5, 5, 'ruin'],
  [3, -1, 3, 3, 2, 'tank'], [3, -1, 6, 9.5, 7, 'parking'], [3, -1, 15.5, 5.5, 6, 'redtile'], [3, -1, 21, 6, 6, 'shop'],
  [4, 1, 2.5, 4, 4.2, 'white'], [4, 1, 6.5, 9.5, 0.4, 'slogan'], [4, -1, 0.5, 8.5, 6, 'clinic'], [4, -1, 9, 6.5, 6, 'stair'],
];
const FRONT = 3.3;
type Face = { ox: number; oz: number; ux: number; uz: number; nx: number; nz: number; len: number };
/** a plot's front as a face looking onto the street */
const plotFace = (seg: number, side: number, s0: number, w: number, line: P2[] = ROWC): Face => {
  const a = line[seg], b = line[seg + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const s = side > 0 ? s0 + w : s0;
  return { ox: a[0] + ux * s + side * uz * FRONT, oz: a[1] + uz * s - side * ux * FRONT, ux: -side * ux, uz: -side * uz, nx: -side * uz, nz: side * ux, len: w };
};
const plotRing = ([seg, side, s0, w, d]: Plot, line: P2[] = ROWC): P2[] => {
  const F = plotFace(seg, side, s0, w, line), at = (s: number, o: number): P2 => [F.ox + F.ux * s + F.nx * o, F.oz + F.uz * s + F.nz * o];
  return [at(0, 0.5), at(w, 0.5), at(w, -d - 0.3), at(0, -d - 0.3)];
};
/**
 Eidgah Row's other end (the user's Street View photos 1 to 5, 2026-12-11): the lane from inside, from the main road's
 junction north to the wall under the metro (eidgahEnd.ts). No bus comes up it. Walking up it: on the left (west) the
 walls round the wooded plot (an old whitewashed brick wall with washing hung along it, a cream wall where cars are
 left, a compound wall with slogans, a green gate and a child's mural), on the right (east) small houses wall to wall:
 bare brick behind a low pink wall and cement sacks, green with a balcony of plants and a heap of bricks, a cream clinic
 with grey shutters and a bicycle, white with a pink stair up the outside and a black gate; at the junction a little
 green kiosk with posters, a handcart, bricks stacked.
*/
export const LANE: P2[] = [[535, -475], [538, -486], [543, -502], [546, -510], [561.9, -568]];
/** [stretch of LANE, side (1 west: the plot, -1 east: the houses), start along it, width, depth, what] */
export const LANE_PLOTS: Plot[] = [
  [0, 1, 1.0, 3.2, 2.6, 'kiosk'], [0, 1, 4.4, 7.4, 0.4, 'creamwall'],
  [1, 1, -0.2, 12.4, 0.4, 'oldwall'], [1, 1, 12.2, 4.8, 0.4, 'creamwall'],
  [2, 1, 0.2, 8.6, 7, 'parking'],
  [3, 1, 0.3, 8.4, 0.4, 'creamwall'], [3, 1, 8.7, 10.5, 0.4, 'slogan'], [3, 1, 19.2, 12.4, 0.4, 'oldwall'],
  [3, 1, 31.6, 10.6, 0.4, 'creamwall'], [3, 1, 42.2, 9.5, 7, 'parking'], [3, 1, 51.7, 11.0, 0.4, 'oldwall'],
  [1, -1, 3.2, 4.0, 5, 'brick'], [1, -1, 7.2, 3.4, 5, 'pink'],
  [2, -1, 3.2, 5.0, 6, 'green'],
  [3, -1, 1.0, 3.5, 5, 'yellow'], [3, -1, 4.5, 5.2, 6, 'green'], [3, -1, 9.7, 8.5, 6, 'clinic'], [3, -1, 18.2, 4.9, 5, 'shutter'],
  [3, -1, 23.1, 6.5, 6, 'stair'], [3, -1, 29.6, 4.2, 6, 'white'], [3, -1, 33.8, 4.0, 5, 'brick'], [3, -1, 37.8, 3.6, 5, 'lilac'],
  [3, -1, 41.4, 5.5, 6, 'redtile'], [3, -1, 46.9, 3.4, 6, 'pink'], [3, -1, 50.3, 6.0, 6, 'shop'],
];
/** where the lane's houses and yards stand (the map's buildings and trees there are taken away) */
export const laneRings = (): P2[][] => LANE_PLOTS.map((p) => plotRing(p, LANE));
const ring = (x0: number, x1: number, z0: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const PLACES: P2[][] = [GROUND, YARD, CREAM, TEMPLE, SUB, ...PLOTS.map((p) => plotRing(p)), ...SOUTH.map(([a, b, f, d]) => ring(a, b, f, f + d))];

/** the map's buildings and its trees on these places: gone */
export function clearEidgahRow(map: MapData): void {
  const nearRow = (x: number, z: number, r: number) => ROWC.some((a, i) => {
    if (!i || i > 5) return false;
    const b = ROWC[i - 1], dx = a[0] - b[0], dz = a[1] - b[1];
    const t = Math.max(0, Math.min(1, ((x - b[0]) * dx + (z - b[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - b[0] - dx * t, z - b[1] - dz * t) < r;
  });
  const on = (pts: P2[]) => PLACES.some((P) => pts.some(([x, z]) => pointInPoly(x, z, P)) || P.some(([x, z]) => pointInPoly(x, z, pts))) || pts.some(([x, z]) => nearRow(x, z, 4.5));
  map.buildings = map.buildings.filter((b) => !on(b.pts));
  map.furniture = map.furniture.filter((f) => !PLACES.some((P) => pointInPoly(f.p[0], f.p[1], P)) && !nearRow(f.p[0], f.p[1], 5) && !(f.p[1] > -412 && f.p[1] < -398 && f.p[0] > 376 && f.p[0] < 445));
  const like = map.roads.find((r) => r.cls === 'residential')!;
  map.roads.push({ ...like, id: 990000001, pts: ROW.map((p) => [...p] as P2), w: 5, name: 'Eidgah Row', oneway: false, bridge: false, layer: 0, divider: false });
}

// ---------------------------------------------------------------- textures

const R = (s: number) => rnd(s);

/** the lattice of the temple's gates: diamonds of flat red bars, the gaps cut out */
const latticeTex = (): THREE.CanvasTexture => {
  const t = canvasTex(256, 256, (x) => {
    x.clearRect(0, 0, 256, 256);
    x.strokeStyle = '#d2381c'; x.lineWidth = 5;
    for (let i = -8; i < 16; i++) {
      x.beginPath(); x.moveTo(i * 32, 0); x.bezierCurveTo(i * 32 + 22, 64, i * 32 + 42, 192, i * 32 + 64, 256); x.stroke();
      x.beginPath(); x.moveTo(i * 32 + 64, 0); x.bezierCurveTo(i * 32 + 42, 64, i * 32 + 22, 192, i * 32, 256); x.stroke();
    }
    x.lineWidth = 10; x.strokeRect(0, 0, 256, 256);
    x.fillStyle = '#d2381c'; x.fillRect(0, 124, 256, 8);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** text on a plain board (Devanagari through the system's fonts) */
const textTex = (w: number, h: number, bg: string, lines: [string, string, number][], border?: string): THREE.CanvasTexture => canvasTex(w, h, (x) => {
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  if (border) { x.strokeStyle = border; x.lineWidth = h * 0.06; x.strokeRect(0, 0, w, h); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach(([s, col, size], i) => {
    x.fillStyle = col;
    x.font = `bold ${size}px "Noto Sans Devanagari", "Kohinoor Devanagari", sans-serif`;
    x.fillText(s, w / 2, (h * (i + 0.5)) / n, w * 0.94);
  });
  // weathered: a little dirt
  for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(60,50,40,${R(i * 3.1) * 0.08})`; x.fillRect(R(i) * w, R(i * 1.7) * h, 4 + R(i * 2.3) * 40, 2 + R(i * 5.1) * 20); }
});

/** a printed temple poster: a gold-bordered frame, a blue god with a bow in yellow, the temple's name on red below */
const godPoster = (): THREE.CanvasTexture => canvasTex(128, 384, (x) => {
  x.fillStyle = '#f3ead2'; x.fillRect(0, 0, 128, 384);
  x.fillStyle = '#e8c14a'; x.fillRect(4, 4, 120, 300);
  const g = x.createLinearGradient(0, 10, 0, 300); g.addColorStop(0, '#fbe7b0'); g.addColorStop(1, '#e9a25a');
  x.fillStyle = g; x.fillRect(10, 10, 108, 290);
  x.fillStyle = '#c8402e'; x.beginPath(); x.ellipse(64, 30, 26, 10, 0, 0, 7); x.fill();      // the lamp above
  x.fillStyle = '#3d6fc4'; x.beginPath(); x.ellipse(64, 78, 13, 15, 0, 0, 7); x.fill();      // the face
  x.fillStyle = '#e0a52a'; x.fillRect(54, 52, 20, 12);                                        // the crown
  x.fillStyle = '#3d6fc4'; x.fillRect(48, 94, 32, 70);                                        // the body
  x.fillStyle = '#c8302a'; x.fillRect(46, 118, 36, 10);                                       // the garland
  x.fillStyle = '#f0c030'; x.beginPath(); x.moveTo(44, 160); x.lineTo(84, 160); x.lineTo(92, 250); x.lineTo(36, 250); x.fill();   // the dhoti
  x.strokeStyle = '#7a4a20'; x.lineWidth = 3; x.beginPath(); x.arc(96, 140, 60, -1.2, 1.2); x.stroke();   // the bow
  x.fillStyle = '#6b5aa8'; x.fillRect(20, 255, 88, 40);                                       // the temple below
  x.fillStyle = '#c8302a'; x.fillRect(4, 308, 120, 72);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 20px sans-serif';
  x.fillText('पीपलेश्वर धाम', 64, 336); x.fillText('मन्दिर', 64, 362);
});

/** bills pasted on the pillars: red and black type on cream, torn */
const billTex = (seed: number): THREE.CanvasTexture => canvasTex(128, 160, (x) => {
  x.fillStyle = '#efe6d8'; x.fillRect(0, 0, 128, 160);
  x.fillStyle = '#c42a2a'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center';
  x.fillText(seed > 0.5 ? 'चलो अमरनाथ' : 'द्वारिका यात्रा', 64, 30);
  x.fillStyle = '#333';
  for (let i = 0; i < 9; i++) x.fillRect(10, 46 + i * 11, 40 + R(seed * 9 + i) * 68, 4);
  x.clearRect(0, 140 + R(seed) * 10, 128, 30);
});

/** a framed picture of the gods in their court */
const darbarTex = (): THREE.CanvasTexture => canvasTex(160, 200, (x) => {
  x.fillStyle = '#5a3c26'; x.fillRect(0, 0, 160, 200);
  x.fillStyle = '#f2e3c0'; x.fillRect(8, 8, 144, 184);
  const g = x.createRadialGradient(80, 70, 5, 80, 90, 90); g.addColorStop(0, '#fff3c8'); g.addColorStop(1, '#d9a25a');
  x.fillStyle = g; x.fillRect(14, 14, 132, 150);
  const fig = (cx: number, cy: number, s: number, robe: string, skin: string) => {
    x.fillStyle = skin; x.beginPath(); x.arc(cx, cy, 7 * s, 0, 7); x.fill();
    x.fillStyle = '#e0a52a'; x.fillRect(cx - 5 * s, cy - 13 * s, 10 * s, 6 * s);
    x.fillStyle = robe; x.fillRect(cx - 9 * s, cy + 7 * s, 18 * s, 34 * s);
  };
  x.fillStyle = '#b8862e'; x.fillRect(40, 100, 80, 40);                     // the throne
  fig(66, 78, 1.1, '#f0c030', '#4a76c8'); fig(94, 78, 1.1, '#d02c3a', '#f1c9a0');
  fig(36, 92, 0.9, '#e07a2a', '#f1c9a0'); fig(124, 92, 0.9, '#2f8a4a', '#f1c9a0');
  fig(80, 132, 0.8, '#c86a2a', '#b06a3a');
  x.fillStyle = '#7a1c1c'; x.fillRect(14, 168, 132, 20);
});

/** the coaching banner (a made-up name and number) */
const coachingTex = (): THREE.CanvasTexture => canvasTex(512, 300, (x) => {
  x.fillStyle = '#1f2466'; x.fillRect(0, 0, 512, 300);
  x.fillStyle = '#fff'; x.font = 'bold 64px Impact, sans-serif'; x.textAlign = 'left';
  x.fillText('R.K. COACHING', 18, 66);
  x.fillStyle = '#d42a2a'; x.fillRect(250, 78, 262, 34);
  x.fillStyle = '#fff'; x.font = 'bold 28px sans-serif'; x.fillText('10th & 12th', 290, 104);
  x.fillStyle = '#f2f2f2'; x.fillRect(16, 84, 120, 140);
  x.fillStyle = '#333'; x.beginPath(); x.arc(76, 130, 24, 0, 7); x.fill(); x.fillRect(46, 156, 60, 60);
  x.fillStyle = '#fff'; x.font = 'bold 56px sans-serif';
  x.fillText('फेल छात्र', 170, 170); x.fillText('साल बचायें', 160, 232);
  x.fillStyle = '#d42a2a'; x.fillRect(0, 252, 512, 48);
  x.fillStyle = '#fff'; x.font = 'bold 26px sans-serif'; x.fillText('M : 90000 12345, 90000 67890', 30, 286);
});

/** snack strips hanging in a paan stall: many small bright packets */
const packetsTex = (): THREE.CanvasTexture => canvasTex(256, 128, (x) => {
  const cols = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#8338ec', '#3a86ff', '#ff006e', '#fb8500', '#06d6a0'];
  x.fillStyle = '#2a2018'; x.fillRect(0, 0, 256, 128);
  for (let c = 0; c < 16; c++) for (let r = 0; r < 5; r++) {
    x.fillStyle = cols[Math.floor(R(c * 7 + r * 3) * cols.length)];
    x.fillRect(c * 16 + 1, r * 25 + 2, 14, 22);
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(c * 16 + 3, r * 25 + 6, 10, 3);
  }
});

/** dust: the ground's bare earth, pale and patchy, tyre tracks and litter */
const dustTex = (): THREE.CanvasTexture => {
  const t = canvasTex(512, 512, (x) => {
    x.fillStyle = '#cbbd9f'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const d = R(i * 1.3);
      x.fillStyle = d < 0.5 ? `rgba(120,100,75,${0.05 + R(i) * 0.08})` : `rgba(235,228,210,${0.06 + R(i) * 0.1})`;
      x.beginPath(); x.ellipse(R(i * 2.1) * 512, R(i * 3.7) * 512, 8 + R(i * 5.3) * 50, 6 + R(i * 4.1) * 30, R(i) * 3, 0, 7); x.fill();
    }
    x.strokeStyle = 'rgba(90,75,55,0.13)'; x.lineWidth = 7;
    for (let k = 0; k < 5; k++) {
      x.beginPath(); const y = R(k * 9) * 512;
      x.moveTo(0, y); x.bezierCurveTo(170, y + (R(k) - 0.5) * 200, 340, y + (R(k * 2) - 0.5) * 200, 512, y);
      x.stroke();
      x.beginPath(); x.moveTo(0, y + 18); x.bezierCurveTo(170, y + 18 + (R(k) - 0.5) * 200, 340, y + 18 + (R(k * 2) - 0.5) * 200, 512, y + 18); x.stroke();
    }
    for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${R(i) < 0.5 ? '90,80,70' : '240,236,226'},0.5)`; x.fillRect(R(i * 7.7) * 512, R(i * 9.1) * 512, 2, 2); }
    const lit = ['#e9e9e9', '#3a6fd0', '#d23a3a', '#f1d24a', '#4a4a4a'];
    for (let i = 0; i < 60; i++) { x.fillStyle = lit[i % lit.length]; x.fillRect(R(i * 13.1) * 512, R(i * 17.3) * 512, 3 + R(i) * 6, 2 + R(i * 2) * 4); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** a stone-strip cladding (the yard's plinth): thin courses of beige, brown and grey stone */
const stripTex = (): THREE.CanvasTexture => {
  const t = canvasTex(256, 128, (x) => {
    const cols = ['#c9b79a', '#a98d6e', '#d8cdb8', '#8c7b68', '#b8a58a', '#e1d6c3'];
    for (let r = 0; r < 16; r++) {
      let u = -R(r) * 40;
      while (u < 256) { const w = 14 + R(u + r * 31) * 40; x.fillStyle = cols[Math.floor(R(u * 1.7 + r) * cols.length)]; x.fillRect(u, r * 8, w - 1, 7); u += w; }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** spear railings, the gaps cut out (alphaTest) */
const railTex = (col: string, bars = 8): THREE.CanvasTexture => {
  const t = canvasTex(256, 256, (x) => {
    x.clearRect(0, 0, 256, 256);
    x.fillStyle = col;
    for (let i = 0; i < bars; i++) {
      const cx = (i + 0.5) * (256 / bars);
      x.fillRect(cx - 3, 20, 6, 236);
      x.beginPath(); x.moveTo(cx, 0); x.lineTo(cx + 7, 22); x.lineTo(cx - 7, 22); x.fill();
    }
    x.fillRect(0, 40, 256, 6); x.fillRect(0, 236, 256, 8);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
};

/** a pale yellow gate of square bars */
const barsTex = (): THREE.CanvasTexture => canvasTex(128, 192, (x) => {
  x.clearRect(0, 0, 128, 192);
  x.fillStyle = '#e8dfa8';
  for (let i = 0; i < 7; i++) x.fillRect(4 + i * 20, 0, 5, 192);
  for (const y of [0, 60, 120, 186]) x.fillRect(0, y, 128, 6);
  x.fillRect(0, 0, 6, 192); x.fillRect(122, 0, 6, 192);
});

/** clothes on a sheet for sale: folded shirts and trousers in rows */
const clothesTex = (): THREE.CanvasTexture => canvasTex(256, 128, (x) => {
  x.fillStyle = '#2c2a7a'; x.fillRect(0, 0, 256, 128);
  const cols = ['#9fb6c8', '#d9d2c0', '#7a8a6a', '#c8a2a8', '#e8e0d0', '#5a6a8a', '#a8c0a0'];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) { x.fillStyle = cols[Math.floor(R(r * 8 + c) * cols.length)]; x.fillRect(8 + c * 31, 8 + r * 40, 26, 34); }
});

// ---------------------------------------------------------------- building

/** a box's ring on the ground, its middle at (x, z), turned ry */
const boxRing = (x: number, z: number, w: number, d: number, ry: number): P2[] => {
  const c = Math.cos(ry), s = Math.sin(ry);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c] as P2);
};

/** a wall's face to build on: a point on it at the ground, the way along it, the way out from it */

/**
 * The lane and its corner, built (see the top), walls into `world`. The house itself is srinivasHome.ts's.
 * Masonry is rough.ts's blocks (chamfered, chipped, out of true) in grime.ts's worn paint, plaster and brick; only what
 * carries a picture (a banner, a lattice) is a flat sheet.
 */
/** part 'home': the lane home and its street off inside the arch (stage 3's way home); 'lane': Eidgah Row's other end, the lane from inside (every Harsh Nagar stage) */
export function buildEidgahRow(world: CollisionWorld | null, part: 'home' | 'lane' = 'home'): THREE.Group {
  const home = part === 'home';
  const g = new THREE.Group();
  g.name = home ? 'eidgah_row' : 'eidgah_lane';
  let seed = 1;
  const add = <T extends THREE.Object3D>(o: T): T => { g.add(o); return o; };
  /** a rough block: its foot's middle at (x, y, z) */
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ry = 0, o?: RoughOpts): THREE.Mesh => {
    const thin = Math.min(w, h, d);
    const geo = thin < 0.07 ? new THREE.BoxGeometry(w, h, d) : roughBox(w, h, d, seed++, { edge: Math.min(0.035, thin * 0.12), jitter: Math.min(0.03, thin * 0.05), chip: 0.2, ...o });
    const b = new THREE.Mesh(geo, m);
    b.position.set(x, y + h / 2, z);
    b.rotation.y = ry;
    b.castShadow = b.receiveShadow = true;
    return add(b);
  };
  /** a true box with UVs (for a picture on it) */
  const tbox = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, ry = 0): THREE.Mesh => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y + h / 2, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true;
    return add(b);
  };
  const plane = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, ry: number): THREE.Mesh => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z); p.rotation.y = ry;
    return add(p);
  };
  const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 10): THREE.Mesh => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m);
    c.position.set(x, y + h / 2, z); c.castShadow = true;
    return add(c);
  };
  const solid = (pts: P2[], h: number, thin = false) => world?.addWall(pts, h, false, h, thin);
  const std = (color: string, rough = 0.95, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  const tex = (map: THREE.Texture, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.9, ...extra });
  const cut = (map: THREE.Texture, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.7, alphaTest: 0.5, side: THREE.DoubleSide, ...extra });
  // worn paint on plaster: each colour once
  const paints = new Map<string, THREE.MeshStandardMaterial>();
  const paint = (color: string, o: Grime = {}): THREE.MeshStandardMaterial => {
    const k = color + JSON.stringify(o);
    let m = paints.get(k);
    if (!m) paints.set(k, (m = grimeMat({ color, roughness: 1 }, { streak: 0.9, dirt: 0.75, crack: 0.6, grain: 0.8, bump: 1.6, edge: 0.7, ...o })));
    return m;
  };
  const white = paint('#e4e0d4', { streak: 1 }), orange = paint('#cf7f30'), cement = paint('#8f8c86', { dirt: 0.9 }), cementLight = paint('#b3afa5');
  const bare = grimeMat({ color: '#a0563e', roughness: 1 }, { brick: true, dirt: 0.8, crack: 0.5, bump: 2, streak: 0.6 });
  const slab = paint('#c2bcb0', { dirt: 0.9 });
  const dark = std('#121416', 0.5);
  const iron = std('#2a2a2c', 0.6, { metalness: 0.5 });
  const rusty = paint('#6e4a36', { dirt: 1 });
  const trees: TreeSpot[] = [];
  const shrubs: ShrubLump[] = [];
  const platforms: [number, number, number, string, number][] = [];
  const bikes = new Map<string, THREE.Matrix4[]>();
  const park = (kind: string, x: number, z: number, h: number, hw = 0.85, len = 3.9) => {
    let l = bikes.get(kind); if (!l) bikes.set(kind, (l = []));
    l.push(new THREE.Matrix4().makeRotationY(h).setPosition(x, 0, z));
    world?.addWall(boxRing(x, z, hw * 2, len, h), 1.3, false);
  };

  // ---- pieces of a street, on a wall's face
  const faceN = (a: number, b: number, f: number): Face => ({ ox: a, oz: f, ux: 1, uz: 0, nx: 0, nz: -1, len: b - a });      // looks north, onto the lane
  const ryOf = (F: Face) => Math.atan2(-F.uz, F.ux);
  const on = (F: Face, s: number, out: number): [number, number] => [F.ox + F.ux * s + F.nx * out, F.oz + F.uz * s + F.nz * out];
  /** a block on the face: `s` along it (its middle), y its foot, `out` its middle's distance out from the wall */
  const fb = (F: Face, w: number, h: number, d: number, m: THREE.Material, s: number, y: number, out: number) => { const [x, z] = on(F, s, out); return box(w, h, d, m, x, y, z, ryOf(F)); };
  const fplane = (F: Face, w: number, h: number, m: THREE.Material, s: number, y: number, out = 0.02) => { const [x, z] = on(F, s, out); return plane(w, h, m, x, y, z, Math.atan2(F.nx, F.nz)); };
  /** a door of sheet iron or planks in a frame, a step before it, a lintel shade over it */
  const door = (F: Face, s: number, col: string, w = 0.95, h = 2.0, shade = true) => {
    fb(F, w + 0.24, h + 0.14, 0.1, slab, s, 0.12, 0.03);
    const d = fb(F, w, h, 0.05, std(col, 0.55, { metalness: 0.35 }), s, 0.14, 0.085);
    fb(F, w / 2 - 0.03, h - 0.3, 0.012, std(col, 0.7, { metalness: 0.2 }), s - w / 4, 0.28, 0.115).material = d.material;
    fb(F, 0.14, 0.03, 0.03, iron, s + w * 0.3, 1.1, 0.12);                           // the bolt
    fb(F, w + 0.5, 0.14, 0.55, cementLight, s, 0, 0.3, );                              // the step
    if (shade) fb(F, w + 0.7, 0.09, 0.6, slab, s, h + 0.32, 0.3);
  };
  /** a window: set in, a frame round it, iron bars, a shade over it */
  const win = (F: Face, s: number, y: number, w = 0.9, h = 1.0, shutters?: string) => {
    fb(F, w + 0.2, h + 0.2, 0.08, slab, s, y - 0.1, 0.02);
    fb(F, w, h, 0.05, dark, s, y, 0.05);
    for (let i = 1; i < 5; i++) { const [x, z] = on(F, s - w / 2 + (i * w) / 5, 0.09); cyl(0.012, 0.012, h, iron, x, y, z, 5); }
    fb(F, w, 0.03, 0.03, iron, s, y + h / 2, 0.09);
    fb(F, w + 0.5, 0.08, 0.45, slab, s, y + h + 0.14, 0.24);
    if (shutters) for (const e of [-1, 1]) { const sh = fb(F, w / 2, h, 0.03, std(shutters, 0.8), s + e * (w / 2 + w / 4 - 0.04), y, 0.07); sh.rotation.y += e * 0.25; }
  };
  /** plaster fallen off: a ragged patch of bare brick showing */
  const patch = (F: Face, s: number, y: number, w: number, h: number) => fb(F, w, h, 0.03, bare, s, y, 0.012).geometry = roughBox(w, h, 0.03, seed++, { edge: 0.012, jitter: Math.min(w, h) * 0.18, chip: 0.6 });
  /** a rainwater pipe down the wall, and a stain below its mouth */
  const pipe = (F: Face, s: number, h: number, col = '#7a7468') => { const [x, z] = on(F, s, 0.07); cyl(0.045, 0.045, h - 0.3, std(col, 0.7), x, 0.3, z, 7); fb(F, 0.12, 0.05, 0.05, iron, s, h * 0.5, 0.06); };
  /** an electricity meter and its cable up the wall */
  const meter = (F: Face, s: number, y = 1.6) => { fb(F, 0.3, 0.38, 0.12, std('#b9bdb8', 0.5), s, y, 0.07); fb(F, 0.025, 2.2, 0.025, dark, s + 0.1, y + 0.38, 0.03); };
  /** a ledge with potted plants along it */
  const pots = (F: Face, s0: number, n: number, y: number, out: number, step = 0.7) => {
    for (let i = 0; i < n; i++) {
      const [x, z] = on(F, s0 + i * step, out), r = 0.13 + rnd(seed++) * 0.08;
      cyl(r, r * 0.7, r * 1.5, paint('#a9553a', { streak: 0.2 }), x, y, z, 9);
      shrubs.push([x, y + r * 1.5 + 0.22, z, 0.2 + rnd(seed) * 0.16, rnd(seed * 3)]);
    }
  };
  /** a parapet round a flat roof, a coping on it; `open`: the sides with none */
  const parapet = (a: number, b: number, z0: number, z1: number, y: number, m: THREE.Material, h = 0.55) => {
    const t = 0.16;
    box(b - a, h, t, m, (a + b) / 2, y, z0 + t / 2); box(b - a, h, t, m, (a + b) / 2, y, z1 - t / 2);
    box(t, h, z1 - z0, m, a + t / 2, y, (z0 + z1) / 2); box(t, h, z1 - z0, m, b - t / 2, y, (z0 + z1) / 2);
    box(b - a + 0.1, 0.06, t + 0.1, slab, (a + b) / 2, y + h, z0 + t / 2);
  };
  /** a house's body: a stained plinth, the walls, a roof slab's edge; solid */
  const body = (a: number, b: number, z0: number, z1: number, h: number, m: THREE.Material, y = 0) => {
    const w = b - a, d = z1 - z0, cx = (a + b) / 2, cz = (z0 + z1) / 2;
    box(w, h, d, m, cx, y, cz, 0, { edge: 0.03, jitter: 0.035, chip: 0.3 });
    if (y === 0) { box(w + 0.1, 0.4, d + 0.1, paint('#6f6a62', { dirt: 1 }), cx, 0, cz); solid(ring(a, b, z0, z1), h); }
    box(w + 0.24, 0.13, d + 0.24, slab, cx, y + h, cz);
  };
  const tank = (x: number, y: number, z: number, col = '#16181c') => {
    cyl(0.5, 0.52, 1.05, std(col, 0.5), x, y, z, 16);
    for (const k of [0.3, 0.6, 0.9]) cyl(0.53, 0.53, 0.04, std(col, 0.5), x, y + k, z, 16);
    cyl(0.22, 0.3, 0.12, std(col, 0.5), x, y + 1.05, z, 12);
  };
  /** a sack, slumped */
  const sack = (x: number, z: number, y = 0, col = '#b9a988') => { const s = add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 9, 6), std(col, 1))); s.scale.set(1, 0.6, 1.5); s.position.set(x, y + 0.17, z); s.rotation.y = rnd(seed++) * 3; s.castShadow = true; };
  /** bricks stacked, some fallen */
  const bricks = (x: number, z: number, n = 14) => { for (let i = 0; i < n; i++) { const l = Math.floor(i / 5); box(0.23, 0.075, 0.11, bare, x + (i % 5) * 0.12 * (l % 2 ? 0 : 1) + (rnd(seed) - 0.5) * 0.05, l * 0.076, z + (i % 5) * 0.12 * (l % 2 ? 1 : 0), l % 2 ? Math.PI / 2 : 0); } };
  /** a wire slung between two points, sagging */
  const wire = (a: [number, number, number], b: [number, number, number], sag = 0.5) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t)); }
    add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.012, 3), dark));
  };
  /** an old pole of rusted pipe or rail */
  const pole = (x: number, z: number, h = 8) => { cyl(0.07, 0.1, h, std('#5d4034', 0.8, { metalness: 0.3 }), x, 0, z, 7); box(1.5, 0.08, 0.08, std('#5d4034', 0.8), x, h - 0.5, z, 0.4); world?.addPost(x, z, 0.12, h); return [x, h - 0.45, z] as [number, number, number]; };
  /** ground lumped up: earth, rubble; r its radius, h its height */
  const mound = (x: number, z: number, rx: number, rz: number, h: number, m: THREE.Material, ry = 0) => {
    const full = new THREE.PlaneGeometry(2, 2, 14, 14);
    const p = full.getAttribute('position') as THREE.BufferAttribute;
    const s0 = seed++;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i), r = Math.hypot(u, v);
      const n = rnd(s0 + Math.round(u * 7) * 3.1 + Math.round(v * 7) * 17.3);
      const fall = Math.max(0, 1 - r * r) ** 1.3;
      p.setZ(i, fall * h * (0.55 + n * 0.9) - (r > 1 ? 0.2 : 0));
      p.setX(i, u * rx + (n - 0.5) * 0.3); p.setY(i, v * rz + (rnd(s0 + i) - 0.5) * 0.3);
    }
    full.rotateX(-Math.PI / 2); full.computeVertexNormals();
    const me = add(new THREE.Mesh(full, m));
    me.position.set(x, 0.02, z); me.rotation.y = ry; me.receiveShadow = true;
  };
  const stones = (x: number, z: number, n: number, spread: number, m: THREE.Material, size = 0.2) => {
    for (let i = 0; i < n; i++) { const a = rnd(seed++) * 6.3, r = Math.sqrt(rnd(seed)) * spread, s = size * (0.4 + rnd(seed * 2) * 1.2); box(s, s * 0.6, s * 0.8, m, x + Math.cos(a) * r, -s * 0.1, z + Math.sin(a) * r, a, { edge: s * 0.25, jitter: s * 0.15, chip: 0.7 }); }
  };
  const earth = grimeMat({ color: '#a8957a', roughness: 1 }, { dirt: 1, grain: 1, bump: 2, crack: 0.8 });

  // ---------------- across BS Park Lane, by the junction: the low grey wall, a paan stall, two tree rings
  if (home) {
    const u: P2 = [0.562, 0.827], n: P2 = [0.827, -0.562];          // BS Park Lane's way (to the south-east) and its east
    const J: P2 = [353, -437];
    const at = (s: number, o: number): P2 => [J[0] + u[0] * s + n[0] * o, J[1] + u[1] * s + n[1] * o];
    const ry = Math.atan2(u[0], u[1]) + Math.PI / 2;
    for (let s = -10; s < 18; s += 4.2) {
      const [x, z] = at(s + 2.1, -7.0), [px, pz] = at(s, -7.0);
      box(4.0, 1.25, 0.3, cement, x, 0, z, ry);
      box(0.42, 1.42, 0.44, cement, px, 0, pz, ry);
      box(3.3, 0.8, 0.05, paint('#6d6a64'), x + n[0] * 0.17, 0.25, z + n[1] * 0.17, ry);
      box(4.2, 0.07, 0.4, cementLight, x, 1.25, z, ry);
    }
    solid([at(-10, -7.2), at(18, -7.2), at(18, -6.8), at(-10, -6.8)], 1.3, true);
    const [sx, sz] = at(6, -6.1);
    box(1.7, 1.1, 0.75, paint('#4a3a2c', { dirt: 1 }), sx, 0.3, sz, ry);
    box(1.8, 0.07, 0.95, paint('#5a4030'), sx, 1.4, sz, ry);
    for (const e of [-0.7, 0.7]) for (const f of [-0.28, 0.28]) box(0.06, 0.3, 0.06, iron, sx + u[0] * e + n[0] * f, 0, sz + u[1] * e + n[1] * f);
    plane(1.6, 0.8, tex(packetsTex()), sx + n[0] * 0.39, 1.9, sz + n[1] * 0.39, Math.atan2(n[0], n[1]));
    const can = tbox(2.3, 0.03, 1.5, std('#a83038', 0.85, { side: THREE.DoubleSide }), sx + n[0] * 0.3, 2.3, sz + n[1] * 0.3, ry);
    can.rotation.z = 0.0; can.rotateX(-0.14);
    for (const e of [-1, 1]) cyl(0.03, 0.035, 2.25, std('#7a6848'), sx + u[0] * e * 1.05 + n[0] * 0.95, 0, sz + u[1] * e * 1.05 + n[1] * 0.95, 6);
    const [cx, cz] = at(9.5, -5.6);
    box(0.5, 0.3, 0.35, std('#c8402a', 0.7), cx, 0, cz, ry + 0.3);
    world?.addPost(sx, sz, 0.8, 1.6);
    stones(...at(-3, -5.8), 8, 1.2, cement, 0.25);
    for (const s of [0.5, 13]) {
      const [x, z] = at(s, -5.4);
      const r = add(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.5, 14, 1, true), paint('#d9805a')));
      r.position.set(x, 0.25, z);
      const top = add(new THREE.Mesh(new THREE.RingGeometry(0.58, 0.76, 14), paint('#d9805a')));
      top.rotation.x = -Math.PI / 2; top.position.set(x, 0.5, z);
      const soil = add(new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), earth));
      soil.rotation.x = -Math.PI / 2; soil.position.set(x, 0.4, z);
      cyl(0.025, 0.04, 2.4, std('#6b5a48'), x, 0.4, z, 5);
      shrubs.push([x, 2.9, z, 0.7, 0.5], [x + 0.3, 2.5, z - 0.2, 0.5, 0.3], [x - 0.2, 2.3, z + 0.2, 0.4, 0.7]);
      world?.addPost(x, z, 0.78, 0.5);
    }
  }

  // ---------------- the generator yard (BS Park Lane's east side, under the viaduct)
  if (home) {
    const u: P2 = [0.562, 0.827], n: P2 = [0.827, -0.562];
    const ry = Math.atan2(u[0], u[1]) + Math.PI / 2;
    const J: P2 = [353, -437];
    const at = (s: number, o: number): P2 => [J[0] + u[0] * s + n[0] * o, J[1] + u[1] * s + n[1] * o];
    const s0 = 2, s1 = 18.5, o = 6.2, L = s1 - s0;
    const [mx, mz] = at((s0 + s1) / 2, o);
    const strip = stripTex(); strip.repeat.set(L / 3, 0.6);
    tbox(L, 0.55, 0.45, tex(strip), mx, 0, mz, ry);
    box(L + 0.1, 0.06, 0.52, slab, mx, 0.55, mz, ry);
    const rail = railTex('#8a96a2', 10); rail.repeat.set(L / 2.2, 1);
    plane(L, 2.0, cut(rail, { metalness: 0.4 }), mx, 1.6, mz, ry);
    const vm = std('#d9a030', 0.6);
    for (let s = s0 + 1.5; s < s1 - 1; s += 3.2) for (const e of [-1, 1]) {
      const [x, z] = at(s + e * 0.6, o - 0.18);
      const c = add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 8), vm));
      c.position.set(x, 1.65, z); c.rotation.y = ry; c.rotation.z = e * 0.3;
    }
    for (const s of [s0, s1]) { const [x, z] = at(s, o); box(0.5, 2.3, 0.5, cementLight, x, 0, z, ry); }
    solid([at(s0, o - 0.3), at(s1, o - 0.3), at(s1, o + 0.3), at(s0, o + 0.3)], 2.5, true);
    { const [x, z] = at((s0 + s1) / 2, o + 9.5); box(L, 2.4, 0.25, cementLight, x, 0, z, ry); }
    // a concrete floor, oil on it
    { const [x, z] = at((s0 + s1) / 2, o + 4.7); box(L, 0.1, 9.2, paint('#8a867c', { dirt: 1 }), x, 0, z, ry); }
    const green = std('#2f9a7c', 0.5, { metalness: 0.25 }), greenDark = std('#1f6a56', 0.6);
    for (const [s, w] of [[5.5, 3.4], [9.6, 3.4], [14.0, 3.6]] as [number, number][]) {
      const [x, z] = at(s, o + 4.2);
      tbox(w, 2.0, 1.7, green, x, 0.25, z, ry);
      box(w + 0.1, 0.25, 1.8, std('#33383a', 0.7), x, 0, z, ry);                       // the skid
      tbox(w + 0.04, 0.12, 1.74, std('#e8e8e4', 0.5), x, 1.75, z, ry);
      for (const e of [-1, 0, 1]) { const [dx, dz] = [x + u[0] * e * w * 0.3 - n[0] * 0.86, z + u[1] * e * w * 0.3 - n[1] * 0.86]; tbox(w * 0.26, 1.5, 0.03, greenDark, dx, 0.45, dz, ry); box(0.03, 0.2, 0.05, std('#c9c9c4', 0.4, { metalness: 0.7 }), dx + u[0] * 0.3, 1.1, dz + u[1] * 0.3 - n[1] * 0.02, ry); }
      const [lx, lz] = [x + u[0] * (w / 2 + 0.02), z + u[1] * (w / 2 + 0.02)];
      tbox(0.03, 1.2, 1.3, std('#22262a', 0.6), lx, 0.6, lz, ry);                     // the louvres at its end
      box(0.6, 0.4, 0.6, std('#9a9a96', 0.5, { metalness: 0.6 }), x, 2.25, z, ry);
      const ex = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.6, 10), paint('#a9a59a', { dirt: 1 })));
      ex.rotation.z = Math.PI / 2; ex.rotation.y = ry; ex.position.set(x, 2.5, z);
      world?.addWall(boxRing(x, z, w, 1.7, ry), 2.3, false);
    }
    for (const [s, oo, c] of [[3.2, 2.2, '#2860b0'], [3.9, 2.5, '#2860b0'], [4.0, 1.7, '#3a3e42']] as [number, number, string][]) { const [x, z] = at(s, o + oo); cyl(0.29, 0.29, 0.88, std(c, 0.5), x, 0, z, 14); cyl(0.3, 0.3, 0.03, std(c, 0.5), x, 0.6, z, 14); }
    const [tx, tz] = at(19.6, 5.0);
    trees.push([tx, tz, 0.31, TREE.neem]);
    world?.addPost(tx, tz, 0.35, 6);
    // the clothes seller: a low brick platform, his sheet of clothes on it, a line of clothes hung behind
    const [cx, cz] = at(20.6, 3.0);
    box(2.7, 0.28, 1.5, bare, cx, 0, cz, ry);
    const sheet = add(new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.3, 8, 4), tex(clothesTex())));
    { const p = sheet.geometry.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, rnd(i * 3.3) * 0.03); sheet.geometry.computeVertexNormals(); }
    sheet.rotation.x = -Math.PI / 2; sheet.rotation.z = ry; sheet.position.set(cx, 0.3, cz);
    const cols = ['#5a3a4a', '#2a2a3a', '#7a5a5a', '#3a4a6a', '#c8c0b0', '#4a3a2a', '#6a2a2a'];
    const [w0x, w0z] = at(18.8, 4.4), [w1x, w1z] = at(21.6, 4.4);
    wire([w0x, 1.95, w0z], [w1x, 1.95, w1z], 0.1);
    for (let i = 0; i < 7; i++) {
      const [hx, hz] = at(19.1 + i * 0.36, 4.4);
      const c = tbox(0.3, 0.8 + rnd(i) * 0.4, 0.03, std(cols[i], 1), hx, 1.0 - rnd(i) * 0.2, hz, ry);
      c.rotation.z = (rnd(i * 5) - 0.5) * 0.06;
    }
  }

  // ---------------- the cream house behind the yard (two floors, orange bands, a black water tank)
  if (home) {
    const [x0, z0] = CREAM[0], [x1, z1] = CREAM[2];
    const cream = paint('#e3d8bb');
    body(x0, x1, z0, z1, 3.1, cream);
    body(x0, x1, z0, z1, 3.1, cream, 3.23);
    box(x1 - x0 + 0.5, 0.2, z1 - z0 + 0.5, orange, (x0 + x1) / 2, 3.08, (z0 + z1) / 2);
    box(x1 - x0 + 0.5, 0.2, z1 - z0 + 0.5, orange, (x0 + x1) / 2, 6.3, (z0 + z1) / 2);
    parapet(x0, x1, z0, z1, 6.5, cream, 0.7);
    const F: Face = { ox: x0, oz: z1, ux: 1, uz: 0, nx: 0, nz: 1, len: x1 - x0 };     // its south face, to the lane
    for (const s of [1.6, 4.4, 7.2]) { win(F, s, 4.3, 1.0, 1.2); win(F, s, 1.3, 1.0, 1.1); }
    pipe(F, 0.3, 6.4); patch(F, 3.0, 0.5, 1.1, 0.7); patch(F, 6.2, 3.5, 0.8, 0.5);
    tank(x0 + 2, 6.5, z0 + 2);
    box(1.8, 2.1, 1.8, cream, x1 - 1.6, 6.5, z0 + 1.6);
    // its wall to the lane: white, orange pilasters, wire along the top
    for (const px of [x0, (x0 + x1) / 2, x1]) box(0.42, 2.15, 0.34, orange, px, 0, z1 + 0.6);
    box(x1 - x0, 2.0, 0.22, white, (x0 + x1) / 2, 0, z1 + 0.6);
    solid(ring(x0, x1, z1 + 0.5, z1 + 0.72), 2, true);
  }

  // ---------------- Shri Shani Dham, on the corner
  if (home) {
    const [x0, z0] = TEMPLE[0], [x1, z1] = TEMPLE[2];
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = 3.0;
    const salmon = paint('#e98d72', { streak: 0.5, dirt: 0.5 });
    const red = paint('#d8401c', { streak: 0.3, dirt: 0.4, crack: 0.2 });
    const tile = std('#dcdad4', 0.35);
    box(w + 0.4, 0.3, d + 0.6, tile, cx, 0, cz + 0.15);
    box(w * 0.55, 0.15, 0.5, tile, x0 + w * 0.45, 0, z1 + 0.6);
    box(w, H, 0.25, salmon, cx, 0.3, z0 + 0.12);
    box(0.25, H, d, salmon, x1 - 0.12, 0.3, cz);
    box(1.6, H, 0.25, salmon, x0 + 0.8, 0.3, z1 - 0.12);
    box(0.25, H, 1.4, salmon, x0 + 0.12, 0.3, z0 + 0.7);
    tbox(w - 0.5, H - 0.2, d - 0.5, std('#2a120c', 1), cx + 0.1, 0.3, cz);
    // inside: the black stone on its seat, garlanded, lamps before it
    tbox(1.3, 0.5, 0.7, std('#b0301c', 0.8), cx + 0.6, 0.3, z1 - 1.3);
    cyl(0.16, 0.24, 0.8, std('#101012', 0.35), cx + 0.6, 0.8, z1 - 1.3, 9);
    tbox(1.0, 0.07, 0.07, std('#e8a020', 0.8), cx + 0.6, 1.35, z1 - 1.25);
    tbox(0.5, 0.3, 0.05, new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff9a40', emissiveIntensity: 1.2 }), cx + 0.6, 0.85, z1 - 0.9);
    const lat = latticeTex(); lat.repeat.set(3, 1.6);
    const latM = cut(lat, { metalness: 0.3 });
    const lf = w - 1.6, ld = d - 1.4;
    plane(lf, H - 0.8, latM, x0 + 1.6 + lf / 2, 0.3 + 0.8 + (H - 0.8) / 2, z1 - 0.06, 0);
    plane(ld, H - 0.8, latM, x0 + 0.06, 0.3 + 0.8 + (H - 0.8) / 2, z0 + 1.4 + ld / 2, Math.PI / 2);
    box(lf, 0.8, 0.22, red, x0 + 1.6 + lf / 2, 0.3, z1 - 0.12);
    box(0.22, 0.8, ld, red, x0 + 0.12, 0.3, z0 + 1.4 + ld / 2);
    for (const px of [x0 + 1.6, x0 + 1.6 + lf / 2, x1 - 0.1]) box(0.16, H, 0.2, red, px, 0.3, z1 - 0.1);
    box(0.2, H, 0.16, red, x0 + 0.1, 0.3, z1 - 0.1);
    const sun = add(new THREE.Mesh(new THREE.CircleGeometry(0.4, 20, 0, Math.PI), std('#e2b040', 0.4, { metalness: 0.6 })));
    sun.position.set(x0 + 2.4, 2.3, z1 + 0.01);
    cyl(0.012, 0.012, 0.3, iron, x0 + 2.9, 2.72, z1 + 0.22, 4);
    const globe = add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshStandardMaterial({ color: '#f4ead0', emissive: '#ffe8b0', emissiveIntensity: 0.5, roughness: 0.3 })));
    globe.position.set(x0 + 2.9, 2.55, z1 + 0.22);
    const cloth = tbox(0.3, 0.7, 0.02, std('#d0202a', 1), x0 + 1.75, 1.8, z1 + 0.04); cloth.rotation.z = 0.1;
    box(w + 1.0, 0.18, d + 1.0, cementLight, cx, H + 0.3, cz + 0.1);
    const fascia = tex(textTex(1024, 64, '#f1efea', [['ॐ नीलांजन समाभासं रविपुत्रं यमाग्रजम् ।  श्री शनि धाम', '#1a1a1a', 40]]));
    plane(w + 1.0, 0.42, fascia, cx, H + 0.69, cz + d / 2 + 0.61, 0);
    plane(d + 1.0, 0.42, fascia, x0 - 0.51, H + 0.69, cz + 0.1, -Math.PI / 2);
    box(w + 0.96, 0.42, d + 0.96, paint('#e9e7e0'), cx, H + 0.48, cz + 0.1);
    const grey = paint('#bdbcb8', { dirt: 0.9 });
    box(w + 0.6, 0.35, d + 0.6, grey, cx, H + 0.9, cz + 0.1);
    for (let i = 0; i < 5; i++) { const tall = i % 2 === 0; box(0.9, tall ? 0.9 : 0.5, 0.3, grey, x0 + 0.2 + i * (w - 0.4) / 4, H + 1.25, z1 + 0.25); if (tall) box(0.5, 0.3, 0.3, grey, x0 + 0.2 + i * (w - 0.4) / 4, H + 2.15, z1 + 0.25); }
    for (let i = 0; i < 3; i++) box(0.3, i === 1 ? 0.9 : 0.55, 0.9, grey, x0 - 0.15, H + 1.25, z0 + 0.6 + i * (d - 1.2) / 2);
    const sx = x1 - 1.3, sz = z0 + 1.4, top = H + 1.25;
    tbox(0.9, 0.9, 0.9, std('#3a4a52', 0.15, { metalness: 0.4 }), sx, top, sz);
    for (const [ex, ez] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) box(0.09, 1.4, 0.09, red, sx + ex, top, sz + ez);
    box(1.3, 0.1, 1.3, red, sx, top + 1.4, sz);
    const pyr = add(new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.3, 4), red));
    pyr.position.set(sx, top + 2.15, sz); pyr.rotation.y = Math.PI / 4;
    const f = flag(1.4, 0.1); f.position.set(sx, top + 2.7, sz); g.add(f);
    (f.children[1] as THREE.Mesh).material = std('#d42a1a', 0.9, { side: THREE.DoubleSide });
    plane(0.8, 1.0, tex(darbarTex()), x1 + 0.02, 1.6, cz - 0.4, Math.PI / 2);
    // flowers and a diya's soot at the step, the tree's leaves blown against it
    for (let i = 0; i < 9; i++) { const m = add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 5, 4), std(i % 2 ? '#e8a020' : '#d0402a', 1))); m.position.set(x0 + 2 + rnd(i) * 2.4, 0.33, z1 + 0.3 + rnd(i * 3) * 0.3); }
    solid(TEMPLE, 4.5);
  }

  // ---------------- the arch over the lane
  if (home) {
    const ax = 381.3, zs = -407.9, zn = -414.5, H = 4.3, span = zs - zn;
    const maroon = paint('#8b3b30', { dirt: 0.9 });
    const poster = tex(godPoster());
    for (const pz of [zs, zn]) {
      box(0.55, H, 0.55, maroon, ax, 0, pz, 0, { edge: 0.03, jitter: 0.02, chip: 0.5 });
      box(0.6, 1.1, 0.6, paint('#e2d8cc', { dirt: 1, crack: 1 }), ax, 0, pz, 0, { edge: 0.04, jitter: 0.03, chip: 0.8 });
      box(0.75, 0.12, 0.75, maroon, ax, H - 0.5, pz);
      world?.addPost(ax, pz, 0.3, H);
      plane(0.42, 1.26, poster, ax - 0.29, 2.6, pz, -Math.PI / 2);
      plane(0.42, 1.26, poster, ax + 0.29, 2.6, pz, Math.PI / 2);
      plane(0.4, 0.5, tex(billTex(pz > -410 ? 0.7 : 0.2)), ax - 0.305, 1.45, pz, -Math.PI / 2);
      plane(0.36, 0.45, tex(billTex(0.4)), ax - 0.305, 0.85, pz + 0.04, -Math.PI / 2).rotation.z = 0.05;
    }
    box(0.62, 0.55, span + 1.4, maroon, ax, H, (zs + zn) / 2, 0, { edge: 0.03, jitter: 0.015, chip: 0.4 });
    box(0.8, 0.14, span + 1.7, maroon, ax, H + 0.55, (zs + zn) / 2);
    stones(ax + 0.6, zs + 0.5, 6, 0.6, bare, 0.16);
  }

  // ---------------- the substation's wall, gate, board; inside, the transformers
  if (home) {
    const [x0, z0] = SUB[0], [x1, z1] = SUB[2];
    const fz = z1, gx0 = 397.6, gx1 = 401.2, H = 2.3;
    const seg = (a: number, b: number, z: number) => {
      if (b - a < 0.1) return;
      for (let x = a; x < b - 0.01; x += 3.0) { const e = Math.min(b, x + 3.0); box(e - x, H, 0.22, white, (x + e) / 2, 0, z, 0, { edge: 0.02, jitter: 0.02, chip: 0.3 }); }
      for (let x = a; x <= b + 0.01; x += 3.0) box(0.42, H + 0.08, 0.32, orange, Math.min(x, b), 0, z);
      box(b - a, 0.25, 0.3, paint('#77726a', { dirt: 1 }), (a + b) / 2, 0, z);
      solid([[a, z - 0.12], [b, z - 0.12], [b, z + 0.12], [a, z + 0.12]], H, true);
    };
    seg(x0, gx0, fz); seg(gx1, x1, fz);
    box(0.22, H, z1 - z0, white, x0, 0, (z0 + z1) / 2);
    box(0.22, H, z1 - z0, white, x1, 0, (z0 + z1) / 2);
    for (let z = z0; z < z1; z += 4.8) box(0.3, H + 0.08, 0.42, orange, x1, 0, z);
    box(x1 - x0, H, 0.22, white, (x0 + x1) / 2, 0, z0);
    solid([[x0 - 0.12, z0], [x0 + 0.12, z0], [x0 + 0.12, z1], [x0 - 0.12, z1]], H, true);
    solid([[x1 - 0.12, z0], [x1 + 0.12, z0], [x1 + 0.12, z1], [x1 - 0.12, z1]], H, true);
    solid([[x0, z0 - 0.12], [x1, z0 - 0.12], [x1, z0 + 0.12], [x0, z0 + 0.12]], H, true);
    // barbed wire on cranked posts along the front
    let last: [number, number, number] | null = null;
    for (let x = x0 + 0.6; x < x1; x += 2.4) {
      if (x > gx0 - 0.2 && x < gx1 + 0.2) { last = null; continue; }
      const p = tbox(0.04, 0.6, 0.04, std('#7a7a78'), x, H, fz); p.rotation.x = 0.35;
      const here: [number, number, number] = [x, H + 0.55, fz + 0.1];
      if (last) { wire(last, here, 0.04); wire([last[0], last[1] - 0.2, last[2] - 0.07], [x, H + 0.35, fz + 0.03], 0.04); }
      last = here;
    }
    const bars = cut(barsTex(), { metalness: 0.4 });
    for (const [hx, dir] of [[gx0, 1], [gx1, -1]] as [number, number][]) {
      box(0.5, H + 0.4, 0.5, orange, hx - dir * 0.25, 0, fz);
      const leaf = add(new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.1), bars));
      const a = 1.15;
      leaf.position.set(hx + dir * Math.cos(a) * 0.875, 1.08, fz - Math.sin(a) * 0.875);
      leaf.rotation.y = dir > 0 ? a : Math.PI - a;
    }
    const board = tex(textTex(512, 256, '#efd99a', [['आदर्श उपकेन्द्र', '#1a1a1a', 64], ['33/11 के.वी. बी.एस. पार्क', '#1a1a1a', 40], ['कानपुर', '#1a1a1a', 36]], '#1a1a1a'));
    const bd = plane(1.5, 0.75, board, gx1 + 1.4, 1.65, fz + 0.35, 0); bd.rotation.z = -0.04;
    for (const e of [-0.6, 0.6]) cyl(0.025, 0.025, 2.0, std('#4a4a48'), gx1 + 1.4 + e, 0, fz + 0.33, 5);
    const steel = std('#8d9698', 0.5, { metalness: 0.5 });
    const ins = std('#6b4a32', 0.35);
    for (const [tx, tz] of [[394.5, -425], [399, -427], [404, -425], [396, -436], [403, -436]] as P2[]) {
      tbox(2.0, 2.0, 1.4, steel, tx, 0.3, tz);
      for (let i = 0; i < 7; i++) { tbox(0.05, 1.6, 0.5, steel, tx - 0.84 + i * 0.28, 0.5, tz + 0.95); tbox(0.05, 1.6, 0.5, steel, tx - 0.84 + i * 0.28, 0.5, tz - 0.95); }
      cyl(0.3, 0.3, 0.9, steel, tx + 0.5, 2.3, tz - 0.3, 10).rotation.z = Math.PI / 2;      // the conservator
      for (const ex of [-0.6, 0, 0.6]) { for (let k = 0; k < 5; k++) cyl(0.13 - k * 0.012, 0.15 - k * 0.012, 0.12, ins, tx + ex, 2.3 + k * 0.16, tz + 0.2, 8); }
      box(2.6, 0.3, 2.4, paint('#9a9890', { dirt: 1 }), tx, 0, tz);
      world?.addWall(boxRing(tx, tz, 2.1, 2.2, 0), 2.4, false);
    }
    const lat = std('#7a8486', 0.6, { metalness: 0.4 });
    const tops: [number, number, number][] = [];
    for (const fx of [393, 400, 407]) {
      for (const e of [-0.9, 0.9]) { tbox(0.14, 7.5, 0.14, lat, fx + e, 0, -431); for (let k = 0; k < 6; k++) { const b = tbox(0.05, 1.5, 0.05, lat, fx + e, k * 1.2, -431); b.rotation.x = k % 2 ? 0.2 : -0.2; } }
      tbox(2.2, 0.16, 0.16, lat, fx, 7.3, -431); tbox(2.2, 0.16, 0.16, lat, fx, 5.6, -431);
      for (const e of [-0.7, 0, 0.7]) for (let k = 0; k < 3; k++) cyl(0.09, 0.09, 0.1, ins, fx + e, 7.46 + k * 0.13, -431, 7);
      tops.push([fx, 7.85, -431]);
    }
    for (let i = 1; i < tops.length; i++) for (const e of [-0.7, 0, 0.7]) wire([tops[i - 1][0] + e, 7.85, -431], [tops[i][0] + e, 7.85, -431], 0.5);
    body(392.5, 397.5, -443.3, -439.7, 3.2, white);
    box(5.6, 0.3, 4.2, orange, 395, 3.2, -441.5);
    const gravel = add(new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), grimeMat({ color: '#9a958a', roughness: 1 }, { dirt: 1, grain: 1, bump: 2 })));
    gravel.rotation.x = -Math.PI / 2; gravel.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2); gravel.receiveShadow = true;
    trees.push([405.5, -419.5, 0.62, TREE.avenue], [393, -418.5, 0.14, TREE.neem]);
    // the kiosk: a rusted cabin on small wheels, sacking hung over its front, a roof of sacking and tin on crooked poles
    const kx = 404.4, kz = fz + 1.1;
    box(1.9, 1.7, 1.15, rusty, kx, 0.25, kz, 0.04);
    tbox(1.92, 0.05, 1.2, rusty, kx, 1.05, kz, 0.04);
    const sk = add(new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.9, 6, 3), std('#7a6a52', 1, { side: THREE.DoubleSide })));
    { const p = sk.geometry.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.03 + rnd(i) * 0.02); sk.geometry.computeVertexNormals(); }
    sk.position.set(kx, 1.45, kz + 0.62);
    for (const e of [-1, 1]) { const w = cyl(0.12, 0.12, 0.08, dark, kx + e * 0.75, 0.06, kz + 0.55, 10); w.rotation.x = Math.PI / 2; }
    for (const e of [-0.6, 0.6]) box(0.25, 0.22, 0.25, cementLight, kx + e, 0, kz);
    for (const [e, l] of [[-1.3, 0.05], [1.3, -0.07]]) { const p = cyl(0.035, 0.045, 2.35, std('#6b5a44', 1), kx + e, 0, kz + 0.9, 6); p.rotation.z = l; }
    const roof = add(new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.4, 10, 6), std('#857968', 1, { side: THREE.DoubleSide })));
    { const p = roof.geometry.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.2) * 0.07 + (rnd(i * 1.7) - 0.5) * 0.08 - Math.abs(p.getY(i)) * 0.06); roof.geometry.computeVertexNormals(); }
    roof.rotation.x = -Math.PI / 2 + 0.13; roof.position.set(kx, 2.3, kz + 0.2); roof.castShadow = true;
    for (let i = 0; i < 5; i++) { const s = cyl(0.02, 0.025, 3.2, std('#6b5a44', 1), kx - 1.5 + i * 0.1, 2.36, kz - 0.6 + i * 0.5, 5); s.rotation.z = Math.PI / 2; s.position.x = kx; }
    world?.addPost(kx, kz, 0.95, 2);
    const ban = plane(2.6, 1.5, tex(coachingTex()), 407.4, 1.25, fz + 0.13, 0); ban.rotation.z = 0.012;
    // the hand pump on its round apron, the wet running off it
    const apron = add(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.15, 14), cementLight));
    apron.position.set(408.6, 0.07, fz + 1.2);
    const wet = add(new THREE.Mesh(new THREE.CircleGeometry(1, 14), new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.25, transparent: true, opacity: 0.55 })));
    wet.rotation.x = -Math.PI / 2; wet.scale.set(1.6, 0.8, 1); wet.position.set(409.3, 0.045, fz + 1.9);
    const pm = std('#70787a', 0.55, { metalness: 0.5 });
    cyl(0.09, 0.11, 1.0, pm, 408.6, 0.15, fz + 1.2); cyl(0.12, 0.09, 0.22, pm, 408.6, 1.15, fz + 1.2);
    const handle = tbox(0.95, 0.045, 0.045, pm, 408.25, 1.25, fz + 1.2); handle.rotation.z = 0.35;
    tbox(0.06, 0.06, 0.4, pm, 408.6, 0.95, fz + 1.42);
    world?.addPost(408.6, fz + 1.2, 0.15, 1.2);
    // electricity poles by the gate with a transformer between, wires off to the houses
    const pa = pole(388.6, -415.4, 8.5), pb = pole(390.6, -415.4, 8.5);
    for (const y of [5.6, 7.8]) tbox(2.6, 0.1, 0.1, std('#5d4034'), 389.6, y, -415.4);
    tbox(1.2, 1.3, 0.9, steel, 389.6, 4.3, -415.4);
    for (let i = 0; i < 6; i++) tbox(0.04, 1.0, 0.3, steel, 389.1 + i * 0.2, 4.45, -414.85);
    box(0.45, 0.7, 0.25, std('#c9ccc8', 0.5), 388.6, 1.3, -415.15);
    wire(pa, [381.3, 4.9, -414.5], 0.5); wire(pb, [405, 6.5, -431], 1.2); wire(pb, [399.6, 6.2, -405], 0.9); wire(pa, [384, 3.4, -406.4], 0.7);
  }

  // ---------------- the big ground
  if (home) {
    const shape = new THREE.Shape(GROUND.map(([x, z]) => new THREE.Vector2(x, -z)));
    const t = dustTex(); t.repeat.set(1 / 22, 1 / 22);
    const m = add(new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ map: t, roughness: 1 })));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.035; m.receiveShadow = true;
    // the bank along the viaduct: tipped earth and rubble grown over with scrub
    for (let k = 0; k < 11; k++) {
      const s = k / 10, x = 410 + s * 66 + (rnd(k) - 0.5) * 4, z = -489 - s * 20 + (rnd(k * 3) - 0.5) * 4;
      mound(x, z, 5 + rnd(k * 2) * 3, 2.6 + rnd(k * 7), 0.7 + rnd(k * 5) * 0.9, earth, 0.3 + (rnd(k * 4) - 0.5));
      stones(x, z + 1.5, 7, 3.5, k % 2 ? cement : bare, 0.3);
      for (let i = 0; i < 4; i++) shrubs.push([x + (rnd(k * 7 + i) - 0.5) * 8, 0.6 + rnd(k + i) * 0.6, z - 1 + (rnd(k * 9 + i) - 0.5) * 3, 0.7 + rnd(k * i + 1) * 0.7, rnd(k * 11 + i)]);
      if (k % 3 === 1) trees.push([x + 2, z - 3.5, rnd(k * 13), TREE.small]);
    }
    // low heaps of rubbish and rubble at its edges, dry scrub here and there
    for (const [x, z] of [[413, -418.5], [431, -419.5], [406.5, -452], [458, -428], [440, -470], [420, -462]] as P2[]) {
      mound(x, z, 1.6 + rnd(x) * 1.2, 1.1 + rnd(z) * 0.8, 0.25 + rnd(x + z) * 0.25, earth, rnd(x * z) * 3);
      stones(x, z, 9, 1.6, rnd(x) < 0.5 ? cement : bare, 0.17);
      shrubs.push([x + 0.8, 0.35, z + 0.3, 0.45, rnd(x)]);
    }
    // an old roofless room out on it, bare brick, a fallen corner
    {
      const hx = 452, hz = -478;
      box(4.4, 3.0, 0.32, bare, hx, 0, hz - 2, 0, { edge: 0.05, jitter: 0.06, chip: 0.8 });
      box(1.5, 2.4, 0.32, bare, hx - 1.45, 0, hz + 2, 0, { edge: 0.05, jitter: 0.08, chip: 0.9 });
      box(1.3, 1.5, 0.32, bare, hx + 1.55, 0, hz + 2, 0, { edge: 0.05, jitter: 0.1, chip: 1 });
      box(0.32, 3.0, 4.0, bare, hx - 2.05, 0, hz, 0, { edge: 0.05, jitter: 0.06, chip: 0.8 });
      box(0.32, 1.1, 2.2, bare, hx + 2.05, 0, hz + 0.9, 0, { edge: 0.05, jitter: 0.1, chip: 1 });
      box(0.32, 2.7, 1.7, bare, hx + 2.05, 0, hz - 1.15, 0, { edge: 0.05, jitter: 0.08, chip: 0.9 });
      const rf = box(4.6, 0.2, 2.2, paint('#8a7e70', { dirt: 1, crack: 1 }), hx - 0.1, 2.95, hz - 1.0, 0, { edge: 0.05, jitter: 0.05, chip: 0.9 }); rf.rotation.z = 0.06;
      stones(hx + 1.5, hz + 2.6, 22, 2.2, bare, 0.24);
      mound(hx + 1.4, hz + 2.4, 2.2, 1.6, 0.4, earth);
      shrubs.push([hx - 2.6, 0.5, hz + 1, 0.6, 0.3], [hx, 0.4, hz + 0.3, 0.5, 0.7], [hx + 2.7, 0.5, hz - 1.5, 0.6, 0.5]);
      world?.addWall(boxRing(hx, hz, 4.4, 4.3, 0), 3, false);
    }
    for (const [lx, lz] of [[428, -430], [466, -458]] as P2[]) {
      cyl(0.06, 0.09, 8, std('#8f9696', 0.5, { metalness: 0.5 }), lx, 0, lz, 8);
      box(0.4, 0.35, 0.4, cementLight, lx, 0, lz);
      const arm = tbox(1.4, 0.06, 0.06, std('#8f9696'), lx + 0.6, 7.9, lz); arm.rotation.z = 0.12;
      tbox(0.5, 0.12, 0.22, std('#e8e4d8', 0.4, { emissive: '#fff2c8', emissiveIntensity: 0.2 }), lx + 1.25, 7.92, lz);
      world?.addPost(lx, lz, 0.1, 8);
    }
    trees.push([446, -423.5, 0.77, TREE.avenue], [470, -436, 0.23, TREE.avenue]);
    world?.addPost(446, -423.5, 0.55, 8); world?.addPost(470, -436, 0.55, 8);
    // a few cars left on it
    park('swift', 427.5, -437, 2.6);
    park('maruti', 455, -448, 0.4);
    park('swift', 462, -437.5, 1.9);
    park('autorickshaw', 412, -425, 1.2, 0.7, 2.7);
  }

  // ---------------- the houses on the lane's south side
  if (home) {
    // 0: granite-clad, a brown gate under an arched grille, the om, a balcony of plants; a white room behind above
    {
      const [a, b, f, d] = SOUTH[0], F = faceN(a, b, f), w = b - a;
      const granite = grimeMat({ color: '#3b3d3b', roughness: 0.45 }, { grain: 1, dirt: 0.5, streak: 0.5, bump: 0.6, crack: 0.2 });
      body(a, b, f, f + d, 3.3, granite);
      for (const s of [0.35, w - 0.35]) fb(F, 0.5, 3.3, 0.12, granite, s, 0, 0.05);
      const gm = std('#8a6a48', 0.5, { metalness: 0.4 });
      for (const e of [-1, 1]) { fb(F, 1.3, 2.25, 0.05, gm, w / 2 - 0.3 + e * 0.66, 0.06, 0.06); for (let i = 0; i < 6; i++) fb(F, 0.03, 2.2, 0.03, gm, w / 2 - 0.3 + e * (0.12 + i * 0.21), 0.08, 0.1); }
      fb(F, 0.05, 0.5, 0.06, iron, w / 2 - 0.3, 1.0, 0.11);
      const arch = add(new THREE.Mesh(new THREE.CircleGeometry(1.33, 16, 0, Math.PI), std('#243450', 0.4, { metalness: 0.5 })));
      arch.scale.y = 0.38; arch.position.set(a + w / 2 - 0.3, 2.3, f - 0.07); arch.rotation.y = Math.PI;
      fplane(F, 2.8, 0.36, tex(textTex(512, 64, '#3b3d3b', [['ॐ   नमो   महा   नारायण', '#d23a2a', 44]])), w / 2 - 0.3, 3.0, 0.065);
      fb(F, w + 0.5, 0.16, 1.2, slab, w / 2, 3.3, 0.5);
      fb(F, w + 0.5, 0.4, 0.16, granite, w / 2, 3.46, 1.0);
      for (let i = 0; i <= 6; i++) { const [x, z] = on(F, 0.1 + (i * (w - 0.2)) / 6, 1.0); cyl(0.07, 0.08, 1.0, paint('#b9af98'), x, 3.86, z, 8); }
      for (const y of [4.2, 4.55, 4.86]) fb(F, w + 0.3, 0.07, 0.1, paint('#b9af98'), w / 2, y, 1.0);
      pots(F, 0.5, 6, 3.46, 0.6, 0.85);
      for (let i = 0; i < 5; i++) shrubs.push([a + 0.6 + i * 1.0, 3.7 - i * 0.1, f - 1.0, 0.3, rnd(i * 3)]);       // a creeper trailing over
      body(a + 0.2, b - 0.2, f + 0.9, f + d, 2.9, white, 3.43);
      win(faceN(a, b, f + 0.9), w / 2 + 1, 4.4, 1.0, 1.1); door(faceN(a, b, f + 0.9), 1.3, '#5a4a3a', 0.85, 1.95, false);
      tank(a + 1.2, 6.5, f + d - 1.5);
      pipe(F, w - 0.12, 3.3);
    }
    // 1: whitewashed brick, a blue sheet door with a number painted on it, a meter, a stepped parapet
    {
      const [a, b, f, d] = SOUTH[1], F = faceN(a, b, f);
      const wash = grimeMat({ color: '#d9d5ca', roughness: 1 }, { dirt: 0.9, streak: 1, crack: 1, bump: 2.4, grain: 1 });
      body(a, b, f, f + d, 3.0, wash);
      door(F, 1.3, '#2d62c4', 1.15, 2.05);
      fplane(F, 0.5, 0.35, tex(textTex(128, 96, '#2d62c4', [['L 65', '#111', 40], ['01', '#111', 36]])), 1.1, 1.8, 0.115);
      const jali = cut(railTex('#2d62c4', 12)); fplane(F, 1.15, 0.25, jali, 1.3, 2.33, 0.09);
      meter(F, 0.35, 2.0);
      for (let i = 0; i < 3; i++) fb(F, 0.7, i % 2 ? 0.3 : 0.55, 0.24, wash, 0.4 + i * 0.8, 3.13, -0.14);
      patch(F, 2.0, 0.4, 0.5, 0.6);
    }
    // 2: blue, a red ledge of pots, a ladder against it, clothes on a line, a cooler in its window; bare brick above
    {
      const [a, b, f, d] = SOUTH[2], F = faceN(a, b, f), w = b - a;
      body(a, b, f, f + d, 3.1, paint('#4f93d2'));
      body(a, b, f + 0.5, f + d, 2.9, bare, 3.23);
      win(faceN(a, b, f + 0.5), 1.2, 4.3, 0.9, 1.0, '#6a4a34'); win(faceN(a, b, f + 0.5), w - 1.2, 4.3, 0.9, 1.0, '#6a4a34');
      parapet(a, b, f + 0.5, f + d, 6.26, bare, 0.4);
      fb(F, w + 0.3, 0.1, 0.8, paint('#9a4a32'), w / 2, 2.15, 0.4);
      for (const s of [0.2, w - 0.2]) fb(F, 0.08, 0.5, 0.7, paint('#9a4a32'), s, 1.68, 0.36);
      pots(F, 0.5, 5, 2.25, 0.45, 0.85);
      door(F, 1.0, '#274a80', 0.9, 1.9, false);
      win(F, w - 1.3, 1.0, 0.8, 0.8);
      fb(F, 0.75, 0.95, 0.55, paint('#b8964a', { dirt: 1 }), w - 1.3, 0.75, 0.4);          // the cooler, on a stand
      fplane(F, 0.6, 0.75, cut(railTex('#6a5a30', 14)), w - 1.3, 1.22, 0.69);
      for (const e of [-0.3, 0.3]) fb(F, 0.04, 0.75, 0.04, iron, w - 1.3 + e, 0, 0.5);
      const lad = new THREE.Group();
      for (const e of [-0.22, 0.22]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 4.2, 6), std('#8a3a4a', 0.9)); r.position.set(e, 2.1, 0); lad.add(r); }
      for (let k = 0; k < 9; k++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.46, 5), std('#8a3a4a', 0.9)); r.rotation.z = Math.PI / 2 + (rnd(k) - 0.5) * 0.08; r.position.set(0, 0.3 + k * 0.45, 0); lad.add(r); }
      lad.position.set(a + 2.6, 0, f - 1.0); lad.rotation.x = 0.21; lad.rotation.z = 0.03; g.add(lad);
      wire([a + 0.1, 1.9, f - 0.05], [b + 0.4, 1.8, f - 1.2], 0.12);
      const cl = ['#e8c040', '#d02a2a', '#2a2a40', '#e8a0b0', '#f0f0ea'];
      for (let i = 0; i < 5; i++) { const t = 0.25 + i * 0.13; const c = tbox(0.42, 0.55 + rnd(i) * 0.4, 0.02, std(cl[i], 1, { side: THREE.DoubleSide }), a + 0.1 + (w + 0.3) * t, 1.2 - rnd(i) * 0.2, f - 0.05 - 1.15 * t, 0.25); c.rotation.z = (rnd(i * 3) - 0.5) * 0.08; }
      for (let i = 0; i < 6; i++) { const p = add(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 3), std('#e8743a', 1, { side: THREE.DoubleSide }))); p.scale.z = 0.1; p.rotation.x = Math.PI; p.position.set(a + 0.5 + i * 0.72, 2.92, f - 0.08); }
      sack(a + 0.5, f - 0.5); sack(a + 0.75, f - 0.42, 0.25, '#a89878');
    }
    // a peepal on a round platform before the yellow house
    trees.push([400.4, -405.2, 0.45, TREE.avenue]);
    platforms.push([400.4, -405.2, 1.5, '#b8c0b0', 0.45]);
    // 3: yellow, a border of red dots and leaves, a blue door under a cloth toran; bare brick above, pots along its roof
    {
      const [a, b, f, d] = SOUTH[3], F = faceN(a, b, f), w = b - a;
      body(a, b, f, f + d, 2.9, paint('#d9b84c', { dirt: 0.9 }));
      const dots = canvasTex(512, 96, (x) => {
        x.clearRect(0, 0, 512, 96); x.fillStyle = '#b02a22';
        for (let i = 0; i < 12; i++) { x.beginPath(); x.ellipse(22 + i * 42, 22, 13 + R(i) * 3, 12, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(8 + i * 42, 54); x.lineTo(22 + i * 42, 88 - R(i * 2) * 8); x.lineTo(36 + i * 42, 54); x.fill(); }
      });
      fplane(F, w - 0.2, 0.85, new THREE.MeshStandardMaterial({ map: dots, transparent: true, roughness: 1 }), w / 2, 2.4, 0.02);
      body(a, b, f + 0.4, f + d + 0.4, 2.9, bare, 3.03);
      win(faceN(a, b, f + 0.4), 1.4, 4.2, 0.9, 1.0, '#6a4a34');
      door(F, w / 2 + 0.6, '#2a5cc0', 1.0, 1.95);
      for (let i = 0; i < 7; i++) { const c = fb(F, 0.17, 0.2 + (i % 2) * 0.08, 0.02, std(['#b02a3a', '#1f7a4a', '#e0a020'][i % 3], 1), w / 2 + 0.1 + i * 0.17, 1.95 - (i % 2) * 0.08, 0.13); void c; }
      meter(F, w / 2 + 1.5, 1.7);
      patch(F, 1.0, 0.45, 0.9, 0.7); patch(F, w - 0.6, 1.5, 0.4, 0.8);
      pots(faceN(a, b, f + 0.4), 0.4, 6, 5.95, -0.2, 0.9);
      box(w + 2, 0.09, 2.0, cementLight, (a + b) / 2 - 1, 0, f - 1.0, 0, { edge: 0.03, jitter: 0.03, chip: 0.6 });
      park('pulsar', a + 0.9, f - 0.7, 1.2, 0.35, 1.9);
    }
    // 4: lilac-blue, low, a tin roof on crooked poles over its porch; the blue upper floor behind, a white balcony
    {
      const [a, b, f, d] = SOUTH[4], F = faceN(a, b, f), w = b - a;
      body(a, b, f, f + d, 2.6, paint('#8a93d6'));
      body(a + 2, b, f + 2, f + d, 2.9, paint('#3c8ad0'), 2.73);
      fb(faceN(a + 2, b, f + 2), w - 2, 0.9, 0.12, paint('#e6e4dc'), (w - 2) / 2, 3.0, 0.5);
      fb(faceN(a + 2, b, f + 2), w - 1.8, 0.12, 0.7, slab, (w - 2) / 2, 2.9, 0.25);
      win(faceN(a + 2, b, f + 2), 1.5, 3.9, 0.9, 1.0, '#2a5a8a'); door(faceN(a + 2, b, f + 2), w - 3.4, '#6a4a34', 0.8, 1.9, false);
      const tin = add(new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.8, 28, 1), std('#8f979b', 0.55, { metalness: 0.5, side: THREE.DoubleSide })));
      { const p = tin.geometry.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 21) * 0.025); tin.geometry.computeVertexNormals(); }
      tin.rotation.x = -Math.PI / 2 + 0.17; tin.position.set(b - 2.4, 2.42, f - 0.7); tin.castShadow = true;
      for (const e of [-1.9, 1.9]) cyl(0.03, 0.035, 2.3, std('#6b5a44', 1), b - 2.4 + e, 0, f - 1.45, 6);
      door(F, w - 2.2, '#30465a', 0.9, 1.9, false);
      win(F, 2, 1.3, 0.8, 0.7);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) fb(F, 0.07, 0.07, 0.05, dark, 4.3 + i * 0.16, 1.9 + j * 0.16, 0.0);       // a jali of holes
      patch(F, 0.9, 0.42, 1.2, 0.5);
      fb(F, 0.8, 1.2, 0.5, paint('#7a6a52', { dirt: 1 }), 3.4, 0, 0.3);
      pots(F, 0.4, 3, 2.73, -0.2, 0.6);
      bricks(b - 0.9, f - 0.5);
    }
    trees.push([410.2, -406.9, 0.12, TREE.avenue]);
    platforms.push([410.2, -406.9, 1.3, '#8f98d4', 0.5]);
    // 5: past the house: white, a blue door, a shelf of pots over it, a lattice pole with footholds beside it
    {
      const [a, b, f, d] = SOUTH[5], F = faceN(a, b, f), w = b - a;
      body(a, b, f, f + d, 3.0, white);
      door(F, 2.2, '#4a6a8a', 1.0, 2.05, false);
      fb(F, 2.8, 0.1, 0.7, slab, 1.8, 2.45, 0.35); fb(F, 1.4, 0.1, 0.6, slab, 0.9, 1.75, 0.3);
      pots(F, 0.8, 4, 2.55, 0.35, 0.6);
      fb(F, 0.5, 0.6, 0.04, paint('#8a8478'), 0.8, 1.9, 0.03);
      const [px, pz] = on(F, w - 0.5, 0.5);
      for (const e of [-0.12, 0.12]) cyl(0.03, 0.03, 7.5, std('#5a3a2a', 0.8, { metalness: 0.3 }), px + e, 0, pz, 5);
      for (let k = 0; k < 14; k++) { const s = tbox(0.34, 0.025, 0.025, std('#5a3a2a'), px, 0.3 + k * 0.5, pz); s.rotation.z = k % 2 ? 0.6 : -0.6; }
      world?.addPost(px, pz, 0.14, 7);
      fb(F, 0.3, 0.4, 0.15, std('#c8ccd0', 0.5), w - 0.5, 5.0, 0.62);
      wire([px, 7.3, pz], [446, 7, -423.5], 1.0); wire([px, 6.8, pz], [428.6, 6.2, -407.9], 0.4);
      park('enfield', a + 3.9, f - 0.9, 2.9, 0.35, 2.0);
      for (let i = 0; i < 2; i++) sack(b - 0.3 + i * 0.3, f - 0.45, i * 0.2);
      cyl(0.16, 0.13, 0.3, std('#e8e6e0', 0.5), a + 3.0, 0, f - 0.5, 10);
    }
    // 6: clad in strips of wood-brown tile below, a grille window, a recess for the cooler; blue above with a balcony
    {
      const [a, b, f, d] = SOUTH[6], F = faceN(a, b, f), w = b - a;
      const wood = canvasTex(256, 256, (x) => {
        for (let r = 0; r < 16; r++) { x.fillStyle = ['#8a6248', '#7a5640', '#94684c', '#6e4c38'][r % 4]; x.fillRect(0, r * 16, 256, 15); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(0, r * 16 + 15, 256, 1); for (let k = 0; k < 4; k++) x.fillRect(R(r * 4 + k) * 256, r * 16, 1, 15); for (let k = 0; k < 6; k++) { x.fillStyle = `rgba(0,0,0,${R(r + k) * 0.12})`; x.fillRect(R(r * 7 + k) * 256, r * 16, 30, 15); } }
      });
      wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(3, 1.5);
      body(a, b, f, f + d, 3.3, paint('#6e4c38'));
      fplane(F, w, 3.25, tex(wood, { roughness: 0.75 }), w / 2, 1.65, 0.035);
      body(a, b, f, f + d, 2.9, paint('#4a8ad0'), 3.43);
      fb(F, w + 0.3, 0.14, 1.0, slab, w / 2, 3.3, 0.5);
      fplane(F, w + 0.3, 0.9, cut(railTex('#2a2a2c', 22)), w / 2, 3.9, 0.98);
      fb(F, 2.0, 1.2, 0.06, dark, 2.0, 1.4, 0.05); fplane(F, 2.0, 1.2, cut(railTex('#1a1a1a', 12)), 2.0, 2.0, 0.1);
      fb(F, 2.3, 0.1, 0.5, slab, 2.0, 2.7, 0.25);
      door(F, w - 2.2, '#2a2420', 2.0, 2.3);
      const up = faceN(a, b, f);
      win(up, 2.5, 4.3, 1.0, 1.1, '#2a5a8a'); win(up, w - 2.5, 4.3, 1.0, 1.1, '#2a5a8a');
      tank(b - 1.5, 6.46, f + 2, '#1a3a7a');
      bricks(a + 4.3, f - 0.4, 18); sack(a + 5.2, f - 0.4);
    }
    // the peepal beside the house (by its front wall) and its platform
    trees.push([428.6, -407.9, 0.91, TREE.avenue]);
    platforms.push([428.6, -407.9, 1.3, '#b5afc0', 0.45]);
  }

  // ---------------- Eidgah Row going on, to the right inside the arch: a narrow street of small houses wall to wall
  {
    const lilac = paint('#b3a1d4', { crack: 1, bump: 2.4 }), cream = paint('#e6dcc0'), pinkP = paint('#e39ac0', { crack: 1, bump: 2.4 });
    const railB = cut(railTex('#1d1d20', 14), { metalness: 0.5 });
    /** a house's body in a plot's frame: `s` its start along the front, set `back` behind the front line */
    const ob = (F: Face, s: number, w: number, d: number, h: number, m: THREE.Material, y = 0, back = 0) => {
      const [x, z] = on(F, s + w / 2, -back - d / 2), ry = ryOf(F);
      box(w, h, d, m, x, y, z, ry, { edge: 0.03, jitter: 0.035, chip: 0.3 });
      if (y === 0) { box(w + 0.08, 0.35, d + 0.08, paint('#6f6a62', { dirt: 1 }), x, 0, z, ry); solid(boxRing(x, z, w, d, ry), h); }
      box(w + 0.22, 0.12, d + 0.22, slab, x, y + h, z, ry);
    };
    /** a balcony out over the street: its slab, a parapet (or a railing) round it */
    const balcony = (F: Face, s: number, w: number, y: number, out: number, m: THREE.Material | null) => {
      fb(F, w, 0.14, out, slab, s + w / 2, y, out / 2);
      if (m) { fb(F, w, 0.85, 0.12, m, s + w / 2, y + 0.14, out - 0.06); for (const e of [0.06, w - 0.06]) fb(F, 0.12, 0.85, out, m, s + e, y + 0.14, out / 2); }
      else { const rl = railTex('#1d1d20', Math.round(w * 4)); fplane(F, w, 0.9, cut(rl, { metalness: 0.5 }), s + w / 2, y + 0.6, out - 0.03); for (const e of [0.03, w - 0.03]) { const [x, z] = on(F, s + e, out / 2); plane(out, 0.9, railB, x, y + 0.6, z, Math.atan2(F.ux, F.uz)); } }
    };
    const cloth = (F: Face, s: number, y: number, out: number, w: number, h: number, col: string) => { const c = fb(F, w, h, 0.02, std(col, 1, { side: THREE.DoubleSide }), s, y, out); c.rotation.z = (rnd(seed++) - 0.5) * 0.06; };
    const drum = (x: number, y: number, z: number, col = '#2458b0') => { cyl(0.28, 0.28, 0.9, std(col, 0.5), x, y, z, 14); cyl(0.295, 0.295, 0.04, std(col, 0.5), x, y + 0.3, z, 14); cyl(0.295, 0.295, 0.04, std(col, 0.5), x, y + 0.6, z, 14); };
    const takht = (x: number, z: number, ry: number) => { const w = paint('#7a6048', { dirt: 1 }); box(1.9, 0.07, 0.9, w, x, 0.42, z, ry); for (const [a, b] of [[-0.85, -0.38], [0.85, -0.38], [0.85, 0.38], [-0.85, 0.38]]) box(0.08, 0.42, 0.08, w, x + a * Math.cos(ry) + b * Math.sin(ry), 0, z - a * Math.sin(ry) + b * Math.cos(ry), ry); world?.addWall(boxRing(x, z, 1.9, 0.9, ry), 0.5, false); };
    const pump = (x: number, z: number) => {
      const pm = std('#70787a', 0.55, { metalness: 0.5 });
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.15, 14), cementLight)).position.set(x, 0.07, z);
      cyl(0.09, 0.11, 1.0, pm, x, 0.15, z); cyl(0.12, 0.09, 0.22, pm, x, 1.15, z);
      tbox(0.95, 0.045, 0.045, pm, x - 0.35, 1.25, z).rotation.z = 0.35;
      world?.addPost(x, z, 0.15, 1.2);
    };
    const shutterTex = (a: string, b: string) => canvasTex(64, 256, (x) => { for (let r = 0; r < 32; r++) { x.fillStyle = r % 2 ? a : b; x.fillRect(0, r * 8, 64, 8); x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(0, r * 8, 64, 1); } x.fillStyle = 'rgba(30,20,15,0.22)'; for (let i = 0; i < 14; i++) x.fillRect(R(i) * 64, R(i * 3) * 256, 6 + R(i * 5) * 14, 20 + R(i * 7) * 60); });
    const shutter = (F: Face, s: number, w: number, h: number, a = '#8a8f94', b = '#70757a') => { fb(F, w + 0.26, h + 0.3, 0.08, slab, s, 0.08, 0.02); fplane(F, w, h, tex(shutterTex(a, b), { roughness: 0.55, metalness: 0.35 }), s, 0.1 + h / 2, 0.07); fb(F, w + 0.1, 0.22, 0.22, std(b, 0.6, { metalness: 0.3 }), s, h + 0.05, 0.12); };
    /** holes left in a brick wall for air: a honeycomb of missing bricks */
    const jali = (F: Face, s: number, y: number, cols = 4, rows = 3) => { for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) fb(F, 0.11, 0.075, 0.05, dark, s + i * 0.23 + (j % 2) * 0.115, y + j * 0.15, 0.0); };
    const tinRoof = (F: Face, s: number, w: number, y: number, out: number, col = '#6a6258') => {
      const tin = add(new THREE.Mesh(new THREE.PlaneGeometry(w, out, Math.round(w * 6), 1), std(col, 0.7, { metalness: 0.3, side: THREE.DoubleSide })));
      const p = tin.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 21) * 0.025 + (rnd(i + seed) - 0.5) * 0.02);
      tin.geometry.computeVertexNormals();
      const [x, z] = on(F, s + w / 2, out / 2);
      tin.rotation.order = 'YXZ'; tin.rotation.y = Math.atan2(F.nx, F.nz); tin.rotation.x = -Math.PI / 2 + 0.2; tin.position.set(x, y, z); tin.castShadow = true;
      for (const e of [0.15, w - 0.15]) { const [px, pz] = on(F, s + e, out - 0.1); cyl(0.03, 0.04, y - out * 0.1, std('#5a4a3a', 1), px, 0, pz, 6).rotation.z = (rnd(seed++) - 0.5) * 0.08; }
    };

    let banners = 0;
    const K: Record<string, (F: Face, w: number, d: number) => void> = {
      // bare brick, two floors, never plastered: a cement surround to its iron door, holes left for air, rods up top
      brick: (F, w, d) => {
        ob(F, 0, w, d, 3.1, bare); ob(F, 0, w, d, 2.9, bare, 3.22);
        fb(F, 1.5, 2.7, 0.14, cementLight, 1.0, 0, 0.05); door(F, 1.0, '#2a2622', 0.85, 2.0, false);
        fplane(F, 0.85, 0.4, cut(railTex('#2a2622', 12)), 1.0, 2.42, 0.13);
        jali(F, w - 1.6, 1.6); jali(F, w - 1.9, 4.6, 5, 3);
        fb(F, w, 0.5, 0.22, cementLight, w / 2, 2.75, 0.06);
        for (let i = 0; i < 4; i++) { const [x, z] = on(F, 0.3 + i * (w - 0.6) / 3, -0.3); cyl(0.012, 0.012, 0.7 + rnd(seed++) * 0.4, iron, x, 6.24, z, 4); }
        pipe(F, w - 0.1, 6.1);
      },
      // yellow-green below, a red door set back in it, meters; a lilac balcony over the street, cloth hung on it, a drum
      yellow: (F, w, d) => {
        ob(F, 0, w, d, 2.9, paint('#d6d040')); ob(F, 0, w, d - 0.6, 2.8, lilac, 3.02, 0.6);
        door(F, 0.9, '#8a2030', 0.8, 1.7, false); win(F, 0.9, 2.05, 0.8, 0.6);
        meter(F, 1.7, 1.5); meter(F, 2.1, 1.45);
        balcony(F, -0.2, w + 0.2, 2.95, 1.2, lilac);
        const pat = canvasTex(128, 64, (x) => { x.fillStyle = '#8a5aa8'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#ead9ec'; for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.moveTo(8 + i * 16, 2 + j * 16); x.lineTo(15 + i * 16, 8 + j * 16); x.lineTo(8 + i * 16, 14 + j * 16); x.lineTo(1 + i * 16, 8 + j * 16); x.fill(); } });
        fplane(F, 2.2, 1.0, tex(pat, { side: THREE.DoubleSide, roughness: 1 }), 1.3, 3.75, 1.23).rotation.z = 0.04;
        const [dx, dz] = on(F, w - 0.7, 0.5); drum(dx, 3.1, dz);
      },
      // a low pink brick wall, a zigzag painted along its top, a yard behind to a bare brick house; cement sacks, a bike
      pink: (F, w, d) => {
        ob(F, 0, w, d - 2.2, 3.1, bare, 0, 2.2); ob(F, 0, w, d - 2.2, 2.8, bare, 3.22, 2.2);
        jali(F, 0.8, 1.9, 5, 3);
        fb(F, w, 1.25, 0.24, pinkP, w / 2, 0, -0.12);
        const zz = canvasTex(256, 32, (x) => { x.clearRect(0, 0, 256, 32); x.strokeStyle = '#c8322a'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i <= 16; i++) x.lineTo(i * 16, i % 2 ? 4 : 28); x.stroke(); });
        fplane(F, w, 0.16, new THREE.MeshStandardMaterial({ map: zz, transparent: true, roughness: 1 }), w / 2, 1.12, 0.012);
        solid([on(F, 0, 0), on(F, w, 0), on(F, w, -0.24), on(F, 0, -0.24)], 1.25, true);
        for (let i = 0; i < 4; i++) { const [x, z] = on(F, 0.35, 0.35); sack(x, z, i * 0.2, i % 2 ? '#d8d2c4' : '#c9c2b0'); }
        const [bx, bz] = on(F, w - 1.2, 0.5); park('pulsar', bx, bz, Math.atan2(F.ux, F.uz) + 0.2, 0.35, 1.9);
      },
      // cream, a grey slatted door, a meter board on yellow; a grille window and a balcony above
      shutter: (F, w, d) => {
        ob(F, 0, w, d, 3.2, cream); ob(F, 0, w, d, 2.9, cream, 3.32);
        shutter(F, w - 1.3, 1.5, 2.2, '#8a9296', '#737b80');
        fb(F, 0.6, 0.7, 0.05, paint('#d8c84a'), 0.7, 1.4, 0.03); meter(F, 0.7, 1.55);
        win(F, w - 1.3, 2.75, 1.3, 0.5);
        balcony(F, 0, w, 3.25, 0.9, null);
        win(F, 1.2, 4.2, 0.9, 1.1);
      },
      // pale green, two floors; a brown door up a ramp, barred windows; a balcony of iron scrollwork and plants
      green: (F, w, d) => {
        const gr = paint('#a9dca2');
        ob(F, 0, w, d, 3.1, gr); ob(F, 0, w, d, 2.9, gr, 3.22);
        door(F, 1.6, '#4a2e22', 0.9, 2.0, false);
        const ramp = fb(F, 1.3, 0.1, 1.1, paint('#a8544a'), 1.6, 0.05, 0.5); ramp.rotateX(0.16);
        win(F, 0.5, 1.5, 0.45, 0.6); win(F, w - 1.0, 1.5, 0.5, 0.6);
        balcony(F, w - 3.2, 3.2, 3.2, 1.0, null);
        pots(F, w - 3.0, 4, 3.34, 0.75, 0.7);
        for (let i = 0; i < 3; i++) { const [x, z] = on(F, 0.6 + i * 1.5, 0.04); cyl(0.09, 0.09, 0.03, std('#d86a3a'), x, 2.85, z, 10).rotation.x = Math.PI / 2; }
        park('scooter', ...on(F, w - 0.8, 0.9), Math.atan2(F.ux, F.uz) + 0.25, 0.35, 1.8);
      },
      // white, a lilac-blue balcony bulging over the street, a vent of louvres, an iron grille door
      white: (F, w, d) => {
        ob(F, 0, w, d, 3.2, white); ob(F, 0, w, d, 3.0, white, 3.32);
        door(F, w - 1.0, '#1d1d20', 0.9, 2.1, false);
        fplane(F, 0.9, 2.1, cut(railTex('#c8b070', 9)), w - 1.0, 1.2, 0.12);
        fb(F, 0.5, 0.35, 0.04, paint('#8a8478'), 1.2, 2.3, 0.03);
        const lb = paint('#7c83d6');
        balcony(F, 0.2, 2.6, 3.1, 1.1, lb);
        fb(F, 2.9, 0.3, 1.3, lb, 1.5, 2.85, 0.62);
        fplane(F, 2.6, 0.6, railB, 1.5, 4.4, 1.07);
        win(F, w - 1.2, 4.3, 0.9, 1.0);
      },
      // a low lilac room of painted brick, old tin and sacking for a roof; a charpai stood against it, a drum, a box
      lilac: (F, w, d) => {
        ob(F, 0, w, d, 2.4, lilac);
        tinRoof(F, -0.1, w + 0.2, 2.55, 1.0, '#7a6a5a');
        for (let i = 0; i < 3; i++) cloth(F, 0.8 + i * 0.5, 2.5, 0.6, 0.5, 0.3, ['#8a7a5a', '#a04a3a', '#5a6a5a'][i]);
        jali(F, 0.5, 1.7, 3, 2);
        // the charpai: a frame, its weave, leant on the wall
        const cp = new THREE.Group();
        const wood = std('#3a3028', 0.9);
        for (const e of [-0.42, 0.42]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6), wood); r.position.set(e, 0.95, 0); cp.add(r); }
        for (const y of [0.1, 1.8]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), wood); r.rotation.z = Math.PI / 2; r.position.set(0, y, 0); cp.add(r); }
        const wv = railTex('#5a7a6a', 16); wv.wrapT = THREE.RepeatWrapping; wv.repeat.set(1, 1);
        const weave = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.66), cut(wv)); weave.position.set(0, 0.95, 0); cp.add(weave);
        const [cx, cz] = on(F, w - 0.8, 0.28); cp.position.set(cx, 0, cz); cp.rotation.order = 'YXZ'; cp.rotation.y = Math.atan2(F.nx, F.nz); cp.rotation.x = -0.14; g.add(cp);
        const [dx, dz] = on(F, 0.5, 0.45); drum(dx, 0, dz); box(0.5, 0.35, 0.4, std('#e8e6de', 0.6), dx, 0.9, dz, 0.3);
        park('pulsar', ...on(F, 1.7, 0.7), Math.atan2(F.ux, F.uz) + Math.PI + 0.2, 0.35, 1.9);
      },
      // a house half pulled down: its back and side walls standing in bare brick and old plaster, a niche; the bricks
      // cleaned and stacked, the rest in a heap with sand tipped beside it
      ruin: (F, w, d) => {
        const old = paint('#b8b0a2', { dirt: 1, crack: 1, bump: 2.5 });
        const b1 = fb(F, w, 5.6, 0.34, bare, w / 2, 0, -d + 0.17); b1.geometry = roughBox(w, 5.6, 0.34, seed++, { edge: 0.06, jitter: 0.1, chip: 1 });
        fb(F, w * 0.5, 2.4, 0.06, old, w * 0.3, 2.6, -d + 0.37).geometry = roughBox(w * 0.5, 2.4, 0.06, seed++, { edge: 0.03, jitter: 0.3, chip: 1 });
        fb(F, 1.0, 1.5, 0.3, paint('#e8e6e0', { crack: 1 }), w * 0.55, 0.5, -d + 0.5); fb(F, 0.6, 0.9, 0.3, dark, w * 0.55, 0.7, -d + 0.56);
        fb(F, 0.34, 4.2, d * 0.6, bare, 0.17, 0, -d * 0.7).geometry = roughBox(0.34, 4.2, d * 0.6, seed++, { edge: 0.06, jitter: 0.12, chip: 1 });
        fb(F, 0.34, 2.0, d * 0.35, bare, w - 0.17, 0, -d * 0.8).geometry = roughBox(0.34, 2.0, d * 0.35, seed++, { edge: 0.06, jitter: 0.14, chip: 1 });
        solid([on(F, 0, -d), on(F, w, -d), on(F, w, -d + 0.4), on(F, 0, -d + 0.4)], 5, true);
        const [rx, rz] = on(F, w * 0.45, -d * 0.35);
        mound(rx, rz, w * 0.42, d * 0.42, 1.0, bare, ryOf(F));
        stones(rx, rz, 60, w * 0.45, bare, 0.22);
        const [sx, sz] = on(F, w * 0.8, -0.3); mound(sx, sz, 1.5, 1.2, 0.5, paint('#c8aa7c', { dirt: 0.3, crack: 0, streak: 0 }));
        for (let k = 0; k < 2; k++) { const [x, z] = on(F, 0.8 + k * 1.3, 0.1); for (let l = 0; l < 6; l++) for (let i = 0; i < 4; i++) box(0.23, 0.075, 0.42, bare, x + (rnd(seed++) - 0.5) * 0.03, l * 0.077, z, ryOf(F) + (l % 2 ? Math.PI / 2 : 0) + (rnd(seed) - 0.5) * 0.06).position.add(new THREE.Vector3(F.ux * (i - 1.5) * 0.24 * (l % 2 ? 0.45 : 1), 0, F.uz * (i - 1.5) * 0.24 * (l % 2 ? 0.45 : 1))); world?.addPost(x, z, 0.5, 0.5); }
        fb(F, 0.2, 0.05, 2.6, paint('#5a5a50'), w * 0.3, 0.5, -0.6).rotation.z = 0.3;
      },
      // the water tank on its pink stand, taps in it; the hand pump on its apron, a stone trough
      tank: (F, w) => {
        const [x, z] = on(F, w / 2, -1.0);
        box(1.7, 2.5, 1.7, paint('#e2b9a0', { streak: 1 }), x, 0, z, ryOf(F));
        box(2.0, 0.12, 2.0, slab, x, 2.5, z, ryOf(F));
        const tk = std('#e9e9e4', 0.5);
        cyl(0.9, 0.92, 1.6, tk, x, 2.62, z, 20); for (let k = 0; k < 6; k++) cyl(0.94, 0.94, 0.05, tk, x, 2.75 + k * 0.25, z, 20); cyl(0.5, 0.9, 0.25, tk, x, 4.22, z, 20); cyl(0.28, 0.28, 0.08, std('#2a2a2c', 0.5), x, 4.47, z, 12);
        for (const e of [-0.4, 0.4]) { const [tx, tz] = on(F, w / 2 + e, -0.12); cyl(0.02, 0.02, 0.14, std('#b0a060', 0.4, { metalness: 0.7 }), tx, 0.9, tz, 6).rotation.x = Math.PI / 2; }
        world?.addWall(boxRing(x, z, 1.7, 1.7, ryOf(F)), 4, false);
        const [px, pz] = on(F, w + 0.6, 0.2); pump(px, pz);
        const [qx, qz] = on(F, -0.9, -0.3);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.65, 0.5, 14, 1, true), paint('#d9a890', { dirt: 1 }))).position.set(qx, 0.25, qz);
        const wt = add(new THREE.Mesh(new THREE.CircleGeometry(0.56, 14), std('#3a3428', 0.15))); wt.rotation.x = -Math.PI / 2; wt.position.set(qx, 0.36, qz);
        world?.addPost(qx, qz, 0.6, 0.5);
      },
      // a yard off the street where cars are left, a wall at its back with the coaching banner on it
      parking: (F, w, d) => {
        const [x, z] = on(F, w / 2, -d / 2);
        box(w, 0.07, d, paint('#8f8b82', { dirt: 1, crack: 1 }), x, 0, z, ryOf(F));
        fb(F, w, 2.6, 0.24, paint('#e0c8b4'), w / 2, 0, -d - 0.12);
        solid([on(F, 0, -d), on(F, w, -d), on(F, w, -d - 0.24), on(F, 0, -d - 0.24)], 2.6, true);
        if (banners++ === 0) fplane(F, 2.4, 1.4, tex(coachingTex()), w - 2.0, 1.3, -d + 0.02);
        // on the lane it is cut out of the plot of trees: walled on its sides too
        if (!home) for (const e of [0.12, w - 0.12]) { fb(F, 0.24, 2.6, d, paint('#e0c8b4'), e, 0, -d / 2); solid([on(F, e - 0.12, 0), on(F, e + 0.12, 0), on(F, e + 0.12, -d), on(F, e - 0.12, -d)], 2.6, true); }
        const h = Math.atan2(F.nx, F.nz);
        park('swift', ...on(F, 1.6, -d + 2.5), h + 0.05); park('maruti', ...on(F, 4.0, -d + 2.4), h - 0.04, 0.75, 3.4); park('autorickshaw', ...on(F, 6.6, -d + 2.2), h + 0.1, 0.7, 2.7);
        { const [x, z] = on(F, w - 0.8, -0.6); box(1.1, 0.9, 0.8, paint('#a8a498', { dirt: 1, crack: 1 }), x, 0, z, 0.3); }
      },
      // a cream plastered boundary wall, piers every few metres, a pipe railing along its top in places; the trees behind
      creamwall: (F, w) => {
        const cw = paint('#ddd0b2', { dirt: 1, streak: 1 }), h = 2.3 + rnd(seed++) * 0.3;
        fb(F, w, h, 0.24, cw, w / 2, 0, -0.12);
        for (let s = 0; s <= w + 0.01; s += 3.1) fb(F, 0.36, h + 0.15, 0.36, cw, Math.min(s, w - 0.18), 0, -0.12);
        fb(F, w + 0.06, 0.08, 0.32, slab, w / 2, h, -0.12);
        if (rnd(seed++) < 0.6) { const r0 = w * 0.3, r1 = w * 0.9; for (let s = r0; s <= r1; s += 1.6) { const [x, z] = on(F, s, -0.12); cyl(0.025, 0.025, 0.9, rusty, x, h + 0.08, z, 5); } fb(F, r1 - r0, 0.05, 0.05, rusty, (r0 + r1) / 2, h + 0.95, -0.12); }
        patch(F, w * 0.4, 0.4, 1.0, 0.6); pipe(F, w - 0.5, h);
        solid([on(F, 0, 0), on(F, w, 0), on(F, w, -0.24), on(F, 0, -0.24)], h, true);
      },
      // the kiosk on the corner: a little room painted green, a cement shade on brackets, posters pasted up (made-up
      // ones), a sheet hung over its counter, a stool of bricks
      kiosk: (F, w, d) => {
        const gk = paint('#3f7a52', { dirt: 1, crack: 1 });
        ob(F, 0, w, d, 2.5, gk);
        fb(F, w + 0.5, 0.1, 1.1, slab, w / 2, 2.5, 0.45);
        fb(F, w - 0.8, 1.2, 0.05, dark, w / 2 + 0.2, 0.9, 0.03);
        const sheet = fb(F, w - 0.6, 1.0, 0.03, std('#e6e2d6', 1, { side: THREE.DoubleSide }), w / 2 + 0.2, 0.55, 0.35); sheet.rotation.x = 0.08;
        fb(F, w - 0.4, 0.7, 0.45, paint('#2f6a46', { dirt: 1 }), w / 2 + 0.2, 0, 0.3);
        fplane(F, 0.6, 0.85, tex(billTex(7)), 0.5, 1.55, 0.02); fplane(F, 0.5, 0.65, tex(billTex(11)), 0.5, 0.6, 0.02);
        const side: Face = { ...F, ox: F.ox + F.nx * 0, oz: F.oz + F.nz * 0, ux: -F.nx, uz: -F.nz, nx: -F.ux, nz: -F.uz };
        fplane(side, 0.7, 1.0, tex(billTex(13)), 1.0, 1.4, 0.02);
        stones(...on(F, w + 0.6, 0.6), 6, 0.4, bare, 0.14);
      },
      // faced in red brick-tiles with white joints, a border of rosettes; an iron gate in an arch; a railing of scrolls above
      redtile: (F, w, d) => {
        ob(F, 0, w, d, 3.3, paint('#a03a34'));
        const tl = canvasTex(256, 256, (x) => { x.fillStyle = '#e8e0d8'; x.fillRect(0, 0, 256, 256); for (let r = 0; r < 16; r++) for (let c = 0; c < 5; c++) { x.fillStyle = `rgb(${150 + R(r * 5 + c) * 30},${50 + R(r + c) * 16},${48 + R(c) * 10})`; x.fillRect(c * 52 + (r % 2) * 26 - 26, r * 16 + 1, 50, 14); } });
        tl.wrapS = tl.wrapT = THREE.RepeatWrapping; tl.repeat.set(w / 2.2, 1.6);
        fplane(F, w, 3.25, tex(tl, { roughness: 0.6 }), w / 2, 1.66, 0.036);
        fb(F, 1.5, 2.5, 0.1, paint('#e8dcb0'), 1.3, 0, 0.05); fb(F, 1.1, 2.2, 0.05, dark, 1.3, 0.1, 0.09);
        fplane(F, 1.1, 2.2, cut(railTex('#c8b070', 8)), 1.3, 1.2, 0.13);
        door(F, 3.2, '#1d1d20', 0.8, 2.0);
        fb(F, w, 0.3, 0.16, paint('#e8dcb0'), w / 2, 3.3, 0.02);
        fplane(F, w, 0.9, railB, w / 2, 4.05, 0.02);
        fb(F, 1.6, 0.2, 0.9, paint('#a8544a'), 1.3, 0, 0.5);
        ob(F, 0.3, w - 0.3, d - 2, 2.8, white, 3.42, 2);
        park('scooter', ...on(F, w - 1.0, 0.8), Math.atan2(F.ux, F.uz) - 0.3, 0.35, 1.8);
      },
      // a little shop open to the street under a roof of tin on poles: packets hung, a counter; a takht before it
      shop: (F, w, d) => {
        const lb = paint('#bfc3e2');
        ob(F, 0, w, d, 3.0, lb); ob(F, 0.4, w - 1.5, d - 1, 2.4, paint('#cfcabd', { crack: 1, bump: 2.5 }), 3.12, 1);
        fb(F, 2.0, 2.1, 0.06, dark, w - 1.6, 0.4, 0.04);
        fplane(F, 1.9, 0.8, tex(packetsTex()), w - 1.6, 2.05, 0.09);
        fb(F, 2.0, 0.9, 0.5, paint('#7a3a2a', { dirt: 1 }), w - 1.6, 0, 0.28);
        tinRoof(F, w - 3.2, 3.4, 2.75, 1.7);
        door(F, 1.0, '#5a3020', 0.9, 2.0); meter(F, 2.0, 1.6);
        const [tx, tz] = on(F, 1.4, 1.2); takht(tx, tz, ryOf(F) + 0.08);
        patch(F, 2.6, 0.5, 1.4, 0.8); patch(F, 0.4, 1.3, 0.5, 1.0);
        cloth(F, 1.0, 3.6, -0.2, 0.9, 1.1, '#d06a3a'); cloth(F, 2.0, 3.7, -0.2, 0.8, 1.0, '#e8e2d0');
      },
      // cream-yellow, two floors: a clinic's dark board (a made-up name) over a grey shutter between green posts, a
      // brown door, a big blue gate under a grille; a balcony with a steel railing
      clinic: (F, w, d) => {
        const cy = paint('#e6d08e');
        ob(F, 0, w, d, 3.3, cy); ob(F, 0, w, d, 3.0, cy, 3.42);
        shutter(F, 1.6, 1.6, 2.3);
        for (const e of [0.55, 2.65]) fb(F, 0.16, 2.6, 0.16, paint('#a8d8b0'), e, 0, 0.1);
        fplane(F, 2.6, 0.5, tex(textTex(512, 96, '#2a2622', [['जनता क्लीनिक', '#f0ead8', 58]])), 1.6, 2.95, 0.3).rotation.x = 0.25;
        door(F, 3.9, '#4a2a20', 0.95, 2.1);
        for (let i = 0; i < 6; i++) fb(F, 0.14, 0.2, 0.02, std(i % 2 ? '#e0a020' : '#c8402a', 1), 3.5 + i * 0.16, 2.2, 0.13);
        fb(F, 2.9, 3.0, 0.1, slab, w - 1.7, 0, 0.03);
        const bl = std('#2458c8', 0.5, { metalness: 0.35 });
        for (let i = 0; i < 4; i++) fb(F, 0.66, 2.2, 0.05, bl, w - 2.7 + i * 0.67, 0.06, 0.09);
        fplane(F, 2.7, 0.65, cut(railTex('#2a4a6a', 14)), w - 1.7, 2.62, 0.09);
        fplane(F, 0.5, 0.5, tex(textTex(128, 128, '#2458c8', [['त्रिपाठी', '#e8e8f0', 30], ['सदन', '#e8e8f0', 30], ['म.नं. 14', '#e8e8f0', 24]], '#e8e8f0')), w - 1.4, 1.6, 0.12);
        meter(F, w - 3.4, 1.6);
        balcony(F, 0.3, w - 0.6, 3.35, 1.0, null);
        win(F, 2.0, 4.4, 1.0, 1.1);
        park('cycle', ...on(F, 0.4, 0.7), Math.atan2(F.ux, F.uz) + 0.1, 0.3, 1.7);
      },
      // white, three floors, wood-brown panels up its corner; a pink iron stair up the outside, a black gate between cream posts
      stair: (F, w, d) => {
        ob(F, 0, w, d, 3.0, white); ob(F, 0, w, d, 2.9, white, 3.12); ob(F, 0, w * 0.55, d, 2.6, white, 6.14);
        fb(F, 1.3, 5.9, 0.08, paint('#8a5a40'), 0.75, 0.1, 0.04); for (let k = 0; k < 9; k++) fb(F, 1.3, 0.03, 0.09, paint('#e8dcc8'), 0.75, 0.6 + k * 0.62, 0.05);
        win(F, 0.75, 4.2, 0.7, 1.3);
        const pk = paint('#e8a0c0');
        for (let k = 0; k < 13; k++) fb(F, 0.9, 0.06, 0.3, std('#2a2a2c', 0.6, { metalness: 0.4 }), 1.9 + k * 0.22, 0.2 + k * 0.23, 0.5);
        const st = fb(F, 3.3, 0.08, 0.06, pk, 3.3, 1.9, 0.95); st.rotation.z = 0.8 * (F.ux >= 0 ? 1 : -1);
        fb(F, 1.4, 1.0, 1.0, pk, w - 1.6, 3.05, 0.5);
        balcony(F, w - 2.4, 2.2, 3.05, 1.0, null);
        for (const e of [w - 2.2, w - 0.9]) { fb(F, 0.4, 1.9, 0.4, paint('#efe6c8'), e, 0, 0.1); const [x, z] = on(F, e, 0.1); cyl(0.2, 0.2, 0.2, paint('#e0b040'), x, 1.9, z, 10); }
        fplane(F, 1.0, 1.8, cut(railTex('#1d1d20', 9)), w - 1.55, 0.95, 0.1);
        const [dx, dz] = on(F, 1.2, 0.7); drum(dx, 0, dz);
        park('scooter', ...on(F, 2.6, 1.3), Math.atan2(F.ux, F.uz) + 0.4, 0.35, 1.8);
      },
      // an old boundary wall of brick, whitewashed long ago, its coping of loose bricks; washing hung along it on a rope
      oldwall: (F, w) => {
        const ww = grimeMat({ color: '#cfcbc0', roughness: 1 }, { dirt: 1, streak: 1, crack: 1, bump: 2.6, grain: 1 });
        for (let s = 0; s < w - 0.01; s += 3) { const l = Math.min(3, w - s); fb(F, l, 2.2 + rnd(seed) * 0.15, 0.3, ww, s + l / 2, 0, -0.15).geometry = roughBox(l, 2.3, 0.3, seed++, { edge: 0.04, jitter: 0.06, chip: 0.8 }); }
        for (let s = 0.15; s < w; s += 0.26) { if (rnd(seed++) < 0.15) continue; const [x, z] = on(F, s, -0.15); box(0.23, 0.075, 0.3, bare, x, 2.3 + rnd(seed) * 0.03, z, ryOf(F) + (rnd(seed * 2) - 0.5) * 0.2); if (rnd(seed * 3) < 0.4) box(0.23, 0.075, 0.3, bare, x, 2.38, z, ryOf(F) + (rnd(seed * 5) - 0.5) * 0.4); }
        patch(F, 2.5, 0.3, 1.6, 0.9); patch(F, w - 3, 0.8, 1.2, 0.8); patch(F, w / 2, 1.3, 0.7, 0.5);
        solid([on(F, 0, 0), on(F, w, 0), on(F, w, -0.3), on(F, 0, -0.3)], 2.3, true);
        const [ax, az] = on(F, 0.6, 0.25), [bx, bz] = on(F, 5.6, 0.2);
        cyl(0.05, 0.06, 3.4, paint('#a8a498'), ax, 0, az, 7); wire([ax, 1.55, az], [bx, 1.5, bz], 0.12);
        const cl = ['#e8a0b0', '#c8402a', '#6a6a8a', '#b03a4a', '#d8c8b8', '#3a4a7a'];
        for (let i = 0; i < 6; i++) cloth(F, 1.1 + i * 0.75, 0.75 + rnd(i) * 0.2, 0.22, 0.6, 0.7 + rnd(i * 3) * 0.3, cl[i]);
        const pl = pole(...on(F, w * 0.62, 0.35), 8); if (home) wire(pl, [393.6, 7.05, -403.6], 0.7);
        for (let k = 0; k < 3; k++) { const t = add(new THREE.Mesh(new THREE.TorusGeometry(0.22 + k * 0.05, 0.02, 5, 14), dark)); t.position.set(pl[0] + 0.12, 5.2 + k * 0.5, pl[2]); t.rotation.y = k; }
      },
      // an old brick wall painted with a school's advertisement in big hand-lettering (a made-up school and number)
      adwall: (F, w) => {
        const ww = grimeMat({ color: '#cfcbc0', roughness: 1 }, { dirt: 1, streak: 1, crack: 1, bump: 2.6, grain: 1 });
        fb(F, w, 3.2, 0.34, ww, w / 2, 0, -0.17).geometry = roughBox(w, 3.2, 0.34, seed++, { edge: 0.05, jitter: 0.07, chip: 0.9 });
        const ad = canvasTex(1024, 384, (x) => {
          x.fillStyle = '#d6d0c2'; x.fillRect(0, 0, 1024, 384);
          const t = (s: string, px: number, py: number, size: number, fill: string, glow: string) => { x.font = `900 ${size}px "Kohinoor Devanagari", Impact, sans-serif`; x.lineJoin = 'round'; x.strokeStyle = glow; x.lineWidth = size * 0.22; x.strokeText(s, px, py); x.fillStyle = fill; x.fillText(s, px, py); };
          x.fillStyle = '#111'; x.fillRect(0, 0, 1024, 8);
          t('किताबें फ्री', 20, 90, 84, '#111', '#d8f02a'); t('(NURSERY)', 560, 84, 68, '#111', '#d8f02a');
          t('ENGLISH MEDIUM · P.G. TO VIII', 20, 190, 64, '#111', '#f09a2a');
          t('बाल विद्या मंदिर', 60, 340, 150, '#111', '#f0562a');
          for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(120,110,95,${R(i) * 0.25})`; x.fillRect(R(i * 3) * 1024, R(i * 7) * 384, 10 + R(i * 2) * 60, 4 + R(i * 5) * 16); }
          x.fillStyle = 'rgba(60,50,40,0.18)'; for (let r = 0; r < 24; r++) x.fillRect(0, r * 16, 1024, 1);
        });
        fplane(F, w - 0.3, 2.1, tex(ad, { roughness: 1 }), w / 2, 1.15, 0.012);
        fplane(F, 1.8, 0.22, tex(textTex(512, 64, '#cfcbc0', [['राजेश पें. 90000 54321', '#222', 40]])), w - 1.4, 2.5, 0.012);
        solid([on(F, 0, 0), on(F, w, 0), on(F, w, -0.34), on(F, 0, -0.34)], 3.2, true);
        { const [x, z] = on(F, 1, -0.6), [x2, z2] = on(F, 3, -0.8); shrubs.push([x, 3.6, z, 1.0, 0.5], [x2, 3.9, z2, 1.2, 0.3]); }
      },
      // a plain cream compound wall, slogans painted on it in green, a green sheet gate, a child's mural
      slogan: (F, w) => {
        const cw = paint('#e2d6ba');
        for (let s = 0; s < w - 0.01; s += 3.5) { const l = Math.min(3.5, w - s); fb(F, l, 1.9, 0.24, cw, s + l / 2, 0, -0.12); fb(F, 0.34, 2.05, 0.34, cw, s, 0, -0.12); }
        fplane(F, 3.0, 1.2, tex(textTex(512, 200, '#e2d6ba', [['सेवा से ही मानव का', '#2f8a4a', 46], ['विकास होता है।', '#2f8a4a', 46], ['शिक्षार्थ आइये - सेवार्थ जाइये', '#c8402a', 36]])), 1.9, 1.0, 0.012);
        fb(F, 1.6, 1.7, 0.05, std('#2f7a5a', 0.6, { metalness: 0.3 }), 4.6, 0.05, -0.05);
        const mural = canvasTex(128, 160, (x) => { x.fillStyle = '#8fd0f0'; x.fillRect(0, 0, 128, 160); x.fillStyle = '#6ac04a'; x.fillRect(0, 100, 128, 60); x.fillStyle = '#f0d040'; x.beginPath(); x.arc(100, 30, 16, 0, 7); x.fill(); x.lineWidth = 6; ['#e03a3a', '#f0a030', '#f0e040', '#40b040', '#4060d0'].forEach((c, i) => { x.strokeStyle = c; x.beginPath(); x.arc(50, 100, 50 - i * 6, Math.PI, 0); x.stroke(); }); x.fillStyle = '#d04a3a'; x.fillRect(40, 110, 30, 24); });
        fplane(F, 1.2, 1.5, tex(mural, { roughness: 1 }), 6.6, 1.0, 0.012);
        solid([on(F, 0, 0), on(F, w, 0), on(F, w, -0.24), on(F, 0, -0.24)], 1.9, true);
        pole(...on(F, 8.5, 0.35), 8);
      },
    };
    const tops: [number, number, number][] = [];
    const LINE = home ? ROWC : LANE;
    for (const [seg, side, s0, w, d, kind] of home ? PLOTS : LANE_PLOTS) {
      const F = plotFace(seg, side, s0, w, LINE);
      K[kind](F, w, d);
    }
    // kerb stones and an open drain along both sides, a pole every so often with its tangle of wires, things left about
    for (let seg = home ? 1 : 0; seg <= LINE.length - 2; seg++) {
      const a = LINE[seg], b = LINE[seg + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ry = Math.atan2(-uz, ux);
      for (const side of [1, -1]) {
        const mx = side * uz, mz = -side * ux;
        // (clear of the side streets: here the one by the tank; on the lane the two going off east, the junction)
        const s0 = home ? (seg === 3 && side === 1 ? 7.5 : 0.5) : seg === 0 ? 2 : side === -1 ? 3.5 : 0.3;
        const s1 = home ? (seg === 2 ? L - 3.5 : L - 0.3) : seg === 3 ? (side === 1 ? L + 2.4 : L - 0.3) : side === -1 ? L - 3.5 : L + 0.3;
        for (let s = s0; s < s1; s += 0.92) {
          if (rnd(seed++) < 0.08) continue;
          box(0.88, 0.16 + rnd(seed) * 0.03, 0.22, cementLight, a[0] + ux * s + mx * 2.62, 0, a[1] + uz * s + mz * 2.62, ry + (rnd(seed * 3) - 0.5) * 0.06, { edge: 0.035, jitter: 0.02, chip: 0.5 });
        }
        const dr = add(new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, 0.3), new THREE.MeshStandardMaterial({ color: '#1f1c18', roughness: 0.2, transparent: true, opacity: 0.8 })));
        dr.rotation.order = 'YXZ'; dr.rotation.y = ry; dr.rotation.x = -Math.PI / 2; dr.position.set(a[0] + ux * (s0 + s1) / 2 + mx * 2.9, 0.06, a[1] + uz * (s0 + s1) / 2 + mz * 2.9);
      }
      if (seg >= 3 || !home) for (let s = 4; s < L; s += 13) { const side = (Math.round(s) % 2) * 2 - 1; tops.push(pole(a[0] + ux * s + side * uz * 2.85, a[1] + uz * s - side * ux * 2.85, 8.2)); }
    }
    for (let i = 1; i < tops.length; i++) { wire(tops[i - 1], tops[i], 0.7); wire([tops[i - 1][0], tops[i - 1][1] - 0.6, tops[i - 1][2]], [tops[i][0], tops[i][1] - 0.7, tops[i][2]], 1.0); wire(tops[i - 1], [tops[i][0] + 1, tops[i][1] - 1.4, tops[i][2] + 1], 1.3); }
    for (const t of tops) { tbox(0.4, 0.5, 0.25, std('#c9ccc8', 0.5), t[0], 4.2, t[2] + 0.15); for (let k = 0; k < 2; k++) { const c = add(new THREE.Mesh(new THREE.TorusGeometry(0.2 + k * 0.06, 0.018, 5, 14), dark)); c.position.set(t[0] + 0.13, 5.6 + k * 0.6, t[2]); c.rotation.y = k * 1.3; } }
    if (home) {
      const p1 = pole(393.6, -403.6, 7.5);
      if (tops[0]) wire(p1, tops[0], 1.0);
      wire(p1, [389.6, 7.6, -415.4], 0.6);
    }
    // a handcart left by the corner (on the lane: by the kiosk, its top bare boards)
    {
      const [hx, hz, hr] = home ? [408.6, -385.6, 0.4] : [534.0, -480.0, 1.3], wd = paint('#6a5a48', { dirt: 1 });
      box(2.0, 0.07, 1.1, wd, hx, 0.75, hz, hr);
      for (const [a, b] of [[-0.7, -0.5], [0.7, -0.5], [0.7, 0.5], [-0.7, 0.5]]) { const w = add(new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 5, 14), dark)); w.position.set(hx + a * Math.cos(hr) + b * Math.sin(hr), 0.36, hz - a * Math.sin(hr) + b * Math.cos(hr)); w.rotation.y = hr; }
      world?.addWall(boxRing(hx, hz, 2.0, 1.1, hr), 0.9, false);
    }
  }

  // ---------------- the trees' platforms (round, washed, cracked), their feet whitewashed
  for (const [x, z, r, col, hash] of platforms) {
    const geo = new THREE.CylinderGeometry(r, r + 0.07, 0.5, 13, 1);
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const a = Math.round(Math.atan2(p.getZ(i), p.getX(i)) * 2), k = 1 + (rnd(a * 3.3 + x) - 0.5) * 0.09; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); if (p.getY(i) > 0) p.setY(i, p.getY(i) + (rnd(a + z) - 0.5) * 0.05); }
    const flat = geo.toNonIndexed(); flat.computeVertexNormals();
    const pm = add(new THREE.Mesh(flat, paint(col, { dirt: 1, crack: 1 })));
    pm.position.set(x, 0.25, z); pm.castShadow = pm.receiveShadow = true;
    // the whitewash on the trunk itself (the tree's girth and turn: trees.ts), a red thread tied round it
    const k = (hash * 7.31) % 1, s = 0.8 + k * 0.55;
    const foot = add(new THREE.Mesh(new THREE.CylinderGeometry(0.406 * s + 0.03, 0.504 * s + 0.03, 1.7, 8, 1, true), paint('#e6e2d8', { dirt: 0.6, crack: 1, streak: 0.4 })));
    foot.position.set(x, 0.85, z); foot.rotation.y = hash * 40;
    const thread = add(new THREE.Mesh(new THREE.CylinderGeometry(0.4 * s + 0.02, 0.41 * s + 0.02, 0.05, 8, 1, true), std('#c8281e', 1)));
    thread.position.set(x, 1.45, z); thread.rotation.y = hash * 40;
    stones(x, z, 5, r + 0.4, slab, 0.12);
    world?.addPost(x, z, r * 0.8, 0.5);
    world?.addPost(x, z, 0.5, 8);
  }

  for (const [k, m] of bikes) void parkedKind(g, k, m);
  for (const t of makeTrees(trees)) g.add(t);
  // one mesh for each material: the street is a thousand small pieces
  {
    const lots = new Map<string, { m: THREE.Material; cast: boolean; recv: boolean; geos: THREE.BufferGeometry[]; from: THREE.Mesh[] }>();
    for (const o of [...g.children]) {
      const me = o as THREE.Mesh;
      if (!me.isMesh || (me as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(me.material) || me.children.length || !me.geometry.getAttribute('position')) continue;
      const k = `${me.material.uuid}${me.castShadow ? 'c' : ''}${me.receiveShadow ? 'r' : ''}`;
      let l = lots.get(k); if (!l) lots.set(k, (l = { m: me.material, cast: me.castShadow, recv: me.receiveShadow, geos: [], from: [] }));
      me.updateMatrix();
      const ge = (me.geometry.index ? me.geometry.toNonIndexed() : me.geometry.clone()).applyMatrix4(me.matrix);
      if (!ge.getAttribute('normal')) ge.computeVertexNormals();
      if (!ge.getAttribute('uv')) ge.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ge.getAttribute('position').count * 2), 2));
      for (const n of Object.keys(ge.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') ge.deleteAttribute(n);
      l.geos.push(ge); l.from.push(me);
    }
    for (const l of lots.values()) {
      if (l.geos.length < 2) continue;
      const all = mergeGeometries(l.geos);
      if (!all) continue;
      for (const me of l.from) { g.remove(me); me.geometry.dispose(); }
      const one = new THREE.Mesh(all, l.m); one.castShadow = l.cast; one.receiveShadow = l.recv; g.add(one);
    }
  }
  const sh = makeShrubs(shrubs);
  if (sh) g.add(sh);
  return g;
}
