import * as THREE from 'three';
import type { CollisionWorld } from '../player/collide';
import { banner, Geo, litMat, rnd } from './geo';
import { grimeMat } from './grime';
import { canvasTex } from './srinivasHome';
import type { MapData, P2 } from './types';

/*
 The pub where Srinivas works the door by night (stage 5, part 3; the user's script, 2026-12-25). Made up, as is its name:
 a lounge bar inside the bend of the main road through Harsh Nagar, on the open ground there (the map's few huts off it).
   the front     black cladding, the name lit over a glass double door under a canopy, a board "21+ only, ID compulsory",
                 brass posts and a red rope along the frontage for the queue, the music coming out of the door
   the passage   down its far side to the staff door (where he changes: the changing room, a set of its own over the
                 roof, as the boss's room is) and on to the yard
   the yard      behind it, walled: crates of empties, drums, rubbish, a bulb over the back door; where he takes the boy
                 and his twelve friends
 Frame: s along the road (the way the road's points run), d from the road's middle into the lot.
*/

const O: P2 = [220, -120];
const U: P2 = [-0.6919054, -0.7219882];
const W: P2 = [-0.7219882, 0.6919054];
const at = (s: number, d: number): P2 => [O[0] + U[0] * s + W[0] * d, O[1] + U[1] * s + W[1] * d];
const ring = (s0: number, s1: number, d0: number, d1: number): P2[] => [at(s0, d0), at(s1, d0), at(s1, d1), at(s0, d1)];
const V = (s: number, d: number, y = 0): THREE.Vector3 => { const [x, z] = at(s, d); return new THREE.Vector3(x, y, z); };
/** a heading (rotation.y) that faces along (fx, fz) */
const head = (f: P2): number => Math.atan2(-f[0], -f[1]);

/** the lot: what of the map comes off it, what the street keeps off */
const LOT = ring(6, 37.5, 5.8, 41);
/** the building, the passage, the yard (s, d) */
const B_S0 = 8, B_S1 = 30, B_D0 = 9.5, B_D1 = 23.5, B_H = 7.4;
const P_S1 = 34.5, Y_D1 = 39;
const DOOR_S = 19;

