import * as THREE from 'three';
import { t } from '../../i18n';
import type { Targets } from '../../player/gun';
import type { Ramu } from '../../player/ramu';
import { Rider, type RidePose } from '../../player/rider';
import { isTouch } from '../../ui/mobile';
import { makeActors } from '../../world/actors';
import { Bottles } from '../../world/bottles';
import { buildEidgahRow } from '../../world/eidgahRow';
import { gltfLoader } from '../../world/gltf';
import { findBone, HandProp } from '../../world/handProp';
import { KhandarCinema } from '../../world/khandarCinema';
import { LallanRoom, ROOM_LIE_W } from '../../world/lallanRoom';
import { Person } from '../../world/person';
import { buildHome, HOME_DOOR } from '../../world/srinivasHome';
import type { MapData } from '../../world/types';
import type { Director } from './director';
import { hangUp, ring } from './phone';
import { EarPhone, stage4Ride } from './stage4b';
import { playSfx } from './sfx';
import type { Combat, StoryBike, StoryHooks } from './stage1';

/*
 Stage 4 (the user's script, 2026-12-19): Lallan and Pappu at the khandar wala cinema hall. Harsh Nagar, by day.
   the opening  Lallan asleep at home (src/world/lallanRoom.ts); Pappu rings: the ruined cinema, a smoke. "Stadium ke
                paas milo, cycle lekar aate hain." He takes the pistol the minister gave him (stage 2's end) out of the
                almirah and puts it in his bag
   mission 1    out of the house, on to his cycle, to Palika Stadium's gate: Pappu gets up behind him on the carrier
   mission 2    the lane to the left of the stadium's gates, to the ruined cinema at its end (src/world/khandarCinema.ts)
   mission 3    he shows Pappu the pistol ("hume chalane do" / "peeche khade raho, khilona nahi hai"), then practice:
                  1. the bottles standing on the stage's edge
                  2. a bottle on Pappu's head as he runs across
                  3. bottles Pappu throws in the air
   mission 4    the bullets he can curve: hold the trigger, swing the aim, let go (src/player/gun.ts `curve`): four
                bottles behind things, out of sight from where he stands. "Bhaiya, kamaal kar diya!"
   mission 5    back toward the stadium with Pappu: Bips rings ("ji kaun bol raha hai, hume insurance nhi chahiye"),
                wants Kanpur shown to her; Lallan gets off and sends Pappu home with the cycle ("beta tum niklo")
   missions 6-9 in stage4b.ts: a Bullet stolen from a parking lot (the family who own it fight him), Bips picked up,
                the police van lost in the lanes, the chai, and Bips taken home through the trip
 `from`: 0 the stage from its start; else a test start (src/game/stages.ts TEST_STARTS[4]).
*/

/** the vest he sleeps in (stage 2's) */
const VEST = 'models/looks/ramu_adult_vest.jpg';
/** his lying clips' floor is this far below where they are played (stage2.ts LIE) */
const LIE = 0.78;
/** how many he must hit in each round */
const NEED_MOVING = 3, NEED_THROWN = 3;
/** stopped time (round 3): its key, how long it lasts */
const STOP_KEY = 'KeyT', STOP_SECS = 5;

const P = (x: number, z: number, y = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);

