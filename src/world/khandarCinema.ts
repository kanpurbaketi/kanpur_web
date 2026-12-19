import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CollisionWorld } from '../player/collide';
import { grimeMat } from './grime';
import { roughBox } from './rough';
import { canvasTex } from './srinivasHome';
import { makeTrees, TREE } from './trees';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 The khandar wala cinema hall (stage 4): an old single-screen talkies, shut for thirty years, on the open ground past
 Palika Stadium, in the fork where Parasuram Vatika Lane leaves the stadium's lane. Nobody lives there.
   the front    a stepped plaster front, its painted name flaking ("झंकार टॉकीज़", a made-up house), a cracked canopy
                over the way in, ticket windows, empty poster frames
   the foyer    behind it: half its ceiling down in a heap, the ticket counter
   the hall     30 m by 32: the roof gone but for three rusted trusses, the side walls broken along their tops and
                breached on the east, two rows of pillars, the seats' iron frames in blocks along the walls, the stage
                and the torn screen at the far end
 Its frame: u east from the middle of the front, d back from the front's face (north), y up. Everything is built in
 world coordinates; its walls go straight into the collision world (the group is `passable`: autoSolid leaves it alone).
 What the story uses: where he stands to shoot (`fire`), the stage's edge for the bottles (`ledge`), the things bullets
 have to be curved round and the crates behind them (`hidden`).
*/

/** the middle of the front (world x), the front's face (world z); the hall runs north (-z) from it */
const CX = 268, FRONT_Z = -581;
const HALF = 15, FOYER = 6.5, DEPTH = 38.5;
/** the stage: its front edge, its height */
const STAGE_D = 33.8, STAGE_H = 1.0;

const W = (u: number, d: number): P2 => [CX + u, FRONT_Z - d];

/** the plot (the forecourt and the hall): kept clear of the city's trees, poles, rubbish and weeds */
export const CINEMA_RING: P2[] = [W(-19, -30), W(19, -30), W(19, DEPTH + 2), W(-19, DEPTH + 2)];
export const cinemaGround = (x: number, z: number): boolean => pointInPoly(x, z, CINEMA_RING);

/** the map's buildings on the plot: gone */
export function clearCinemaGround(map: MapData): void {
  map.buildings = map.buildings.filter((b) => !b.pts.some(([x, z]) => cinemaGround(x, z)));
}

const rnd = (seed: number): (() => number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

/** the name over the door: cream letters on a maroon band, most of the paint gone */
const signTex = (): THREE.CanvasTexture => canvasTex(1024, 192, (x) => {
  x.fillStyle = '#6d2a25'; x.fillRect(0, 0, 1024, 192);
  x.fillStyle = '#e6d6ad'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 104px sans-serif'; x.fillText('झंकार टॉकीज़', 512, 84);
  x.font = 'bold 34px sans-serif'; x.fillText('J H A N K A R   T A L K I E S', 512, 164);
  const r = rnd(77);
  // the paint flaked off down to the plaster, and the rain's runs over it
  for (let i = 0; i < 520; i++) {
    x.fillStyle = `rgba(${150 + r() * 50},${135 + r() * 40},${110 + r() * 30},${0.35 + r() * 0.5})`;
    x.beginPath(); x.ellipse(r() * 1024, r() * 192, 3 + r() * 26, 2 + r() * 12, r() * 3, 0, 7); x.fill();
  }
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(30,25,20,${0.1 + r() * 0.2})`; x.fillRect(r() * 1024, 0, 2 + r() * 6, 40 + r() * 150); }
});

/** the screen: once white, water-stained, mould along the bottom, a long tear and holes down to the wall behind */
const screenTex = (): THREE.CanvasTexture => canvasTex(1024, 512, (x) => {
  x.fillStyle = '#1a1917'; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = '#c9c5b6'; x.fillRect(16, 16, 992, 480);
  const r = rnd(31);
  for (let i = 0; i < 90; i++) {
    x.fillStyle = `rgba(${110 + r() * 40},${95 + r() * 30},${60 + r() * 25},${0.06 + r() * 0.12})`;
    x.beginPath(); x.ellipse(r() * 1024, r() * 512, 20 + r() * 110, 12 + r() * 60, r() * 3, 0, 7); x.fill();
  }
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(70,60,40,${0.08 + r() * 0.14})`; x.fillRect(r() * 1024, 16, 3 + r() * 10, 80 + r() * 400); }
  const g = x.createLinearGradient(0, 330, 0, 500);
  g.addColorStop(0, 'rgba(40,60,30,0)'); g.addColorStop(1, 'rgba(40,60,30,0.75)');
  x.fillStyle = g; x.fillRect(16, 330, 992, 166);
  // the tear, and holes
  x.fillStyle = '#3a211a';
  x.beginPath(); x.moveTo(610, 16); x.lineTo(660, 150); x.lineTo(640, 260); x.lineTo(720, 380); x.lineTo(700, 400); x.lineTo(600, 280); x.lineTo(625, 160); x.lineTo(580, 16); x.fill();
  for (const [hx, hy, hr] of [[210, 120, 34], [330, 330, 22], [860, 210, 40], [470, 90, 14], [900, 420, 26]]) { x.beginPath(); x.ellipse(hx, hy, hr, hr * 0.7, 0.5, 0, 7); x.fill(); }
});

