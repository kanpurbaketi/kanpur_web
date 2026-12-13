import * as THREE from 'three';
import type { CollisionWorld } from '../player/collide';
import type { Ramu } from '../player/ramu';
import type { Actor } from '../world/actors';
import { Person } from '../world/person';

/*
 Crowd control (stage 2, beats 18-20; plans/12-stage2-part2.md, 5): fans who run at a VIP (Bips, Sharma ji), and Lallan's
 shove, which sends them reeling back. Nobody is hurt.
   Fans     a pool of rigged crowd people. One comes out of the poor crowd by the gate (the user's map: either side of
            the corridor, in both bands, and the barrier's front by its gap), goes to the steel barrier, climbs it and
            runs at a VIP; once on them, presses (arms going, shouting) until shoved off. Lallan's shove while one is on the
            barrier throws him back over it (he lands outside, gets up, goes back into the crowd); once over, it sends
            him reeling (now and then falling), after which he gives up (out by the arch) or comes again.
   VIPs     whoever the fans want: where they run to (`reach`, the foot of the stage for Bips up on it), and whether
            anybody is on them (an escort stops while a fan is on its VIP).
   pressure how close they get: each fan on a VIP fills it, none lets it drain; full is the mission failed.
   guards   the VIPs' own guards shove a fan off now and then, slowly; Lallan does most of it.
 The shove is Ramu's punch key with `punchClip = 'shove'` (src/player/ramu.ts): when his hands meet, the fan in front of
 him within reach goes.
*/

export interface Vip {
  person: Person;
  /** where the fans run to (default: where the VIP is) */
  reach?: () => THREE.Vector3;
  /** how many fans it takes before the escort stops (default 1) */
  hold?: number;
  /** the fans spread along this line (world, unit) either side of `reach`, not round it: where the VIP is reached across
   *  a gap between things (the sofas, the stage's front) */
  line?: THREE.Vector3;
}

type State = 'gone' | 'go' | 'grab' | 'over' | 'thrown' | 'lie' | 'run' | 'press' | 'reel' | 'down' | 'up' | 'cool' | 'leave';

interface Fan {
  p: Person;
  state: State;
  t: number;
  vip: Vip | null;
  /** where round the VIP they want to stand (an angle) */
  ang: number;
  /** pushed back: the slide's speed, decaying */
  vx: number; vz: number;
  /** the place in the crowd they came out of (and go back to) */
  home: THREE.Vector3;
  speed: number;
  /** where they climb (null: they came straight out, no barrier between) */
  pt: JumpPoint | null;
  /** over the barrier (inside, with the VIPs) */
  inside: boolean;
  /** the climb's and the throw's ends */
  a: THREE.Vector3; b: THREE.Vector3;
  /** pushed off by Lallan: once on his or her feet, gives up and goes */
  beaten: boolean;
  /** held up on the way (s), and so going the other way round (the next lane) */
  stuck: number; alt: boolean;
  /** where they were last frame (how far they got) */
  last: THREE.Vector3;
}

const PRESS_R = 1.05;           // m from a VIP: a fan this close is on them
const SHOVE_REACH = 1.9;        // m in front of Lallan
const GUARD_EVERY = 5.5;
const GUARD_WALK = 2.0;         // m/s at most, an escorting guard catching up (a brisk walk: the walk clip, not the run)        // s between a guard's shoves (each guard)
const PRESS_FILL = 0.05;        // pressure per second per fan on a VIP
const PRESS_DRAIN = 0.1;        // pressure lost per second with nobody on them
/** a body's half width, keeping people apart */
const BODY_R = 0.27;
/** moved by a script of their own (on the barrier, thrown over it, lying): left where they are */
const FIXED = new Set<State>(['gone', 'grab', 'over', 'thrown', 'lie']);
/** who Lallan's shove can take: on the barrier (thrown back over), or over it and after a VIP (sent reeling) */
const SHOVABLE = new Set<State>(['grab', 'over', 'run', 'press', 'cool']);

