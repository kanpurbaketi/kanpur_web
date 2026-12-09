import * as THREE from 'three';
import type { CollisionWorld } from '../player/collide';
import { grimeMat } from './grime';
import { makeShrubs, makeTrees, TREE, type ShrubLump, type TreeSpot } from './trees';
import { parkedKind } from './chandraGupta';
import { rnd } from './geo';
import { pointInPoly, type MapData, type P2 } from './types';
import { brick, canvasTex, flag, plaster } from './srinivasHome';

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
                   litter at the edges, a few cars parked on it, covered cars, an old roofless hut, a lamp post, a bank
                   of earth and scrub along the viaduct
   the lane, S     a row of small houses: white-washed brick with a blue sheet door, a granite-clad house with a brown
                   gate and a balcony of plants, a pink one, a blue one with pots on its ledge and a ladder against it, a
                   yellow one with red dots and a blue door; big peepals on round platforms, their feet whitewashed; past
                   the house a white one with a blue door and a wood-clad one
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
  [377.2, 382.4, -406.6, 7], [382.4, 387.6, -406.6, 8], [387.6, 391.2, -406.2, 6], [391.2, 398.0, -406.4, 8],
  [401.6, 407.2, -404.2, 7], [407.2, 416.2, -405.6, 7], [430.2, 435.2, -406.4, 6], [435.2, 444.0, -406.6, 8],
];
const ring = (x0: number, x1: number, z0: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const PLACES: P2[][] = [GROUND, YARD, CREAM, TEMPLE, SUB, ...SOUTH.map(([a, b, f, d]) => ring(a, b, f, f + d))];

/** the map's buildings and its trees on these places: gone */
export function clearEidgahRow(map: MapData): void {
  const on = (pts: P2[]) => PLACES.some((P) => pts.some(([x, z]) => pointInPoly(x, z, P)) || P.some(([x, z]) => pointInPoly(x, z, pts)));
  map.buildings = map.buildings.filter((b) => !on(b.pts));
  map.furniture = map.furniture.filter((f) => !PLACES.some((P) => pointInPoly(f.p[0], f.p[1], P)) && !(f.p[1] > -412 && f.p[1] < -398 && f.p[0] > 376 && f.p[0] < 445));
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

interface Kit {
  g: THREE.Group;
  box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, ry?: number): THREE.Mesh;
  solid(pts: P2[], h: number, thin?: boolean): void;
  plane(w: number, h: number, m: THREE.Material, x: number, y: number, z: number, ry: number): THREE.Mesh;
}

/** a box's ring on the ground, its middle at (x, z), turned ry */
const boxRing = (x: number, z: number, w: number, d: number, ry: number): P2[] => {
  const c = Math.cos(ry), s = Math.sin(ry);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c] as P2);
};

/**
 * The lane and its corner, built (see the top), walls into `world`. The house itself is srinivasHome.ts's.
 */
