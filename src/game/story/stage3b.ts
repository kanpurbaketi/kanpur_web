import * as THREE from 'three';
import type { Ramu } from '../../player/ramu';
import { Rider, type RidePose } from '../../player/rider';
import type { AtalGhat } from '../../world/atalGhat';
import type { KohnaThana } from '../../world/kohnaThana';
import type { Barrage } from '../../world/barrage';
import type { MapData } from '../../world/types';
import { DAAKU_RIG, Daakus } from '../daakus';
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
import { Bandage } from '../../world/bandage';
import type { StoryBike, StoryHooks } from './stage1';

/*
 Stage 3, mission 2 (plans/14-stage3-srinivas.md, beats 7-7.2): to the police, the boy behind him on his scooter.
   the van goes  the masked men back in the Eeco, which drives off the barrage's south end; "Chalo beta, thane chalte hain"
   get on        his old scooter at the ghat's parking: E to get on; the boy climbs on behind (the pillion seat: the rider's
                 IK, rider.ts `scooter_pillion`: his hands at Srinivas's waist)
   the ride      out of the gate, right onto the Ring Road, north round to the barrage, over it and on up the road. The
                 Eeco comes after them from behind once they are on the road (it keeps 20-35 m back along the way: the
                 roads' shortest path, roadPath.ts)
*/