export class Fans {
  readonly fans: Fan[] = [];
  vips: Vip[] = [];
  guards: Person[] = [];
  /** 0..1: full is failed */
  pressure = 0;
  /** pressure per second for each fan on a VIP; seconds between a guard's shoves */
  fill = PRESS_FILL;
  guardEvery = GUARD_EVERY;
  /** coming out now: how many at once at most, and seconds between one and the next */
  most = 0;
  every = 3;
  /** places in the crowd a fan can come out of (world, on the ground), with nothing to climb */
  spawns: THREE.Vector3[] = [];
  /** places on the barrier a fan climbs at (used before `spawns`; its `in` is what is measured from the VIP) */
  points: JumpPoint[] = [];
  /** a fan going from `p` to `to` past the fences: where to go first (the barrier's gap), or null: straight there */
  route: ((p: THREE.Vector3, to: THREE.Vector3, alt?: boolean) => THREE.Vector3 | null) | null = null;
  /** where a fan who is inside leaves by (and is gone) */
  exit: THREE.Vector3 | null = null;
  /** thrown back over the barrier by Lallan */
  thrown = 0;
  /** a spawn is only used this far (m) from the VIP it is for */
  spawnNear = 4.5;
  spawnFar = 16;
  /** fans shoved off by Lallan */
  shoved = 0;
  /** walls and the chairs to keep out of (null: walk through everything) */
  solid: CollisionWorld | null = null;
  /** others nobody walks through: the VIPs, their guards (Lallan is always one) */
  bodies: () => Person[] = () => [];
  private next = 0;
  private seen = -1;
  private landIn = -1;
  private guardT = new Map<Person, number>();

  constructor(actors: Actor[], world: THREE.Object3D, private ramu: Ramu) {
    for (const a of actors) {
      const p = new Person(a, 0, 0, 0, 0);
      p.talkClip = null;
      p.visible = false;
      world.add(a.root);
      this.fans.push({ p, state: 'gone', t: 0, vip: null, ang: 0, vx: 0, vz: 0, home: new THREE.Vector3(), speed: 3, pt: null, inside: true, a: new THREE.Vector3(), b: new THREE.Vector3(), beaten: false, stuck: 0, alt: false, last: new THREE.Vector3() });
    }
  }

  /** everyone back into the crowd at once, the bar empty (a phase starts, or starts again) */
  reset(): void {
    for (const f of this.fans) { f.state = 'gone'; f.p.visible = false; f.vip = null; }
    this.pressure = 0;
    this.next = 1.5;
    this.most = 0;
  }

  /** how many fans are on this VIP now */
  on(v: Vip): number {
    let n = 0;
    for (const f of this.fans) if (f.vip === v && f.state === 'press') n++;
    return n;
  }

  private reachOf(v: Vip): THREE.Vector3 { return v.reach ? v.reach() : v.person.position; }

  private spawn(): void {
    const free = this.fans.find((f) => f.state === 'gone');
    if (!free || !this.vips.length || (!this.spawns.length && !this.points.length)) return;
    const vip = this.vips[Math.floor(Math.random() * this.vips.length)];
    const at = this.reachOf(vip), r = this.ramu.position;
    free.beaten = false; free.stuck = 0; free.alt = false;
    if (this.points.length) {
      // a place on the barrier nobody is climbing at, near enough to the VIP, its crowd side not right under Lallan's nose
      const busy = new Set(this.fans.filter((f) => f.state !== 'gone' && f.pt).map((f) => f.pt));
      const ok = this.points.filter((q) => {
        const d = Math.hypot(q.in.x - at.x, q.in.z - at.z);
        return !busy.has(q) && d > this.spawnNear && d < this.spawnFar && Math.hypot(q.from.x - r.x, q.from.z - r.z) > 2.2;
      });
      if (!ok.length) return;
      const q = ok[Math.floor(Math.random() * ok.length)];
      free.pt = q;
      free.inside = false;
      free.home.copy(q.from);
      free.p.place(q.from.x, q.from.z, free.p.towards(q.out.x, q.out.z));
      free.p.position.y = 0;
      free.p.visible = true;
      free.p.idle();
      free.p.walkTo(q.out.x, q.out.z, 2.0 + Math.random() * 0.6);
      free.vip = vip;
      free.ang = Math.atan2(q.in.x - at.x, q.in.z - at.z) + (Math.random() - 0.5) * 0.9;
      free.speed = 2.6 + Math.random() * 1.2;
      free.state = 'go';
      free.t = 0;
      return;
    }
    // a place in the crowd near enough to the VIP, and not right under Lallan's nose
    const ok = this.spawns.filter((s) => {
      const d = Math.hypot(s.x - at.x, s.z - at.z);
      return d > this.spawnNear && d < this.spawnFar && Math.hypot(s.x - r.x, s.z - r.z) > 2.5;
    });
    if (!ok.length) return;
    const s = ok[Math.floor(Math.random() * ok.length)];
    free.pt = null;
    free.inside = true;
    free.home.copy(s);
    free.p.place(s.x, s.z, free.p.towards(at.x, at.z));
    free.p.position.y = 0;
    free.p.visible = true;
    free.p.idle();
    free.vip = vip;
    free.ang = Math.atan2(s.x - at.x, s.z - at.z) + (Math.random() - 0.5) * 0.9;
    free.speed = 2.6 + Math.random() * 1.2;
    free.state = 'run';
    free.t = 0;
  }

