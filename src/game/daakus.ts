import * as THREE from 'three';
import { makeActors, makeTinted, rigHeight, type Actor, type RigName } from '../world/actors';
import { Rider } from '../player/rider';
import type { Ramu } from '../player/ramu';
import type { CollisionWorld } from '../player/collide';
import { gltfLoader } from '../world/gltf';
import { findBone } from '../world/handProp';
import { gunInFist, type Targets } from '../player/gun';
import { GATE, inMela, KUAN, STAGE } from '../world/melaSite';

/*
 The daakus (Explore world's mission): a gang with revolvers about Moti Jheel, on the way to the mela and in its aisles,
 and their leader with two of his men on the kavi sammelan's stage, waiting for Ramu to climb the maut ka kuan. Each stands guard at his place until he sees Ramu
 (in range, nothing in between) or hears a shot near him; then he comes for him: runs to where Ramu was last seen, and
 where he can see him, stops and shoots: a TOZ-34 shotgun at the shoulder (models/toz.glb; "Firing Rifle", rifle_fire,
 its kick played with each shot; the chest turned so the barrels point at him). A shot hits more often near, less when Ramu runs. The three on the stage stay there, and see nobody until
 the ambush (reveal() and openFire(): out of sight until Ramu is up on the well's gallery, then one of the men's shots at him); then they see and shoot as far as the well. Ramu's bullets find them as they find anybody (Targets): a head shot kills, else two to the body (the leader
 three). The leader down, the next wave (spawnWave): an endless game. A new leader in colours of his own (his
 gamchha and waistcoat repainted: PALETTE) and more men each time come up the road outside the mela and in at its gate,
 knowing where Ramu is: up on the well, they spread round it and shoot up at him; anywhere else, they come for him.
 They wear their own models (faces covered; tools/blender/build_ramu_rig.py --char daaku_member / daaku_leader): the
 men in black, the leader in a red checked gamchha.
*/

/** the rigs the daakus wear */
export const DAAKU_RIG: RigName = 'daaku_member';
export const LEADER_RIG: RigName = 'daaku_leader';

const SIGHT = 42;              // m a daaku sees Ramu from (nothing in the way)
const SHOOT_RANGE = 34;        // ... and shoots from
const RUN = 4.3;               // m/s, coming for him
const COVER_RUN = 3.6;         // m/s, from one cover to the next (bent a little, quick)
const ALERT = 14;              // s a daaku keeps after him once he has seen or heard him
const STAGE_RANGE = 160;       // m the three on the stage see and shoot across, once the ambush is sprung
const UP = new THREE.Vector3(0, 1, 0);
/** models/toz.glb (tools/blender/build_props.py build_toz): its origin in the right fist, barrels along +z; the muzzle */
const TOZ_MUZZLE = new THREE.Vector3(0, 0.044, 0.837);
/** carried, not aimed: the barrels this far below level, ahead of him (rad) */
const CARRY_DIP = 0.6;
/** aimed, the chest tilts up or down at most this far (rad) */
const MAX_TILT = 0.5;
/** the waves after the first: s before the next comes, how many men with him (the first: 3 more, 2 each time, at most 7),
 *  how far they see and shoot (they come for him: further than a daaku on guard), how far round the well they stand */
const WAVE_DELAY = 6;
const HUNT_SIGHT = 95, HUNT_RANGE = 70;
const HUNT_RING = KUAN.r + 16;
/**
 * The new leaders' colours: the checked gamchha's red turned to `hue` (its blue check turned as far; -1: a white one),
 * and the olive waistcoat repainted [hue, saturation, how much of its brightness it keeps]. The first leader wears his own.
 */
export const PALETTE: { name: string; hue: number; vest: [number, number, number] }[] = [
  { name: 'green', hue: 125, vest: [0, 0, 0.45] },
  { name: 'blue', hue: 212, vest: [352, 0.6, 0.9] },
  { name: 'saffron', hue: 28, vest: [222, 0.55, 0.85] },
  { name: 'purple', hue: 282, vest: [0, 0, 0.85] },
  { name: 'yellow', hue: 52, vest: [22, 0.65, 0.6] },
  { name: 'teal', hue: 176, vest: [28, 0.55, 0.7] },
  { name: 'white', hue: -1, vest: [0, 0.75, 0.8] },
];
const _q = new THREE.Quaternion();
const _goal = new THREE.Vector3(), _from = new THREE.Vector3();
const _m = new THREE.Matrix4();

interface Daaku {
  a: Actor;
  rig: Rider;
  gun: THREE.Object3D;
  hand: THREE.Object3D | null; index: THREE.Object3D | null; arm: THREE.Object3D | null; spine: THREE.Object3D | null;
  left: THREE.Object3D | null; leftTip: THREE.Object3D | null;   // the left hand, under the fore-end
  head: THREE.Object3D | null; top: THREE.Object3D | null;
  x: number; y: number; z: number; heading: number;
  post: [number, number]; postHeading: number;
  leader: boolean; onStage: boolean;
  /** keeps his place (a story's: the man holding a hostage): turns and shoots, never goes after him */
  stay: boolean;
  /** (a hunting gang's) takes no cover: runs at him and shoots where he can see him */
  rush: boolean;
  alert: number;                  // s left of being after Ramu
  seen: [number, number];         // where he was last seen or heard
  sees: boolean; lookT: number;   // can see him (checked every so often)
  fireT: number;                  // s to his next shot
  aimW: number;
  flinch: number;
  hits: number;
  out: boolean; fwd: boolean; sweep: boolean; kvx: number; kvz: number;
  key: number;                    // a count for the one-shot clips' keys
  shots: number;                  // his shots so far (each one plays the kick: the clip's key)
  aimFace: number | null;         // aimed: the heading that puts the barrels on Ramu (the clip turns him side-on to them)
  /** the bones changed after the clip posed them (the chest's tilt, the fingers): as the clip left them, and as changed.
   *  A bone the clip leaves still has no track in the file, so the clip never sets it back: undone before each pose */
  edits: { bone: THREE.Object3D; base: THREE.Quaternion; now: THREE.Quaternion }[];
  /** which wave he came with (1: those there from the start); a hunter (a wave after the first) knows where Ramu is */
  wave: number; hunter: boolean;
  /** where round the well he makes for while Ramu is up on it (rad), and how long he has been held up getting anywhere */
  ringA: number; stuckT: number;
  /** held up: a step aside first (where, for how long), each time the other way */
  detour: [number, number]; detourT: number; side: number;
  /** a body cleared away (two waves on): out of the scene, its place in `men` taken by the next one to come */
  gone: boolean;
  /** in a fight among cover (a story's gang, `Daakus.cover`): the place he is behind, going there, down behind it, or up
   *  and shooting; s left of it; how many times up from this place; how far down he is (0 up .. 1 crouched) */
  cov: [number, number] | null; covPhase: 'go' | 'duck' | 'peek'; covT: number; covN: number; duck: number;
  /** the body he wears (how tall he stands); a katta's kick just after a shot (1 .. 0) */
  rigName: RigName; kick: number;
}