export function buildEidgahRow(world: CollisionWorld | null): THREE.Group {
  const g = new THREE.Group();
  g.name = 'eidgah_row';
  const K: Kit = {
    g,
    box(w, h, d, m, x, y, z, ry = 0) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y + h / 2, z);
      b.rotation.y = ry;
      b.castShadow = b.receiveShadow = true;
      g.add(b);
      return b;
    },
    solid(pts, h, thin = false) { world?.addWall(pts, h, false, h, thin); },
    plane(w, h, m, x, y, z, ry) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      p.position.set(x, y, z);
      p.rotation.y = ry;
      g.add(p);
      return p;
    },
  };
  const std = (color: string, rough = 0.95, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  const tex = (map: THREE.Texture, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.9, ...extra });
  const cut = (map: THREE.Texture, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.7, alphaTest: 0.5, side: THREE.DoubleSide, ...extra });
  const white = grimeMat({ color: '#e7e3d8', roughness: 1 }, { streak: 1, dirt: 0.7, crack: 0.3 });
  const orange = grimeMat({ color: '#cf7f30', roughness: 1 }, { streak: 0.6, dirt: 0.5 });
  const cement = grimeMat({ color: '#8f8c86', roughness: 1 }, { streak: 0.5, dirt: 0.8, crack: 0.5 });
  const cementLight = grimeMat({ color: '#b9b5ac', roughness: 1 }, { streak: 0.4, dirt: 0.7 });
  const dark = std('#15181c', 0.6);
  const trees: TreeSpot[] = [];
  const shrubs: ShrubLump[] = [];
  const platforms: [number, number, number, string][] = [];

  // ---------------- across BS Park Lane, by the junction: the low grey wall, a paan stall, two tree rings
  {
    const u: P2 = [0.562, 0.827], n: P2 = [0.827, -0.562];          // BS Park Lane's way (to the south-east) and its east
    const J: P2 = [353, -437];
    const at = (s: number, o: number): P2 => [J[0] + u[0] * s + n[0] * o, J[1] + u[1] * s + n[1] * o];
    const ry = Math.atan2(u[0], u[1]) + Math.PI / 2;                  // a box's x along the road
    for (let s = -10; s < 18; s += 4.2) {
      const [x, z] = at(s + 2.1, -7.0);
      K.box(4.0, 1.25, 0.3, cement, x, 0, z, ry);
      K.box(0.4, 1.4, 0.42, cement, ...at(s, -7.0).flatMap((v, i) => (i ? [0, v] : [v])) as [number, number, number], ry);
      K.box(3.3, 0.8, 0.05, std('#6d6a64'), x + n[0] * 0.17, 0.25, z + n[1] * 0.17, ry);   // the recessed panel
    }
    K.solid([at(-10, -7.2), at(18, -7.2), at(18, -6.8), at(-10, -6.8)], 1.3, true);
    // the stall, against the wall
    const [sx, sz] = at(6, -6.1);
    K.box(1.7, 1.1, 0.75, std('#3a2e22'), sx, 0.3, sz, ry);
    K.box(1.7, 0.08, 0.9, std('#5a4030'), sx, 1.4, sz, ry);
    const p = K.plane(1.6, 0.8, tex(packetsTex()), sx + n[0] * 0.39, 0.6, sz + n[1] * 0.39, ry);
    p.rotation.y = Math.atan2(n[0], n[1]);
    const canopy = K.box(2.2, 0.04, 1.4, std('#b8323a', 0.8), sx + n[0] * 0.3, 2.1, sz + n[1] * 0.3, ry);
    void canopy;
    for (const e of [-1, 1]) K.box(0.05, 2.1, 0.05, std('#6b5a40'), sx + u[0] * e * 1.0 + n[0] * 0.9, 0, sz + u[1] * e * 1.0 + n[1] * 0.9);
    K.box(0.5, 0.3, 0.35, std('#d0402a'), ...(at(9.5, -5.6).flatMap((v, i) => (i ? [0, v] : [v])) as [number, number, number]), ry);   // a red crate
    world?.addPost(sx, sz, 0.8, 1.6);
    // the tree rings: orange-washed, a sapling in each
    for (const s of [0.5, 13]) {
      const [x, z] = at(s, -5.4);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.78, 0.5, 18, 1, true), std('#d9805a'));
      r.position.set(x, 0.25, z); g.add(r);
      const top = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.75, 18), std('#d9805a'));
      top.rotation.x = -Math.PI / 2; top.position.set(x, 0.5, z); g.add(top);
      const soil = new THREE.Mesh(new THREE.CircleGeometry(0.62, 14), std('#5a4a3a'));
      soil.rotation.x = -Math.PI / 2; soil.position.set(x, 0.42, z); g.add(soil);
      K.box(0.06, 2.4, 0.06, std('#6b5a48'), x, 0.4, z);
      shrubs.push([x, 2.9, z, 0.7, 0.5], [x + 0.3, 2.5, z - 0.2, 0.5, 0.3]);
      world?.addPost(x, z, 0.78, 0.5);
    }
  }

  // ---------------- the generator yard (BS Park Lane's east side, under the viaduct)
  {
    const u: P2 = [0.562, 0.827], n: P2 = [0.827, -0.562];
    const ry = Math.atan2(u[0], u[1]) + Math.PI / 2;
    const J: P2 = [353, -437];
    const at = (s: number, o: number): P2 => [J[0] + u[0] * s + n[0] * o, J[1] + u[1] * s + n[1] * o];
    const s0 = 2, s1 = 18.5, o = 6.2, L = s1 - s0;
    const [mx, mz] = at((s0 + s1) / 2, o);
    const strip = stripTex(); strip.repeat.set(L / 3, 0.6);
    K.box(L, 0.55, 0.45, tex(strip), mx, 0, mz, ry);
    const rail = railTex('#8a96a2', 10); rail.repeat.set(L / 2.2, 1);
    K.plane(L, 2.0, cut(rail, { metalness: 0.4 }), mx, 1.55, mz, ry);
    // the yellow V's
    const vm = std('#e0a832', 0.6);
    for (let s = s0 + 1.5; s < s1 - 1; s += 3.2) {
      for (const e of [-1, 1]) {
        const [x, z] = at(s + e * 0.6, o - 0.18);
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 8), vm);
        c.position.set(x, 1.6, z);
        c.rotation.y = ry; c.rotation.z = e * 0.3;
        g.add(c);
      }
    }
    K.solid([at(s0, o - 0.3), at(s1, o - 0.3), at(s1, o + 0.3), at(s0, o + 0.3)], 2.5, true);
    // the back and far sides: a plain wall
    K.box(L, 2.4, 0.25, cementLight, ...(at((s0 + s1) / 2, o + 9.5).flatMap((v, i) => (i ? [0, v] : [v])) as [number, number, number]), ry);
    // the generators: big green boxes, their exhausts up top
    const green = std('#2f9a7c', 0.55, { metalness: 0.2 });
    for (const [s, w] of [[5.5, 3.4], [9.6, 3.4], [14.0, 3.6]] as [number, number][]) {
      const [x, z] = at(s, o + 4.2);
      K.box(w, 2.1, 1.7, green, x, 0.15, z, ry);
      K.box(w - 0.4, 0.15, 1.5, std('#e8e8e4'), x, 0.6, z, ry);         // the white stripe
      K.box(0.6, 0.4, 0.6, std('#9a9a96', 0.5, { metalness: 0.6 }), x, 2.25, z, ry);
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.6, 10), std('#b9b7b0', 0.5, { metalness: 0.5 }));
      ex.rotation.z = Math.PI / 2; ex.rotation.y = ry; ex.position.set(x, 2.5, z); g.add(ex);
      world?.addWall(boxRing(x, z, w, 1.7, ry), 2.3, false);
    }
    // blue drums and a concrete tank
    for (const [s, oo] of [[3.2, 2.2], [3.9, 2.5], [4.0, 1.7]] as [number, number][]) {
      const [x, z] = at(s, o + oo);
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 14), std('#2860b0', 0.5));
      d.position.set(x, 0.44, z); g.add(d);
    }
    // a tree at the yard's corner, the clothes seller's sheet and his line of clothes under it
    const [tx, tz] = at(19.6, 5.0);
    trees.push([tx, tz, 0.31, TREE.neem]);
    world?.addPost(tx, tz, 0.35, 6);
    const [cx, cz] = at(20.6, 3.0);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), tex(clothesTex()));
    sheet.rotation.x = -Math.PI / 2; sheet.rotation.z = ry; sheet.position.set(cx, 0.04, cz); g.add(sheet);
    K.box(2.6, 0.3, 1.4, std('#8a7a68'), cx, 0, cz, ry).position.y = -0.1;
    const cols = ['#5a3a4a', '#2a2a3a', '#7a5a5a', '#3a4a6a', '#c8c0b0', '#4a3a2a'];
    for (let i = 0; i < 6; i++) {
      const [hx, hz] = at(19.4 + i * 0.3, 4.4);
      K.box(0.28, 0.9 + R(i) * 0.3, 0.02, std(cols[i], 1), hx, 0.9, hz, ry);
    }
  }

  // ---------------- the cream house behind the yard (two floors, orange bands, a black water tank)
  {
    const [x0, z0] = CREAM[0], [x1, z1] = CREAM[2];
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const cream = grimeMat({ color: '#e9dfc4', roughness: 1 }, { streak: 0.8, dirt: 0.5 });
    K.box(w, 6.4, d, cream, cx, 0, cz);
    for (const y of [3.1, 6.3]) K.box(w + 0.5, 0.22, d + 0.5, orange, cx, y, cz);
    for (const wx of [x0 + 1.6, x0 + 4.4, x0 + 7.0]) {
      K.box(1.0, 1.2, 0.06, dark, wx, 4.2, z1 + 0.01);
      K.box(1.3, 0.12, 0.45, orange, wx, 5.5, z1 + 0.2);               // the sunshade
    }
    K.box(1.0, 2.0, 0.06, std('#5a3a2a'), x0 + 5.6, 0, z1 + 0.01);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 14), std('#1a2440', 0.5));
    tank.position.set(x0 + 2, 7.1, z0 + 2); g.add(tank);
    K.box(1.5, 1.1, 0.5, std('#c8b8a0'), x1 - 1.5, 6.5, z0 + 2);       // the stair's head
    K.solid(CREAM, 7);
    // its wall to the lane: white, an orange pilaster, wire along the top
    K.box(w, 2.0, 0.22, white, cx, 0, z1 + 0.25);
    K.box(0.42, 2.1, 0.3, orange, cx, 0, z1 + 0.25);
  }

  // ---------------- Shri Shani Dham, on the corner
  {
    const [x0, z0] = TEMPLE[0], [x1, z1] = TEMPLE[2];
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = 3.0;
    const salmon = grimeMat({ color: '#e98d72', roughness: 1 }, { streak: 0.5, dirt: 0.4 });
    const red = std('#e2471f', 0.7);
    // the plinth: a step of white tiles to the lane
    K.box(w + 0.4, 0.3, d + 0.6, std('#dcdad4', 0.5), cx, 0, cz + 0.15);
    K.box(w * 0.55, 0.15, 0.5, std('#e4e2dc', 0.5), x0 + w * 0.45, 0, z1 + 0.55);
    // the back and the shrine's inside (dark, a glow of lamps)
    K.box(w, H, 0.25, salmon, cx, 0.3, z0 + 0.12);                     // north wall
    K.box(0.25, H, d, salmon, x1 - 0.12, 0.3, cz);                     // east wall (the poster on it)
    K.box(1.6, H, 0.25, salmon, x0 + 0.8, 0.3, z1 - 0.12);              // the solid bit of the front, west end
    K.box(0.25, H, 1.4, salmon, x0 + 0.12, 0.3, z0 + 0.7);              // the solid bit of the west face
    K.box(w - 0.5, H - 0.2, d - 0.5, std('#3a1a12', 1), cx + 0.1, 0.3, cz);
    K.box(1.2, 1.4, 0.1, new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff9a40', emissiveIntensity: 0.6 }), cx + 0.6, 0.9, z0 + 0.4);
    // the red lattice gates on the two faces to the roads, a red base under them
    const lat = latticeTex(); lat.repeat.set(3, 1.6);
    const latM = cut(lat, { metalness: 0.3 });
    const lf = w - 1.6, ld = d - 1.4;
    K.plane(lf, H - 0.8, latM, x0 + 1.6 + lf / 2, 0.3 + 0.8 + (H - 0.8) / 2, z1 - 0.1, 0);
    K.plane(ld, H - 0.8, latM, x0 + 0.1, 0.3 + 0.8 + (H - 0.8) / 2, z0 + 1.4 + ld / 2, Math.PI / 2);
    K.box(lf, 0.8, 0.22, red, x0 + 1.6 + lf / 2, 0.3, z1 - 0.12);
    K.box(0.22, 0.8, ld, red, x0 + 0.12, 0.3, z0 + 1.4 + ld / 2);
    for (const px of [x0 + 1.6, x0 + 1.6 + lf / 2, x1 - 0.1]) K.box(0.16, H, 0.2, red, px, 0.3, z1 - 0.1);
    // a sun of gold over the gate, a globe lamp, a red cloth on the gate
    const sun = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20, 0, Math.PI), std('#e2b040', 0.4, { metalness: 0.6 }));
    sun.position.set(x0 + 2.4, 2.3, z1 - 0.04); sun.rotation.y = Math.PI; g.add(sun);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshStandardMaterial({ color: '#f4ead0', emissive: '#ffe8b0', emissiveIntensity: 0.4, roughness: 0.3 }));
    globe.position.set(x0 + 2.9, 2.55, z1 + 0.18); g.add(globe);
    K.box(0.3, 0.7, 0.02, std('#d0202a', 1), x0 + 1.75, 1.8, z1 + 0.02);
    // the overhang: a white fascia with the mantra, the grey battlements above
    K.box(w + 1.0, 0.18, d + 1.0, std('#c9c7c2'), cx, H + 0.3, cz + 0.1);
    const fascia = tex(textTex(1024, 64, '#f1efea', [['ॐ नीलांजन समाभासं रविपुत्रं यमाग्रजम् ।  श्री शनि धाम', '#1a1a1a', 40]]));
    K.plane(w + 1.0, 0.42, fascia, cx, H + 0.69, cz + d / 2 + 0.61, 0);
    K.plane(d + 1.0, 0.42, fascia, x0 - 0.51, H + 0.69, cz + 0.1, -Math.PI / 2);
    K.box(w + 1.0, 0.42, 0.04, std('#f1efea'), cx, H + 0.48, z0 - 0.4);
    const grey = std('#c4c3c0');
    K.box(w + 0.6, 0.35, d + 0.6, grey, cx, H + 0.9, cz + 0.1);
    for (let i = 0; i < 5; i++) {
      const tall = i % 2 === 0;
      K.box(0.9, tall ? 0.9 : 0.5, 0.3, grey, x0 + 0.2 + i * (w - 0.4) / 4, H + 1.25, z1 + 0.25);
    }
    for (let i = 0; i < 3; i++) K.box(0.3, i === 1 ? 0.9 : 0.55, 0.9, grey, x0 - 0.15, H + 1.25, z0 + 0.6 + i * (d - 1.2) / 2);
    // the spire: a little glass room, four red posts, a red pyramid and a flag
    const sx = x1 - 1.3, sz = z0 + 1.4, top = H + 1.25;
    K.box(0.9, 0.9, 0.9, std('#3a4a52', 0.2, { metalness: 0.3 }), sx, top, sz);
    for (const [ex, ez] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) K.box(0.08, 1.4, 0.08, red, sx + ex, top, sz + ez);
    K.box(1.3, 0.1, 1.3, red, sx, top + 1.4, sz);
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.3, 4), red);
    pyr.position.set(sx, top + 2.15, sz); pyr.rotation.y = Math.PI / 4; g.add(pyr);
    const f = flag(1.4, 0.1); f.position.set(sx, top + 2.7, sz); g.add(f);
    (f.children[1] as THREE.Mesh).material = std('#d42a1a', 0.9, { side: THREE.DoubleSide });
    // the picture on the east wall
    K.plane(0.8, 1.0, tex(darbarTex()), x1 + 0.01, 1.6, cz - 0.4, Math.PI / 2);
    K.solid(TEMPLE, 4.5);
  }

  // ---------------- the arch over the lane
  {
    const ax = 381.3, zs = -407.9, zn = -414.5, H = 4.3, span = zs - zn;
    const maroon = grimeMat({ color: '#8b3b30', roughness: 1 }, { streak: 0.8, dirt: 0.8, crack: 0.4 });
    for (const pz of [zs, zn]) {
      K.box(0.55, H, 0.55, maroon, ax, 0, pz);
      K.box(0.58, 1.1, 0.58, std('#e6ddd2'), ax, 0, pz);                 // whitewash, flaking low
      world?.addPost(ax, pz, 0.3, H);
      const poster = tex(godPoster());
      K.plane(0.42, 1.26, poster, ax - 0.29, 2.6, pz, -Math.PI / 2);
      K.plane(0.42, 1.26, poster, ax + 0.29, 2.6, pz, Math.PI / 2);
      K.plane(0.4, 0.5, tex(billTex(pz > -410 ? 0.7 : 0.2)), ax - 0.29, 1.4, pz, -Math.PI / 2);
    }
    K.box(0.62, 0.55, span + 1.4, maroon, ax, H, (zs + zn) / 2);
    K.box(0.8, 0.14, span + 1.7, maroon, ax, H + 0.55, (zs + zn) / 2);
  }

  // ---------------- the substation's wall, gate, board; inside, the transformers
  {
    const [x0, z0] = SUB[0], [x1, z1] = SUB[2];
    const fz = z1, gx0 = 397.6, gx1 = 401.2, H = 2.3;
    const seg = (a: number, b: number, z: number) => {
      if (b - a < 0.1) return;
      K.box(b - a, H, 0.22, white, (a + b) / 2, 0, z);
      for (let x = a; x <= b + 0.01; x += 3.0) K.box(0.42, H + 0.08, 0.3, orange, Math.min(x, b), 0, z);
      K.solid([[a, z - 0.12], [b, z - 0.12], [b, z + 0.12], [a, z + 0.12]], H, true);
    };
    seg(x0, gx0, fz); seg(gx1, x1, fz);
    // side and back walls
    K.box(0.22, H, z1 - z0, white, x0, 0, (z0 + z1) / 2);
    K.box(0.22, H, z1 - z0, white, x1, 0, (z0 + z1) / 2);
    K.box(x1 - x0, H, 0.22, white, (x0 + x1) / 2, 0, z0);
    K.solid([[x0 - 0.12, z0], [x0 + 0.12, z0], [x0 + 0.12, z1], [x0 - 0.12, z1]], H, true);
    K.solid([[x1 - 0.12, z0], [x1 + 0.12, z0], [x1 + 0.12, z1], [x1 - 0.12, z1]], H, true);
    K.solid([[x0, z0 - 0.12], [x1, z0 - 0.12], [x1, z0 + 0.12], [x0, z0 + 0.12]], H, true);
    // barbed wire on angle posts along the front
    for (let x = x0 + 1; x < x1; x += 2.4) { if (x > gx0 - 0.2 && x < gx1 + 0.2) continue; K.box(0.04, 0.55, 0.04, std('#7a7a78'), x, H, fz); }
    K.box(x1 - x0, 0.015, 0.015, std('#5a5a58'), (x0 + x1) / 2, H + 0.5, fz);
    K.box(x1 - x0, 0.015, 0.015, std('#5a5a58'), (x0 + x1) / 2, H + 0.3, fz);
    // the gate, both leaves standing open
    const bars = cut(barsTex(), { metalness: 0.4 });
    for (const [hx, dir] of [[gx0, 1], [gx1, -1]] as [number, number][]) {
      K.box(0.5, H + 0.4, 0.5, orange, hx - dir * 0.25, 0, fz);
      const leaf = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.1), bars);
      const a = 1.15;                                                  // swung in (north)
      leaf.position.set(hx + dir * Math.cos(a) * 0.875, 1.08, fz - Math.sin(a) * 0.875);
      leaf.rotation.y = dir > 0 ? a : Math.PI - a;
      g.add(leaf);
    }
    // the board on two posts by the gate
    const board = tex(textTex(512, 256, '#efd99a', [['आदर्श उपकेन्द्र', '#1a1a1a', 64], ['33/11 के.वी. बी.एस. पार्क', '#1a1a1a', 40], ['कानपुर', '#1a1a1a', 36]], '#1a1a1a'));
    K.plane(1.5, 0.75, board, gx1 + 1.4, 1.65, fz + 0.35, Math.PI);
    for (const e of [-0.6, 0.6]) K.box(0.05, 2.0, 0.05, std('#4a4a48'), gx1 + 1.4 + e, 0, fz + 0.38);
    // inside: transformers, lattice frames, insulators, a small control room
    const steel = std('#8d9698', 0.5, { metalness: 0.5 });
    const ins = std('#6b4a32', 0.4);
    for (const [tx, tz] of [[394.5, -425], [399, -427], [404, -425], [396, -436], [403, -436]] as P2[]) {
      K.box(2.0, 2.0, 1.4, steel, tx, 0.3, tz);
      for (let i = 0; i < 5; i++) K.box(0.06, 1.6, 0.5, steel, tx - 0.8 + i * 0.4, 0.5, tz + 0.95);   // the fins
      for (const ex of [-0.6, 0, 0.6]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.9, 8), ins);
        c.position.set(tx + ex, 2.75, tz); g.add(c);
      }
      K.box(2.4, 0.3, 1.8, std('#9a9890'), tx, 0, tz);
      world?.addWall(boxRing(tx, tz, 2.1, 1.6, 0), 2.4, false);
    }
    for (const fx of [393, 400, 407]) {
      for (const e of [-0.9, 0.9]) K.box(0.18, 7.5, 0.18, std('#7a8486', 0.6, { metalness: 0.4 }), fx + e, 0, -431);
      K.box(2.2, 0.2, 0.2, std('#7a8486'), fx, 7.3, -431);
      K.box(2.2, 0.2, 0.2, std('#7a8486'), fx, 5.6, -431);
    }
    K.box(5.0, 3.2, 3.6, white, 395, 0, -441.5);
    K.box(5.4, 0.3, 4.0, orange, 395, 3.2, -441.5);
    world?.addWall(boxRing(395, -441.5, 5, 3.6, 0), 3.4, false);
    // gravel floor
    const gravel = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), std('#9a958a'));
    gravel.rotation.x = -Math.PI / 2; gravel.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2); gravel.receiveShadow = true; g.add(gravel);
    // a big neem inside over the wall, the kiosk under it, the coaching banner, the hand pump
    trees.push([405.5, -419.5, 0.62, TREE.avenue], [393, -418.5, 0.14, TREE.neem]);
    const kx = 404.4, kz = fz + 1.1;
    const rust = grimeMat({ color: '#6e4a36', roughness: 1 }, { dirt: 1, streak: 0.7 });
    K.box(1.9, 1.7, 1.15, rust, kx, 0.25, kz);
    K.box(1.6, 0.8, 0.02, std('#7a6a52', 1), kx, 1.3, kz + 0.59);                   // the sacking hung over it
    for (const e of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), dark); w.rotation.x = Math.PI / 2; w.position.set(kx + e * 0.75, 0.12, kz + 0.55); g.add(w); }
    for (const e of [-1.3, 1.3]) K.box(0.08, 2.3, 0.08, std('#6b5a44'), kx + e, 0, kz + 0.9);
    const roof = K.box(3.2, 0.06, 2.3, std('#8a7e6a', 1), kx, 2.25, kz + 0.2);
    roof.rotation.x = 0.12;
    world?.addPost(kx, kz, 0.95, 2);
    K.plane(2.6, 1.5, tex(coachingTex()), 407.4, 1.25, fz + 0.13, Math.PI);
    // the hand pump on its round apron
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.15, 18), cementLight);
    apron.position.set(408.6, 0.07, fz + 1.2); g.add(apron);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 10), std('#7d8486', 0.6, { metalness: 0.5 }));
    pump.position.set(408.6, 0.65, fz + 1.2); g.add(pump);
    const handle = K.box(0.9, 0.05, 0.05, std('#7d8486', 0.6, { metalness: 0.5 }), 408.3, 1.15, fz + 1.2);
    handle.rotation.z = 0.35;
    K.box(0.07, 0.07, 0.4, std('#7d8486'), 408.6, 0.95, fz + 1.4);
    world?.addPost(408.6, fz + 1.2, 0.15, 1.2);
    // electricity poles by the gate with a transformer between
    for (const px of [388.6, 390.6]) { K.box(0.2, 8.5, 0.2, std('#6a4a3a', 0.8, { metalness: 0.3 }), px, 0, -415.4); world?.addPost(px, -415.4, 0.12, 8); }
    for (const y of [5.6, 7.8]) K.box(2.6, 0.12, 0.12, std('#6a4a3a'), 389.6, y, -415.4);
    K.box(1.2, 1.3, 0.9, std('#8a9294', 0.6, { metalness: 0.4 }), 389.6, 4.3, -415.4);
    K.box(0.45, 0.7, 0.25, std('#c9ccc8'), 388.6, 1.3, -415.15);                      // a meter box
  }

  // ---------------- the big ground
  {
    const shape = new THREE.Shape(GROUND.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ShapeGeometry(shape);
    const t = dustTex(); t.repeat.set(1 / 22, 1 / 22);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.035; m.receiveShadow = true;
    g.add(m);
    // a bank of earth and scrub along the viaduct
    const earth = std('#bfae8e', 1);
    for (let k = 0; k < 9; k++) {
      const s = k / 8, x = 410 + s * 66 + (R(k) - 0.5) * 3, z = -488 - s * 20 + (R(k * 3) - 0.5) * 3;
      const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), earth);
      b.scale.set(6 + R(k * 2) * 3, 1.2 + R(k * 5) * 0.8, 3.5); b.position.set(x, 0, z); b.rotation.y = -0.6;
      g.add(b);
      shrubs.push([x + (R(k * 7) - 0.5) * 6, 1.4, z + (R(k * 9) - 0.5) * 2, 0.9 + R(k) * 0.6, R(k * 11)]);
      if (k % 3 === 1) trees.push([x + 2, z - 3, R(k * 13), TREE.small]);
    }
    // an old roofless hut out on it, bare brick
    {
      const hx = 452, hz = -478, bw = grimeMat({ color: '#9a5a44', roughness: 1 }, { brick: true, dirt: 0.9, crack: 0.8 });
      K.box(4.4, 3.0, 0.3, bw, hx, 0, hz - 2);
      K.box(4.4, 2.2, 0.3, bw, hx, 0, hz + 2);
      K.box(0.3, 3.0, 4.0, bw, hx - 2.05, 0, hz);
      K.box(0.3, 1.0, 4.0, bw, hx + 2.05, 0, hz);
      K.box(0.3, 2.8, 1.6, bw, hx + 2.05, 0, hz - 1.2);
      K.box(4.8, 0.25, 2.4, std('#8a7e70'), hx - 0.2, 3.0, hz - 1.0).rotation.z = 0.05;
      world?.addWall(boxRing(hx, hz, 4.4, 4.3, 0), 3, false);
    }
    // a lamp post and a stray pole
    for (const [lx, lz] of [[428, -430], [466, -458]] as P2[]) {
      K.box(0.14, 8, 0.14, std('#9aa0a0', 0.5, { metalness: 0.5 }), lx, 0, lz);
      K.box(1.4, 0.1, 0.1, std('#9aa0a0'), lx + 0.6, 7.9, lz);
      K.box(0.5, 0.15, 0.25, std('#e8e4d8', 0.4, { emissive: '#fff2c8', emissiveIntensity: 0.2 }), lx + 1.2, 7.8, lz);
      world?.addPost(lx, lz, 0.1, 8);
    }
    // the big peepal leaning over it from the lane
    trees.push([446, -423.5, 0.77, TREE.avenue], [470, -436, 0.23, TREE.avenue]);
    world?.addPost(446, -423.5, 0.55, 8); world?.addPost(470, -436, 0.55, 8);
  }

  // ---------------- covered cars (a grey cloth over each)
  const coverMat = std('#6e7074', 0.95);
  const covered = (x: number, z: number, h: number, len = 4.0) => {
    const geo = new THREE.BoxGeometry(len, 1, 1.75, 16, 4, 6);
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    const sm = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / (len / 2), t = p.getY(i) + 0.5;
      // the bonnet and boot at 0.8 m, the cabin rising to 1.45 between (a little back of the middle)
      const cab = sm(-0.75, -0.25, u) * (1 - sm(0.2, 0.62, u));
      const prof = 0.8 + 0.65 * cab - 0.12 * Math.max(0, Math.abs(u) - 0.85) / 0.15;
      p.setY(i, t * prof + Math.sin(u * 11 + p.getZ(i) * 3) * 0.015 * t);
      // narrower over the cabin, the corners rounded
      const zz = p.getZ(i);
      p.setZ(i, zz * (1 - 0.22 * t * cab - 0.1 * t * t) * (1 - 0.12 * Math.max(0, Math.abs(u) - 0.8) / 0.2));
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, coverMat);
    m.position.set(x, 0.02, z); m.rotation.y = h; m.castShadow = m.receiveShadow = true;
    g.add(m);
    world?.addWall(boxRing(x, z, len, 1.75, h), 1.5, false);
  };
  covered(415.5, -419.4, 0.06);
  covered(421.0, -419.8, 0.02, 4.2);
  covered(437.0, -421.2, -0.25);
  // cars parked on the ground and one auto by the arch
  const cars = new Map<string, THREE.Matrix4[]>();
  const park = (kind: string, x: number, z: number, h: number) => {
    let l = cars.get(kind); if (!l) cars.set(kind, (l = []));
    l.push(new THREE.Matrix4().makeRotationY(h).setPosition(x, 0, z));
    world?.addWall(boxRing(x, z, 1.7, 3.9, h), 1.5, false);
  };
  park('swift', 427.5, -437, 2.6);
  park('maruti', 455, -448, 0.4);
  park('bolero', 433.5, -455, 2.9);
  park('swift', 462, -437.5, 1.9);
  park('autorickshaw', 412, -425, 1.2);
  for (const [k, m] of cars) void parkedKind(g, k, m);

  // ---------------- the houses on the lane's south side
  {
    const H = (i: number) => SOUTH[i];
    const front = (i: number, m: THREE.Material, h: number) => {
      const [a, b, f, d] = H(i);
      K.box(b - a, h, d, m, (a + b) / 2, 0, f + d / 2);
      K.solid(ring(a, b, f, f + d), h);
    };
    const door = (x: number, f: number, col: string, w = 0.95, h = 2.0) => K.box(w, h, 0.06, std(col, 0.6, { metalness: 0.3 }), x, 0.1, f - 0.02);
    const win = (x: number, y: number, f: number, w = 0.9, h = 1.0) => { K.box(w + 0.16, h + 0.16, 0.05, std('#d8d4cc'), x, y - 0.08, f - 0.02); K.box(w, h, 0.06, dark, x, y, f - 0.04); };
    const slab = std('#cfc9be');
    // 0: whitewashed brick, a blue sheet door with a number painted on it, a meter, a stepped parapet
    {
      const [a, , f] = H(0);
      front(0, tex(brick('#dedbd2')), 3.1);
      K.box(1.2, 2.1, 0.06, std('#2d62c4', 0.6, { metalness: 0.3 }), a + 3.2, 0, f - 0.02);
      K.plane(0.5, 0.35, tex(textTex(128, 96, '#2d62c4', [['L 65', '#111', 40], ['01', '#111', 36]])), a + 3.0, 1.75, f - 0.06, Math.PI);
      K.box(0.32, 0.4, 0.12, std('#c9ccc8'), a + 4.1, 2.0, f - 0.06);
      for (let i = 0; i < 4; i++) K.box(0.9, i % 2 ? 0.35 : 0.6, 0.25, tex(brick('#dedbd2')), a + 0.6 + i * 1.3, 3.1, f + 0.15);
    }
    // 1: granite-clad, a brown gate under an arched grille, the om and a balcony of plants over it
    {
      const [a, b, f, d] = H(1);
      const granite = grimeMat({ color: '#3a3c3a', roughness: 0.55 }, { grain: 1, dirt: 0.4, streak: 0.3 });
      K.box(b - a, 3.4, d, granite, (a + b) / 2, 0, f + d / 2);
      K.solid(ring(a, b, f, f + d), 3.4);
      const gate = K.box(2.6, 2.3, 0.06, std('#8a6a48', 0.5, { metalness: 0.4 }), (a + b) / 2 - 0.3, 0, f - 0.03);
      void gate;
      const arch = new THREE.Mesh(new THREE.CircleGeometry(1.3, 16, 0, Math.PI), std('#2a3a5a', 0.4, { metalness: 0.5 }));
      arch.scale.y = 0.35; arch.position.set((a + b) / 2 - 0.3, 2.3, f - 0.04); arch.rotation.y = Math.PI; g.add(arch);
      K.plane(2.8, 0.36, tex(textTex(512, 64, '#3a3c3a', [['ॐ   नमो   महा   नारायण', '#d23a2a', 44]])), (a + b) / 2 - 0.3, 3.0, f - 0.04, Math.PI);
      K.box(b - a + 0.4, 0.2, 1.0, slab, (a + b) / 2, 3.4, f + 0.3);
      K.box(b - a + 0.4, 0.4, 0.3, std('#2e302e', 0.5), (a + b) / 2, 3.6, f - 0.05);
      const rail = railTex('#b9b09a', 6); rail.repeat.set(3, 1);
      K.plane(b - a, 0.9, cut(rail), (a + b) / 2, 4.45, f - 0.05, Math.PI);
      for (let i = 0; i < 5; i++) shrubs.push([a + 0.6 + i * 1.0, 4.3, f + 0.3, 0.35, R(i * 3)]);
      K.box(b - a - 0.4, 3.0, d - 1.5, white, (a + b) / 2, 3.6, f + 0.75 + (d - 1.5) / 2);
      win((a + b) / 2, 4.6, f + 0.74);
    }
    // 2: a pink low house
    {
      const [a, b, f] = H(2);
      front(2, tex(plaster('#e6b6bf', 11)), 2.8);
      door((a + b) / 2, f, '#5a3a2a', 0.9, 1.9);
      K.box(b - a + 0.2, 0.15, 0.6, slab, (a + b) / 2, 2.8, f + 0.2);
    }
    // 3: blue, a ledge of pots, a ladder against it, clothes hung, a cooler; the upper floor bare red brick
    {
      const [a, b, f, d] = H(3);
      front(3, tex(plaster('#5f9fd8', 13)), 3.2);
      K.box(b - a, 3.0, d - 1.2, tex(brick('#b5573a')), (a + b) / 2, 3.2, f + 0.6 + (d - 1.2) / 2);
      win(a + 1.5, 4.5, f + 0.58); win(b - 1.5, 4.5, f + 0.58);
      K.box(b - a + 0.3, 0.12, 0.8, std('#9a4a32'), (a + b) / 2, 2.1, f - 0.3);            // the ledge
      for (let i = 0; i < 4; i++) {
        const px = a + 0.8 + i * 1.5;
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.3, 10), std('#b45a3a'));
        pot.position.set(px, 2.37, f - 0.3); g.add(pot);
        shrubs.push([px, 2.75, f - 0.3, 0.28, 0.2 + R(i) * 0.6]);
      }
      K.box(0.7, 1.1, 0.5, std('#c8a050'), b - 1.4, 0, f - 0.3);                             // the cooler
      K.box(0.62, 0.9, 0.02, std('#8a6a3a'), b - 1.4, 0.1, f - 0.56);
      const lad = new THREE.Group();
      for (const e of [-0.22, 0.22]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 4.2, 0.05), std('#8a3a4a')); r.position.set(e, 2.1, 0); lad.add(r); }
      for (let k = 0; k < 9; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.04), std('#8a3a4a')); r.position.set(0, 0.3 + k * 0.45, 0); lad.add(r); }
      lad.position.set(a + 4.0, 0, f - 0.8); lad.rotation.x = 0.2; g.add(lad);
      const cl = ['#e8c040', '#d02a2a', '#2a2a40', '#e8a0b0'];
      for (let i = 0; i < 4; i++) K.box(0.4, 0.8, 0.02, std(cl[i], 1), a + 3.2 + i * 0.45, 1.1, f - 0.9);
      // orange pennants strung along the top
      for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 3), std('#e8743a', 1)); p.rotation.x = Math.PI; p.position.set(a + 0.6 + i * 1.1, 2.95, f - 0.08); g.add(p); }
    }
    // a peepal on a round platform before the yellow house
    trees.push([399.6, -405.0, 0.45, TREE.avenue]);
    platforms.push([399.6, -405.0, 1.6, '#cfd6c8']);
    // 4: yellow, a border of red dots and leaves, a blue door with a cloth toran, the brick upper floor
    {
      const [a, b, f, d] = H(4);
      const dots = canvasTex(256, 256, (x) => {
        x.fillStyle = '#e2c45a'; x.fillRect(0, 0, 256, 256);
        x.fillStyle = '#c03028';
        for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(16 + i * 32, 18, 10, 0, 7); x.fill(); }
        for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(8 + i * 32, 44); x.lineTo(16 + i * 32, 64); x.lineTo(24 + i * 32, 44); x.fill(); }
        for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(80,70,40,${R(i) * 0.1})`; x.fillRect(R(i * 3) * 256, 70 + R(i * 5) * 186, 10 + R(i) * 40, 8 + R(i * 2) * 30); }
      });
      front(4, tex(dots), 2.9);
      K.box(b - a, 3.0, d, tex(brick('#b9623e')), (a + b) / 2, 2.9, f + d / 2 + 0.4);
      K.box(1.0, 2.0, 0.06, std('#2a5cc0', 0.6, { metalness: 0.3 }), (a + b) / 2 + 0.6, 0.1, f - 0.02);
      K.box(1.3, 0.22, 0.03, std('#b02a3a', 1), (a + b) / 2 + 0.6, 2.05, f - 0.06);
      K.box(1.4, 0.08, 0.5, slab, (a + b) / 2 + 0.6, 2.3, f - 0.25);
      for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 8), std('#4a8a5a')); p.position.set(a + 0.5 + i * 0.9, 6.0, f + 0.5); g.add(p); }
      // a paved court before it to the lane
      K.box(b - a + 2, 0.12, 2.0, cementLight, (a + b) / 2 - 1, 0, f - 1.0);
    }
    // 5: blue-lilac, low, a corrugated roof over its porch; the blue upper floor with a white balcony
    {
      const [a, b, f, d] = H(5);
      front(5, tex(plaster('#8c95d8', 17)), 2.6);
      K.box(b - a - 2, 3.0, d - 2, tex(plaster('#3c8ad0', 19)), (a + b) / 2 + 1, 2.6, f + 2 + (d - 2) / 2);
      K.box(b - a - 2, 0.9, 0.15, std('#ecebe6'), (a + b) / 2 + 1, 3.0, f + 1.9);
      const sheet = K.box(4.0, 0.06, 1.6, std('#9aa0a4', 0.6, { metalness: 0.4 }), b - 2.2, 2.4, f - 0.5);
      sheet.rotation.x = -0.15;
      door(b - 2.2, f, '#30465a', 0.9, 1.9);
      win(a + 2, 1.4, f, 0.8, 0.7);
      K.box(0.9, 1.3, 0.5, std('#7a6a52'), a + 3.3, 0, f - 0.3);                             // a cooler
    }
    trees.push([410.2, -406.6, 0.12, TREE.avenue]);
    platforms.push([410.2, -406.6, 1.35, '#9aa3d8']);
    // 6: past the house: white, a blue door, a shelf of pots, a pole with a ladder of steps on it
    {
      const [a, b, f] = H(6);
      front(6, white, 3.0);
      K.box(1.0, 2.1, 0.06, std('#4a6a8a', 0.6, { metalness: 0.3 }), a + 2.2, 0, f - 0.02);
      K.box(2.6, 0.1, 0.6, slab, a + 1.8, 2.4, f - 0.3);
      for (let i = 0; i < 4; i++) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 10), std('#a8523a')); pot.position.set(a + 0.9 + i * 0.6, 2.58, f - 0.3); g.add(pot); shrubs.push([a + 0.9 + i * 0.6, 2.9, f - 0.3, 0.22, 0.5]); }
      K.box(0.18, 7.5, 0.18, std('#5a3a2a', 0.8, { metalness: 0.3 }), b - 0.6, 0, f - 0.5);
      world?.addPost(b - 0.6, f - 0.5, 0.12, 7);
      K.box(0.3, 0.4, 0.15, std('#c8ccd0'), b - 0.6, 5.0, f - 0.65);
    }
    // 7: wood-clad below, a grille window; a blue upper floor
    {
      const [a, b, f, d] = H(7);
      const wood = canvasTex(256, 256, (x) => {
        for (let r = 0; r < 16; r++) { x.fillStyle = ['#8a6248', '#7a5640', '#94684c', '#6e4c38'][r % 4]; x.fillRect(0, r * 16, 256, 15); x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(0, r * 16 + 15, 256, 1); for (let k = 0; k < 4; k++) x.fillRect(R(r * 4 + k) * 256, r * 16, 1, 15); }
      });
      front(7, tex(wood), 3.4);
      K.box(b - a, 3.0, d, tex(plaster('#4a8ad0', 23)), (a + b) / 2, 3.4, f + d / 2);
      K.box(b - a + 0.3, 0.2, 1.0, slab, (a + b) / 2, 3.4, f - 0.3);
      K.plane(2.0, 1.2, cut(railTex('#1a1a1a', 10)), a + 2.0, 2.0, f - 0.05, Math.PI);
      K.box(2.0, 1.2, 0.04, dark, a + 2.0, 1.4, f + 0.02);
      K.box(2.2, 2.4, 0.06, std('#2a2420'), b - 2.2, 0, f - 0.02);
      win(a + 2.5, 4.6, f); win(b - 2.5, 4.6, f);
    }
    // the peepal beside the house (by its front wall) and its platform
    trees.push([428.6, -407.9, 0.91, TREE.avenue]);
    platforms.push([428.6, -407.9, 1.3, '#bfb9c9']);
    // the lane's aprons: patchy cement before the houses
    K.box(39, 0.05, 1.8, cementLight, 396.6, 0, -407.5);
  }

  // ---------------- the trees' platforms (round, washed), their feet whitewashed
  for (const [x, z, r, col] of platforms) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.05, 0.5, 20), grimeMat({ color: col, roughness: 1 }, { dirt: 0.8, crack: 0.6 }));
    p.position.set(x, 0.25, z); p.castShadow = p.receiveShadow = true; g.add(p);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 1.3, 12), std('#ece9e2'));
    foot.position.set(x, 1.1, z); g.add(foot);
    world?.addPost(x, z, r * 0.8, 0.5);
    world?.addPost(x, z, 0.6, 8);
  }

  for (const t of makeTrees(trees)) g.add(t);
  const sh = makeShrubs(shrubs);
  if (sh) g.add(sh);
  return g;
}
