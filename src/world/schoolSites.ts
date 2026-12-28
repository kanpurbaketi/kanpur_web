import * as THREE from 'three';
import type { CollisionWorld } from '../player/collide';
import { banner, Geo, litMat, rnd } from './geo';
import { grimeMat } from './grime';
import { canvasTex } from './srinivasHome';
import type { MapData, P2 } from './types';

/*
 Stage 6's places (the user's script, 2026-12-26), all three made up, as are their names; each on open ground of Harsh
 Nagar's map, what few sheds the map has there taken off it:
   the sarkari school   Ramu's: a yellow wall with slogans, an iron gate, one long block with a verandah, a flag pole, a
                        hand pump; on the lane east of the main road to the roundabout
   the convent          Sunita's: a high cream wall coped in maroon, an arched gate house, three storeys of classrooms
                        behind a paved yard, a cycle stand; on the road past Srinivas's lane
   the society          where Sunita lives: a walled block of flats, G+3, a guard's cabin at its gate. The way in that is
                        not the gate: a handcart against the front wall, the wall's top, the cycle shed's tin roof; the
                        rain pipe up the block's side to the first floor's ledge, round the corner, across to her balcony
 Each in a frame of its own: s along its road, d from the road's middle into the lot.
*/

interface Frame { o: P2; u: P2; w: P2 }
const mk = (o: P2, u: P2, w: P2): Frame => ({ o, u, w });
const at = (f: Frame, s: number, d: number): P2 => [f.o[0] + f.u[0] * s + f.w[0] * d, f.o[1] + f.u[1] * s + f.w[1] * d];
const ring = (f: Frame, s0: number, s1: number, d0: number, d1: number): P2[] => [at(f, s0, d0), at(f, s1, d0), at(f, s1, d1), at(f, s0, d1)];
const local = (f: Frame, x: number, z: number): [number, number] => [(x - f.o[0]) * f.u[0] + (z - f.o[1]) * f.u[1], (x - f.o[0]) * f.w[0] + (z - f.o[1]) * f.w[1]];
/** a heading (rotation.y) that faces along (fx, fz) */
const head = (f: P2): number => Math.atan2(-f[0], -f[1]);
const neg = (p: P2): P2 => [-p[0], -p[1]];

const S = mk([319.0, 152.5], [-0.469, 0.883], [0.883, 0.469]);           // the sarkari school
const C = mk([280.2, -526.4], [0.632, 0.775], [-0.775, 0.632]);          // the convent
const A = mk([396.0, 289.27], [0.99926, 0.03843], [0.03843, -0.99926]);  // the society

/** the lots (s0, s1, d0, d1) */
const LOTS: [Frame, number, number, number, number][] = [[S, 2, 58, 4.2, 50], [C, 0, 80, 6, 62], [A, 0, 72, 6, 70]];
const inLot = (x: number, z: number, pad = 0): boolean => LOTS.some(([f, s0, s1, d0, d1]) => { const [s, d] = local(f, x, z); return s > s0 - pad && s < s1 + pad && d > d0 - pad && d < d1 + pad; });
/** nothing of the city's on the lots */
export const schoolGround = (x: number, z: number): boolean => inLot(x, z);
/** before the city is built: the map's sheds off the lots */
export function dressSchools(map: MapData): void {
  map.buildings = map.buildings.filter((b) => !b.pts.some(([x, z]) => inLot(x, z, 1.5)));
}

// ---- the society's measures (its frame)
const A_GATE = 30, A_WALL = 6.3, A_WALL_H = 2.0;
const B_S0 = 16, B_S1 = 50, B_D0 = 30, B_D1 = 46, FLOOR_H = 3.0, FLOORS = 4;
const LEDGE = 1.0, PIPE_D = 33, GAP: [number, number] = [38.2, 39.5];
const BAL: [number, number, number, number] = [38, 44.5, B_D1, B_D1 + 1.7];
const BACK_LEDGE_S0 = 45.7;

const V = (f: Frame, s: number, d: number, y = 0): THREE.Vector3 => { const [x, z] = at(f, s, d); return new THREE.Vector3(x, y, z); };