/** a desi katta (stage 4's gang): its origin in the right fist, the barrel along +z; the muzzle */
const KATTA_MUZZLE = new THREE.Vector3(0, 0.05, 0.2);
/** the pistol clip held where the arm is out level (it raises, fires and lowers: stage2h.ts aimPose) */
const PISTOL_AIM_T = 0.9;

/** a desi katta, made here: a pipe of a barrel on a filed iron frame, the hammer, the trigger in its guard, a wooden grip
 *  (origin in the fist, as the guns are, the barrel along +z) */
function kattaModel(): THREE.Group {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: '#2b2a28', metalness: 0.75, roughness: 0.45 });
  const wood = new THREE.MeshStandardMaterial({ color: '#5a3820', roughness: 0.8 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0): void => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o);
  };
  add(new THREE.CylinderGeometry(0.011, 0.012, 0.15, 10).rotateX(Math.PI / 2), iron, 0, 0.05, 0.125);    // the barrel
  add(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 10).rotateX(Math.PI / 2), iron, 0, 0.05, 0.06);     // its breech ring
  add(new THREE.BoxGeometry(0.022, 0.04, 0.1), iron, 0, 0.042, 0.015);                                  // the frame
  add(new THREE.BoxGeometry(0.008, 0.022, 0.012), iron, 0, 0.074, -0.03, -0.5);                         // the hammer
  add(new THREE.TorusGeometry(0.014, 0.003, 4, 10, Math.PI).rotateY(Math.PI / 2), iron, 0, 0.022, 0.02, Math.PI); // the guard
  add(new THREE.BoxGeometry(0.004, 0.016, 0.004), iron, 0, 0.016, 0.018, 0.3);                          // the trigger
  add(new THREE.BoxGeometry(0.026, 0.095, 0.034), wood, 0, -0.005, -0.03, 0.32);                        // the grip
  return g;
}

export class Daakus implements Targets {
  readonly group = new THREE.Group();
  private men: Daaku[] = [];
  /** a bullet of theirs hit Ramu: how hard */
  onHurt: (dmg: number) => void = () => {};
  /** their shot: the flash, the streak, the bang (Gun.shotFx) */
  onShot: (muzzle: THREE.Vector3, end: THREE.Vector3, loud: number, flesh: boolean, streak: boolean) => void = () => {};
  /** a shot about to fly: true takes it (it lands, `land`, when the taker says: the bullet cam); the shot that opens the ambush */
  onFiring: ((muzzle: THREE.Vector3, end: THREE.Vector3, land: () => void) => boolean) | null = null;
  /** a leader is dead (the next wave comes WAVE_DELAY s later) */
  onLeaderDown: () => void = () => {};
  /** a wave on its way: its number (2 on), its leader's colours (a PALETTE name) */
  onWave: (n: number, colour: string) => void = () => {};
  /** the wave now (1: the gang there from the start) */
  wave = 1;
  private nextWaveT = -1;
  /** the next wave is on its way (the last leader down) */
  get coming(): boolean { return this.nextWaveT > 0; }
  /** the newest leader's colours (a PALETTE name; '' the first, in his own) */
  get colour(): string { return this.wave > 1 ? PALETTE[(this.wave - 2) % PALETTE.length].name : ''; }
  private street: [number, number][] = [];
  /**
   * A story's fight among cover (stage 2's chairs): places to get down behind (world x, z). Once after Ramu, a man (not
   * one who keeps his place) runs from one to another, gets down behind it, comes up to shoot a few times, then moves on.
   * The rows of chairs are solid low walls (bsPark.ts), so a bullet at a man down behind one stops in the chairs.
   */
  cover: [number, number][] = [];
  /** the way round things between two places (world): where to make for first, or null (straight) */
  route: ((from: THREE.Vector3, to: THREE.Vector3) => THREE.Vector3 | null) | null = null;
  /** nobody sees Ramu (a hostage taken: the gang's eyes on her, not on the crowd) till this is false */
  blind = false;
  /** how far a man sees Ramu from and shoots from (a story's gang on open ground: further) */
  sightRange = SIGHT;
  shootRange = SHOOT_RANGE;
  /**
   * Out to kill him (a story's last fight): they always know where he is, come at him from cover to nearer cover (or
   * straight at him: `rush`), and shoot from as far as they see him
   */
  hunt = false;
  /** a katta each, not the TOZ (a story's gang off the street: stage 4's): aimed out at arm's length */
  private katta = false;
  private gunScene: THREE.Object3D | null = null;

  private constructor(private world: CollisionWorld, private ramu: Ramu) {}

  /**
   * The gang: `street` places to stand on the way (footpath corners), `aisles` in the mela; the leader and two of his
   * men down in the well. `from`: where Ramu starts (nobody stands right on top of him).
   */
  static async create(world: CollisionWorld, ramu: Ramu, street: [number, number][], aisles: [number, number][], from: [number, number]): Promise<Daakus> {
    const g = new Daakus(world, ramu);
    const gate: [number, number] = [-151, 330];
    // on the way: footpath corners within 45 m of the line from his start to the mela's gate, past the first 50 m
    const onWay = street.filter(([x, z]) => {
      const ax = gate[0] - from[0], az = gate[1] - from[1], l2 = ax * ax + az * az;
      const k = Math.max(0, Math.min(1, ((x - from[0]) * ax + (z - from[1]) * az) / l2));
      return Math.hypot(x - from[0] - ax * k, z - from[1] - az * k) < 45 && Math.hypot(x - from[0], z - from[1]) > 50;
    });
    const places = [...spread(onWay, 12, 22), ...spread(aisles, 8, 16)];
    // the stage: the leader at the middle of its front edge (the audience's side, toward the well), a man either side
    const mid = (STAGE.z0 + STAGE.z1) / 2;
    const well: [number, number][] = [[STAGE.x1 - 1.4, mid], [STAGE.x1 - 1.9, mid - 2.6], [STAGE.x1 - 1.9, mid + 2.6]];
    const n = places.length + well.length;
    const [men, boss, gunScene] = await Promise.all([makeActors(DAAKU_RIG, n - 1), makeActors(LEADER_RIG, 1),
      gltfLoader().loadAsync('models/toz.glb').then((x) => x.scene)]);
    const actors = [...men.slice(0, places.length), boss[0], ...men.slice(places.length)];   // the leader first in the well
    g.street = street;
    g.gunScene = gunScene;
    actors.forEach((a, i) => {
      const onStage = i >= places.length, leader = i === places.length;
      const [x, z] = onStage ? well[i - places.length] : places[i];
      const heading = onStage ? Math.atan2(KUAN.x - x, KUAN.z - z) : Math.random() * Math.PI * 2;   // (on the stage: toward the well, as aiming turns them)
      g.men.push(g.man(a, x, z, heading, leader, onStage, 1));
    });
    return g;
  }