  /** shove this fan away from (x, z): a stagger back, or a fall */
  private shove(f: Fan, fromX: number, fromZ: number, hard: boolean): void {
    const dx = f.p.position.x - fromX, dz = f.p.position.z - fromZ, d = Math.hypot(dx, dz) || 1;
    const k = hard ? 4.6 : 2.4;
    f.vx = (dx / d) * k; f.vz = (dz / d) * k;
    f.p.place(f.p.position.x, f.p.position.z, Math.atan2(dx / d, dz / d));     // their back to the push
    const fall = hard && Math.random() < 0.3 && f.p.actor.has('fall');
    if (fall) { f.p.gesture('fall', `fall${Math.random()}`, 99); f.state = 'down'; f.t = 1.9; }
    else { f.p.gesture('hit2', `reel${Math.random()}`, 1.1); f.state = 'reel'; f.t = 1.0; }
  }

  /** on the barrier: thrown back over it, to land on his back outside */
  private throwBack(f: Fan): void {
    const q = f.pt!;
    f.a.copy(f.p.position);
    f.b.copy(q.out).addScaledVector(q.out.clone().sub(q.in).setY(0).normalize(), 1.1);
    f.p.place(f.a.x, f.a.z, f.p.towards(this.ramu.position.x, this.ramu.position.z));
    f.p.gesture('fall', `ft${Math.random()}`, 99);
    f.p.face.talking = false;
    f.state = 'thrown'; f.t = 0;
    f.inside = false;
    this.thrown++;
  }

  /** a fan who has given up: back into the crowd (outside), or out by the exit (inside) */
  private goHome(f: Fan): void {
    f.state = 'leave';
    f.p.idle();
    f.p.face.talking = false;
    const to = f.inside && this.exit ? this.exit : f.home;
    const via = f.inside ? this.route?.(f.p.position, to) : null;
    f.p.walkTo((via ?? to).x, (via ?? to).z, 1.4);
  }