/** the story's places (world x, z; headings as rotation.y) */
export const SCHOOL = {
  /** on the lane before the gate (the scooter stops here, along the lane), and its heading */
  drop: at(S, 21, 1.6), dropH: Math.atan2(S.u[0], S.u[1]),
  /** just outside the gate; just inside it */
  gate: at(S, 30, 3.6), inside: at(S, 30, 8),
  /** the friend waits here, by the gate's pillar, with his cycle against the wall */
  friend: at(S, 34.6, 3.4), friendRy: head(neg(S.u)),
  cycle: [...at(S, 37.4, 3.5), Math.atan2(-S.u[0], -S.u[1])] as [number, number, number],
  /** where the two of them talk */
  talk: at(S, 33.4, 3.0),
  /** Srinivas waits here on his scooter at the end */
  pickup: at(S, 23.5, 1.7),
  u: S.u, w: S.w,
};
export const CONVENT = {
  gate: at(C, 40, 5.2), inside: at(C, 40, 12), u: C.u, w: C.w,
  /** across the road from the gate: where they wait with the cycle */
  wait: at(C, 33, -3.1),
  /** the children come out from here, and go off along the road both ways */
  yard: (i: number): P2 => at(C, 37 + (i % 4) * 2, 16 + Math.floor(i / 4) * 2.2),
  away: (i: number): P2 => at(C, i % 2 ? 95 + i * 2 : -30 - i * 2, 5.0 - (i % 3) * 0.5),
  /** Rahul's cycle comes out of the gate on to the road here, heading down it */
  out: at(C, 44, 2.2), outH: Math.atan2(C.u[0], C.u[1]),
  /** the camera's place for the bell */
  cam: V(C, 25, -2.6, 1.9), look: V(C, 40, 8, 2.3),
};
export const SOCIETY = {
  u: A.u, w: A.w,
  gate: at(A, A_GATE, 4.6), inside: at(A, A_GATE, 9),
  /** the guard on his chair by the gate */
  guard: at(A, 26.2, 5.3), guardRy: head(neg(A.w)),
  /** where they leave the cycle, along the road from the gate */
  park: [...at(A, 52, 3.2), Math.atan2(A.u[0], A.u[1])] as [number, number, number],
  /** the handcart against the front wall */
  cart: at(A, 62, 5.1),
  /** the rain pipe: at its foot, the ledge beside it, the wall he faces as he climbs */
  pipeFoot: at(A, B_S1 + 0.45, PIPE_D), pipeTop: at(A, B_S1 + 0.5, PIPE_D), pipeRy: head(neg(A.u)), ledgeY: FLOOR_H,
  /** her balcony: its middle, where she stands at its door, the way she faces (out) */
  balcony: at(A, (BAL[0] + BAL[1]) / 2 + 1.2, B_D1 + 0.95), sunita: at(A, 40.2, B_D1 + 0.55), sunitaRy: head(A.u),
  onBalcony: (x: number, z: number, y: number): boolean => { const [s, d] = local(A, x, z); return y > FLOOR_H - 0.4 && s > BAL[0] && s < BAL[1] && d > BAL[2] && d < BAL[3]; },
  /** inside the wall (past the front wall, not out on the road) */
  within: (x: number, z: number): boolean => { const [s, d] = local(A, x, z); return s > 0 && s < 72 && d > A_WALL + 0.1 && d < 70; },
  V: (s: number, d: number, y = 0): THREE.Vector3 => V(A, s, d, y),
  at: (s: number, d: number): P2 => at(A, s, d),
};

export interface SchoolsBuild { group: THREE.Group }

const DEVA = "'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',Arial,sans-serif";

