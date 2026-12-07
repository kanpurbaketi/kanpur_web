import * as THREE from 'three';
import type { Ramu } from '../../player/ramu';
import { Rider, type RidePose } from '../../player/rider';
import type { AtalGhat } from '../../world/atalGhat';
import type { Barrage } from '../../world/barrage';
import type { MapData } from '../../world/types';
import type { Person } from '../../world/person';
import type { Daakus } from '../daakus';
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

export interface RideCast {
  ghat: AtalGhat; barrage: Barrage; map: MapData;
  kid: Person; van: THREE.Object3D; men: Daakus; menVisible(v: boolean): void;
}


export async function ride(d: Director, ramu: Ramu, c: RideCast, hooks: StoryHooks, from: number): Promise<void> {
  const { ghat, barrage, kid, van, map } = c;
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
    vanS += vanV * dt;
    if (vanS > s - 10) { vanS = s - 10; vanV = Math.min(vanV, speed); }      // never past them
    route.point(vanS, vp);
    route.point(vanS + 4, vq);
    const h = Math.atan2(vq[0] - vp[0], vq[1] - vp[1]);
    const lx = Math.cos(h), lz = -Math.sin(h);
    van.position.set(vp[0] + lx * 1.8, 0, vp[1] + lz * 1.8);            // its own side of the road (the left)
    van.rotation.set(0, h, 0);
  };
  d.frame.add(follow);

  if (import.meta.env.DEV) (window as unknown as { __ride: unknown }).__ride = { bike, route, kid, van, get s() { return s; }, get vanS() { return vanS; }, get kidOn() { return kidOn; }, S_BARRAGE, S_NORTH, S_BARRIER };

  const P = (k: number): [number, number] => route.point(k, [0, 0]);
  await d.mission(2, 'm.s3.ride', [
    { at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => bike.on && kidOn && kidW >= 1 },
    { at: P(S_BARRAGE), hint: 'm.s3.ride.h2', done: () => kidOn && s >= S_BARRAGE - 15 },
    { at: P(S_NORTH), hint: 'm.s3.ride.h3', done: () => kidOn && s >= S_NORTH - 15 },
    { at: P(S_BARRIER - 40), hint: 'm.s3.ride.h4', done: () => kidOn && s >= S_BARRIER - 60 },
  ]);
  hooks.step(3);
}