  /**
   * A story's gang (stage 2's venue): men at the places given (`y`: up on something, the stage; `stay`: keeps his place),
   * awake from the start, no ambush and no waves. Their index in `men` is their index in `places`.
   */
  static async placed(world: CollisionWorld, ramu: Ramu, places: { x: number; z: number; heading: number; y?: number; stay?: boolean; leader?: boolean; rush?: boolean; look?: string }[],
    opts: { rig?: RigName; katta?: boolean } = {}): Promise<Daakus> {
    const g = new Daakus(world, ramu);
    g.katta = !!opts.katta;
    // (another body for all of them: each in his own look, the leader too)
    const own = opts.rig ? makeActors(opts.rig, places.length, false, places.some((p) => p.look) ? places.map((p) => p.look ?? '') : undefined) : null;
    const nBoss = own ? 0 : places.filter((p) => p.leader).length;
    const [men, boss, gunScene] = await Promise.all([own ?? makeActors(DAAKU_RIG, places.length - nBoss), nBoss ? makeActors(LEADER_RIG, nBoss) : Promise.resolve([]),
      g.katta ? Promise.resolve(kattaModel()) : gltfLoader().loadAsync('models/toz.glb').then((x) => x.scene)]);
    g.gunScene = gunScene;
    g.awake = true;
    g.endless = false;
    let mi = 0, bi = 0;
    for (const p of places) {
      const d = g.man(p.leader && !own ? boss[bi++] : men[mi++], p.x, p.z, p.heading, !!p.leader, false, 1);
      d.rigName = opts.rig ?? (p.leader ? LEADER_RIG : DAAKU_RIG);
      if (p.y !== undefined) d.y = p.y;
      d.stay = !!p.stay;
      d.rush = !!p.rush;
      g.men.push(d);
    }
    return g;
  }

  /** no more waves after a leader goes down (a story's gang) */
  private endless = true;

  /** man `i` is down */
  isOut(i: number): boolean { return !!this.men[i]?.out; }
  /** man `i`'s place now (world) */
  at(i: number, out: THREE.Vector3): THREE.Vector3 { const d = this.men[i]; return out.set(d.x, d.y, d.z); }
  /** man `i` after Ramu now (seen him or heard a shot), as if he had seen him there */
  rouse(i: number): void { const d = this.men[i]; if (!d || d.out) return; d.alert = ALERT; d.seen = [this.ramu.position.x, this.ramu.position.z]; }

  /** a daaku in `a`'s body at (x, z), with his gun */
  private man(a: Actor, x: number, z: number, heading: number, leader: boolean, onStage: boolean, wave: number): Daaku {
    const body = a.root.children[0];
    const rig = new Rider(body);
    const gun = this.gunScene!.clone();
    gun.traverse((o) => { o.castShadow = true; });
    this.group.add(a.root, gun);
    const y = this.world.floorAt(x, z, onStage ? 3 : 0.6);
    a.play('idle', 0.9 + Math.random() * 0.2, 0);
    a.update(Math.random() * 3);
    return {
      a, rig, gun,
      hand: findBone(body, 'RightHand'), index: findBone(body, 'RightHandIndex1'), arm: findBone(body, 'RightArm'),
      spine: findBone(body, 'Spine1') ?? findBone(body, 'Spine'), head: findBone(body, 'Head'), top: findBone(body, 'HeadTop_End'),
      left: findBone(body, 'LeftHand'), leftTip: findBone(body, 'LeftHandMiddle1'),
      x, y, z, heading, post: [x, z], postHeading: heading, leader, onStage, stay: false, rush: false,
      alert: 0, seen: [x, z], sees: false, lookT: Math.random() * 0.3, fireT: 1 + Math.random() * 2, aimW: 0, flinch: 0,
      hits: 0, out: false, fwd: false, sweep: false, kvx: 0, kvz: 0, key: 0, shots: 0, aimFace: null, edits: [],
      wave, hunter: wave > 1, ringA: 0, stuckT: 0, gone: false, detour: [x, z], detourT: 0, side: 1,
      cov: null, covPhase: 'go', covT: 0, covN: 0, duck: 0,
      rigName: leader ? LEADER_RIG : DAAKU_RIG, kick: 0,
    };
  }

  /**
   * The next wave: a leader in the next colours and 2 more men each time (at most 7), up the road outside the mela's
   * gate (40-110 m from it, out of Ramu's way); the bodies of two waves back cleared away, their places reused.
   */
  private async spawnWave(): Promise<void> {
    const w = ++this.wave;
    const pal = PALETTE[(w - 2) % PALETTE.length];
    for (const d of this.men) {
      if (d.out && !d.gone && d.wave <= w - 2) { d.gone = true; this.group.remove(d.a.root, d.gun); }
    }
    const n = Math.min(1 + 2 * w - 2, 7);                 // (wave 2: 3 men; 3: 5; then 7)
    const R = this.ramu.position;
    const out = this.street.filter(([x, z]) => !inMela(x, z, 4) && Math.hypot(x - GATE.x, z - GATE.z) > 40 &&
      Math.hypot(x - GATE.x, z - GATE.z) < 110 && Math.hypot(x - R.x, z - R.z) > 35);
    let spots = spread(out, n + 1, 6);
    if (spots.length < n + 1) spots = Array.from({ length: n + 1 }, (_, i) => [GATE.x + (i - n / 2) * 2.5, GATE.z + 40 + (i % 2) * 4] as [number, number]);
    const [men, boss] = await Promise.all([makeActors(DAAKU_RIG, n), makeTinted(LEADER_RIG, pal.name, (im, iw, ih) => tint(im, iw, ih, pal))]);
    [boss, ...men].forEach((a, i) => {
      const [x, z] = spots[i % spots.length];
      const d = this.man(a, x, z, Math.atan2(GATE.x - x, GATE.z - z), i === 0, false, w);
      d.alert = ALERT;
      d.ringA = Math.atan2(GATE.x - KUAN.x, GATE.z - KUAN.z) + (i - n / 2) * 0.45;   // fanned out round the gate's side of the well
      d.fireT = 1.5 + Math.random() * 2;
      const free = this.men.findIndex((m) => m.gone);
      if (free >= 0) this.men[free] = d; else this.men.push(d);
    });
    this.onWave(w, pal.name);
  }

