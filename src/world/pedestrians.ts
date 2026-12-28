import { FOOTPATHS } from './footpaths';
import * as THREE from 'three';
import { MapData } from './types';
import { Actor, CLIP_SECS, KICK_LANDS, makeActors, PUNCH_LANDS, RigName, rigHeight } from './actors';

/*
 Random pedestrians.
 A fixed pool of people is kept around the player: they walk the street network (footpath where a road
 has one, otherwise the edge of the carriageway), pick a random turn at each junction, pause now and then,
 and some just stand around. Anyone left far behind is moved to a street ahead / out of sight.
 They keep off the carriageway: on the footpath, or just off the road's edge where there is none. Where their way
 takes them over to the other side of a road (at a junction; now and then one turns back to go along the other side)
 they stop at the edge, wait until nothing coming will be there while they cross (roadClear: the traffic's), and walk
 straight over. The traffic stops for anybody in its way (props.ts Traffic.people).
 Meeting the player: brushed against, a person takes a step back and aside, waits a moment and walks on. Punched, they
 reel (take the punch), turn on him and hit back for a while. The third punch (the fifth, for a security guard) lays them
 out: they stay down, and are only put back on their feet somewhere else once the player is long gone.
 Everybody is a rigged model (see actors.ts): uncles, aunties, women in burqas, college girls and boys, and (in the mela only)
 security guards, each kind in several looks. Nobody starts a fight: the guards go for Ramu only where huntIf allows (inside
 the mela), anybody punched hits back, and an owner who catches him at their vehicle comes after him.
*/

const SPAWN_MIN = 60, SPAWN_MAX = 170, DESPAWN = 195; // metres from the player
const SIDEWALK_Y = 0.16;
/** a new way starting further than this across from where they are: they cross the road to it */
const CROSS_MIN = 1.6;
/** at a junction, the chance of turning back along the other side of the street (crossing it) */
const CROSS_BACK = 0.22;
/** m/s: the traffic going slower than this only nudges a walker aside (Ramu's vehicle knocks them down from 1.2) */
const KNOCK_TRAFFIC = 2.5;
// the guards run at the player and punch / kick (where huntIf allows)
const AGGRO = 14, CHASE = 3.4, REACH = 1.6, PUNCH_DMG = 8, KICK_DMG = 12;
// anybody else, once punched: hits back for a while (not as hard as a goon, and does not follow as far or as fast)
const ANGRY = 9, ANGRY_RANGE = 8, ANGRY_CHASE = 2.3, ANGRY_DMG = 0.6;
// somebody who caught Ramu at their vehicle: comes after him from far off, as fast and as hard as a guard
const GRUDGE_RANGE = 35;
/** who is in a crowd, as shares of it (the rest are uncles). No goons: nobody picks a fight with Ramu for nothing. */
export type Mix = Partial<Record<RigName, number>>;
export const STREET_MIX: Mix = { aunty: 0.14, girl: 0.18, boy: 0.16, burqa: 0.08 };
/** the mela's: the same, with its guards (they go for Ramu once he is in, see huntIf) */
export const MELA_MIX: Mix = { ...STREET_MIX, security: 0.12 };
const FLINCH = 0.95;          // seconds spent taking a punch
const TOUGH = 3;              // punches it takes to lay an ordinary person out
const OUT_SECS = 40, OUT_AWAY = 45;
const SHOT_R = 0.24;     // a body's radius to a bullet, m   // a laid-out person is put back on the streets after this long, once the player is this far off
// an attack: [the moment the blow lands, how long the whole thing takes], seconds. The rigged punch clip is played at
// ACTOR_PUNCH times its speed.
const ACTOR_PUNCH = 1.8, ACTOR_KICK = 1.5;
const ACTOR_ATK: [number, number] = [PUNCH_LANDS / ACTOR_PUNCH, CLIP_SECS.punch / ACTOR_PUNCH];
const ACTOR_KICK_ATK: [number, number] = [KICK_LANDS / ACTOR_KICK, CLIP_SECS.kick / ACTOR_KICK];
const BLOCK = 0.7;            // seconds a blocked punch holds them
// a rigged person thrown by a vehicle: the fall and a moment on the ground, then the get-up (seconds, and clip speeds)
const V_FALL = 2.6, V_FALL_SPEED = 1.7, V_GETUP_SPEED = 1.4, V_GETUP = CLIP_SECS.get_up / V_GETUP_SPEED;

interface Link { to: number; off: number; y: number }
interface Node { x: number; z: number; links: Link[] }

interface Ped {
  /** where they last stood clear of everything solid (solid()); how long they have been held there; the floor they are drawn on */
  gx?: number; gz?: number; stuck?: number; fy?: number;
  speed: number;
  jitter: number;     // personal sideways offset (outward: away from the road's middle)
  /** crossing the road: from (cx0, cz0) to (cx1, cz1), `cross` m of `crossLen` done (0: not crossing); waiting at the
   *  edge for the traffic while crossWait */
  cross: number; crossLen: number; cx0: number; cz0: number; cx1: number; cz1: number; crossWait: boolean;
  dodge: number;      // stepping round something in the way: to which side (±1), 0 when not
  a: number; b: number; link: Link; t: number; len: number;
  x: number; y: number; z: number; heading: number;
  moving: number; wait: number;
  fresh: boolean;     // not on a street yet
  hostile: boolean;   // a guard: goes for the player where huntIf allows
  grudge: number;     // seconds left of coming after him from far off (an owner who caught him at their vehicle)
  mode: number;       // 0 normal, 1 after the player
  atkKind: number;    // 0 none, 1 punch, 2 kick
  atkT: number; atkE: number; struck: boolean; cool: number; stun: number; guard: number;
  down: number; downT: number; kvx: number; kvz: number; panic: number;   // knocked down: time left, time since the fall, knock velocity, running away
  hits: number; tough: number;      // punches taken, and how many lay them out
  flinch: number;     // seconds left of reeling from a punch
  angry: number;      // seconds left of wanting to hit back
  out: boolean;       // laid out for good (until put back, far from the player)
  dead?: boolean;     // shot dead (Explore world): laid out, and not put back while the player is near
  shotN?: number;     // bullets taken
  sweep?: boolean;    // shot dead in the chest, from in front: the legs go from under them (fall_sweep)
  atkN: number;       // attacks thrown so far (names each punch for the rigged clip)
  block: number; blockN: number;    // seconds left of holding a block, and blocks so far
  fwd: boolean;       // laid out face down (hit from behind)
  falls: number; bumpN: number;     // times thrown by a vehicle / brushed against (name those clips)
  rig: RigName; idleClip: string;   // which kind of person, and how they are standing while they wait
  ox: number; oz: number; hold: number; bump: number;   // step back when brushed against: offset from their line, pause, time before the next
  linger: number;     // chance of stopping for a while at a junction
  actor: Actor;       // the rigged model
}

