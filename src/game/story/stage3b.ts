import * as THREE from 'three';
import type { Ramu } from '../../player/ramu';
import { Rider, type RidePose } from '../../player/rider';
import type { AtalGhat } from '../../world/atalGhat';
import type { Barrage } from '../../world/barrage';
import type { MapData } from '../../world/types';
import type { Person } from '../../world/person';
import { DAAKU_RIG, type Daakus } from '../daakus';
import { makeActors } from '../../world/actors';
import { Bombs, FUSE } from '../../world/bombs';
import type { Director } from './director';
import { RoadPath } from './roadPath';
import type { StoryBike, StoryHooks } from './stage1';

/*
 Stage 3, mission 2 (plans/14-stage3-srinivas.md, beats 7-7.2): to the police, the boy behind him on his scooter.
   the van goes  the masked men back in the Eeco, which drives off the barrage's south end; "Chalo beta, thane chalte hain"
   get on        his old scooter at the ghat's parking: E to get on; the boy climbs on behind (the pillion seat: the rider's
                 IK, rider.ts `scooter_pillion`: his hands at Srinivas's waist)
   the ride      out of the gate, right onto the Ring Road, north round to the barrage, over it and on up the road. The
                 Eeco comes after them from behind once they are on the road (it keeps 20-35 m back along the way: the
                 roads' shortest path, roadPath.ts)
 Built so far: up to the barrier landmark (the cars across the road come next).
*/

/** the van keeps about this far behind the scooter (m) */
const VAN_GAP = 28;
/** the van's places across the road (m to the left of the way's middle): its own lane, the other, further out */
const LANES = [1.8, -1.8, -5.2];
/** the bombs start once they are this far along the way (on the open road) */
const S_BOMBS_FROM = 130;
/** a bomb's flight (s) */
const FLIGHT = 0.9;
/** the bomber in the van's frame (front +z, its left +x: the sliding door): inside, his upper body at the window */
/** how far he leans out of the window (rad) */
const LEAN_OUT = 0.55;
/** his hips on the sliding door's sill (van frame), and his feet from them (leant: the legs inside, the body out) */
const HIPS_AT = new THREE.Vector3(0.55, 1.05, 0.15);
const BOMBER_AT = HIPS_AT.clone().sub(new THREE.Vector3(0, 0.95, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), -LEAN_OUT));
/** his hand as he lets go, from his feet */
const HAND_UP = new THREE.Vector3(0.85, 1.45, 0.15);

export interface RideCast {
  ghat: AtalGhat; barrage: Barrage; map: MapData;
  kid: Person; van: THREE.Object3D; men: Daakus; menVisible(v: boolean): void;
}