  /**
   * Where a hunter makes for: through the mela's gate when he and Ramu are on its two sides; up on the well, his place
   * on the ring round it (where he can see up onto the gallery); else Ramu himself
   */
  private goal(d: Daaku): [number, number] {
    const R = this.ramu.position, rIn = inMela(R.x, R.z), dIn = inMela(d.x, d.z);
    if (rIn !== dIn) {
      const inPt: [number, number] = [GATE.x, GATE.z - 6], outPt: [number, number] = [GATE.x, GATE.z + 5];
      const atGate = Math.abs(d.x - GATE.x) < GATE.half + 1.5 && Math.abs(d.z - GATE.z) < 6.5;
      return dIn ? (atGate ? [GATE.x, GATE.z + 8] : inPt) : (atGate ? [GATE.x, GATE.z - 9] : outPt);
    }
    if (rIn && R.y > 4 && Math.hypot(R.x - KUAN.x, R.z - KUAN.z) < KUAN.r + 6) {
      return [KUAN.x + Math.sin(d.ringA) * HUNT_RING, KUAN.z + Math.cos(d.ringA) * HUNT_RING];
    }
    return [R.x, R.z];
  }

  /** how many are still standing */
  get left(): number { return this.men.filter((d) => !d.out).length; }
  /** where the leader is (or lies) */
  get leaderAt(): [number, number] {
    // the newest wave's leader (between waves, where the last one lies; the next comes in at the gate)
    if (this.nextWaveT > 0) return [GATE.x, GATE.z];
    const l = this.men.filter((d) => d.leader && !d.gone).sort((a, b) => b.wave - a.wave)[0];
    return l ? [l.x, l.z] : [KUAN.x, KUAN.z];
  }

  /** the ambush sprung: the three on the stage see (and shoot) as far as the well */
  awake = false;
  /** hold fire (a cutscene): they aim but do not shoot */
  holdFire = false;

  /** the leader (on the stage), for a camera: where he stands, which way he faces, his head */
  get leader(): { position: THREE.Vector3; facing: number; headPosition(out: THREE.Vector3): boolean } {
    const d = this.men.find((m) => m.leader)!;
    return { position: new THREE.Vector3(d.x, d.y, d.z), facing: d.heading, headPosition: (o) => { if (!d.head) return false; d.head.getWorldPosition(o); return true; } };
  }

  /** the three on the stage, standing: their heads (for a camera that frames them) */
  stageHeads(): THREE.Vector3[] {
    return this.men.filter((d) => d.onStage && !d.out && d.head).map((d) => d.head!.getWorldPosition(new THREE.Vector3()));
  }

  /** shot `i` of these Targets is the leader's */
  isLeader(i: number): boolean { return !!this.men[i]?.leader; }
  /** would one more bullet put man `i` down (`head`: in the head) */
  wouldDie(i: number, head: boolean): boolean { const d = this.men[i]; return !!d && !d.out && (head || d.hits + 1 >= (d.leader ? 3 : 2)); }

  /** the ambush sprung: the three on the stage appear, wake, turned on Ramu and aiming (they hold fire: holdFire) */
  reveal(): void {
    this.awake = true;
    const R = this.ramu.position;
    for (const d of this.men) {
      if (!d.onStage || d.out) continue;
      d.alert = ALERT * 4; d.sees = true; d.seen = [R.x, R.z]; d.lookT = 0.5;
      d.heading = Math.atan2(-(R.x - d.x), -(R.z - d.z)) + Math.PI;
      d.fireT = 2.5 + Math.random();
    }
  }

  /** the ambush's first shot: one of the leader's men, at Ramu (`hit` false: it misses) */
  openFire(hit = true): void {
    const R = this.ramu.position;
    const m = this.men.find((d) => d.onStage && !d.leader && !d.out) ?? this.men.find((d) => d.onStage && !d.out);
    if (m) this.fire(m, Math.hypot(R.x - m.x, R.y + 1.3 - m.y - 1.4, R.z - m.z), hit);
  }

  /** the three on the stage, aimed (for the shot that opens the ambush) */
  get stageAimed(): boolean { return this.men.every((d) => !d.onStage || d.out || d.aimW > 0.9); }

  /** Ramu knocked out and back at the start: they lose him */
  calm(): void { for (const d of this.men) { d.alert = 0; d.sees = false; } }