/** how the rigged kinds carry themselves: walking speed (m/s, from .. to) and how often they stop and stand */
const RIGGED: Record<RigName, { speed: [number, number]; linger: number; tough: number }> = {
  uncle: { speed: [0.95, 1.25], linger: 0.12, tough: TOUGH },
  security: { speed: [0.8, 1.0], linger: 0.45, tough: 5 },     // on his round until he sees Ramu, then after him; a harder man to put down
  security_thin: { speed: [0.8, 1.0], linger: 0.45, tough: 5 },   // (never asked for by name: half of 'security' is him, see makeActors)
  goon: { speed: [1.05, 1.35], linger: 0.08, tough: TOUGH },
  burqa: { speed: [0.8, 1.05], linger: 0.25, tough: TOUGH },
  girl: { speed: [1.0, 1.3], linger: 0.15, tough: TOUGH },
  boy: { speed: [1.1, 1.45], linger: 0.12, tough: TOUGH },
  aunty: { speed: [0.8, 1.05], linger: 0.25, tough: TOUGH },     // in no hurry, and stops to talk
  kumar: { speed: [1.0, 1.3], linger: 0.15, tough: TOUGH },      // (the people on the stage; not in the crowds)
  anchor: { speed: [1.0, 1.3], linger: 0.15, tough: TOUGH },
  buddha: { speed: [0.8, 1.0], linger: 0.25, tough: TOUGH },
  anaya: { speed: [1.0, 1.2], linger: 0.3, tough: TOUGH },
  daaku_leader: { speed: [1.0, 1.3], linger: 0.1, tough: 5 },   // (Explore world's daakus: src/game/daakus.ts, not in the crowds)
  daaku_member: { speed: [1.0, 1.3], linger: 0.1, tough: 5 },
  pa: { speed: [1.0, 1.3], linger: 0.15, tough: TOUGH },        // (stage 2's own people: src/game/story/stage2b.ts, stage2c.ts)
  bahubali: { speed: [0.9, 1.2], linger: 0.2, tough: 6 },
  politician: { speed: [0.8, 1.0], linger: 0.25, tough: TOUGH },
  bips: { speed: [1.0, 1.3], linger: 0.2, tough: TOUGH },
  panwadi: { speed: [0.8, 1.0], linger: 0.3, tough: TOUGH },
  kid: { speed: [0.8, 1.1], linger: 0.3, tough: TOUGH },
  srinivas: { speed: [0.9, 1.2], linger: 0.2, tough: 5 },
  lallan: { speed: [1.1, 1.4], linger: 0.2, tough: 5 },
  ramu: { speed: [1.1, 1.4], linger: 0.2, tough: 2 },
};
const ACTOR_RANGE = 95;
const BODY = 0.27;        // a person's radius, m
const RAMU = 0.33;        // Ramu's
const SOLID_RANGE = 60;   // m from the player within which people are kept out of each other and of things   // metres from the player beyond which a rigged person is not drawn or animated

export class Pedestrians {
  readonly group = new THREE.Group();
  private nodes: Node[] = [];
  private peds: Ped[] = [];
  private active = 0;
  /** called with the damage when a goon lands a punch or a kick on the player */
  onHurt: ((damage: number) => void) | null = null;
  /** where the player has to be for the guards to go for him (the mela: once he is inside); null: anywhere */
  huntIf: ((x: number, z: number) => boolean) | null = null;
  /** how far off a guard spots the player where huntIf allows, m */
  huntRange = AGGRO;
  /** collision (walls etc.) for goons on the run: returns the corrected [x, z] */
  resolve: ((x: number, z: number, y?: number) => [number, number]) | null = null;
  /** the vehicles: a person standing where one is is put beside it (the corrected [x, z]) */
  vehiclePush: ((x: number, z: number, r: number) => [number, number]) | null = null;
  /** whether (x, z) at foot height y is inside something solid (a planter, a cart, a house: within its outline) */
  inSolid: ((x: number, z: number, y: number) => boolean) | null = null;
  /** whether the straight step from one point to another at foot height y goes through a wall */
  crosses: ((x0: number, z0: number, x1: number, z1: number, y: number) => boolean) | null = null;
  /** the floor under (x, z) that somebody at foot height y stands on (a step, a plinth they have walked up on to) */
  floor: ((x: number, z: number, y: number) => number) | null = null;
  /** where the nearest person hit by the last punch was (the puncher turns to face them) */
  lastHit: { x: number; z: number } | null = null;
  /** other people and keep-clear places the walkers step round ([x, z, r]: the story's keepers and line, a cutscene's ground) */
  obstacles: (() => [number, number, number][]) | null = null;
  /** a moving vehicle at a point, if one is there: its velocity (so a car can knock people over) */
  vehicleAt: ((x: number, z: number, r: number) => { vx: number; vz: number; speed: number; player: boolean } | null) | null = null;
  /** somebody knocked down by a vehicle, where, how fast it was going, and whether Ramu was driving it */
  onRunOver: ((x: number, z: number, speed: number, byPlayer: boolean) => void) | null = null;
  /** whether a walker can cross from (x0, z0) to (x1, z1) now: nothing coming will be there while they cross (the
   *  traffic's); none: always */
  roadClear: ((x0: number, z0: number, x1: number, z1: number, secs: number) => boolean) | null = null;
  /** the share of the crowd made with the light bodies (actors.ts makeActors `lite`), set before populate */
  lite = 0;
  private rigged: number[] = [];     // indices of everybody (test scripts read it)
  private want = 0;
  private dt = 0;
  private fx = 0;
  /** the guards go for the player this frame (he is where huntIf says) */
  private hunt = false;
  private fz = 0;

  /** `local`: a fixed crowd on a small street graph (the mela): people stay on it and never get recycled around the player */
  constructor(map: MapData, private local = false) {
    this.buildGraph(map);
  }

  /**
   * Ways to walk that are no street of the map's (a ghat's promenade, a bridge's footpaths): each a line of points at
   * height `y`, walked both ways along the line itself. Lines that share a point join there.
   */
  addWalks(walks: { pts: [number, number][]; y: number }[]): void {
    const nodeAt = (x: number, z: number) => {
      const k = `${x.toFixed(1)},${z.toFixed(1)}`;
      let i = this.walkIndex.get(k);
      if (i === undefined) { i = this.nodes.length; this.nodes.push({ x, z, links: [] }); this.walkIndex.set(k, i); }
      return i;
    };
    for (const w of walks) for (let i = 0; i < w.pts.length - 1; i++) {
      const a = nodeAt(w.pts[i][0], w.pts[i][1]), b = nodeAt(w.pts[i + 1][0], w.pts[i + 1][1]);
      if (a === b) continue;
      this.nodes[a].links.push({ to: b, off: 0.25, y: w.y });
      this.nodes[b].links.push({ to: a, off: 0.25, y: w.y });
    }
  }
  private walkIndex = new Map<string, number>();

  /** number of people currently on the streets */
  get count(): number {
    return this.active;
  }

  /** how many people are within `r` of (x, z) (for the street's sound) */
  near(x: number, z: number, r: number): number {
    let n = 0;
    for (let i = 0; i < this.active; i++) {
      const p = this.peds[i];
      if (!p.fresh && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r && Math.hypot(p.x - x, p.z - z) < r) n++;
    }
    return n;
  }