export async function stage4(d: Director, ramu: Ramu, map: MapData, hooks: StoryHooks, scene: THREE.Object3D, from = 0): Promise<void> {
  void map;
  const solid = hooks.solid?.() ?? null;
  scene.add(buildHome(solid));
  scene.add(buildEidgahRow(solid));
  const cinema = new KhandarCinema(solid);
  scene.add(cinema.group);
  const room = new LallanRoom();
  scene.add(room.group, room.phone, room.bag);
  if (import.meta.env.DEV) Object.assign(window, { __s4: { cinema, room } });

  // ---- the places
  const lane: [number, number] = [HOME_DOOR[0], HOME_DOOR[1] - 1.9];            // outside the red door
  const cycleAt: [number, number] = [HOME_DOOR[0] + 2.6, HOME_DOOR[1] - 2.0];
  const gate = hooks.stadium?.()?.gate ?? null;
  // on the lane before Gate 1 (the gate stands back from the fence; the lane's middle is some 8 m out from it)
  const meet: [number, number] = gate ? [gate.mid.x - gate.inward.x * 7.6, gate.mid.z - gate.inward.z * 7.6] : [341.9, -450.6];
  const kerb: [number, number] = gate ? [gate.mid.x - gate.inward.x * 4.2 + gate.along.x * 2.5, gate.mid.z - gate.inward.z * 4.2 + gate.along.z * 2.5] : [344.8, -452.9];
  const fork: [number, number] = [265.3, -545.2];                               // where Parasuram Vatika Lane leaves the stadium's lane
  const park: [number, number] = [cinema.park.x, cinema.park.z];
  hooks.keepTrafficOff?.(cycleAt[0], cycleAt[1], 10);
  hooks.keepTrafficOff?.(meet[0], meet[1], 9);
  hooks.keepTrafficOff?.(park[0], park[1], 30);

  // ---- his cycle, against the house's front wall
  const bike: StoryBike | null = hooks.bike?.(cycleAt[0], cycleAt[1], -Math.PI / 2, 'cycle') ?? null;
  const here = (): [number, number] => (bike?.on ? [bike.x, bike.z] : [ramu.position.x, ramu.position.z]);
  const near = (p: [number, number], r: number) => dist(here()[0], here()[1], p[0], p[1]) < r;

  // ---- the bag: on its stool in the room, then on his back for the rest of the stage
  let bagOn = false;
  const sk = () => ramu.skeleton;
  let bagBones: { spine: THREE.Object3D; neck: THREE.Object3D; l: THREE.Object3D; r: THREE.Object3D } | null = null;
  const _s = new THREE.Vector3(), _n = new THREE.Vector3(), _l = new THREE.Vector3(), _r = new THREE.Vector3(), _back = new THREE.Vector3(), _m = new THREE.Matrix4();
  const wearBag = (): void => {
    if (!bagOn) return;
    const s = sk();
    if (!s) return;
    if (!bagBones) {
      const spine = findBone(s, 'Spine1') ?? findBone(s, 'Spine'), neck = findBone(s, 'Neck'), l = findBone(s, 'LeftArm'), r = findBone(s, 'RightArm');
      if (!spine || !neck || !l || !r) return;
      bagBones = { spine, neck, l, r };
    }
    const b = bagBones;
    b.spine.getWorldPosition(_s); b.neck.getWorldPosition(_n); b.l.getWorldPosition(_l); b.r.getWorldPosition(_r);
    const up = _n.sub(_s).normalize(), right = _r.sub(_l).normalize();
    _back.crossVectors(right, up).normalize();
    right.crossVectors(up, _back).normalize();
    room.bag.quaternion.setFromRotationMatrix(_m.makeBasis(right, up, _back));
    room.bag.position.copy(_s).addScaledVector(_back, 0.115).addScaledVector(up, -0.1);
  };
  d.frame.add(wearBag);

  // ---- Pappu
  const [pa] = await makeActors('boy', 1);
  const pappu = new Person(pa, kerb[0], 0, kerb[1], 0);
  scene.add(pa.root);
  pappu.talkClip = 'talk';
  d.frame.add((dt) => pappu.update(dt));
  // ... up behind Lallan on the cycle's carrier (rider.ts `cycle_pillion`), as stage 3's boy on the scooter
  const rig = new Rider(pa.root.children[0]);
  const pose: RidePose = { frame: new THREE.Matrix4(), kind: 'cycle_pillion', steer: 0, dist: 0, w: 0, sx: 0, sz: 0 };
  let seated = false, seatW = 0;
  const seat = (dt: number): void => {
    if (!seated || !bike) return;
    seatW = Math.min(1, seatW + dt / 0.8);
    pose.w = seatW;
    bike.frame(pose.frame);
    rig.apply(pa.root, pa.root, pose);
  };
  d.frame.add(seat);
  const getOn = (now = false): void => {
    if (seated) return;
    seated = true; seatW = now ? 1 : 0;
    pose.sx = pappu.position.x; pose.sz = pappu.position.z;
    pappu.walkTo(pappu.position.x, pappu.position.z);
    pappu.idle();
  };
  const getOff = (x: number, z: number): void => {
    seated = false;
    pa.root.quaternion.identity();
    pappu.place(x, z);
    pappu.position.y = 0;
    pappu.idle();
  };
  /** beside the cycle, on its left, level with the carrier */
  const besideBike = (): [number, number] => {
    if (!bike) return [ramu.position.x + 1, ramu.position.z];
    const h = bike.heading, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
    return [bike.x + lx * 0.8 - fx * 0.6, bike.z + lz * 0.8 - fz * 0.6];
  };
  /** he keeps with Lallan on foot, and climbs on behind once Lallan is on the cycle */
  let escorting = false, escortT = 0;
  d.frame.add((dt) => {
    if (!escorting || seated || d.cutting || (escortT -= dt) > 0) return;
    escortT = 0.35;
    const r = ramu.ride;
    if (bike?.on && r && r.w >= 1) {
      const [bx, bz] = besideBike(), gap = dist(pappu.position.x, pappu.position.z, bx, bz);
      if (gap < 1.2) getOn();
      else pappu.walkTo(bx, bz, gap > 5 ? 3.6 : 1.8);
      return;
    }
    const f = ramu.facing, tx = ramu.position.x + Math.cos(f) * 1.1 + Math.sin(f) * 0.9, tz = ramu.position.z - Math.sin(f) * 1.1 + Math.cos(f) * 0.9;
    const gap = dist(pappu.position.x, pappu.position.z, tx, tz);
    if (gap > 0.7) pappu.walkTo(tx, tz, gap > 4 ? 3.4 : 1.5);
  });

  // ---- the pistol (made the first time it is wanted)
  let combat: Combat | null = null;
  const arms = (): Combat => {
    if (!combat) {
      combat = hooks.combat!();
      void combat.gun.useModel('beretta');
      combat.gun.ammo = null;
    }
    return combat;
  };
  const holster = (): void => {
    if (!combat) return;
    combat.gun.sealed = false;
    combat.gun.choose('fists');
    combat.gun.sealed = true;
    combat.gun.curve = false;
    ramu.lowerGun();
    document.body.classList.remove('armed');
  };
  const draw = (): void => {
    const c = arms();
    c.gun.sealed = false;
    c.gun.choose('revolver');
    document.body.classList.add('armed');
  };

  // a test start past Bips's call: straight to the ride (stage4b.ts)
  if (from >= 9) {
    bagOn = true;
    pa.root.visible = false;
    await stage4Ride(d, ramu, hooks, scene, from);
    return;
  }

  // =========================================================== the opening, mission 1
  if (from <= 2) {
    d.fastForward = from === 2;
    await opening(d, ramu, room, scene, lane, { draw, holster, wear: () => { bagOn = true; } });
    d.fastForward = false;
    if (bike) ramu.faceTowards(cycleAt[0], cycleAt[1]);
    ramu.yaw = ramu.facing;
    await d.mission(1, 'm.s4.stadium', [
      { at: () => (bike ? [bike.x, bike.z] : meet), hint: 'm.s4.stadium.h1', done: () => !bike || bike.on },
      { at: meet, hint: 'm.s4.stadium.h2', done: () => (!bike || bike.on) && near(meet, 9) },
    ]);
    hooks.step(1);
  } else bagOn = true;

  // ---- at the stadium: Pappu
  if (from <= 3) {
    if (from === 3) {
      if (bike) { bike.put(meet[0], meet[1], Math.atan2(fork[0] - meet[0], fork[1] - meet[1])); bike.mount?.(); }
      else ramu.standAt(meet[0], meet[1]);
    }
    d.fastForward = from === 3;
    await d.scene(async () => {
      pappu.faceTowards(here()[0], here()[1]);
      pappu.lookAt(ramu);
      d.shot(d.front(pappu, { dist: 2.6, side: -0.9, drop: 0.25, fov: 40 }), 0);
      await d.wait(0.4);
      await d.say('pappu', pappu.face, 'aagaye');
      d.shot(d.front(ramu, { dist: 2.8, side: 1.0, drop: 0.3, fov: 42 }), 0);
      await d.say('lallan', ramu.face, 'baith');
      // round to the carrier and up
      const [bx, bz] = besideBike();
      pappu.lookAt(null);
      pappu.walkTo(bx, bz, 1.8);
      d.shot({ pos: P(here()[0] + 3.4, here()[1] + 3.0, 1.6), look: P(here()[0], here()[1], 0.9), fov: 44 }, 0);
      await d.until(() => !pappu.walking || d.skipped);
      if (!bike) return;
      pappu.place(bx, bz);
      getOn();
      await d.wait(1.1);
    });
    if (bike && !seated) { const [bx, bz] = besideBike(); pappu.place(bx, bz); getOn(true); }
    d.fastForward = false;

    // =========================================================== mission 2: to the ruined cinema
    escorting = true;                                   // (off the cycle and on again: he follows)
    await d.mission(2, 'm.s4.cinema', [
      { at: fork, hint: 'm.s4.cinema.h1', done: () => near(fork, 14) },
      { at: park, hint: 'm.s4.cinema.h2', done: () => near(park, 9) },
    ]);
    escorting = false;
    hooks.step(2);
  }

  // ---- arriving: off the cycle before the ruin, in through the foyer to the hall
  const fire = cinema.fire, side = cinema.at(2.2, 25.2);
  d.fastForward = from >= 4;
  await d.scene(async () => {
    if (bike) {
      if (bike.on) {
        const x0 = bike.x, z0 = bike.z, h0 = bike.heading, th = Math.PI;      // (heading north, at the door)
        await d.tween(1.0, (k) => { const e = 1 - (1 - k) * (1 - k); bike.put(x0 + (park[0] - x0) * e, z0 + (park[1] - z0) * e, h0 + Math.atan2(Math.sin(th - h0), Math.cos(th - h0)) * e); });
      } else bike.put(park[0], park[1], Math.PI);
    }
    // the ruin, from the gate posts up to its name
    d.shot({ pos: cinema.at(-9, -24, 1.6), look: cinema.at(0, 0, 5.5), fov: 52 }, 0, new THREE.Vector3(0.25, 0.05, 0));
    await d.wait(2.8);
    d.shot({ pos: cinema.at(3, -9, 1.2), look: cinema.at(0, 0, 9.6), fov: 38 }, 0, new THREE.Vector3(0, 0.06, 0));
    await d.say('pappu', null, 'khandar');
    // inside: the hall, the screen at the far end
    d.shot({ pos: cinema.at(-10.5, 8.5, 6.2), look: cinema.at(3, 30, 2.5), fov: 56 }, 0, new THREE.Vector3(0.3, -0.05, 0));
    await d.wait(3.0);
  });
  d.fastForward = false;
  if (bike?.on) bike.off(park[0], park[1], Math.PI);
  else bike?.put(park[0], park[1], Math.PI);
  if (seated) getOff(side.x, side.z);
  pappu.place(side.x, side.z);
  ramu.standAt(fire.x, fire.z, 0);
  ramu.faceTowards(fire.x, fire.z - 10);
  ramu.yaw = ramu.facing;
  pappu.faceTowards(fire.x, fire.z);

  // =========================================================== mission 3: the pistol, the practice
  const bottles = new Bottles();
  bottles.floor = (x, z) => solid?.floorAt(x, z, 3) ?? 0;
  scene.add(bottles.group);
  d.frame.add((dt) => bottles.update(dt));
  if (import.meta.env.DEV) Object.assign((window as unknown as { __s4: object }).__s4, { bottles, pappu, bike, meet });
  // Pappu is in front of the gun for two of the rounds: a bullet that would hit him stops short of it (and he says so)
  let ouch = 0;
  const guard: Targets = {
    hard: true,
    shoot: (o, dir, max) => {
      const p = pappu.position, top = 1.5;
      // his body as an upright post, 0.26 m round
      const ox = o.x - p.x, oz = o.z - p.z, a = dir.x * dir.x + dir.z * dir.z, b = 2 * (ox * dir.x + oz * dir.z), c = ox * ox + oz * oz - 0.26 * 0.26;
      const disc = b * b - 4 * a * c;
      if (a < 1e-8 || disc < 0) return null;
      const tt = (-b - Math.sqrt(disc)) / (2 * a), y = o.y + dir.y * tt;
      return tt > 0 && tt < max && y > p.y && y < p.y + top ? { i: 0, t: tt, head: false } : null;
    },
    shot: () => {
      if (performance.now() - ouch > 2500) { ouch = performance.now(); pappu.gesture('hit', `ouch${ouch}`, 1.0); hooks.note('m.s4.careful'); }
      return 'hurt';
    },
    chestOf: (_i, out) => out.set(pappu.position.x, 1.2, pappu.position.z),
    scare: () => {},
  };

  if (from <= 4) {
    d.fastForward = false;
    await d.scene(async () => {
      // the pistol out of the bag
      ramu.faceTowards(side.x, side.z);
      pappu.faceTowards(fire.x, fire.z);
      pappu.lookAt(ramu);
      d.shot({ pos: cinema.at(-2.6, 22.6, 1.5), look: cinema.at(1.0, 24.6, 1.25), fov: 42 }, 0);
      await d.wait(0.5);
      ramu.gesture('pockets');
      await d.wait(1.1);
      draw();
      await d.wait(0.5);
      await d.say('lallan', ramu.face, 'dekh');
      // Pappu: a step back, then all eyes
      d.shot(d.front(pappu, { dist: 2.1, side: 0.6, drop: 0.2, fov: 38 }), 0);
      pappu.gesture('hit', 'startle', 0.9);
      const bx = pappu.position.x + 0.7, bz = pappu.position.z + 0.2;
      await d.tween(0.5, (k) => { pappu.position.x = side.x + (bx - side.x) * k; pappu.position.z = side.z + (bz - side.z) * k; });
      await d.say('pappu', pappu.face, 'baapre');
      await d.say('pappu', pappu.face, 'chalane');
      d.shot(d.front(ramu, { dist: 2.0, side: -0.7, drop: 0.25, fov: 38 }), 0);
      ramu.gesture('head_no');
      await d.say('lallan', ramu.face, 'khilona');
    });
    draw();
    pappu.lookAt(null);
  } else draw();
  const c = arms();
  c.gun.addTargets(bottles);
  c.gun.addTargets(guard);
  const watch = cinema.at(4.6, 22.2);                 // where Pappu stands back and watches
  ramu.standAt(fire.x, fire.z, 0);
  ramu.faceTowards(fire.x, fire.z - 10);
  ramu.yaw = ramu.facing; ramu.pitch = -0.08;

  // ---- round 1: the bottles on the stage's edge
  if (from <= 4) {
    pappu.walkTo(watch.x, watch.z, 1.6);
    for (const p of cinema.ledge) bottles.add(p);
    const total = bottles.left;
    await d.mission(3, 'm.s4.practice', [{ at: null, hint: () => t(isTouch ? 'm.s4.practice.h1.touch' : 'm.s4.practice.h1', { n: bottles.left, of: total }), done: () => bottles.left === 0 }]);
    await d.wait(0.6);
    hooks.note('m.s4.round1');
  }

  // ---- round 2: a bottle on Pappu's head, Pappu running across before the stage
  if (from <= 5) {
    const a = cinema.at(-7, 31.6), b = cinema.at(7, 31.6);
    d.fastForward = from === 5;
    await d.scene(async () => {
      pappu.faceTowards(fire.x, fire.z);
      d.shot(d.front(pappu, { dist: 2.3, side: -0.6, drop: 0.2, fov: 40 }), 0);
      await d.say('pappu', pappu.face, 'hilta');
      d.shot(d.front(ramu, { dist: 2.0, side: 0.7, drop: 0.25, fov: 38 }), 0);
      await d.say('lallan', ramu.face, 'pagal');
    });
    d.fastForward = false;
    pappu.place(a.x, a.z);
    let hits = 0, onHead = -1, wait = 0.6, to = b;
    const head = new THREE.Vector3();
    const crown = (out: THREE.Vector3): void => { if (pappu.headPosition(head)) out.set(head.x, head.y + 0.115, head.z); };
    bottles.onBreak = () => { hits++; onHead = -1; wait = 1.1; };
    const run = (dt: number): void => {
      if (hits >= NEED_MOVING) return;
      if (onHead < 0) {
        if ((wait -= dt) > 0) return;
        onHead = bottles.add(pappu.position.clone().setY(1.75));
        bottles.ride(onHead, crown);
      }
      if (!pappu.walking) { to = to === a ? b : a; pappu.walkTo(to.x, to.z, 2.3 + hits * 0.5); }
    };
    d.frame.add(run);
    await d.mission(3, 'm.s4.practice', [{ at: null, hint: () => t('m.s4.practice.h2', { n: hits, of: NEED_MOVING }), done: () => hits >= NEED_MOVING }]);
    d.frame.delete(run);
    bottles.onBreak = null;
    pappu.walkTo(pappu.position.x, pappu.position.z);
    await d.wait(0.5);
    hooks.note('m.s4.round2');
  }

  // ---- round 3: bottles thrown up across the hall
  if (from <= 6) {
    const stand = cinema.at(-7.6, 29.5);
    d.fastForward = from === 6;
    await d.scene(async () => {
      pappu.faceTowards(fire.x, fire.z);
      d.shot(d.front(pappu, { dist: 2.3, side: 0.6, drop: 0.2, fov: 40 }), 0);
      await d.say('pappu', pappu.face, 'hawa');
    });
    d.fastForward = false;
    pappu.place(stand.x, stand.z, Math.atan2(-1, 0));       // facing east, across the hall
    let hits = 0, next = 1.0, release = -1, n = 0;
    bottles.onBreak = () => { hits++; };
    const toss = (dt: number): void => {
      if (hits >= NEED_THROWN) return;
      if (release >= 0 && (release -= dt) < 0) {
        const i = bottles.add(P(0, 0, -5));
        const hand = P(pappu.position.x + 0.35, pappu.position.z - 0.1, 1.75);
        bottles.throw(i, hand, new THREE.Vector3(3.3 + Math.random() * 1.4, 8.6 + Math.random() * 0.9, 0.5 - Math.random() * 1.2));
      }
      if ((next -= dt) > 0) return;
      next = 2.9;
      pappu.gesture('throw', `toss${n++}`, 1.5);
      release = 0.62;
    };
    // his skill (the user's note, 2026-12-21): a key stops time for the bottles and for Pappu (he himself moves and aims
    // as ever), and it costs a third of a full life bar each time
    let held = 0;
    const veil = document.createElement('div');
    veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;transition:opacity .25s;background:radial-gradient(ellipse at center,rgba(90,140,255,0) 35%,rgba(40,70,190,0.42) 100%);box-shadow:inset 0 0 0 3px rgba(150,190,255,0.5)';
    document.body.append(veil);
    const stopTime = (): void => {
      if (held > 0 || hits >= NEED_THROWN || d.cutting) return;
      if (!hooks.spend) return;
      if (!hooks.spend(1 / 3)) { hooks.note('m.s4.stop.weak'); return; }
      held = STOP_SECS;
      bottles.hold = true;
      veil.style.opacity = '1';
    };
    const onKey = (e: KeyboardEvent): void => { if (e.code === STOP_KEY && !e.repeat) stopTime(); };
    window.addEventListener('keydown', onKey);
    const btn = isTouch ? document.createElement('button') : null;
    if (btn) {
      btn.type = 'button';
      btn.textContent = '⏸';
      btn.style.cssText = 'position:fixed;right:18px;top:42%;width:58px;height:58px;border-radius:50%;border:2px solid rgba(170,200,255,0.9);background:rgba(30,50,130,0.6);color:#fff;font-size:24px;z-index:6;touch-action:none';
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); stopTime(); });
      document.body.append(btn);
    }
    const tossOrHold = (dt: number): void => {
      if (held > 0) {
        if ((held -= dt) <= 0 || hits >= NEED_THROWN) { held = 0; bottles.hold = false; veil.style.opacity = '0'; }
        return;                                        // (Pappu's next throw waits too)
      }
      toss(dt);
    };
    d.frame.add(tossOrHold);
    await d.mission(3, 'm.s4.practice', [{ at: null, hint: () => t(isTouch ? 'm.s4.practice.h3.touch' : 'm.s4.practice.h3', { n: hits, of: NEED_THROWN }), done: () => hits >= NEED_THROWN }]);
    d.frame.delete(tossOrHold);
    window.removeEventListener('keydown', onKey);
    btn?.remove();
    bottles.hold = false;
    veil.remove();
    bottles.onBreak = null;
    await d.wait(0.8);
    hooks.step(3);
    await hooks.passed?.('m.s4.practice.done');
  }

  // =========================================================== mission 4: the bullets he can curve
  if (from <= 7) {
    bottles.clear();
    pappu.place(watch.x, watch.z);
    pappu.faceTowards(fire.x, fire.z);
    ramu.standAt(fire.x, fire.z, 0);
    ramu.faceTowards(fire.x, fire.z + 10);                  // back toward the foyer: the things in the way are there
    ramu.yaw = ramu.facing; ramu.pitch = -0.08;
    const ids = cinema.hidden.map((p) => bottles.add(p));
    d.fastForward = false;
    await d.scene(async () => {
      pappu.lookAt(ramu);
      d.shot({ pos: cinema.at(5.5, 19.5, 2.3), look: cinema.at(-1.5, 13.2, 0.7), fov: 50 }, 0, new THREE.Vector3(-0.3, 0, 0));
      await d.say('pappu', null, 'chhupi');
      d.shot(d.front(ramu, { dist: 1.9, side: 0.6, drop: 0.2, fov: 36 }), 0);
      await d.say('lallan', ramu.face, 'dekhtaja');
    });
    pappu.lookAt(null);
    draw();
    for (const i of ids) bottles.mark(i);
    c.gun.curve = true;
    // the world slows while the trigger is held and the bullet bends
    let slowT = 0;
    const slow = (dt: number): void => { if (slowT > 0 && (slowT -= dt / Math.max(0.05, d.timeScale)) <= 0) d.timeScale = 1; };
    d.frame.add(slow);
    c.gun.onCurve = (held) => { d.timeScale = 0.35; slowT = held ? 30 : 0.9; };
    c.gun.onCurved = () => { slowT = 0.25; };
    await d.mission(4, 'm.s4.curve', [{ at: null, hint: () => t(isTouch ? 'm.s4.curve.h1.touch' : 'm.s4.curve.h1', { n: bottles.left }), done: () => bottles.left === 0 }]);
    c.gun.curve = false;
    c.gun.onCurve = c.gun.onCurved = null;
    d.frame.delete(slow);
    d.timeScale = 1;
    await d.wait(0.7);
    await d.scene(async () => {
      pappu.faceTowards(fire.x, fire.z);
      pappu.hold('dance_silly');
      d.shot(d.front(pappu, { dist: 2.6, side: 0.7, drop: 0.3, fov: 42 }), 0);
      await d.wait(1.4);
      pappu.idle();
      await d.say('pappu', pappu.face, 'kamaal');
      ramu.faceTowards(pappu.position.x, pappu.position.z);
      d.shot(d.front(ramu, { dist: 1.9, side: -0.6, drop: 0.2, fov: 36 }), 0);
      await d.say('lallan', ramu.face, 'chup');
    });
    hooks.step(4);
    await hooks.passed?.('m.s4.curve.done');
  }
  c.gun.removeTargets(bottles);
  c.gun.removeTargets(guard);
  holster();

  // =========================================================== mission 5: Pappu back to the stadium; Bips rings
  if (from >= 8) { pappu.place(watch.x, watch.z); ramu.standAt(fire.x, fire.z, 0); }
  ramu.faceTowards(fire.x, fire.z + 10);
  ramu.yaw = ramu.facing;
  escorting = true;
  let pastFork = false;
  await d.mission(5, 'm.s4.home', [
    { at: () => (bike ? [bike.x, bike.z] : meet), hint: 'm.s4.home.h1', done: () => !bike || (bike.on && seated) },
    // back on BS Park Lane, some way past the fork: the phone
    { at: meet, hint: 'm.s4.home.h2', done: () => (!bike || bike.on) && (near(meet, 9) || ((pastFork ||= near(fork, 16)) && near(meet, 95))) },
  ]);
  escorting = false;
  // the way he is going (on the cycle, its heading; on foot, his facing)
  const fwd = (o: THREE.Vector3): THREE.Vector3 => (bike?.on ? o.set(Math.sin(bike.heading), 0, Math.cos(bike.heading)) : o.set(-Math.sin(ramu.facing), 0, -Math.cos(ramu.facing)));
  const ear = new EarPhone(scene, ramu.model, (o) => ramu.headPosition(o), fwd);
  d.frame.add((dt) => ear.update(dt));
  let rideOff = false, rideD = 0;
  await d.scene(async () => {
    // he pulls up: the phone
    if (bike?.on) {
      const x0 = bike.x, z0 = bike.z, h = bike.heading, s = Math.min(5, Math.abs(bike.speed) * 0.6);
      await d.tween(1.1, (k) => { const e = 1 - (1 - k) * (1 - k); bike.put(x0 + Math.sin(h) * s * e, z0 + Math.cos(h) * s * e, h); });
    }
    const f = fwd(new THREE.Vector3()), r = new THREE.Vector3(-f.z, 0, f.x);
    const head = new THREE.Vector3();
    const headAt = (): THREE.Vector3 => (ramu.headPosition(head) ? head.clone() : P(ramu.position.x, ramu.position.z, 1.55));
    const h0 = headAt();
    const stop = ring(0.45);
    d.shot({ pos: h0.clone().addScaledVector(f, 2.3).addScaledVector(r, 0.8).setY(h0.y + 0.05), look: h0.clone().setY(h0.y - 0.25), fov: 40 }, 0);
    await d.wait(1.7);
    stop();
    ear.on = true;
    await d.wait(0.6);
    d.shot({ pos: h0.clone().addScaledVector(f, 1.3).addScaledVector(r, 0.45).setY(h0.y + 0.02), look: h0.clone().setY(h0.y - 0.06), fov: 34 }, 0);
    await d.say('bips_phone', null, 'call_hi');
    await d.say('lallan', ramu.face, 'call_kaun');
    await d.say('bips_phone', null, 'call_hum');
    await d.say('lallan', ramu.face, 'call_maaf');
    await d.say('bips_phone', null, 'call_ghoomna');
    d.shot({ pos: h0.clone().addScaledVector(f, 1.6).addScaledVector(r, -0.6).setY(h0.y + 0.05), look: h0.clone().setY(h0.y - 0.08), fov: 36 }, 0);
    await d.say('lallan', ramu.face, 'call_abhi');
    hangUp();
    ear.on = false;
    await d.wait(0.6);
    // off the cycle, Pappu off the carrier: "go on home with it"
    if (seated) { const [bx, bz] = besideBike(); getOff(bx, bz); }
    else if (bike && Math.hypot(pappu.position.x - bike.x, pappu.position.z - bike.z) > 4) {
      // not on the carrier (left behind somehow): he is by the cycle all the same
      const [bx, bz] = besideBike();
      pappu.place(bx - r.x * 0.9, bz - r.z * 0.9);
    }
    if (bike?.on) { const [ox, oz] = bike.off() ?? [ramu.position.x, ramu.position.z]; ramu.standUp(ox, oz, 0); }
    pappu.faceTowards(ramu.position.x, ramu.position.z);
    pappu.lookAt(ramu);
    ramu.faceTowards(pappu.position.x, pappu.position.z);
    d.shot(d.front(ramu, { dist: 2.3, side: -0.7, drop: 0.25, fov: 40 }), 0);
    await d.say('lallan', ramu.face, 'niklo');
    d.shot(d.front(pappu, { dist: 2.2, side: 0.6, drop: 0.2, fov: 40 }), 0);
    await d.say('pappu', pappu.face, 'haan_bhaiya');
    pappu.lookAt(null);
    // he takes the cycle and rides off home with it
    if (!bike) return;
    const [bx, bz] = besideBike();
    pappu.walkTo(bx, bz, 1.6);
    d.shot({ pos: P(ramu.position.x + r.x * 3.5 - f.x * 2.5, ramu.position.z + r.z * 3.5 - f.z * 2.5, 1.7), look: P(bike.x + f.x * 6, bike.z + f.z * 6, 1.0), fov: 46 }, 0);
    await d.until(() => !pappu.walking || d.skipped);
    pose.kind = 'cycle';
    getOn();
    await d.wait(0.9);
    rideOff = true;
    const x0 = bike.x, z0 = bike.z, hh = bike.heading;
    await d.tween(4.5, (k) => { const s2 = 30 * k * k; rideD = s2; bike.put(x0 + Math.sin(hh) * s2, z0 + Math.cos(hh) * s2, hh); pose.dist = s2; });
  });
  void rideD; void rideOff;
  // (skipped too) the phone down, Pappu gone home with the cycle: it stands at the house again
  ear.on = false;
  if (seated) { seated = false; pa.root.quaternion.identity(); }
  pa.root.visible = false;
  pose.kind = 'cycle_pillion';
  if (bike?.on) { const [ox, oz] = bike.off() ?? [ramu.position.x, ramu.position.z]; ramu.standUp(ox, oz, 0); }
  bike?.put(cycleAt[0], cycleAt[1], -Math.PI / 2);
  hooks.note('m.s4.sms');
  hooks.step(5);
  await stage4Ride(d, ramu, hooks, scene, 0);
}