  update(dt: number): void {
    const R = this.ramu.position, chestY = this.chestY();
    if (this.nextWaveT > 0 && (this.nextWaveT -= dt) <= 0) void this.spawnWave();
    for (const d of this.men) {
      if (d.gone) continue;
      // the stage's three are not there at all before the ambush
      d.a.root.visible = !(d.onStage && !this.awake);
      if (!d.a.root.visible) { d.gun.visible = false; continue; }
      if (d.out) { this.lying(d, dt); continue; }
      const dx = R.x - d.x, dz = R.z - d.z, dh = Math.hypot(dx, dz), d3 = Math.hypot(dh, chestY - (d.y + 1.4));
      // can he see Ramu? (every so often: a ray from his eyes to Ramu's chest)
      if ((d.lookT -= dt) <= 0) {
        d.lookT = 0.25 + Math.random() * 0.1;
        const sight = d.onStage ? (this.awake ? STAGE_RANGE : 0) : d.hunter ? HUNT_SIGHT : this.sightRange;   // (the stage's three see nobody before the ambush)
        d.sees = !this.blind && d3 < sight && this.clear(d.x, d.y + 1.55, d.z, R.x, chestY, R.z) && !this.ramu.knockedOut;
        if (d.sees) { d.alert = ALERT; d.seen = [R.x, R.z]; }
      }
      if (this.hunt && !this.blind && !this.ramu.knockedOut) {                       // (they know where he is)
        d.alert = ALERT;
        if (d.rush && d.detourT > 0) { d.detourT -= dt; d.seen = d.detour; }        // (a rusher held up: a step aside first)
        else if (!d.sees) d.seen = [R.x, R.z];
      }
      if (d.alert > 0) d.alert = Math.max(this.cover.length && !this.blind ? 0.5 : 0, d.alert - dt);   // (in a fight among cover: they know he is about)
      if (d.hunter) {                                                   // (a wave: they know where he is)
        d.alert = ALERT;
        if (d.detourT > 0) { d.detourT -= dt; d.seen = d.detour; }
        else if (!d.sees) d.seen = this.goal(d);
      }
      d.flinch = Math.max(0, d.flinch - dt);
      d.kick = Math.max(0, d.kick - dt * 7);

      let speed = 0, aiming = false, face = d.heading;
      const covering = this.cover.length > 0 && d.alert > 0 && !d.onStage && !d.stay && !d.hunter && !d.rush;
      if (covering) ({ speed, aiming, face } = this.takeCover(d, dt, d3));
      else if (d.alert > 0 && d.sees && d3 < (d.onStage ? STAGE_RANGE : d.hunter ? HUNT_RANGE : d.rush ? Math.min(this.shootRange, 26) : this.shootRange)) {
        // he can see him, near enough: stand, face him, shoot
        aiming = true;
        face = d.aimW > 0.5 && d.aimFace !== null ? d.aimFace : Math.atan2(-dx, -dz) + Math.PI;   // (a heading h faces -sin h, -cos h)
        if (!this.holdFire && (d.fireT -= dt) <= 0 && d.flinch <= 0 && Math.abs(wrap(face - d.heading)) < 0.35 && d.aimW > 0.8) {
          this.fire(d, d3);
          d.fireT = (d.leader ? 1.0 : 1.4) + Math.random() * 1.3;
        }
      } else if (d.alert > 0 && !d.onStage && !d.stay) {
        // after him: to where he was last seen (or heard), round what is in the way
        const via = this.route?.(_from.set(d.x, d.y, d.z), _goal.set(d.seen[0], d.y, d.seen[1]));
        const tx = (via ? via.x : d.seen[0]) - d.x, tz = (via ? via.z : d.seen[1]) - d.z, l = Math.hypot(tx, tz);
        if (l > 2.5 || (via && l > 0.2)) {
          speed = d.flinch > 0 ? 0 : RUN;
          face = Math.atan2(-tx, -tz) + Math.PI;
          const s = Math.min(speed * dt, l);
          let nx = d.x + (tx / l) * s, nz = d.z + (tz / l) * s;
          [nx, nz] = this.world.resolve(nx, nz, 0.3, d.y);
          // a hunter held up (a stall, a ride's fence in the way): round the well a little, another way there
          if ((d.hunter || (this.hunt && d.rush)) && s > 0.01) {
            d.stuckT = Math.hypot(nx - d.x, nz - d.z) < s * 0.3 ? d.stuckT + dt : Math.max(0, d.stuckT - dt);
            if (d.stuckT > 0.8) {
              // a few metres aside (square to the way he was going, back a little), then on again; round the ring too
              d.stuckT = 0; d.ringA += 0.7; d.side = -d.side;
              const k = 4 + Math.random() * 3;
              d.detour = [d.x + (-tz / l) * k * d.side - (tx / l) * 1.5, d.z + (tx / l) * k * d.side - (tz / l) * 1.5];
              d.detourT = 1.6;
            }
          }
          d.x = nx; d.z = nz;
          d.y = this.world.floorAt(d.x, d.z, d.y + 0.6);
        } else if (d.hunter) d.ringA += 0.5 * dt;          // there and no sight of him: round the ring until there is
        else d.alert = Math.min(d.alert, 3);           // nobody there: a look round, then back to waiting
      } else if (d.alert > 0) {
        face = Math.atan2(-dx, -dz) + Math.PI;            // (on the stage: turned toward him, waiting for a sight of him)
      } else if (!d.onStage && !d.stay && Math.hypot(d.post[0] - d.x, d.post[1] - d.z) > 1.5) {
        // nothing going on: back to his place, walking (round what is in the way)
        const via = this.route?.(_from.set(d.x, d.y, d.z), _goal.set(d.post[0], d.y, d.post[1]));
        const tx = (via ? via.x : d.post[0]) - d.x, tz = (via ? via.z : d.post[1]) - d.z, l = Math.hypot(tx, tz) || 1;
        speed = 1.4;
        face = Math.atan2(-tx, -tz) + Math.PI;
        let nx = d.x + (tx / l) * speed * dt, nz = d.z + (tz / l) * speed * dt;
        [nx, nz] = this.world.resolve(nx, nz, 0.3, d.y);
        d.x = nx; d.z = nz;
        d.y = this.world.floorAt(d.x, d.z, d.y + 0.6);
      } else face = d.postHeading;
      d.heading += wrap(face - d.heading) * Math.min(1, dt * (aiming ? 9 : 6));
      d.aimW += ((aiming ? 1 : 0) - d.aimW) * Math.min(1, dt * 8);
      d.duck += ((covering && d.covPhase === 'duck' && speed === 0 ? 1 : 0) - d.duck) * Math.min(1, dt * 7);
      this.keepApart(d);

      // the body
      if (d.flinch > 0) d.a.once('hit2', 'hit' + d.key, 1.4);
      else if (aiming && this.katta) d.a.holdAt('shotting_pistol', PISTOL_AIM_T, 0.15);   // the arm out at him (the kick: the gun's own)
      else if (aiming) d.a.once('rifle_fire', 'rifle' + d.shots, 1, 0.15);   // up to the shoulder, then held; a shot: the kick again
      else if (d.duck > 0.5 && speed === 0) d.a.play('crouch', 1, 0.2);         // down behind the chairs
      else d.a.move(speed);
      this.place(d);
      for (const e of d.edits) e.bone.quaternion.copy(e.base);      // last frame's changes undone before the clip poses him
      const posed = d.a.update(dt);
      if (posed) {
        d.edits.length = 0;
        if (d.aimW > 0.05) this.aimChest(d, R.x, chestY, R.z); else d.aimFace = null;
        // the fingers closed on the gun: the right round the stock's wrist, the left (aimed) cradling the fore-end
        this.edit(d, /RightHand(Index|Middle|Ring|Pinky|Thumb)\d$/, () => d.rig.grip('Right', 1));
        if (d.aimW > 0.05 && !this.katta) this.edit(d, /LeftHand(Index|Middle|Ring|Pinky|Thumb)\d$/, () => d.rig.grip('Left', 0.75 * d.aimW));
      } else for (const e of d.edits) e.bone.quaternion.copy(e.now);   // not posed this frame: as changed last time
      this.hold(d, R.x, chestY, R.z);
    }
  }

  // ---- Targets: Ramu's bullets ----

