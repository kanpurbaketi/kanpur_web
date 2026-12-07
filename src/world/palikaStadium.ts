import * as THREE from 'three';
import { Geo, banner, bannerMat, litMat, rnd } from './geo';
import { gltfLoader } from './gltf';
import { halos, onNightLevel, type LightSource } from './night';
import { makeTrees, TREE, type TreeSpot } from './trees';
import { pointInPoly, type MapData, type P2 } from './types';
import { QuadBuilder } from './roadsideArt';
import { parkedKind } from './chandraGupta';

/*
 Palika Stadium (stage 2, part 3: plans/13-stage2-part3.md). Coming out of Brijendra Swaroop Park's gate, left up BS Park
 Lane to the junction under the metro's curve; past it the road is Palika Stadium Lane, under the viaduct. The stadium is
 the block north of the junction (the user's satellite map: "Palika Stadium" on the oval, "The Sportz Hub" at its south
 corner), between BS Park Lane (OSM 44135092), Parasuram Vatika Lane (970310136), the International Centre Lane and
 Palika Stadium Lane (44135093). It looks as in the user's video of it (an old municipal ground, not a modern stadium):
   the ground      patchy grass worn to dirt in places, a dirt track round it, a dusty pitch in the middle, two football
                   goals; big trees all round inside the wall
   the pavilion    the map's 28 m x 8 m building on the ground's north-west side, facing it: an old white two-storey
                   block, rooms and an open verandah on pillars below, "NAGAR NIGAM KANPUR" along its front, stepped
                   concrete seats on its roof behind a parapet, a railing at the back; an outside stair at its west end
   the roller      a yellow pitch roller parked in front of the pavilion
   the hall        the map's 3,100 m2 footprint at the south corner, 12.8 m (a made-up name on it: "PSH, Palika Sports
                   Hall"): to BS Park Lane, glass below, two walkways with red bands and grey zigzag sunshades, yellow
                   struts in V's up to the eaves; two white hoops over the roof; cream with grey bands to the ground, a
                   low white railing between; the gold board on its front to Palika Stadium Lane, its red name board at
                   the far end
   BS Park Lane    (the user's map and street photos) the fence: a plinth faced in strips of stone, blue-grey spear
                   railings, a yellow zigzag along them; Gate 1 by the junction under the metro (straight ahead coming
                   up the lane from the park; the story knocks its leaves down: `gate`) and Gate 2 60 m on up the lane
                   (standing open), each set back between curved planters, a brown "GATE n" board on a post; the
                   emblem by Gate 1; inside, the grey gate office with the gold "कानपुर नगर निगम" board and a water
                   tank, a paved forecourt to the hall with cars parked nose in, a row of motorcycles, the generator
                   and the guard's table; outside, poles with a transformer and feather flags; across the lane a cream
                   wall with railings, then a plain white one with a school's poster and an astrologer's ad (made up),
                   big trees whitewashed at the foot along the dirt footpath
   the side gate   on Parasuram Vatika Lane: two green steel-sheet leaves with yellow football and hockey figures,
                   spiked railings over them, pillars clad in patterned tiles, a ribbed ramp (closed)
   the walls       along Palika Stadium Lane the low wall painted with murals under black railings (the user's photos
                   of the lane); beige wall with railings on Parasuram Vatika Lane; plain at the back
   the floodlights four lattice masts round the ground, off (the ground is shut at night): a few dim bulbs instead,
                   over the washroom in the far corner, at the verandah's ends, on the gate office
   cover           fightCover: places to hide for the story's daakus (the roller, the goals, the hall's corners, the
                   washroom, the pavilion's ends, the masts' feet)
 The map's own buildings inside the wall (the pavilion's footprint among them) and the hall's are taken out of the
 city's build (PalikaStadium.dress, before the city is built). World coordinates throughout (x east, z south).
*/

/**
 * The wall, set in from the roads' middles (BS Park Lane 5.5 m, Parasuram Vatika and the International Centre Lanes
 * 4.5 m, Palika Stadium Lane 6.5 m): j by the junction, p at Parasuram Vatika Lane, q at the International Centre
 * Lane, r back on Palika Stadium Lane.
 */
const J: P2 = [353.1, -445.6], P: P2 = [272.0, -545.1], Q: P2 = [408.2, -660.3], R: P2 = [513.1, -583.9];
export const STADIUM_RING: P2[] = [J, P, Q, R];
/** the hall's footprint in the map (found by a point in it) */
const HALL_AT: P2 = [356, -503];
/** the pavilion: the map's footprint (28 m along, 8.4 m deep), facing the ground */
const PAV: P2[] = [[354.07, -601.23], [375.44, -619.15], [370.01, -625.61], [348.64, -607.69]];
/** the ground's middle and its radius (the grass) */
const OVAL: P2 = [408, -565], OVAL_R = 50;
/** along BS Park Lane's fence from j (toward p), and in from it (toward the ground) */
const FU: P2 = (() => { const d = [P[0] - J[0], P[1] - J[1]], l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l]; })();
const FN: P2 = (() => { const n: P2 = [-FU[1], FU[0]]; return (OVAL[0] - J[0]) * n[0] + (OVAL[1] - J[1]) * n[1] < 0 ? [-n[0], -n[1]] : n; })();
/** a point `s` m from j along BS Park Lane's fence, `t` m in from it */
const F = (s: number, t: number): P2 => [J[0] + FU[0] * s + FN[0] * t, J[1] + FU[1] * s + FN[1] * t];
/**
 * The two gates in BS Park Lane's fence (the user's map and street photos): metres from j along it (Gate 1 by the
 * junction, under the metro, straight ahead coming up the lane from the park; Gate 2 on up BS Park Lane), their width,
 * how far in from the fence's line they stand (the fence curves in to them round planters)
 */
const GATE1_S = 11, GATE2_S = 71, GATE_W = 6.2, RECESS = 2.6;
/** the fence: its stone-clad plinth, the top of its railings */
const PLINTH = 0.75, RAIL_TOP = 2.4;
/** the side gate: metres from p along the Parasuram Vatika wall, its width */
const SIDE_S = 58, SIDE_W = 4.8;
/** the pavilion's floors: the ground floor's height, the roof terrace's front walkway, its steps (rise, depth), the parapet */
const G_H = 3.3, T_Y = 3.55, STEPS = 5, STEP_H = 0.48, STEP_D = 1.25, PARA_H = 0.6;

type Wall = { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean };

const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: P2) => Math.hypot(a[0], a[1]);
const unit = (a: P2): P2 => { const l = len(a); return [a[0] / l, a[1] / l]; };
const lerp = (a: P2, b: P2, k: number): P2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** the y-turn that makes a box's +x run along (dx, dz) */
const yaw = (dx: number, dz: number) => Math.atan2(-dz, dx);
/** distance from (x, z) to the segment a-b */
const segDist = (x: number, z: number, a: P2, b: P2) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};

const xz = (p: P2, y: number): [number, number, number] => [p[0], y, p[1]];
const xz0 = (p: P2) => xz(p, 0);
/** the railings' spear tips */
const TIP_CONE = new THREE.ConeGeometry(0.028, 0.13, 4);
const DEVA = "'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',Arial,sans-serif";
const canvasTex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

let _stone: THREE.CanvasTexture | null = null;
/** the plinths' facing: thin strips of slate in greys and browns, laid in courses (as in the photos) */
function stoneTex(): THREE.CanvasTexture {
  if (_stone) return _stone;
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4c4843'; g.fillRect(0, 0, 512, 128);
  const cols = ['#8b857c', '#6f6a62', '#9c958a', '#5e5a55', '#a89f92', '#7b746b', '#857a6c', '#b0a898'];
  let y = 0, row = 0;
  while (y < 128) {
    const h = 6 + Math.floor(rnd(row * 3.3) * 6);
    let x = -Math.floor(rnd(row * 7.1) * 60);
    let k = 0;
    while (x < 512) {
      const w = 26 + Math.floor(rnd(row * 11.3 + k * 1.7) * 70);
      g.fillStyle = cols[Math.floor(rnd(row * 5.9 + k * 2.3) * cols.length)];
      g.fillRect(x + 1, y + 1, w - 1, h - 1);
      x += w; k++;
    }
    y += h; row++;
  }
  _stone = canvasTex(c);
  _stone.wrapS = THREE.RepeatWrapping;
  return _stone;
}