  update(dt: number): void {
    const ramu = this.ramu;
    // the shove: when his hands get there, whoever is in front of him and within reach goes
    if (this.seen < 0) this.seen = ramu.punches;
    if (ramu.punches !== this.seen) {
      this.seen = ramu.punches;
      if (ramu.punchClip === 'shove') {
        const f = this.nearest(ramu.position.x, ramu.position.z, 2.4);
        if (f) ramu.faceTowards(f.p.position.x, f.p.position.z);
        this.landIn = ramu.punchDelay;
      }
    }
    if (this.landIn >= 0 && (this.landIn -= dt) < 0) {
      this.landIn = -1;
      // one push does it: everyone in front of him within reach goes (off the barrier and back over it, or reeling
      // away, and then off home)
      const fx = -Math.sin(ramu.facing), fz = -Math.cos(ramu.facing);
      let n = 0;
      for (const f of this.fans) {
        if (!SHOVABLE.has(f.state)) continue;
        const dx = f.p.position.x - ramu.position.x, dz = f.p.position.z - ramu.position.z, d = Math.hypot(dx, dz);
        if (d > SHOVE_REACH || (dx * fx + dz * fz) < d * 0.2) continue;
        if (f.state === 'grab' || f.state === 'over') this.throwBack(f);
        else { this.shove(f, ramu.position.x, ramu.position.z, true); f.beaten = true; }
        n++;
      }
      if (n) { this.shoved += n; this.onShove?.(); }
    }

    // more of them come out of the crowd while the phase wants them
    const out = this.fans.filter((f) => f.state !== 'gone').length;
    if ((this.next -= dt) <= 0) {
      this.next = this.every * (0.7 + Math.random() * 0.6);
      if (out < this.most) this.spawn();
    }

    let pressing = 0;
    for (const f of this.fans) {
      if (f.state === 'gone') continue;
      const p = f.p, at = f.vip ? this.reachOf(f.vip) : p.position;
      f.t -= dt;
      switch (f.state) {
        case 'go':
          // up to the barrier, then hands on the top bar
          if (!p.walking) { p.faceTowards(f.pt!.in.x, f.pt!.in.z); p.gesture('pick_up', `fg${Math.random()}`, CLIMB_GRAB + 0.3); f.state = 'grab'; f.t = CLIMB_GRAB; }
          break;
        case 'grab':
          if (f.t <= 0) { f.a.copy(p.position); p.gesture('jump', `fj${Math.random()}`, CLIMB_OVER + 0.2); f.state = 'over'; f.t = CLIMB_OVER; }
          break;
        case 'over': {
          // up and over the top bar (1.1 m), down inside
          const k = Math.min(1, 1 - f.t / CLIMB_OVER), q = f.pt!;
          p.position.x = f.a.x + (q.in.x - f.a.x) * k;
          p.position.z = f.a.z + (q.in.z - f.a.z) * k;
          p.position.y = Math.sin(k * Math.PI) * 1.05;
          if (k >= 1) { p.position.y = 0; f.inside = true; f.state = 'run'; p.idle(); }
          break;
        }
        case 'thrown': {
          // flung back over the bar, landing on his back outside
          f.t += 2 * dt;                      // (counting up: f.t went down by dt above)
          const k = Math.min(1, f.t / THROW_SECS);
          p.position.x = f.a.x + (f.b.x - f.a.x) * k;
          p.position.z = f.a.z + (f.b.z - f.a.z) * k;
          p.position.y = Math.sin(k * Math.PI) * 1.2;
          if (k >= 1) { p.position.y = 0; f.state = 'lie'; f.t = 1.4; }
          break;
        }
        case 'lie':
          if (f.t <= 0) { p.gesture('get_up', `fu${Math.random()}`, 2.2); f.state = 'up'; f.t = 2.2; }
          break;
        case 'run': {
          // to their place round the VIP (which moves), running, then walking the last bit; through the barrier's gap
          // if it is between them
          // held up (somebody in the way in a narrow place): the other way round for a while
          const moved = Math.hypot(p.position.x - f.last.x, p.position.z - f.last.z);
          f.stuck = moved < f.speed * dt * 0.25 ? f.stuck + dt : Math.max(0, f.stuck - dt * 0.5);
          if (f.stuck > 1.0) { f.stuck = 0; f.alt = !f.alt; }
          const via = this.route?.(p.position, at, f.alt);
          if (via) { p.walkTo(via.x, via.z, f.speed); break; }
          let gx = at.x + Math.sin(f.ang) * PRESS_R * 0.85, gz = at.z + Math.cos(f.ang) * PRESS_R * 0.85;
          const ln = f.vip?.line;
          if (ln) {
            const k = Math.sin(f.ang * 7.3);                     // (which side, how far: steady for the fan)
            const off = Math.sign(k || 1) * (0.35 + 0.55 * Math.abs(k));
            gx = at.x + ln.x * off; gz = at.z + ln.z * off;
          }
          const d = Math.hypot(gx - p.position.x, gz - p.position.z);
          p.walkTo(gx, gz, d > 2 ? f.speed : 1.3);
          if (Math.hypot(at.x - p.position.x, at.z - p.position.z) < PRESS_R + 0.1) {
            f.state = 'press';
            p.place(p.position.x, p.position.z, p.towards(at.x, at.z));
            p.hold(Math.random() < 0.5 ? 'argue' : 'talk', 1.3);
            p.face.talking = true;
          }
          break;
        }
        case 'press': {
          pressing++;
          // they stay on the VIP as he or she edges on
          const d = Math.hypot(at.x - p.position.x, at.z - p.position.z);
          if (d > PRESS_R + 0.5) { f.state = 'run'; p.idle(); p.face.talking = false; }
          else p.turn(p.towards(at.x, at.z));
          break;
        }
        case 'reel': case 'down': {
          // sliding back from the shove, the slide dying away
          const k = Math.exp(-dt * 3.2);
          p.position.x += f.vx * dt; p.position.z += f.vz * dt;
          f.vx *= k; f.vz *= k;
          p.face.talking = false;
          if (f.t <= 0) {
            if (f.state === 'down') { p.gesture('get_up', `up${Math.random()}`, 2.2); f.state = 'up'; f.t = 2.2; }
            else if (f.beaten) this.goHome(f);                                 // had enough: off
            else { f.state = 'cool'; f.t = 1.2 + Math.random() * 2; p.idle(); p.faceTowards(at.x, at.z); }
          }
          break;
        }
        case 'up':
          if (f.t <= 0) {
            if (!f.inside || f.beaten) { this.goHome(f); break; }        // thrown back out, or pushed off: back into the crowd
            f.state = 'cool'; f.t = 1 + Math.random() * 1.5; p.idle(); p.faceTowards(at.x, at.z);
          }
          break;
        case 'cool':
          // a moment's thought: again (while the phase wants them), or give up
          if (f.t <= 0) {
            if (this.most > 0 && Math.random() < 0.55) { f.state = 'run'; f.speed = 2.4 + Math.random(); }
            else this.goHome(f);
          }
          break;
        case 'leave': {
          if (p.walking) break;
          // past the gap on the way out: on to the exit
          const to = f.inside && this.exit ? this.exit : f.home;
          if (Math.hypot(to.x - p.position.x, to.z - p.position.z) > 0.5) {
            const via = f.inside ? this.route?.(p.position, to) : null;
            p.walkTo((via ?? to).x, (via ?? to).z, 1.4);
          } else { f.state = 'gone'; p.visible = false; }
          break;
        }
      }
      f.last.copy(p.position);
      p.update(dt);
    }

    this.keepApart();

    // the guards: now and then one shoves a fan off the VIP he's with
    for (const g of this.guards) {
      let t = (this.guardT.get(g) ?? this.guardEvery * Math.random()) - dt;
      if (t <= 0) {
        const f = this.nearest(g.position.x, g.position.z, 1.8, true);
        if (f) {
          g.faceTowards(f.p.position.x, f.p.position.z);
          g.gesture('shove', `gs${Math.random()}`, 1.1);
          this.shove(f, g.position.x, g.position.z, false);
          t = this.guardEvery;
        } else t = 0.5;
      }
      this.guardT.set(g, t);
    }

    this.pressure = Math.max(0, Math.min(1, this.pressure + (pressing ? pressing * this.fill : -PRESS_DRAIN) * dt));
  }