  shoot(o: THREE.Vector3, dir: THREE.Vector3, max: number): { i: number; t: number; head: boolean } | null {
    let best: { i: number; t: number; head: boolean } | null = null;
    const h2 = dir.x * dir.x + dir.z * dir.z;
    if (h2 < 1e-6) {
      // straight down (from the well's gallery): whoever is right under it
      this.men.forEach((d, i) => {
        if (d.out || d.gone || (d.onStage && !this.awake) || Math.hypot(d.x - o.x, d.z - o.z) > 0.25) return;
        const t = (o.y - (d.y + this.tall(d))) / -dir.y;
        if (t > 0 && t < max && (!best || t < best.t)) best = { i, t, head: true };
      });
      return best;
    }
    const R = 0.26;
    this.men.forEach((d, i) => {
      if (d.out || d.gone || (d.onStage && !this.awake)) return;
      const cx = d.x - o.x, cz = d.z - o.z;
      const tc = (cx * dir.x + cz * dir.z) / h2;
      if (tc < 0) return;
      const mx = cx - dir.x * tc, mz = cz - dir.z * tc, m2 = mx * mx + mz * mz;
      // a steep shot (down into the well) meets the body's top first: its way through the cylinder, top to bottom
      if (m2 > R * R) return;
      const half = Math.sqrt((R * R - m2) / h2);
      const tall = this.tall(d) * (1 - 0.38 * d.duck);          // (down behind cover: a crouch is little more than a metre)
      // head or body by where the line passes the body's middle (what the crosshair was on), not where it first touches
      // (from above, steeply, that is always the top of the head)
      const yMid = o.y + dir.y * tc - d.y;
      for (const t of [tc - half, tc, tc + half]) {
        if (t < 0 || t > max || (best && t >= best.t)) continue;
        const y = o.y + dir.y * t - d.y;
        if (y < 0 || y > tall) continue;
        best = { i, t, head: (yMid >= 0 && yMid <= tall ? yMid : y) > tall * 0.85 };
        break;
      }
    });
    return best;
  }

  shot(i: number, dir: THREE.Vector3, head: boolean): 'dead' | 'hurt' {
    const d = this.men[i];
    d.hits++;
    d.alert = ALERT;
    d.seen = [this.ramu.position.x, this.ramu.position.z];
    const fx = -Math.sin(d.heading), fz = -Math.cos(d.heading);
    const fromBehind = fx * dir.x + fz * dir.z > 0.2;
    if (head || d.hits >= (d.leader ? 3 : 2)) {
      d.out = true;
      d.fwd = fromBehind;
      d.sweep = !head && !fromBehind;
      if (!fromBehind) d.heading = Math.atan2(dir.x, dir.z);
      d.kvx = dir.x * 0.6; d.kvz = dir.z * 0.6;
      d.aimW = 0;
      if (d.leader) { this.onLeaderDown(); if (this.endless && this.nextWaveT <= 0) this.nextWaveT = WAVE_DELAY; }
      return 'dead';
    }
    d.flinch = 0.55;
    d.key++;
    d.fireT = Math.max(d.fireT, 0.9);
    return 'hurt';
  }

  chestOf(i: number, out: THREE.Vector3): THREE.Vector3 { return this.men[i].a.chest(out); }

  scare(x: number, z: number, r: number): void {
    for (const d of this.men) {
      if (d.out || d.gone || Math.hypot(d.x - x, d.z - z) > r || (d.onStage && !this.awake)) continue;   // (the stage's three wait for him at the well)
      d.alert = ALERT;
      if (!d.sees) d.seen = [x, z];
    }
  }

  // ---- inside ----

  private tall(d: Daaku): number { return rigHeight(d.rigName) * (d.a.root.children[0]?.scale.y ?? 1); }

  /** where they shoot at: his chest, standing or down in a crouch */
  private chestY(): number { return this.ramu.position.y + (this.ramu.crouched ? 0.78 : 1.3); }

  /** a man fighting from cover: the way there, down behind it, up to shoot; `d3` how far Ramu is */
  private takeCover(d: Daaku, dt: number, d3: number): { speed: number; aiming: boolean; face: number } {
    const R = this.ramu.position, toR = Math.atan2(-(R.x - d.x), -(R.z - d.z)) + Math.PI;
    if (!d.cov) this.pickCover(d);
    if (d.covPhase === 'go') {
      const c = d.cov!, goal = _goal.set(c[0], d.y, c[1]);
      const via = this.route?.(_from.set(d.x, d.y, d.z), goal) ?? goal;
      const tx = via.x - d.x, tz = via.z - d.z, l = Math.hypot(tx, tz), left = Math.hypot(c[0] - d.x, c[1] - d.z);
      if (left > 0.3 && (d.covT -= dt) > 0) {
        const sp = d.flinch > 0 ? 0 : COVER_RUN, st = Math.min(sp * dt, l);
        let nx = d.x + (tx / (l || 1)) * st, nz = d.z + (tz / (l || 1)) * st;
        [nx, nz] = this.world.resolve(nx, nz, 0.3, d.y);
        d.x = nx; d.z = nz;
        d.y = this.world.floorAt(d.x, d.z, d.y + 0.6);
        return { speed: sp, aiming: false, face: l > 0.05 ? Math.atan2(-tx, -tz) + Math.PI : toR };
      }
      // (hunting and no sight of him from here: straight on to the next place)
      if (this.hunt && !d.sees) { this.pickCover(d); return { speed: 0, aiming: false, face: toR }; }
      d.covPhase = 'duck'; d.covT = 0.7 + Math.random() * 1.1;
    }
    d.covT -= dt;
    if (d.covPhase === 'duck') {
      if (d.covT <= 0) { d.covPhase = 'peek'; d.covT = 1.8 + Math.random() * 1.7; d.fireT = Math.min(d.fireT, 0.45 + Math.random() * 0.5); }
      return { speed: 0, aiming: false, face: toR };
    }
    // up: a shot or two at him if he can be seen, then down again (or off to another place)
    if (d.covT <= 0) {
      if (++d.covN >= 2 + Math.floor(Math.random() * 2) || !d.sees) this.pickCover(d);
      else { d.covPhase = 'duck'; d.covT = 0.9 + Math.random() * 1.4; }
      return { speed: 0, aiming: false, face: toR };
    }
    if (!d.sees || d3 > this.shootRange) return { speed: 0, aiming: false, face: toR };
    const face = d.aimW > 0.5 && d.aimFace !== null ? d.aimFace : toR;
    if (!this.holdFire && (d.fireT -= dt) <= 0 && d.flinch <= 0 && Math.abs(wrap(face - d.heading)) < 0.35 && d.aimW > 0.8) {
      this.fire(d, d3);
      d.fireT = 1.3 + Math.random() * 1.3;
    }
    return { speed: 0, aiming: true, face };
  }