  /** Change the crowd size (up to the number made by populate). Takes effect on the next update. */
  setCount(n: number): void {
    this.want = Math.max(0, Math.round(n) || 0);
    n = Math.min(this.want, this.peds.length);
    for (let i = this.active; i < n; i++) this.peds[i].fresh = true;
    this.active = n;
  }

  /**
   * Make the crowd: `n` people: uncles, aunties, college girls and boys, some security guards and a few goons, mixed up so that a smaller crowd
   * (setCount) keeps the same mix. The models load in the background; the people appear when they have.
   */
  async populate(n: number, mix: Mix = STREET_MIX): Promise<void> {
    if (n <= 0) return;
    try {
      const made: [RigName, Actor][] = [];
      const kinds = Object.entries(mix).map(([name, f]) => [name, Math.round(n * (f ?? 0))] as [RigName, number]);
      kinds.unshift(['uncle', Math.max(0, n - kinds.reduce((a, [, k]) => a + k, 0))]);
      for (const [name, k] of kinds) {
        const kl = Math.round(k * this.lite);
        if (k - kl > 0) for (const a of await makeActors(name, k - kl)) made.push([name, a]);
        if (kl > 0) for (const a of await makeActors(name, kl, true)) made.push([name, a]);
      }
      for (let i = made.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [made[i], made[j]] = [made[j], made[i]]; }
      for (const [name, actor] of made) {
        actor.root.visible = false;
        this.group.add(actor.root);
        this.rigged.push(this.peds.length);
        this.peds.push(this.makePerson(name, actor));
      }
      this.setCount(this.want);
    } catch (e) {
      console.error('crowd failed to load', e);
    }
  }