  /** nobody through a wall, a row of chairs, or one another (the fans give way: the VIPs, the guards and Lallan do not) */
  private keepApart(): void {
    const loose = this.fans.filter((f) => f.p.visible && !FIXED.has(f.state));
    if (this.solid) for (const f of loose) {
      const p = f.p.position;
      [p.x, p.z] = this.solid.resolve(p.x, p.z, BODY_R, p.y);
    }
    const push = (a: THREE.Vector3, b: THREE.Vector3 | null, r: number) => {
      const dx = a.x - (b ? b.x : 0), dz = a.z - (b ? b.z : 0), d = Math.hypot(dx, dz);
      return d < r && d > 1e-4 ? [(dx / d) * (r - d), (dz / d) * (r - d)] as const : null;
    };
    for (let i = 0; i < loose.length; i++) {
      const a = loose[i].p.position;
      for (let j = i + 1; j < loose.length; j++) {
        const b = loose[j].p.position, k = push(a, b, BODY_R * 2);
        if (k && Math.abs(a.y - b.y) < 1) { a.x += k[0] / 2; a.z += k[1] / 2; b.x -= k[0] / 2; b.z -= k[1] / 2; }
      }
      for (const o of [...this.bodies(), null]) {
        const q = o ? o.position : this.ramu.position;
        if (o && !o.visible) continue;
        const k = push(a, q, BODY_R * 2 + 0.04);
        if (!k || Math.abs(a.y - q.y) >= 1) continue;
        a.x += k[0]; a.z += k[1];
        // somebody in the way: round them (a step to the side, the side they were already leaning to), not stuck behind
        const fan = loose[i], fx = -Math.sin(fan.p.facing), fz = -Math.cos(fan.p.facing), l = Math.hypot(k[0], k[1]);
        if (fan.p.walking && l > 1e-4 && fx * k[0] + fz * k[1] < 0) {
          let tx = -k[1] / l, tz = k[0] / l;
          const lean = fx * tx + fz * tz;
          if (Math.abs(lean) < 0.05 ? Math.sin(fan.ang * 5.1) < 0 : lean < 0) { tx = -tx; tz = -tz; }
          a.x += tx * Math.max(l, 0.02) * 1.6; a.z += tz * Math.max(l, 0.02) * 1.6;
        }
      }
    }
    // the walls have the last word (a push never puts anybody into the chairs)
    if (this.solid) for (const f of loose) {
      const p = f.p.position;
      [p.x, p.z] = this.solid.resolve(p.x, p.z, BODY_R, p.y);
    }
  }