export function buildSchools(world: CollisionWorld | null): SchoolsBuild {
  const group = new THREE.Group();
  group.name = 'schools';
  const G = new Geo(), GE = new Geo(), GM = new Geo();
  const rot = (f: Frame): number => Math.atan2(-f.u[1], f.u[0]);
  const blk = (g: Geo, f: Frame, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, col: string): void => {
    const [x, z] = at(f, (s0 + s1) / 2, (d0 + d1) / 2);
    g.box(x, (y0 + y1) / 2, z, Math.abs(s1 - s0), y1 - y0, Math.abs(d1 - d0), col, rot(f));
  };
  const solid = (f: Frame, s0: number, s1: number, d0: number, d1: number, h: number, base = 0, thin = false): void => { world?.addWall(ring(f, s0, s1, d0, d1), h, !thin, thin ? 0 : h, thin, base); };
  const floor = (f: Frame, s0: number, s1: number, d0: number, d1: number, h: number): void => {
    world?.addFloor((x, z) => { const [s, d] = local(f, x, z); return s >= s0 && s <= s1 && d >= d0 && d <= d1 ? h : null; });
  };
  const pic = (f: Frame, tex: THREE.Texture, w: number, h: number, s: number, d: number, y: number, n: P2, o: THREE.MeshStandardMaterialParameters = {}): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, ...o }));
    const [x, z] = at(f, s, d);
    m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]);
    group.add(m);
  };
  const flat = (f: Frame, tex: THREE.Texture, s0: number, s1: number, d0: number, d1: number, rep: [number, number]): void => {
    const t = tex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, d1 - d0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
    const [x, z] = at(f, (s0 + s1) / 2, (d0 + d1) / 2);
    m.position.set(x, 0.035, z); m.rotation.y = rot(f); m.receiveShadow = true;
    group.add(m);
  };
  const speckle = (base: string, dots: [number, number, number][], n = 1400): THREE.CanvasTexture => canvasTex(256, 256, (x) => {
    x.fillStyle = base; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) { const [r, g, b] = dots[i % dots.length]; x.fillStyle = `rgba(${r},${g},${b},${0.05 + Math.random() * 0.14})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 5, 1 + Math.random() * 4); }
  });
  const earth = speckle('#a8926c', [[90, 70, 40], [190, 170, 130], [60, 50, 30]]);
  const paved = canvasTex(256, 256, (x) => {
    x.fillStyle = '#8f8a82'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 128 + Math.random() * 22; x.fillStyle = `rgb(${v},${v - 4},${v - 10})`; x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
    for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.1})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  });
  /** windows along a face: dark panes in a frame, `rows` of them from y0 up, every `step` m */
  const windows = (f: Frame, s0: number, s1: number, d: number, out: number, y0: number, rows: number, rowH: number, step: number, frame: string): void => {
    for (let r = 0; r < rows; r++) for (let s = s0 + step / 2; s < s1; s += step) {
      const y = y0 + r * rowH;
      blk(G, f, s - 0.62, s + 0.62, d, d + out * 0.07, y - 0.06, y + 1.36, frame);
      blk(GM, f, s - 0.55, s + 0.55, d + out * 0.05, d + out * 0.1, y, y + 1.3, rnd(s * 7.3 + r) < 0.3 ? '#3a4650' : '#27313a');
      blk(G, f, s - 0.7, s + 0.7, d, d + out * 0.45, y + 1.45, y + 1.53, frame);              // the chajja over it
    }
  };
  /** a boundary wall along s at d, with a gate's gap; coped */
  const frontWall = (f: Frame, s0: number, s1: number, g0: number, g1: number, d: number, h: number, col: string, cope: string, band?: string): void => {
    for (const [a, b] of [[s0, g0], [g1, s1]] as const) {
      blk(G, f, a, b, d, d + 0.3, 0, h, col);
      if (band) blk(G, f, a, b, d - 0.01, d + 0.31, 0, 0.6, band);
      blk(G, f, a, b, d - 0.04, d + 0.34, h, h + 0.1, cope);
      solid(f, a, b, d, d + 0.3, h + 0.1);
    }
  };
  const sideWalls = (f: Frame, s0: number, s1: number, d0: number, d1: number, h: number, col: string, cope: string): void => {
    for (const s of [s0, s1 - 0.3]) { blk(G, f, s, s + 0.3, d0, d1, 0, h, col); blk(G, f, s - 0.03, s + 0.33, d0, d1, h, h + 0.1, cope); solid(f, s, s + 0.3, d0, d1, h + 0.1); }
    blk(G, f, s0, s1, d1 - 0.3, d1, 0, h, col); blk(G, f, s0, s1, d1 - 0.33, d1 + 0.03, h, h + 0.1, cope); solid(f, s0, s1, d1 - 0.3, d1, h + 0.1);
  };
  /** an iron gate's two leaves, swung open into the lot */
  const gateLeaves = (f: Frame, g0: number, g1: number, d: number, h: number, col: string): void => {
    for (const [s, dir] of [[g0, 1], [g1, -1]] as const) {
      const w = (g1 - g0) / 2 - 0.1;
      for (let k = 0; k <= 8; k++) blk(G, f, s + dir * 0.05 - 0.02, s + dir * 0.05 + 0.02, d + 0.3 + (k / 8) * w, d + 0.34 + (k / 8) * w, 0.1, h - (k % 2 ? 0.15 : 0), col);
      blk(G, f, s + dir * 0.05 - 0.025, s + dir * 0.05 + 0.025, d + 0.3, d + 0.3 + w, 0.25, 0.31, col);
      blk(G, f, s + dir * 0.05 - 0.025, s + dir * 0.05 + 0.025, d + 0.3, d + 0.3 + w, h - 0.35, h - 0.29, col);
      solid(f, s + dir * 0.05 - 0.04, s + dir * 0.05 + 0.04, d + 0.3, d + 0.3 + w, h, 0, true);
    }
  };

  // ======================================================================================= the sarkari school
  {
    const f = S, toRoad = neg(f.w), WALL = '#d9b24a', BLUE = '#2d5f9e', BLOCK = '#e6d08a';
    flat(f, earth, 2, 58, 4.3, 50, [14, 11]);
    frontWall(f, 2, 58, 27, 33, 4.4, 2.1, WALL, '#8a6a2c', BLUE);
    sideWalls(f, 2, 58, 4.4, 50, 2.1, WALL, '#8a6a2c');
    // the gate: two pillars, the name on an arch of sheet iron over them, the leaves open
    for (const s of [26.75, 33.25]) { blk(G, f, s - 0.28, s + 0.28, 4.3, 4.86, 0, 3.0, '#c79a3a'); blk(G, f, s - 0.34, s + 0.34, 4.24, 4.92, 3.0, 3.14, '#8a6a2c'); solid(f, s - 0.28, s + 0.28, 4.3, 4.86, 3.1); }
    blk(G, f, 26.6, 33.4, 4.5, 4.62, 3.14, 4.1, '#24467a');
    pic(f, banner(1024, 150, '#24467a', '#f2d36a', [
      { text: 'पं. रामलखन राजकीय उच्चतर माध्यमिक विद्यालय', size: 50, color: '#ffffff', y: 62 },
      { text: 'हर्ष नगर, कानपुर   ·   स्थापित 1962', size: 30, color: '#f2d36a', y: 118 },
    ]), 6.6, 0.94, 30, 4.49, 3.62, toRoad);
    gateLeaves(f, 27.05, 32.95, 4.4, 2.2, '#3b4a3a');
    // slogans on the wall
    const slogan = (text: string, s: number, col: string): void => pic(f, canvasTex(512, 128, (x) => {
      x.fillStyle = WALL; x.fillRect(0, 0, 512, 128);
      x.fillStyle = col; x.font = `bold 58px ${DEVA}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66, 490);
    }), 5.2, 1.3, s, 4.39, 1.38, toRoad);
    slogan('सब पढ़ें, सब बढ़ें', 10, '#1d4f8e');
    slogan('स्वच्छ विद्यालय, स्वस्थ विद्यालय', 19.5, '#8e2a1d');
    slogan('बेटी बचाओ, बेटी पढ़ाओ', 43, '#1d6e3a');
    slogan('शिक्षा ही सबसे बड़ा धन है', 52, '#1d4f8e');
    // the block: one storey, a verandah on square pillars along its front, a terracotta band, green doors
    blk(G, f, 6, 54, 36, 45, 0, 4.0, BLOCK);
    blk(G, f, 5.8, 54.2, 35.8, 45.2, 4.0, 4.3, '#b9a56a');
    blk(G, f, 6, 54, 35.96, 36.02, 0, 0.9, '#a5523a');
    blk(G, f, 6, 54, 32.6, 36, 3.2, 3.36, '#b9a56a');
    blk(G, f, 6, 54, 32.6, 36, 0, 0.18, '#9a948a');
    for (let s = 6.3; s <= 54; s += 3.96) { blk(G, f, s - 0.18, s + 0.18, 32.7, 33.06, 0, 3.2, '#e0c878'); world?.addPost(...at(f, s, 32.88), 0.2, 3.2); }
    for (let i = 0; i < 6; i++) {
      const s = 10 + i * 8;
      blk(GM, f, s - 0.55, s + 0.55, 35.9, 36.0, 0.18, 2.3, '#2f5a3c');                           // a classroom's door
      blk(GM, f, s + 1.6, s + 3.2, 35.92, 36.0, 1.1, 2.3, '#2b3238');                             // its window, barred
      for (let k = 0; k < 5; k++) blk(G, f, s + 1.7 + k * 0.35, s + 1.73 + k * 0.35, 35.88, 35.92, 1.1, 2.3, '#55504a');
      pic(f, banner(128, 48, '#1f2a24', '#1f2a24', [{ text: `कक्षा ${6 + i}`, size: 30, color: '#f0ead8', y: 34 }]), 0.7, 0.26, s, 35.89, 2.55, toRoad);
    }
    solid(f, 6, 54, 36, 45, 4.3);
    floor(f, 6, 54, 32.6, 36, 0.18);
    // the flag pole on its platform, the hand pump, the blackboard of the day's thought by the gate
    blk(G, f, 29.1, 30.9, 23.1, 24.9, 0, 0.45, '#c9c2b2'); blk(G, f, 29.4, 30.6, 23.4, 24.6, 0.45, 0.7, '#b9b2a2');
    { const [x, z] = at(f, 30, 24); G.cyl(x, 0.7, z, 0.04, 7.2, '#d8d8d8', 8); world?.addPost(x, z, 0.95, 0.7); }
    { const [x, z] = at(f, 30.42, 24); const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshStandardMaterial({ map: canvasTex(96, 64, (c) => { c.fillStyle = '#ff9933'; c.fillRect(0, 0, 96, 22); c.fillStyle = '#fff'; c.fillRect(0, 21, 96, 22); c.fillStyle = '#138808'; c.fillRect(0, 42, 96, 22); c.strokeStyle = '#000080'; c.lineWidth = 2; c.beginPath(); c.arc(48, 32, 8, 0, 7); c.stroke(); }), side: THREE.DoubleSide, roughness: 0.9 })); flag.position.set(x, 7.5, z); flag.rotation.y = rot(f); group.add(flag); }
    { const [x, z] = at(f, 12, 13); G.cyl(x, 0, z, 0.5, 0.12, '#8a8a84', 14).cyl(x, 0.12, z, 0.06, 0.95, '#3c5a44', 8); G.box(x, 1.12, z, 0.14, 0.16, 0.7, '#3c5a44', rot(f)); world?.addPost(x, z, 0.3, 1.2); }
    pic(f, canvasTex(256, 200, (x) => {
      x.fillStyle = '#1c2a22'; x.fillRect(0, 0, 256, 200); x.strokeStyle = '#7a5a2c'; x.lineWidth = 10; x.strokeRect(0, 0, 256, 200);
      x.fillStyle = '#f2ecd6'; x.textAlign = 'center'; x.font = `bold 26px ${DEVA}`; x.fillText('आज का विचार', 128, 46);
      x.font = `22px ${DEVA}`; x.fillText('परिश्रम ही सफलता', 128, 100); x.fillText('की कुंजी है।', 128, 134);
    }), 1.3, 1.0, 24.6, 4.72, 1.5, f.w);
  }

  // ======================================================================================= the convent
  {
    const f = C, toRoad = neg(f.w), WALL = '#e9dfc4', MAROON = '#7a2630', BLOCK = '#efe6cf';
    flat(f, paved, 0, 80, 6.1, 62, [26, 18]);
    frontWall(f, 0, 80, 36, 44, 6.2, 2.6, WALL, MAROON);
    sideWalls(f, 0, 80, 6.2, 62, 2.6, WALL, MAROON);
    // the gate house: two piers, an arch, the name
    for (const s of [35.6, 44.4]) { blk(G, f, s - 0.45, s + 0.45, 6.05, 6.95, 0, 4.4, '#e3d7b6'); blk(G, f, s - 0.5, s + 0.5, 6.0, 7.0, 0, 0.5, MAROON); solid(f, s - 0.45, s + 0.45, 6.05, 6.95, 4.4); }
    blk(G, f, 35.1, 44.9, 6.1, 6.9, 4.4, 5.9, '#e3d7b6'); blk(G, f, 35.0, 45.0, 6.0, 7.0, 5.9, 6.06, MAROON);
    blk(G, f, 39.9, 40.1, 6.4, 6.6, 6.06, 7.1, '#f4f0e4'); blk(G, f, 39.6, 40.4, 6.4, 6.6, 6.7, 6.86, '#f4f0e4');   // the cross
    pic(f, banner(1024, 180, '#7a2630', '#e9c46a', [
      { text: 'ST. ALOMA CONVENT SCHOOL', size: 66, color: '#fff7e0', y: 78 },
      { text: 'ENGLISH MEDIUM  ·  CLASSES NURSERY TO XII  ·  ESTD. 1958', size: 28, color: '#e9c46a', y: 138 },
    ]), 8.6, 1.3, 40, 6.08, 5.15, toRoad);
    gateLeaves(f, 36.1, 43.9, 6.2, 2.7, '#1c1c1e');
    pic(f, banner(256, 256, '#f7f2e2', '#7a2630', [
      { text: 'SCHOOL TIMINGS', size: 22, color: '#7a2630', y: 50 }, { text: '7:40 AM – 2:00 PM', size: 30, color: '#222', y: 104 },
      { text: 'Parents may meet the', size: 16, color: '#444', y: 160 }, { text: 'Principal on Saturdays', size: 16, color: '#444', y: 184 },
    ]), 1.0, 1.0, 33.6, 6.18, 1.6, toRoad);
    // the building: three storeys, a porch at its middle, maroon bands between the floors
    blk(G, f, 8, 72, 40, 54, 0, 11.2, BLOCK);
    blk(G, f, 7.8, 72.2, 39.8, 54.2, 11.2, 11.9, '#e3d7b6'); blk(G, f, 7.75, 72.25, 39.75, 54.25, 11.9, 12.05, MAROON);
    for (const y of [3.6, 7.3]) blk(G, f, 8, 72, 39.93, 40.0, y, y + 0.22, MAROON);
    blk(G, f, 8, 72, 39.9, 40.0, 0, 0.7, '#b8ac92');
    windows(f, 9, 35.5, 40, -1, 1.2, 3, 3.7, 3.3, '#f7f2e2');
    windows(f, 44.5, 71, 40, -1, 1.2, 3, 3.7, 3.3, '#f7f2e2');
    blk(G, f, 35.6, 44.4, 36.4, 40, 3.5, 3.8, '#e3d7b6');                                           // the porch
    for (const s of [36, 44]) { blk(G, f, s - 0.25, s + 0.25, 36.5, 37.0, 0, 3.5, '#e3d7b6'); world?.addPost(...at(f, s, 36.75), 0.3, 3.5); }
    blk(GM, f, 38.6, 41.4, 39.9, 40.0, 0.2, 2.9, '#3a2a20');
    blk(G, f, 39.92, 40.08, 53.9, 54.1, 12.05, 14.0, '#f4f0e4'); blk(G, f, 39.3, 40.7, 53.9, 54.1, 13.1, 13.28, '#f4f0e4');
    solid(f, 8, 72, 40, 54, 12);
    // the cycle stand: a tin roof on pipes, by the gate
    blk(G, f, 48, 60, 8.2, 11.4, 2.2, 2.26, '#7d858c');
    for (const s of [48.2, 54, 59.8]) for (const d of [8.4, 11.2]) { const [x, z] = at(f, s, d); G.cyl(x, 0, z, 0.035, 2.2, '#5a5f64', 6); world?.addPost(x, z, 0.06, 2.2); }
    for (let i = 0; i < 9; i++) {                                                                    // cycles in it, as bars and two hoops each
      const s = 49 + i * 1.2, [x, z] = at(f, s, 9.8), col = ['#b23a3a', '#2f5a9e', '#2e7d4f', '#444'][i % 4];
      for (const dz of [-0.52, 0.52]) { const [wx, wz] = at(f, s, 9.8 + dz); const t = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.022, 6, 16), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.8 })); t.position.set(wx, 0.33, wz); t.rotation.y = rot(f); group.add(t); }
      G.box(x, 0.62, z, 0.04, 0.05, 1.0, col, rot(f) + Math.PI / 2).box(x, 0.95, z, 0.4, 0.04, 0.04, '#333', rot(f) + Math.PI / 2);
      world?.addPost(x, z, 0.3, 1.0);
    }
    // a court's lines on the yard
    const court = new THREE.Mesh(new THREE.PlaneGeometry(15, 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.9, map: canvasTex(300, 520, (x) => {
      x.clearRect(0, 0, 300, 520); x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 5; x.strokeRect(6, 6, 288, 508);
      x.beginPath(); x.moveTo(6, 260); x.lineTo(294, 260); x.stroke(); x.beginPath(); x.arc(150, 260, 36, 0, 7); x.stroke();
      for (const y of [6, 514]) { x.beginPath(); x.arc(150, y, 120, 0, 7); x.stroke(); }
    }) }));
    { const [x, z] = at(f, 16, 24); court.position.set(x, 0.045, z); court.rotation.y = rot(f) + Math.PI / 2; group.add(court); }
  }

  // ======================================================================================= the society
  {
    const f = A, toRoad = neg(f.w), WALL = '#cfc9ba', BLOCK = '#e2d6c2', TRIM = '#8c6f5a';
    flat(f, paved, 0, 72, 6.1, 70, [24, 21]);
    frontWall(f, 0, 72, 27, 33, A_WALL, A_WALL_H, WALL, '#7c766a');
    sideWalls(f, 0, 72, A_WALL, 70, 2.4, WALL, '#7c766a');
    for (const s of [26.7, 33.3]) { blk(G, f, s - 0.3, s + 0.3, 6.15, 6.75, 0, 2.9, '#b9b2a2'); blk(G, f, s - 0.2, s + 0.2, 6.25, 6.65, 2.9, 3.15, '#f2e9b0'); solid(f, s - 0.3, s + 0.3, 6.15, 6.75, 3); }
    pic(f, banner(512, 220, '#2b3a2e', '#d9c27a', [
      { text: 'KAMAL VIHAR', size: 76, color: '#f4ecd0', y: 96 }, { text: 'APARTMENTS', size: 40, color: '#d9c27a', y: 150 },
      { text: 'Visitors: entry in the register at the gate', size: 18, color: '#cfd6cc', y: 196 },
    ]), 2.6, 1.12, 35.4, A_WALL - 0.02, 1.25, toRoad);
    gateLeaves(f, 27.05, 32.95, A_WALL, 2.0, '#30343a');
    // the guard's cabin inside the gate, his chair outside it
    blk(G, f, 23.4, 26.2, 7.0, 9.6, 0, 2.4, '#b6bcc2'); blk(G, f, 23.2, 26.4, 6.8, 9.8, 2.4, 2.52, '#5a6066');
    blk(GM, f, 26.2, 26.24, 7.5, 9.1, 1.0, 2.0, '#2a343c');
    solid(f, 23.4, 26.2, 7.0, 9.6, 2.5);
    { const [x, z] = at(f, 26.2, 5.3); G.box(x, 0.22, z, 0.42, 0.44, 0.42, '#7a2f2f', rot(f)).box(x - f.w[0] * -0.2, 0.62, z - f.w[1] * -0.2, 0.42, 0.42, 0.05, '#7a2f2f', rot(f)); }
    // the block: G+3, bands at each floor, windows, the entrance, show balconies on the front
    const H = FLOOR_H * FLOORS + 0.6;
    blk(G, f, B_S0, B_S1, B_D0, B_D1, 0, H, BLOCK);
    blk(G, f, B_S0 - 0.15, B_S1 + 0.15, B_D0 - 0.15, B_D1 + 0.15, H, H + 0.9, '#d2c6b0');
    for (let k = 1; k <= FLOORS; k++) for (const d of [B_D0 - 0.03, B_D1 - 0.03]) blk(G, f, B_S0, B_S1, d, d + 0.06, k * FLOOR_H - 0.12, k * FLOOR_H + 0.06, TRIM);
    windows(f, B_S0 + 0.5, B_S1 - 0.5, B_D0, -1, 1.0, FLOORS, FLOOR_H, 4.2, '#f2ecdc');
    blk(GM, f, 31.8, 34.2, B_D0 - 0.06, B_D0, 0.1, 2.5, '#3b2c22');
    blk(G, f, 30.8, 35.2, B_D0 - 1.6, B_D0, 2.7, 2.86, '#d2c6b0');
    for (let k = 1; k < FLOORS; k++) for (const s of [20, 28.4, 37.6, 46]) {
      blk(G, f, s - 1.4, s + 1.4, B_D0 - 1.2, B_D0, k * FLOOR_H - 0.14, k * FLOOR_H, '#cfc3ad');
      for (let q = 0; q <= 7; q++) blk(G, f, s - 1.38 + q * 0.394, s - 1.35 + q * 0.394, B_D0 - 1.19, B_D0 - 1.16, k * FLOOR_H, k * FLOOR_H + 0.95, '#3a3a3c');
      blk(G, f, s - 1.4, s + 1.4, B_D0 - 1.2, B_D0 - 1.15, k * FLOOR_H + 0.93, k * FLOOR_H + 0.98, '#3a3a3c');
    }
    solid(f, B_S0, B_S1, B_D0, B_D1, H + 0.9);
    // its back: windows, a balcony at each flat; hers (first floor) is the one he can stand on
    windows(f, B_S0 + 0.5, 36, B_D1, 1, 1.0, FLOORS, FLOOR_H, 4.2, '#f2ecdc');
    const balcony = (s0: number, s1: number, y: number, real: boolean): void => {
      blk(G, f, s0, s1, B_D1, BAL[3], y - 0.15, y, '#cfc3ad');
      const rail = (a: number, b: number, c: number, e: number): void => {
        blk(G, f, a, b, c, e, y + 0.9, y + 0.95, '#3a3a3c');
        const along = Math.abs(b - a) > Math.abs(e - c), n = Math.round((along ? b - a : e - c) / 0.16);
        for (let q = 0; q <= n; q++) { const t = q / n; if (along) blk(G, f, a + (b - a) * t - 0.012, a + (b - a) * t + 0.012, c, e, y, y + 0.9, '#3a3a3c'); else blk(G, f, a, b, c + (e - c) * t - 0.012, c + (e - c) * t + 0.012, y, y + 0.9, '#3a3a3c'); }
        if (real) solid(f, a, b, c, e, y + 0.95, y, true);
      };
      rail(s0, s1, BAL[3] - 0.04, BAL[3]); rail(s0, s0 + 0.04, B_D1, BAL[3]); rail(s1 - 0.04, s1, B_D1, BAL[3]);
      blk(GM, f, s0 + 1.3, s0 + 2.4, B_D1, B_D1 + 0.05, y, y + 2.15, real ? '#5a4030' : '#4a3a30');     // its door
      if (real) floor(f, s0, s1, B_D1, BAL[3], y);
    };
    for (let k = 1; k < FLOORS; k++) { balcony(BAL[0], BAL[1], k * FLOOR_H, k === 1); balcony(19, 25.5, k * FLOOR_H, false); }
    // a curtain behind her door's glass, a pot of tulsi on her balcony: the one he is to find
    { const [x, z] = at(f, BAL[1] - 0.5, B_D1 + 1.2); G.cyl(x, FLOOR_H, z, 0.16, 0.3, '#b5653a', 10, 0.2).sphere(x, FLOOR_H + 0.5, z, 0.22, '#3f7a3a', 1, 1.1, 1); }
    // the rain pipe up its east side, clamped to the wall; the first floor's ledge along that side (a piece of it gone) and round the corner
    { const [x, z] = at(f, B_S1 + 0.12, PIPE_D); G.cyl(x, 0, z, 0.075, H, '#6a5a4c', 10); for (let y = 0.8; y < H; y += 1.5) G.box(x, y, z, 0.24, 0.07, 0.2, '#4a4038', rot(f)); world?.addPost(x, z, 0.1, H); }
    const ledge = (s0: number, s1: number, d0: number, d1: number): void => { blk(G, f, s0, s1, d0, d1, FLOOR_H - 0.14, FLOOR_H, '#cfc3ad'); floor(f, s0, s1, d0, d1, FLOOR_H); };
    ledge(B_S1, B_S1 + LEDGE, B_D0 + 0.5, GAP[0]);
    ledge(B_S1, B_S1 + LEDGE, GAP[1], B_D1 + LEDGE);
    ledge(BACK_LEDGE_S0, B_S1, B_D1, B_D1 + LEDGE);
    blk(G, f, B_S1, B_S1 + 0.5, GAP[0], GAP[0] + 0.3, FLOOR_H - 0.3, FLOOR_H - 0.1, '#b9ad97');       // (what is left of the broken piece)
    for (const d of [36, 42]) { blk(G, f, B_S1, B_S1 + 0.7, d - 0.45, d + 0.45, FLOOR_H + 0.9, FLOOR_H + 1.5, '#d8d8d4'); blk(GM, f, B_S1 + 0.7, B_S1 + 0.72, d - 0.36, d + 0.36, FLOOR_H + 0.98, FLOOR_H + 1.42, '#3a3f44'); }   // AC units over it
    // the way in: a handcart against the front wall outside, the wall's top, the cycle shed's tin roof inside, a crate by it
    { const [x, z] = at(f, 62, 5.1);
      G.box(x, 0.82, z, 1.9, 0.08, 1.05, '#5a7f9a', rot(f)).box(x, 0.6, z, 1.7, 0.36, 0.9, '#8a6a3c', rot(f));
      for (const ds of [-0.62, 0.62]) for (const dd of [-0.5, 0.5]) { const [wx, wz] = at(f, 62 + ds, 5.1 + dd); const t = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 14), new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.8 })); t.position.set(wx, 0.33, wz); t.rotation.y = rot(f) + Math.PI / 2; group.add(t); }
      for (let i = 0; i < 5; i++) G.sphere(x + (rnd(i * 3.1) - 0.5) * 1.2, 0.95, z + (rnd(i * 5.7) - 0.5) * 0.5, 0.16, ['#c8a23a', '#7a9a3a', '#b5653a'][i % 3], 1.2, 0.7, 1);
      floor(f, 61.05, 62.95, 4.55, 5.65, 0.9);
    }
    floor(f, 54, 70, A_WALL, A_WALL + 0.3, A_WALL_H + 0.1);
    blk(G, f, 58, 66, 6.9, 10.2, 1.66, 1.7, '#8d959c');
    for (const s of [58.15, 62, 65.85]) for (const d of [7.05, 10.05]) { const [x, z] = at(f, s, d); G.cyl(x, 0, z, 0.035, 1.66, '#5a5f64', 6); world?.addPost(x, z, 0.06, 1.66); }
    floor(f, 58, 66, 6.9, 10.2, 1.7);
    blk(G, f, 56.6, 57.6, 8.0, 9.0, 0, 0.8, '#8a6a3c'); floor(f, 56.6, 57.6, 8.0, 9.0, 0.8);
    for (let i = 0; i < 5; i++) { const s = 59.2 + i * 1.4, [x, z] = at(f, s, 8.6); G.box(x, 0.62, z, 0.04, 0.05, 1.0, ['#b23a3a', '#2f5a9e', '#444'][i % 3], rot(f) + Math.PI / 2); for (const dz of [-0.52, 0.52]) { const [wx, wz] = at(f, s, 8.6 + dz); const t = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.022, 6, 16), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.8 })); t.position.set(wx, 0.33, wz); t.rotation.y = rot(f); group.add(t); } }
    // behind the block: the pump room (a way down from her balcony that is not a three-metre drop), two water tanks on it
    blk(G, f, 39, 43, 49.4, 52.6, 0, 1.6, '#c9c2b2'); solid(f, 39, 43, 49.4, 52.6, 1.6); floor(f, 39, 43, 49.4, 52.6, 1.6);
    for (const s of [18, 22]) { const [x, z] = at(f, s, 60); G.cyl(x, 0, z, 0.8, 1.7, '#1c1c1c', 14); world?.addPost(x, z, 0.85, 1.7); }
    // two cars parked inside as boxes under covers, potted plants along the drive
    for (const s of [8, 12.5]) { blk(G, f, s - 0.85, s + 0.85, 12, 16, 0.25, 1.25, '#8e949a'); blk(G, f, s - 0.75, s + 0.75, 12.9, 15.1, 1.25, 1.6, '#868c92'); solid(f, s - 0.85, s + 0.85, 12, 16, 1.6); }
    for (let i = 0; i < 6; i++) { const [x, z] = at(f, 27 + (i % 2) * 6, 12 + Math.floor(i / 2) * 5); G.cyl(x, 0, z, 0.18, 0.34, '#b5653a', 10, 0.24).sphere(x, 0.62, z, 0.3, '#3f7a3a', 1, 1.2, 1); world?.addPost(x, z, 0.25, 0.9); }
  }

  const m = new THREE.Mesh(G.build(), grimeMat({ vertexColors: true, roughness: 0.85 }, { dirt: 0.3, streak: 0.3, crack: 0.15, grain: 0.3 }));
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  group.add(new THREE.Mesh(GM.build(), litMat({ roughness: 0.4, metalness: 0.1 })));
  if (!GE.empty) group.add(new THREE.Mesh(GE.build(), litMat({ emissive: '#ffffff', emissiveIntensity: 0.4 })));
  return { group };
}
