import * as THREE from 'three';
import type { Ramu, Ride } from '../../player/ramu';
import { Rider, type RidePose } from '../../player/rider';
import { makeActors } from '../../world/actors';
import { kurtaOn, maskOn } from '../../world/clothShell';
import { findBone } from '../../world/handProp';
import { Person } from '../../world/person';
import { buildEidgahRow } from '../../world/eidgahRow';
import { buildSchools, CONVENT, SCHOOL, SOCIETY } from '../../world/schoolSites';
import { buildHome, HOME_DOOR } from '../../world/srinivasHome';
import type { MapData } from '../../world/types';
import { cloneCar, loadPBR, loadWheels } from '../../world/vehicleModels';
import { RhymeQuiz } from '../../ui/rhyme';
import type { Director } from './director';
import { RoadPath } from './roadPath';
import { audio, playSfx } from './sfx';
import type { StoryBike, StoryHooks } from './stage1';

/*
 stage 7 (the user's script, 2026-12-26): Ramu's day at school, which he spends out of it. Harsh Nagar, by day.
   mission 1    Srinivas takes him to school on the scooter (he rides behind; the ride is a scene). At the gate of the
                sarkari school his friend stops him: the monitor of Sunita's class is bothering her
   mission 2    on the friend's cycle, the friend on the carrier, to Sunita's school, the convent
   mission 3    they wait outside it till the bell at two; Rahul comes out and bolts on his cycle. Ride up beside him:
                the friend kicks his cycle; five kicks bring him down. He is only the monitor: "she loves you"; he gives
                them her address
   mission 4    the love letter: four are offered, one of them fit to send
   mission 5    to the society where she lives
   mission 6    not past the guard: over the wall by the handcart, up the rain pipe, along the ledge, across to her
                balcony; the letter given, her father's voice, out again before the guard has him
   mission 7    back to their own school, where Srinivas comes for him
 `from`: 0 the stage from its start; else a test start (src/game/stages.ts TEST_STARTS[6]).
 The places are src/world/schoolSites.ts. The lines the script does not give (Srinivas's, Sunita's, her father's, the
 guard's, the friend's at the wall, the letters) are made up to carry it.
*/

type P2 = [number, number];
const P = (x: number, z: number, y = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _w = new THREE.Quaternion(), _ax = new THREE.Vector3();

/** a two-wheeler the story moves itself (Srinivas's scooter, Rahul's cycle): its body, its wheels rolling, its bars turning */
export class Wheeled {
  readonly group = new THREE.Group();
  x = 0; z = 0; heading = 0; roll = 0; steer = 0; dist = 0;
  private spins: { spin: THREE.Object3D; r: number }[] = [];
  private fork: THREE.Group | null = null;
  private stand: THREE.Object3D[] = [];

  static async make(name: string, scene: THREE.Object3D): Promise<Wheeled> {
    const [parts, wheels] = await Promise.all([loadPBR(name).catch(() => []), loadWheels(name).catch(() => [])]);
    const v = new Wheeled();
    const mesh = (q: { geo: THREE.BufferGeometry; mat: THREE.Material }): THREE.Mesh => { const m = new THREE.Mesh(q.geo, q.mat); m.castShadow = true; return m; };
    for (const q of parts) if (!q.wheel) v.group.add(mesh(q));
    const bars = wheels.find((w) => w.r <= 0 && !w.stand);
    if (bars) { v.fork = new THREE.Group(); v.fork.position.copy(bars.hub); for (const q of bars.parts) v.fork.add(mesh(q)); v.group.add(v.fork); }
    for (const w of wheels) {
      if (w === bars) continue;
      if (w.stand) { for (const q of w.parts) { const m = mesh(q); v.stand.push(m); v.group.add(m); } continue; }
      const hub = new THREE.Group(), spin = new THREE.Group();
      for (const q of w.parts) spin.add(mesh(q));
      hub.add(spin);
      if (w.steer && v.fork && bars) { hub.position.copy(w.hub).sub(bars.hub); v.fork.add(hub); }
      else { hub.position.copy(w.hub); v.group.add(hub); }
      v.spins.push({ spin, r: w.r });
    }
    v.group.rotation.order = 'YXZ';
    scene.add(v.group);
    return v;
  }

  /** where it is, the way it points, how far it leans (to its left > 0); `moved` m rolled since the last */
  put(x: number, z: number, heading: number, moved = 0, roll = 0): void {
    this.x = x; this.z = z; this.heading = heading; this.roll = roll; this.dist += moved;
    this.group.position.set(x, 0.02, z);
    this.group.rotation.set(0, heading, -roll);
    for (const s of this.spins) s.spin.rotation.x = this.dist / s.r;
    if (this.fork) this.fork.rotation.y = this.steer;
    for (const s of this.stand) s.visible = false;
  }
  /** standing on its stand */
  park(x: number, z: number, heading: number): void { this.put(x, z, heading); for (const s of this.stand) s.visible = true; }
  frame(out: THREE.Matrix4): THREE.Matrix4 { this.group.updateMatrixWorld(true); return out.copy(this.group.matrixWorld); }
  set visible(v: boolean) { this.group.visible = v; }
}

/** somebody on a vehicle's seat (the rider's IK): up on to it from where they stood (w 0 -> 1), posed on it every frame */
export class Seat {
  on = false;
  private w = 0;
  private rig: Rider;
  readonly pose: RidePose;
  constructor(private p: Person, kind: string, private frameOf: (out: THREE.Matrix4) => unknown) {
    this.rig = new Rider(p.actor.root.children[0]);
    this.pose = { frame: new THREE.Matrix4(), kind, steer: 0, dist: 0, w: 0, sx: 0, sz: 0 };
  }
  sit(now = false): void {
    if (this.on) return;
    this.on = true; this.w = now ? 1 : 0;
    this.pose.sx = this.p.position.x; this.pose.sz = this.p.position.z;
    this.p.walkTo(this.p.position.x, this.p.position.z);
    this.p.idle();
  }
  off(x: number, z: number, ry?: number): void {
    this.on = false; this.w = 0;
    this.p.actor.root.quaternion.identity();
    this.p.place(x, z, ry);
    this.p.position.y = 0;
    this.p.idle();
  }
  update(dt: number, rolled = 0, steer = 0): void {
    if (!this.on) return;
    this.w = Math.min(1, this.w + dt / 0.8);
    this.pose.w = this.w; this.pose.dist = rolled; this.pose.steer = steer;
    this.frameOf(this.pose.frame);
    this.rig.apply(this.p.actor.root, this.p.actor.root, this.pose);
  }
}

/** the school bell: a brass plate struck, again and again */
function bell(strokes = 9): void {
  try {
    const a = audio();
    for (let i = 0; i < strokes; i++) for (const [hz, g] of [[1320, 0.11], [1985, 0.05], [2710, 0.03]] as const) {
      const o = a.createOscillator(), v = a.createGain(), t0 = a.currentTime + i * 0.24;
      o.type = 'sine'; o.frequency.value = hz;
      v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(g, t0 + 0.01); v.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.5);
      o.connect(v).connect(a.destination);
      o.start(t0); o.stop(t0 + 0.55);
    }
  } catch { /* no sound yet */ }
}