  /** a shove of Lallan's landed (a sound, a count) */
  onShove: (() => void) | null = null;

  /** the nearest fan to (x, z) within r who can be shoved (`pressing`: only those on a VIP) */
  private nearest(x: number, z: number, r: number, pressing = false): Fan | null {
    let best: Fan | null = null, bd = r;
    for (const f of this.fans) {
      if (pressing ? f.state !== 'press' : !SHOVABLE.has(f.state)) continue;
      const d = Math.hypot(f.p.position.x - x, f.p.position.z - z);
      if (d < bd) { best = f; bd = d; }
    }
    return best;
  }

  /** everyone back into the crowd, walking (a phase over) */
  disperse(): void {
    this.most = 0;
    for (const f of this.fans) {
      if (f.state === 'gone' || f.state === 'leave') continue;
      f.p.face.talking = false;
      if (f.state === 'go' || f.state === 'grab') { f.p.position.y = 0; this.goHome(f); }     // (not over yet: back into the crowd)
      else if (f.state === 'run' || f.state === 'press' || f.state === 'cool') this.goHome(f);
    }
  }
}

/**
 An escort: a VIP and his or her guards walking a path at their own pace; the VIP stops while fans are on him or her and
 goes on when clear. The guards keep their places round the VIP (behind, to each side).
*/
export class Escort {
  private i = 0;
  done = false;
  /** the guards walking just now */
  private going = new Set<Person>();
  constructor(readonly vip: Vip, readonly path: THREE.Vector3[], readonly guards: Person[], private fans: Fans, readonly speed = 1.3) {}

  update(): void {
    const p = this.vip.person;
    if (this.done) return;
    const goal = this.path[this.i];
    const stopped = this.fans.on(this.vip) >= (this.vip.hold ?? 1);
    if (stopped) { p.place(p.position.x, p.position.z); p.idle(); }
    else if (!p.walking || Math.hypot(goal.x - p.position.x, goal.z - p.position.z) < 0.15) {
      if (Math.hypot(goal.x - p.position.x, goal.z - p.position.z) < 0.15) {
        if (++this.i >= this.path.length) { this.done = true; return; }
      }
      const g = this.path[this.i];
      p.walkTo(g.x, g.z, this.speed);
    }
    // the guards: behind and to the sides, keeping up
    const f = p.facing, fx = -Math.sin(f), fz = -Math.cos(f), rx = -fz, rz = fx;
    this.guards.forEach((g, k) => {
      // (two abreast behind: narrow enough for the aisle between the chairs)
      const side = this.guards.length === 1 ? 0 : (k % 2 ? 1 : -1) * 0.6;
      const back = 0.9 + Math.floor(k / 2) * 0.9;
      const tx = p.position.x - fx * back + rx * side, tz = p.position.z - fz * back + rz * side;
      // walking as people walk: at the VIP's pace (a little quicker to catch up, never a run), and once there, still,
      // not shuffling after every step the VIP takes (set off again only once a good step behind)
      const d = Math.hypot(tx - g.position.x, tz - g.position.z), on = this.going.has(g);
      if (d > (on ? 0.2 : 0.75)) {
        this.going.add(g);
        g.walkTo(tx, tz, Math.min(GUARD_WALK, Math.max(1.0, this.speed * (0.85 + d * 0.25))));
      } else {
        if (on) { this.going.delete(g); g.place(g.position.x, g.position.z); }
        if (!g.busy) g.turn(f);
      }
    });
  }
}