  /** the next place to fight from: a few metres on, behind chairs between him and Ramu, not too near him, nobody else's */
  private pickCover(d: Daaku): void {
    const R = this.ramu.position, seen = d.seen;
    let best: [number, number] | null = null, bs = -1e9;
    for (const c of this.cover) {
      const dd = Math.hypot(c[0] - d.x, c[1] - d.z), dr = Math.hypot(c[0] - seen[0], c[1] - seen[1]);
      if (dd < 1.2 || dd > (this.hunt ? 20 : 10) || dr < (this.hunt ? 7 : 4.5)) continue;
      if (this.hunt && dr > Math.hypot(d.x - seen[0], d.z - seen[1]) - (d.sees ? -2 : 5)) continue;   // (hunting: nearer him; out of sight of him, much nearer)
      if (this.men.some((o) => o !== d && !o.out && !o.gone && o.cov && Math.hypot(o.cov[0] - c[0], o.cov[1] - c[1]) < 1.3)) continue;
      // something low between (down: covered) and nothing tall (up: he can see over it)
      const low = this.world.fireLine(R.x, R.y + 1.25, R.z, c[0], d.y + 0.55, c[1]) < 0.97;
      const score = (low ? 6 : 0) - Math.abs(dr - (this.hunt ? 13 : 11)) * 0.5 - dd * 0.25 + Math.random() * 2.5;
      if (score > bs) { bs = score; best = c; }
    }
    // (hunting, nowhere nearer to hide: a run of a few metres straight at him)
    const far = Math.hypot(seen[0] - d.x, seen[1] - d.z);
    if (!best && this.hunt && far > 14) {
      const via = this.route?.(_from.set(d.x, d.y, d.z), _goal.set(seen[0], d.y, seen[1]));
      const tx = (via ? via.x : seen[0]) - d.x, tz = (via ? via.z : seen[1]) - d.z, l = Math.hypot(tx, tz) || 1, k = Math.min(10, l, far - 12) / l;
      best = [d.x + tx * k, d.z + tz * k];
    }
    d.cov = best ?? [d.x, d.z];
    d.covPhase = 'go'; d.covT = 7; d.covN = 0;
  }

  /** nothing between the two points to see through (a sheet blocks a look, though not a bullet) */
  private clear(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    return this.world.sightLine(x0, y0, z0, x1, y1, z1) >= 0.98;
  }

  private place(d: Daaku): void {
    d.a.root.position.set(d.x, d.y, d.z);
    d.a.root.quaternion.setFromAxisAngle(UP, d.heading);
  }

  /** a body: the fall (face down if shot in the back, swept off the feet if in the chest, else knocked out), then still */
  private lying(d: Daaku, dt: number): void {
    if (Math.hypot(d.kvx, d.kvz) > 0.05) {
      [d.x, d.z] = this.world.resolve(d.x + d.kvx * dt, d.z + d.kvz * dt, 0.3, d.y);
      d.kvx *= Math.exp(-3 * dt); d.kvz *= Math.exp(-3 * dt);
    }
    if (d.fwd) d.a.once('fall2', 'out', 1.1);
    else if (d.sweep && d.a.has('fall_sweep')) d.a.once('fall_sweep', 'out', 1.3, 0.06);
    else d.a.once('fall', 'out', 1.25);
    this.place(d);
    d.a.update(dt);
    this.hold(d, 0, 0, 0);
  }