/** the van keeps about this far behind the scooter (m) */
const VAN_GAP = 28;
/** the van's places across the road (m to the left of the way's middle): its own lane, the other, further out */
const LANES = [1.8, -1.8, -5.2];
/** the bombs start once they are this far along the way (on the open road) */
const S_BOMBS_FROM = 130;
/**
 The barriers (the user's map, 2026-12-09): 1, cars across the road just off the barrage's north end (the U-turn);
 2, cars across the Ring Road where the barrage comes down at its south end (the way into town shut: down the ghat road
 it is); 3, cars across the ghat road this far from that junction, the planks in front (the jump). Gundas at each shoot
 at him. The sickle man stands half way back over the barrage (a little past the middle).
*/
const BARRIER_PAST = 10;
const B2_ALONG = 70;
const B3_BACK = 230;
const SICKLE_K = 0.55;
/** the scooter can take this many bombs bursting round it; the last wrecks it (the mission failed) */
const WRECK_HITS = 3;
/** the gundas at the barriers: how far they see and shoot (m); their shot's damage scaled by this (he is on the move) */
const GUNDA_SIGHT = 62, GUNDA_RANGE = 55, GUNDA_DMG = 0.6;
/** the planks: how long, how high their top end, how wide (m); the cars this far on from their top end */
const RAMP_L = 3.4, RAMP_H = 0.95, RAMP_W = 1.3, RAMP_CARS = 6.5;
/** the jump: where it comes down (m on from the planks' top), how high over the road at the top of it (m) */
const JUMP_TO = 17, JUMP_UP = 2.6;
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
  thana: KohnaThana | null;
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
  const S_BARRAGE = sAt(L.barrage_south), S_NORTH = sAt(L.barrage_north);
  // the cars across the road: just off the barrage's north end
  const S_BARRIER = Math.min(sAt(L.barrier), S_NORTH + BARRIER_PAST);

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
  // he keeps with Srinivas, in his footsteps (where Srinivas walked there is a way: no wall, no railing between), running
  // to catch up; to the pillion once Srinivas is at the scooter. Nothing solid lets him through (person.ts `solid`)
  let escortT = 0, escortOff = false;
  const trail: [number, number][] = [];
  const escort = (dt: number) => {
    if (kidOn || escortOff) return;
    const rp = ramu.position, last = trail[trail.length - 1];
    if (!bike.on && (!last || Math.hypot(rp.x - last[0], rp.z - last[1]) > 0.6)) { trail.push([rp.x, rp.z]); if (trail.length > 400) trail.shift(); }
    if ((escortT -= dt) > 0) return;
    escortT = 0.15;
    const kp = kid.position;
    // the footsteps he has reached are done with
    while (trail.length && Math.hypot(trail[0][0] - kp.x, trail[0][1] - kp.z) < 0.55) trail.shift();
    const atBike = bike.on || Math.hypot(rp.x - bike.x, rp.z - bike.z) < 4;
    const behind = trail.length * 0.6;
    if (atBike && trail.length <= 2) {
      const [tx, tz] = sideSpot(), dk = Math.hypot(tx - kp.x, tz - kp.z);
      if (dk < 0.5) { kid.faceTowards(bike.x, bike.z); return; }
      kid.walkTo(tx, tz, dk > 4 ? 3.4 : 1.5);
      return;
    }
    // a step or two behind him: there he stops
    if (!atBike && behind < 1.5) { if (kid.walking) kid.walkTo(kp.x, kp.z); return; }
    if (trail.length) kid.walkTo(trail[0][0], trail[0][1], behind > 4.5 ? 3.6 : 1.6);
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
  let way = route, s = 0, vanS = -1, vanV = 0, vanOn = false, vanHold = false, vanTurn = 0, vanGone = false;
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
      if (s < 70 || !kidOn || vanGone) return;            // (gone: off the road for good, after the sickle man)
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
  if (solid) kid.solid = solid;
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
      // the scooter takes it: the third wrecks it (it goes up; the leg again from its last check)
      if (d.cutting || !kidOn) return;
      if (!wrecked && ++hits >= WRECK_HITS) {
        wrecked = true;
        bombs.blast(bike.x, bike.z, 1.8);
        void playSfx('blast', 1);
        hooks.hurt?.(30);
      } else if (!wrecked) hooks.note(`m.s3.hit${hits}`);
    }
  };
  let hits = 0, wrecked = false, ceasefire = false;

  // ---- the gundas at the barriers: they keep their places and shoot at him as he comes and goes (not in a scene, not
  // before the boy is on behind him); their shots a streak and a bang
  const gangs: Daakus[] = [];
  const tracerMat = new THREE.LineBasicMaterial({ color: '#ffe0a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const tracers: { l: THREE.Line; t: number }[] = [];
  const gundas = async (spots: { p: THREE.Vector3; face: THREE.Vector3 }[]): Promise<Daakus> => {
    const g = await Daakus.placed(solid!, ramu, spots.map(({ p, face }) => ({ x: p.x, z: p.z, heading: Math.atan2(-(face.x - p.x), -(face.z - p.z)), stay: true })));
    g.sightRange = GUNDA_SIGHT; g.shootRange = GUNDA_RANGE;
    g.onHurt = (dmg) => hooks.hurt?.(Math.max(1, Math.round(dmg * GUNDA_DMG)));
    g.onShot = (muzzle, end, loud) => {
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([muzzle, end]), tracerMat.clone());
      l.frustumCulled = false;
      world.add(l);
      tracers.push({ l, t: 0.09 });
      void playSfx('shot', Math.max(0.2, loud));
    };
    world.add(g.group);
    gangs.push(g);
    return g;
  };
  d.frame.add((dt) => {
    for (const g of gangs) { g.holdFire = d.cutting || !kidOn || ceasefire; g.update(dt); }
    for (let i = tracers.length - 1; i >= 0; i--) {
      const t = tracers[i];
      t.t -= dt;
      (t.l.material as THREE.LineBasicMaterial).opacity = Math.max(0, t.t / 0.09);
      if (t.t <= 0) { world.remove(t.l); t.l.geometry.dispose(); (t.l.material as THREE.Material).dispose(); tracers.splice(i, 1); }
    }
  });
  /** cars pulled across the road at (x, z), the road's heading h there: `cars` [model, across (+ the road's left), along, paint];
   *  walls round each, and the verges walled from `verge[0]` to `verge[1]` m out either side (a low bund, out of sight) */
  const carsAcross = async (x: number, z: number, h: number, cars: [string, number, number, string][], verge: [number, number]) => {
    const fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
    const loads = await Promise.all(cars.map(([m]) => gltfLoader().loadAsync(`models/${m}.glb`).catch(() => gltfLoader().loadAsync('models/maruti.glb'))));
    loads.forEach((g, i) => {
      const [, a, b, paint] = cars[i], car = g.scene;
      car.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat.name === 'paint') { m.material = mat.clone(); (m.material as THREE.MeshStandardMaterial).color.set(paint); }
      });
      const ch = h + Math.PI / 2 + (i % 2 ? Math.PI : 0) + (Math.random() - 0.5) * 0.25;
      car.position.set(x + lx * a + fx * b, 0.02, z + lz * a + fz * b);
      car.rotation.y = ch;
      world.add(car);
      const box = new THREE.Box3().setFromObject(car.clone().rotateY(-ch));
      const hl = (box.max.z - box.min.z) / 2, hw = (box.max.x - box.min.x) / 2;
      const ax = Math.sin(ch), az = Math.cos(ch), wx = Math.cos(ch), wz = -Math.sin(ch);
      solid?.addWall([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => [car.position.x + ax * hl * u + wx * hw * v, car.position.z + az * hl * u + wz * hw * v] as [number, number]), 1.5, false);
    });
    for (const side of [-1, 1]) {
      const a0 = side * verge[0], a1 = side * verge[1];
      if (verge[1] > verge[0]) solid?.addWall([[a0, -0.6], [a1, -0.6], [a1, 0.6], [a0, 0.6]].map(([a, b]) => [x + lx * a + fx * b, z + lz * a + fz * b] as [number, number]), 1.5, false);
    }
  };

  if (import.meta.env.DEV) (window as unknown as { __ride: unknown }).__ride = { bike, route, kid, van, bombs, bomber, thana: c.thana, get back() { return way; }, get way() { return way; }, get s() { return s; }, get vanS() { return vanS; }, get kidOn() { return kidOn; }, S_BARRAGE, S_NORTH, S_BARRIER };

  /**
   * One leg of the chase: its waypoints along `way` (s: how far along it each is done), again from the last of `checks`
   * passed if he is knocked out (the scooter on the road there, the boy on behind, the van 45 m back)
   */
  const leg = async (steps: { at: number | (() => [number, number]); hint: string; done?: () => boolean; to?: number }[], checks: number[]): Promise<void> => {
    for (;;) {
      let failed = false;
      const fail = () => (failed ||= !!hooks.knockedOut?.() || wrecked);
      await d.mission(2, 'm.s3.ride', steps.map((st) => ({
        at: typeof st.at === 'number' ? way.point(st.at, [0, 0]) : st.at,
        hint: st.hint,
        done: () => fail() || (kidOn && (st.done ? st.done() : s >= (st.to ?? 0))),
      })));
      if (!failed) return;
      hooks.note(wrecked ? 'fail.s3.wrecked' : 'fail.s3.bombs');
      if (wrecked) { bike.off(); await d.wait(1.6); await d.fade(1, 0.5); }
      await d.until(() => !hooks.knockedOut?.());
      await d.wait(0.3);
      hits = 0; wrecked = false;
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
      void d.fade(0, 0.5);
    }
  };

  // ---- barrier 1: cars pulled across the road, nose to tail, and no way round them (the fields either side walled); two
  // gundas behind them
  {
    const [bx, bz] = route.point(S_BARRIER), bh = route.heading(S_BARRIER);
    hooks.keepTrafficOff?.(bx, bz, 110);
    await carsAcross(bx, bz, bh, [['bolero', -6.0, 0.6, '#3b3f44'], ['swift', -2.0, -0.4, '#8c1d1d'], ['ambassador', 2.0, 0.5, '#e9e6dc'], ['maruti', 5.9, -0.3, '#2c4a6b']], [7.6, 34]);
    const P = (side: number, along: number) => { const [x, z] = route.point(S_BARRIER + along); const h = route.heading(S_BARRIER + along); return new THREE.Vector3(x + Math.cos(h) * side, 0, z - Math.sin(h) * side); };
    const face = P(0, -40);
    await gundas([{ p: P(-3.5, 3.2), face }, { p: P(3.0, 3.6), face }]);
  }

  // ---- barrier 2: where the barrage comes down at its south end, cars across the Ring Road on into town (and three
  // gundas in front of them): back this way, it is down the ghat road
  {
    const [jx, jz] = L.barrage_south;
    const ring = map.roads.filter((r) => r.name === 'Ring Road' && r.pts.some(([x, z]) => Math.hypot(x - jx, z - jz) < 60));
    // the Ring Road's way out of the junction into town: from its point nearest the junction, the furthest from the barrage
    let best: [number, number] | null = null, bestD = -1;
    for (const r of ring) for (const [x, z] of r.pts) {
      const dj = Math.hypot(x - jx, z - jz);
      if (dj > 30 && dj < 90 && route.project(x, z) > 0 && Math.abs(route.side(x, z, route.project(x, z))) > 14 && dj > bestD) { best = [x, z]; bestD = dj; }
    }
    if (best) {
      const ux = (best[0] - jx) / bestD, uz = (best[1] - jz) / bestD;
      const cx = jx + ux * B2_ALONG, cz = jz + uz * B2_ALONG, h = Math.atan2(ux, uz);
      hooks.keepTrafficOff?.(cx, cz, 60);
      await carsAcross(cx, cz, h, [['ambassador', -3.6, 0.2, '#e3e0d4'], ['bolero', 1.4, -0.3, '#30343a'], ['swift', 5.6, 0.4, '#a3a7ad'], ['maruti', 10.6, 0.1, '#6b2a2a'], ['bolero', 14.6, -0.4, '#d8d6cc']], [8.2, 26]);
      const lx = Math.cos(h), lz = -Math.sin(h);
      const at = (side: number, back: number) => new THREE.Vector3(cx + lx * side - ux * back, 0, cz + lz * side - uz * back);
      const face = new THREE.Vector3(jx, 0, jz);
      await gundas([{ p: at(-2.8, 3.4), face }, { p: at(1.0, 3.8), face }, { p: at(4.4, 3.2), face }]);
      if (import.meta.env.DEV) (window as unknown as { __b2: unknown }).__b2 = [cx, cz, h];
    }
  }

  // ---- 1: to the barrier
  if (from <= 3) {
    await leg([
      { at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => bike.on && kidW >= 1 },
      { at: S_BARRAGE, hint: 'm.s3.ride.h2', to: S_BARRAGE - 15 },
      { at: S_BARRIER - 20, hint: 'm.s3.ride.h3', to: S_BARRIER - 40 },
    ], [0, S_BARRAGE - 40]);
  }

  // ---- 2: cars across the road; the van comes up behind them. Round, past it, and back the other way
  const STOP = S_BARRIER - 14;
  // the way back: from the cars, over the barrage, down the ghat road to barrier 3 (and on a little past it)
  const B3: [number, number] = route.point(Math.max(60, S_BARRAGE - B3_BACK));
  const backFound = RoadPath.find(map.roads, [route.point(STOP), L.barrage_north, L.barrage_south, route.point(Math.max(10, S_BARRAGE - B3_BACK - 80))]);
  if (!backFound) throw new Error('stage 3: no road back down the ghat road');
  const back: RoadPath = backFound;
  const BACK_N = back.project(L.barrage_north[0], L.barrage_north[1]), BACK_S = back.project(L.barrage_south[0], L.barrage_south[1]);
  const BACK_SICKLE = BACK_N + (BACK_S - BACK_N) * SICKLE_K;
  const S_RAMP = back.project(B3[0], B3[1]) - RAMP_CARS;
  if (import.meta.env.DEV) Object.assign((window as unknown as { __ride: object }).__ride, { backPath: back, B3, BACK_SICKLE, S_RAMP });
  /** (test starts) on the scooter on the way back, `at` m along it, the boy behind, the van gone */
  const startBack = async (at: number) => {
    way = back;
    const [x, z] = back.point(at), h = back.heading(at);
    bike.put(x, z, h);
    ramu.standAt(x - Math.cos(h) * 1.0, z + Math.sin(h) * 1.0, 0);
    kidOn = true; kidW = 1; mountFrom = sideSpot();
    s = at; vanOn = false; van.visible = false; vanHold = true; vanGone = true;
    bombFrom = Infinity;
    await d.mission(2, 'm.s3.ride', [{ at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => bike.on && kidW >= 1 }]);
  };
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
  } else if (from === 5) {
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
  if (from <= 5) {
    await sickleMan();
    hooks.step(3);
  }

  // ---- 4: cars across the road again, planks against a pile of bricks in front of them: over them, flying
  if (from === 6) await startBack(S_RAMP - 160);
  if (from <= 6) await rampJump();

  // ---- over barrier 3: the mission ends (they are away). A cut: Thana Kohna, the boy left with the police (the reward, the bandage)
  ceasefire = true;
  if (from <= 6) await hooks.passed?.('m.s3.ride.away');
  if (from === 7) await startBack(back.length - 40);
  await atThana();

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
      // the van off the road (on the barrage: into its railing)
      const v0 = van.position.clone(), r0 = van.rotation.y;
      const eye = new THREE.Vector3(sx - fx * 0.8 + perp.x * 1.2, 1.7, sz - fz * 0.8 + perp.z * 1.2);
      const out = new THREE.Vector3(-Math.cos(hv), 0, Math.sin(hv));               // its right, off the road
      if (lane - 1.5 > 0) out.negate();
      await d.tween(2.2, (k) => {
        const e = 1 - (1 - k) * (1 - k);
        van.position.copy(v0).addScaledVector(new THREE.Vector3(Math.sin(hv), 0, Math.cos(hv)), -14 * e).addScaledVector(out, 9 * e * e);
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
    vanOn = false; vanHold = true; vanGone = true; bombFrom = Infinity;
    goon.gesture('fall', 'fall', 999);
  }

  /**
   * Beat 7.8: the second barrier. Short of the thana the road is shut again: three cars across it, two of the masked men
   * behind them with pistols, and in front, by the road's left, planks against a pile of bricks (a house going up). Fast
   * up the planks: the scooter flies over the cars (slow motion, the men looking up as it goes over them) and comes down
   * the far side. Too slow, or not on the planks: nothing (the cars stop him); back up and go again.
   */
  async function rampJump(): Promise<void> {
    const bk = bike!;
    const top = S_RAMP, foot = S_RAMP - RAMP_L, carsAt = S_RAMP + RAMP_CARS;
    const h = back.heading(top), fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
    const RAMP_SIDE = 1.5;                                   // the planks' middle: in the left lane (+ is the way's left)
    const at = (k: number, side = 0): THREE.Vector3 => { const [x, z] = back.point(k); return new THREE.Vector3(x + lx * side, 0, z + lz * side); };
    hooks.keepTrafficOff?.(at(top).x, at(top).z, 90);
    // ---- the planks on the bricks
    {
      const g = new THREE.Group();
      const f = at(foot, RAMP_SIDE);
      g.position.set(f.x, 0, f.z);
      g.rotation.y = h;
      const pitch = Math.atan2(RAMP_H, RAMP_L), len = Math.hypot(RAMP_L, RAMP_H);
      const wood = new THREE.MeshStandardMaterial({ color: '#8a6a48', roughness: 0.95 });
      for (const dx of [-0.42, 0, 0.42]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, len + 0.3), wood);
        p.position.set(dx + (Math.random() - 0.5) * 0.03, RAMP_H / 2 + 0.03, RAMP_L / 2);
        p.rotation.x = -pitch;
        p.castShadow = p.receiveShadow = true;
        g.add(p);
      }
      const brick = new THREE.MeshStandardMaterial({ color: '#9b4c33', roughness: 0.9 });
      for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.23, RAMP_H / 4 - 0.01, 0.6 + (i % 2) * 0.1), brick);
        b.position.set(-0.6 + i * 0.24 + (row % 2) * 0.05, row * RAMP_H / 4 + RAMP_H / 8, RAMP_L + 0.25);
        b.castShadow = true;
        g.add(b);
      }
      // more of the pile beside it, loose
      for (let i = 0; i < 14; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.075, 0.11), brick);
        b.position.set(1.0 + Math.random() * 1.2, 0.04 + Math.floor(i / 6) * 0.075, RAMP_L - 0.5 + Math.random() * 1.4);
        b.rotation.y = Math.random() * 0.4;
        g.add(b);
      }
      world.add(g);
    }
    // ---- the cars across the road, the verges walled; two gundas behind them
    {
      const c0 = at(carsAt, 0);
      await carsAcross(c0.x, c0.z, h, [['ambassador', -5.2, 0.3, '#e7e4da'], ['swift', -1.0, -0.2, '#5a5f66'], ['bolero', 3.6, 0.4, '#262a2e']], [7.6, 30]);
      const face = at(foot - 30, 0);
      await gundas([{ p: at(carsAt + 2.6, 1.8), face }, { p: at(carsAt + 2.6, -3.0), face }]);
    }

    // ---- riding up: the road shut again (a look at it from the scooter), then the jump when he takes the planks fast
    await leg([{ at: top - 140, hint: 'm.s3.ride.h7', to: top - 140 }], [top - 300]);
    await d.scene(async () => {
      const [x0, z0] = [bk.x, bk.z], h0 = bk.heading, s0 = s;
      d.shot({ pos: new THREE.Vector3(x0 - fx * 3.5 + lx * 1.2, 2.0, z0 - fz * 3.5 + lz * 1.2), look: at(carsAt, 0).setY(1.0), fov: 30 }, 0);
      await d.tween(1.2, (k) => {
        const a = s0 + 12 * (1 - (1 - k) * (1 - k));
        const [x, z] = back.point(a);
        bk.put(x, z, back.heading(a));
        s = Math.max(s, a);
      });
      void x0; void z0; void h0;
      await d.say('srinivas', null, 'phir');
      d.shot({ pos: at(foot - 4, RAMP_SIDE + 2.6).setY(1.0), look: at(top, RAMP_SIDE).setY(0.6), fov: 38 }, 0);
      await d.say('kid', kid.face, 'takhte');
      d.shot(d.front(ramu, { dist: 2.6, side: 0.8, drop: 0.2, fov: 42 }), 0);
      await d.say('srinivas', null, 'udna');
    });

    // the planks: on them, going fast enough, straight at the cars
    let jumped = false, slowT = 0;
    const watch = (dt: number) => {
      if (jumped || !bk.on || !kidOn) return;
      const a = back.project(bk.x, bk.z, top, 30), side = back.side(bk.x, bk.z, a);
      if (a < foot - 0.3 || a > top + 0.5 || Math.abs(side - RAMP_SIDE) > RAMP_W / 2 + 0.35) return;
      if (Math.cos(bk.heading - h) < 0.9) return;
      if (bk.speed > 7.5) { jumped = true; return; }
      if ((slowT -= dt) <= 0) { slowT = 4; hooks.note('m.s3.ride.slow'); }
    };
    d.frame.add(watch);
    await leg([{ at: () => [at(foot, RAMP_SIDE).x, at(foot, RAMP_SIDE).z], hint: 'm.s3.ride.h8', done: () => jumped }], [top - 140]);
    d.frame.delete(watch);

    // ---- the jump (slow motion): up the planks' last of it, over the cars, down the far side
    const v = Math.max(9, Math.min(16, Math.abs(bk.speed)));
    const land = top + JUMP_TO, pitch = Math.atan2(RAMP_H, RAMP_L);
    const flyAt = (k: number) => {
      const a = top + (land - top) * k;
      const lift = RAMP_H * (1 - k) + 4 * JUMP_UP * k * (1 - k);
      const [x, z] = back.point(a);
      bk.put(x + lx * RAMP_SIDE, z + lz * RAMP_SIDE, h);
      bk.air?.(lift, pitch * (1 - k) - 0.22 * k * k);
      s = Math.max(s, a);
    };
    await d.scene(async () => {
      const a0 = Math.max(foot, back.project(bk.x, bk.z, top, 30));
      const side = at((top + land) / 2, RAMP_SIDE - 15).setY(2.4);
      d.shot({ pos: side, look: at((top + land) / 2, RAMP_SIDE).setY(2.0), fov: 50 }, 0);
      // up the rest of the planks
      await d.tween(Math.max(0.05, (top - a0) / v), (k) => {
        const a = a0 + (top - a0) * k, [x, z] = back.point(a);
        bk.put(x + lx * RAMP_SIDE, z + lz * RAMP_SIDE, h);
        bk.air?.(RAMP_H * (a - foot) / RAMP_L, pitch);
      });
      d.timeScale = 0.28;
      await d.tween((land - top) / v * 0.55, (k) => flyAt(k * 0.55));
      // over the cars: from under them, the men looking up as it goes over
      d.shot({ pos: at(carsAt + 3.5, RAMP_SIDE - 3.2).setY(0.9), look: at(carsAt, RAMP_SIDE).setY(3.0), fov: 62 }, 0);
      await d.tween((land - top) / v * 0.45, (k) => flyAt(0.55 + k * 0.45));
      d.timeScale = 1;
      // down: a bump, a wobble, braking
      bk.air?.(0, -0.06);
      void playSfx('thud', 0.9);
      // (on them where they stop: ahead of it, to the right, looking back at them coming to it)
      d.shot({ pos: at(land + 15, -3.2).setY(1.5), look: at(land + 8, 0.4).setY(1.0), fov: 40 }, 0);
      await d.tween(1.0, (k) => {
        const a = land + 9 * (1 - (1 - k) * (1 - k)), [x, z] = back.point(a);
        bk.put(x + lx * RAMP_SIDE * (1 - k), z + lz * RAMP_SIDE * (1 - k), back.heading(a));
        bk.air?.(Math.max(0, Math.sin(k * Math.PI * 2) * 0.06 * (1 - k)), -0.06 * (1 - k));
        s = Math.max(s, a);
      });
      await d.say('kid', kid.face, 'udd');
      await d.say('srinivas', null, 'bas');
    });
    // (skipped: down on the far side, stopped)
    d.timeScale = 1;
    bk.air?.(0, 0);
    if (s < land) { const [x, z] = back.point(land + 9); bk.put(x, z, back.heading(land + 9)); s = land + 9; }
    hooks.step(4);
  }

  /**
   * Beats 7.9-7.12: Thana Kohna. Up to the gate; Srinivas and the boy go in to the duty desk on the verandah, the
   * constable there hears it, takes the boy; the reward (Rs 5,000) and a bandage for Srinivas. Mission passed.
   */
  async function atThana(): Promise<void> {
    const bk = bike!;
    const th = c.thana;
    if (!th) { hooks.step(5); hooks.note('m.s3.ride.passed'); hooks.heal?.(); return; }
    const gateXZ = th.spots.gate;
    hooks.keepTrafficOff?.(gateXZ[0], gateXZ[1], 70);
    // (the cut: to black; the scooter on the road up to the thana's gate, a little short of it; back from black)
    for (const g of gangs) g.group.visible = false;
    vanOn = false; van.visible = false; vanHold = true; vanGone = true; bombFrom = Infinity; bombs.clear();
    await d.fade(1, 0.7);
    const up = RoadPath.find(map.roads, [B3, [th.spots.stop[0], th.spots.stop[1]]]);
    const upTo = up ? up.project(th.spots.stop[0], th.spots.stop[1]) : 0, upFrom = Math.max(0, upTo - 32);
    {
      const [x, z] = up ? up.point(upFrom) : [th.spots.stop[0] + 30, th.spots.stop[1]];
      const hh = up ? up.heading(upFrom) : 0;
      bk.put(x, z, hh);
      if (!bk.on) ramu.standAt(x - Math.cos(hh), z + Math.sin(hh), 0);
      kidOn = true; kidW = 1;
    }
    const [cop] = await makeActors('security', 1, false, ['police_khaki']);       // the guard's body in khaki
    world.add(cop.root);
    const constable = new Person(cop, 0, 0, 0, 0);
    const [cx, cz, cf] = th.spots.constable;
    constable.place(cx, cz);
    constable.facing = cf;
    constable.idle();
    d.frame.add((dt) => constable.update(dt));
    const P = (p: [number, number]) => new THREE.Vector3(p[0], 0, p[1]);
    escortOff = true;                                      // (the boy goes where the scene sends him now)
    // the constable's bandage on his forearm (shown as it is given)
    const band = new Bandage(ramu.root);
    band.mesh.visible = false;
    world.add(band.mesh);
    d.frame.add(() => band.update(world));
    await d.scene(async () => {
      // he pulls up at the gate
      const [sx, sz, sf] = th.spots.stop;
      const hh = Math.cos(bk.heading - sf) >= 0 ? sf : sf + Math.PI;
      d.shot({ pos: P(th.at(-9, 3.4)).setY(1.6), look: P(th.at(0, 7)).setY(2.6), fov: 44 }, 0);
      void d.fade(0, 0.8);
      // up the road (slowing), then in to the stop
      if (up) await d.tween(3.2, (k) => { const a = upFrom + (upTo - 6 - upFrom) * (1 - (1 - k) * (1 - k)), [x, z] = up.point(a); bk.put(x, z, up.heading(a)); });
      const x0 = bk.x, z0 = bk.z, h0 = bk.heading;
      await d.tween(1.3, (k) => {
        const e = 1 - (1 - k) * (1 - k);
        bk.put(x0 + (sx - x0) * e, z0 + (sz - z0) * e, h0 + Math.atan2(Math.sin(hh - h0), Math.cos(hh - h0)) * e);
      });
      // off, the boy too
      const [ox, oz] = bk.off() ?? [bk.x + Math.cos(bk.heading) * 1.0, bk.z - Math.sin(bk.heading) * 1.0];
      ramu.standAt(ox, oz, 0);
      kidStay = false; kidOn = false;
      kid.actor.root.quaternion.identity();
      const [kx, kz] = sideSpot();
      kid.place(kx, kz);
      kid.position.y = 0;
      kid.idle();
      await d.wait(0.4);
      // in through the gate to the desk: Srinivas ahead, the boy beside him
      const [vx, vz] = th.spots.visitor, gate = th.spots.gate, inside = th.spots.inside;
      const path: [number, number][] = [[ox, oz], gate, inside, [vx, vz]];
      void inside;
      d.shot({ pos: P(th.at(3.5, 13)).setY(2.0), look: P(gate).setY(1.2), fov: 48 }, 0);
      const kidPath = path.map(([x, z]) => [x + 0.7, z + 0.4] as [number, number]);
      kid.walkTo(kidPath[1][0], kidPath[1][1], 1.3);
      const walkTo = async (ax: number, az: number, bx: number, bz: number) => {
        const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bx - ax), -(bz - az));
        await d.tween(len / 1.35, (k) => ramu.sitAt(ax + (bx - ax) * k, 0, az + (bz - az) * k, ry, 'walk'));
      };
      await walkTo(ox, oz, gate[0], gate[1]);
      // (a cut: the two of them most of the way across the yard, coming up to the verandah)
      const [nx, nz] = th.at(-3.2, 17.5);
      d.shot({ pos: P(th.at(-8.5, 20.5)).setY(1.8), look: P(th.at(-3.6, 19)).setY(1.1), fov: 46 }, 0);
      kid.place(nx + 0.8, nz + 0.2);
      kid.walkTo(kidPath[3][0], kidPath[3][1], 1.25);
      await walkTo(nx, nz, vx, vz);
      ramu.standUp(vx, vz, 0);
      ramu.faceTowards(cx, cz);
      await d.until(() => !kid.walking);
      kid.faceTowards(cx, cz);
      constable.faceTowards(vx, vz);
      d.shot(d.front(ramu, { dist: 2.4, side: 0.9, drop: 0.25, fov: 40 }), 0);
      await d.say('srinivas', null, 'thana_hi');
      d.shot(d.front(constable, { dist: 2.4, side: -0.8, drop: 0.25, fov: 40 }), 0);
      await d.say('constable', constable.face, 'constable_1');
      await d.say('constable', constable.face, 'constable_2');
      band.mesh.visible = true;
      kid.faceTowards(ramu.position.x, ramu.position.z);
      ramu.faceTowards(kid.position.x, kid.position.z);
      // (from the yard, low: the two of them, the boy looking up at him)
      const mid = new THREE.Vector3((kid.position.x + ramu.position.x) / 2, 0, (kid.position.z + ramu.position.z) / 2);
      d.shot({ pos: P(th.at(-1.4, 18.6)).setY(1.15), look: mid.setY(1.15), fov: 40 }, 0);
      await d.say('kid', kid.face, 'kid_bye');
      d.shot(d.front(ramu, { dist: 2.2, side: -0.8, drop: 0.25, fov: 40 }), 0);
      await d.say('srinivas', null, 'srini_bye');
    });
    // (skipped: at the desk)
    const [vx, vz] = th.spots.visitor;
    if (Math.hypot(ramu.position.x - vx, ramu.position.z - vz) > 1) { ramu.standUp(vx, vz, 0); ramu.faceTowards(cx, cz); }
    if (kidOn) { kidOn = false; kid.actor.root.quaternion.identity(); }
    const [kx, kz] = th.at(-3.2, 21.0);
    kid.place(kx, kz);
    kid.position.y = 0;
    kid.faceTowards(cx, cz);
    kid.idle();
    band.mesh.visible = true;
    hooks.step(5);
    hooks.heal?.();
    hooks.note('m.s3.ride.passed');
    // on to mission 3: home, in Harsh Nagar (the page goes there)
    await d.wait(3.5);
    await d.fade(1, 1.0);
    hooks.nextPart?.();
  }
}