/*
 Mission 4 (beat 22): people jumping the barrier. One comes out of the crowd outside the steel barrier, goes to it,
 climbs over (a bend for the top bar, a jump over it) and runs for the foot of the stage. Lallan's shove on one on the
 barrier or inside it throws him back over it: he lands outside, falls, gets up and goes back into the crowd. One who
 gets to the stage counts; he dances there a moment and the guards see him off.
*/

export interface JumpPoint {
  /** outside the barrier, where he climbs from; inside, where he lands */
  out: THREE.Vector3; in: THREE.Vector3;
  /** from where he lands to the foot of the stage */
  run: THREE.Vector3[];
  /** where in the crowd he comes from */
  from: THREE.Vector3;
}

type JState = 'gone' | 'go' | 'grab' | 'over' | 'run' | 'thrown' | 'lie' | 'up' | 'leave' | 'there';

interface Jumper { p: Person; s: JState; t: number; pt: JumpPoint; i: number; a: THREE.Vector3; b: THREE.Vector3 }

const CLIMB_GRAB = 0.7, CLIMB_OVER = 0.9, THROW_SECS = 0.7;

export class Jumpers {
  readonly js: Jumper[];
  points: JumpPoint[] = [];
  /** at most this many at once, one every `every` seconds */
  most = 0;
  every = 4;
  /** how many got to the stage; how many Lallan threw back */
  reached = 0;
  thrown = 0;
  speed = 2.6;
  private next = 1;
  private seen = -1;
  private landIn = -1;

  constructor(people: Person[], private ramu: Ramu) {
    this.js = people.map((p) => ({ p, s: 'gone' as JState, t: 0, pt: null as unknown as JumpPoint, i: 0, a: new THREE.Vector3(), b: new THREE.Vector3() }));
  }

  reset(): void {
    for (const j of this.js) { j.s = 'gone'; j.p.visible = false; j.p.face.talking = false; }
    this.reached = this.thrown = 0;
    this.next = 1;
  }

  /** everyone back out (the mission over) */
  clear(): void {
    this.most = 0;
    for (const j of this.js) if (j.s !== 'gone') { j.s = 'gone'; j.p.visible = false; }
  }

  private spawn(): void {
    const j = this.js.find((q) => q.s === 'gone');
    if (!j || !this.points.length) return;
    // a point nobody is using now
    const busy = new Set(this.js.filter((q) => q.s !== 'gone').map((q) => q.pt));
    const free = this.points.filter((p) => !busy.has(p));
    if (!free.length) return;
    j.pt = free[Math.floor(Math.random() * free.length)];
    const f = j.pt.from;
    j.p.place(f.x, f.z);
    j.p.position.y = 0;
    j.p.idle();
    j.p.visible = true;
    j.p.walkTo(j.pt.out.x, j.pt.out.z, 2.2);
    j.s = 'go';
  }

  /** thrown back over the barrier from where he is */
  private throwBack(j: Jumper): void {
    j.a.copy(j.p.position);
    j.b.copy(j.pt.out).addScaledVector(j.pt.out.clone().sub(j.pt.in).setY(0).normalize(), 1.1);
    j.p.place(j.a.x, j.a.z, j.p.towards(this.ramu.position.x, this.ramu.position.z));
    j.p.gesture('fall', `jf${Math.random()}`, 99);
    j.s = 'thrown'; j.t = 0;
    this.thrown++;
  }