/** the hall's floor: old cement, cracked, dirt blown in, moss where the rain stands, bird droppings under the trusses */
const floorTex = (): THREE.CanvasTexture => canvasTex(1024, 1024, (x) => {
  x.fillStyle = '#7d786d'; x.fillRect(0, 0, 1024, 1024);
  const r = rnd(9);
  for (let i = 0; i < 1400; i++) {
    const v = r();
    x.fillStyle = v < 0.5 ? `rgba(60,55,48,${0.04 + r() * 0.1})` : v < 0.8 ? `rgba(150,140,120,${0.04 + r() * 0.1})` : `rgba(60,80,40,${0.05 + r() * 0.12})`;
    x.beginPath(); x.ellipse(r() * 1024, r() * 1024, 6 + r() * 60, 4 + r() * 34, r() * 3, 0, 7); x.fill();
  }
  x.strokeStyle = 'rgba(25,22,20,0.7)';
  for (let i = 0; i < 46; i++) {
    let px = r() * 1024, py = r() * 1024, a = r() * 6.3;
    x.lineWidth = 0.6 + r() * 1.6;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 14; k++) { a += (r() - 0.5) * 1.1; px += Math.cos(a) * (8 + r() * 26); py += Math.sin(a) * (8 + r() * 26); x.lineTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(235,232,220,${0.25 + r() * 0.4})`; x.beginPath(); x.arc(r() * 1024, r() * 1024, 1 + r() * 3, 0, 7); x.fill(); }
});

/** an empty poster frame: the last bill's paper in strips, its colours gone */
const posterTex = (seed: number): THREE.CanvasTexture => canvasTex(256, 384, (x) => {
  const r = rnd(seed);
  x.fillStyle = '#3b3027'; x.fillRect(0, 0, 256, 384);
  x.fillStyle = '#b8ac90'; x.fillRect(10, 10, 236, 364);
  for (let i = 0; i < 26; i++) {
    x.fillStyle = ['#9b6a55', '#6f7f8a', '#a89355', '#8a8275', '#74604f'][Math.floor(r() * 5)];
    x.globalAlpha = 0.35 + r() * 0.4;
    x.fillRect(10 + r() * 200, 10 + r() * 330, 20 + r() * 90, 8 + r() * 50);
  }
  x.globalAlpha = 1;
  x.fillStyle = 'rgba(60,40,30,0.75)'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.fillText('आज का शो', 128, 60);
  for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(184,172,144,${0.5 + r() * 0.5})`; x.fillRect(10 + r() * 230, 10 + r() * 360, 4 + r() * 50, 3 + r() * 16); }
});