function inPoly(x: number, z: number, r: P2[]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
export const pubGround = (x: number, z: number): boolean => inPoly(x, z, LOT);
/** before the city is built: the map's houses off the lot */
export function dressPub(map: MapData): void {
  map.buildings = map.buildings.filter((b) => !b.pts.some(([x, z]) => pubGround(x, z)));
}
/** stage 5, part 3 begins here: on the forecourt by his scooter */
export const PUB_SPAWN: P2 = at(4.5, 6.6);

/** the story's places (world x, z; headings as rotation.y) */
export const PUB = {
  u: U, w: W, at, V,
  /** he stands here at the door, facing the road */
  post: at(16.3, 8.75), postRy: head([-W[0], -W[1]]),
  /** the one being checked stands here, facing him */
  check: at(16.5, 7.45), checkRy: head(W),
  /** the queue: the i-th from the front, facing along it to the door */
  queue: (i: number): P2 => at(19.6 + i * 0.95, 7.35), queueRy: head([-U[0], -U[1]]),
  /** in through the door (they go out of sight here) */
  inside: at(DOOR_S, 10.3), door: at(DOOR_S, 9.2),
  /** turned away: they go off down the road, and stand about there */
  away: (i: number): P2 => at(1.5 - (i % 3) * 1.1, 6.4 + Math.floor(i / 3) * 0.9),
  /** the manager, beside the door */
  manager: at(14.2, 9.0), managerRy: head([-W[0], -W[1]]),
  /** the staff door, in the building's side in the passage, and in front of it */
  staff: at(B_S1 + 0.2, 13), staffFront: at(32.2, 13), staffRy: head(U),
  /** the passage's mouth and its far end, the back door, the yard's middle (where they make their ring round him) */
  mouth: at(32.3, 8.4), passEnd: at(32.3, 24.6), back: at(24, B_D1 + 0.6), yard: at(19.5, 31.4),
  /** his scooter: on the forecourt, along the road */
  scooter: [...at(4.5, 7.6), head(U)] as [number, number, number],
  /** the man on the motorcycle: across the road, facing the door */
  tail: at(13, -19.5),
};

const PANEL = '#222428', SEAM = '#0d0e10', BRICK = '#8a5a48', PLASTER = '#b9ae9c';

export interface PubBuild {
  group: THREE.Group;
  /** the changing room's set (over the roof): where he stands at the mirror, where the camera goes */
  room: { group: THREE.Group; at: (x: number, y: number, z: number) => THREE.Vector3; ry: number };
  /** the music: louder near the door; call with where the listener is */
  update(dt: number, ear: THREE.Vector3): void;
  /** the music on or off (the doors shut on it when the fight starts out at the back, say) */
  music: boolean;
  dispose(): void;
}

export function buildPub(world: CollisionWorld | null): PubBuild {
  const group = new THREE.Group();
  group.name = 'pub';
  const G = new Geo(), GE = new Geo();
  const face = (f: P2) => Math.atan2(f[0], f[1]);
  const blk = (g: Geo, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, col: string): void => {
    const [x, z] = at((s0 + s1) / 2, (d0 + d1) / 2);
    g.box(x, (y0 + y1) / 2, z, Math.abs(s1 - s0), y1 - y0, Math.abs(d1 - d0), col, Math.atan2(-U[1], U[0]));
  };
  const solid = (s0: number, s1: number, d0: number, d1: number, h: number, camH = h): void => { world?.addWall(ring(s0, s1, d0, d1), h, true, camH); };
  const pic = (tex: THREE.Texture, w: number, h: number, s: number, d: number, y: number, f: P2, o: THREE.MeshStandardMaterialParameters = {}): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, ...o }));
    const [x, z] = at(s, d);
    m.position.set(x, y, z); m.rotation.y = face(f);
    group.add(m);
    return m;
  };
  const toRoad: P2 = [-W[0], -W[1]], alongU: P2 = U;

  // ---- the ground: the forecourt's tiles, the passage and yard in concrete
  const floorTex = canvasTex(256, 256, (x) => {
    x.fillStyle = '#7d776d'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${40 + Math.random() * 60},${38 + Math.random() * 50},${30 + Math.random() * 40},${0.05 + Math.random() * 0.12})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 5, 1 + Math.random() * 5); }
    for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(20,18,14,${0.08 + Math.random() * 0.15})`; x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 30, 5 + Math.random() * 18, Math.random() * 3, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(30,28,24,0.35)'; x.lineWidth = 1;
    for (let i = 0; i < 6; i++) { x.beginPath(); let px = Math.random() * 256, py = Math.random() * 256; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (Math.random() - 0.5) * 40; py += (Math.random() - 0.5) * 40; x.lineTo(px, py); } x.stroke(); }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  const tileTex = canvasTex(256, 256, (x) => {
    x.fillStyle = '#4a4744'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 60 + Math.random() * 14; x.fillStyle = `rgb(${v},${v - 3},${v - 6})`; x.fillRect(i * 64 + 1, j * 64 + 1, 62, 62); }
    for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  });
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  const flat = (tex: THREE.Texture, s0: number, s1: number, d0: number, d1: number, y: number, rep: [number, number]): void => {
    const t = tex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0, d1 - d0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.93 }));
    const [x, z] = at((s0 + s1) / 2, (d0 + d1) / 2);
    m.position.set(x, y, z); m.rotation.y = Math.atan2(-U[1], U[0]); m.receiveShadow = true;
    group.add(m);
  };
  flat(tileTex, 6, 37.5, 6.0, B_D0, 0.035, [16, 2]);
  flat(floorTex, B_S1, P_S1, B_D0, B_D1, 0.03, [2, 6]);
  flat(floorTex, B_S0, P_S1, B_D1, Y_D1, 0.03, [7, 4]);

  // ---- the building: a black box, its front clad in panels
  blk(G, B_S0, B_S1, B_D0 + 0.15, B_D1, 0, B_H, '#2a2b2e');
  blk(G, B_S0 - 0.1, B_S1 + 0.1, B_D0 + 0.05, B_D1 + 0.1, B_H, B_H + 0.9, '#2f3033');                // the parapet
  solid(B_S0, B_S1, B_D0 + 0.1, B_D1, B_H + 0.9);
  // the front: panels with dark seams, the ground floor's two windows of smoked glass, lit purple from inside
  for (let s = B_S0; s < B_S1 - 0.01; s += 1.1) blk(G, s + 0.02, s + 1.08, B_D0 + 0.02, B_D0 + 0.12, 3.6, B_H + 0.85, rnd(s * 3.1) < 0.5 ? PANEL : '#1f2124');
  blk(G, B_S0, B_S1, B_D0 - 0.02, B_D0 + 0.1, 3.45, 3.62, SEAM);
  blk(G, B_S0, B_S1, B_D0 - 0.01, B_D0 + 0.1, 0, 0.45, '#111214');                                     // the plinth
  for (const [s0, s1] of [[B_S0 + 0.6, 15.8], [22.2, B_S1 - 0.6]] as const) {
    blk(GE, s0, s1, B_D0 + 0.05, B_D0 + 0.08, 0.6, 3.0, '#2c1838');
    for (let s = s0; s <= s1 + 0.01; s += (s1 - s0) / 4) blk(G, s - 0.04, s + 0.04, B_D0 - 0.02, B_D0 + 0.1, 0.45, 3.1, '#0c0c0d');
    blk(G, s0, s1, B_D0 - 0.03, B_D0 + 0.1, 2.98, 3.1, '#0c0c0d');
  }
  // the first floor: dark glass behind wooden louvers, a wash of light along them
  for (const [s0, s1] of [[B_S0 + 0.8, DOOR_S - 4.3], [DOOR_S + 4.3, B_S1 - 0.8]] as const) {
    blk(GE, s0, s1, B_D0 - 0.01, B_D0 + 0.03, 4.3, 6.6, '#1b2a40');
    for (let y = 4.35; y < 6.6; y += 0.24) blk(G, s0, s1, B_D0 - 0.16, B_D0 - 0.04, y, y + 0.1, '#5a3e2a');
  }
  // the door: a recess, glass double doors with brass pulls, the canopy over it
  blk(G, DOOR_S - 1.8, DOOR_S + 1.8, B_D0 - 0.05, B_D0 + 0.14, 0.45, 3.0, '#0a0a0b');
  blk(GE, DOOR_S - 1.4, DOOR_S + 1.4, B_D0 - 0.06, B_D0 - 0.03, 0.05, 2.6, '#3a2a18');
  blk(G, DOOR_S - 0.03, DOOR_S + 0.03, B_D0 - 0.1, B_D0 - 0.02, 0.05, 2.6, '#111');
  for (const s of [DOOR_S - 0.25, DOOR_S + 0.25]) blk(G, s - 0.02, s + 0.02, B_D0 - 0.16, B_D0 - 0.1, 0.9, 1.6, '#c9a24a');
  blk(G, DOOR_S - 3.2, DOOR_S + 3.2, 7.7, B_D0, 3.2, 3.38, '#141416');
  blk(GE, DOOR_S - 3.1, DOOR_S + 3.1, 7.72, 7.76, 3.18, 3.22, '#ffcc88');
  for (const s of [DOOR_S - 3.05, DOOR_S + 3.05]) { blk(G, s - 0.05, s + 0.05, 7.75, 7.85, 0, 3.2, '#c9a24a'); solid(s - 0.08, s + 0.08, 7.72, 7.88, 3.2, 0); }
  // the steps up to it
  blk(G, DOOR_S - 2, DOOR_S + 2, B_D0 - 0.8, B_D0, 0, 0.06, '#3b3836');

  // the name, lit, over the canopy: made up
  const nameTex = canvasTex(1024, 256, (x) => {
    x.fillStyle = '#0b0b0d'; x.fillRect(0, 0, 1024, 256);
    x.shadowColor = '#ff3cc8'; x.shadowBlur = 26; x.fillStyle = '#ff8ae0'; x.font = 'bold 150px Georgia, serif'; x.textAlign = 'center';
    x.fillText('TOOFAN', 512, 160);
    x.shadowColor = '#3cc8ff'; x.shadowBlur = 14; x.fillStyle = '#bff0ff'; x.font = '600 46px sans-serif';
    x.fillText('LOUNGE  &  BAR', 512, 225);
  });
  blk(G, DOOR_S - 4.0, DOOR_S + 4.0, B_D0 - 0.12, B_D0 + 0.02, 4.05, 6.95, '#101012');
  pic(nameTex, 7.4, 1.85, DOOR_S, B_D0 - 0.14, 5.5, toRoad, { emissive: '#ffffff', emissiveMap: nameTex, emissiveIntensity: 1.25, roughness: 0.4 });
  // the boards by the door
  pic(banner(256, 340, '#101014', '#c9a24a', [
    { text: '21+', size: 110, color: '#ffd36a', y: 120 }, { text: 'ONLY', size: 40, color: '#ffffff', y: 175 },
    { text: 'ID ज़रूरी', size: 38, color: '#ffffff', y: 240 }, { text: 'Right of admission reserved', size: 17, color: '#bbb', y: 300 },
  ]), 0.62, 0.82, 15.2, B_D0 - 0.03, 1.75, toRoad, { emissive: '#ffffff', emissiveIntensity: 0.18 });
  pic(banner(512, 340, '#1a0b26', '#ff3cc8', [
    { text: 'SATURDAY', size: 52, color: '#ff8ae0', y: 80 }, { text: 'DJ NIGHT', size: 96, color: '#ffffff', y: 180 },
    { text: 'Bollywood • Punjabi • Retro', size: 30, color: '#bff0ff', y: 250 }, { text: 'Couples & ladies free entry', size: 24, color: '#ffd36a', y: 305 },
  ]), 1.5, 1.0, 23.4, B_D0 - 0.03, 1.9, toRoad, { emissive: '#ffffff', emissiveIntensity: 0.3 });
  // brass posts and the red rope along the frontage (the queue between it and the front)
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#8c0f1a', roughness: 0.7 });
  let prev: THREE.Vector3 | null = null;
  for (let s = 18.4; s <= 28.5; s += 1.45) {
    const [x, z] = at(s, 6.7);
    G.cyl(x, 0, z, 0.16, 0.05, '#b8922f', 12).cyl(x, 0.05, z, 0.03, 0.9, '#c9a24a', 8).sphere(x, 0.97, z, 0.05, '#d9b25a');
    const p = new THREE.Vector3(x, 0.9, z);
    if (prev) { const mid = prev.clone().add(p).multiplyScalar(0.5); mid.y -= 0.16; group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(prev, mid, p), 10, 0.018, 6), ropeMat)); }
    prev = p;
  }

  // ---- the passage: the building's side, the boundary wall, the staff door, a bulb, the AC units, a DG set
  const wallTex = canvasTex(256, 256, (x) => {
    x.fillStyle = PLASTER; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${70 + Math.random() * 60},${60 + Math.random() * 40},${40 + Math.random() * 30},${Math.random() * 0.12})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 2 + Math.random() * 4); }
    for (let i = 0; i < 14; i++) { const px = Math.random() * 256; const g = x.createLinearGradient(0, 120, 0, 256); g.addColorStop(0, 'rgba(60,50,40,0)'); g.addColorStop(1, 'rgba(60,50,40,0.35)'); x.fillStyle = g; x.fillRect(px, 120, 6 + Math.random() * 14, 136); }
    for (let i = 0; i < 6; i++) { x.fillStyle = BRICK; const px = Math.random() * 230, py = 80 + Math.random() * 150; x.fillRect(px, py, 18 + Math.random() * 22, 10 + Math.random() * 14); }
  });
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  const wallMat = grimeMat({ map: wallTex, roughness: 0.95 }, { dirt: 0.7, streak: 0.8, crack: 0.5, grain: 0.5 });
  const wallAlong = (s0: number, s1: number, d0: number, d1: number, h: number): void => {
    const [x, z] = at((s0 + s1) / 2, (d0 + d1) / 2);
    const l = Math.max(Math.abs(s1 - s0), Math.abs(d1 - d0));
    const t = wallTex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(l / 3, h / 3);
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(s1 - s0), h, Math.abs(d1 - d0)), wallMat.clone());
    (m.material as THREE.MeshStandardMaterial).map = t;
    m.position.set(x, h / 2, z); m.rotation.y = Math.atan2(-U[1], U[0]); m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    blk(G, s0 - 0.03, s1 + 0.03, d0 - 0.03, d1 + 0.03, h, h + 0.07, '#9a9184');
    solid(s0, s1, d0, d1, h + 0.07);
  };
  wallAlong(P_S1, P_S1 + 0.24, B_D0 - 0.4, Y_D1 + 0.24, 2.7);           // the far boundary
  wallAlong(B_S0 - 0.24, B_S0, B_D1, Y_D1 + 0.24, 2.7);                   // the near one, past the building
  wallAlong(B_S0 - 0.24, P_S1 + 0.24, Y_D1, Y_D1 + 0.24, 2.9);            // the back
  // the building's side in the passage and its back, in plaster too (the cladding is only on the front)
  for (const [s0, s1, d0, d1] of [[B_S1 - 0.02, B_S1, B_D0 + 0.4, B_D1], [B_S0, B_S1, B_D1, B_D1 + 0.02]] as const) {
    const [x, z] = at((s0 + s1) / 2, (d0 + d1) / 2), l = Math.max(Math.abs(s1 - s0), Math.abs(d1 - d0));
    const t = wallTex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(l / 3, B_H / 3);
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.03, Math.abs(s1 - s0)), B_H, Math.max(0.03, Math.abs(d1 - d0))), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, color: '#a99f90' }));
    m.position.set(x, B_H / 2, z); m.rotation.y = Math.atan2(-U[1], U[0]); m.receiveShadow = true;
    group.add(m);
  }
  // the staff door (steel, painted grey), a board over it, the bulb
  blk(G, B_S1, B_S1 + 0.08, 12.45, 13.55, 0, 2.15, '#5d6166');
  blk(G, B_S1 + 0.06, B_S1 + 0.1, 13.3, 13.4, 1.0, 1.1, '#cfd2d6');
  pic(banner(256, 64, '#c8102e', '#ffffff', [{ text: 'STAFF ONLY', size: 34, color: '#ffffff', y: 34 }]), 0.7, 0.18, B_S1 + 0.11, 13, 2.35, alongU);
  // the back door, steel too, a grille of the kitchen's exhaust beside it
  blk(G, 23.4, 24.6, B_D1, B_D1 + 0.08, 0, 2.15, '#4d5257');
  blk(G, 26.2, 27.2, B_D1, B_D1 + 0.12, 2.6, 3.6, '#3b3a37');
  for (let k = 0; k < 6; k++) blk(G, 26.25, 27.15, B_D1 + 0.12, B_D1 + 0.15, 2.65 + k * 0.16, 2.7 + k * 0.16, '#1d1c1a');
  // AC outdoor units on brackets along the side, their pipes; a DG set in its box at the passage's end
  for (const d of [11, 15.5, 20]) { blk(G, B_S1 + 0.08, B_S1 + 0.42, d - 0.4, d + 0.4, 3.0, 3.6, '#d8d8d2'); blk(G, B_S1 + 0.42, B_S1 + 0.44, d - 0.25, d + 0.25, 3.1, 3.5, '#444'); }
  blk(G, 31.0, 34.2, 20.6, 23.2, 0, 1.6, '#5f6b47'); solid(31.0, 34.2, 20.6, 23.2, 1.6, 0);
  for (let k = 0; k < 8; k++) blk(G, 34.21, 34.24, 20.8 + k * 0.28, 20.95 + k * 0.28, 0.5, 1.3, '#2f3524');
  // gas cylinders and a stack of crates in the passage, against the building's side
  for (let k = 0; k < 3; k++) { const [x, z] = at(B_S1 + 0.35, 16.6 + k * 0.42); G.cyl(x, 0, z, 0.16, 0.95, '#b3261e', 12).cyl(x, 0.95, z, 0.06, 0.12, '#888', 8); }

  // ---- the yard's things: crates of empties, blue drums, the rubbish heap, an old scooter, a broken chair, the back gate
  const crate = (s: number, d: number, y: number, rot: number): void => {
    const [x, z] = at(s, d);
    G.box(x, y + 0.15, z, 0.45, 0.3, 0.32, rnd(s * 7 + d) < 0.5 ? '#c9b23a' : '#2f7a3a', rot);
    for (let i = 0; i < 6; i++) { const ox = ((i % 3) - 1) * 0.13, oz = (Math.floor(i / 3) - 0.5) * 0.13; G.cyl(x + Math.cos(rot) * ox - Math.sin(rot) * oz, y + 0.3, z - Math.sin(rot) * ox - Math.cos(rot) * oz, 0.03, 0.14, '#3b2410', 6, 0.012); }
  };
  for (let k = 0; k < 7; k++) crate(9.2 + (k % 4) * 0.5, 36.8 + Math.floor(k / 4) * 0.4, 0, 0.03);
  for (let k = 0; k < 4; k++) crate(9.2 + k * 0.5, 36.8, 0.3, 0);
  for (let k = 0; k < 3; k++) crate(9.4 + k * 0.5, 37.2, 0.6, 0.05);
  solid(8.8, 11.4, 36.4, Y_D1, 0.95, 0);
  for (const [s, d] of [[30.6, 37.8], [31.4, 38.0], [32.2, 37.7]] as const) { const [x, z] = at(s, d); G.cyl(x, 0, z, 0.3, 0.9, '#1e57a8', 14).cyl(x, 0.9, z, 0.31, 0.04, '#1a4c92', 14); }
  solid(30.2, 32.6, 37.2, Y_D1, 0.95, 0);
  for (let k = 0; k < 14; k++) { const [x, z] = at(13 + rnd(k) * 3.2, 37.6 + rnd(k + 9) * 1.1); G.sphere(x, 0.18 + rnd(k + 3) * 0.1, z, 0.26 + rnd(k + 5) * 0.12, rnd(k + 1) < 0.7 ? '#151515' : '#2d3a52', 1.2, 0.8, 1); }
  // the back gate (tin, shut) in the middle of the back wall
  blk(G, 21.5, 24.5, Y_D1 - 0.06, Y_D1 + 0.3, 0, 2.6, '#556070');
  for (let s = 21.6; s < 24.5; s += 0.3) blk(G, s, s + 0.04, Y_D1 - 0.08, Y_D1 - 0.05, 0.1, 2.5, '#465060');
  // a plastic chair on its side, a bucket, a mop
  { const [x, z] = at(27.5, 25.2); G.box(x, 0.22, z, 0.5, 0.44, 0.5, '#e6e2d6', 0.8); }
  { const [x, z] = at(28.4, 24.3); G.cyl(x, 0, z, 0.15, 0.3, '#d23a2a', 10, 0.12); }
  // stains, the kitchen's water down the yard to the drain along the back
  const stainTex = canvasTex(256, 256, (x) => {
    x.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 12; i++) { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(25,22,16,0.5)'); g.addColorStop(1, 'rgba(25,22,16,0)'); x.fillStyle = g; x.save(); x.translate(Math.random() * 256 - 128, Math.random() * 256 - 128); x.scale(0.3 + Math.random() * 0.6, 0.2 + Math.random() * 0.5); x.fillRect(0, 0, 256, 256); x.restore(); }
  });
  for (let k = 0; k < 5; k++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3 + rnd(k) * 3, 2 + rnd(k + 2) * 3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: stainTex, transparent: true, depthWrite: false, roughness: 0.6 }));
    const [x, z] = at(12 + rnd(k + 4) * 18, 25 + rnd(k + 6) * 12);
    m.position.set(x, 0.04, z); m.rotation.y = rnd(k + 8) * 6; group.add(m);
  }

  // ---- the lights: the canopy's downlights, the sign's colour on the road, the bulbs over the staff and back doors
  const lights: THREE.PointLight[] = [];
  const light = (c: string, i: number, r: number, p: THREE.Vector3): void => { const l = new THREE.PointLight(c, i, r, 1.6); l.position.copy(p); group.add(l); lights.push(l); };
  light('#ffc27a', 26, 13, V(DOOR_S - 1.5, 8.4, 3.0));
  light('#ffc27a', 22, 12, V(DOOR_S + 2.5, 8.4, 3.0));
  light('#e040c0', 18, 16, V(DOOR_S, 7.6, 5.6));
  light('#ffd9a0', 16, 11, V(32.3, 13, 2.9));
  light('#ffd9a0', 22, 15, V(24, B_D1 + 0.5, 2.7));
  const bulbG = new Geo();
  for (const p of [V(B_S1 + 0.18, 13, 2.75), V(24, B_D1 + 0.18, 2.5)]) bulbG.sphere(p.x, p.y, p.z, 0.06, '#fff4d8');
  const bulbs = new THREE.Mesh(bulbG.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  group.add(bulbs);

  const m = new THREE.Mesh(G.build(), grimeMat({ vertexColors: true, roughness: 0.75 }, { dirt: 0.35, streak: 0.25, crack: 0.2, grain: 0.3 }));
  m.castShadow = true; m.receiveShadow = true;
  group.add(m);
  const lit = new THREE.Mesh(GE.build(), litMat({ emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.1 }));
  (lit.material as THREE.MeshStandardMaterial).onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * 2.2;'); };
  group.add(lit);

  // ---- the changing room: a set over the roof (lockers, a bench, a mirror ringed with bulbs, a tube light)
  const room = new THREE.Group();
  const [rx, rz] = at(19, 16);
  room.position.set(rx, 300, rz);
  room.rotation.y = Math.atan2(-U[1], U[0]);
  {
    const R = new Geo();
    const RW = 4.2, RD = 3.6, RH = 2.9;
    R.box(0, -0.05, 0, RW, 0.1, RD, '#6f6a62');                                      // floor
    R.box(0, RH + 0.05, 0, RW, 0.1, RD, '#d8d4cc');                                  // ceiling
    R.box(0, RH / 2, -RD / 2 - 0.05, RW, RH, 0.1, '#8e9a8a');                       // back wall (the lockers): old green distemper
    R.box(0, RH / 2, RD / 2 + 0.05, RW, RH, 0.1, '#8e9a8a');                        // front wall (the mirror)
    R.box(-RW / 2 - 0.05, RH / 2, 0, 0.1, RH, RD, '#86927f');
    R.box(RW / 2 + 0.05, RH / 2, 0, 0.1, RH, RD, '#86927f');
    R.box(0, 0.55, -RD / 2 + 0.01, RW, 1.1, 0.02, '#6d7768');                        // the dado, darker, scuffed
    R.box(0, 0.55, RD / 2 - 0.01, RW, 1.1, 0.02, '#6d7768');
    // shirts on hooks along the side wall, a calendar, a fan bracket
    for (let k = 0; k < 4; k++) R.box(-RW / 2 + 0.08, 1.45, -0.9 + k * 0.42, 0.06, 0.62, 0.36, ['#2b2f3a', '#7a2a2a', '#d8d2c4', '#1d1d1d'][k]);
    R.box(RW / 2 - 0.03, 1.7, 0.9, 0.02, 0.5, 0.36, '#e8e0cc');
    // the lockers along the back
    for (let i = 0; i < 6; i++) {
      const x = -1.75 + i * 0.6;
      R.box(x, 0.95, -RD / 2 + 0.25, 0.58, 1.9, 0.45, i === 2 ? '#7d8a96' : '#8d98a2');
      R.box(x, 1.6, -RD / 2 + 0.48, 0.3, 0.12, 0.01, '#3a3f44');                    // vents
      R.box(x + 0.2, 1.0, -RD / 2 + 0.49, 0.03, 0.12, 0.02, '#2a2d30');             // handle
    }
    // the bench, a towel, a bag
    R.box(0, 0.42, -0.4, 2.6, 0.06, 0.38, '#7a5a3a');
    for (const x of [-1.1, 1.1]) R.box(x, 0.2, -0.4, 0.06, 0.4, 0.3, '#3a3a3a');
    R.box(0.7, 0.5, -0.4, 0.5, 0.1, 0.3, '#2e4a7a');
    R.box(-0.6, 0.56, -0.42, 0.45, 0.22, 0.25, '#1d1d1f');
    // the mirror and its bulbs, a sink under it
    R.box(0.9, 1.55, RD / 2 - 0.02, 1.1, 0.9, 0.02, '#9fb2c0');
    R.box(0.9, 0.85, RD / 2 - 0.2, 0.6, 0.12, 0.4, '#e8e8e4');
    const rm = new THREE.Mesh(R.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }));
    rm.receiveShadow = true;
    room.add(rm);
    const mb = new Geo();
    for (let k = 0; k < 5; k++) mb.sphere(0.4 + k * 0.25, 2.06, RD / 2 - 0.05, 0.035, '#fff2cc');
    room.add(new THREE.Mesh(mb.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.05), new THREE.MeshBasicMaterial({ color: '#f4fbff' }));
    tube.position.set(0, RH - 0.03, 0.2); room.add(tube);
    const tl = new THREE.PointLight('#eef6ff', 3.2, 8, 1.6); tl.position.set(0, RH - 0.25, 0.3); room.add(tl);
    const ml = new THREE.PointLight('#ffe2b0', 1.6, 3.5, 1.6); ml.position.set(0.9, 2.0, RD / 2 - 0.4); room.add(ml);
    const am = new THREE.AmbientLight('#6a7280', 0.12); room.add(am);
    // a poster on the wall (made up)
    const post = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), new THREE.MeshStandardMaterial({ map: banner(200, 280, '#f2e6c8', '#b02a2a', [{ text: 'NO ENTRY', size: 30, color: '#b02a2a', y: 70 }, { text: 'BELOW', size: 30, color: '#b02a2a', y: 110 }, { text: '21', size: 90, color: '#222', y: 200 }, { text: 'ID CHECK!', size: 26, color: '#222', y: 255 }]), roughness: 0.9 }));
    post.position.set(-1.5, 1.6, RD / 2 - 0.02); post.rotation.y = Math.PI; room.add(post);
  }
  room.visible = false;
  group.add(room);
  room.updateMatrixWorld(true);
  const roomP = (x: number, y: number, z: number) => room.localToWorld(new THREE.Vector3(x, y, z));

  // ---- the music through the door: a kick, a clap, a bass line, loud near the door and gone a street away
  let music = true;
  let ac: AudioContext | null = null, gain: GainNode | null = null, next = 0, beat = 0;
  const startAudio = (): void => {
    if (ac) return;
    try {
      ac = new AudioContext();
      gain = ac.createGain(); gain.gain.value = 0;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;      // (through the walls: the low end)
      gain.connect(lp).connect(ac.destination);
      next = ac.currentTime + 0.1;
    } catch { ac = null; }
  };
  const doorP = V(DOOR_S, 8.5, 1.2);
  const schedule = (): void => {
    if (!ac || !gain) return;
    const spb = 60 / 118;
    while (next < ac.currentTime + 0.3) {
      const t = next;
      // the kick
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.connect(g).connect(gain); o.start(t); o.stop(t + 0.3);
      // the bass, on the off-beat
      const b = ac.createOscillator(), bg = ac.createGain();
      b.type = 'sawtooth'; b.frequency.value = [55, 55, 65.4, 49][Math.floor(beat / 4) % 4];
      bg.gain.setValueAtTime(0, t + spb / 2); bg.gain.linearRampToValueAtTime(0.18, t + spb / 2 + 0.02); bg.gain.exponentialRampToValueAtTime(0.001, t + spb * 0.95);
      b.connect(bg).connect(gain); b.start(t + spb / 2); b.stop(t + spb);
      // a clap on two and four
      if (beat % 2 === 1) {
        const n = ac.createBufferSource(), buf = ac.createBuffer(1, 2200, ac.sampleRate), ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
        n.buffer = buf; const ng = ac.createGain(); ng.gain.value = 0.22; n.connect(ng).connect(gain); n.start(t);
      }
      next += spb; beat++;
    }
  };
  const gesture = (): void => { startAudio(); ac?.resume().catch(() => {}); };
  addEventListener('pointerdown', gesture);
  addEventListener('keydown', gesture);

  return {
    group,
    room: { group: room, at: roomP, ry: room.rotation.y },
    get music() { return music; },
    set music(v: boolean) { music = v; },
    update(dt: number, ear: THREE.Vector3): void {
      void dt;
      if (!ac || !gain) return;
      schedule();
      const dist = ear.distanceTo(doorP);
      const want = music ? Math.min(0.5, 2.2 / Math.max(1.5, dist)) * (dist < 60 ? 1 : 0) : 0;
      gain.gain.value += (want - gain.gain.value) * 0.08;
    },
    dispose(): void {
      removeEventListener('pointerdown', gesture); removeEventListener('keydown', gesture);
      void ac?.close();
    },
  };
}