  update(dt: number): void {
    const ramu = this.ramu;
    // Lallan's shove: who's in front of him and within reach, on the barrier or over it, goes back over
    if (this.seen < 0) this.seen = ramu.punches;
    if (ramu.punches !== this.seen) {
      this.seen = ramu.punches;
      let near: Jumper | null = null, nd = 2.6;
      for (const j of this.js) {
        if (j.s !== 'grab' && j.s !== 'over' && j.s !== 'run') continue;
        const d = Math.hypot(j.p.position.x - ramu.position.x, j.p.position.z - ramu.position.z);
        if (d < nd) { nd = d; near = j; }
      }
      if (near) ramu.faceTowards(near.p.position.x, near.p.position.z);
      this.landIn = ramu.punchDelay;
    }
    if (this.landIn >= 0 && (this.landIn -= dt) < 0) {
      this.landIn = -1;
      const fx = -Math.sin(ramu.facing), fz = -Math.cos(ramu.facing);
      let best: Jumper | null = null, bd = 2.0;
      for (const j of this.js) {
        if (j.s !== 'grab' && j.s !== 'over' && j.s !== 'run') continue;
        const dx = j.p.position.x - ramu.position.x, dz = j.p.position.z - ramu.position.z, d = Math.hypot(dx, dz);
        if (d < bd && dx * fx + dz * fz > d * 0.2) { best = j; bd = d; }
      }
      if (best) { this.throwBack(best); this.onThrow?.(); }
    }

    if ((this.next -= dt) <= 0) {
      this.next = this.every * (0.75 + Math.random() * 0.5);
      if (this.js.filter((j) => j.s !== 'gone').length < this.most) this.spawn();
    }

    for (const j of this.js) {
      if (j.s === 'gone') continue;
      const p = j.p;
      j.t += dt;
      switch (j.s) {
        case 'go':
          if (!p.walking) { p.faceTowards(j.pt.in.x, j.pt.in.z); p.gesture('pick_up', `jg${Math.random()}`, CLIMB_GRAB + 0.3); j.s = 'grab'; j.t = 0; }
          break;
        case 'grab':
          if (j.t >= CLIMB_GRAB) { j.a.copy(p.position); p.gesture('jump', `jj${Math.random()}`, CLIMB_OVER + 0.2); j.s = 'over'; j.t = 0; }
          break;
        case 'over': {
          // up and over the top bar (1.1 m), down inside
          const k = Math.min(1, j.t / CLIMB_OVER);
          p.position.x = j.a.x + (j.pt.in.x - j.a.x) * k;
          p.position.z = j.a.z + (j.pt.in.z - j.a.z) * k;
          p.position.y = Math.sin(k * Math.PI) * 1.05;
          if (k >= 1) { p.position.y = 0; j.s = 'run'; j.i = 0; }
          break;
        }
        case 'run': {
          const g = j.pt.run[j.i];
          if (!p.walking || Math.hypot(g.x - p.position.x, g.z - p.position.z) < 0.2) {
            if (Math.hypot(g.x - p.position.x, g.z - p.position.z) < 0.2) j.i++;
            if (j.i >= j.pt.run.length) {
              // at the foot of the stage: one more of them through
              this.reached++;
              this.onReach?.();
              p.place(p.position.x, p.position.z);
              p.hold(Math.random() < 0.5 ? 'dance_silly' : 'dance_hiphop');
              j.s = 'there'; j.t = 0;
              break;
            }
            const n = j.pt.run[j.i];
            p.walkTo(n.x, n.z, this.speed);
          }
          break;
        }
        case 'thrown': {
          // flung back over the bar, landing on his back outside
          const k = Math.min(1, j.t / THROW_SECS);
          p.position.x = j.a.x + (j.b.x - j.a.x) * k;
          p.position.z = j.a.z + (j.b.z - j.a.z) * k;
          p.position.y = Math.sin(k * Math.PI) * 1.2;
          if (k >= 1) { p.position.y = 0; j.s = 'lie'; j.t = 0; }
          break;
        }
        case 'lie':
          if (j.t > 1.4) { p.gesture('get_up', `ju${Math.random()}`, 2.2); j.s = 'up'; j.t = 0; }
          break;
        case 'up':
          if (j.t > 2.2) { p.idle(); p.walkTo(j.pt.from.x, j.pt.from.z, 1.3); j.s = 'leave'; }
          break;
        case 'there':
          if (j.t > 3.5) { p.idle(); p.walkTo(j.pt.in.x, j.pt.in.z, 2.4); j.s = 'leave'; }
          break;
        case 'leave':
          if (!p.walking) { j.s = 'gone'; p.visible = false; }
          break;
      }
      p.update(dt);
    }
  }

  onThrow: (() => void) | null = null;
  onReach: (() => void) | null = null;
}