export class KhandarCinema {
  readonly group = new THREE.Group();
  /** where he stands to shoot, on the chalk line (facing the stage for the practice; the other way for the curved shots) */
  readonly fire: THREE.Vector3;
  /** along the stage's front edge: where bottles stand (their feet) */
  readonly ledge: THREE.Vector3[] = [];
  /** the tops of the crates behind the things in the way: a bottle on each, out of sight from the chalk line */
  readonly hidden: THREE.Vector3[] = [];
  /** in the forecourt, before the door: where the cycle is left */
  readonly park: THREE.Vector3;
  /** the stage's top (bottles thrown that land on it break there) */
  readonly stageH = STAGE_H;

  /** a point of its frame, in the world */
  at(u: number, d: number, y = 0): THREE.Vector3 { return new THREE.Vector3(CX + u, y, FRONT_Z - d); }

  constructor(world: CollisionWorld | null) {
    const g = this.group;
    g.userData.passable = true;
    this.fire = this.at(0, 24);
    this.park = this.at(4.5, -7);

    const plaster = grimeMat({ color: '#c9b596', roughness: 1 }, { streak: 1, dirt: 1, crack: 1, grain: 1, bump: 1.9, edge: 0.8 });
    const pink = grimeMat({ color: '#c39a8c', roughness: 1 }, { streak: 1, dirt: 0.95, crack: 1, grain: 1, bump: 1.8, edge: 0.8 });
    const brick = grimeMat({ color: '#9a4a36', roughness: 1 }, { brick: true, dirt: 0.9, streak: 0.8, crack: 0.6, grain: 0.9, bump: 2 });
    const conc = grimeMat({ color: '#8d897f', roughness: 1 }, { dirt: 1, streak: 0.9, crack: 1, grain: 1, bump: 1.6, edge: 0.6 });
    const rust = new THREE.MeshStandardMaterial({ color: '#6a3b24', roughness: 0.92, metalness: 0.35 });
    const wood = grimeMat({ color: '#5d4631', roughness: 1 }, { dirt: 0.8, streak: 0.4, crack: 0.5, grain: 1, bump: 1.2, edge: 0.5 });
    const bins = new Map<THREE.Material, THREE.BufferGeometry[]>();
    let seed = 4100;
    const bin = (m: THREE.Material, geo: THREE.BufferGeometry) => { let l = bins.get(m); if (!l) bins.set(m, (l = [])); l.push(geo); };
    /** a block of size (sx, sy, sz) placed by `mat` */
    const block = (m: THREE.Material, sx: number, sy: number, sz: number, mat: THREE.Matrix4): void => {
      const thin = Math.min(sx, sy, sz);
      const geo = roughBox(sx, sy, sz, ++seed, { edge: Math.min(0.05, thin * 0.14), jitter: Math.min(0.035, thin * 0.05), chip: 0.3 });
      geo.applyMatrix4(mat);
      bin(m, geo);
    };
    const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
    /** a block from u0..u1, d0..d1, y0..y1 */
    const put = (m: THREE.Material, u0: number, u1: number, d0: number, d1: number, y0: number, y1: number): void =>
      block(m, u1 - u0, y1 - y0, d1 - d0, M.makeTranslation(CX + (u0 + u1) / 2, (y0 + y1) / 2, FRONT_Z - (d0 + d1) / 2));
    /** a block centred at (u, y, d), turned (rx, ry, rz) */
    const tilt = (m: THREE.Material, sx: number, sy: number, sz: number, u: number, y: number, d: number, rx = 0, ry = 0, rz = 0): void =>
      block(m, sx, sy, sz, M.compose(new THREE.Vector3(CX + u, y, FRONT_Z - d), Q.setFromEuler(E.set(rx, ry, rz)), ONE));
    /** nothing walks (or fires) through u0..u1, d0..d1 below h */
    const solid = (u0: number, u1: number, d0: number, d1: number, h: number): void => { world?.addWall([W(u0, d0), W(u1, d0), W(u1, d1), W(u0, d1)], h, true, h); };

    // ---------------- the front (d 0 .. 0.5): piers and lintels round the door, the ticket windows, the upper windows
    const TOP = 10.5, CROWN = 12.6;
    for (const s of [-1, 1]) {
      const span = (a: number, b: number, y0: number, y1: number, m: THREE.Material = pink) => put(m, Math.min(s * a, s * b), Math.max(s * a, s * b), 0, 0.5, y0, y1);
      span(15, 9.5, 0, TOP);
      span(9.5, 8, 0, 1.0); span(9.5, 8, 2.2, TOP);              // a ticket window
      span(8, 7, 0, TOP);
      span(7, 5, 0, 6); span(7, 5, 8.2, TOP);                    // an upper window
      span(5, 2.5, 0, CROWN);
      span(2.5, 1, 3.5, CROWN);                                  // over the door
      // the stepped crown's shoulders
      span(7.4, 5, TOP, TOP + 0.9);
      // a band and a sill, proud of the face
      put(plaster, Math.min(s * 15.1, s * 2.5), Math.max(s * 15.1, s * 2.5), -0.12, 0, 4.25, 4.5);
      put(plaster, Math.min(s * 7.2, s * 4.8), Math.max(s * 7.2, s * 4.8), -0.1, 0, 5.85, 6.0);
      // the ticket window's bars
      for (let k = 0; k < 5; k++) put(rust, s * 8.15 + (s > 0 ? k * 0.3 : -k * 0.3 - 0.03), s * 8.15 + (s > 0 ? k * 0.3 + 0.03 : -k * 0.3), 0.2, 0.24, 1.0, 2.2);
      solid(Math.min(s * 15, s * 2.5), Math.max(s * 15, s * 2.5), 0, 0.5, TOP);
    }
    put(pink, -1, 1, 0, 0.5, 3.5, 6); put(pink, -1, 1, 0, 0.5, 8.2, CROWN);
    put(plaster, -5.3, 5.3, -0.14, 0.5, CROWN, CROWN + 0.3);
    // the name, in what paint is left
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.72), new THREE.MeshStandardMaterial({ map: signTex(), roughness: 0.95 }));
    sign.position.set(CX, 9.75, FRONT_Z + 0.02);
    g.add(sign);
    // the canopy over the way in: cracked across, its east end dropped on to its post
    put(conc, -5.6, 1.4, -2.7, 0, 3.6, 3.84);
    tilt(conc, 4.2, 0.24, 2.7, 3.45, 3.38, -1.35, 0, 0, -0.105);
    for (const u of [-5.2, 5.2]) { put(rust, u - 0.06, u + 0.06, -2.5, -2.38, 0, u < 0 ? 3.6 : 3.15); world?.addPost(CX + u, FRONT_Z + 2.44, 0.08, 3.2); }
    // poster frames either side
    [-12.2, 12.2, -10.4].forEach((u, i) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.95), new THREE.MeshStandardMaterial({ map: posterTex(50 + i * 7), roughness: 1 }));
      p.position.set(CX + u, 2.35, FRONT_Z + 0.02);
      g.add(p);
    });

    // ---------------- the foyer (d 0.5 .. 6.5)
    for (const s of [-1, 1]) put(plaster, Math.min(s * 15, s * 14.5), Math.max(s * 15, s * 14.5), 0.5, FOYER - 0.5, 0, TOP);
    solid(-15, -14.5, 0.5, FOYER, TOP); solid(14.5, 15, 0.5, FOYER, TOP);
    // the wall between it and the hall: the middle door open, the side doors bricked up; the projection ports high up
    put(plaster, -15, -2, FOYER - 0.5, FOYER, 0, 9.4); put(plaster, 2, 15, FOYER - 0.5, FOYER, 0, 9.4); put(plaster, -2, 2, FOYER - 0.5, FOYER, 3.2, 9.4);
    for (const u of [-9.5, 9.5]) put(brick, u - 0.9, u + 0.9, FOYER - 0.03, FOYER + 0.04, 0, 2.6);
    for (const u of [-3, 0, 3]) put(new THREE.MeshStandardMaterial({ color: '#0d0c0b', roughness: 1 }), u - 0.3, u + 0.3, FOYER, FOYER + 0.02, 6.4, 6.9);
    solid(-15, -2, FOYER - 0.5, FOYER, 9.4); solid(2, 15, FOYER - 0.5, FOYER, 9.4);
    // its ceiling: the west two-thirds still up; the east third down in a heap, one slab of it leaning on the wall
    put(conc, -14.5, 4.6, 0.5, FOYER - 0.5, 4.3, 4.55);
    tilt(conc, 5.4, 0.25, 3.6, 10.6, 1.25, 3.2, 0.12, 0.2, -0.42);
    tilt(conc, 3.0, 0.25, 2.2, 7.4, 0.4, 4.4, -0.2, -0.4, 0.2);
    solid(7.2, 14.5, 1.2, FOYER - 0.6, 1.6);
    // the ticket counter
    put(wood, -14.1, -9.8, 2.4, 3.1, 0, 1.08); put(wood, -14.2, -9.7, 2.3, 3.2, 1.08, 1.14);
    solid(-14.2, -9.7, 2.3, 3.2, 1.14);

    // ---------------- the hall (d 6.5 .. 38.5): its side walls in lengths, their tops broken, pilasters between them
    const SEG = 4, lens = Math.round((DEPTH - FOYER) / SEG);
    const hW = [9.2, 9, 8.3, 9.2, 7.5, 9, 9.2, 8.1], hE = [9, 8.5, 9.2, 5.6, 1.1, 1.5, 9, 8.6];
    for (let i = 0; i < lens; i++) {
      const d0 = FOYER + i * SEG, d1 = d0 + SEG;
      put(i % 3 === 1 ? brick : plaster, -15, -14.5, d0, d1, 0, hW[i]);
      put(i % 3 === 0 ? brick : plaster, 14.5, 15, d0, d1, 0, hE[i]);
      put(plaster, -14.5, -14.25, d0 - 0.35, d0 + 0.35, 0, Math.min(hW[i], hW[Math.max(0, i - 1)]));
      if (hE[i] > 3 && hE[Math.max(0, i - 1)] > 3) put(plaster, 14.25, 14.5, d0 - 0.35, d0 + 0.35, 0, Math.min(hE[i], hE[Math.max(0, i - 1)]));
      solid(-15, -14.5, d0, d1, hW[i]);
      solid(14.5, 15, d0, d1, hE[i]);
    }
    // the far wall and the screen on it
    put(brick, -15, 15, DEPTH - 0.5, DEPTH, 0, 9.6);
    solid(-15, 15, DEPTH - 0.5, DEPTH, 9.6);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 7.4), new THREE.MeshStandardMaterial({ map: screenTex(), roughness: 1 }));
    screen.position.set(CX, 5.3, FRONT_Z - (DEPTH - 0.56));
    g.add(screen);
    // the stage before it
    put(conc, -12.8, 12.8, STAGE_D, DEPTH - 0.5, 0, STAGE_H);
    put(conc, -12.9, 12.9, STAGE_D - 0.08, STAGE_D + 0.25, STAGE_H - 0.12, STAGE_H + 0.02);
    solid(-12.8, 12.8, STAGE_D, DEPTH - 0.5, STAGE_H);
    world?.addFloor((x, z) => (Math.abs(x - CX) < 12.8 && FRONT_Z - z > STAGE_D && FRONT_Z - z < DEPTH - 0.5 ? STAGE_H : null));
    for (const u of [-3, -1.5, 0, 1.5, 3]) this.ledge.push(this.at(u, STAGE_D + 0.14, STAGE_H + 0.02));

    // the floor, foyer and hall in one
    const ft = floorTex();
    ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(3, 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, DEPTH).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 1 }));
    floor.position.set(CX, 0.045, FRONT_Z - DEPTH / 2);
    floor.receiveShadow = true;
    g.add(floor);
    // the chalk line he shoots from
    const chalk = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.09).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e9e6da', roughness: 1, transparent: true, opacity: 0.8 }));
    chalk.position.set(CX, 0.055, this.fire.z);
    g.add(chalk);

    // the pillars: two rows of three, a beam along the heads of those still whole
    const pillarH: Record<string, number> = { '-1,12': 9, '-1,20': 9, '-1,28': 5.2, '1,12': 4.4, '1,20': 9, '1,28': 9 };
    for (const s of [-1, 1]) for (const d of [12, 20, 28]) {
      const h = pillarH[`${s},${d}`], u = s * 7.5;
      put(conc, u - 0.35, u + 0.35, d - 0.35, d + 0.35, 0, h);
      world?.addPost(CX + u, FRONT_Z - d, 0.37, h);
      if (h < 8) for (let k = 0; k < 4; k++) tilt(rust, 0.025, 0.7 + (k % 2) * 0.3, 0.025, u + (k % 2 ? 0.2 : -0.2), h + 0.3, d + (k < 2 ? 0.2 : -0.2), (k - 1.5) * 0.12, 0, (k % 2 ? 1 : -1) * 0.15);
    }
    put(conc, -7.8, -7.2, 12, 20, 8.4, 9); put(conc, 7.2, 7.8, 20, 28, 8.4, 9);

    // the roof's trusses: one whole, one with its east half hanging, one whole
    for (const [d, whole] of [[9.5, true], [17, false], [31, true]] as [number, boolean][]) {
      const rise = 2.9, slope = Math.atan2(rise, 14.5), len = Math.hypot(14.5, rise);
      put(rust, -14.5, whole ? 14.5 : 1.5, d - 0.06, d + 0.06, 9.0, 9.12);
      tilt(rust, len, 0.12, 0.12, -7.25, 9.0 + rise / 2, d, 0, 0, slope);
      if (whole) tilt(rust, len, 0.12, 0.12, 7.25, 9.0 + rise / 2, d, 0, 0, -slope);
      else tilt(rust, len * 0.8, 0.12, 0.12, 4.2, 7.4, d, 0, 0, -1.15);                        // (hanging from the apex)
      for (const u of whole ? [-10, -5, 0, 5, 10] : [-10, -5, 0]) put(rust, u - 0.04, u + 0.04, d - 0.04, d + 0.04, 9.1, 9.0 + rise * (1 - Math.abs(u) / 14.5));
    }
    // a few purlins and a sheet of tin still up at the front
    for (const u of [-11, -6]) put(rust, u - 0.04, u + 0.04, 9.5, 17, 9.0 + 2.9 * (1 - Math.abs(u) / 14.5) + 0.06, 9.0 + 2.9 * (1 - Math.abs(u) / 14.5) + 0.14);
    tilt(rust, 5.2, 0.02, 7.2, -8.6, 10.35, 13.2, 0, 0, Math.atan2(2.9, 14.5));

    // ---------------- the seats: iron frames in rows along both walls, many gone
    {
      const r = rnd(202);
      const backs: THREE.Matrix4[] = [], pans: THREE.Matrix4[] = [];
      for (const s of [-1, 1]) for (let d = 9.6; d < 31.8; d += 1.1) {
        if (s > 0 && d > 19.5 && d < 28.5) continue;                 // (under the breach: buried)
        for (let k = 0; k < 9; k++) {
          if (r() < 0.32) continue;
          const u = s * (9.3 + k * 0.56), lean = (r() - 0.5) * 0.25;
          backs.push(new THREE.Matrix4().compose(new THREE.Vector3(CX + u, 0.72, FRONT_Z - d + 0.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16 + lean, (r() - 0.5) * 0.1, 0)), ONE));
          pans.push(new THREE.Matrix4().compose(new THREE.Vector3(CX + u, 0.42, FRONT_Z - d + 0.02), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() < 0.6 ? 1.35 : 0.05, 0, 0)), ONE));
        }
      }
      const seatMat = new THREE.MeshStandardMaterial({ color: '#5c2c26', roughness: 0.95 });
      const back = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.05), seatMat, backs.length);
      const pan = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.42, 0.05), seatMat, pans.length);
      backs.forEach((m, i) => back.setMatrixAt(i, m));
      pans.forEach((m, i) => pan.setMatrixAt(i, m));
      back.castShadow = pan.castShadow = true;
      g.add(back, pan);
      for (const s of [-1, 1]) for (let d = 9.6; d < 31.8; d += 1.1) if (!(s > 0 && d > 19.5 && d < 28.5)) put(rust, Math.min(s * 9.05, s * 14.1), Math.max(s * 9.05, s * 14.1), d - 0.24, d - 0.2, 0.02, 0.5);
      solid(-14.5, -8.95, 9.2, 32, 0.95);
      solid(8.95, 14.5, 9.2, 19.6, 0.95); solid(8.95, 14.5, 28.4, 32, 0.95);
    }

    // ---------------- rubble: bricks and lumps of plaster in heaps
    {
      const r = rnd(555);
      const heaps: [number, number, number, number, number][] = [   // u, d, radius, height, bricks
        [13, 24.5, 4.2, 1.25, 260], [9.5, 3.4, 3.4, 0.9, 150], [5.5, 17.6, 2.2, 0.5, 70], [-12.5, 35, 2.2, 0.6, 60], [-3.2, 16.6, 1.0, 0.35, 26], [11, 36.5, 2, 0.5, 40],
      ];
      const n = heaps.reduce((a, h) => a + h[4], 0);
      const bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.23, 0.075, 0.11), new THREE.MeshStandardMaterial({ roughness: 1 }), n);
      const col = new THREE.Color(), e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
      let i = 0;
      for (const [u, d, R, H, count] of heaps) for (let k = 0; k < count; k++) {
        const a = r() * 6.283, rr = R * Math.sqrt(r()) * (0.4 + 0.6 * r());
        const onStage = d > STAGE_D ? STAGE_H : 0;
        p.set(CX + u + Math.cos(a) * rr, onStage + 0.05 + H * Math.max(0, 1 - rr / R) * r(), FRONT_Z - d - Math.sin(a) * rr);
        const big = r() < 0.12 ? 1.6 + r() * 2 : 1;
        bricks.setMatrixAt(i, M.compose(p, q.setFromEuler(e.set(r() * 6.3, r() * 6.3, r() * 6.3)), sc.set(big, big, big)));
        bricks.setColorAt(i, r() < 0.7 ? col.setHSL(0.03 + r() * 0.03, 0.42, 0.3 + r() * 0.12) : col.setHSL(0.1, 0.12, 0.55 + r() * 0.15));
        i++;
      }
      bricks.castShadow = bricks.receiveShadow = true;
      g.add(bricks);
      world?.addPost(CX + 13.4, FRONT_Z - 24.5, 1.0, 0.9);
    }

    // ---------------- what stands in the way of a straight shot from the chalk line (looking back at the foyer), and the
    // crate behind each for a bottle; the pillar at the west row's front end is the fourth
    const crate = (u: number, d: number): void => {
      put(wood, u - 0.27, u + 0.27, d - 0.27, d + 0.27, 0.04, 0.52);
      for (const y of [0.16, 0.4]) put(wood, u - 0.29, u + 0.29, d - 0.29, d + 0.29, y, y + 0.05);
      world?.addPost(CX + u, FRONT_Z - d, 0.28, 0.54);
      this.hidden.push(this.at(u, d, 0.54));
    };
    // a slab of the roof, stood on its edge against a heap
    tilt(conc, 2.5, 2.05, 0.22, -4, 1.04, 16, -0.07, 0, 0.02);
    solid(-5.25, -2.75, 15.85, 16.2, 2.05);
    crate(-4, 14.5);
    // oil drums, two on two
    {
      const paint = [new THREE.MeshStandardMaterial({ color: '#35506b', roughness: 0.8, metalness: 0.4 }), rust];
      const drum = new THREE.CylinderGeometry(0.29, 0.29, 0.88, 18);
      [[3.45, 0.46, 15.5, 0], [4.05, 0.46, 15.5, 1], [3.45, 1.34, 15.5, 1], [4.05, 1.34, 15.52, 0]].forEach(([u, y, d, k]) => {
        const m = new THREE.Mesh(drum, paint[k]);
        m.position.set(CX + u, y, FRONT_Z - d);
        m.castShadow = true;
        g.add(m);
        for (const dy of [-0.2, 0.2]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.012, 5, 18).rotateX(Math.PI / 2), rust); ring.position.set(CX + u, y + dy, FRONT_Z - d); g.add(ring); }
      });
      solid(3.14, 4.36, 15.2, 15.82, 1.78);
    }
    crate(3.75, 14.1);
    // the old ticket cupboard, dragged in here long ago
    put(wood, -0.8, 0.8, 12.2, 12.85, 0, 2.0); put(wood, -0.86, 0.86, 12.16, 12.9, 2.0, 2.07);
    put(rust, -0.02, 0.02, 12.85, 12.87, 0.3, 1.8);
    solid(-0.8, 0.8, 12.2, 12.85, 2.07);
    crate(0, 11.1);
    crate(-8.25, 10.75);
    // film cans by the cupboard, a reel fallen out of one
    {
      const can = new THREE.CylinderGeometry(0.19, 0.19, 0.045, 20);
      [[1.3, 0.07, 12.6, 0], [1.33, 0.115, 12.62, 0.1], [1.75, 0.07, 12.9, 0], [1.2, 0.07, 13.3, 0.05]].forEach(([u, y, d, t]) => {
        const m = new THREE.Mesh(can, rust);
        m.position.set(CX + u, y, FRONT_Z - d); m.rotation.z = t;
        g.add(m);
      });
    }

    // ---------------- the forecourt: what is left of its wall and gate posts by the road
    {
      const r = rnd(8);
      for (const s of [-1, 1]) {
        put(brick, s * 5 - 0.32, s * 5 + 0.32, -26.3, -25.7, 0, 2.5);
        world?.addPost(CX + s * 5, FRONT_Z + 26, 0.34, 2.5);
        for (let u = 6; u < 17; u += 2.2) {
          const h = 0.35 + r() * 1.3;
          if (r() < 0.25) continue;
          put(brick, Math.min(s * u, s * (u + 2.2)), Math.max(s * u, s * (u + 2.2)), -26.15, -25.85, 0, h);
          solid(Math.min(s * u, s * (u + 2.2)), Math.max(s * u, s * (u + 2.2)), -26.15, -25.85, h);
        }
      }
      // a leaf of the gate, off its hinges, against the east post
      for (let k = 0; k < 7; k++) tilt(rust, 0.035, 2.1, 0.035, 5.9 + k * 0.3, 1.0, -25.2 + k * 0.02, 0.32, 0, 0);
      tilt(rust, 2.1, 0.05, 0.05, 6.8, 1.9, -25.45, 0.32, 0, 0); tilt(rust, 2.1, 0.05, 0.05, 6.8, 0.25, -24.9, 0.32, 0, 0);
    }

    for (const [m, list] of bins) {
      const geo = mergeGeometries(list, false);
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, m);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
    }
    // a neem come up through the breach, another in the forecourt
    for (const t of makeTrees([[CX + 18.5, FRONT_Z - 25, 0.37, TREE.neem], [CX - 13, FRONT_Z + 13, 0.71, TREE.neem]])) g.add(t);
  }
}