/**
 The opening: the house in the morning; Lallan asleep on his takht in his vest; the phone, Pappu's call; up, dressed, to
 the almirah: the pistol on its red cloth; into the bag, the bag on his back, out of the door. Skipped, it lands in the
 same place: dressed, in the lane outside the red door, the bag on his back, the pistol in it.
*/
async function opening(d: Director, ramu: Ramu, room: LallanRoom, scene: THREE.Object3D, lane: [number, number],
  h: { draw(): void; holster(): void; wear(): void }): Promise<void> {
  const top = room.bedTop;
  const V = room.at(0, ROOM_LIE_W, top - LIE);
  const at = (u: number, w: number, y: number) => room.at(u, w, y);
  const head = new THREE.Vector3();
  const headAt = () => (ramu.headPosition(head) ? head.clone() : V.clone().setY(top + 0.2));
  const phone = new HandProp(room.phone, 'palm');
  const inHand = () => phone.update();
  const rings = { stop: null as (() => void) | null };
  const once = (clip: string, secs: number, f?: (k: number) => void) => d.tween(secs, (k) => { ramu.holdClip(clip, false, k * secs); f?.(k); });
  const walk = async (to: THREE.Vector3) => {
    const from = ramu.position.clone(), len = Math.hypot(to.x - from.x, to.z - from.z);
    const ry = Math.atan2(-(to.x - from.x), -(to.z - from.z));
    await d.tween(len / 1.15, (k) => ramu.sitAt(from.x + (to.x - from.x) * k, 0, from.z + (to.z - from.z) * k, ry, 'walk'));
  };
  // the pistol as it lies in the almirah
  const lying = new THREE.Group();
  lying.position.copy(room.shelf);
  lying.rotation.set(0, 0.5, Math.PI / 2);
  scene.add(lying);
  void gltfLoader().loadAsync('models/beretta.glb').then((g) => lying.add(g.scene), () => {});

  await ramu.setLook(VEST);
  ramu.sitAt(V.x, V.y, V.z, room.lieFace, 'lie_sleep');
  await d.scene(async () => {
    // 1. the house in the morning
    d.shot({ pos: P(HOME_DOOR[0] - 8.5, HOME_DOOR[1] - 9.5, 2.0), look: P(HOME_DOOR[0] + 1.5, HOME_DOOR[1] + 3, 2.6), fov: 46 }, 0, new THREE.Vector3(0.22, 0.03, 0));
    await d.wait(2.8);
    // his room: asleep
    d.shot({ pos: at(-2.7, -3.2, 1.95), look: at(0.2, 0, top + 0.1), fov: 50 }, 0, new THREE.Vector3(-0.05, -0.02, -0.06));
    await d.wait(2.4);
    d.shot({ pos: at(-0.9, -1.9, top + 1.05), look: at(0.1, ROOM_LIE_W, top + 0.12), fov: 40 }, 0, new THREE.Vector3(0, -0.02, 0));
    await d.wait(1.8);
    // 2. the phone
    room.phoneLit(true);
    rings.stop = ring();
    d.shot({ pos: at(0.25, -1.15, top + 0.5), look: room.phone.getWorldPosition(new THREE.Vector3()), fov: 30 }, 0);
    await d.wait(2.4);
    d.shot({ pos: at(0.4, -1.7, top + 0.85), look: at(0.3, ROOM_LIE_W, top + 0.15), fov: 40 }, 0);
    await once('lie_phone', 1.2);
    phone.holder(ramu.model);
    d.frame.add(inHand);
    await once('lie_phone', 1.43, (k) => ramu.holdClip('lie_phone', false, 1.2 + k * 1.43));
    rings.stop?.(); rings.stop = null;
    ramu.holdClip('lie_talk');
    d.shot({ pos: at(-0.2, -1.05, top + 0.68), look: headAt(), fov: 32 }, 0);
    await d.say('pappu_phone', null, 'call1');
    await d.say('lallan', ramu.face, 'call2');
    hangUp();
    room.phoneLit(false);
    await d.wait(0.7);
    // 3. up
    d.shot({ pos: at(-1.9, ROOM_LIE_W - 1.0, top + 0.95), look: at(-0.1, ROOM_LIE_W, top + 0.75), fov: 40 }, 0);
    await once('sit_up', 1.03);
    ramu.holdClip('sit_talk');
    await d.wait(0.9);
    // 4. dressed, to the almirah
    phone.holder(null);
    d.frame.delete(inHand);
    room.phone.visible = false;
    void ramu.setLook(null);
    ramu.sitAt(room.bedSide.x, 0, room.bedSide.z, room.almirahFace, 'idle');
    d.shot({ pos: at(-2.9, -4.0, 1.75), look: P(room.almirahSpot.x - 0.4, room.almirahSpot.z, 1.15), fov: 46 }, 0);
    await d.wait(0.5);
    await walk(room.almirahSpot);
    ramu.sitAt(room.almirahSpot.x, 0, room.almirahSpot.z, room.almirahFace, 'idle');
    const sp = room.almirahSpot;
    d.shot({ pos: P(sp.x + 1.25, sp.z + 1.0, 1.7), look: P(room.shelf.x, room.shelf.z, 1.2), fov: 40 }, 0);
    await d.wait(0.4);
    void playSfx('thud', 0.25);
    await d.tween(1.0, (k) => room.open(k));
    // the pistol on its red cloth
    d.shot({ pos: P(room.shelf.x + 0.85, room.shelf.z + 0.28, 1.42), look: room.shelf.clone(), fov: 30 }, 0, new THREE.Vector3(-0.03, 0, 0));
    await d.wait(2.0);
    d.shot({ pos: P(sp.x + 0.5, sp.z + 1.55, 1.5), look: P(sp.x - 0.25, sp.z, 1.2), fov: 40 }, 0);
    ramu.gesture('take');
    await d.wait(0.75);
    lying.visible = false;
    h.draw();
    await d.wait(0.9);
    await d.say('lallan', ramu.face, 'tohfa');
    // 5. into the bag, the bag on his back
    const st = room.stool;
    ramu.sitAt(sp.x, 0, sp.z, Math.atan2(-(st.x - sp.x), -(st.z - sp.z)), 'idle');
    d.shot({ pos: at(-2.5, -1.5, 1.6), look: P(st.x, st.z, 0.85), fov: 40 }, 0);
    await d.wait(0.3);
    ramu.gesture('give');
    await d.wait(0.7);
    h.holster();
    await d.wait(0.7);
    h.wear();
    await d.wait(0.6);
    // 6. out
    d.shot({ pos: at(-2.9, -1.0, 1.7), look: P(room.doorSpot.x, room.doorSpot.z, 1.2), fov: 46 }, 0);
    await walk(room.doorSpot);
    await d.fade(1, 0.7);
  });
  // where it ends (skipped too)
  rings.stop?.();
  phone.holder(null);
  d.frame.delete(inHand);
  room.phone.visible = false;
  room.phoneLit(false);
  room.open(1);
  lying.visible = false;
  void ramu.setLook(null);
  h.holster();
  h.wear();
  ramu.standUp(lane[0], lane[1], 0);
  await d.fade(0, 0.6);
}