export async function ride(d: Director, ramu: Ramu, c: RideCast, hooks: StoryHooks, from: number): Promise<void> {
  const { ghat, barrage, kid, van, map } = c;
  const world = ghat.group.parent!;
  const G = (u: number, v: number) => { const [x, z] = ghat.at(u, v); return new THREE.Vector3(x, 0, z); };
  const L = map.landmarks as Record<string, [number, number]>;
  const [sx0, sz0, sh] = ghat.spots.scooter;
  // the way: out of the ghat, the barrage, the barrier
  const route = RoadPath.find(map.roads, [[sx0, sz0], L.barrage_south, L.barrage_north, L.barrier]);
  if (!route) throw new Error('stage 3: no road from the ghat to the barrier');
  const sAt = (p: [number, number]) => route.project(p[0], p[1]);
  const S_BARRAGE = sAt(L.barrage_south), S_NORTH = sAt(L.barrage_north), S_BARRIER = sAt(L.barrier);

  // ---- where everyone is: by the steps (a test start here, or after mission 1)
  const top = G(5, -1.5);
  if (from >= 3) {
    ramu.standAt(top.x, top.z, 0);
    const k = G(6, -1.5);
    kid.visible = true;
    kid.place(k.x, k.z);
    kid.position.y = 0;
  }
  kid.idle();
  c.menVisible(false);

  // ---- the van goes; "to the thana"
  await d.scene(async () => {
    const south = Math.atan2(-barrage.d[0], -barrage.d[1]);
    const at = (s: number) => { const [x, z] = barrage.at(s, 8.4); van.position.set(x, 0, z); van.rotation.set(0, south, 0); };
    const [bx, bz] = barrage.at(30, 8.4);
    d.shot({ pos: new THREE.Vector3(top.x, 2.2, top.z), look: new THREE.Vector3(bx, 0.8, bz), fov: 24 }, 0);
    await d.tween(2.6, (k) => at(52 - 70 * k * k));
    van.visible = false;
    ramu.faceTowards(kid.position.x, kid.position.z);
    kid.faceTowards(ramu.position.x, ramu.position.z);
    d.shot(d.front(ramu, { dist: 2.4, side: 0.9, drop: 0.25, fov: 40 }), 0);
    await d.say('srinivas', null, 'thana');
    await d.say('kid', kid.face, 'okdada');
  });

  // ---- the scooter, at the ghat's parking
  const bike: StoryBike | null = hooks.bike?.(sx0, sz0, sh, 'scooter') ?? null;
  if (!bike) { hooks.note('m.s3.ride.notraffic'); return; }
  // the boy goes and waits by its pillion (its left, behind the seat)
  const sideSpot = (): [number, number] => {
    const h = bike.heading, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
    return [bike.x + lx * 0.75 - fx * 0.55, bike.z + lz * 0.75 - fz * 0.55];
  };
  // he keeps with Srinivas (running to catch up), and goes to the pillion once Srinivas is at the scooter
  let escortT = 0;
  const escort = (dt: number) => {
    if (kidOn || (escortT -= dt) > 0) return;
    escortT = 0.4;
    const atBike = bike.on || Math.hypot(ramu.position.x - bike.x, ramu.position.z - bike.z) < 4;
    let tx: number, tz: number;
    if (atBike) [tx, tz] = sideSpot();
    else {
      const f = ramu.facing, rx = Math.cos(f), rz = -Math.sin(f);
      tx = ramu.position.x + rx * 1.1 + Math.sin(f) * 0.6; tz = ramu.position.z + rz * 1.1 + Math.cos(f) * 0.6;
    }
    const dk = Math.hypot(tx - kid.position.x, tz - kid.position.z);
    if (dk < 0.6) { if (atBike) kid.faceTowards(bike.x, bike.z); return; }
    kid.walkTo(tx, tz, dk > 4 ? 3.4 : 1.5);
  };
  d.frame.add(escort);

  // the boy on the pillion: standing beside it (w 0) .. on it (w 1); off with Srinivas when he gets off a while
  const rig = new Rider(kid.actor.root.children[0]);
  let kidW = 0, kidOn = false, mountFrom: [number, number] = [0, 0], offT = 0;
  const pose: RidePose = { frame: new THREE.Matrix4(), kind: 'scooter_pillion', steer: 0, dist: 0, w: 0, sx: 0, sz: 0 };
  const seatKid = (dt: number) => {
    if (!kidOn) {
      // up behind him once he is on it
      const r = ramu.ride;
      if (bike.on && r && r.w >= 1 && Math.hypot(kid.position.x - bike.x, kid.position.z - bike.z) < 1.6) {
        kidOn = true; kidW = 0; mountFrom = [kid.position.x, kid.position.z];
        kid.walkTo(kid.position.x, kid.position.z);
      } else return;
    }
    kidW = Math.min(1, kidW + dt / 0.8);
    pose.w = kidW; pose.sx = mountFrom[0]; pose.sz = mountFrom[1];
    bike.frame(pose.frame);
    const root = kid.actor.root;
    rig.apply(root, root, pose);
    kid.position.copy(root.position);
    // Srinivas off it and gone from it: the boy gets down and stays by it
    offT = bike.on ? 0 : offT + dt;
    if (offT > 1.5 && Math.hypot(ramu.position.x - bike.x, ramu.position.z - bike.z) > 3) {
      kidOn = false;
      const [x, z] = sideSpot();
      root.quaternion.identity();
      kid.place(x, z);
      kid.position.y = 0;
      kid.idle();
    }
  };
  d.frame.add(seatKid);

  // ---- the Eeco behind them, along the way, once they are on the road
  let s = 0, vanS = -1, vanV = 0, vanOn = false;
  const vp: [number, number] = [0, 0], vq: [number, number] = [0, 0];
  let vanOff = LANES[0], laneWant = LANES[0];
  const others: { x: number; z: number; heading: number; v: number; halfL: number; halfW: number }[] = [];
  const follow = (dt: number) => {
    const x = bike.on ? bike.x : ramu.position.x, z = bike.on ? bike.z : ramu.position.z;
    const ns = route.project(x, z, s, 60);
    const off = Math.abs(route.side(x, z, ns));
    if (off < 30 && ns > s) s = ns;                        // how far along the way he has come (not back)
    if (!vanOn) {
      if (s < 70 || !kidOn) return;
      vanOn = true; vanS = s - 55; vanV = 14;
      van.visible = true;
    }
    const gap = s - vanS, speed = bike.on ? Math.abs(bike.speed) : 0;
    const want = Math.max(0, Math.min(26, speed + (gap - VAN_GAP) * 0.45));
    vanV += Math.max(-7 * dt, Math.min(4 * dt, want - vanV));
    route.point(vanS, vp);
    route.point(vanS + 4, vq);
    const h = Math.atan2(vq[0] - vp[0], vq[1] - vp[1]);
    const fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
    // through the traffic: its own side of the road (the left) if that is clear ahead, else out round what is in the way
    // (the other lane, or further out), else slowed behind it
    const blockedAt = (off: number): number => {
      let near = Infinity;
      for (const o of others) {
        const ax = o.x - vp[0], az = o.z - vp[1], along = ax * fx + az * fz, lat = ax * lx + az * lz;
        const oncoming = Math.cos(o.heading - h) < 0;
        if (along > -3 && along < (oncoming ? 34 : 16) && Math.abs(lat - off) < o.halfW + 1.15) near = Math.min(near, along);
      }
      return near;
    };
    others.length = 0;
    for (const o of hooks.vehicles?.(vp[0], vp[1], 45) ?? []) if (Math.hypot(o.x - bike.x, o.z - bike.z) > 0.5) others.push({ ...o });
    if (blockedAt(laneWant) < Infinity) {
      const free = LANES.filter((l) => blockedAt(l) === Infinity).sort((a, b) => Math.abs(a - vanOff) - Math.abs(b - vanOff));
      if (free.length) laneWant = free[0];
      else {
        const ahead = blockedAt(laneWant);
        if (ahead < 10) vanV = Math.min(vanV, Math.max(0, (ahead - 5) * 1.5));
      }
    } else if (laneWant !== LANES[0] && blockedAt(LANES[0]) === Infinity) laneWant = LANES[0];
    vanOff += Math.max(-3 * dt, Math.min(3 * dt, laneWant - vanOff));
    vanS += vanV * dt;
    if (vanS > s - 10) { vanS = s - 10; vanV = Math.min(vanV, speed); }      // never past them
    van.position.set(vp[0] + lx * vanOff, 0, vp[1] + lz * vanOff);
    van.rotation.set(0, h + (laneWant - vanOff) * 0.06, 0);           // (a heading up turns it left)
  };
  d.frame.add(follow);

  // ---- the bomber: one of the masked men at the van's sliding door (its left), leaning out to throw
  const [bomber] = await makeActors(DAAKU_RIG, 1);
  van.add(bomber.root);
  bomber.root.position.copy(BOMBER_AT);
  bomber.root.scale.setScalar(1 / Math.max(1e-6, van.scale.x));
  bomber.root.rotation.order = 'ZYX';              // turned to face, then leant out sideways (in the van's frame)
  bomber.root.rotation.z = -LEAN_OUT;
  bomber.play('idle');
  const bombs = new Bombs();
  const solid = hooks.solid?.();
  if (solid) bombs.floor = (x, z) => solid.floorAt(x, z, 1);
  world.add(bombs.group);
  d.frame.add((dt) => { bombs.update(dt); bomber.update(dt); });
  // he faces the scooter (in the van's frame)
  const toLocal = new THREE.Matrix4(), tl = new THREE.Vector3();
  const aim = () => {
    toLocal.copy(van.matrixWorld).invert();
    tl.set(bike.x, 0, bike.z).applyMatrix4(toLocal);
    bomber.root.rotation.y = Math.atan2(-(tl.x - BOMBER_AT.x), -(tl.z - BOMBER_AT.z));
  };
  let throwT = 2.5, releaseT = -1, bombing = false;
  const hand = new THREE.Vector3(), aimAt = new THREE.Vector3();
  const throwing = (dt: number) => {
    aim();
    if (releaseT > 0 && (releaseT -= dt) <= 0) {
      // let go: from his hand, to where the scooter will be when it bursts (or a little to one side of it)
      van.localToWorld(hand.copy(BOMBER_AT).add(HAND_UP));
      const h = bike.heading, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
      const lead = Math.abs(bike.speed) * (FLIGHT + FUSE * 0.6), lat = [-2.2, 0, 0, 2.2][Math.floor(Math.random() * 4)];
      aimAt.set(bike.x + fx * lead + lx * lat, 0, bike.z + fz * lead + lz * lat);
      bombs.throw(hand, aimAt, FLIGHT);
      if (!bombing) { bombing = true; hooks.note('m.s3.bombs'); }
    }
    if (!vanOn || !kidOn || !bike.on || s < S_BOMBS_FROM || s > S_BARRIER - 150) return;
    if ((throwT -= dt) > 0) return;
    if (s - vanS > 48 || Math.abs(bike.speed) < 4) { throwT = 0.5; return; }
    throwT = 3.0 + Math.random() * 1.6;
    bomber.play('throw', 1.3, 0.1);
    releaseT = 0.45;
    window.setTimeout(() => bomber.play('idle', 1, 0.3), 1300);
  };
  d.frame.add(throwing);
  bombs.onBurst = (x, z, r) => {
    const bx = bike.on ? bike.x : ramu.position.x, bz = bike.on ? bike.z : ramu.position.z;
    const dd = Math.hypot(bx - x, bz - z);
    if (dd > r) return;
    hooks.hurt?.(Math.round(24 * (1 - (dd / r) * 0.5)));
    if (bike.on) {
      const lx = Math.cos(bike.heading), lz = -Math.sin(bike.heading);
      const away = (bx - x) * lx + (bz - z) * lz >= 0 ? 1 : -1;
      bike.knock(away * 3.2, 0.6);
    }
  };

  if (import.meta.env.DEV) (window as unknown as { __ride: unknown }).__ride = { bike, route, kid, van, bombs, bomber, get s() { return s; }, get vanS() { return vanS; }, get kidOn() { return kidOn; }, S_BARRAGE, S_NORTH, S_BARRIER };

  const P = (k: number): [number, number] => route.point(k, [0, 0]);
  // knocked out (the bombs): again from the last place passed, on the scooter's spot by the road, the boy on behind
  const CHECKS = [0, S_BARRAGE - 40, S_NORTH - 40];
  for (;;) {
    let failed = false;
    const fail = () => (failed ||= !!hooks.knockedOut?.());
    await d.mission(2, 'm.s3.ride', [
      { at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => fail() || (bike.on && kidOn && kidW >= 1) },
      { at: P(S_BARRAGE), hint: 'm.s3.ride.h2', done: () => fail() || (kidOn && s >= S_BARRAGE - 15) },
      { at: P(S_NORTH), hint: 'm.s3.ride.h3', done: () => fail() || (kidOn && s >= S_NORTH - 15) },
      { at: P(S_BARRIER - 40), hint: 'm.s3.ride.h4', done: () => fail() || (kidOn && s >= S_BARRIER - 60) },
    ]);
    if (!failed) break;
    hooks.note('fail.s3.bombs');
    await d.until(() => !hooks.knockedOut?.());
    await d.wait(0.3);
    const cp = CHECKS.filter((c) => c <= s).pop() ?? 0;
    if (cp > 0) {
      const [x, z] = route.point(cp), h = route.heading(cp), lx = Math.cos(h), lz = -Math.sin(h);
      bike.off();
      bike.put(x + lx * 2, z + lz * 2, h);
      ramu.standAt(x + lx * 3.2, z + lz * 3.2, 0);
      ramu.faceTowards(bike.x, bike.z);
    } else {
      bike.off();
      bike.put(sx0, sz0, sh);
      ramu.standAt(sx0 - Math.cos(sh) * 1.2, sz0 + Math.sin(sh) * 1.2, 0);       // beside it, on its right
    }
    s = cp;
    kidOn = true; kidW = 1; mountFrom = sideSpot();
    kid.walkTo(kid.position.x, kid.position.z);
    vanS = cp - 45; vanV = 0; vanOn = cp > 0;
    van.visible = vanOn;
    bombs.clear();
    throwT = 3; releaseT = -1;
  }
  hooks.step(3);
}