  /** Street network: one node per distinct road vertex, links along the roads. */
  private buildGraph(map: MapData): void {
    const index = new Map<string, number>();
    const nodeAt = (x: number, z: number) => {
      const k = `${x.toFixed(1)},${z.toFixed(1)}`;
      let i = index.get(k);
      if (i === undefined) {
        i = this.nodes.length;
        this.nodes.push({ x, z, links: [] });
        index.set(k, i);
      }
      return i;
    };
    for (const r of map.roads) {
      if (r.bridge) continue;
      const walk = r.sidewalk === 'both' || r.sidewalk === 'yes';
      // on the footpath where there is one, otherwise just off the edge of the road (not in its lanes)
      const off = walk ? r.w / 2 + 1.0 : r.w / 2 + 0.6;
      const y = walk ? SIDEWALK_Y : 0.05;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const a = nodeAt(r.pts[i][0], r.pts[i][1]), b = nodeAt(r.pts[i + 1][0], r.pts[i + 1][1]);
        if (a === b) continue;
        this.nodes[a].links.push({ to: b, off, y });
        // (one half of a divided road: both ways along its outer footpath, none on the median)
        this.nodes[b].links.push({ to: a, off: r.median ? -off : off, y });
      }
    }
  }

  private makePerson(rig: RigName, actor: Actor): Ped {
    const style = RIGGED[rig];
    return {
      speed: style.speed[0] + Math.random() * (style.speed[1] - style.speed[0]),
      jitter: Math.random() * 0.45, dodge: 0, cross: 0, crossLen: 0, cx0: 0, cz0: 0, cx1: 0, cz1: 0, crossWait: false,
      a: 0, b: 0, link: { to: 0, off: 0, y: 0 }, t: 0, len: 1,
      x: 0, y: 0, z: 0, heading: 0, moving: 1, wait: 0, fresh: true,
      hostile: rig === 'goon' || rig === 'security', grudge: 0, mode: 0, atkKind: 0, atkT: 0, atkE: 0, struck: false, cool: 0, stun: 0, guard: 0, down: 0, downT: 0, kvx: 0, kvz: 0, panic: 0,
      hits: 0, tough: style.tough, flinch: 0, angry: 0, out: false, atkN: 0, ox: 0, oz: 0, hold: 0, bump: 0,
      block: 0, blockN: 0, fwd: false, falls: 0, bumpN: 0, rig, idleClip: 'idle',
      linger: style.linger, actor,
    };
  }

  /** Put a person on a random street segment in the given distance band around (fx, fz). */
  private place(p: Ped, fx: number, fz: number, min: number, max: number, dirX: number, dirZ: number): boolean {
    // anywhere along the ways in the band, a long way as likely by its length as a short one (not at their corners: a
    // place with few of them had everybody at the same two)
    const band = (x: number, z: number): boolean => {
      const dx = x - fx, dz = z - fz, d = Math.hypot(dx, dz);
      // close ones only where the camera is not looking, so nobody pops into view
      return d >= min && d <= max && !(d < 120 && dx * dirX + dz * dirZ > 0.2 * d);
    };
    const cands: number[] = [], ways: [number, Link, number][] = [];
    let total = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (!n.links.length) continue;
      if (this.local) { cands.push(i); continue; }
      if (Math.abs(n.x - fx) > max + 120 || Math.abs(n.z - fz) > max + 120) continue;
      for (const l of n.links) {
        const m = this.nodes[l.to], len = Math.hypot(m.x - n.x, m.z - n.z);
        // (some of it in the band: either end, or its middle)
        if (!band(n.x, n.z) && !band(m.x, m.z) && !band((n.x + m.x) / 2, (n.z + m.z) / 2)) continue;
        ways.push([i, l, len]); total += len;
      }
    }
    if (!cands.length && !ways.length) return false;
    if (this.local) {
      p.a = cands[Math.floor(Math.random() * cands.length)];
      const links = this.nodes[p.a].links;
      this.setLink(p, links[Math.floor(Math.random() * links.length)]);
      p.t = Math.random() * p.len;
    } else {
      let ok = false;
      for (let tries = 0; tries < 12 && !ok; tries++) {
        let r = Math.random() * total, k = 0;
        while (k < ways.length - 1 && (r -= ways[k][2]) > 0) k++;
        p.a = ways[k][0];
        this.setLink(p, ways[k][1]);
        p.t = Math.random() * p.len;
        const [x, y, z] = this.target(p);
        ok = band(x, z) && !this.inSolid?.(x, z, y);
      }
      if (!ok) return false;
    }
    // a fresh start: whatever happened to them where they were is forgotten
    p.hits = 0; p.shotN = 0; p.dead = false; p.sweep = false; p.flinch = 0; p.angry = 0; p.grudge = 0; p.out = false; p.down = 0; p.mode = 0; p.atkKind = 0; p.atkE = 0; p.guard = 0; p.stun = 0; p.panic = 0;
    p.ox = 0; p.oz = 0; p.hold = 0; p.block = 0; p.fwd = false; p.crossLen = 0; p.crossWait = false;
    p.wait = Math.random() < (p.rig === 'security' ? 0.85 : this.local ? 0.35 : 0.14) ? 8 + Math.random() * 40 : 0; // some people just stand around (a guard at his post, mostly)
    this.pickIdle(p);
    const [x, y, z, h] = this.target(p);
    p.x = x; p.y = y; p.z = z; p.gx = x; p.gz = z; p.stuck = 0;
    p.heading = p.wait ? h + Math.PI / 2 + (Math.random() - 0.5) : h;
    p.moving = p.wait ? 0 : 1;
    return true;
  }

  /** How a person stands while they wait: a guard keeps looking about, an uncle looks about or holds forth. */
  private pickIdle(p: Ped): void {
    const r = Math.random();
    p.idleClip = p.rig === 'security' ? (r < 0.6 ? 'look_around' : 'idle') : p.rig === 'uncle' || p.rig === 'boy' || p.rig === 'aunty' ? (r < 0.4 ? 'look_around' : r < 0.6 ? 'argue' : 'idle') : p.rig === 'girl' ? (r < 0.5 ? 'look_around' : 'idle') : 'idle';
  }

  private setLink(p: Ped, l: Link): void {
    const A = this.nodes[p.a], B = this.nodes[l.to];
    p.b = l.to;
    p.link = l;
    p.len = Math.hypot(B.x - A.x, B.z - A.z) || 0.01;
    p.t = 0;
  }

  /** Where the person should be on their current segment: [x, y, z, heading]. */
  private target(p: Ped): [number, number, number, number] {
    const A = this.nodes[p.a], B = this.nodes[p.b];
    const dx = (B.x - A.x) / p.len, dz = (B.z - A.z) / p.len;
    const off = p.link.off + p.jitter;
    return [A.x + dx * p.t + dz * off, p.link.y, A.z + dz * p.t - dx * off, Math.atan2(-dx, -dz)];
  }

  /**
   * (fx, fz): the player (or camera) position; (dirX, dirZ): where the camera looks, on the ground plane;
   * (px, pz): somebody to make way for (the player), if any.
   */
  update(dt: number, fx: number, fz: number, dirX: number, dirZ: number, px = Infinity, pz = Infinity, py = 0): void {
    this.dt = dt; this.fx = fx; this.fz = fz;
    this.hunt = Number.isFinite(px) && (!this.huntIf || this.huntIf(px, pz));
    if (!this.nodes.some((n) => n.links.length)) { this.active = 0; }      // (a part of the city with no roads on the map: nobody walks)
    for (let i = 0; i < this.active; i++) {
      const p = this.peds[i];
      if (p.fresh) {
        // new arrivals fill the streets all around the player (nobody right on top of them)
        this.place(p, fx, fz, 6, SPAWN_MAX, 0, 0);
        p.fresh = false;
      }
      if (!this.local && Math.hypot(p.x - fx, p.z - fz) > DESPAWN) this.place(p, fx, fz, SPAWN_MIN, SPAWN_MAX, dirX, dirZ);
      if (p.out) {                            // laid out: lying where they fell
        p.downT += dt;
        if (Math.hypot(p.kvx, p.kvz) > 0.05) {
          let nx = p.x + p.kvx * dt, nz = p.z + p.kvz * dt;
          if (this.resolve) [nx, nz] = this.resolve(nx, nz);
          p.x = nx; p.z = nz;
          const f = Math.exp(-5 * dt);
          p.kvx *= f; p.kvz *= f;
        }
        p.moving += (0 - p.moving) * Math.min(1, dt * 10);
        // long after, with the player well away, they are back on their feet on some other street
        if (p.downT > OUT_SECS && Math.hypot(p.x - fx, p.z - fz) > OUT_AWAY) {
          const was = [p.x, p.z];
          for (let k = 0; k < 8; k++) if (this.place(p, fx, fz, SPAWN_MIN, SPAWN_MAX, dirX, dirZ) && Math.hypot(p.x - fx, p.z - fz) > OUT_AWAY * 0.7) break;
          if (p.out) { p.x = was[0]; p.z = was[1]; }      // nowhere to go yet: stay down
        }
        continue;
      }
      if (p.down > 0) {                       // lying where they fell, then getting up
        p.down -= dt;
        p.downT += dt;
        const sp = Math.hypot(p.kvx, p.kvz);
        if (sp > 0.05) {
          let nx = p.x + p.kvx * dt, nz = p.z + p.kvz * dt;
          if (this.resolve) [nx, nz] = this.resolve(nx, nz);
          p.x = nx; p.z = nz;
          const f = Math.exp(-3.2 * dt);
          p.kvx *= f; p.kvz *= f;
        }
        p.moving += (0 - p.moving) * Math.min(1, dt * 10);
        p.guard = 0; p.atkKind = 0; p.atkE = 0;
        if (p.down <= 0) {
          // on their feet where the fall left them, not where they stood
          const l = p.actor.lie, c = Math.cos(p.heading), s = Math.sin(p.heading);
          p.x += l.x * c + l.z * s;
          p.z += -l.x * s + l.z * c;
          p.mode = 0; p.stun = 0; if (!p.hostile) p.panic = 6; this.snapToGraph(p);
        }
        continue;
      }
      if (this.vehicleAt && !p.fresh) {
        const v = this.vehicleAt(p.x, p.z, 0.4);
        if (v && v.speed > (v.player ? 1.2 : KNOCK_TRAFFIC)) { this.knockDown(p, v.vx * 0.9, v.vz * 0.9, 3.6); this.onRunOver?.(p.x, p.z, v.speed, v.player); continue; }   // (a slow nudge only pushes them aside)
      }
      if (p.flinch > 0 || p.block > 0) {      // reeling from a punch, or holding a block against one
        p.flinch -= dt;
        p.block -= dt;
        p.moving += (0 - p.moving) * Math.min(1, dt * 10);
        if (Math.hypot(p.kvx, p.kvz) > 0.05) {
          let nx = p.x + p.kvx * dt, nz = p.z + p.kvz * dt;
          if (this.resolve) [nx, nz] = this.resolve(nx, nz);
          p.x = nx; p.z = nz;
          const f = Math.exp(-7 * dt);
          p.kvx *= f; p.kvz *= f;
        }
        continue;
      }
      if (p.angry > 0) p.angry -= dt;
      if (p.grudge > 0) p.grudge -= dt;
      if ((p.hostile || p.angry > 0 || p.grudge > 0) && this.fight(p, dt, px, pz, py)) continue;
      if (p.mode && !p.hostile) { p.mode = 0; p.atkKind = 0; p.atkE = 0; p.guard = 0; this.snapToGraph(p); }   // calmed down: back to their walk
      // brushed against by the player: a step back and aside, a moment's pause, then on their way
      p.bump = Math.max(0, p.bump - dt);
      const dP = Math.hypot(p.x - px, p.z - pz);
      if (dP < 0.75 && p.bump <= 0 && Math.abs(py - p.y) < 1.2) {
        const ax = dP > 1e-3 ? (p.x - px) / dP : -Math.sin(p.heading), az = dP > 1e-3 ? (p.z - pz) / dP : -Math.cos(p.heading);
        let sx = -Math.cos(p.heading), sz = Math.sin(p.heading);          // across their line of walk
        if (sx * ax + sz * az < 0) { sx = -sx; sz = -sz; }               // ... to the side away from him
        p.ox += ax * 0.55 + sx * 0.4;
        p.oz += az * 0.55 + sz * 0.4;
        p.hold = 0.95;                        // as long as the stumble takes
        p.bump = p.hold + 0.75;
        p.bumpN++;
      }
      let walking = false;
      if (p.wait > 0) p.wait -= dt;
      else if (p.hold > 0) p.hold -= dt;
      else {
        walking = true;
        if (p.panic > 0) p.panic -= dt;
        if (p.crossLen > 0) {
          // at the road's edge: wait for a gap; then straight over at a brisk walk
          const pace = p.speed * (p.panic > 0 ? 1.8 : 1.15);
          if (p.crossWait) {
            if (!this.roadClear || this.roadClear(p.x, p.z, p.cx1, p.cz1, (p.crossLen - p.cross) / pace + 1.2)) p.crossWait = false;
            else walking = false;
          }
          if (!p.crossWait) {
            p.cross += pace * dt;
            if (p.cross >= p.crossLen) p.crossLen = 0;      // over: on along the new way
          }
        } else p.t += p.speed * (p.panic > 0 ? 1.8 : 1) * dt;
        if (p.t >= p.len) {
          // junction: any street except straight back, unless it is a dead end
          const here = p.b, from = p.a;
          const opts = this.nodes[here].links.filter((l) => l.to !== from);
          // now and then back the way they came, on the other side of the road (over it, here)
          const back = Math.random() < CROSS_BACK && !this.local ? this.nodes[here].links.find((l) => l.to === from) : undefined;
          p.a = here;
          this.setLink(p, back ?? (opts.length ? opts[Math.floor(Math.random() * opts.length)] : this.nodes[here].links[0]));
          // the new way starts across the road: over it, once the traffic lets them
          const [sx, , sz] = this.target(p);
          const far = Math.hypot(sx - p.x, sz - p.z);
          if (far > CROSS_MIN && !this.local) {
            p.cross = 0; p.crossLen = far; p.crossWait = true;
            p.cx0 = p.x; p.cz0 = p.z; p.cx1 = sx; p.cz1 = sz;
          }
          if (Math.random() < p.linger) { p.wait = (2 + Math.random() * 6) * (p.linger > 0.2 ? 2.5 : 1); this.pickIdle(p); }
        }
      }
      let [tx, ty, tz, th] = this.target(p);
      if (p.crossLen > 0) {                   // crossing (or waiting to): on the straight line over the road
        const f = Math.min(1, p.cross / p.crossLen);
        tx = p.cx0 + (p.cx1 - p.cx0) * f; tz = p.cz0 + (p.cz1 - p.cz0) * f; if (f < 0.9) ty = 0.05;   // (down on the road, up the kerb at the end)
        th = Math.atan2(-(p.cx1 - p.cx0), -(p.cz1 - p.cz0));
      }
      const k = Math.min(1, dt * 5);
      // held up by something in the way (a pole, a cart, a parked bike): they step aside and go round it
      const lag = Math.hypot(tx + p.ox - p.x, tz + p.oz - p.z);
      if (walking && p.hold <= 0 && lag > 0.45) {
        if (!p.dodge) {
          // the side that is clear: try a step each way, take the one the walls and posts push least
          const cx = -Math.cos(th), cz = Math.sin(th), fx = -Math.sin(th) * 0.3, fz = -Math.cos(th) * 0.3;
          const cost = (s: number) => {
            if (!this.resolve) return 0;
            const wx = p.x + cx * s * 0.6 + fx, wz = p.z + cz * s * 0.6 + fz, [rx, rz] = this.resolve(wx, wz, p.y);
            return Math.hypot(rx - wx, rz - wz);
          };
          const a = cost(1), b = cost(-1);
          p.dodge = Math.abs(a - b) > 0.02 ? (a < b ? 1 : -1) : p.jitter >= 0 ? 1 : -1;
        }
        const sd = p.dodge, ax = -Math.cos(th) * sd, az = Math.sin(th) * sd;   // across their way
        p.ox += ax * dt * 2.4; p.oz += az * dt * 2.4;
        const o = Math.hypot(p.ox, p.oz);
        if (o > 1.4) { p.ox *= 1.4 / o; p.oz *= 1.4 / o; }
        if (lag > 1.2) p.t = Math.max(0, p.t - p.speed * dt);   // and the way does not run on without them
      } else if (p.hold <= 0) { if (lag < 0.2) p.dodge = 0; const f = Math.exp(-0.7 * dt); p.ox *= f; p.oz *= f; }   // drifting back onto their line as they go
      p.x += (tx + p.ox - p.x) * k;
      p.y += (ty - p.y) * k;
      p.z += (tz + p.oz - p.z) * k;
      if (p.wait <= 0) {
        const d = Math.atan2(Math.sin(th - p.heading), Math.cos(th - p.heading));
        p.heading += d * Math.min(1, dt * 6);
      }
      p.moving += ((walking ? 1 : 0) - p.moving) * Math.min(1, dt * 6);
    }
    this.solid(px, pz, py);
    this.write();
  }

  /**
   * Nobody walks through anybody or anything: people near the player are kept apart from each other (each gives way half),
   * out of the vehicles, and out of walls, posts and stalls. A walker pushed off their line drifts back onto it as they go.
   */
  private solid(px: number, pz: number, py: number): void {
    const near: Ped[] = [];
    for (let i = 0; i < this.active; i++) {
      const p = this.peds[i];
      if (p.fresh || p.out || p.down > 0) continue;            // lying on the ground: stepped round, or over
      if (Math.abs(p.x - this.fx) > SOLID_RANGE || Math.abs(p.z - this.fz) > SOLID_RANGE) continue;
      near.push(p);
    }
    for (let i = 0; i < near.length; i++) {
      const a = near[i];
      for (let j = i + 1; j < near.length; j++) {
        const b = near[j];
        if (Math.abs(a.y - b.y) > 1.2) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
        if (d2 >= BODY * BODY * 4) continue;
        let d = Math.sqrt(d2), nx = dx / (d || 1), nz = dz / (d || 1);
        if (d < 1e-4) { nx = Math.cos(i + j); nz = Math.sin(i + j); d = 0; }
        const push = (BODY * 2 - d) / 2;
        a.x -= nx * push; a.z -= nz * push;
        b.x += nx * push; b.z += nz * push;
      }
    }
    const obs = this.obstacles?.() ?? [];
    for (const p of near) {
      for (const [ox, oz, r] of obs) {
        const dx = p.x - ox, dz = p.z - oz, d = Math.hypot(dx, dz), need = BODY + r;
        if (d >= need) continue;
        const [nx, nz] = d > 1e-4 ? [dx / d, dz / d] : [-Math.sin(p.heading), -Math.cos(p.heading)];
        p.x = ox + nx * need;
        p.z = oz + nz * need;
      }
      // nor through Ramu (a goon or a guard at his throat stands off him, not in him)
      const dx = p.x - px, dz = p.z - pz, d = Math.hypot(dx, dz), need = BODY + RAMU;
      if (d < need && Math.abs(p.y - py) < 1.2) {
        const [nx, nz] = d > 1e-4 ? [dx / d, dz / d] : [-Math.sin(p.heading), -Math.cos(p.heading)];
        p.x = px + nx * need;
        p.z = pz + nz * need;
      }
      if (this.vehiclePush) [p.x, p.z] = this.vehiclePush(p.x, p.z, BODY);
      if (this.resolve) [p.x, p.z] = this.resolve(p.x, p.z, p.y);
      // and never through one in a single long step (a slow frame), nor left standing inside a thing's outline, where
      // no wall pushes any more: back to where they last stood clear. Held there a few seconds (the way runs through it:
      // too wide to step round), they turn and go back the way they came
      if (p.gx !== undefined && p.gz !== undefined) {
        const far = Math.hypot(p.x - p.gx, p.z - p.gz);
        if (far > 3) { p.gx = p.x; p.gz = p.z; }           // (put somewhere else: a chase, a scene)
        else if ((far > 0.02 && this.crosses?.(p.gx, p.gz, p.x, p.z, p.y)) || this.inSolid?.(p.x, p.z, p.y)) {
          p.x = p.gx; p.z = p.gz;
          p.stuck = (p.stuck ?? 0) + this.dt;
          if (p.stuck > 2.5 && p.mode === 0 && p.crossLen <= 0) { p.stuck = 0; this.turnBack(p); }
        } else { p.gx = p.x; p.gz = p.z; if (far > 0.004) p.stuck = Math.max(0, (p.stuck ?? 0) - this.dt * 2); }
      } else { p.gx = p.x; p.gz = p.z; }
    }
  }

  /** round, and back along the way they came (from where they are on it) */
  private turnBack(p: Ped): void {
    const from = p.a, at = p.t, len = p.len;
    const l = this.nodes[p.b].links.find((k) => k.to === from);
    if (!l) return;
    p.a = p.b;
    this.setLink(p, l);
    p.t = Math.max(0, len - at);
    p.ox = 0; p.oz = 0; p.dodge = 0;
  }

  /** Keep Ramu (a circle of radius r at foot height y) out of the people: returns his corrected [x, z]. */
  /** where everybody out on the streets is (x, z pairs into `out`, a reused array): the traffic stops for them */
  walkers(out: number[]): number[] {
    out.length = 0;
    for (let i = 0; i < this.active; i++) { const p = this.peds[i]; if (!p.fresh) out.push(p.x, p.z); }
    return out;
  }

  /** the places on the walking graph (footpath and aisle corners): somewhere a person can stand */
  spots(): [number, number][] { return this.nodes.map((n) => [n.x, n.z]); }

  pushOut(x: number, z: number, r: number, y: number): [number, number] {
    for (let i = 0; i < this.active; i++) {
      const p = this.peds[i];
      if (p.fresh || p.out || p.down > 0 || Math.abs(p.y - y) > 1.2) continue;
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), need = r + BODY;
      if (d >= need) continue;
      if (d < 1e-4) { x += need; continue; }
      x = p.x + (dx / d) * need;
      z = p.z + (dz / d) * need;
    }
    return [x, z];
  }

  /**
   * Something heavy come down at (x, z), feet at height y (somebody fallen, a thing dropped): whoever stands within r of
   * it is thrown down, away from it (or the way it was going). How many.
   */
  strike(x: number, z: number, r: number, y: number, vx = 0, vz = 0): number {
    let n = 0;
    for (let i = 0; i < this.active; i++) {
      const p = this.peds[i];
      if (p.fresh || p.out || p.down > 0 || Math.abs(p.y - y) > 1.9) continue;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d > r + BODY) continue;
      const ax = d > 0.05 ? dx / d : Math.cos(i), az = d > 0.05 ? dz / d : Math.sin(i);
      this.knockDown(p, ax * 2.2 + vx * 0.5, az * 2.2 + vz * 0.5, 0);
      n++;
    }
    return n;
  }

  /** where the active goons are (for tests) */
  goons(): { x: number; z: number; mode: number; down: number }[] {
    return this.peds.slice(0, this.active).filter((p) => p.hostile).map((p) => ({ x: p.x, z: p.z, mode: p.mode, down: p.down }));
  }

  /**
   * The owner of a vehicle parked at (x, z), if they are about: somebody calm, on their feet, within `range` m (a man,
   * mostly: they own the cars). Returns a handle for comeFor, or -1.
   */
  ownerNear(x: number, z: number, range: number): number {
    let best = -1, bd = range;
    for (let i = 0; i < this.active; i++) {
      const p = this.peds[i];
      if (p.hostile || p.fresh || p.down > 0 || p.out || p.mode || p.grudge > 0) continue;
      const d = Math.hypot(p.x - x, p.z - z) + (p.rig === 'uncle' || p.rig === 'boy' ? 0 : 12);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  /** The owner has seen Ramu at their vehicle: they come for him, for `secs`. */
  comeFor(i: number, secs: number): void {
    const p = this.peds[i];
    if (!p || p.out || p.fresh) return;
    p.grudge = secs;
    p.wait = 0; p.hold = 0; p.cool = 0.4;
  }

  /** the person behind an ownerNear handle is still up and about */
  where(i: number): { x: number; z: number; after: boolean } | null {
    const p = this.peds[i];
    return p && !p.out && !p.fresh && i < this.active ? { x: p.x, z: p.z, after: p.grudge > 0 } : null;
  }

  /**
   * Somebody thrown off a vehicle Ramu has taken: one of the crowd (not a goon or a guard, not anybody in the player's
   * sight: the one farthest from him) is put where they come off and knocked flying (vx, vz m/s); they fall, get up and
   * run. `men`: a driver, so a man if there is one. False if there was nobody to use.
   */
  throwOut(x: number, z: number, vx: number, vz: number, men = false): boolean {
    let best: Ped | null = null, bd = -1;
    for (let i = 0; i < this.active; i++) {
      const p = this.peds[i];
      if (p.hostile || p.rig === 'security' || p.fresh || p.down > 0 || p.out || p.mode) continue;
      const d = Math.hypot(p.x - this.fx, p.z - this.fz) + (men && (p.rig === 'girl' || p.rig === 'aunty') ? -1000 : 0);
      if (d > bd) { bd = d; best = p; }
    }
    if (!best) return false;
    const p = best;
    p.x = x; p.z = z; p.y = 0;
    p.ox = p.oz = 0; p.hold = 0; p.wait = 0; p.flinch = 0; p.block = 0; p.angry = 0;
    this.knockDown(p, vx, vz, 0);
    return true;
  }

  private knockDown(p: Ped, vx: number, vz: number, secs: number): void {
    secs = V_FALL + V_GETUP;                  // the fall goes backwards: their back to the way they are thrown
    p.heading = Math.atan2(vx, vz);
    p.falls++;
    p.flinch = 0; p.block = 0;
    p.down = secs;
    p.downT = 0;
    p.kvx = vx;
    p.kvz = vz;
    p.stun = secs;
    p.atkKind = 0;
    p.wait = 0;
  }

  /** The person a punch from (x, z) facing (fx, fz) would land on: the nearest one standing within arm's reach, not behind. */
  private inReach(x: number, z: number, fx: number, fz: number): { p: Ped; d: number } | null {
    let best: Ped | null = null, bd = Infinity;
    for (let i = 0; i < this.active; i++) {
      const p = this.peds[i];
      if (p.out || p.down > 0 || p.fresh) continue;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d > 1.9 || d < 1e-3 || d >= bd) continue;
      if ((dx * fx + dz * fz) / d < -0.3) continue;      // anyone but directly behind
      best = p; bd = d;
    }
    return best ? { p: best, d: bd } : null;
  }

  /** Who a punch thrown now would land on (so the puncher can square up to them), and how far off they are. */
  aim(x: number, z: number, fx: number, fz: number): { x: number; z: number; d: number } | null {
    const t = this.inReach(x, z, fx, fz);
    return t ? { x: t.p.x, z: t.p.z, d: t.d } : null;
  }

  /**
   * A punch from (x, z) facing (fx, fz) lands on the nearest person in reach. They turn on the puncher and reel from it,
   * then hit back; the last punch they can take lays them out. Returns what came of it: blocked, a hit, laid out (`out`),
   * or null (nobody in reach).
   */
  /**
   * A bullet from `o` along `d` (a unit vector), as far as `max` m: the first person standing in its way (a body as an
   * upright cylinder, the head its top fifth), or null. Lying people are not hit (the shot goes over them).
   */
  shoot(o: THREE.Vector3, d: THREE.Vector3, max: number): { i: number; t: number; head: boolean } | null {
    let best: { i: number; t: number; head: boolean } | null = null;
    const h2 = d.x * d.x + d.z * d.z;
    if (h2 < 1e-6) return null;
    for (let i = 0; i < this.active; i++) {
      const p = this.peds[i];
      if (p.fresh || p.out || p.down > 0) continue;
      const cx = p.x - o.x, cz = p.z - o.z;
      const tc = (cx * d.x + cz * d.z) / h2;               // nearest approach in the ground plane
      if (tc < 0 || tc > max + 1) continue;
      const mx = cx - d.x * tc, mz = cz - d.z * tc, m2 = mx * mx + mz * mz, r = SHOT_R;
      if (m2 > r * r) continue;
      const t = tc - Math.sqrt((r * r - m2) / h2);        // where it enters the body
      if (t < 0 || t > max || (best && t >= best.t)) continue;
      const base = p.y < 0.3 ? Math.max(p.y, FOOTPATHS.at(p.x, p.z)) : p.y;
      const tall = rigHeight(p.rig) * (p.actor.root.children[0]?.scale.y ?? 1);
      const y = o.y + d.y * t - base;
      if (y < 0 || y > tall) continue;
      best = { i, t, head: y > tall * 0.85 };        // the head: the top of them, from the chin
    }
    return best;
  }

  /**
   * Person `i` shot (by a bullet travelling along `d`): a shot to the head kills anybody outright; to the body it takes
   * two for an ordinary person (the first sends them reeling, then running), three for a guard (who turns on the shooter). Returns what came of it, and where they
   * stood and faced (the blood goes there).
   */
  shot(i: number, d: THREE.Vector3, head: boolean): 'dead' | 'hurt' {
    const p = this.peds[i];
    const fx = -Math.sin(p.heading), fz = -Math.cos(p.heading);   // the way they face (a heading h faces -sin h, -cos h)
    const fromBehind = fx * d.x + fz * d.z > 0.2;          // the bullet goes the way they face: it came from behind
    p.shotN = (p.shotN ?? 0) + 1;
    p.atkKind = 0; p.atkE = 0; p.wait = 0; p.hold = 0; p.ox = 0; p.oz = 0; p.block = 0;
    if (head || p.shotN >= (p.hostile || p.tough > TOUGH ? 3 : 2)) {
      p.out = true;
      p.dead = true;
      p.fwd = fromBehind;                                  // shot in the back: down on their face
      p.sweep = !head && !fromBehind;
      if (!fromBehind) p.heading = Math.atan2(d.x, d.z);    // facing the shot, thrown back from it
      p.downT = 0;
      p.flinch = 0; p.angry = 0; p.grudge = 0; p.mode = 0; p.guard = 0; p.panic = 0;
      p.kvx = d.x * 0.6; p.kvz = d.z * 0.6;
      return 'dead';
    }
    p.hits++;
    p.heading = Math.atan2(d.x, d.z);                      // turned to face where it came from
    p.flinch = FLINCH;
    p.kvx = d.x * 1.5; p.kvz = d.z * 1.5;
    if (p.hostile || p.tough > TOUGH) {                    // a guard (or a hard case): comes for him
      p.angry = ANGRY * 2;
      p.mode = 1;
      p.cool = 0.4;
    } else {                                               // anybody else: away, wounded
      p.angry = 0; p.grudge = 0;
      p.mode = 1;                                          // (off their walk while reeling: put back on it after)
      p.panic = Math.max(p.panic, 14);
    }
    return 'hurt';
  }

  /** where person `i` stands (or lies) and faces, and whether they went down face first */
  /** where person i's chest is now (a body: where it lies) */
  chestOf(i: number, out: THREE.Vector3): THREE.Vector3 {
    return this.peds[i].actor.chest(out);
  }

  /** a gunshot at (x, z): everybody within `r` m who is not after the player runs (the guards come for him) */
  scare(x: number, z: number, r: number): void {
    for (let i = 0; i < this.active; i++) {
      const p = this.peds[i];
      if (p.fresh || p.out || p.down > 0) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > r) continue;
      if (p.hostile) { p.angry = Math.max(p.angry, ANGRY); continue; }
      if (p.mode) continue;
      p.panic = Math.max(p.panic, 8 + Math.random() * 6);
      p.wait = 0; p.hold = 0;
    }
  }

  hit(x: number, z: number, fx: number, fz: number): 'block' | 'hit' | 'out' | null {
    const t = this.inReach(x, z, fx, fz);
    this.lastHit = null;
    if (!t) return null;
    const p = t.p, dx = (p.x - x) / t.d, dz = (p.z - z) / t.d;
    this.lastHit = { x: p.x, z: p.z };
    const behind = Math.sin(p.heading) * dx + Math.cos(p.heading) * dz < -0.3;   // the puncher is at their back
    // already squared up to him and not in the middle of a blow of their own: some punches are blocked
    if (p.mode === 1 && !p.atkKind && p.flinch <= 0 && p.block <= 0 && !behind && Math.random() < (p.tough > TOUGH ? 0.4 : 0.28)) {
      p.heading = Math.atan2(dx, dz);
      p.block = BLOCK;
      p.blockN++;
      p.kvx = dx * 1.1; p.kvz = dz * 1.1;
      p.angry = ANGRY;
      p.cool = Math.min(p.cool, 0.3);
      return 'block';
    }
    p.hits++;
    p.atkKind = 0; p.atkE = 0; p.wait = 0; p.hold = 0; p.ox = 0; p.oz = 0; p.panic = 0; p.block = 0;
    p.fwd = behind && p.hits >= p.tough;     // the last blow, from behind: they go down on their face, away from him
    if (!p.fwd) p.heading = Math.atan2(dx, dz);          // otherwise they turn to face the one who hit them
    if (p.hits >= p.tough) {                 // laid out
      p.out = true;
      p.downT = 0;
      p.flinch = 0; p.angry = 0; p.grudge = 0; p.mode = 0; p.guard = 0;
      p.kvx = 0; p.kvz = 0;                    // the fall carries the body back by itself
      return 'out';
    }
    p.flinch = FLINCH;
    p.kvx = dx * 2.2; p.kvz = dz * 2.2;      // knocked back half a step
    p.angry = ANGRY;
    p.mode = 1;
    p.cool = 0.15 + Math.random() * 0.35;    // and the answer comes quickly
    return 'hit';
  }

  /** Goon behaviour: true while the goon is busy with the player (running at, hitting, or staggered). */
  private fight(p: Ped, dt: number, px: number, pz: number, py: number): boolean {
    p.cool = Math.max(0, p.cool - dt);
    if (p.stun > 0) {
      p.stun -= dt;
      p.moving += (0 - p.moving) * Math.min(1, dt * 8);
      p.guard = 0;
      return true;
    }
    const dx = px - p.x, dz = pz - p.z, d = Math.hypot(dx, dz);
    const range = p.grudge > 0 ? GRUDGE_RANGE : p.angry > 0 ? (p.hostile ? AGGRO : ANGRY_RANGE) : p.hostile && this.hunt ? this.huntRange : 0;
    if (!(d < range) || Math.abs(py - p.y) > 1.0) {   // nobody to chase (or he is out of reach, up on the gallery)
      if (p.mode) { p.mode = 0; p.atkKind = 0; p.atkE = 0; p.guard = 0; this.snapToGraph(p); }
      return false;
    }
    p.mode = 1;
    p.guard = 1;
    const want = Math.atan2(-dx, -dz);
    p.heading += Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading)) * Math.min(1, dt * 9);
    if (p.atkKind) {
      p.moving += (0 - p.moving) * Math.min(1, dt * 8);
      p.atkT += dt;
      const t = p.atkT, [land, total] = p.atkKind === 2 ? ACTOR_KICK_ATK : ACTOR_ATK;
      p.atkE = t < land ? t / land : Math.max(0, 1 - (t - land) / (total - land));
      if (!p.struck && t >= land) {
        p.struck = true;
        if (d < REACH) this.onHurt?.(Math.round((p.atkKind === 1 ? PUNCH_DMG : KICK_DMG) * (p.hostile || p.grudge > 0 || p.tough > TOUGH ? 1 : ANGRY_DMG)));
      }
      if (t >= total) { p.atkKind = 0; p.atkE = 0; p.cool = 0.5 + Math.random() * 0.6; }
      return true;
    }
    if (d > 1.15) {
      const s = Math.min((p.hostile || p.grudge > 0 ? CHASE : ANGRY_CHASE) * dt, d - 1.0);
      let nx = p.x + (dx / d) * s, nz = p.z + (dz / d) * s;
      if (this.resolve) [nx, nz] = this.resolve(nx, nz);
      p.x = nx; p.z = nz; p.y = 0.05;
      p.moving += (1 - p.moving) * Math.min(1, dt * 8);
      return true;
    }
    p.moving += (0 - p.moving) * Math.min(1, dt * 8);
    if (p.cool <= 0) { p.atkKind = Math.random() < 0.55 ? 1 : 2; p.atkT = 0; p.atkE = 0; p.struck = false; p.atkN++; }
    return true;
  }

  /** Back onto the nearest street after a chase. */
  private snapToGraph(p: Ped): void {
    p.crossLen = 0; p.crossWait = false;
    let best = -1, bd = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (!n.links.length) continue;
      const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) return;
    p.a = best;
    const links = this.nodes[best].links;
    this.setLink(p, links[Math.floor(Math.random() * links.length)]);
    p.wait = 0;
  }

  private write(): void {
    for (const i of this.rigged) {
      const p = this.peds[i], a = p.actor;
      const show = i < this.active && !p.fresh && Math.hypot(p.x - this.fx, p.z - this.fz) < ACTOR_RANGE;
      a.root.visible = show;
      if (!show) continue;
      Q.setFromAxisAngle(UP, p.heading);
      // up on a footpath; and on whatever low thing they have walked on to (a step, a plinth, a threshold): never sunk in it
      let fy = p.y < 0.3 ? Math.max(p.y, FOOTPATHS.at(p.x, p.z)) : p.y;
      if (this.floor) {
        const f = this.floor(p.x, p.z, fy);
        if (f > fy) fy = f;
        p.fy = p.fy === undefined || Math.abs(fy - p.fy) > 0.6 ? fy : p.fy + (fy - p.fy) * Math.min(1, this.dt * 12);
        fy = p.fy;
      }
      a.root.position.set(p.x, fy, p.z);
      a.root.quaternion.copy(Q);
      if (p.out) {
        if (p.fwd) a.once('fall2', 'out', 1.1);                                         // face down (shot in the back)
        else if (p.sweep && a.has('fall_sweep')) a.once('fall_sweep', 'out', 1.3, 0.06);    // shot in the chest: swept off their feet
        else a.once('fall', 'out', 1.25);
      }
      else if (p.down > V_GETUP) a.once('fall', 'thrown' + p.falls, V_FALL_SPEED);       // thrown by a vehicle: down ...
      else if (p.down > 0) {                                                             // ... and up again
        // The fall left the body lying behind where it stood, and the get-up clip starts at its own origin: the model moves
        // over as the one fades into the other, so the body itself stays where it lies.
        const FADE = 0.3, w = Math.min(1, (V_GETUP - p.down) / FADE);
        a.once('get_up', 'getup' + p.falls, V_GETUP_SPEED, FADE);
        a.root.position.add(V.copy(a.lie).multiplyScalar(w).applyQuaternion(Q));
      } else if (p.flinch > 0) {
        // two ways of taking a punch, turn about: to the head, to the body
        if (p.hits % 2) a.once('hit', 'hit' + p.hits, CLIP_SECS.hit / FLINCH, 0.06);
        else a.once('hit2', 'hit' + p.hits, CLIP_SECS.hit2 / FLINCH, 0.06);
      } else if (p.block > 0) a.once('block', 'block' + p.blockN, CLIP_SECS.block / BLOCK, 0.06);
      else if (p.atkKind === 2) a.once('kick', 'atk' + p.atkN, ACTOR_KICK);
      else if (p.atkKind) a.once('punch', 'atk' + p.atkN, ACTOR_PUNCH);
      else if (p.mode) a.move(p.moving > 0.5 ? (p.hostile || p.grudge > 0 ? CHASE : ANGRY_CHASE) : 0, 'fight_idle');   // on guard between blows
      else if (p.hold > 0) a.once('shove', 'shove' + p.bumpN, CLIP_SECS.shove / 0.95);                  // brushed against: a stumble
      else a.move(p.speed * (p.panic > 0 ? 1.8 : 1) * (p.moving > 0.5 ? 1 : 0), p.wait > 0 ? p.idleClip : 'idle');
      a.update(this.dt);
    }
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const V = new THREE.Vector3(), Q = new THREE.Quaternion();