/** the clock at the top right while they wait for two o'clock */
class Clock {
  private el = document.createElement('div');
  constructor() {
    this.el.style.cssText = 'position:fixed;right:18px;top:74px;z-index:18;padding:7px 13px;border-radius:10px;background:rgba(20,16,12,.72);color:#fff;font:700 20px system-ui,sans-serif;letter-spacing:.5px;border-left:4px solid #f2992a;pointer-events:none';
    this.el.hidden = true;
    document.body.append(this.el);
  }
  /** minutes past one o'clock */
  show(min: number): void { const m = Math.floor(min); this.el.hidden = false; this.el.textContent = m >= 60 ? '2:00 PM' : `1:${String(m).padStart(2, '0')} PM`; }
  hide(): void { this.el.hidden = true; }
}

export async function stage7(d: Director, ramu: Ramu, map: MapData, hooks: StoryHooks, scene: THREE.Object3D, from = 0): Promise<void> {
  const solid = hooks.solid?.() ?? null;
  scene.add(buildHome(solid));
  scene.add(buildEidgahRow(solid));
  scene.add(buildSchools(solid).group);
  const start = Math.max(1, from);
  const at = (n: number): boolean => start <= n;

  // ---- the places
  const lane: P2 = [HOME_DOOR[0], HOME_DOOR[1] - 1.9];
  const scooterAt: P2 = [HOME_DOOR[0] + 2.6, HOME_DOOR[1] - 2.2];
  for (const [p, r] of [[scooterAt, 10], [SCHOOL.drop, 14], [CONVENT.gate, 16], [SOCIETY.gate, 14]] as const) hooks.keepTrafficOff?.(p[0], p[1], r);
  const cycleH = SCHOOL.cycle[2];
  const bike: StoryBike | null = hooks.bike?.(SCHOOL.cycle[0], SCHOOL.cycle[1], cycleH, 'cycle') ?? null;
  const here = (): P2 => (bike?.on ? [bike.x, bike.z] : [ramu.position.x, ramu.position.z]);
  const near = (p: readonly [number, number, ...number[]], r: number): boolean => dist(here()[0], here()[1], p[0], p[1]) < r;
  const fwd = (h: number): P2 => [Math.sin(h), Math.cos(h)], left = (h: number): P2 => [Math.cos(h), -Math.sin(h)];

  // ---- the cast
  const [[sa], [fa], [ra], [ga], [ua], kidsA, girlsA, scooter, rcycle] = await Promise.all([
    makeActors('srinivas', 1), makeActors('boy', 1, false, ['']), makeActors('kid', 1), makeActors('girl', 1, false, ['college_girl_c']),
    makeActors('security', 1, false, ['']), makeActors('kid', 4, true), makeActors('girl', 3, true),
    Wheeled.make('scooter', scene), Wheeled.make('cycle', scene),
  ]);
  const person = (a: typeof sa, p: readonly [number, number, ...number[]], ry = 0, shown = true): Person => {
    scene.add(a.root);
    const q = new Person(a, p[0], 0, p[1], ry);
    q.talkClip = 'talk';
    q.visible = shown;
    d.frame.add((dt) => q.update(dt));
    return q;
  };
  const papa = person(sa, scooterAt), friend = person(fa, SCHOOL.friend, SCHOOL.friendRy), rahul = person(ra, CONVENT.inside, 0, false);
  const sunita = person(ga, SOCIETY.sunita, SOCIETY.sunitaRy, false), guard = person(ua, SOCIETY.guard, SOCIETY.guardRy);
  ra.root.scale.multiplyScalar(1.08);
  kurtaOn(sa.root);                                      // (Srinivas in his kurta, as he goes out in stage 5)
  guard.solid = solid;
  guard.hold('sitting_talking');
  guard.position.y = -0.42;                              // (on his chair)
  const kids = [...kidsA, ...girlsA].map((a, i) => person(a, CONVENT.yard(i), 0, false));
  rcycle.visible = false;

  // ---- Srinivas on his scooter, Rahul on his cycle, the friend behind Ramu on the carrier
  const papaSeat = new Seat(papa, 'scooter', (m) => scooter.frame(m));
  const rahulSeat = new Seat(rahul, 'cycle', (m) => rcycle.frame(m));
  const pillion = new Seat(friend, 'cycle_pillion', (m) => bike?.frame(m));
  scooter.park(scooterAt[0], scooterAt[1], -Math.PI / 2);
  papaSeat.sit(true);
  // the friend's kick: his leg on that side swung out from the carrier
  let kickT = 0, kickSide = 1;
  const kickBones = (['Left', 'Right'] as const).map((s) => ({ up: findBone(fa.root, `${s}UpLeg`), low: findBone(fa.root, `${s}Leg`) }));
  d.frame.add((dt) => {
    papaSeat.update(dt, scooter.dist);
    rahulSeat.update(dt, rcycle.dist, rcycle.steer);
    pillion.update(dt);
    if (kickT > 0 && pillion.on && bike) {
      kickT -= dt;
      const k = Math.sin(Math.min(1, (0.42 - kickT) / 0.42) * Math.PI), b = kickBones[kickSide > 0 ? 0 : 1];
      if (b.up?.parent) {
        const [fx, fz] = fwd(bike.heading);
        b.up.parent.getWorldQuaternion(_p);
        _w.setFromAxisAngle(_ax.set(fx, 0, fz), kickSide * 1.15 * k);
        b.up.quaternion.premultiply(_q.copy(_p).invert().multiply(_w).multiply(_p));
        b.low?.quaternion.slerp(_q.identity(), 0.85 * k);
        b.up.updateMatrixWorld(true);
      }
    }
  });
  /** beside the cycle, on its left, level with the carrier */
  const besideBike = (side = 0.8, back = 0.6): P2 => {
    if (!bike) return [ramu.position.x + 1, ramu.position.z];
    const [fx, fz] = fwd(bike.heading), [lx, lz] = left(bike.heading);
    return [bike.x + lx * side - fx * back, bike.z + lz * side - fz * back];
  };
  /** the friend keeps with Ramu on foot, and gets up behind once Ramu is on the cycle */
  let escorting = false, escortT = 0;
  d.frame.add((dt) => {
    if (!escorting || pillion.on || d.cutting || (escortT -= dt) > 0) return;
    escortT = 0.35;
    const r = ramu.ride;
    if (bike?.on && r && r.w >= 1) {
      const [bx, bz] = besideBike(), gap = dist(friend.position.x, friend.position.z, bx, bz);
      if (gap < 1.3) pillion.sit();
      else friend.walkTo(bx, bz, gap > 5 ? 3.6 : 1.9);
      return;
    }
    const f = ramu.facing, tx = ramu.position.x + Math.cos(f) * 1.1 + Math.sin(f) * 0.9, tz = ramu.position.z - Math.sin(f) * 1.1 + Math.cos(f) * 0.9;
    const gap = dist(friend.position.x, friend.position.z, tx, tz);
    if (gap > 0.7) friend.walkTo(tx, tz, gap > 4 ? 3.4 : 1.5);
  });
  /** both off the cycle, standing by it (the cycle put at x, z if given) */
  const dismount = (x?: number, z?: number, h?: number): void => {
    if (!bike) return;
    if (x !== undefined && z !== undefined && h !== undefined) bike.put(x, z, h);
    const out = bike.on ? bike.off(x, z, h) : null;
    const [lx, lz] = left(bike.heading), [fx, fz] = fwd(bike.heading);
    if (out) ramu.standAt(out[0], out[1]); else ramu.standAt(bike.x + lx * 0.9 + fx * 0.3, bike.z + lz * 0.9 + fz * 0.3);
    pillion.off(bike.x - lx * 0.9 - fx * 0.5, bike.z - lz * 0.9 - fz * 0.5);
  };
  /** both on it, at x, z (a test start, a restart) */
  const mounted = (x: number, z: number, h: number): void => {
    if (!bike) return;
    if (bike.on) bike.off();
    bike.put(x, z, h);
    ramu.standAt(x + 0.8, z);
    bike.mount?.();
    const [bx, bz] = besideBike();
    if (pillion.on) pillion.off(bx, bz); else friend.place(bx, bz);
    pillion.sit(true);
  };
  /** the cycle stood at x, z; Ramu and the friend on foot beside it */
  const afoot = (x: number, z: number, h: number): void => {
    if (!bike) { ramu.standAt(x, z); return; }
    dismount(x, z, h);
  };
  const walkP = async (p: Person, to: readonly [number, number, ...number[]], speed = 1.5): Promise<void> => {
    p.walkTo(to[0], to[1], speed);
    await d.until(() => !p.walking || d.skipped);
    p.place(to[0], to[1]);
  };
  const walkMe = async (to: readonly [number, number, ...number[]], face?: number, speed = 1.4): Promise<void> => {
    const x0 = ramu.position.x, z0 = ramu.position.z, y = ramu.position.y, dx = to[0] - x0, dz = to[1] - z0, len = Math.hypot(dx, dz);
    const ry = Math.atan2(-dx, -dz);
    if (len > 0.05) await d.tween(Math.max(0.3, len / speed), (k) => ramu.sitAt(x0 + dx * k, y, z0 + dz * k, ry, 'walk'));
    ramu.sitAt(to[0], y, to[1], face ?? ry, 'idle');
  };
  /** the camera on two people talking: from beside the first, over to the second */
  const two = (a: { position: THREE.Vector3 }, b: { position: THREE.Vector3 }, back = 3.4, up = 1.5, fov = 42): void => {
    const mx = (a.position.x + b.position.x) / 2, mz = (a.position.z + b.position.z) / 2, dx = b.position.x - a.position.x, dz = b.position.z - a.position.z, l = Math.hypot(dx, dz) || 1;
    d.shot({ pos: P(mx - (dz / l) * back, mz + (dx / l) * back, up), look: P(mx, mz, 1.2), fov }, 0);
  };
  const ryTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
  const face = (who: Person | Ramu, fov = 38, side = 0.5): void => d.shot(d.front(who, { dist: 2.1, side, drop: 0.15, fov }), 0);
  if (import.meta.env.DEV) Object.assign(window, { __s7: { bike, friend, rahul, sunita, guard, papa, scooter, rcycle, SCHOOL, CONVENT, SOCIETY } });

  // ---- the ways
  const toSchool = RoadPath.find(map.roads, [scooterAt, [370, -412], [440, -327], [395.4, -48.8], [296.5, 132.2], SCHOOL.drop]);
  const flee = RoadPath.find(map.roads, [CONVENT.out, [465, -296], [395.4, -48.8], [296.5, 132.2], [212.5, 270.8]]);

  // =========================================================================== mission 1: to school behind Papa
  if (at(1)) {
    ramu.standAt(lane[0] - 0.6, lane[1] - 0.2);
    ramu.faceTowards(scooterAt[0], scooterAt[1]);
    ramu.yaw = ramu.facing;
    await d.scene(async () => {
      d.shot({ pos: P(HOME_DOOR[0] - 5.2, HOME_DOOR[1] - 7.2, 1.7), look: P(HOME_DOOR[0] + 1.2, HOME_DOOR[1] - 1.6, 1.2), fov: 46 }, 0, new THREE.Vector3(0.1, 0, 0.04));
      await d.wait(1.2);
      await d.say('srinivas', papa.face, 'chal');
      face(ramu, 40);
      await d.say('ramu', ramu.face, 'aaya');
    });
    let aboard = false;
    d.prompt = { key: 'act.s7.sit', when: () => !aboard && dist(ramu.position.x, ramu.position.z, scooterAt[0], scooterAt[1]) < 2.2, act: () => { aboard = true; } };
    await d.mission(1, 'm.s7.school', [{ at: scooterAt, hint: 'm.s7.school.h1', done: () => aboard }]);
    d.prompt = null;

    // the ride: he sits behind; three stretches of the way, a line on the second
    const F = new THREE.Matrix4(), LEFT_OF = 1.3;
    let on = 0, s = 0, v = 0;
    const sx = ramu.position.x, sz = ramu.position.z;
    const seatMe = (): void => {
      const ride: Ride = { frame: scooter.frame(F), kind: 'scooter_pillion', steer: 0, dist: scooter.dist, w: on, sx, sz, heading: scooter.heading, cx: scooter.x, cz: scooter.z, speed: v, cam: 4.4, camH: 1.5 };
      ramu.ride = ride;
    };
    const go = (to: number, dt: number, vmax = 9): void => {
      if (!toSchool) return;
      v = Math.min(vmax, v + 3.2 * dt, Math.sqrt(Math.max(0.04, 2 * 3 * (to - s))));
      const step = Math.min(to - s, v * dt);
      s += step;
      const p = toSchool.point(s), h = toSchool.heading(s), [lx, lz] = left(h);
      const turn = Math.atan2(Math.sin(h - scooter.heading), Math.cos(h - scooter.heading));
      scooter.put(p[0] + lx * LEFT_OF, p[1] + lz * LEFT_OF, scooter.heading + turn * Math.min(1, dt * 4), step, THREE.MathUtils.clamp(turn * 0.9, -0.3, 0.3));
    };
    const riding = (dt: number): void => { on = Math.min(1, on + dt / 0.8); seatMe(); };
    d.frame.add(riding);
    await d.scene(async () => {
      const cam = (back: number, side: number, up: number, fov: number): void => {
        const [fx, fz] = fwd(scooter.heading), [lx, lz] = left(scooter.heading);
        d.shot({ pos: P(scooter.x - fx * back + lx * side, scooter.z - fz * back + lz * side, up), look: P(scooter.x + fx * 1.5, scooter.z + fz * 1.5, 1.15), fov }, 0);
      };
      const leg = async (to: number, back: number, side: number, up: number, fov: number, line?: () => Promise<void>): Promise<void> => {
        let done = false;
        const f = (dt: number): void => { go(to, dt); cam(back, side, up, fov); if (to - s < 0.05) done = true; };
        d.frame.add(f);
        if (line) await line();
        await d.until(() => done || d.skipped);
        d.frame.delete(f);
      };
      cam(4.5, 2.2, 1.9, 50);
      await d.wait(1.0);
      const L = toSchool?.length ?? 0;
      await leg(Math.min(L, 62), 5.5, 1.6, 2.0, 55);
      if (toSchool && !d.skipped) {
        await d.fade(1, 0.35);
        s = L * 0.52; v = 8; const h = toSchool.heading(s), p = toSchool.point(s); scooter.put(p[0], p[1], h);
        void d.fade(0, 0.35);
        await leg(s + 95, -6.5, -1.4, 1.35, 44, async () => {
          await d.wait(1.2);
          await d.say('srinivas', papa.face, 'padhai');
          await d.say('ramu', ramu.face, 'haan');
        });
        await d.fade(1, 0.35);
        s = L - 48; v = 7; const h2 = toSchool.heading(s), p2 = toSchool.point(s); scooter.put(p2[0], p2[1], h2);
        void d.fade(0, 0.35);
        await leg(L - 1.5, 6, 2.4, 2.2, 52);
      }
      void d.fade(0, 0);
      // at the gate: he gets down, Srinivas goes on
      scooter.put(SCHOOL.drop[0], SCHOOL.drop[1], SCHOOL.dropH);
      d.frame.delete(riding);
      ramu.ride = null;
      ramu.stepDown(SCHOOL.drop[0] + SCHOOL.w[0] * 1.2, SCHOOL.drop[1] + SCHOOL.w[1] * 1.2);
      ramu.faceTowards(scooter.x, scooter.z);
      d.shot({ pos: P(SCHOOL.drop[0] - SCHOOL.u[0] * 5 - SCHOOL.w[0] * 2.5, SCHOOL.drop[1] - SCHOOL.u[1] * 5 - SCHOOL.w[1] * 2.5, 1.6), look: P(SCHOOL.gate[0], SCHOOL.gate[1], 1.5), fov: 50 }, 0);
      await d.say('srinivas', papa.face, 'chhutti');
      let t = 0;
      await d.tween(3.2, (k) => {
        const m = (k * k * 26) - t; t += m;
        scooter.put(scooter.x + SCHOOL.u[0] * m, scooter.z + SCHOOL.u[1] * m, SCHOOL.dropH, m);
      });
    });
    scooter.visible = false; papa.visible = false; papaSeat.off(SCHOOL.pickup[0], SCHOOL.pickup[1]);
    ramu.faceTowards(SCHOOL.gate[0], SCHOOL.gate[1]);      // (the camera behind him down the lane, not in the school's wall)
    ramu.yaw = ramu.facing;
    await d.mission(1, 'm.s7.school', [{ at: SCHOOL.gate, hint: 'm.s7.school.h2', done: (x, z) => dist(x, z, SCHOOL.gate[0], SCHOOL.gate[1]) < 2.4 }]);
  } else { scooter.visible = false; papa.visible = false; papaSeat.off(SCHOOL.pickup[0], SCHOOL.pickup[1]); }

  // =========================================================================== at the gate: "ssh, ssh, Ramu"
  if (at(2)) {
    if (start === 2) ramu.standAt(SCHOOL.gate[0], SCHOOL.gate[1]);
    await d.scene(async () => {
      ramu.sitAt(SCHOOL.gate[0], 0, SCHOOL.gate[1], Math.atan2(-SCHOOL.w[0], -SCHOOL.w[1]), 'idle');
      d.shot({ pos: P(SCHOOL.gate[0] - SCHOOL.u[0] * 4 - SCHOOL.w[0] * 3, SCHOOL.gate[1] - SCHOOL.u[1] * 4 - SCHOOL.w[1] * 3, 1.5), look: P(SCHOOL.friend[0], SCHOOL.friend[1], 1.3), fov: 44 }, 0);
      friend.lookAt(ramu);
      friend.gesture('look_around', 'peek', 1.4);
      await d.say('friend', friend.face, 'ssh');
      await walkMe(SCHOOL.talk);
      ramu.faceTowards(friend.position.x, friend.position.z);
      friend.faceTowards(SCHOOL.talk[0], SCHOOL.talk[1]);
      face(ramu);
      await d.say('ramu', ramu.face, 'kyabaat');
      face(friend, 38, -0.5);
      friend.gesture('argue', 'tell', 3.5);
      await d.say('friend', friend.face, 'monitor');
      face(ramu);
      ramu.gesture('head_no');
      await d.say('ramu', ramu.face, 'baadmein');
      face(friend, 36, -0.5);
      await d.say('friend', friend.face, 'mattha');
      two(ramu, friend);
      await d.say('ramu', ramu.face, 'cycle');
    });
    friend.lookAt(null);
    ramu.standUp(SCHOOL.talk[0], SCHOOL.talk[1], 0);
    hooks.step(1);
  }

  // =========================================================================== mission 2: to Sunita's school
  if (at(3)) {
    if (start === 3) { ramu.standAt(SCHOOL.talk[0], SCHOOL.talk[1]); }
    escorting = true;
    await d.mission(2, 'm.s7.convent', [
      { at: () => (bike ? [bike.x, bike.z] : CONVENT.wait), hint: 'm.s7.convent.h1', done: () => !bike || bike.on },
      { at: CONVENT.wait, hint: 'm.s7.convent.h2', done: () => near(CONVENT.wait, 9) },
    ]);
    hooks.step(2);
  }

  // =========================================================================== mission 3: the bell at two, Rahul
  const waitH = CONVENT.outH;
  const [wx, wz] = CONVENT.wait;
  if (at(4)) {
    escorting = false;
    afoot(wx, wz, waitH);
    ramu.faceTowards(CONVENT.gate[0], CONVENT.gate[1]);
    ramu.yaw = ramu.facing;
    friend.faceTowards(CONVENT.gate[0], CONVENT.gate[1]);
    const clock = new Clock();
    let min = 48;
    const tick = (dt: number): void => { if (dist(ramu.position.x, ramu.position.z, wx, wz) < 16 && !bike?.on) min += dt / 1.25; clock.show(min); };
    d.frame.add(tick);
    await d.mission(3, 'm.s7.rahul', [{ at: CONVENT.wait, hint: 'm.s7.rahul.h1', done: () => min >= 60 }]);
    d.frame.delete(tick);
    clock.show(60);
    afoot(wx, wz, waitH);
    await d.scene(async () => {
      ramu.faceTowards(CONVENT.gate[0], CONVENT.gate[1]);
      friend.faceTowards(CONVENT.gate[0], CONVENT.gate[1]);
      d.shot({ pos: CONVENT.cam, look: CONVENT.look, fov: 50 }, 0, new THREE.Vector3(0.05, 0, 0.05));
      if (!d.skipped) bell();
      await d.wait(1.6);
      // the children out of the gate, and off along the road
      kids.forEach((k, i) => { k.visible = true; k.place(...CONVENT.yard(i)); void (async () => { await d.wait(i * 0.45); await walkP(k, CONVENT.gate, 1.5 + (i % 3) * 0.2); await walkP(k, CONVENT.away(i), 1.4 + (i % 3) * 0.15); k.visible = false; })(); });
      await d.wait(4.2);
      // Rahul, wheeling out on his cycle
      rahul.visible = true; rcycle.visible = true;
      rahul.place(CONVENT.inside[0], CONVENT.inside[1]);
      rcycle.put(CONVENT.inside[0], CONVENT.inside[1], Math.atan2(-CONVENT.w[0], -CONVENT.w[1]));
      rahulSeat.sit(true);
      const x0 = CONVENT.inside[0], z0 = CONVENT.inside[1], h0 = rcycle.heading;
      let last = 0;
      await d.tween(3.4, (k) => {
        const e = k * k * (3 - 2 * k), x = x0 + (CONVENT.out[0] - x0) * e, z = z0 + (CONVENT.out[1] - z0) * e;
        const turn = Math.atan2(Math.sin(CONVENT.outH - h0), Math.cos(CONVENT.outH - h0));
        rcycle.put(x, z, h0 + turn * Math.max(0, (e - 0.55) / 0.45), (e - last) * 12);
        last = e;
      });
      face(friend, 38, -0.5);
      friend.gesture('angry_point', 'yahi', 1.8);
      await d.say('friend', friend.face, 'yahi');
      d.shot({ pos: P(CONVENT.out[0] + CONVENT.u[0] * 3.5 - CONVENT.w[0] * 1.5, CONVENT.out[1] + CONVENT.u[1] * 3.5 - CONVENT.w[1] * 1.5, 1.3), look: P(CONVENT.out[0], CONVENT.out[1], 1.2), fov: 38 }, 0);
      rahul.lookAt(ramu);
      await d.wait(1.1);
      rahul.lookAt(null);
    });
    clock.hide();
    for (const k of kids) k.visible = false;
    hooks.step(3);
  }

  // ---- the chase: Rahul down the road on his cycle; beside him, the friend kicks; five bring him down
  let fall: [number, number, number] = flee ? [...flee.point(300), flee.heading(300)] as [number, number, number] : [CONVENT.out[0], CONVENT.out[1], CONVENT.outH];
  if (at(5) && flee && bike) {
    let kicks = 0, s = 0, v = 0, off = 1.5, wob = 0, wobT = 0, cool = 0, beside = 0, lost = false, downed = false;
    const begin = (): void => {
      s = 0; v = 0; wob = 0; lost = false;
      rahul.visible = true; rcycle.visible = true;
      rahulSeat.sit(true);
      const [lx, lz] = left(CONVENT.outH);
      rcycle.put(CONVENT.out[0] + lx * off, CONVENT.out[1] + lz * off, CONVENT.outH);
      mounted(wx, wz, waitH);
      ramu.yaw = waitH + Math.PI;
    };
    begin();
    const run = (dt: number): void => {
      if (downed || d.cutting) return;
      const gap = dist(bike.x, bike.z, rcycle.x, rcycle.z);
      // he gets away from somebody far behind no faster than they can make up; hardest to catch when they are close
      const top = (5.4 + kicks * 0.22) * (gap > 70 ? 0.55 : gap > 35 ? 0.8 : 1) * (wobT > 0 ? 0.72 : 1);
      v += (top - v) * Math.min(1, dt * 1.4);
      const step = v * dt;
      s += step;
      wobT = Math.max(0, wobT - dt);
      const sway = wobT > 0 ? Math.sin((1.1 - wobT) * 13) * wob * (wobT / 1.1) : 0;
      const p = flee.point(s), h = flee.heading(s), [lx, lz] = left(h);
      const turn = Math.atan2(Math.sin(h - rcycle.heading), Math.cos(h - rcycle.heading));
      rcycle.steer = THREE.MathUtils.clamp(turn * 1.5 + sway * 0.5, -0.5, 0.5);
      rcycle.put(p[0] + lx * (off + sway), p[1] + lz * (off + sway), rcycle.heading + turn * Math.min(1, dt * 4), step, sway * 0.32);
      if (s > flee.length - 12) lost = true;
      // beside him: within a leg's reach to one side, level with him, going his way
      cool -= dt;
      const [fx, fz] = fwd(rcycle.heading), [rlx, rlz] = left(rcycle.heading);
      const rx = bike.x - rcycle.x, rz = bike.z - rcycle.z, along = rx * fx + rz * fz, lat = rx * rlx + rz * rlz;
      const same = Math.cos(bike.heading - rcycle.heading) > 0.6;
      const reach = bike.on && pillion.on && same && Math.abs(along) < 1.7 && Math.abs(lat) > 0.55 && Math.abs(lat) < 2.4;
      beside = reach ? beside + dt : 0;
      if (reach && beside > 0.3 && cool <= 0) {
        cool = 1.9; beside = 0;
        kickSide = lat > 0 ? -1 : 1;                       // (Ramu on his left: the friend kicks out to their right)
        kickT = 0.42;
        kicks++;
        wob = lat > 0 ? -0.75 : 0.75; wobT = 1.1;
        void playSfx('thud', 0.7);
        rahul.gesture('hit', `k${kicks}`, 0.7);
        if (kicks >= 5) { downed = true; fall = [rcycle.x, rcycle.z, rcycle.heading]; }
      }
    };
    d.frame.add(run);
    for (;;) {
      void d.mission(3, 'm.s7.rahul', [{ at: () => [rcycle.x, rcycle.z], hint: () => `m.s7.rahul.k${Math.min(4, kicks)}`, done: () => downed || lost }]);
      await d.until(() => downed || lost);
      if (downed) break;
      hooks.note('m.s7.rahul.lost');
      await d.fade(1, 0.5);
      begin();
      await d.fade(0, 0.5);
    }
    d.frame.delete(run);
    // down he goes: the cycle over on its side, sliding; he off it on to the road
    const [x0, z0, h0] = fall, side = kickSide > 0 ? -1 : 1, [lx, lz] = left(h0), [fx, fz] = fwd(h0);
    rahulSeat.off(x0 - lx * side * 1.1 + fx * 1.6, z0 - lz * side * 1.1 + fz * 1.6, Math.atan2(-fx, -fz));
    rahul.hold('fall');
    void playSfx('thud', 1);
    let slid = 0;
    await d.tween(0.7, (k) => { const m = (1 - (1 - k) * (1 - k)) * 2.6 - slid; slid += m; rcycle.put(rcycle.x + fx * m, rcycle.z + fz * m, h0 + side * 0.5 * k, m, -side * 1.38 * Math.min(1, k * 1.6)); });
  }

  // =========================================================================== "main monitor hoon"
  const [fx0, fz0] = fwd(fall[2]), [lx0, lz0] = left(fall[2]);
  const talkAt: P2 = [fall[0] + fx0 * 1.6, fall[1] + fz0 * 1.6];
  if (at(6)) {
    if (start === 6) { rahul.visible = true; rcycle.visible = true; rcycle.put(fall[0] + fx0 * 2.6, fall[1] + fz0 * 2.6, fall[2] + 0.5, 0, -1.38); rahul.place(talkAt[0], talkAt[1], Math.atan2(-fx0, -fz0)); }
    const bx = fall[0] - fx0 * 2.2 + lx0 * 0.4, bz = fall[1] - fz0 * 2.2 + lz0 * 0.4;
    await d.scene(async () => {
      afoot(bx, bz, fall[2]);
      rahul.place(talkAt[0], talkAt[1], Math.atan2(-fx0, -fz0));
      rahul.hold('floor_idle');
      const meAt: P2 = [talkAt[0] - fx0 * 1.5 + lx0 * 0.5, talkAt[1] - fz0 * 1.5 + lz0 * 0.5], frAt: P2 = [talkAt[0] - fx0 * 1.3 - lx0 * 0.6, talkAt[1] - fz0 * 1.3 - lz0 * 0.6];
      ramu.sitAt(meAt[0], 0, meAt[1], Math.atan2(-(talkAt[0] - meAt[0]), -(talkAt[1] - meAt[1])), 'idle');
      friend.place(frAt[0], frAt[1]); friend.faceTowards(talkAt[0], talkAt[1]);
      const wide = (): void => d.shot({ pos: P(talkAt[0] + fx0 * 2.4 + lx0 * 2.6, talkAt[1] + fz0 * 2.4 + lz0 * 2.6, 1.25), look: P(talkAt[0] - fx0 * 0.7, talkAt[1] - fz0 * 0.7, 0.85), fov: 46 }, 0);
      const low = (): void => d.shot({ pos: P(talkAt[0] - fx0 * 1.1 + lx0 * 0.1, talkAt[1] - fz0 * 1.1 + lz0 * 0.1, 1.2), look: P(talkAt[0] + fx0 * 0.2, talkAt[1] + fz0 * 0.2, 0.45), fov: 40 }, 0);
      const mid = (): void => d.shot({ pos: P(talkAt[0] - fx0 * 0.95, talkAt[1] - fz0 * 0.95, 1.4), look: P(talkAt[0], talkAt[1], 1.28), fov: 44 }, 0);
      wide();
      await d.wait(0.8);
      friend.gesture('angry_point', 'kyabe', 2.6);
      face(friend, 38, 0.5);
      await d.say('friend', friend.face, 'kyabe');
      low();
      rahul.hold('floor_knees');
      await d.say('rahul', rahul.face, 'nahi');
      face(friend, 36, 0.5);
      friend.gesture('argue', 'rubber', 3);
      await d.say('friend', friend.face, 'rubber');
      low();
      await d.say('rahul', rahul.face, 'monitorhu');
      face(ramu, 38, -0.5);
      ramu.gesture('disappointed');
      await d.say('ramu', ramu.face, 'faltu');
      // he gets up
      wide();
      rahul.hold('get_up');
      await d.wait(1.6);
      rahul.idle();
      rahul.faceTowards(meAt[0], meAt[1]);
      mid();
      await d.say('rahul', rahul.face, 'letter');
      face(friend, 36, 0.5);
      await d.say('friend', friend.face, 'address');
      wide();
      rahul.gesture('give', 'addr', 1.6);
      friend.gesture('take', 'addr', 1.6);
      await d.wait(1.5);
      ramu.gesture('pockets');
      await d.wait(1.6);
      face(friend, 36, 0.5);
      await d.say('friend', friend.face, 'chalo');
    });
    ramu.standUp(ramu.position.x, ramu.position.z, 0);
    hooks.step(3);
  }
  rahul.visible = false; rcycle.visible = false;

  // =========================================================================== mission 4: the love letter
  if (at(7)) {
    if (start === 7) afoot(fall[0], fall[1], fall[2]);
    const ui = new RhymeQuiz();
    let tried = false;
    for (;;) {
      void d.mission(4, 'm.s7.letter', [{ at: null, hint: tried ? 'm.s7.letter.h2' : 'm.s7.letter.h1', done: () => false }]);
      ramu.gesture('pockets');
      const a = await ui.ask({ title: 'letter.title', hint: 'letter.hint', line: 'letter.line', choices: [0, 1, 2, 3].map((i) => `letter.c${i}`), right: 1, secs: 45 });
      tried = true;
      friend.faceTowards(ramu.position.x, ramu.position.z);
      ramu.faceTowards(friend.position.x, friend.position.z);
      await d.scene(async () => {
        ramu.sitAt(ramu.position.x, 0, ramu.position.z, ramu.facing, 'idle');
        face(friend, 38, 0.5);
        if (a.right) { friend.gesture('sitting_clap', 'wah', 1.6); await d.say('friend', friend.face, 'wah'); }
        else { friend.gesture('head_no', 'abe', 1.6); await d.say('friend', friend.face, a.picked < 0 ? 'jaldi' : `galat${a.picked}`); }
      });
      ramu.standUp(ramu.position.x, ramu.position.z, 0);
      if (a.right) break;
    }
    hooks.step(4);
  }

  // =========================================================================== mission 5: to her society
  if (at(8)) {
    if (start === 8) afoot(fall[0], fall[1], fall[2]);
    escorting = true;
    await d.mission(5, 'm.s7.society', [
      { at: () => (bike ? [bike.x, bike.z] : [SOCIETY.park[0], SOCIETY.park[1]]), hint: 'm.s7.convent.h1', done: () => !bike || bike.on },
      { at: [SOCIETY.park[0], SOCIETY.park[1]], hint: 'm.s7.society.h1', done: () => near(SOCIETY.park, 9) },
    ]);
    hooks.step(5);
  }

  // =========================================================================== mission 6: the pipe, her balcony
  escorting = false;
  const park = SOCIETY.park;
  /** up or down the rain pipe (the ladder's clip on it) */
  let climbing = false;
  const atFoot = (): boolean => ramu.position.y < 0.6 && dist(ramu.position.x, ramu.position.z, SOCIETY.pipeFoot[0], SOCIETY.pipeFoot[1]) < 1.3;
  const atTop = (): boolean => Math.abs(ramu.position.y - SOCIETY.ledgeY) < 0.4 && dist(ramu.position.x, ramu.position.z, SOCIETY.pipeTop[0], SOCIETY.pipeTop[1]) < 1.1;
  const climb = async (up: boolean): Promise<void> => {
    climbing = true;
    const [px, pz] = SOCIETY.pipeFoot, hi = SOCIETY.ledgeY - 1.05, lo = 0.05, ry = SOCIETY.pipeRy, SECS = 4.2;
    ramu.clipSpeed('ladder', (up ? -1 : 1) * ((hi - lo) / SECS) / 0.6);
    const p0 = ramu.position.clone(), y0 = up ? lo : hi;
    await d.tween(0.4, (k) => ramu.sitAt(p0.x + (px - p0.x) * k, p0.y + (y0 - p0.y) * k, p0.z + (pz - p0.z) * k, ry, 'ladder'));
    await d.tween(SECS, (k) => ramu.sitAt(px, up ? lo + (hi - lo) * k : hi + (lo - hi) * k, pz, ry, 'ladder'));
    if (up) ramu.standUp(SOCIETY.pipeTop[0], SOCIETY.pipeTop[1], SOCIETY.ledgeY);
    else ramu.standUp(px + SOCIETY.u[0] * 0.5, pz + SOCIETY.u[1] * 0.5, 0);
    ramu.clipSpeed('ladder', 1);
    climbing = false;
  };
  const pipePrompt = { key: () => (atTop() ? 'act.s7.pipe.down' : 'act.s7.pipe.up'), when: () => !climbing && !ramu.posed && (atFoot() || atTop()), act: () => { void climb(atFoot()); } };
  if (at(9)) {
    afoot(park[0], park[1], park[2]);
    friend.faceTowards(ramu.position.x, ramu.position.z);
    await d.scene(async () => {
      ramu.sitAt(ramu.position.x, 0, ramu.position.z, ramu.facing, 'idle');
      ramu.faceTowards(friend.position.x, friend.position.z);
      d.shot({ pos: P(park[0] - SOCIETY.u[0] * 7 - SOCIETY.w[0] * 5, park[1] - SOCIETY.u[1] * 7 - SOCIETY.w[1] * 5, 1.8), look: P(SOCIETY.gate[0], SOCIETY.gate[1], 1.6), fov: 50 }, 0, new THREE.Vector3(0.06, 0, 0));
      await d.wait(1.5);
      face(friend, 38, 0.5);
      friend.gesture('angry_point', 'wall', 2);
      await d.say('friend', friend.face, 'chowkidar');
    });
    ramu.standUp(ramu.position.x, ramu.position.z, 0);
    d.prompt = pipePrompt;
    // the guard turns him back at the gate
    let toldT = 0;
    const gate = (dt: number): void => {
      toldT -= dt;
      const p = ramu.position;
      if (p.y < 1 && dist(p.x, p.z, SOCIETY.inside[0], SOCIETY.inside[1]) < 3.4 && !d.cutting) {
        ramu.standAt(SOCIETY.gate[0] - SOCIETY.w[0] * 1.4, SOCIETY.gate[1] - SOCIETY.w[1] * 1.4);
        if (toldT <= 0) { toldT = 4; hooks.note('m.s7.pipe.guard'); guard.gesture('angry_point', `no${performance.now()}`, 1.6); }
      }
    };
    d.frame.add(gate);
    await d.mission(6, 'm.s7.pipe', [
      { at: SOCIETY.cart, hint: 'm.s7.pipe.h1', done: (x, z) => SOCIETY.within(x, z) },
      { at: SOCIETY.pipeFoot, hint: 'm.s7.pipe.h2', done: () => ramu.position.y > SOCIETY.ledgeY - 0.3 && SOCIETY.within(ramu.position.x, ramu.position.z) },
      { at: SOCIETY.balcony, hint: 'm.s7.pipe.h3', done: (x, z) => SOCIETY.onBalcony(x, z, ramu.position.y) && ramu.onGround },
    ]);
    d.frame.delete(gate);

    // on her balcony: the letter
    const [bx, bz] = SOCIETY.balcony;
    await d.scene(async () => {
      ramu.sitAt(bx, SOCIETY.ledgeY, bz, Math.atan2(-(SOCIETY.sunita[0] - bx), -(SOCIETY.sunita[1] - bz)), 'idle');
      sunita.visible = true;
      sunita.place(SOCIETY.sunita[0], SOCIETY.sunita[1], SOCIETY.sunitaRy);
      sunita.position.y = SOCIETY.ledgeY;
      sunita.faceTowards(bx, bz);
      d.shot({ pos: SOCIETY.V(47.5, 51.5, 4.3), look: SOCIETY.V(41.5, 46.8, 4.2), fov: 44 }, 0);
      await d.wait(0.9);
      sunita.gesture('hit', 'startle', 0.8);
      face(sunita, 36, 0.4);
      await d.say('sunita', sunita.face, 'tum');
      face(ramu, 36, -0.4);
      ramu.gesture('give');
      await d.say('ramu', ramu.face, 'chitthi');
      d.shot({ pos: SOCIETY.V(47.5, 51.5, 4.3), look: SOCIETY.V(41.5, 46.8, 4.2), fov: 40 }, 0);
      sunita.gesture('take', 'letter', 1.6);
      await d.wait(1.5);
      face(sunita, 34, 0.4);
      await d.say('sunita', sunita.face, 'kiski');
      await d.say('father', null, 'kaunhai');
      sunita.gesture('look_around', 'dar', 1.2);
      await d.say('sunita', sunita.face, 'bhaago');
    });
    ramu.standUp(bx, bz, SOCIETY.ledgeY);
    hooks.step(6);
  }

  // ---- out again: the guard is up and after him
  if (at(10)) {
    const [bx, bz] = SOCIETY.balcony;
    if (start === 10) { afoot(park[0], park[1], park[2]); ramu.standAt(bx, bz, SOCIETY.ledgeY); }
    d.prompt = pipePrompt;
    sunita.visible = false;
    let caught = false, seekT = 0;
    const home = (): void => { guard.place(SOCIETY.inside[0], SOCIETY.inside[1]); guard.position.y = 0; guard.idle(); };
    home();
    void playSfx('whistle', 0.8);
    const hunt = (dt: number): void => {
      if (caught || d.cutting) return;
      const p = ramu.position, g = guard.position;
      if ((seekT -= dt) <= 0) { seekT = 0.3; if (SOCIETY.within(p.x, p.z) && p.y < 1.2) guard.walkTo(p.x, p.z, 3.3); }
      if (p.y < 1 && dist(p.x, p.z, g.x, g.z) < 1.0) caught = true;
    };
    d.frame.add(hunt);
    for (;;) {
      let out = false;
      void d.mission(6, 'm.s7.pipe', [{ at: [park[0], park[1]], hint: 'm.s7.pipe.h4', done: (x, z) => (out = !SOCIETY.within(x, z) && ramu.position.y < 2.4 && ramu.onGround) }]);
      await d.until(() => out || caught);
      if (out) break;
      // caught: by the collar, back where he began
      await d.scene(async () => {
        guard.faceTowards(ramu.position.x, ramu.position.z);
        ramu.sitAt(ramu.position.x, 0, ramu.position.z, ramu.facing, 'idle');
        face(guard, 38, 0.5);
        guard.gesture('angry_point', `c${performance.now()}`, 1.8);
        await d.say('guard', guard.face, 'pakda');
        await d.fade(1, 0.4);
      });
      ramu.standUp(bx, bz, SOCIETY.ledgeY);
      home();
      caught = false;
      await d.fade(0, 0.4);
    }
    d.frame.delete(hunt);
    guard.walkTo(SOCIETY.inside[0], SOCIETY.inside[1], 1.6);
  }
  d.prompt = null;

  // =========================================================================== mission 7: home on the cycle
  const homeAt: [number, number, number] = [lane[0] - 2.4, lane[1] - 0.5, -Math.PI / 2];      // (the cycle, in the lane before the door)
  if (at(11)) {
    if (start === 11) afoot(park[0], park[1], park[2]);
    friend.faceTowards(ramu.position.x, ramu.position.z);
    hooks.note('m.s7.back.go');
    escorting = true;
    await d.mission(7, 'm.s7.back', [
      { at: () => (bike ? [bike.x, bike.z] : lane), hint: 'm.s7.convent.h1', done: () => !bike || bike.on },
      { at: lane, hint: 'm.s7.back.h1', done: () => near(lane, 9) },
    ]);
    hooks.step(7);
  }
  escorting = false;
  hooks.keepTrafficOff?.(lane[0], lane[1], 60);

  // =========================================================================== Srinivas at the school: nobody there
  await d.fade(1, 0.5);
  afoot(homeAt[0], homeAt[1], homeAt[2]);
  scooter.visible = true; papa.visible = true;
  scooter.put(SCHOOL.pickup[0] - SCHOOL.u[0] * 26, SCHOOL.pickup[1] - SCHOOL.u[1] * 26, SCHOOL.dropH);
  papaSeat.sit(true);
  await d.scene(async () => {
    d.shot({ pos: P(SCHOOL.pickup[0] - SCHOOL.u[0] * 5 - SCHOOL.w[0] * 3, SCHOOL.pickup[1] - SCHOOL.u[1] * 5 - SCHOOL.w[1] * 3, 1.6), look: P(SCHOOL.gate[0], SCHOOL.gate[1], 1.3), fov: 48 }, 0, new THREE.Vector3(0.05, 0, 0));
    void d.fade(0, 0.6);
    if (!d.skipped) bell(6);
    // he rides up and stops at the empty gate
    let t = 0;
    await d.tween(3.4, (k) => { const e = 1 - (1 - k) * (1 - k), m = e * 26 - t; t += m; scooter.put(scooter.x + SCHOOL.u[0] * m, scooter.z + SCHOOL.u[1] * m, SCHOOL.dropH, m); });
    await d.wait(0.8);
    face(papa as unknown as Person, 40, 0.6);
    await d.say('srinivas', papa.face, 'ramu_kahan');
    d.shot({ pos: P(SCHOOL.pickup[0] + SCHOOL.w[0] * 2.5, SCHOOL.pickup[1] + SCHOOL.w[1] * 2.5, 1.6), look: P(SCHOOL.gate[0], SCHOOL.gate[1], 1.2), fov: 50 }, 0, new THREE.Vector3(SCHOOL.u[0] * 0.25, 0, SCHOOL.u[1] * 0.25));
    await d.wait(2.4);                                    // (the gate, the yard: nobody)
    face(papa as unknown as Person, 38, -0.5);
    await d.say('srinivas', papa.face, 'koi_nahi');
    await d.say('srinivas', papa.face, 'ghar_gaya');
    d.shot({ pos: P(SCHOOL.pickup[0] - SCHOOL.u[0] * 6 + SCHOOL.w[0] * 1, SCHOOL.pickup[1] - SCHOOL.u[1] * 6 + SCHOOL.w[1] * 1, 1.5), look: P(SCHOOL.pickup[0] + SCHOOL.u[0] * 8, SCHOOL.pickup[1] + SCHOOL.u[1] * 8, 1.2), fov: 46 }, 0);
    t = 0;
    await d.tween(3.4, (k) => { const m = k * k * 30 - t; t += m; scooter.put(scooter.x + SCHOOL.u[0] * m, scooter.z + SCHOOL.u[1] * m, SCHOOL.dropH, m); });
    await d.fade(1, 0.6);
  });
  scooter.visible = false; papa.visible = false;

  // =========================================================================== at his door: the friend rides off, the van
  {
    const vanZ = lane[1] - 1.5, vanStop = lane[0] - 3.4, vanFrom = lane[0] - 62;
    const [vanParts, [g1, g2]] = await Promise.all([loadPBR('omni').catch(() => loadPBR('maruti')), makeActors('boy', 2, false, ['', ''])]);
    const van = cloneCar(vanParts, '#e9e7e0');
    van.visible = false; van.rotation.y = Math.PI / 2;      // (it comes up the lane from the road, eastward)
    scene.add(van);
    const men = [g1, g2].map((a, i) => { maskOn(a.root, i ? '#3a2f2a' : '#2b2f36'); const q = person(a, [vanStop, vanZ], 0, false); q.solid = null; return q; });
    const meAt: P2 = [lane[0] - 0.6, lane[1] - 0.4];
    // the friend takes his cycle: the story's own cycle in the place of the one Ramu rode
    const fSeat = new Seat(friend, 'cycle', (m) => rcycle.frame(m));
    d.frame.add((dt) => fSeat.update(dt, rcycle.dist, 0));
    await d.scene(async () => {
      rahul.visible = false;
      bike?.put(SCHOOL.cycle[0], SCHOOL.cycle[1], SCHOOL.cycle[2]);
      rcycle.visible = true;
      rcycle.park(homeAt[0], homeAt[1], homeAt[2]);
      ramu.sitAt(meAt[0], 0, meAt[1], ryTo(homeAt[0] - meAt[0], homeAt[1] - meAt[1]), 'idle');
      friend.place(homeAt[0] + 0.2, homeAt[1] - 0.9);
      friend.faceTowards(meAt[0], meAt[1]);
      d.shot({ pos: P(lane[0] + 2.6, lane[1] - 3.2, 1.6), look: P(lane[0] - 1.6, lane[1] - 0.4, 1.1), fov: 46 }, 0, new THREE.Vector3(-0.05, 0, 0));
      await d.fade(0, 0.7);
      await d.say('friend', friend.face, 'kal_milte');
      await d.say('ramu', ramu.face, 'ja_ab');
      fSeat.sit();
      await d.wait(1.1);
      let t = 0;
      void d.tween(5, (k) => { const m = k * (2 - k) * 34 - t; t += m; rcycle.put(rcycle.x - m, rcycle.z, -Math.PI / 2, m); });
      await d.wait(2.2);
      // he turns to his door; behind him a van
      ramu.sitAt(meAt[0], 0, meAt[1], ryTo(HOME_DOOR[0] - meAt[0], HOME_DOOR[1] - meAt[1]), 'idle');
      van.visible = true;
      van.position.set(vanFrom, 0, vanZ);
      d.shot({ pos: P(lane[0] + 3.4, lane[1] - 1.0, 1.3), look: P(lane[0] - 12, vanZ, 1.0), fov: 40 }, 0);
      await d.tween(2.6, (k) => { const e = 1 - (1 - k) * (1 - k) * (1 - k); van.position.x = vanFrom + (vanStop - vanFrom) * e; });
      void playSfx('thud', 0.6);
      rcycle.visible = false; friend.visible = false;
      // two masked men out of it, at him
      men.forEach((q, i) => { q.visible = true; q.place(vanStop + 0.4 + i * 0.9, vanZ + 1.15, Math.PI / 2); q.walkTo(meAt[0] - 0.55, meAt[1] + (i ? 0.45 : -0.45), 4.2); });
      ramu.sitAt(meAt[0], 0, meAt[1], ryTo(vanStop - meAt[0], vanZ - meAt[1]), 'idle');
      d.shot({ pos: P(lane[0] + 1.8, lane[1] + 1.2, 1.5), look: P(lane[0] - 1.8, lane[1] - 0.8, 1.0), fov: 48 }, 0);
      await d.say('ramu', ramu.face, 'kaun_ho');
      await d.until(() => men.every((q) => !q.walking) || d.skipped);
      for (const q of men) { q.faceTowards(meAt[0], meAt[1]); q.gesture('take', `grab${performance.now()}`, 1.2); }
      ramu.sitAt(meAt[0], 0, meAt[1], ryTo(vanStop - meAt[0], vanZ - meAt[1]), 'struck');
      void playSfx('punch', 0.7);
      await d.say('goon', men[0].face, 'chup_gaadi');
      // dragged to the van between them, and in
      const doorAt: P2 = [vanStop + 0.2, vanZ + 0.95], ry = ryTo(doorAt[0] - meAt[0], doorAt[1] - meAt[1]);
      men.forEach((q, i) => q.walkTo(doorAt[0] + (i ? 0.7 : -0.5), doorAt[1] + 0.2, 1.9));
      void d.say('ramu', ramu.face, 'papa_chillao');
      await d.tween(1.7, (k) => ramu.sitAt(meAt[0] + (doorAt[0] - meAt[0]) * k, 0, meAt[1] + (doorAt[1] - meAt[1]) * k, ry, 'hit2'));
      const inVan = (): void => ramu.sitAt(van.position.x - 0.5, 0.18, vanZ, Math.PI / 2 + Math.PI, 'sitting_talking');   // (on its back seat, seen through the glass)
      inVan();
      for (const q of men) q.visible = false;
      void playSfx('thud', 0.8);
      await d.wait(0.5);
      // away up the lane
      d.shot({ pos: P(lane[0] - 9, lane[1] + 0.6, 1.4), look: P(lane[0] + 6, vanZ, 0.9), fov: 44 }, 0);
      void d.tween(3, (k) => { van.position.x = vanStop + k * k * 42; inVan(); });
      await d.wait(1.8);
      await d.fade(1, 0.9);
      ramu.standAt(meAt[0], meAt[1]);
    });
    van.visible = false;
  }
  await hooks.done(undefined, true);
}