let _emblem: THREE.CanvasTexture | null = null;
/** the municipal emblem by Gate 1 (a made-up one): an orange cog round a white disc, a rising sun, two birds, a ribbon with the city's name */
function emblemTex(): THREE.CanvasTexture {
  if (_emblem) return _emblem;
  const c = document.createElement('canvas'); c.width = 256; c.height = 332;
  const g = c.getContext('2d')!;
  const cx = 128, cy = 130;
  g.fillStyle = '#e0622a';
  g.beginPath();
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, r = i % 2 ? 112 : 124; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  g.closePath(); g.fill();
  g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(cx, cy, 98, 0, Math.PI * 2); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, 98, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#e8452a';
  for (let i = 0; i < 13; i++) { const a = Math.PI + i / 12 * Math.PI; g.beginPath(); g.moveTo(cx, cy + 40); g.lineTo(cx + Math.cos(a - 0.06) * 130, cy + 40 + Math.sin(a - 0.06) * 130); g.lineTo(cx + Math.cos(a + 0.06) * 130, cy + 40 + Math.sin(a + 0.06) * 130); g.fill(); }
  g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(cx, cy + 40, 44, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d93a22'; g.beginPath(); g.arc(cx, cy + 40, 34, Math.PI, 0); g.fill();
  g.restore();
  g.strokeStyle = '#7a2a12'; g.lineWidth = 7; g.lineCap = 'round';
  for (const [x, y, s] of [[100, 78, 1], [152, 70, 1.2]] as [number, number, number][]) {
    g.beginPath(); g.moveTo(x - 22 * s, y - 6 * s); g.quadraticCurveTo(x - 8 * s, y - 14 * s, x, y); g.quadraticCurveTo(x + 8 * s, y - 14 * s, x + 22 * s, y - 6 * s); g.stroke();
  }
  // the ribbon
  g.fillStyle = '#f2c230'; g.strokeStyle = '#b5651d'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(14, 246); g.quadraticCurveTo(128, 284, 242, 246); g.lineTo(242, 306); g.quadraticCurveTo(128, 340, 14, 306); g.closePath(); g.fill(); g.stroke();
  g.font = `bold 40px ${DEVA}`; g.fillStyle = '#a3241a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('कानपुर नगर निगम', 128, 290, 214);
  _emblem = canvasTex(c);
  return _emblem;
}

/** a feather flag (a made-up hall's name, "PSH"): its colour, a ring logo at the head, the letters down it */
function flagTex(color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 556;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.beginPath(); g.moveTo(8, 556); g.lineTo(8, 70); g.quadraticCurveTo(10, 6, 120, 10); g.lineTo(120, 556); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(8, 0, 12, 556);
  g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.beginPath(); g.arc(66, 96, 30, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(52, 112); g.lineTo(66, 76); g.lineTo(80, 112); g.fill();
  g.font = 'bold 76px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['P', 'S', 'H'].forEach((l, i) => g.fillText(l, 66, 210 + i * 92));
  return canvasTex(c);
}

/** a school's admission poster on the wall across the lane (a made-up school) */
function posterTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 400; c.height = 420;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f7f3ec'; g.fillRect(0, 0, 400, 420);
  g.fillStyle = '#7a2238'; g.fillRect(0, 300, 400, 120);
  const kids = ['#e0484d', '#f2b134', '#3d7dca', '#5aa356', '#c45bb0', '#ef7f3a'];
  for (let i = 0; i < 12; i++) { const x = 30 + (i % 6) * 62, y = 30 + Math.floor(i / 6) * 50; g.fillStyle = '#c99a78'; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill(); g.fillStyle = kids[i % 6]; g.fillRect(x - 16, y + 14, 32, 30); }
  g.fillStyle = '#7a2238'; g.font = 'bold 30px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText('SRM Memorial Primary School', 14, 148, 372);
  g.font = 'bold 40px Arial, sans-serif'; g.fillStyle = '#7a2238';
  g.fillText('ADMISSION', 14, 196); g.fillText('OPEN FOR', 14, 240);
  g.font = 'bold 24px Arial, sans-serif'; g.fillStyle = '#333'; g.fillText('( PG to IX )', 250, 200); g.fillText('2026-2027', 250, 240);
  for (let i = 0; i < 3; i++) { g.fillStyle = kids[(i * 2) % 6]; g.fillRect(24 + i * 124, 318, 104, 84); g.fillStyle = '#f7f3ec'; g.fillRect(30 + i * 124, 324, 92, 72); g.fillStyle = kids[(i * 2 + 3) % 6]; g.fillRect(44 + i * 124, 346, 64, 40); }
  return canvasTex(c);
}

let hallPts: P2[] | null = null;

export interface StadiumGate {
  /** the gate's middle (ground), the way in (unit, into the ground), across it (unit, along the wall) */
  mid: THREE.Vector3; inward: THREE.Vector3; along: THREE.Vector3;
  /** the two leaves (each turns about its own hinge post: its parent's origin), for the story to knock down */
  leaves: THREE.Object3D[];
  /** the leaves' walls in the collision world (taken out when they are down) */
  rings: P2[][];
}

export class PalikaStadium {
  readonly group = new THREE.Group();
  readonly walls: Wall[] = [];
  readonly floors: ((x: number, z: number) => number | null)[] = [];
  /** a few dim bulbs (the floodlights are off: the ground is shut at night), for the city's LightPool */
  readonly lightSources: LightSource[] = [];
  readonly gate: StadiumGate;
  /** places to fight from: things that stop a bullet (the trees, the bikes, the generator, the roller, the pillars) */
  readonly cover: P2[] = [];
  /** where a gang in the ground hides to start with: behind the roller, the goals, the buildings' sides, the washroom,
   the floodlights' bases */
  readonly fightCover: P2[] = [];
  /** points to go round the hall by (just off its corners), for the story's daakus finding their way to the gate */
  readonly ways: THREE.Vector3[] = [];
  /** the ground's middle (world, ground) */
  readonly middle = new THREE.Vector3(OVAL[0], 0, OVAL[1]);
  /** the foot of the pavilion's stair (ground), where it goes up to the roof */
  readonly stairFoot: THREE.Vector3;
  private solid = new Geo();
  private glowMats: THREE.MeshStandardMaterial[] = [];
  /** the pavilion's frame: its middle (ground), along it (+: away from the stair), out of its front into the ground */
  private pO: P2; private pA: P2; private pN: P2; private pL: number; private pD: number;
  private trees: TreeSpot[] = [];
  /** the fence's plinths and the planters: faced in strips of stone (one textured mesh) */
  private stoneQ = new QuadBuilder();
  /**
   * The way a car takes from just inside Gate 1 to the ground (world, ground): along the forecourt between the fence
   * and the hall, past the hall's end, out onto the ground
   */
  readonly drive: THREE.Vector3[] = [[GATE1_S, RECESS + 4], [GATE1_S + 7, 8.4], [48, 8.4], [84, 9.2], [98, 22]]
    .map(([s, t]) => { const [x, z] = F(s, t); return new THREE.Vector3(x, 0, z); });

  /** take the map's buildings inside the wall out of the city's build, and the hall (drawn here) */
  static dress(map: MapData): void {
    const hall = map.buildings.find((b) => pointInPoly(HALL_AT[0], HALL_AT[1], b.pts));
    if (hall) hallPts = hall.pts.map((p) => [p[0], p[1]] as P2);
    map.buildings = map.buildings.filter((b) => {
      if (b === hall) return false;
      const cx = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, cz = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
      return !pointInPoly(cx, cz, STADIUM_RING);
    });
  }

  /** can one see from a to b, past the hall (the forecourt and the ground are one yard round it) */
  seen(ax: number, az: number, bx: number, bz: number): boolean {
    if (!hallPts) return true;
    for (let k = 0; k <= 24; k++) { const x = ax + (bx - ax) * k / 24, z = az + (bz - az) * k / 24; if (pointInPoly(x, z, hallPts)) return false; }
    return true;
  }

  /**
   * Street trees and poles keep off the fence and the ground (a metre and a half round the wall); street trees off BS
   * Park Lane's far footpath too (the stadium plants its own there)
   */
  static keepOff(): (x: number, z: number, what: 'tree' | 'pole') => boolean {
    const L = len(sub(P, J));
    return (x, z, what) => {
      if (pointInPoly(x, z, STADIUM_RING) || STADIUM_RING.some((a, i) => segDist(x, z, a, STADIUM_RING[(i + 1) % 4]) < 1.5)) return true;
      if (what !== 'tree') return false;
      const dx = x - J[0], dz = z - J[1], s = dx * FU[0] + dz * FU[1], t = dx * FN[0] + dz * FN[1];
      return s > -2 && s < L + 2 && t > -15 && t < 0;
    };
  }

  /** inside the wall, or the hall (no city trees there) */
  static ground(): (x: number, z: number) => boolean {
    return (x, z) => pointInPoly(x, z, STADIUM_RING) || (!!hallPts && pointInPoly(x, z, hallPts));
  }

  constructor() {
    // the pavilion's frame from its footprint: the long side along, the front the side toward the ground
    const a = PAV[0], b = PAV[1], c = PAV[2];
    this.pL = len(sub(b, a)); this.pD = len(sub(c, b));
    this.pO = [PAV.reduce((s, p) => s + p[0], 0) / 4, PAV.reduce((s, p) => s + p[1], 0) / 4];
    let along = unit(sub(b, a)), n: P2 = [-along[1], along[0]];
    if ((OVAL[0] - this.pO[0]) * n[0] + (OVAL[1] - this.pO[1]) * n[1] < 0) n = [-n[0], -n[1]];
    // + along: away from its stair, which is at the end on the left as you look at it from the ground
    const left: P2 = [-n[1], n[0]];                         // (looking along -n: its left)
    if (along[0] * left[0] + along[1] * left[1] > 0) along = [-along[0], -along[1]];
    this.pA = along; this.pN = n;
    const sf = this.pAt(-this.pL / 2 - 0.9, this.pD / 2 + 0.6);
    this.stairFoot = new THREE.Vector3(sf[0], 0, sf[1]);

    this.ground();
    this.gate = this.buildGate(GATE1_S, 1, false);
    this.buildGate(GATE2_S, 2, true);
    this.bsParkFence();
    this.wallRun(P, Q, 'railings', [[SIDE_S - SIDE_W / 2 - 0.5, SIDE_S + SIDE_W / 2 + 0.5]]);
    this.wallRun(Q, R, 'plain', []);
    this.wallRun(R, J, 'murals', []);
    this.office();
    this.forecourt();
    this.acrossTheLane();
    this.sideGate();
    this.pavilion();
    this.roller();
    this.goals();
    this.floodlights();
    this.insideGate();
    if (hallPts) this.hall(hallPts);
    this.washroom();
    this.bulbs();
    if (hallPts) this.hallCorners(hallPts);
    this.plantTrees();

    const m = new THREE.Mesh(this.solid.build(), litMat({ roughness: 0.85, metalness: 0.1 }));
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    const stone = new THREE.Mesh(this.stoneQ.build(), new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: 0.9 }));
    stone.castShadow = stone.receiveShadow = true;
    this.group.add(stone);
    for (const t of makeTrees(this.trees)) this.group.add(t);
    onNightLevel((k) => { for (const g of this.glowMats) g.emissiveIntensity = 0.1 + 0.9 * k; });
  }

  /** a point of the pavilion's frame: `s` along it from its middle, `t` out of its middle toward the ground */
  private pAt(s: number, t: number): P2 {
    return [this.pO[0] + this.pA[0] * s + this.pN[0] * t, this.pO[1] + this.pA[1] * s + this.pN[1] * t];
  }
  /** the depth (t) of the roof terrace's row `row` (0 the front walkway .. STEPS the top), its middle */
  private rowT(row: number): number {
    const front = this.pD / 2 - 0.2 - 0.25;                 // (inside the parapet)
    if (row <= 0) return front - 0.6;
    return front - 1.2 - (row - 0.5) * STEP_D;
  }

  /** a point on the pavilion's roof: `s` metres along it from its middle, `row` 0 the front walkway .. STEPS the top step */
  standAt(s: number, row: number): THREE.Vector3 {
    const r = Math.max(0, Math.min(STEPS, Math.round(row)));
    const [x, z] = this.pAt(s, this.rowT(r));
    return new THREE.Vector3(x, T_Y + r * STEP_H, z);
  }
  /** the way the pavilion faces (its heading: the facing that looks into the ground) */
  get standFacing(): number { return Math.atan2(-this.pN[0], -this.pN[1]); }
  /** in front of the pavilion, on the ground, `out` metres out from its front */
  standFront(s: number, out: number): THREE.Vector3 {
    const [x, z] = this.pAt(s, this.pD / 2 + out);
    return new THREE.Vector3(x, 0, z);
  }

  // ---------------- the ground

  private ground(): void {
    // one canvas over the whole compound: bare earth, the grass worn to dirt in patches, a dirt track round it, paths
    const xs = STADIUM_RING.map((p) => p[0]), zs = STADIUM_RING.map((p) => p[1]);
    const x0 = Math.min(...xs) - 2, x1 = Math.max(...xs) + 2, z0 = Math.min(...zs) - 2, z1 = Math.max(...zs) + 2;
    const S = 2048, kx = S / (x1 - x0), kz = S / (z1 - z0);
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d')!;
    const X = (x: number) => (x - x0) * kx, Z = (z: number) => (z - z0) * kz;
    g.fillStyle = '#7f7556'; g.fillRect(0, 0, S, S);
    // the grass: a green disc, its colour wandering
    g.save();
    g.beginPath(); g.ellipse(X(OVAL[0]), Z(OVAL[1]), (OVAL_R + 16) * kx, (OVAL_R + 16) * kz, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#4f7a34'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      const a = rnd(i * 1.37) * Math.PI * 2, r = Math.sqrt(rnd(i * 2.11)) * (OVAL_R + 16);
      const x = X(OVAL[0] + Math.cos(a) * r), z = Z(OVAL[1] + Math.sin(a) * r), s = (4 + rnd(i * 3.7) * 10) * kx;
      g.fillStyle = ['rgba(98,140,60,0.35)', 'rgba(60,98,38,0.35)', 'rgba(120,130,70,0.3)', 'rgba(80,118,44,0.35)'][i % 4];
      g.beginPath(); g.ellipse(x, z, s, s * (0.5 + rnd(i) * 0.5), rnd(i * 5.3) * 3, 0, Math.PI * 2); g.fill();
    }
    // worn patches of dirt
    for (let i = 0; i < 60; i++) {
      const a = rnd(i * 4.9 + 1) * Math.PI * 2, r = Math.sqrt(rnd(i * 6.3 + 2)) * OVAL_R;
      const x = X(OVAL[0] + Math.cos(a) * r), z = Z(OVAL[1] + Math.sin(a) * r), s = (3 + rnd(i * 7.7) * 9) * kx;
      const grd = g.createRadialGradient(x, z, 0, x, z, s);
      grd.addColorStop(0, 'rgba(160,138,102,0.85)'); grd.addColorStop(0.6, 'rgba(150,130,96,0.5)'); grd.addColorStop(1, 'rgba(150,130,96,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(x, z, s, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // the dirt track round the grass (broken, uneven) and the paths across it
    g.strokeStyle = 'rgba(150,130,96,0.55)'; g.lineCap = 'round';
    for (let i = 0; i < 48; i++) {
      if (rnd(i * 2.9) < 0.18) continue;
      const a0 = i / 48 * Math.PI * 2, a1 = (i + 1) / 48 * Math.PI * 2, r = OVAL_R + 1.5 + (rnd(i) - 0.5) * 2;
      g.lineWidth = (1.4 + rnd(i * 1.3) * 1.2) * kx;
      g.beginPath(); g.moveTo(X(OVAL[0] + Math.cos(a0) * r), Z(OVAL[1] + Math.sin(a0) * r)); g.lineTo(X(OVAL[0] + Math.cos(a1) * r), Z(OVAL[1] + Math.sin(a1) * r)); g.stroke();
    }
    const pf = this.standFront(0, 2), gm = F(96, 20);
    for (const [a, b, w] of [[gm, [OVAL[0], OVAL[1]], 2.4], [[pf.x, pf.z], [OVAL[0], OVAL[1]], 1.8], [gm, [pf.x, pf.z], 2.0]] as [P2, P2, number][]) {
      g.lineWidth = w * 0.6 * kx; g.strokeStyle = 'rgba(150,130,96,0.5)';
      g.beginPath(); g.moveTo(X(a[0]), Z(a[1]));
      g.quadraticCurveTo(X((a[0] + b[0]) / 2 + 6), Z((a[1] + b[1]) / 2 - 4), X(b[0]), Z(b[1])); g.stroke();
    }
    // the pitch: a dusty strip, its creases
    const [ax, az] = this.pA, ang = Math.atan2(az * kz, ax * kx);
    g.save(); g.translate(X(OVAL[0]), Z(OVAL[1])); g.rotate(ang);
    g.fillStyle = '#b9a47a'; g.fillRect(-11 * kx, -1.6 * kx, 22 * kx, 3.2 * kx);
    g.fillStyle = 'rgba(240,236,224,0.8)'; for (const e of [-8.8, 8.8]) g.fillRect(e * kx - 1, -1.8 * kx, 3, 3.6 * kx);
    g.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const shape = new THREE.Shape(STADIUM_RING.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, 0.04, 0);
    const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - x0) / (x1 - x0), 1 - (pos.getZ(i) - z0) / (z1 - z0));
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    mesh.receiveShadow = true;
    this.group.add(mesh);
    // stumps at both ends of the pitch
    for (const e of [-10.06, 10.06]) for (const w of [-0.11, 0, 0.11]) this.solid.cyl(OVAL[0] + ax * e - az * w, 0, OVAL[1] + az * e + ax * w, 0.018, 0.71, '#e9dcc0', 5);
  }

  // ---------------- the walls

  /** a ring of four corners: a box `w` along (dx, dz) and `d` across it, about (x, z) */
  private rect(x: number, z: number, w: number, d: number, dx: number, dz: number): P2[] {
    const l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, nx = -uz, nz = ux;
    return [[x - ux * w / 2 - nx * d / 2, z - uz * w / 2 - nz * d / 2], [x + ux * w / 2 - nx * d / 2, z + uz * w / 2 - nz * d / 2],
      [x + ux * w / 2 + nx * d / 2, z + uz * w / 2 + nz * d / 2], [x - ux * w / 2 + nx * d / 2, z - uz * w / 2 + nz * d / 2]];
  }

  private wallRun(a: P2, b: P2, kind: 'murals' | 'railings' | 'plain', gaps: [number, number][]): void {
    const d = sub(b, a), L = len(d), [ux, uz] = unit(d);
    const pieces: [number, number][] = [];
    let s0 = 0;
    for (const [g0, g1] of gaps.filter(([g0]) => g0 >= 0).sort((p, q) => p[0] - q[0])) { pieces.push([s0, g0]); s0 = g1; }
    pieces.push([s0, L]);
    const ry = yaw(ux, uz);
    for (const [p0, p1] of pieces) {
      const pl = p1 - p0;
      if (pl < 0.2) continue;
      const cx = a[0] + ux * (p0 + pl / 2), cz = a[1] + uz * (p0 + pl / 2);
      const low = kind === 'plain' ? 2.6 : kind === 'murals' ? 1.6 : 1.3;
      this.solid.box(cx, low / 2, cz, pl, low, 0.3, kind === 'railings' ? '#d8c9a3' : '#e4dccb', ry);
      this.solid.box(cx, low + 0.05, cz, pl, 0.1, 0.36, '#9b9184', ry);
      if (kind === 'murals') this.mural(cx, cz, pl, ry, ux, uz);
      if (kind !== 'plain') {
        // black railings over the wall: bars every 0.14 m, top rail, posts
        const top = low + 1.2;
        this.solid.box(cx, low + 0.25, cz, pl, 0.05, 0.05, '#1b1c1e', ry).box(cx, top, cz, pl, 0.05, 0.05, '#1b1c1e', ry);
        for (let s = p0 + 0.07; s < p1; s += 0.14) this.solid.box(a[0] + ux * s, low + 0.6, a[1] + uz * s, 0.025, 1.2, 0.025, '#1b1c1e', ry);
        for (let s = p0 + 2.5; s < p1; s += 3) this.solid.box(a[0] + ux * s, low + 0.65, a[1] + uz * s, 0.08, 1.3, 0.08, '#1b1c1e', ry);
      }
      const h = kind === 'plain' ? 2.6 : low + 1.2;
      this.walls.push({ ring: this.rect(cx, cz, pl, 0.4, ux, uz), h, base: 0, camH: kind === 'plain' ? h : low, thin: false, bullet: true });
    }
  }

  private muralTex: THREE.CanvasTexture | null = null;
  /** the lane wall's paintings: sky and hills, trees, flowers, a slogan panel now and then (made up) */
  private mural(cx: number, cz: number, L: number, ry: number, ux: number, uz: number): void {
    if (!this.muralTex) {
      const c = document.createElement('canvas'); c.width = 2048; c.height = 160;
      const g = c.getContext('2d')!;
      const sky = g.createLinearGradient(0, 0, 0, 160); sky.addColorStop(0, '#5fa8d8'); sky.addColorStop(1, '#bfe2f2');
      g.fillStyle = sky; g.fillRect(0, 0, 2048, 160);
      g.fillStyle = '#6aa84f';
      for (let x = 0; x < 2048; x += 4) { const h = 50 + 22 * Math.sin(x * 0.006) + 12 * Math.sin(x * 0.021); g.fillRect(x, 160 - h, 4, h); }
      for (let i = 0; i < 14; i++) {
        const x = 70 + i * 145 + rnd(i) * 40;
        g.fillStyle = '#6b4a2b'; g.fillRect(x - 5, 70, 10, 70);
        g.fillStyle = ['#2f7d32', '#3f8f3a', '#2b6e2e'][i % 3];
        g.beginPath(); g.arc(x, 60, 34, 0, Math.PI * 2); g.arc(x - 22, 78, 24, 0, Math.PI * 2); g.arc(x + 22, 78, 24, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 120; i++) { g.fillStyle = ['#e63946', '#ffd166', '#f8f9fa', '#ef476f'][i % 4]; g.beginPath(); g.arc(rnd(i * 3.3) * 2048, 140 + rnd(i * 1.7) * 16, 3.5, 0, Math.PI * 2); g.fill(); }
      const face = "'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',Arial,sans-serif";
      for (const [x, text] of [[520, 'स्वच्छ कानपुर, सुंदर कानपुर'], [1500, 'खेलो कानपुर, बढ़ो कानपुर']] as [number, string][]) {
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(x - 230, 30, 460, 70);
        g.font = `bold 44px ${face}`; g.fillStyle = '#c0392b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, 66);
      }
      this.muralTex = new THREE.CanvasTexture(c);
      this.muralTex.colorSpace = THREE.SRGBColorSpace;
      this.muralTex.wrapS = THREE.RepeatWrapping;
      this.muralTex.anisotropy = 8;
    }
    for (const side of [-1, 1]) {
      const t = this.muralTex.clone(); t.needsUpdate = true; t.repeat.set(L / 20, 1);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
      p.position.set(cx - uz * 0.16 * side, 0.82, cz + ux * 0.16 * side);
      p.rotation.y = ry + (side > 0 ? 0 : Math.PI);
      p.receiveShadow = true;
      this.group.add(p);
    }
  }

  // ---------------- BS Park Lane's side: the fence, the two gates, the gate office, the forecourt (the user's photos)

  /**
   * Gate `n`, `gs` m from j along the fence, set RECESS m in from its line: two square grey posts, two leaves of
   * blue-grey spear bars with yellow V struts (Gate 1's shut, for the story to knock down; Gate 2's standing open),
   * the brown "GATE n" board on a post
   */
  private buildGate(gs: number, n: number, open: boolean): StadiumGate {
    const ux = -FU[0], uz = -FU[1];                          // across it: toward j
    const nx = FN[0], nz = FN[1];                            // into the ground
    const mid = F(gs, RECESS), ry = yaw(ux, uz), W = GATE_W;
    for (const e of [-1, 1]) {
      const px = mid[0] + ux * e * W / 2, pz = mid[1] + uz * e * W / 2;
      this.solid.box(px, 1.3, pz, 0.3, 2.6, 0.3, '#4c535d', ry).box(px, 2.66, pz, 0.38, 0.12, 0.38, '#353a42', ry);
    }
    // the board, on a post at one side (Gate 1's on the left as you come in, Gate 2's on the right)
    const e0 = n === 1 ? -1 : 1;
    const bx = mid[0] + ux * e0 * (W / 2 + 0.05) - nx * 0.05, bz = mid[1] + uz * e0 * (W / 2 + 0.05) - nz * 0.05;
    this.solid.box(bx, 3.0, bz, 0.06, 0.7, 0.06, '#2c2f33', ry).box(bx, 3.35, bz, 0.62, 0.5, 0.04, '#3a2416', ry);
    const tex = banner(256, 206, '#4a2a1a', '#b8954e', [{ text: 'GATE', size: 44, color: '#e6d3a3', y: 50 }, { text: String(n), size: 112, color: '#e6d3a3', y: 136 }]);
    const bp = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.46), bannerMat(tex, 0.25));
    bp.material.side = THREE.FrontSide;
    bp.position.set(bx - nx * 0.03, 3.35, bz - nz * 0.03); bp.rotation.y = Math.atan2(-nx, -nz);
    this.group.add(bp);
    // the leaves, each hinged on its post
    const leaves: THREE.Object3D[] = [], rings: P2[][] = [];
    const leafW = W / 2 - 0.1, H = RAIL_TOP - 0.1;
    for (const e of [-1, 1]) {
      const g = new Geo();
      const span = -e;                                         // from the hinge toward the middle
      const cx = span * leafW / 2;
      g.box(cx, 0.08, 0, leafW, 0.08, 0.06, '#56677d').box(cx, H - 0.12, 0, leafW, 0.06, 0.06, '#56677d').box(cx, 0.5, 0, leafW, 0.05, 0.05, '#56677d');
      g.box(span * 0.1, H / 2, 0, 0.08, H, 0.08, '#56677d').box(span * leafW, H / 2, 0, 0.08, H, 0.08, '#56677d');
      for (let s = 0.2; s < leafW; s += 0.12) {
        g.box(span * s, H / 2, 0, 0.022, H, 0.022, '#5f7189');
        g.add(new THREE.ConeGeometry(0.03, 0.13, 4), '#2b2f36', new THREE.Matrix4().makeTranslation(span * s, H + 0.06, 0));
      }
      g.box(cx, 0.3, 0, leafW, 0.42, 0.01, '#7d8a98');              // (the mesh low down)
      // two yellow V's, their feet at the bottom
      for (const k of [0, 1]) {
        const s0 = 0.15 + k * leafW / 2, s1 = s0 + leafW / 2 - 0.1, foot = new THREE.Vector3(span * (s0 + s1) / 2, 0.16, 0.05);
        g.rod(foot, new THREE.Vector3(span * s0, H - 0.16, 0.05), 0.04, '#e3a92b', 6).rod(foot, new THREE.Vector3(span * s1, H - 0.16, 0.05), 0.04, '#e3a92b', 6);
      }
      const mesh = new THREE.Mesh(g.build(), litMat({ roughness: 0.55, metalness: 0.5 }));
      mesh.castShadow = true;
      const hinge = new THREE.Group();
      hinge.position.set(mid[0] + ux * e * W / 2, 0, mid[1] + uz * e * W / 2);
      hinge.rotation.y = ry;
      if (open) {
        // swung in: whichever way takes its free end into the ground
        const a = ry + 1.35, b = ry - 1.35, inA = (Math.cos(a) * nx - Math.sin(a) * nz) * span, inB = (Math.cos(b) * nx - Math.sin(b) * nz) * span;
        hinge.rotation.y = (inA > inB ? a : b) + (e > 0 ? 0.12 : -0.2);
      }
      hinge.add(mesh);
      this.group.add(hinge);
      leaves.push(hinge);
      if (!open) {
        const lcx = mid[0] + ux * e * (W / 4), lcz = mid[1] + uz * e * (W / 4);
        const ring = this.rect(lcx, lcz, W / 2, 0.3, ux, uz);
        this.walls.push({ ring, h: 2.6, base: 0, camH: 0, thin: true });
        rings.push(ring);
      }
    }
    return { mid: new THREE.Vector3(mid[0], 0, mid[1]), inward: new THREE.Vector3(nx, 0, nz), along: new THREE.Vector3(ux, 0, uz), leaves, rings };
  }

  /**
   * The fence along BS Park Lane: a plinth faced in strips of stone, blue-grey spear railings over it, yellow struts in
   * a zigzag along their face; at each gate it curves in to the posts round a planter
   */
  private bsParkFence(): void {
    const L = len(sub(P, J)), W = GATE_W, R = RECESS, K = 7;
    // a quarter round from the fence's line into a post: `side` -1 before the gate (toward j), +1 after it
    const curve = (gs: number, side: number, outward: boolean): P2[] => {
      const cs = gs + side * (W / 2 + R), pts: P2[] = [];
      for (let k = 0; k <= K; k++) {
        const th = (outward ? K - k : k) / K * Math.PI / 2;
        pts.push(F(cs - side * Math.sin(th) * R, R - Math.cos(th) * R));
      }
      return pts;
    };
    const gates = [GATE1_S, GATE2_S];
    let run: P2[] = [F(0, 0)];
    for (const gs of gates) {
      run.push(...curve(gs, -1, false));
      this.fencePath(run);
      run = curve(gs, 1, true);
      // the planters in the curves: shrubs, a frangipani; a big tree by Gate 2, its trunk bound in rope
      for (const side of [-1, 1]) {
        const cs = gs + side * (W / 2 + R);
        for (let k = 0; k < 6; k++) {
          const a = rnd(gs + k * 3.1 + side) * Math.PI / 2, r = 0.5 + rnd(k * 1.7 + gs) * (R - 1.1);
          const [x, z] = F(cs - side * Math.sin(a) * r * 0.9, R - Math.cos(a) * r * 0.9 + 0.2);
          this.solid.sphere(x, 0.45 + rnd(k + gs) * 0.25, z, 0.42 + rnd(k * 2.3) * 0.25, ['#3f7a35', '#4d8a3c', '#2f6a2c', '#5a8f3f'][k % 4], 1, 0.8, 1);
        }
        if (gs === GATE1_S && side < 0) continue;                       // (the emblem's planter)
        const [tx, tz] = F(cs - side * 1.1, R - 1.0);
        this.trees.push([tx, tz, rnd(gs * 0.7 + side), gs === GATE2_S && side > 0 ? TREE.neem : TREE.small]);
        this.walls.push({ ring: this.rect(tx, tz, 0.5, 0.5, 1, 0), h: 3, base: 0, camH: 0, thin: false, bullet: true });
        if (gs === GATE2_S && side > 0) for (let y = 0.6; y < 2.6; y += 0.16) this.solid.cyl(tx, y, tz, 0.36, 0.035, '#d9d4c4', 12);
      }
    }
    run.push(F(L, 0));
    this.fencePath(run);
    // the shrubs along the inside of the fence, where nothing stands
    for (let s = 1.5; s < L - 1; s += 1.5 + rnd(s) * 0.8) {
      if (gates.some((g) => Math.abs(s - g) < W / 2 + R + 0.5)) continue;
      if (s > 17 && s < 30) continue;                                       // (the gate office)
      if (s > 31 && s < 44) continue;                                       // (the motorcycles)
      const [x, z] = F(s, 0.75 + rnd(s * 1.3) * 0.4);
      this.solid.sphere(x, 0.5 + rnd(s * 2.1) * 0.3, z, 0.45 + rnd(s * 3.3) * 0.3, ['#3f7a35', '#4d8a3c', '#2f6a2c', '#5a8f3f', '#6b8f3a'][Math.floor(s) % 5], 1, 0.85, 1);
    }
    // a red fire main up out of the ground and in over the plinth, past Gate 2
    const s0 = GATE2_S + W / 2 + R + 4.5;
    this.solid.rod(new THREE.Vector3(...xz0(F(s0, -0.35))), new THREE.Vector3(...xz(F(s0, -0.35), 1.05)), 0.07, '#b3262a', 8)
      .rod(new THREE.Vector3(...xz(F(s0, -0.35), 1.05)), new THREE.Vector3(...xz(F(s0 + 0.2, 0.8), 1.05)), 0.07, '#b3262a', 8)
      .rod(new THREE.Vector3(...xz(F(s0 + 0.2, 0.8), 1.05)), new THREE.Vector3(...xz0(F(s0 + 0.2, 0.8))), 0.07, '#b3262a', 8);
    this.solid.box(...xz(F(s0 - 1.4, -0.4), 0.06), 2.4, 0.1, 0.3, '#b3262a', yaw(FU[0], FU[1]));
    // the emblem by Gate 1, on its post in the planter on the junction's side (the right, coming in)
    const [ex, ez] = F(GATE1_S - W / 2 - 1.9, 1.5);
    this.solid.box(ex, 0.9, ez, 0.08, 1.8, 0.08, '#1d1f22', yaw(FU[0], FU[1]));
    const em = emblemTex();
    for (const back of [false, true]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.3), new THREE.MeshStandardMaterial({ map: em, alphaTest: 0.5, roughness: 0.6 }));
      p.position.set(ex - FN[0] * (back ? -0.05 : 0.05), 1.95, ez - FN[1] * (back ? -0.05 : 0.05));
      p.rotation.y = back ? Math.atan2(FN[0], FN[1]) : Math.atan2(-FN[0], -FN[1]);
      this.group.add(p);
    }
  }

  /** a run of the fence through `pts` */
  private fencePath(pts: P2[]): void {
    const BAR = '#5f7189', RAIL = '#56677d', TIP = '#2b2f36', YEL = '#e3a92b';
    // where along the run (m) each corner is, and a point `d` m along it (with the way it goes there)
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + len(sub(pts[i], pts[i - 1])));
    const total = acc[acc.length - 1];
    if (total < 0.2) return;
    const at = (d: number): [number, number, number, number] => {
      let i = 1;
      while (i < pts.length - 1 && acc[i] < d) i++;
      const a = pts[i - 1], b = pts[i], l = acc[i] - acc[i - 1] || 1, k = (d - acc[i - 1]) / l;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
    };
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = acc[i] - acc[i - 1];
      if (l < 0.01) continue;
      const [ux, uz] = unit(sub(b, a)), ry = yaw(ux, uz), lx = uz * 0.17, lz = -ux * 0.17;
      const u0 = acc[i - 1] / 1.8, u1 = acc[i] / 1.8;
      // the plinth's two faces (stone), its granite cap
      this.stoneQ.wall(a[0] + lx, a[1] + lz, b[0] + lx, b[1] + lz, 0, PLINTH, [u0, 0, u1, 1]);
      this.stoneQ.wall(b[0] - lx, b[1] - lz, a[0] - lx, a[1] - lz, 0, PLINTH, [u1, 0, u0, 1]);
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      this.solid.box(mx, PLINTH + 0.03, mz, l + 0.05, 0.06, 0.42, '#77736e', ry);
      // the rails
      this.solid.box(mx, PLINTH + 0.14, mz, l, 0.045, 0.045, RAIL, ry).box(mx, RAIL_TOP - 0.14, mz, l, 0.045, 0.045, RAIL, ry);
      this.walls.push({ ring: this.rect(mx, mz, l + 0.1, 0.42, ux, uz), h: RAIL_TOP, base: 0, camH: PLINTH, thin: false, bullet: true });
    }
    // the bars and their spear tips, the posts (taller, a knob), all along
    for (let d = 0.06; d < total; d += 0.125) {
      const [x, z] = at(d);
      this.solid.box(x, (PLINTH + RAIL_TOP) / 2, z, 0.022, RAIL_TOP - PLINTH, 0.022, BAR);
      this.solid.add(TIP_CONE, TIP, new THREE.Matrix4().makeTranslation(x, RAIL_TOP + 0.06, z));
    }
    for (let d = 0.1; d < total; d += 2.5) {
      const [x, z, ux, uz] = at(d);
      this.solid.box(x, (PLINTH + RAIL_TOP + 0.15) / 2, z, 0.07, RAIL_TOP + 0.15 - PLINTH, 0.07, RAIL, yaw(ux, uz));
      this.solid.sphere(x, RAIL_TOP + 0.2, z, 0.06, TIP);
      this.solid.add(TIP_CONE, TIP, new THREE.Matrix4().makeScale(1.5, 1.5, 1.5).setPosition(x, RAIL_TOP + 0.3, z));
    }
    // the yellow zigzag on the lane's side of the bars: feet on the plinth, heads at the top rail
    const step = 0.85, n = Math.max(2, Math.round(total / step)), dd = total / n;
    let prev: THREE.Vector3 | null = null;
    for (let k = 0; k <= n; k++) {
      const [x, z, ux, uz] = at(Math.min(total - 0.01, k * dd));
      let ox = uz, oz = -ux;                                         // (its left: turned to face the lane)
      if (ox * FN[0] + oz * FN[1] > 0) { ox = -ox; oz = -oz; }
      const p = new THREE.Vector3(x + ox * 0.06, k % 2 ? PLINTH + 0.1 : RAIL_TOP - 0.12, z + oz * 0.06);
      if (prev) this.solid.rod(prev, p, 0.035, YEL, 5);
      prev = p;
    }
  }

  /**
   * The gate office by Gate 1, just inside the fence: a grey concrete block with a flat roof, its sloping tin hood, a
   * blue water tank on the roof, the gold board along its top with the city's name, a blue notice board
   */
  private office(): void {
    const s0 = 18.5, s1 = 28.5, t0 = 1.7, t1 = 6.2, H = 3.3;
    const ry = yaw(FU[0], FU[1]), [cx, cz] = F((s0 + s1) / 2, (t0 + t1) / 2);
    this.solid.box(cx, H / 2, cz, s1 - s0, H, t1 - t0, '#8b8f93', ry);
    this.solid.box(cx, H + 0.08, cz, s1 - s0 + 0.5, 0.16, t1 - t0 + 0.5, '#7b7f83', ry);
    this.walls.push({ ring: this.rect(cx, cz, s1 - s0, t1 - t0, FU[0], FU[1]), h: H, base: 0, camH: H, thin: false, bullet: true });
    this.cover.push(F(s1 + 1.2, (t0 + t1) / 2));
    // the hood over its far end, sloping down toward the fence
    const [hx, hz] = F(s1 - 2.2, t0 - 0.55);
    this.solid.add(new THREE.BoxGeometry(4.2, 0.05, 1.3).rotateX(-0.28), '#9aa0a6', new THREE.Matrix4().makeRotationY(ry).setPosition(hx, 2.55, hz));
    // a door, a window
    const [dx, dz] = F(s0 + 2.0, t0 - 0.02), [wx, wz] = F(s0 + 6.0, t0 - 0.02);
    this.solid.box(dx, 1.05, dz, 1.0, 2.1, 0.04, '#3d4652', ry).box(wx, 1.5, wz, 1.6, 1.0, 0.04, '#2a3138', ry);
    // the water tank
    const [tx, tz] = F(s0 + 2.2, t1 - 1.5);
    this.solid.cyl(tx, H + 0.16, tz, 0.62, 1.1, '#1f4f9c', 16).cyl(tx, H + 1.26, tz, 0.3, 0.08, '#1a4386', 12);
    // the gold board: the emblem and the city's name
    const c = document.createElement('canvas'); c.width = 1024; c.height = 200;
    const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 0, 200); gr.addColorStop(0, '#d8a94a'); gr.addColorStop(0.5, '#c8963a'); gr.addColorStop(1, '#a87a28');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 200);
    g.strokeStyle = '#7a5418'; g.lineWidth = 8; g.strokeRect(4, 4, 1016, 192);
    g.drawImage(emblemTex().image as HTMLCanvasElement, 30, 14, 132, 172);
    g.font = "bold 104px 'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',Arial,sans-serif";
    g.fillStyle = '#4a1a0a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('कानपुर नगर निगम', 590, 108, 800);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 0.98), bannerMat(t, 0.3));
    board.material.side = THREE.FrontSide;
    const [bx, bz] = F(s0 + 3.0, t0 - 0.06);
    board.position.set(bx, H - 0.62, bz); board.rotation.y = Math.atan2(-FN[0], -FN[1]);
    this.group.add(board);
    const nt = banner(256, 170, '#1c3f94', '#e8e8e8', [{ text: 'सूचना', size: 40, color: '#ffffff', y: 40 }, { text: 'खेल परिसर', size: 30, color: '#ffffff', y: 90 }, { text: 'प्रातः 6 – रात्रि 9', size: 26, color: '#ffffff', y: 136 }]);
    const nb = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.56), bannerMat(nt, 0.2));
    nb.material.side = THREE.FrontSide;
    const [nx, nz] = F(s0 + 6.6, t0 - 0.06);
    nb.position.set(nx, H - 0.55, nz); nb.rotation.y = board.rotation.y;
    this.group.add(nb);
  }

  /**
   * The forecourt between the fence and the hall: paved, cars parked nose in along the hall, feather flags along the
   * fence past Gate 2 (a made-up name: "PSH"), the poles and the transformer on the lane's strip outside
   */
  private forecourt(): void {
    const ry = yaw(FU[0], FU[1]);
    const [px, pz] = F(48, 7.6);
    this.solid.box(px, 0.03, pz, 95, 0.06, 13.4, '#9c978e', ry);
    for (const gs of [GATE1_S, GATE2_S]) { const [ax, az] = F(gs, RECESS / 2); this.solid.box(ax, 0.03, az, GATE_W + 2 * RECESS - 0.4, 0.06, RECESS + 0.2, '#a9a59d', ry); }
    // speed breakers at the gates (yellow and black)
    for (const gs of [GATE1_S, GATE2_S]) for (let k = 0; k < 8; k++) {
      const [x, z] = F(gs - GATE_W / 2 + 0.4 + k * (GATE_W - 0.8) / 7, RECESS + 1.0);
      this.solid.box(x, 0.07, z, (GATE_W - 0.8) / 8, 0.08, 0.5, k % 2 ? '#1d1d1d' : '#e0b52a', ry);
    }
    // the cars, nose in to the hall
    const KINDS = [{ name: 'swift', len: 3.9, hw: 0.9 }, { name: 'bolero', len: 4.0, hw: 0.95 }, { name: 'maruti', len: 3.4, hw: 0.75 }, { name: 'ambassador', len: 4.3, hw: 0.95 }];
    const cars = new Map<string, THREE.Matrix4[]>();
    const head = Math.atan2(FN[0], FN[1]);
    let i = 0;
    for (let s = 33; s < 72; s += 2.9) {
      i++;
      if (rnd(i * 4.1) < 0.3) continue;
      const K = KINDS[Math.floor(rnd(i * 2.7) * 3.4) % 4], t = 14.6 - K.len / 2 - 0.4;
      const [x, z] = F(s, t);
      let l = cars.get(K.name);
      if (!l) cars.set(K.name, (l = []));
      l.push(new THREE.Matrix4().makeRotationY(head + (rnd(i) - 0.5) * 0.08).setPosition(x, 0, z));
      this.walls.push({ ring: this.rect(x, z, K.len, K.hw * 2, FN[0], FN[1]), h: 1.5, base: 0, camH: 0, thin: false, bullet: true });
      if (i % 2) this.cover.push(F(s, t - K.len / 2 - 0.8));
    }
    for (const [k, m] of cars) void parkedKind(this.group, k, m);
    // feather flags on the lane's strip, past Gate 2
    const flags = [flagTex('#c8283a'), flagTex('#e0622a'), flagTex('#3e8a3a')];
    let f = 0;
    for (let s = GATE2_S + GATE_W / 2 + RECESS + 3; s < 118; s += 5.5 + rnd(s) * 2, f++) {
      const [x, z] = F(s, -0.75);
      this.solid.cyl(x, 0, z, 0.03, 4.1, '#8d9196', 6);
      for (const back of [false, true]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.7), new THREE.MeshStandardMaterial({ map: flags[f % 3], alphaTest: 0.5, roughness: 0.8, side: THREE.FrontSide }));
        const fx = (FU[0] - FN[0]) * 0.7071 * 0.33, fz = (FU[1] - FN[1]) * 0.7071 * 0.33;
        p.position.set(x + fx, 2.7, z + fz);
        p.rotation.y = Math.atan2(-FN[0] - FU[0], -FN[1] - FU[1]) + (back ? Math.PI : 0);   // (half turned down the lane)
        this.group.add(p);
      }
    }
    // poles on the strip outside the fence (wooden and concrete, leaning a little), a transformer on two of them
    const poles: [number, number][] = [];
    for (let s = 6; s < 125; s += 27 + rnd(s) * 6) {
      const near = [GATE1_S, GATE2_S].find((g) => Math.abs(s - g) < GATE_W / 2 + RECESS + 1);
      if (near !== undefined) s = near + GATE_W / 2 + RECESS + 1.5;
      const [x, z] = F(s, -0.75);
      const wood = rnd(s * 1.9) < 0.5, lean = (rnd(s) - 0.5) * 0.06;
      this.solid.rod(new THREE.Vector3(x, 0, z), new THREE.Vector3(x + lean, 9, z + lean * 0.5), wood ? 0.11 : 0.13, wood ? '#7a6a52' : '#a4a29b', 6);
      this.solid.box(x + lean, 8.5, z + lean * 0.5, 1.6, 0.1, 0.1, '#5a5d60', yaw(FN[0], FN[1]));
      this.walls.push({ ring: this.rect(x, z, 0.3, 0.3, 1, 0), h: 9, base: 0, camH: 0, thin: false, bullet: true });
      poles.push([x, z]);
    }
    if (poles.length > 2) {
      // the transformer: between two posts by the second pole, its box, its fuses, a cage of cables
      const [x, z] = poles[1];
      const [ax, az] = [x + FU[0] * 1.6, z + FU[1] * 1.6];
      this.solid.rod(new THREE.Vector3(ax, 0, az), new THREE.Vector3(ax, 8, az), 0.12, '#a4a29b', 6);
      const [mx, mz] = [x + FU[0] * 0.8, z + FU[1] * 0.8];
      this.solid.box(mx, 3.4, mz, 1.6, 0.12, 0.7, '#5a5d60', ry).box(mx, 4.3, mz, 1.0, 1.4, 0.8, '#8c9196', ry);
      for (const k of [-0.3, 0, 0.3]) this.solid.cyl(mx + FU[0] * k, 5.0, mz + FU[1] * k, 0.06, 0.5, '#c9c4b5', 6);
      for (const k of [-0.35, 0.35]) this.solid.rod(new THREE.Vector3(mx + FU[0] * k, 4.0, mz + FU[1] * k), new THREE.Vector3(mx + FU[0] * k * 1.4, 0.4, mz + FU[1] * k * 1.4), 0.05, '#2a2a2a', 5);
    }
    // the wires from pole to pole
    for (let k = 1; k < poles.length; k++) for (const o of [-0.6, 0, 0.6]) {
      const a = poles[k - 1], b = poles[k], N = 8;
      let prev: THREE.Vector3 | null = null;
      for (let j = 0; j <= N; j++) {
        const u = j / N, sag = Math.sin(Math.PI * u) * 0.55;
        const p = new THREE.Vector3(a[0] + (b[0] - a[0]) * u - FN[0] * o, 8.55 - sag, a[1] + (b[1] - a[1]) * u - FN[1] * o);
        if (prev) this.solid.rod(prev, p, 0.012, '#1b1b1b', 3);
        prev = p;
      }
    }
  }

  /**
   * Across BS Park Lane from the stadium: the dirt footpath's compound walls (a cream wall with black railings on it
   * from the junction, then a plain white one, its panels between pillars, a school's admission poster and a painted
   * astrologer's ad on it: made-up names), big neem and avenue trees along the kerb
   */
  private acrossTheLane(): void {
    const ry = yaw(FU[0], FU[1]), L = len(sub(P, J));
    const W = (s: number, t: number) => F(s, -t);                          // (t: out from the fence, across the lane)
    const OUT = 5.5 + 7.6;                                                  // (the fence 5.5 m from the lane's middle)
    const pieces: [number, number, 'rail' | 'white'][] = [[8, 66, 'rail'], [66, L - 6, 'white']];
    for (const [a, b, kind] of pieces) {
      const [cx, cz] = W((a + b) / 2, OUT), l = b - a;
      if (kind === 'rail') {
        this.solid.box(cx, 0.8, cz, l, 1.6, 0.28, '#e3d6aa', ry).box(cx, 1.63, cz, l + 0.04, 0.06, 0.34, '#cbbd93', ry);
        for (let s = a + 0.07; s < b; s += 0.13) { const [x, z] = W(s, OUT); this.solid.box(x, 2.15, z, 0.02, 1.0, 0.02, '#1b1c1e', ry); }
        this.solid.box(cx, 2.62, cz, l, 0.04, 0.04, '#1b1c1e', ry).box(cx, 1.75, cz, l, 0.04, 0.04, '#1b1c1e', ry);
        for (let s = a + 2; s < b; s += 3) { const [x, z] = W(s, OUT); this.solid.box(x, 1.4, z, 0.36, 2.8, 0.36, '#d9cba0', ry); }
        this.walls.push({ ring: this.rect(cx, cz, l, 0.4, FU[0], FU[1]), h: 2.65, base: 0, camH: 1.6, thin: false, bullet: true });
      } else {
        this.solid.box(cx, 1.3, cz, l, 2.6, 0.24, '#e9e7e0', ry);
        for (let s = a; s <= b; s += 3.2) { const [x, z] = W(s, OUT - 0.1); this.solid.box(x, 1.35, z, 0.3, 2.7, 0.36, '#dcdad2', ry); }
        // the drain along its foot
        const [dx, dz] = W((a + b) / 2, OUT - 0.55);
        this.solid.box(dx, 0.04, dz, l, 0.08, 0.6, '#8f8a80', ry);
        this.walls.push({ ring: this.rect(cx, cz, l, 0.4, FU[0], FU[1]), h: 2.6, base: 0, camH: 2.6, thin: false, bullet: true });
      }
    }
    // the poster and the painted ad, on the lane's side of the white wall
    const face = Math.atan2(FN[0], FN[1]);
    const poster = posterTex();
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 3.1 * 0.84), new THREE.MeshStandardMaterial({ map: poster, roughness: 0.8 }));
    const [qx, qz] = W(96, OUT - 0.14); pm.position.set(qx, 1.45, qz); pm.rotation.y = face;
    this.group.add(pm);
    const ad = banner(512, 256, '#efe3c4', '#c0392b', [{ text: 'पं. रामेश्वर शास्त्री', size: 54, color: '#b0281c', y: 60 }, { text: 'ज्योतिष एवं वास्तु', size: 46, color: '#1a1a1a', y: 132 }, { text: '☎ 98XXX X2433', size: 40, color: '#b0281c', y: 200 }]);
    const am = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({ map: ad, roughness: 0.9 }));
    const [ax, az] = W(70, OUT - 0.14); am.position.set(ax, 1.4, az); am.rotation.y = face;
    this.group.add(am);
    // the school's board on two posts by the kerb
    const sb = banner(512, 300, '#f4f6fb', '#1c3f94', [{ text: 'S.R.M.', size: 64, color: '#1c3f94', y: 60 }, { text: 'MEMORIAL PRIMARY SCHOOL', size: 34, color: '#c0392b', y: 130 }, { text: 'ADMISSION OPEN', size: 40, color: '#1a1a1a', y: 200 }, { text: 'NURSERY TO VIII', size: 30, color: '#1c3f94', y: 254 }]);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.88), bannerMat(sb, 0.2));
    sm.material.side = THREE.FrontSide;
    const [sx, sz] = W(112, 9.6);
    sm.position.set(sx, 2.6, sz); sm.rotation.y = Math.atan2(-FU[0], -FU[1]);           // (facing down the lane, toward j)
    this.group.add(sm);
    for (const e of [-0.6, 0.6]) this.solid.cyl(sx + FN[0] * e, 0, sz + FN[1] * e, 0.04, 2.2, '#8d9196', 6);
    // the trees along the kerb: big, close together, their trunks whitewashed low down
    for (let s = 12, k = 0; s < L - 4; s += 8 + rnd(s * 1.7) * 4, k++) {
      const [x, z] = W(s, 10.6 + rnd(s) * 0.8);
      this.trees.push([x, z, rnd(s * 0.37 + 2), k % 3 === 2 ? TREE.avenue : TREE.neem]);
      this.solid.cyl(x, 0, z, 0.34, 0.9, '#ece9df', 10);
      this.walls.push({ ring: this.rect(x, z, 0.7, 0.7, 1, 0), h: 4, base: 0, camH: 0, thin: false, bullet: true });
    }
  }

  // ---------------- the side gate on Parasuram Vatika Lane (the video's: green sheets, sports figures; closed)

  private sideGate(): void {
    const [ux, uz] = unit(sub(Q, P));
    const mid: P2 = [P[0] + ux * SIDE_S, P[1] + uz * SIDE_S];
    let nx = -uz, nz = ux;
    if ((OVAL[0] - mid[0]) * nx + (OVAL[1] - mid[1]) * nz < 0) { nx = -nx; nz = -nz; }
    const ry = yaw(ux, uz);
    // the pillars: clad in patterned tiles (a canvas of small squares), a cap
    const tile = document.createElement('canvas'); tile.width = 128; tile.height = 256;
    const tg = tile.getContext('2d')!;
    tg.fillStyle = '#e6e1d6'; tg.fillRect(0, 0, 128, 256);
    for (let y = 0; y < 256; y += 16) for (let x = 0; x < 128; x += 16) {
      const k = rnd(x * 0.31 + y * 1.7);
      tg.fillStyle = k < 0.35 ? '#5c5a57' : k < 0.6 ? '#8f8a82' : k < 0.8 ? '#bdb6aa' : '#efebe3';
      tg.fillRect(x + 2, y + 2, 12, 12);
      if (k > 0.7) { tg.fillStyle = '#2f2e2c'; tg.fillRect(x + 6, y + 6, 4, 4); }
    }
    const tTex = new THREE.CanvasTexture(tile); tTex.colorSpace = THREE.SRGBColorSpace;
    const tMat = new THREE.MeshStandardMaterial({ map: tTex, roughness: 0.5 });
    for (const e of [-1, 1]) {
      const px = mid[0] + ux * e * (SIDE_W / 2 + 0.3), pz = mid[1] + uz * e * (SIDE_W / 2 + 0.3);
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.0, 0.6), tMat);
      pil.position.set(px, 1.5, pz); pil.rotation.y = ry; pil.castShadow = true;
      this.group.add(pil);
      this.solid.box(px, 3.06, pz, 0.7, 0.12, 0.7, '#d9d3c6', ry);
      this.walls.push({ ring: this.rect(px, pz, 0.6, 0.6, ux, uz), h: 3, base: 0, camH: 3, thin: false, bullet: true });
    }
    // the leaves: green sheet steel in a frame, a rail across, spikes over them; the sports figures (both faces)
    const figs = (kind: 'football' | 'hockey') => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d')!;
      g.fillStyle = '#e8b82a'; g.strokeStyle = '#e8b82a'; g.lineCap = 'round'; g.lineJoin = 'round';
      if (kind === 'football') {
        g.beginPath(); g.arc(150, 40, 20, 0, Math.PI * 2); g.fill();
        g.lineWidth = 30; g.beginPath(); g.moveTo(140, 75); g.lineTo(120, 140); g.stroke();                 // body
        g.lineWidth = 16; g.beginPath(); g.moveTo(60, 90); g.lineTo(140, 78); g.lineTo(190, 120); g.stroke(); // arms
        g.beginPath(); g.moveTo(120, 140); g.lineTo(95, 175); g.lineTo(80, 230); g.stroke();                 // legs
        g.beginPath(); g.moveTo(125, 145); g.lineTo(170, 185); g.stroke();
        g.beginPath(); g.arc(190, 220, 20, 0, Math.PI * 2); g.fill();                                          // ball
      } else {
        g.beginPath(); g.arc(70, 45, 22, 0, Math.PI * 2); g.fill();
        g.lineWidth = 28; g.beginPath(); g.moveTo(85, 85); g.lineTo(180, 95); g.stroke();
        g.lineWidth = 16; g.beginPath(); g.moveTo(180, 95); g.lineTo(130, 160); g.lineTo(220, 165); g.stroke();
        g.beginPath(); g.moveTo(150, 92); g.lineTo(120, 150); g.stroke();
        g.lineWidth = 10; g.beginPath(); g.moveTo(130, 70); g.lineTo(60, 190); g.lineTo(30, 200); g.stroke();
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, roughness: 0.7 });
    };
    const lw = SIDE_W / 2;
    ([[1, 'football'], [-1, 'hockey']] as [number, 'football' | 'hockey'][]).forEach(([e, kind]) => {
      const cx = mid[0] + ux * e * lw / 2, cz = mid[1] + uz * e * lw / 2;
      this.solid.box(cx, 1.25, cz, lw - 0.06, 2.3, 0.06, '#3f6e56', ry);
      this.solid.box(cx, 1.25, cz, lw - 0.06, 0.06, 0.09, '#2f5543', ry);
      this.solid.box(cx, 2.42, cz, lw, 0.06, 0.06, '#2a3f34', ry);
      for (let s = -lw / 2 + 0.08; s < lw / 2; s += 0.15) {
        const x = cx + ux * s, z = cz + uz * s;
        this.solid.box(x, 2.85, z, 0.025, 0.8, 0.025, e > 0 ? '#c9a227' : '#9a9da0', ry);
        this.solid.add(new THREE.ConeGeometry(0.03, 0.1, 4), e > 0 ? '#c9a227' : '#9a9da0', new THREE.Matrix4().makeTranslation(x, 3.3, z));
      }
      this.solid.box(cx, 3.15, cz, lw, 0.04, 0.04, e > 0 ? '#c9a227' : '#9a9da0', ry);
      const mat = figs(kind);
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), mat);
        p.position.set(cx + nx * 0.045 * side, 1.3, cz + nz * 0.045 * side);
        p.rotation.y = Math.atan2(nx * side, nz * side);
        this.group.add(p);
      }
    });
    this.walls.push({ ring: this.rect(mid[0], mid[1], SIDE_W, 0.3, ux, uz), h: 3.2, base: 0, camH: 3.2, thin: true, bullet: true });
    // the ribbed ramp outside
    for (let k = 0; k < 8; k++) {
      const t = 0.5 + k * 0.32, x = mid[0] - nx * t, z = mid[1] - nz * t;
      this.solid.box(x, 0.03, z, SIDE_W + 0.6, 0.05, 0.14, '#a7a29a', ry);
    }
  }

  // ---------------- the pavilion

  private pavilion(): void {
    const L = this.pL, D = this.pD, [ax, az] = this.pA, [nx, nz] = this.pN, ry = yaw(ax, az);
    const at = (s: number, t: number) => this.pAt(s, t);
    const white = '#ece8dd', worn = '#d9d3c4', grey = '#a6a197';
    const box = (s: number, y: number, t: number, w: number, h: number, d: number, col: string) => { const [x, z] = at(s, t); this.solid.box(x, y, z, w, h, d, col, ry); };
    const wall = (s: number, t: number, w: number, d: number, h: number, base = 0, bullet = true) => {
      const [x, z] = at(s, t); this.walls.push({ ring: this.rect(x, z, w, d, ax, az), h, base, camH: h, thin: false, bullet });
    };
    // the ground floor: rooms at the back (their front wall with doors and windows), an open verandah on pillars in front
    const roomT = -0.6;                                       // the rooms' front wall
    box(0, G_H / 2, -D / 2 + 0.15, L, G_H, 0.3, white);       // the back wall
    wall(0, -D / 2 + 0.15, L, 0.4, G_H);
    for (const e of [-1, 1]) { box(e * (L / 2 - 0.15), G_H / 2, 0, 0.3, G_H, D, white); wall(e * (L / 2 - 0.15), 0, 0.4, D, G_H); }
    box(0, G_H / 2, roomT, L - 0.6, G_H, 0.25, worn);
    wall(0, roomT, L - 0.6, 0.35, G_H);
    for (let s = -L / 2 + 2.2; s < L / 2 - 1.5; s += 3.6) {
      const door = Math.round((s + L / 2) / 3.6) % 2 === 0;
      if (door) box(s, 1.05, roomT + 0.14, 1.1, 2.1, 0.04, '#5b4a3a');
      else { box(s, 1.55, roomT + 0.14, 1.3, 1.1, 0.04, '#2b3238'); box(s, 1.55, roomT + 0.16, 1.3, 0.05, 0.05, '#cfc9bb'); }
    }
    box(0, 0.08, D / 4, L, 0.16, D / 2 + 0.6, '#b3ada1');      // the verandah's plinth
    for (let s = -L / 2 + 0.4; s <= L / 2 - 0.4 + 1e-6; s += (L - 0.8) / 7) {
      box(s, G_H / 2, D / 2 - 0.3, 0.4, G_H, 0.4, white);
      wall(s, D / 2 - 0.3, 0.45, 0.45, G_H);
      const [cx, cz] = at(s, D / 2 + 1.2);
      if (Math.abs(s) < L / 2 - 1) this.cover.push([cx, cz]);
    }
    // round its ends (the east end; the west end past the stair)
    for (const [cs, ct] of [[L / 2 + 1.1, D / 2 - 1.0], [L / 2 + 1.1, -D / 2 + 1.2], [-L / 2 - 2.4, D / 2 + 0.9]] as [number, number][]) {
      const [x, z] = at(cs, ct); this.cover.push([x, z]); this.fightCover.push([x, z]);
    }
    // the slab, and the front band with the name over the verandah (it is the roof's parapet)
    box(0, G_H + 0.125, 0, L, 0.25, D, grey);
    box(0, (G_H + T_Y + 0.2) / 2, D / 2 - 0.12, L + 0.1, T_Y + 0.2 - G_H, 0.24, white);
    for (const y of [T_Y + 0.55, T_Y + PARA_H + 0.35]) box(0, y, D / 2 - 0.12, L, 0.05, 0.05, '#9da2a6');
    for (let s = -L / 2 + 0.2; s < L / 2; s += 1.2) box(s, T_Y + 0.55, D / 2 - 0.12, 0.05, 0.75, 0.05, '#9da2a6');
    wall(0, D / 2 - 0.12, L, 0.3, T_Y + PARA_H + 0.35, T_Y, false);
    const sign = banner(2048, 160, '#f4f2ec', '#f4f2ec', [{ text: 'NAGAR NIGAM KANPUR', size: 112, color: '#2d4a78', y: 86 }]);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.62, 0.62), bannerMat(sign, 0.25));
    const [sx, sz] = at(L * 0.08, D / 2 + 0.01);
    sp.position.set(sx, G_H + 0.5, sz); sp.rotation.y = Math.atan2(nx, nz);
    this.group.add(sp);
    // the roof terrace: the front walkway, then STEPS concrete steps up to the back, a railing at the back
    const front = D / 2 - 0.45;
    const stepT = (k: number) => front - 1.2 - k * STEP_D;     // the front edge of step k (k from 0)
    for (let k = 0; k < STEPS; k++) {
      const t0 = stepT(k + 1), t1 = stepT(k), top = T_Y + (k + 1) * STEP_H;
      const tb = k === STEPS - 1 ? -D / 2 + 0.3 : t0;         // (the top step runs to the back)
      box(0, (top + G_H) / 2, (tb + t1) / 2, L - 0.6, top - G_H, t1 - tb, k % 2 ? '#bdb7aa' : '#c6c0b3');
      box(0, top - 0.02, t1 - 0.03, L - 0.6, 0.05, 0.08, '#a19b8f');
    }
    const railT = -D / 2 + 0.3, topY = T_Y + STEPS * STEP_H;
    box(0, topY + 0.5, railT, L - 0.6, 0.05, 0.05, '#9da2a6');
    box(0, topY + 1.0, railT, L - 0.6, 0.05, 0.05, '#9da2a6');
    for (let s = -L / 2 + 0.3; s < L / 2 - 0.2; s += 1.6) box(s, topY + 0.5, railT, 0.05, 1.0, 0.05, '#9da2a6');
    wall(0, railT, L - 0.6, 0.2, topY + 1.05, topY, false);
    // the terrace's ends: low walls, open at the west end's back for the stair
    for (const e of [-1, 1]) {
      const t0 = e < 0 ? -D / 2 + 2.0 : -D / 2, t1 = D / 2;
      box(e * (L / 2 - 0.15), (T_Y + topY + 0.9) / 2, (t0 + t1) / 2, 0.3, topY + 0.9 - T_Y, t1 - t0, white);
      wall(e * (L / 2 - 0.15), (t0 + t1) / 2, 0.35, t1 - t0, topY + 0.9, T_Y);
    }
    // the outside stair at the west end: from the ground at the front up along the end wall to the top step's level
    const sS = -L / 2 - 0.9, sW = 1.4, s0 = D / 2 + 0.2, s1 = -D / 2 + 1.0, run = s0 - s1;
    const n = Math.ceil(topY / 0.19), rise = topY / n, dt = run / n;
    for (let k = 0; k < n; k++) {
      const tk = s0 - (k + 0.5) * dt, y = (k + 1) * rise;
      box(sS, y / 2, tk, sW, y, dt + 0.01, k % 2 ? '#bab4a7' : '#c3bdb0');
    }
    box(sS, topY / 2, (s1 + (-D / 2)) / 2, sW, topY, s1 + D / 2, '#c3bdb0');   // the landing at the top
    // its railing on the outside, rising with it
    const r0 = at(sS - sW / 2 + 0.05, s0), r1 = at(sS - sW / 2 + 0.05, s1);
    this.solid.rod(new THREE.Vector3(r0[0], 1.0, r0[1]), new THREE.Vector3(r1[0], topY + 1.0, r1[1]), 0.03, '#9da2a6', 5);
    for (let k = 0; k <= 6; k++) {
      const t = s0 - run * k / 6, [x, z] = at(sS - sW / 2 + 0.05, t), y = topY * k / 6;
      this.solid.rod(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 1.0, z), 0.025, '#9da2a6', 4);
    }
    wall(sS - sW / 2 - 0.05, (s0 + s1) / 2, 0.1, run, 1.0, 0, false);
    // underfoot: the roof (front walkway, the steps, the top), the stair and its landing
    const { pO: [ox, oz] } = this;
    const local = (x: number, z: number): [number, number] => { const dx = x - ox, dz = z - oz; return [dx * ax + dz * az, dx * nx + dz * nz]; };
    this.floors.push((x, z) => {
      const [s, t] = local(x, z);
      if (Math.abs(s) <= L / 2 - 0.3 && t >= -D / 2 + 0.2 && t <= front) {
        if (t >= stepT(0)) return T_Y;
        for (let k = 0; k < STEPS; k++) if (t >= stepT(k + 1) || k === STEPS - 1) return T_Y + (k + 1) * STEP_H;
      }
      if (Math.abs(s - sS) <= sW / 2 && t <= s0 && t >= -D / 2) {
        if (t <= s1) return topY;
        const k = Math.min(n - 1, Math.floor((s0 - t) / dt));
        return (k + 1) * rise;
      }
      // the gap between the landing and the top step (through the end wall's opening)
      if (s >= -L / 2 - 0.2 && s <= -L / 2 + 0.4 && t >= -D / 2 + 0.2 && t <= -D / 2 + 2.0) return topY;
      return null;
    });
  }

  // ---------------- the roller and the goals

  private roller(): void {
    const [x, z] = this.pAt(this.pL / 2 - 3, this.pD / 2 + 4.5), [ax, az] = this.pA, ry = yaw(ax, az);
    const P = (s: number, t: number): P2 => [x + ax * s + this.pN[0] * t, z + az * s + this.pN[1] * t];
    // the drum across the front, the body and seat behind it, painted yellow; a canopy on poles
    const drum = new THREE.CylinderGeometry(0.55, 0.55, 1.5, 18).rotateZ(Math.PI / 2);
    const [dx, dz] = P(0, 1.1);
    this.solid.add(drum, '#d8a326', new THREE.Matrix4().makeRotationY(ry).setPosition(dx, 0.55, dz));
    const [bx, bz] = P(0, -0.3);
    this.solid.box(bx, 0.75, bz, 1.3, 0.9, 1.8, '#e0ae2a', ry);
    const [wx, wz] = P(0, -1.0);
    const wheel = new THREE.CylinderGeometry(0.42, 0.42, 1.5, 16).rotateZ(Math.PI / 2);
    this.solid.add(wheel, '#2f3133', new THREE.Matrix4().makeRotationY(ry).setPosition(wx, 0.42, wz));
    const [sx, sz] = P(0, -0.6);
    this.solid.box(sx, 1.45, sz, 0.5, 0.08, 0.45, '#2b2b2b', ry);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 0.6], [1, 0.6]]) { const [px, pz] = P(i * 0.6, j); this.solid.box(px, 1.75, pz, 0.05, 1.3, 0.05, '#3b3d40', ry); }
    const [cx, cz] = P(0, -0.2);
    this.solid.box(cx, 2.42, cz, 1.5, 0.05, 1.9, '#e0ae2a', ry);
    this.walls.push({ ring: this.rect(bx, bz, 1.6, 3.2, ax, az), h: 1.4, base: 0, camH: 0, thin: false, bullet: true });
    for (const e of [1.6, -1.6]) { const [kx, kz] = P(e, 0); this.cover.push([kx, kz]); this.fightCover.push([kx, kz]); }
  }

  private goals(): void {
    // two football goals at the ends of the ground, along the pavilion's line (white tubes, a net of thin bars)
    const [ax, az] = this.pA;
    for (const e of [-1, 1]) {
      const r = OVAL_R - 6, x = OVAL[0] + ax * e * r, z = OVAL[1] + az * e * r;
      const w = 7.3, h = 2.44, d = 1.6;
      const across: P2 = [-az, ax], back: P2 = [ax * e, az * e];
      const p = (u: number, v: number, y: number) => new THREE.Vector3(x + across[0] * u + back[0] * v, y, z + across[1] * u + back[1] * v);
      for (const u of [-w / 2, w / 2]) {
        this.solid.rod(p(u, 0, 0), p(u, 0, h), 0.06, '#f4f4f0', 6);
        this.solid.rod(p(u, 0, h), p(u, d * 0.5, h), 0.04, '#d8d8d2', 4).rod(p(u, d * 0.5, h), p(u, d, 0), 0.04, '#d8d8d2', 4);
      }
      this.solid.rod(p(-w / 2, 0, h), p(w / 2, 0, h), 0.06, '#f4f4f0', 6);
      this.solid.rod(p(-w / 2, d, 0), p(w / 2, d, 0), 0.04, '#d8d8d2', 4);
      for (let u = -w / 2 + 0.5; u < w / 2; u += 0.5) this.solid.rod(p(u, 0, h), p(u, d, 0), 0.008, '#e8e8e2', 3);
      for (const u of [-w / 2, w / 2]) { const q = p(u, 0, 0); this.walls.push({ ring: this.rect(q.x, q.z, 0.14, 0.14, 1, 0), h: h, base: 0, camH: 0, thin: true, bullet: true }); }
      // behind the posts and the net (a man crouched there)
      for (const u of [-w / 2 + 0.4, w / 2 - 0.4]) { const q = p(u, d + 0.7, 0); this.cover.push([q.x, q.z]); this.fightCover.push([q.x, q.z]); }
    }
  }

  // ---------------- floodlights

  private floodlights(): void {
    const [ax, az] = this.pA;
    for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      // diagonals of the ground, as far out as the wall allows, clear of the pavilion and the hall
      const dx = (ax * u - az * v) / Math.SQRT2, dz = (az * u + ax * v) / Math.SQRT2;
      let r = OVAL_R + 12, x = 0, z = 0, ok = false;
      for (; r > OVAL_R + 1; r -= 0.5) {
        x = OVAL[0] + dx * r; z = OVAL[1] + dz * r;
        if (this.inside(x, z, 4) && !this.nearPavilion(x, z, 4) && !(hallPts && this.nearPoly(x, z, hallPts, 5))) { ok = true; break; }
      }
      if (!ok) continue;
      const H = 26;
      const legs = (y: number) => 0.9 - 0.65 * (y / H);
      for (const [i, j] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
        this.solid.rod(new THREE.Vector3(x + i * legs(0), 0, z + j * legs(0)), new THREE.Vector3(x + i * legs(H), H, z + j * legs(H)), 0.07, '#9a9da1', 5);
      }
      for (let y = 1.5; y < H; y += 2.2) {
        const w = legs(y);
        for (const [p, q] of [[[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]], [[-1, 1], [1, 1]]]) {
          this.solid.rod(new THREE.Vector3(x + p[0] * w, y, z + p[1] * w), new THREE.Vector3(x + q[0] * legs(y + 2.2), y + 2.2, z + q[1] * legs(y + 2.2)), 0.035, '#9a9da1', 4);
        }
      }
      this.solid.box(x, 0.5, z, 2.4, 1.0, 2.4, '#8f8a80');
      this.walls.push({ ring: this.rect(x, z, 2.4, 2.4, 1, 0), h: 1.0, base: 0, camH: 0, thin: false, bullet: true });
      this.cover.push([x - dx * 2.0, z - dz * 2.0]);
      const toMid = Math.atan2(OVAL[0] - x, OVAL[1] - z);
      const head = new THREE.Group();
      head.position.set(x, H + 1.2, z); head.rotation.y = toMid;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.4, 0.25), new THREE.MeshStandardMaterial({ color: '#5a5d61', roughness: 0.6, metalness: 0.5 }));
      frame.rotation.x = 0.45; head.add(frame);
      // (off: the ground is shut at night, nothing on; their glass catches a little light)
      const lampMat = new THREE.MeshStandardMaterial({ color: '#c9c7c0', roughness: 0.25, metalness: 0.3 });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.12), lampMat);
        l.position.set(-1.65 + i * 1.1, -1.05 + j * 1.05, 0.16);
        frame.add(l);
      }
      this.group.add(head);
      this.fightCover.push([x - dx * 2.0, z - dz * 2.0]);
    }
  }

  /** inside the wall, `margin` m clear of it */
  private inside(x: number, z: number, margin: number): boolean {
    if (!pointInPoly(x, z, STADIUM_RING)) return false;
    for (let i = 0; i < 4; i++) if (segDist(x, z, STADIUM_RING[i], STADIUM_RING[(i + 1) % 4]) < margin) return false;
    return true;
  }
  private nearPavilion(x: number, z: number, margin: number): boolean {
    const dx = x - this.pO[0], dz = z - this.pO[1];
    const s = dx * this.pA[0] + dz * this.pA[1], t = dx * this.pN[0] + dz * this.pN[1];
    return s > -this.pL / 2 - 2.5 - margin && s < this.pL / 2 + margin && Math.abs(t) < this.pD / 2 + margin;
  }
  private nearPoly(x: number, z: number, pts: P2[], margin: number): boolean {
    if (pointInPoly(x, z, pts)) return true;
    for (let i = 0; i < pts.length; i++) if (segDist(x, z, pts[i], pts[(i + 1) % pts.length]) < margin) return true;
    return false;
  }

  // ---------------- inside the gate: the bikes, the generator, the guard's table

  private insideGate(): void {
    const ux = FU[0], uz = FU[1], nx = FN[0], nz = FN[1];
    const at = F, ry = yaw(ux, uz);
    // the generator: a green box on skids, its exhaust (in the corner by the junction)
    const [gx, gz] = at(3.4, 7.6);
    this.solid.box(gx, 0.95, gz, 3.6, 1.7, 1.5, '#2f8a5a', ry).box(gx, 0.08, gz, 3.8, 0.16, 1.6, '#3a3c3e', ry);
    for (let k = -1; k <= 1; k++) { const [vx, vz] = at(3.4 + k * 1.0, 7.6 - 0.76); this.solid.box(vx, 1.1, vz, 0.7, 0.9, 0.02, '#246d47', ry); }
    const [ex, ez] = at(1.8, 7.6); this.solid.cyl(ex, 1.8, ez, 0.08, 0.8, '#55585b', 8);
    this.walls.push({ ring: this.rect(gx, gz, 3.8, 1.6, ux, uz), h: 1.8, base: 0, camH: 0, thin: false, bullet: true });
    this.cover.push(at(3.4, 9.6));
    // the guard's table and chair, just in by Gate 1 on the junction's side
    const [tx, tz] = at(4.4, 4.2);
    this.solid.box(tx, 0.74, tz, 1.2, 0.05, 0.7, '#7a5a3a', ry);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [lx, lz] = at(4.4 + i * 0.55, 4.2 + j * 0.3); this.solid.box(lx, 0.37, lz, 0.05, 0.74, 0.05, '#5a4a3a', ry); }
    const [cx, cz] = at(4.6, 5.1); this.solid.box(cx, 0.45, cz, 0.45, 0.05, 0.45, '#2f5d9e', ry).box(cx, 0.7, cz + 0.2, 0.45, 0.5, 0.04, '#2f5d9e', ry);
    // a row of parked motorcycles along the fence past the gate office (models loaded after the rest)
    const spots: { x: number; z: number; h: number; kind: string }[] = [];
    for (let k = 0; k < 10; k++) {
      const [bx, bz] = at(32 + k * 1.05, 1.5);
      spots.push({ x: bx, z: bz, h: Math.atan2(-nx, -nz) + 0.35 + (rnd(k * 3.7) - 0.5) * 0.2, kind: rnd(k * 1.9) < 0.3 ? 'enfield_lod' : 'pulsar_lod' });
    }
    const [r0x, r0z] = at(32 + 4.5 * 1.05, 1.5);
    this.walls.push({ ring: this.rect(r0x, r0z, 10 * 1.05, 1.8, ux, uz), h: 1.1, base: 0, camH: 0, thin: false, bullet: true });
    this.cover.push(at(34, 3.4), at(40, 3.4));
    const loader = gltfLoader();
    const models = new Map<string, Promise<THREE.Object3D>>();
    for (const s of spots) {
      if (!models.has(s.kind)) models.set(s.kind, loader.loadAsync(`models/${s.kind}.glb`).then((x) => x.scene));
      void models.get(s.kind)!.then((m) => {
        const b = m.clone(true);
        b.position.set(s.x, 0, s.z);
        b.rotation.y = s.h;
        b.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
        this.group.add(b);
      }).catch(() => {});
    }
  }

  // ---------------- the trees round the inside of the wall

  /** between BS Park Lane's fence and the hall: the gate office, the cars, the bikes, the way in */
  private inForecourt(x: number, z: number): boolean {
    const dx = x - J[0], dz = z - J[1], s = dx * FU[0] + dz * FU[1], t = dx * FN[0] + dz * FN[1];
    return s > -1 && s < 100 && t > -1 && t < 16;
  }

  private plantTrees(): void {
    let i = 0;
    for (let e = 0; e < 4; e++) {
      const a = STADIUM_RING[e], b = STADIUM_RING[(e + 1) % 4], L = len(sub(b, a)), [ux, uz] = unit(sub(b, a));
      let nx = -uz, nz = ux;
      const m = lerp(a, b, 0.5);
      if ((OVAL[0] - m[0]) * nx + (OVAL[1] - m[1]) * nz < 0) { nx = -nx; nz = -nz; }
      for (let s = 6; s < L - 6; s += 9 + rnd(e * 17 + s) * 4) {
        const t = 3.5 + rnd(s * 1.3 + e) * 2.5, x = a[0] + ux * s + nx * t, z = a[1] + uz * s + nz * t;
        if (!this.inside(x, z, 2.5)) continue;
        if (Math.hypot(x - OVAL[0], z - OVAL[1]) < OVAL_R + 3) continue;
        if ([GATE1_S, GATE2_S].some((gs) => { const [gx, gz] = F(gs, RECESS); return Math.hypot(x - gx, z - gz) < 7; })) continue;
        if (this.inForecourt(x, z)) continue;                                // (the forecourt has its own)
        { const dx = x - J[0], dz = z - J[1], ws = dx * FU[0] + dz * FU[1], wt = dx * FN[0] + dz * FN[1]; if (ws > 115 && wt < 11) continue; }   // (the washroom)
        if (this.nearPavilion(x, z, 4)) continue;
        if (hallPts && this.nearPoly(x, z, hallPts, 7)) continue;
        if (this.lightSources.some((l) => Math.hypot(l.x - x, l.z - z) < 8)) continue;
        const h = rnd(i * 7.3 + 0.5), kind = h < 0.45 ? TREE.neem : h < 0.7 ? TREE.avenue : h < 0.85 ? TREE.eucalyptus : TREE.small;
        this.trees.push([x, z, rnd(i * 3.1 + 0.2), kind]);
        this.walls.push({ ring: this.rect(x, z, 0.6, 0.6, 1, 0), h: 4, base: 0, camH: 0, thin: false, bullet: true });
        if (i % 2 === 0) this.cover.push([x + nx * 0.2 - (OVAL[0] - x) * 0.02, z + nz * 0.2 - (OVAL[1] - z) * 0.02]);
        i++;
      }
    }
  }

  // ---------------- the hall (the Sportz Hub)

  private hall(pts: P2[]): void {
    const H = 12.8, LOW = 4.4;
    const cxh = pts.reduce((s, p) => s + p[0], 0) / pts.length, czh = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    // its front: the edge facing Palika Stadium Lane (away from the ground, toward the lane's side of the wall);
    // its side to the ground: the edge facing the ground's middle
    const laneN = (() => { const [ux, uz] = unit(sub(J, R)); let nx = -uz, nz = ux; if ((OVAL[0] - J[0]) * nx + (OVAL[1] - J[1]) * nz > 0) { nx = -nx; nz = -nz; } return [nx, nz]; })();
    let fi = 0, gi = 0, wi = 0, ni = 0, bf = -Infinity, bg = -Infinity, bw = -Infinity, bn = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const ox = mx - cxh, oz = mz - czh, ol = Math.hypot(ox, oz);
      const kf = (ox * laneN[0] + oz * laneN[1]) / ol;
      const tx = OVAL[0] - mx, tz = OVAL[1] - mz, kg = (ox * tx + oz * tz) / ol / Math.hypot(tx, tz);
      const kw = -(ox * FN[0] + oz * FN[1]) / ol, kn = (ox * FU[0] + oz * FU[1]) / ol;
      if (kf > bf) { bf = kf; fi = i; }
      if (kg > bg) { bg = kg; gi = i; }
      if (kw > bw) { bw = kw; wi = i; }
      if (kn > bn) { bn = kn; ni = i; }
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ry = yaw(ux, uz);
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      let ox = -uz, oz = ux;
      if ((mx - cxh) * ox + (mz - czh) * oz < 0) { ox = -ox; oz = -oz; }
      // cream walls, grey bands at the floors, orange lines along them (as the video's side of it)
      this.solid.box(mx, LOW / 2, mz, L, LOW, 0.5, '#d7ccb2', ry);
      this.solid.box(mx, (LOW + H) / 2, mz, L, H - LOW, 0.4, '#e2d8c0', ry);
      for (const y of [LOW, 8.6]) {
        this.solid.box(mx + ox * 0.25, y, mz + oz * 0.25, L, 0.9, 0.12, '#626a72', ry);
        this.solid.box(mx + ox * 0.33, y + 0.5, mz + oz * 0.33, L, 0.1, 0.05, '#d9672b', ry);
      }
      this.solid.box(mx + ox * 0.25, H - 0.3, mz + oz * 0.25, L, 0.6, 0.12, '#626a72', ry);
      for (let s = -L / 2 + 3; s < L / 2 - 2; s += 6) {
        this.solid.box(mx + ux * s + ox * 0.22, 2.0, mz + uz * s + oz * 0.22, 1.4, 2.4, 0.05, '#6b5440', ry);
        this.solid.box(mx + ux * s + ox * 0.22, 6.6, mz + uz * s + oz * 0.22, 1.6, 1.4, 0.05, '#3a434c', ry);
      }
      this.walls.push({ ring: this.rect(mx, mz, L, 0.6, ux, uz), h: H, base: 0, camH: H, thin: false });
      if (i === wi) this.hallWest(mx, mz, ux, uz, ox, oz, L, H, LOW);
      if (i === ni) this.hallSign(mx, mz, ox, oz, H);
      if (i === fi || i === gi) {
        // yellow V struts across both floors
        for (let s = -L / 2 + 2; s < L / 2 - 4; s += 5) {
          const p0 = new THREE.Vector3(mx + ux * s + ox * 0.6, 0.6, mz + uz * s + oz * 0.6);
          const p1 = new THREE.Vector3(mx + ux * (s + 2.5) + ox * 0.45, H - 0.6, mz + uz * (s + 2.5) + oz * 0.45);
          const p2 = new THREE.Vector3(mx + ux * (s + 5) + ox * 0.6, 0.6, mz + uz * (s + 5) + oz * 0.6);
          this.solid.rod(p0, p1, 0.12, '#e0a526', 6).rod(p1, p2, 0.12, '#e0a526', 6);
        }
      }
      if (i === gi) {
        // the side to the ground: a walkway with a railing along the first floor, the AC units over it, and a low
        // white railing fence a few metres out
        this.solid.box(mx + ox * 1.0, LOW + 0.05, mz + oz * 1.0, L - 1, 0.2, 1.6, '#8c9296', ry);
        this.solid.box(mx + ox * 1.75, LOW + 1.05, mz + oz * 1.75, L - 1, 0.05, 0.05, '#c9ccce', ry);
        for (let s = -L / 2 + 1; s < L / 2 - 1; s += 1.5) this.solid.box(mx + ux * s + ox * 1.75, LOW + 0.55, mz + uz * s + oz * 1.75, 0.04, 1.0, 0.04, '#c9ccce', ry);
        for (let s = -L / 2 + 2; s < L / 2 - 2; s += 2.2) {
          this.solid.box(mx + ux * s + ox * 0.55, 9.7, mz + uz * s + oz * 0.55, 0.9, 0.6, 0.35, '#eeeeea', ry);
          this.solid.cyl(mx + ux * s + ox * 0.74, 9.7 - 0.22, mz + uz * s + oz * 0.74, 0.2, 0.44, '#5a5d60', 10);
        }
        const fo = 5.5;
        for (let s = -L / 2; s <= L / 2; s += 2.5) this.solid.box(mx + ux * s + ox * fo, 0.5, mz + uz * s + oz * fo, 0.06, 1.0, 0.06, '#e8e8e4', ry);
        for (const y of [0.45, 0.95]) this.solid.box(mx + ox * fo, y, mz + oz * fo, L, 0.05, 0.05, '#e8e8e4', ry);
        this.walls.push({ ring: this.rect(mx + ox * fo, mz + oz * fo, L, 0.12, ux, uz), h: 1.0, base: 0, camH: 0, thin: true });
      }
      if (i !== fi) continue;
      // the front: the gold board, the doors
      const name = banner(1024, 160, '#c9942e', '#8a5a14', [{ text: 'कानपुर नगर निगम', size: 92, color: '#5a1f0e', y: 84 }]);
      const np = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.4), bannerMat(name, 0.6));
      np.position.set(mx - ux * (L * 0.18) + ox * 0.32, 3.2, mz - uz * (L * 0.18) + oz * 0.32);
      np.rotation.y = Math.atan2(ox, oz);
      this.group.add(np);
      this.solid.box(mx + ux * (L * 0.12) + ox * 0.27, 1.4, mz + uz * (L * 0.12) + oz * 0.27, 5, 2.8, 0.05, '#20262c', ry);
    }
    this.hoops(pts, wi, H);
    // the roof, and solar panels on it
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    this.solid.add(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, H, 0), '#8a8d90');
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    for (let x = Math.min(...xs) + 5; x < Math.max(...xs) - 5; x += 5.5) for (let z = Math.min(...zs) + 5; z < Math.max(...zs) - 5; z += 4.5) {
      if (!pointInPoly(x, z, pts) || rnd(x * 0.37 + z) < 0.3) continue;
      this.solid.add(new THREE.BoxGeometry(4.4, 0.06, 2.2).rotateX(-0.3), '#1d2a44', new THREE.Matrix4().makeTranslation(x, H + 0.5, z));
    }
  }

  /**
   * The hall's side to BS Park Lane (the user's photos): glass below; a walkway along each upper floor, a red band
   * under its edge and a row of tilted perforated grey sunshades along it; yellow struts in V's from the ground to the eaves
   */
  private hallWest(mx: number, mz: number, ux: number, uz: number, ox: number, oz: number, L: number, H: number, LOW: number): void {
    const ry = yaw(ux, uz), side = (ox * -uz + oz * ux) > 0 ? 1 : -1;     // (which way the box's local z points: out or in)
    const at = (s: number, o: number, y: number) => new THREE.Vector3(mx + ux * s + ox * o, y, mz + uz * s + oz * o);
    for (let s = -L / 2 + 2.5; s < L / 2 - 2; s += 4.2) {
      const p = at(s + 1.7, 0.28, 1.75);
      this.solid.box(p.x, p.y, p.z, 3.6, 2.9, 0.05, '#2b3a46', ry);
    }
    for (const y of [LOW, 8.6]) {
      const sl = at(0, 1.15, y);
      this.solid.box(sl.x, y, sl.z, L - 1, 0.22, 1.9, '#9a9ea2', ry);
      const rb = at(0, 2.12, y - 0.16);
      this.solid.box(rb.x, rb.y, rb.z, L - 1, 0.17, 0.06, '#c23b2e', ry);
      // the sunshades: panels leaning out and in by turns (the zigzag the photos show)
      for (let s = -L / 2 + 1, k = 0; s < L / 2 - 1.2; s += 0.62, k++) {
        const q = at(s + 0.3, 2.1, y + 0.72);
        const m = new THREE.Matrix4().makeRotationY(ry).multiply(new THREE.Matrix4().makeRotationX(side * (k % 2 ? 0.42 : 0.12))).setPosition(q);
        this.solid.add(new THREE.BoxGeometry(0.6, 1.05, 0.03), k % 2 ? '#7b828a' : '#8d949b', m);
      }
      const hr = at(0, 2.08, y + 1.32);
      this.solid.box(hr.x, hr.y, hr.z, L - 1, 0.05, 0.05, '#5d646b', ry);
    }
    for (let s = -L / 2 + 3; s < L / 2 - 3; s += 5.4) {
      const foot = at(s, 2.5, 0.25);
      this.solid.rod(foot, at(s - 2.6, 2.35, H - 0.4), 0.13, '#e0a526', 6).rod(foot, at(s + 2.6, 2.35, H - 0.4), 0.13, '#e0a526', 6);
    }
    // the eaves: a grey fascia standing out over the top windows
    const ev = at(0, 1.0, H - 0.1);
    this.solid.box(ev.x, ev.y, ev.z, L + 0.6, 0.5, 2.2, '#5f666d', ry);
  }

  /** the hall's name, big, on its end toward Gate 2 (a made-up name) */
  private hallSign(mx: number, mz: number, ox: number, oz: number, H: number): void {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 300;
    const g = c.getContext('2d')!;
    g.fillStyle = '#c8283a'; g.fillRect(0, 0, 1024, 300);
    g.fillStyle = '#f4efe8'; g.fillRect(0, 0, 300, 300);
    g.strokeStyle = '#c8283a'; g.lineWidth = 16; g.beginPath(); g.arc(150, 150, 100, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#c8283a'; g.beginPath(); g.moveTo(105, 200); g.lineTo(150, 88); g.lineTo(195, 200); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 150px Arial, sans-serif'; g.fillText('PSH', 662, 118, 640);
    g.font = `bold 46px ${DEVA}`; g.fillText('पालिका स्पोर्ट्स हॉल · PALIKA SPORTS HALL', 662, 238, 680);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.8), bannerMat(canvasTex(c), 0.35));
    p.material.side = THREE.FrontSide;
    p.position.set(mx + ox * 0.32, H - 2.6, mz + oz * 0.32); p.rotation.y = Math.atan2(ox, oz);
    this.group.add(p);
  }

  /** two white hoops over the hall, from the ground by BS Park Lane over the roof to the far side, thickest at the top */
  private hoops(pts: P2[], wi: number, H: number): void {
    const a = pts[wi], b = pts[(wi + 1) % pts.length], L = len(sub(b, a)), [ux, uz] = unit(sub(b, a));
    let nx = -uz, nz = ux;
    const cxh = pts.reduce((s, p) => s + p[0], 0) / pts.length, czh = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    if ((cxh - a[0]) * nx + (czh - a[1]) * nz < 0) { nx = -nx; nz = -nz; }
    // the hall's depth across from this face
    let D = 0;
    for (const p of pts) D = Math.max(D, (p[0] - a[0]) * nx + (p[1] - a[1]) * nz);
    const out = new THREE.Vector3(ux, 0, uz);
    for (const k of [0.2, 0.8]) {
      const c = [a[0] + ux * L * k + nx * D / 2, a[1] + uz * L * k + nz * D / 2];
      const Rh = D / 2 + 3.2, Rv = H + 7, N = 40;
      const pt = (t: number) => new THREE.Vector3(c[0] - nx * Math.cos(t) * Rh, Math.sin(t) * Rv, c[1] - nz * Math.cos(t) * Rh);
      for (let i = 0; i < N; i++) {
        const t0 = Math.PI * i / N, t1 = Math.PI * (i + 1) / N, p = pt(t0), q = pt(t1);
        const mid = p.clone().add(q).multiplyScalar(0.5), d = q.clone().sub(p);
        const right = d.clone().normalize(), up = out.clone().cross(right).normalize();
        const w = 0.7 + 1.5 * Math.sin((t0 + t1) / 2);
        const m = new THREE.Matrix4().makeBasis(right, up, out).setPosition(mid.addScaledVector(up, (w - 0.7) / 2));
        this.solid.add(new THREE.BoxGeometry(d.length() + 0.06, w, 0.7), '#f1f1ee', m);
      }
    }
  }

  /** the hall's corners on the ground's side: places to get down behind its walls */
  private hallCorners(pts: P2[]): void {
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    for (const p of pts) {
      const ox = p[0] - cx, oz = p[1] - cz, l = Math.hypot(ox, oz), x = p[0] + ox / l * 1.4, z = p[1] + oz / l * 1.4;
      const wx = p[0] + ox / l * 2.6, wz = p[1] + oz / l * 2.6;
      if (this.inside(wx, wz, 0.8)) this.ways.push(new THREE.Vector3(wx, 0, wz));
      if (!this.inside(x, z, 1) || this.inForecourt(x, z)) continue;
      this.cover.push([x, z]); this.fightCover.push([x, z]);
    }
  }

  /**
   * The washroom in the corner where BS Park Lane's fence meets Parasuram Vatika Lane's wall: a low block, its two doors
   * toward the ground ("पुरुष", "महिला"), blue tiles round its foot, a black water tank on its roof, a basin and a tap
   * outside, a bulb over the doors (the one light on at night)
   */
  private washroom(): void {
    const s0 = 119.5, s1 = 126.4, t0 = 2.2, t1 = 7.6, H = 2.9;
    const ry = yaw(FU[0], FU[1]), [cx, cz] = F((s0 + s1) / 2, (t0 + t1) / 2);
    this.solid.box(cx, H / 2, cz, s1 - s0, H, t1 - t0, '#e6e1d3', ry);
    this.solid.box(cx, 0.55, cz, s1 - s0 + 0.04, 1.1, t1 - t0 + 0.04, '#4f86b5', ry);
    this.solid.box(cx, H + 0.07, cz, s1 - s0 + 0.4, 0.14, t1 - t0 + 0.4, '#bdb6a6', ry);
    this.walls.push({ ring: this.rect(cx, cz, s1 - s0, t1 - t0, FU[0], FU[1]), h: H, base: 0, camH: H, thin: false, bullet: true });
    // the doors and their signs, on the side to the ground
    const face = Math.atan2(FN[0], FN[1]);
    for (const [k, label, en] of [[0.3, 'पुरुष', 'GENTS'], [0.72, 'महिला', 'LADIES']] as [number, string, string][]) {
      const s = s0 + (s1 - s0) * k, [dx, dz] = F(s, t1 + 0.02);
      this.solid.box(dx, 1.0, dz, 0.95, 2.0, 0.05, '#2f5f8a', ry);
      const tex = banner(256, 128, '#ffffff', '#2f5f8a', [{ text: label, size: 48, color: '#1c3f6e', y: 46 }, { text: en, size: 30, color: '#1c3f6e', y: 98 }]);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), bannerMat(tex, 0.15));
      p.material.side = THREE.FrontSide;
      const [px, pz] = F(s, t1 + 0.04);
      p.position.set(px, 2.3, pz); p.rotation.y = face;
      this.group.add(p);
      const [vx, vz] = F(s + 0.9, t1 + 0.02);
      this.solid.box(vx, 2.35, vz, 0.5, 0.3, 0.05, '#3a3f44', ry);       // a vent
    }
    // the basin and its tap, on the end wall
    const [bx, bz] = F(s0 - 0.25, t1 - 1.2);
    this.solid.box(bx, 0.8, bz, 0.4, 0.12, 0.5, '#f2f2ee', ry).box(bx, 0.4, bz, 0.08, 0.8, 0.08, '#8d9196', ry);
    // the black tank on the roof
    const [tx, tz] = F(s1 - 1.3, (t0 + t1) / 2);
    this.solid.cyl(tx, H + 0.14, tz, 0.6, 1.0, '#1e1f21', 16);
    // places to get down behind it
    for (const [s, t] of [[s0 - 0.9, t0 + 0.6], [s0 - 0.9, t1 - 0.4], [(s0 + s1) / 2, t0 - 0.9], [s1 + 0.9, t1 + 0.3]] as [number, number][]) {
      const q = F(s, t);
      if (!this.inside(q[0], q[1], 0.5)) continue;
      this.cover.push(q); this.fightCover.push(q);
    }
  }

  /**
   * The few lights on at night (the ground is shut): a bulb over the washroom's doors, one at each end of the pavilion's
   * verandah, one on the gate office: dim, warm, a short reach
   */
  private bulbs(): void {
    const spots: [number, number, number][] = [];
    const w = F(123, 7.6 + 0.3); spots.push([w[0], 2.55, w[1]]);
    for (const e of [-1, 1]) { const [x, z] = this.pAt(e * (this.pL / 2 - 1.2), this.pD / 2 - 0.5); spots.push([x, G_H - 0.25, z]); }
    const o = F(23.5, 1.5); spots.push([o[0], 3.0, o[1]]);
    const mat = new THREE.MeshStandardMaterial({ color: '#fff1c8', emissive: new THREE.Color('#ffd98a'), emissiveIntensity: 0.15, roughness: 0.4 });
    this.glowMats.push(mat);
    for (const [x, y, z] of spots) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat);
      b.position.set(x, y, z);
      this.group.add(b);
      this.lightSources.push({ x, y, z, color: new THREE.Color('#ffcf88'), intensity: 12, range: 9 });
    }
    this.group.add(halos(spots.map(([x, y, z]) => ({ x, y, z, color: new THREE.Color('#ffd590'), size: 0.45 })), 0.35));
  }

  /** a point on the front edge of the pavilion's roof (the top of its front band), `s` m along it from its middle */
  ledge(s: number): THREE.Vector3 {
    const [x, z] = this.pAt(s, this.pD / 2 - 0.04);
    return new THREE.Vector3(x, T_Y + 0.2, z);
  }
  /** out of the pavilion's front (unit), and along it */
  /** the pavilion's length (its roof's front walkway runs -length/2 .. length/2 along it) */
  get standLength(): number { return this.pL; }
  get standOut(): THREE.Vector3 { return new THREE.Vector3(this.pN[0], 0, this.pN[1]); }
  get standAlong(): THREE.Vector3 { return new THREE.Vector3(this.pA[0], 0, this.pA[1]); }
}
