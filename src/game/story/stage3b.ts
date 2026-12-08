import * as THREE from 'three';
import type { Ramu } from '../../player/ramu';
import { Rider, type RidePose } from '../../player/rider';
import type { AtalGhat } from '../../world/atalGhat';
import type { Barrage } from '../../world/barrage';
import type { MapData } from '../../world/types';
import { DAAKU_RIG, type Daakus } from '../daakus';
import { makeActors } from '../../world/actors';
import { Bombs, FUSE } from '../../world/bombs';
import type { Director } from './director';
import { RoadPath } from './roadPath';
import { gltfLoader } from '../../world/gltf';
import { Person } from '../../world/person';
import { HandProp, findBone } from '../../world/handProp';
import { ClipGuard } from '../hostages';
import { gunInFist } from '../../player/gun';
import { Blood } from '../../world/blood';
import { playSfx } from './sfx';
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
/** the sickle man stands in the road this far back along the way back (m) */
const BACK_SICKLE = 700;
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
  let kidW = 0, kidOn = false, kidStay = false, mountFrom: [number, number] = [0, 0], offT = 0;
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
    if (!kidStay && offT > 1.5 && Math.hypot(ramu.position.x - bike.x, ramu.position.z - bike.z) > 3) {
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
  let way = route, s = 0, vanS = -1, vanV = 0, vanOn = false, vanHold = false, vanTurn = 0;
  let bombFrom = S_BOMBS_FROM, bombTo = S_BARRIER - 150;
  const vp: [number, number] = [0, 0], vq: [number, number] = [0, 0];
  let vanOff = LANES[0], laneWant = LANES[0];
  const others: { x: number; z: number; heading: number; v: number; halfL: number; halfW: number }[] = [];
  const follow = (dt: number) => {
    const x = bike.on ? bike.x : ramu.position.x, z = bike.on ? bike.z : ramu.position.z;
    const ns = way.project(x, z, s, 60);
    const off = Math.abs(way.side(x, z, ns));
    if (off < 30 && ns > s) s = ns;                        // how far along the way he has come (not back)
    if (!vanOn) {
      if (s < 70 || !kidOn) return;
      vanOn = true; vanS = s - 55; vanV = 14;
      van.visible = true;
    }
    if (vanHold) return;
    const gap = s - vanS, speed = bike.on ? Math.abs(bike.speed) : 0;
    const want = Math.max(0, Math.min(26, speed + (gap - VAN_GAP) * 0.45));
    vanV += Math.max(-7 * dt, Math.min(4 * dt, want - vanV));
    way.point(vanS, vp);
    way.point(vanS + 4, vq);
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
    vanTurn = Math.max(0, vanTurn - dt * 2.4);                         // (turning round to come after them: the half turn left)
    van.rotation.set(0, h + (laneWant - vanOff) * 0.06 + vanTurn, 0);           // (a heading up turns it left)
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
  // the boy walks on what is under him (the ghat's steps going down to the water, the promenade)
  if (solid) kid.floor = (x, z) => solid.floorAt(x, z, kid.position.y + 0.6);
  world.add(bombs.group);
  d.frame.add((dt) => { bombs.update(dt); bomber.update(dt); });
  // he faces the scooter (in the van's frame)
  const toLocal = new THREE.Matrix4(), tl = new THREE.Vector3();
  const aim = () => {
    if (aimFixed) { toLocal.copy(van.matrixWorld).invert(); tl.set(ramu.position.x, 0, ramu.position.z).applyMatrix4(toLocal); bomber.root.rotation.y = Math.atan2(-(tl.x - BOMBER_AT.x), -(tl.z - BOMBER_AT.z)); return; }
    toLocal.copy(van.matrixWorld).invert();
    tl.set(bike.x, 0, bike.z).applyMatrix4(toLocal);
    bomber.root.rotation.y = Math.atan2(-(tl.x - BOMBER_AT.x), -(tl.z - BOMBER_AT.z));
  };
  let throwT = 2.5, releaseT = -1, bombing = false, aimFixed = false;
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
    if (!vanOn || vanHold || !kidOn || !bike.on || s < bombFrom || s > bombTo) return;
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

  if (import.meta.env.DEV) (window as unknown as { __ride: unknown }).__ride = { bike, route, kid, van, bombs, bomber, get way() { return way; }, get s() { return s; }, get vanS() { return vanS; }, get kidOn() { return kidOn; }, S_BARRAGE, S_NORTH, S_BARRIER };

  /**
   * One leg of the chase: its waypoints along `way` (s: how far along it each is done), again from the last of `checks`
   * passed if he is knocked out (the scooter on the road there, the boy on behind, the van 45 m back)
   */
  const leg = async (steps: { at: number | (() => [number, number]); hint: string; done?: () => boolean; to?: number }[], checks: number[]): Promise<void> => {
    for (;;) {
      let failed = false;
      const fail = () => (failed ||= !!hooks.knockedOut?.());
      await d.mission(2, 'm.s3.ride', steps.map((st) => ({
        at: typeof st.at === 'number' ? way.point(st.at, [0, 0]) : st.at,
        hint: st.hint,
        done: () => fail() || (kidOn && (st.done ? st.done() : s >= (st.to ?? 0))),
      })));
      if (!failed) return;
      hooks.note('fail.s3.bombs');
      await d.until(() => !hooks.knockedOut?.());
      await d.wait(0.3);
      const cp = checks.filter((c) => c <= s).pop() ?? checks[0];
      bike.off();
      if (way === route && cp <= 0) {
        bike.put(sx0, sz0, sh);
        ramu.standAt(sx0 - Math.cos(sh) * 1.2, sz0 + Math.sin(sh) * 1.2, 0);       // beside it, on its right
      } else {
        const [x, z] = way.point(cp), h = way.heading(cp), lx = Math.cos(h), lz = -Math.sin(h);
        bike.put(x + lx * 2, z + lz * 2, h);
        ramu.standAt(x + lx * 3.2, z + lz * 3.2, 0);
        ramu.faceTowards(bike.x, bike.z);
      }
      s = cp;
      kidOn = true; kidW = 1; mountFrom = sideSpot();
      kid.walkTo(kid.position.x, kid.position.z);
      vanS = cp - 45; vanV = 0; vanOn = way !== route || cp > 0; vanHold = false; vanTurn = 0;
      van.visible = vanOn;
      bombs.clear();
      throwT = 3; releaseT = -1;
    }
  };

  // ---- the barrier: cars pulled across the road, nose to tail, and no way round them (the fields either side walled)
  {
    const [bx, bz] = route.point(S_BARRIER), bh = route.heading(S_BARRIER);
    const fx = Math.sin(bh), fz = Math.cos(bh), lx = Math.cos(bh), lz = -Math.sin(bh);
    const cars: [string, number, number, string][] = [                 // model, across, along (m), paint
      ['bolero', -6.0, 0.6, '#3b3f44'], ['swift', -2.0, -0.4, '#8c1d1d'], ['ambassador', 2.0, 0.5, '#e9e6dc'], ['maruti', 5.9, -0.3, '#2c4a6b'],
    ];
    hooks.keepTrafficOff?.(bx, bz, 110);
    const loads = await Promise.all(cars.map(([m]) => gltfLoader().loadAsync(`models/${m}.glb`)));
    loads.forEach((g, i) => {
      const [, a, b, paint] = cars[i], car = g.scene;
      car.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat.name === 'paint') { m.material = mat.clone(); (m.material as THREE.MeshStandardMaterial).color.set(paint); }
      });
      const h = bh + Math.PI / 2 + (i % 2 ? Math.PI : 0) + (Math.random() - 0.5) * 0.25;
      car.position.set(bx + lx * a + fx * b, 0.02, bz + lz * a + fz * b);
      car.rotation.y = h;
      world.add(car);
      // its footprint, as a wall
      const box = new THREE.Box3().setFromObject(car.clone().rotateY(-h));
      const hl = (box.max.z - box.min.z) / 2, hw = (box.max.x - box.min.x) / 2;
      const ax = Math.sin(h), az = Math.cos(h), wx = Math.cos(h), wz = -Math.sin(h);
      const ring: [number, number][] = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => [car.position.x + ax * hl * u + wx * hw * v, car.position.z + az * hl * u + wz * hw * v]);
      solid?.addWall(ring, 1.5, false);
    });
    // beyond the cars: the verges and fields, 30 m out either side (a low bund, out of sight in the grass)
    for (const side of [-1, 1]) {
      const a0 = side * 7.6, a1 = side * 34;
      solid?.addWall([[a0, -0.6], [a1, -0.6], [a1, 0.6], [a0, 0.6]].map(([a, b]) => [bx + lx * a + fx * b, bz + lz * a + fz * b] as [number, number]), 1.5, false);
    }
  }

  // ---- 1: to the barrier
  if (from <= 3) {
    await leg([
      { at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => bike.on && kidW >= 1 },
      { at: S_BARRAGE, hint: 'm.s3.ride.h2', to: S_BARRAGE - 15 },
      { at: S_NORTH, hint: 'm.s3.ride.h3', to: S_NORTH - 15 },
      { at: S_BARRIER - 40, hint: 'm.s3.ride.h4', to: S_BARRIER - 70 },
    ], [0, S_BARRAGE - 40, S_NORTH - 40]);
  }

  // ---- 2: cars across the road; the van comes up behind them. Round, past it, and back the other way
  const STOP = S_BARRIER - 14;
  // the way back: from the cars, over the barrage, to the thana
  const back = RoadPath.find(map.roads, [route.point(STOP), L.barrage_north, L.barrage_south, L.kohna_thana]);
  if (!back) throw new Error('stage 3: no road back to the thana');
  if (from <= 4) {
  if (from === 4) {
    // (a test start here: on the scooter, the boy behind, stopped before the cars, the van behind)
    const [x, z] = route.point(STOP - 30);
    bike.put(x, z, route.heading(STOP - 30));
    ramu.standAt(x - Math.cos(route.heading(STOP - 30)) * 1.0, z + Math.sin(route.heading(STOP - 30)) * 1.0, 0);
    kidOn = true; kidW = 1; mountFrom = sideSpot();
    s = STOP - 30; vanOn = true; vanS = STOP - 75; van.visible = true;
    await d.mission(2, 'm.s3.ride', [{ at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => bike.on && kidW >= 1 }]);
  }
  bombFrom = Infinity;
  await d.scene(async () => {
    // he brakes hard to a stop short of the cars
    const s0 = s, v0 = Math.max(6, Math.abs(bike.speed)), T = Math.max(0.8, Math.min(2.2, (2 * (STOP - s0)) / v0));
    const [cx, cz] = route.point(S_BARRIER + 4), ch = route.heading(S_BARRIER);
    const [lx0, lz0] = route.point(STOP);
    d.shot({ pos: new THREE.Vector3(cx + Math.cos(ch) * 3.5, 3.1, cz - Math.sin(ch) * 3.5), look: new THREE.Vector3(lx0, 0.7, lz0), fov: 34 }, 0);
    await d.tween(T, (k) => {
      const at = s0 + (STOP - s0) * (1 - (1 - k) * (1 - k));
      const [x, z] = route.point(at);
      bike.put(x, z, route.heading(at));
      s = Math.max(s, at);
    });
    await d.say('srinivas', null, 'blocked');
    // the van pulls up behind them and stops across their lane
    const vs0 = vanS;
    d.shot(d.front(ramu, { dist: 3.2, side: -1.4, up: 0.4, drop: 0.3, fov: 46 }), 0);
    await d.tween(1.6, (k) => { vanS = vs0 + (STOP - 15 - vs0) * (1 - (1 - k) * (1 - k)); vanV = 0; });
    vanHold = true;
    await d.say('kid', kid.face, 'behind');
    await d.say('srinivas', null, 'turn');
  });

  way = back;
  s = back.project(bike.x, bike.z);
  const vanBack = back.project(van.position.x, van.position.z);
  await leg([
    { at: vanBack + 25, hint: 'm.s3.ride.h5', to: vanBack + 10 },
  ], [vanBack + 60]);
  // past it: it turns round and comes after them
  vanS = Math.min(vanBack, s - 14); vanV = 6; vanHold = false; vanTurn = Math.PI;
  bombFrom = vanBack + 80; bombTo = BACK_SICKLE - 80;
  await leg([
    { at: BACK_SICKLE, hint: 'm.s3.ride.h6', to: BACK_SICKLE - 60 },
  ], [vanBack + 60, (vanBack + BACK_SICKLE) / 2]);
  } else {
    // (a test start: on the way back, on the scooter, 90 m short of the sickle man, the van behind)
    way = back;
    const at = BACK_SICKLE - 90, [x, z] = back.point(at), h = back.heading(at);
    bike.put(x, z, h);
    ramu.standAt(x - Math.cos(h) * 1.0, z + Math.sin(h) * 1.0, 0);
    kidOn = true; kidW = 1; mountFrom = sideSpot();
    s = at; vanOn = true; vanS = at - 40; van.visible = true; vanHold = false;
    bombFrom = Infinity;
    await d.mission(2, 'm.s3.ride', [
      { at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => bike.on && kidW >= 1 },
      { at: back.point(BACK_SICKLE), hint: 'm.s3.ride.h6', done: () => s >= BACK_SICKLE - 60 },
    ]);
  }

  // ---- 3: the sickle man
  await sickleMan();
  hooks.step(3);

  /**
   * A masked man runs out into the road ahead, a sickle up. Srinivas stops, gets down (the boy stays on), catches the arm
   * as it comes down and the man by the throat, and turns him to the van: the man in the door fires, and it is the man
   * held who is hit (slow, the bullet followed). Srinivas lets him drop, the sickle in his own hand now, and throws it: it
   * turns over and over (slow) into the chest of the man in the door. He falls out on the road; the van swerves off the
   * road into the field and stops. Back on the scooter.
   */
  async function sickleMan(): Promise<void> {
    const bk = bike!;
    const S0 = BACK_SICKLE, sickleObj = (await gltfLoader().loadAsync('models/sickle.glb')).scene;
    sickleObj.traverse((o) => { o.castShadow = true; });
    // held as a stick: the handle along the holder's +y (the blade up past the fist)
    const sickle = new THREE.Group();
    sickleObj.rotation.x = Math.PI / 2;
    sickle.add(sickleObj);
    world.add(sickle);
    const pistol = (await gltfLoader().loadAsync('models/beretta.glb')).scene;
    pistol.traverse((o) => { o.castShadow = true; });
    pistol.visible = false;
    world.add(pistol);
    const [man] = await makeActors(DAAKU_RIG, 1);
    world.add(man.root);
    const goon = new Person(man, 0, 0, 0, 0);
    goon.talkClip = null;
    const held = new HandProp(sickle, 'stick', 0.07);
    held.holder(man.root);
    // where: the road at S0, its lanes either side of the middle (left: + side)
    const P = (k: number, side = 0): THREE.Vector3 => {
      const [x, z] = way.point(k), h = way.heading(k);
      return new THREE.Vector3(x + Math.cos(h) * side, 0, z - Math.sin(h) * side);
    };
    const lane = Math.max(-5.5, Math.min(5.5, way.side(bk.x, bk.z, s)));
    const STOP_AT = S0 - 6;
    const outFrom = P(S0, lane >= 0 ? -9 : 9), manAt = P(S0 - 2.2, lane);
    goon.place(outFrom.x, outFrom.z);
    goon.faceTowards(manAt.x, manAt.z);

    // the IK every frame: his arm up with the sickle, then (grabbed) Srinivas's hands on his wrist and throat
    let raise = 0, grab = 0, ownSickle = false, gunUp = 0;
    const manRig = new Rider(man.root.children[0]);
    const manGuard = new ClipGuard(man.root, /(RightShoulder|RightArm|RightForeArm|RightHand\w*)$/);
    const ramuGuard = new ClipGuard(ramu.root, /(Shoulder|Arm|ForeArm|Hand\w*)$/);
    const bRig = new Rider(bomber.root.children[0]);
    const bHand = findBone(bomber.root, 'RightHand'), bIndex = findBone(bomber.root, 'RightHandIndex1');
    const bGuard = new ClipGuard(bomber.root, /(RightShoulder|RightArm|RightForeArm|RightHand\w*)$/);
    const fw = new THREE.Vector3(), rt = new THREE.Vector3(), sh = new THREE.Vector3(), tgt = new THREE.Vector3(), pole = new THREE.Vector3(), hd = new THREE.Vector3();
    const UPV = new THREE.Vector3(0, 1, 0), mPistol = new THREE.Matrix4(), qw = new THREE.Quaternion();
    const pose = (dt: number) => {
      goon.update(dt);
      manGuard.begin();
      man.root.updateMatrixWorld(true);
      fw.set(-Math.sin(goon.facing), 0, -Math.cos(goon.facing));
      rt.crossVectors(fw, UPV);
      const arm = findBone(man.root, 'RightArm');
      if (raise > 0 && arm) {
        // the sickle up over his right shoulder, ready to come down
        arm.getWorldPosition(sh);
        tgt.copy(sh).addScaledVector(UPV, 0.42).addScaledVector(fw, 0.12 + grab * 0.18).addScaledVector(rt, 0.08);
        pole.copy(sh).addScaledVector(rt, 0.5).addScaledVector(UPV, -0.1);
        manRig.reach('Right', tgt, pole, raise);
      }
      man.root.updateMatrixWorld(true);
      manGuard.end();
      ramuGuard.begin();
      const r = ramu.rider;
      if (grab > 0 && r && goon.headPosition(hd)) {
        ramu.root.updateMatrixWorld(true);
        // his left hand at the man's throat, from behind
        const la = findBone(ramu.root, 'LeftArm'), ra = findBone(ramu.root, 'RightArm'), wrist = findBone(man.root, 'RightHand');
        if (la) {
          la.getWorldPosition(sh);
          tgt.copy(hd).addScaledVector(UPV, -0.17).addScaledVector(fw, 0.06).addScaledVector(rt, 0.05);
          pole.copy(sh).addScaledVector(rt, -0.5).addScaledVector(UPV, -0.3);
          r.reach('Left', tgt, pole, grab);
          r.handTo('Left', rt, fw.clone().negate(), 0.8 * grab);
        }
        // his right on the man's wrist (the arm with the sickle held up and back)
        if (ra && wrist && !ownSickle) {
          ra.getWorldPosition(sh);
          wrist.getWorldPosition(tgt);
          tgt.addScaledVector(fw, -0.05);
          pole.copy(sh).addScaledVector(rt, 0.5).addScaledVector(UPV, -0.4);
          r.reach('Right', tgt, pole, grab);
          r.grip('Right', 0.8 * grab);
        }
        ramu.root.updateMatrixWorld(true);
      }
      ramuGuard.end();
      held.update();
      // the man in the door: the pistol out, at Srinivas
      bGuard.begin();
      if (gunUp > 0 && bHand) {
        bomber.root.updateMatrixWorld(true);
        bRig.grip('Right', 1);
        const f = gunInFist(bRig, bHand, bIndex);
        if (f) {
          mPistol.makeBasis(new THREE.Vector3().crossVectors(f.up, f.fwd), f.up, f.fwd);
          pistol.position.copy(world.worldToLocal(f.fist.clone()));
          pistol.quaternion.copy(world.getWorldQuaternion(qw).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(mPistol)));
          pistol.visible = true;
        }
      }
      bGuard.end();
    };
    const blood = new Blood((x, z, y) => solid ? Math.max(0.05, solid.floorAt(x, z, y)) : 0.05);
    world.add(blood.group);
    d.frame.add(pose);
    d.frame.add((dt) => blood.update(dt));

    kidStay = true;
    bombFrom = Infinity;
    bombs.clear();
    const stopAt = P(STOP_AT, lane);
    hooks.keepTrafficOff?.(stopAt.x, stopAt.z, 80);           // (nobody driving through the scene)
    await d.scene(async () => {
      // out of the field and into the road, the sickle up
      d.shot({ pos: P(S0 + 4, lane + (lane >= 0 ? -2.6 : 2.6)).setY(1.3), look: P(S0 - 12, lane).setY(1.0), fov: 40 }, 0);
      goon.hold('fight_idle');
      goon.walkTo(manAt.x, manAt.z, 4.2);
      goon.walkClip = 'run';
      raise = 1;
      // the scooter brakes to a stop short of him
      const s0 = s, T = Math.max(1.0, Math.min(2.4, (2 * (STOP_AT - s0)) / Math.max(6, Math.abs(bk.speed))));
      await d.tween(T, (k) => {
        const at = s0 + (STOP_AT - s0) * (1 - (1 - k) * (1 - k));
        const [x, z] = way.point(at);
        const q = way.side(bk.x, bk.z, at);
        const h = way.heading(at);
        bk.put(x + Math.cos(h) * (q + (lane - q) * k), z - Math.sin(h) * (q + (lane - q) * k), h);
        s = Math.max(s, at);
      });
      goon.place(manAt.x, manAt.z);
      goon.faceTowards(bk.x, bk.z);
      await d.say('daaku', man.face, 'ruk');
      // Srinivas down off it; the boy stays on
      const h = way.heading(STOP_AT), lx = Math.cos(h), lz = -Math.sin(h);
      bk.off(stopAt.x, stopAt.z, h);
      const sx = stopAt.x + Math.sin(h) * 1.0 - lx * 0.6, sz = stopAt.z + Math.cos(h) * 1.0 - lz * 0.6;
      ramu.standAt(sx, sz, 0);
      ramu.faceTowards(goon.position.x, goon.position.z);
      goon.walkTo(sx + Math.sin(h) * 0.7, sz + Math.cos(h) * 0.7, 2.4);
      d.shot(d.front(ramu, { dist: 3.0, side: 1.6, up: 0.2, drop: 0.35, fov: 44 }), 0);
      await d.wait(0.5);
      // the sickle comes down: slow; Srinivas catches the arm and turns him round by the throat
      d.timeScale = 0.3;
      goon.gesture('punch', 'punch', 1.2);
      await d.wait(0.35);
      const hv = way.heading(STOP_AT);
      // the van: up behind them, stopped 16 m back, side on
      vanS = STOP_AT - 16; vanV = 0; vanHold = true; vanOn = true; van.visible = true;
      const vp = P(vanS, lane - 1.5);
      van.position.copy(vp);
      van.rotation.set(0, hv + 0.35, 0);
      // the man between him and the van, both facing it
      const toVan = Math.atan2(-(vp.x - sx), -(vp.z - sz));
      const fx = -Math.sin(toVan), fz = -Math.cos(toVan);
      goon.place(sx + fx * 0.36, sz + fz * 0.36, toVan);
      goon.walkTo(goon.position.x, goon.position.z);
      goon.hold('idle');
      ramu.sitAt(sx, ramu.position.y, sz, toVan, 'fight_idle');
      await d.tween(0.5, (k) => { grab = k; });
      d.timeScale = 1;
      d.shot({ pos: new THREE.Vector3(sx - fx * 2.6 + fz * 1.3, 1.75, sz - fz * 2.6 - fx * 1.3), look: new THREE.Vector3(sx + fx * 4, 1.2, sz + fz * 4), fov: 44 }, 0);
      await d.say('srinivas', null, 'shield');
      // the pistol out of the door: fired
      bomber.play('gun_point', 1, 0.2);
      aimFixed = true;
      gunUp = 1;
      // (on the van's door side: its left, ahead of it)
      const vh = van.rotation.y, vL = new THREE.Vector3(Math.cos(vh), 0, -Math.sin(vh)), vF = new THREE.Vector3(Math.sin(vh), 0, Math.cos(vh));
      d.shot({ pos: vp.clone().addScaledVector(vL, 4.2).addScaledVector(vF, 3.6).setY(1.9), look: bomber.root.getWorldPosition(new THREE.Vector3()).setY(1.5), fov: 38 }, 0);
      await d.wait(1.1);
      // the bullet, slow
      const muzzle = pistol.getWorldPosition(new THREE.Vector3()).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(pistol.getWorldQuaternion(qw)), 0.18);
      const chest = goon.position.clone().setY(1.3);
      const bullet = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c99a3a' }));
      const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.012, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }));
      world.add(bullet, trail);
      void playSfx('shot');
      d.timeScale = 0.06;
      const dir = chest.clone().sub(muzzle), len = dir.length();
      dir.normalize();
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      // a camera beside its way, three quarters along: it comes past, into the man held
      const camAt = muzzle.clone().addScaledVector(dir, len * 0.72).addScaledVector(side, 1.7).add(new THREE.Vector3(0, 0.35, 0));
      await d.tween(len / 240, (k) => {
        bullet.position.copy(muzzle).addScaledVector(dir, len * k);
        bullet.lookAt(chest);
        trail.position.copy(bullet.position);
        trail.lookAt(chest);
        trail.scale.set(1, 1, Math.min(2.5, len * k));
        d.shot({ pos: camAt, look: bullet.position, fov: 30 }, 0);
      });
      world.remove(bullet, trail);
      d.timeScale = 0.35;
      blood.spray(chest, dir, false);
      void playSfx('flesh');
      goon.gesture('hit2', 'hit2', 0.8);
      d.shot(d.front(ramu, { dist: 2.6, side: -1.1, up: 0.15, drop: 0.3, fov: 42 }), 0);
      await d.wait(0.5);
      // let go: he drops; the sickle is Srinivas's now
      ownSickle = true;
      held.holder(ramu.root);
      raise = 0;
      await d.tween(0.25, (k) => { grab = 1 - k; });
      goon.gesture('fall', 'fall', 99);
      d.timeScale = 1;
      ramu.standUp(sx, sz, 0);
      ramu.faceTowards(vp.x, vp.z);
      await d.wait(0.6);
      // the throw: the sickle over and over into the chest of the man in the door (slow)
      // side on to him (the side away from the scooter), the van beyond
      const perp = new THREE.Vector3(fz, 0, -fx);
      if (perp.dot(new THREE.Vector3(bk.x - sx, 0, bk.z - sz)) > 0) perp.negate();
      d.shot({ pos: new THREE.Vector3(sx + perp.x * 3.6 - fx * 1.6, 1.45, sz + perp.z * 3.6 - fz * 1.6), look: new THREE.Vector3(sx + fx * 3, 1.2, sz + fz * 3), fov: 46 }, 0);
      const tl = ramu.gesture('throw', 1.2) || 1;
      await d.wait(tl * 0.42);
      d.timeScale = 0.22;
      const spine = findBone(bomber.root, 'Spine2') ?? bomber.root;
      const from = sickle.getWorldPosition(new THREE.Vector3());
      held.holder(null);
      const to = spine.getWorldPosition(new THREE.Vector3());
      const flight = from.distanceTo(to) / 16;
      const axis = new THREE.Vector3().crossVectors(to.clone().sub(from).normalize(), UPV).normalize();
      const q0 = sickle.quaternion.clone();
      await d.tween(flight, (k) => {
        sickle.position.copy(world.worldToLocal(from.clone().lerp(to, k).add(new THREE.Vector3(0, Math.sin(Math.PI * k) * 0.5, 0))));
        sickle.quaternion.copy(q0).premultiply(new THREE.Quaternion().setFromAxisAngle(axis, -k * Math.PI * 2 * 3.25));
        const w = world.localToWorld(sickle.position.clone());
        d.shot({ pos: w.clone().addScaledVector(axis, 1.6).add(new THREE.Vector3(0, 0.3, 0)), look: w, fov: 36 }, 0);
      });
      // in his chest: it stays there, with him
      spine.attach(sickle);
      bomber.play('hit', 1, 0.05);
      gunUp = 0;
      pistol.visible = false;
      d.timeScale = 0.45;
      d.shot({ pos: to.clone().addScaledVector(axis, 2.2).add(new THREE.Vector3(0, 0.2, 0)), look: to, fov: 34 }, 0);
      await d.wait(0.6);
      d.timeScale = 1;
      // out of the door, onto the road
      const bw = bomber.root.getWorldPosition(new THREE.Vector3());
      world.attach(bomber.root);
      bomber.root.rotation.set(0, bomber.root.rotation.y, 0);
      bomber.play('fall2', 1, 0.1);
      const bx = bw.x + fz * 0.0 + Math.cos(hv) * 0.9, bz = bw.z - Math.sin(hv) * 0.9;
      await d.tween(0.5, (k) => { bomber.root.position.set(bw.x + (bx - bw.x) * k, Math.max(0, bw.y * (1 - k * k)), bw.z + (bz - bw.z) * k); });
      // the van off the road and into the field
      const v0 = van.position.clone(), r0 = van.rotation.y;
      const eye = new THREE.Vector3(sx - fx * 0.8 + perp.x * 1.2, 1.7, sz - fz * 0.8 + perp.z * 1.2);
      const out = new THREE.Vector3(-Math.cos(hv), 0, Math.sin(hv));               // its right, off the road
      if (lane - 1.5 > 0) out.negate();
      await d.tween(2.2, (k) => {
        const e = 1 - (1 - k) * (1 - k);
        van.position.copy(v0).addScaledVector(new THREE.Vector3(Math.sin(hv), 0, Math.cos(hv)), -14 * e).addScaledVector(out, 22 * e * e);
        van.rotation.y = r0 + 0.9 * e * Math.sign(out.dot(new THREE.Vector3(Math.cos(hv), 0, -Math.sin(hv))) || 1);
        d.shot({ pos: eye, look: van.position.clone().setY(1), fov: 42 }, 0);
      });
      vanOn = false;
      ramu.faceTowards(bk.x, bk.z);
      d.shot(d.front(ramu, { dist: 2.4, side: 0.9, drop: 0.25, fov: 40 }), 0);
      await d.say('srinivas', null, 'chalo');
    });
    d.timeScale = 1;
    d.frame.delete(pose);
    kidStay = false;
    if (grab > 0) grab = 0;
    // (skipped: everything where the scene leaves it)
    vanOn = false; vanHold = true; bombFrom = Infinity;
    goon.gesture('fall', 'fall', 999);
  }
}