  /**
   * The barrels (his right fist to his left hand, under the fore-end) onto Ramu's chest. The clip stands him side-on to
   * them, so the turn left and right is his whole body's (`aimFace`: the heading that puts them on Ramu, turned to in
   * update); up and down, his chest tilts (at most MAX_TILT): a spine twisted all the way round folds him over.
   */
  private aimChest(d: Daaku, tx: number, ty: number, tz: number): void {
    if (!d.hand || !d.left || !d.spine || (this.katta && !d.arm)) return;
    d.a.root.updateMatrixWorld(true);
    // (a katta: the arm, shoulder to fist, is what points)
    const fist = (this.katta ? d.arm! : d.hand).getWorldPosition(new THREE.Vector3());
    const hands = (this.katta ? d.hand.getWorldPosition(new THREE.Vector3()) : this.leftGrip(d, new THREE.Vector3())).sub(fist);
    const want = new THREE.Vector3(tx, ty, tz).sub(fist);
    // the barrels' heading relative to his, now: the heading that would put them on Ramu
    const rel = wrap(Math.atan2(hands.x, hands.z) - d.heading);
    d.aimFace = wrap(Math.atan2(want.x, want.z) - rel);
    // the tilt: from the barrels' slope to the slope to Ramu, about the level line across the shot
    const slope = (v: THREE.Vector3) => Math.atan2(v.y, Math.hypot(v.x, v.z));
    const tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, slope(want) - slope(hands))) * d.aimW;
    const across = new THREE.Vector3(-want.z, 0, want.x).normalize();
    if (Math.abs(tilt) < 1e-3 || across.lengthSq() < 0.5) return;
    this.edit(d, null, () => {
      _q.setFromAxisAngle(across, tilt);
      const parent = d.spine!.parent!.getWorldQuaternion(new THREE.Quaternion());
      const world = d.spine!.getWorldQuaternion(new THREE.Quaternion()).premultiply(_q);
      d.spine!.quaternion.copy(parent.invert().multiply(world));
      d.spine!.updateMatrixWorld(true);
    }, [d.spine]);
  }

  /** a change to bones after the clip posed them, remembered so it can be undone before the next pose */
  private edit(d: Daaku, names: RegExp | null, change: () => void, bones?: THREE.Object3D[]): void {
    const list = bones ?? [];
    if (names) d.a.root.traverse((o) => { if (names.test(o.name)) list.push(o); });
    const base = list.map((b) => b.quaternion.clone());
    change();
    list.forEach((b, i) => d.edits.push({ bone: b, base: base[i], now: b.quaternion.clone() }));
  }

  /** where the left hand closes under the fore-end: the palm's middle */
  private leftGrip(d: Daaku, out: THREE.Vector3): THREE.Vector3 {
    d.left!.getWorldPosition(out);
    if (d.leftTip) out.lerp(d.leftTip.getWorldPosition(new THREE.Vector3()), 0.5);
    return out;
  }

  /**
   * The TOZ in his right fist. Aimed: along the line to his left hand (the clip holds it at the shoulder, the left hand
   * under the fore-end), turned the rest of the way onto Ramu. Carried (standing, walking, running): pointed low ahead of
   * him, from the right fist.
   */
  private hold(d: Daaku, tx: number, ty: number, tz: number): void {
    d.a.root.updateMatrixWorld(true);
    d.gun.visible = d.a.root.visible && !d.out;
    if (!d.gun.visible || !d.hand) return;
    const f = gunInFist(d.rig, d.hand, d.index);
    if (!f) return;
    if (this.katta) {
      // in the fist as the hand holds it; aimed, onto him, and up a little with each shot's kick
      const fwd = f.fwd.clone();
      if (d.aimW > 0.01) fwd.lerp(new THREE.Vector3(tx, ty, tz).sub(f.fist).normalize(), d.aimW).normalize();
      const up = f.up.clone().addScaledVector(fwd, -f.up.dot(fwd)).normalize();
      if (d.kick > 0) { fwd.addScaledVector(up, d.kick * 0.45).normalize(); up.addScaledVector(fwd, -up.dot(fwd)).normalize(); }
      _m.makeBasis(new THREE.Vector3().crossVectors(up, fwd), up, fwd);
      d.gun.position.copy(f.fist);
      d.gun.quaternion.setFromRotationMatrix(_m);
      return;
    }
    const ahead = new THREE.Vector3(-Math.sin(d.heading), 0, -Math.cos(d.heading));
    let fwd = ahead.clone().multiplyScalar(Math.cos(CARRY_DIP)).addScaledVector(UP, -Math.sin(CARRY_DIP));
    if (d.aimW > 0.01 && d.left) {
      const hands = this.leftGrip(d, new THREE.Vector3()).sub(f.fist).normalize();
      const aim = new THREE.Vector3(tx, ty, tz).sub(f.fist).normalize();
      fwd.lerp(hands.lerp(aim, 0.5), d.aimW).normalize();
    }
    const up = UP.clone().addScaledVector(fwd, -UP.dot(fwd)).normalize();
    _m.makeBasis(new THREE.Vector3().crossVectors(up, fwd), up, fwd);
    d.gun.position.copy(f.fist);
    d.gun.quaternion.setFromRotationMatrix(_m);
  }

  /** a shot at Ramu: a hit more often near (and from the leader), less when he runs; a miss goes past him */
  private fire(d: Daaku, dist: number, force?: boolean): void {
    d.gun.updateMatrixWorld(true);
    const muzzle = d.gun.localToWorld((this.katta ? KATTA_MUZZLE : TOZ_MUZZLE).clone());
    d.shots++;
    d.kick = 1;
    const R = this.ramu.position, chest = new THREE.Vector3(R.x, this.chestY(), R.z);
    let p = Math.max(0.1, Math.min(0.7, 0.78 - dist * 0.017));
    if (this.ramu.speed > 3) p *= 0.55;
    if (d.leader) p *= 1.15;
    const hit = force ?? Math.random() < p;
    let end: THREE.Vector3;
    if (hit) end = chest;
    else {
      // past him: off to a side by half a metre or more, on until it meets something (at most 30 m on)
      const dir = chest.clone().sub(muzzle).normalize();
      const side = new THREE.Vector3().crossVectors(dir, UP).normalize();
      const off = chest.clone().addScaledVector(side, (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.8)).addScaledVector(UP, (Math.random() - 0.4) * 0.8);
      const way = off.sub(muzzle).normalize();
      const far = muzzle.clone().addScaledVector(way, dist + 30);
      const f = this.world.fireLine(muzzle.x, muzzle.y, muzzle.z, far.x, far.y, far.z);
      end = muzzle.clone().lerp(far, Math.min(1, f));
    }
    const loud = Math.max(0, Math.min(0.9, 1.2 - dist / 45));
    const dmg = d.leader ? 14 : 9 + Math.round(Math.random() * 4);
    const land = () => { if (hit) this.onHurt(dmg); };
    const taken = !!this.onFiring?.(muzzle, end, land);
    this.onShot(muzzle, end, loud, hit, !taken);
    if (!taken) land();
  }

  /** not inside one another */
  private keepApart(d: Daaku): void {
    for (const o of this.men) {
      if (o === d || o.out) continue;
      const dx = d.x - o.x, dz = d.z - o.z, l = Math.hypot(dx, dz);
      if (l > 0.01 && l < 0.75) { d.x += (dx / l) * (0.75 - l) * 0.5; d.z += (dz / l) * (0.75 - l) * 0.5; }
    }
  }
}

function wrap(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** up to `n` of the places, each at least `gap` m from the others (in a random order) */
function spread(places: [number, number][], n: number, gap: number): [number, number][] {
  const out: [number, number][] = [];
  const pool = [...places].sort(() => Math.random() - 0.5);
  for (const p of pool) {
    if (out.length >= n) break;
    if (out.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= gap)) out.push(p);
  }
  return out;
}

/** the leader's texture in a wave's colours (PALETTE): the checked gamchha's red and blue turned, the olive waistcoat repainted */
function tint(im: CanvasImageSource, w: number, h: number, pal: (typeof PALETTE)[number]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(im, 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h), px = img.data;
  const turn = pal.hue < 0 ? 0 : pal.hue - 355;           // how far the red goes round (the blue check goes as far)
  const [vh, vs, vk] = pal.vest;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), d = mx - mn;
    if (mx < 0.08 || d < 0.04) continue;
    const s = d / mx, v = mx;
    let hue = mx === r ? ((gg - b) / d) % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4;
    hue = (hue * 60 + 360) % 360;
    let nh = hue, ns = s, nv = v;
    if ((hue >= 336 || hue <= 11) && s > 0.32 && v > 0.18) {            // the gamchha's red (the skin is yellower: 14-20)
      if (pal.hue < 0) { ns = s * 0.08; nv = Math.min(1, v * 1.5 + 0.15); } else { nh = (pal.hue + (hue > 180 ? hue - 355 : hue + 5) + 360) % 360; ns = Math.min(1, s * 1.25); nv = Math.min(1, v * 1.1); }
    } else if (hue >= 200 && hue <= 255 && s > 0.35) {                   // its blue check
      if (pal.hue < 0) { ns = s * 0.6; nv = v * 0.5; } else nh = (hue + turn + 720) % 360;
    } else if (hue >= 31 && hue <= 70 && s > 0.4 && v < 0.46) {           // the olive-brown waistcoat (the belts are redder: 25)
      nh = vh; ns = vs ? Math.min(1, vs * (0.7 + s * 0.6)) : 0; nv = v * vk;
    } else continue;
    // back to rgb
    const k = (n: number) => (n + nh / 60) % 6;
    const f = (n: number) => nv - nv * ns * Math.max(0, Math.min(k(n), 4 - k(n), 1));
    px[i] = f(5) * 255; px[i + 1] = f(3) * 255; px[i + 2] = f(1) * 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
