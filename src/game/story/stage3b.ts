import * as THREE from 'three';
import type { Ramu } from '../../player/ramu';
import { Rider, type RidePose } from '../../player/rider';
import type { AtalGhat } from '../../world/atalGhat';
import type { KohnaThana } from '../../world/kohnaThana';
import type { Barrage } from '../../world/barrage';
import type { MapData } from '../../world/types';
import { DAAKU_RIG, Daakus } from '../daakus';
import { makeActors, type Actor } from '../../world/actors';
import { Bombs, FUSE } from '../../world/bombs';
import type { Director } from './director';
import { RoadPath } from './roadPath';
import { gltfLoader } from '../../world/gltf';
import { Person } from '../../world/person';
import { HandProp, findBone } from '../../world/handProp';
import { ClipGuard } from '../hostages';
import { gunInFist } from '../../player/gun';
import { Blood } from '../../world/blood';
import { Splashes } from '../../world/splash';
import { LEVEL } from '../../world/ganga';
import { playSfx } from './sfx';
import { Bandage } from '../../world/bandage';
import { AimThrow } from './aimThrow';
import { isTouch } from '../../ui/mobile';
import type { StoryBike, StoryHooks } from './stage1';

/*
 Stage 3, mission 2 (plans/14-stage3-srinivas.md, beats 7-7.12, as the user changed them 2026-12-19): to the police, the
 boy behind him on his scooter.
   seen          the men on the barrage see the two of them leaving the ghat; into their vans: three Eecos, full of them
   get on        his old scooter at the ghat's parking: E; the boy climbs on behind. A bullet rings off the scooter's
                 shield; three vans are coming up the road behind them
   the ride      north up the ghat road to the barrage and over it. One van throws country bombs (a red ring where each
                 comes down; the scooter in a ring sets it off at once; three and the scooter is wrecked: the mission
                 again from its start); one comes up alongside and swerves into him; the third hangs back. On the
                 barrage the men at the far end shoot down it: each shot's line shows on the road for a moment
   the barrier   cars across the road at the far end: he turns. The third van has stopped half way back, and a man is
                 down from it in the road with a sickle
   the sickle    he does not get off: he catches the sickle arm and the man's throat as he passes and carries him along.
                 The van comes at them, a man shooting from its window: the man held takes the bullet. Then the player
                 aims the sickle at the van's driver and throws; the van swerves through the railing into the river
   the jump      the road shut again past the barrage: road works at the corner, a bank of earth: over the cars. Then
                 Kohna thana as before
*/

/** the vans' places across the road (m to the left of the way's middle) */
const LANES = [1.8, -1.8, -5.2];
/** how far behind the scooter each keeps (m): the bomber, the one that rams (between its runs), the third */
const GAP = [28, 19, 62];
/** the bombs start once they are this far along the way (on the open road) */
const S_BOMBS_FROM = 130;
/**
 The barriers (the user's map, 2026-12-09): 1, cars across the road just off the barrage's north end (the U-turn);
 2, cars across the Ring Road where the barrage comes down at its south end (the way into town shut: down the ghat road
 it is); 3, cars across the ghat road this far from that junction, the road works in front (the jump). Gundas at each
 shoot at him. The sickle man stands this much of the way back over the barrage.
*/
const BARRIER_PAST = 10;
const B2_ALONG = 70;
const B3_BACK = 230;
const SICKLE_K = 0.36;
/** the third van waits this far beyond the sickle man (m) */
const TAIL_BEYOND = 105;
/** the scooter can take this many bombs bursting round it; the last wrecks it (the mission again from its start) */
const WRECK_HITS = 3;
/** the gundas at the barriers: how far they see and shoot (m); their shot's damage scaled by this (he is on the move) */
const GUNDA_SIGHT = 62, GUNDA_RANGE = 55, GUNDA_DMG = 0.6;
/** the earth bank: how long, how high its top end, how wide (m); the cars this far on from its top end */
const RAMP_L = 3.4, RAMP_H = 0.95, RAMP_W = 1.3, RAMP_CARS = 6.5;
/** the jump: where it comes down (m on from the bank's top), how high over the road at the top of it (m) */
const JUMP_TO = 17, JUMP_UP = 2.6;
/** a bomb's flight (s) */
const FLIGHT = 0.9;
/** how far the bomber leans out of the sliding door (rad) */
const LEAN_OUT = 0.55;
/** his hips on the sliding door's sill (van frame: front +z, its left +x), and his feet from them (leant: the legs inside) */
const HIPS_AT = new THREE.Vector3(0.55, 1.05, 0.15);
const BOMBER_AT = HIPS_AT.clone().sub(new THREE.Vector3(0, 0.95, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), -LEAN_OUT));
/** the man with the pistol: the same, at the front window */
const SHOOTER_AT = BOMBER_AT.clone().add(new THREE.Vector3(0.06, -0.05, 0.62));
/** his hand as he lets go, from his feet */
const HAND_UP = new THREE.Vector3(0.85, 1.45, 0.15);
/** the seats (van frame): the driver's (right-hand drive), beside him, the two behind */
const SEATS: [number, number, number][] = [[-0.4, 0.3, 0.42], [0.4, 0.3, 0.42], [-0.4, 0.32, -0.55], [0.4, 0.32, -0.55]];
/** the van that rams: how far to the side it comes up (m), how far it swerves in, what its blow costs */
const RAM_SIDE = 2.7, RAM_IN = 2.5, RAM_DMG = 12;
/** the shots down the barrage: how long each one's line shows before it comes (s), how near the line he is hit (m), its cost */
const FAR_TELL = 0.75, FAR_NEAR = 0.7, FAR_DMG = 8;
/** aiming the sickle: time runs this slow; his speed and the van's (m/s); how near the van comes before it is too late (m) */
const AIM_SLOW = 0.4, AIM_V = 6.5, AIM_VAN_V = 9, AIM_LATE = 11;

const RESTART = Symbol('restart');

export interface RideCast {
  ghat: AtalGhat; barrage: Barrage; map: MapData;
  kid: Person; van: THREE.Object3D; men: Daakus; menVisible(v: boolean): void;
  thana: KohnaThana | null;
}

interface Van {
  obj: THREE.Object3D; crew: Actor[];
  /** how far along the way, its speed, where across the road it is and wants to be */
  s: number; v: number; off: number; want: number;
  /** after them; held where it is (the story has it); turning round (rad left of the way, easing to 0) */
  on: boolean; hold: boolean; turn: number;
}

export async function ride(d: Director, ramu: Ramu, c: RideCast, hooks: StoryHooks, from: number): Promise<void> {
  const { ghat, barrage, kid, map } = c;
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
  // the road behind where the way starts (the vans come up it): from the furthest road point that is nearer the way's
  // start than anywhere else on it, to a little along the way
  const JOIN = 30;
  const pre = (() => {
    const [px, pz] = route.point(0);
    let far: [number, number] | null = null, fd = 0;
    for (const r of map.roads) for (const [x, z] of r.pts) {
      const dd = Math.hypot(x - px, z - pz);
      if (dd > 140 && dd < 330 && dd > fd && route.project(x, z) < 8) { far = [x, z]; fd = dd; }
    }
    const p = far ? RoadPath.find(map.roads, [far, route.point(JOIN)]) : null;
    return p && p.length > 120 ? p : null;
  })();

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

  // ---- the vans: three Eecos (the white one that brought the boy, a grey one, a blue one), four men in each
  const tint = (o: THREE.Object3D, paint: string) => o.traverse((q) => {
    const m = q as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.name === 'paint') { m.material = mat.clone(); (m.material as THREE.MeshStandardMaterial).color.set(paint); }
  });
  const more = await Promise.all(['#9a9fa3', '#3d4c63'].map(async (paint) => { const o = (await gltfLoader().loadAsync('models/eeco.glb')).scene; tint(o, paint); world.add(o); return o; }));
  const crewAll = await makeActors(DAAKU_RIG, 11);
  const vans: Van[] = [c.van, ...more].map((obj, i) => {
    obj.visible = false;
    const crew = crewAll.slice(i * 3, i * 3 + 3);
    crew.forEach((a, k) => {
      obj.add(a.root);
      a.root.position.set(...SEATS[k === 0 ? 0 : i === 1 ? k : k + 1]);       // (vans 0 and 2: the seat by the driver is the bomber's, the shooter's)
      a.root.rotation.y = Math.PI;
      a.root.scale.setScalar(1 / Math.max(1e-6, obj.scale.x));
      a.play('sitting_talking');
      a.update(0.4 + k * 0.3);
    });
    return { obj, crew, s: 0, v: 0, off: LANES[i % 2], want: LANES[i % 2], on: false, hold: false, turn: 0 };
  });
  const [bomberVan, ramVan, tailVan] = vans;
  /** leaning out of a van (its left): the bomber at the sliding door, the man with the pistol at the front window */
  const leaner = (a: Actor, v: Van, at: THREE.Vector3) => {
    v.obj.add(a.root);
    a.root.position.copy(at);
    a.root.scale.setScalar(1 / Math.max(1e-6, v.obj.scale.x));
    a.root.rotation.order = 'ZYX';              // turned to face, then leant out sideways (in the van's frame)
    a.root.rotation.z = -LEAN_OUT;
    a.play('idle');
  };
  const bomber = crewAll[9], shooter = crewAll[10];
  leaner(bomber, bomberVan, BOMBER_AT);
  leaner(shooter, tailVan, SHOOTER_AT);

  // ---- they are seen; the men get into their vans and go
  c.menVisible(false);
  await d.scene(async () => {
    const south = Math.atan2(-barrage.d[0], -barrage.d[1]);
    const B = (s0: number, t: number, y = 0) => { const [x, z] = barrage.at(s0, t); return new THREE.Vector3(x, y, z); };
    const park = (k: number) => vans.forEach((v, i) => { v.obj.visible = true; v.obj.position.copy(B(52 + i * 9 - 90 * k * k, 8.4)); v.obj.rotation.set(0, south, 0); });
    park(0);
    c.menVisible(true);
    // Srinivas and the boy going up from the steps, across the promenade
    const a0 = G(5, -1.5), a1 = G(4, -9);
    const ry = Math.atan2(-(a1.x - a0.x), -(a1.z - a0.z));
    kid.faceTowards(a1.x, a1.z);
    kid.walkTo(a1.x + 0.9, a1.z + 0.3, 1.25);
    void d.tween(5.2, (k) => ramu.sitAt(a0.x + (a1.x - a0.x) * k, 0, a0.z + (a1.z - a0.z) * k, ry, 'walk'));
    // from the barrage: over the men's shoulders at the fence, the ghat far off down the river
    d.shot({ pos: B(41.5, 11.2, 2.0), look: B(46.5, 14.6, 1.5), fov: 40 }, 0);
    await d.say('goon', null, 'seen1');
    // what they see (a long lens): the two of them on the ghat
    d.shot({ pos: B(44, 14.9, 2.6), look: new THREE.Vector3((a0.x + a1.x) / 2, 1.0, (a0.z + a1.z) / 2), fov: 2.6 }, 0);
    await d.wait(1.7);
    d.shot({ pos: B(38, 4.6, 1.5), look: B(56, 9, 1.0), fov: 42 }, 0);
    await d.say('goon', null, 'seen2');
    // into the vans, and away off the barrage's south end
    c.menVisible(false);
    void playSfx('thud', 0.4);
    await d.wait(0.5);
    await d.tween(2.8, (k) => park(k));
    vans.forEach((v) => { v.obj.visible = false; });
    ramu.standUp(a1.x, a1.z, 0);
    ramu.faceTowards(kid.position.x, kid.position.z);
    kid.faceTowards(ramu.position.x, ramu.position.z);
    d.shot(d.front(ramu, { dist: 2.4, side: 0.9, drop: 0.25, fov: 40 }), 0);
    await d.say('srinivas', null, 'thana');
    await d.say('kid', kid.face, 'okdada');
  });
  // (skipped: as the scene leaves it)
  c.menVisible(false);
  vans.forEach((v) => { v.obj.visible = false; });
  { const a1 = G(4, -9); if (Math.hypot(ramu.position.x - a1.x, ramu.position.z - a1.z) > 0.5) ramu.standUp(a1.x, a1.z, 0); }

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
  let stuckT = 0, stuckAt: [number, number] = [0, 0];
  const escort = (dt: number) => {
    if (kidOn || escortOff) return;
    const rp = ramu.position, last = trail[trail.length - 1];
    if (!bike.on && (!last || Math.hypot(rp.x - last[0], rp.z - last[1]) > 0.6)) { trail.push([rp.x, rp.z]); if (trail.length > 400) trail.shift(); }
    if ((escortT -= dt) > 0) return;
    escortT = 0.15;
    const kp = kid.position;
    // held up by something for a few seconds (Srinivas went where the boy cannot): he is brought on to where he was going,
    // so the ride can never be left waiting for him
    const movedK = Math.hypot(kp.x - stuckAt[0], kp.z - stuckAt[1]);
    if (!kid.walking || movedK > 0.25) { stuckT = 0; stuckAt = [kp.x, kp.z]; }
    else if ((stuckT += 0.15) > 2.5) {
      stuckT = 0;
      const to = trail.length > 2 ? trail[0] : sideSpot();
      kid.place(to[0], to[1]);
      stuckAt = [to[0], to[1]];
    }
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
  // his scooter takes its knocks and keeps going (never a dead engine in the middle of the chase)
  d.frame.add(() => bike.mend(65));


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


  // ---- the vans on the road: along the way behind them. `s`: how far along it the scooter has come
  let way = route, s = 0;
  let bombFrom = S_BOMBS_FROM, bombTo = S_BARRIER - 150;
  const vp: [number, number] = [0, 0], vq: [number, number] = [0, 0];
  /** a place on the way (before its start: back down the road the vans come up) */
  const wpt = (sv: number, out: [number, number]): [number, number] => (way === route && pre && sv < JOIN ? pre.point(pre.length - (JOIN - sv), out) : way.point(sv, out));
  const putVan = (v: Van) => {
    wpt(v.s, vp); wpt(v.s + 4, vq);
    const h = Math.atan2(vq[0] - vp[0], vq[1] - vp[1]);
    v.obj.position.set(vp[0] + Math.cos(h) * v.off, 0, vp[1] - Math.sin(h) * v.off);
    v.obj.rotation.set(0, h + (v.want - v.off) * 0.06 + v.turn, 0);
  };
  const vansOff = () => vans.forEach((v) => { v.on = false; v.hold = false; v.obj.visible = false; });
  /** the three of them on the road behind, `back` m behind the scooter (the bomber; the others further), coming */
  const vansCome = (back: number, speed = 15) => vans.forEach((v, i) => {
    v.on = true; v.hold = false; v.turn = 0; v.s = s - back - i * 22; v.v = speed; v.off = v.want = LANES[i % 2];
    v.obj.visible = true;
    putVan(v);
  });
  // the one that rams: behind ('trail'), up beside him ('along'), a moment's warning ('tell'), in ('lunge'), back ('drop')
  let ram: 'trail' | 'along' | 'tell' | 'lunge' | 'drop' = 'trail', ramT = 7, ramOn = true, ramTold = false, ramFrom = 0, pushT = 0;
  const drive = (dt: number) => {
    const x = bike.on ? bike.x : ramu.position.x, z = bike.on ? bike.z : ramu.position.z;
    const ns = way.project(x, z, s, 60);
    if (Math.abs(way.side(x, z, ns)) < 30 && ns > s) s = ns;              // how far along the way he has come (not back)
    const speed = bike.on ? Math.abs(bike.speed) : 0, q = way.side(x, z, s);
    const chasing = bike.on && kidOn && !d.cutting;
    pushT -= dt;
    vans.forEach((v, i) => {
      if (!v.on || v.hold) return;
      let gap = GAP[i], lead = -10;
      if (v === ramVan) {
        // ---- up beside him and in
        // (not round the corner on to the barrage: a blow there puts him off the road)
        const can = ramOn && chasing && s > 150 && speed > 5 && (way !== route || s < S_BARRAGE - 110 || s > S_BARRAGE + 45);
        ramT -= dt;
        if (!can && ram !== 'trail') { ram = 'drop'; ramT = Math.min(ramT, 2); }
        if (ram === 'trail' && can && ramT <= 0) { ram = 'along'; ramT = 8; }
        else if (ram === 'along') {
          gap = -0.4; lead = 1.5;
          v.want = Math.max(-3.5, Math.min(3.5, q + (q > 0.3 ? -RAM_SIDE : RAM_SIDE)));
          if (ramT <= 0) { ram = 'drop'; ramT = 4; }
          else if (Math.abs(v.s - s) < 1.6 && Math.abs(v.off - v.want) < 0.5) {
            ram = 'tell'; ramT = 0.6;
            if (!ramTold) { ramTold = true; hooks.note('m.s3.ram'); }
          }
        } else if (ram === 'tell') {
          gap = -0.4; lead = 1.5;
          if (ramT <= 0) { ram = 'lunge'; ramT = 0.6; ramFrom = v.off; }
        } else if (ram === 'lunge') {
          gap = -0.4; lead = 1.5;
          v.want = ramFrom + Math.sign(q - ramFrom || 1) * RAM_IN;
          v.off += Math.sign(v.want - v.off) * Math.min(Math.abs(v.want - v.off), 6.5 * dt);
          if (ramT <= 0) { ram = 'drop'; ramT = 5 + Math.random() * 3; }
        } else if (ram === 'drop') {
          v.want = LANES[1];
          if (ramT <= 0) { ram = 'trail'; ramT = 3 + Math.random() * 3; }
        }
        // its side against the scooter: a blow as it swerves in (else a shove)
        if (bike.on && Math.abs(v.s - s) < 2.5 && Math.abs(v.off - q) < 1.2 && pushT <= 0) {
          pushT = 0.5;
          const dir = q >= v.off ? 1 : -1;
          if (ram === 'lunge' && chasing) {
            bike.knock(dir * 3.4, 0.7);
            hooks.hurt?.(RAM_DMG);
            void playSfx('thud', 1);
            ram = 'drop'; ramT = 5 + Math.random() * 3;
          } else bike.knock(dir * 1.6, 0.95);
        }
      }
      const want = Math.max(0, Math.min(27, speed + (s - v.s - gap) * 0.6));
      v.v += Math.max(-8 * dt, Math.min(5 * dt, want - v.v));
      v.s += v.v * dt;
      if (v.s > s + lead) { v.s = s + lead; v.v = Math.min(v.v, speed); }      // (never past them, but for the one beside him)
      if (v !== ramVan || ram !== 'lunge') v.off += Math.max(-3 * dt, Math.min(3 * dt, v.want - v.off));
      v.turn = Math.max(0, v.turn - dt * 2.4);                              // (turning round to come after them: the half turn left)
      putVan(v);
    });
  };
  d.frame.add(drive);

  // ---- the bomber: at the first van's sliding door (its left), leaning out to throw
  const bombs = new Bombs();
  const solid = hooks.solid?.();
  if (solid) bombs.floor = (x, z) => solid.floorAt(x, z, 1);
  bombs.trips = () => (bike.on ? [bike.x, bike.z] : null);
  // the boy walks on what is under him (the ghat's steps going down to the water, the promenade), and through nothing
  if (solid) kid.floor = (x, z) => solid.floorAt(x, z, kid.position.y + 0.6);
  if (solid) kid.solid = solid;
  world.add(bombs.group);
  const splash = new Splashes();
  world.add(splash.group);
  d.frame.add((dt) => { bombs.update(dt); splash.update(dt); bomber.update(dt); });
  // a leaner faces something (in his van's frame)
  const toLocal = new THREE.Matrix4(), tl = new THREE.Vector3();
  const faceTo = (a: Actor, v: Van, at: THREE.Vector3, x: number, z: number) => {
    toLocal.copy(v.obj.matrixWorld).invert();
    tl.set(x, 0, z).applyMatrix4(toLocal);
    a.root.rotation.y = Math.atan2(-(tl.x - at.x), -(tl.z - at.z));
  };
  let throwT = 2.5, releaseT = -1, bombing = false;
  const hand = new THREE.Vector3(), aimAt = new THREE.Vector3();
  const throwing = (dt: number) => {
    faceTo(bomber, bomberVan, BOMBER_AT, bike.x, bike.z);
    if (releaseT > 0 && (releaseT -= dt) <= 0) {
      // let go: from his hand, to where the scooter will be a moment after it lands (or a little to one side of that)
      bomberVan.obj.localToWorld(hand.copy(BOMBER_AT).add(HAND_UP));
      const h = bike.heading, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
      const lead = Math.abs(bike.speed) * (FLIGHT + FUSE * 0.75), lat = [-1.3, 0, 0, 1.3][Math.floor(Math.random() * 4)];
      aimAt.set(bike.x + fx * lead + lx * lat, 0, bike.z + fz * lead + lz * lat);
      bombs.throw(hand, aimAt, FLIGHT);
      if (!bombing) { bombing = true; hooks.note('m.s3.bombs'); }
    }
    if (!bomberVan.on || bomberVan.hold || !kidOn || !bike.on || d.cutting || s < bombFrom || s > bombTo) return;
    if ((throwT -= dt) > 0) return;
    if (s - bomberVan.s > 48 || Math.abs(bike.speed) < 4) { throwT = 0.5; return; }
    throwT = 3.0 + Math.random() * 1.6;
    bomber.play('throw', 1.3, 0.1);
    releaseT = 0.45;
    window.setTimeout(() => bomber.play('idle', 1, 0.3), 1300);
  };
  d.frame.add(throwing);
  let hits = 0, wrecked = false, ceasefire = false;
  bombs.onBurst = (x, z, r) => {
    const bx = bike.on ? bike.x : ramu.position.x, bz = bike.on ? bike.z : ramu.position.z;
    const dd = Math.hypot(bx - x, bz - z);
    if (dd > r + 0.5) return;
    hooks.hurt?.(Math.round(20 * (1 - (dd / (r + 0.5)) * 0.5)));
    if (bike.on) {
      const lx = Math.cos(bike.heading), lz = -Math.sin(bike.heading);
      const away = (bx - x) * lx + (bz - z) * lz >= 0 ? 1 : -1;
      bike.knock(away * 3.2, 0.6);
      // the scooter takes it: the third wrecks it (it goes up; the mission again from its start)
      if (d.cutting || !kidOn) return;
      if (!wrecked && ++hits >= WRECK_HITS) {
        wrecked = true;
        bombs.blast(bike.x, bike.z, 1.8);
        void playSfx('blast', 1);
        hooks.hurt?.(30);
      } else if (!wrecked) hooks.note(`m.s3.hit${hits}`);
    }
  };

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


  // ---- shots down the barrage from the men at its far end, as he comes over it: each one's line on the road for a
  // moment (thin, red), then the bullet down it (a streak): on the line when it comes, he is hit
  const farFire = (() => {
    const N = 3;
    const lineMat = new THREE.MeshBasicMaterial({ color: '#ff3a22', transparent: true, depthWrite: false, opacity: 0 });
    const streakMat = new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const slots = Array.from({ length: N }, () => {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 1).rotateX(-Math.PI / 2), lineMat.clone());
      const streak = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 7), streakMat);
      line.visible = streak.visible = false;
      line.renderOrder = 4;
      world.add(line, streak);
      return { line, streak, q: 0, t: -1, at: 0, state: 0 as 0 | 1 | 2, done: false };
    });
    let wait = 2.5, on = false, told = false;
    const P = (sv: number, q: number, y: number) => { const [x, z] = route.point(sv), h = route.heading(sv); return new THREE.Vector3(x + Math.cos(h) * q, y, z - Math.sin(h) * q); };
    const update = (dt: number) => {
      const live = on && way === route && bike.on && kidOn && !d.cutting && s > S_BARRAGE + 30 && s < S_NORTH - 55;
      if (live && (wait -= dt) <= 0) {
        const sl = slots.find((k) => k.state === 0);
        wait = 1.1 + Math.random() * 1.2;
        if (sl) {
          sl.state = 1; sl.t = FAR_TELL; sl.done = false;
          sl.q = route.side(bike.x, bike.z, s) + (Math.random() - 0.5) * 0.8;
          const a = P(s + 4, sl.q, 0.09), b = P(S_NORTH, sl.q, 0.09);
          sl.line.position.copy(a).lerp(b, 0.5);
          sl.line.scale.set(1, 1, a.distanceTo(b));
          sl.line.rotation.y = route.heading(s + 20);
          sl.line.visible = true;
          if (!told) { told = true; hooks.note('m.s3.farfire'); }
        }
      }
      for (const sl of slots) {
        if (sl.state === 1) {
          sl.t -= dt;
          (sl.line.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.45 * Math.abs(Math.sin(sl.t * 22));
          if (sl.t <= 0) { sl.state = 2; sl.at = S_NORTH; sl.line.visible = false; sl.streak.visible = true; void playSfx('shot', 0.3); }
        } else if (sl.state === 2) {
          sl.at -= 170 * dt;
          sl.streak.position.copy(P(sl.at, sl.q, 1.0));
          sl.streak.rotation.y = route.heading(Math.max(0, sl.at));
          if (!sl.done && sl.at <= s) {
            sl.done = true;
            if (bike.on && !d.cutting && Math.abs(route.side(bike.x, bike.z, s) - sl.q) < FAR_NEAR) { hooks.hurt?.(FAR_DMG); void playSfx('flesh', 0.7); }
            else void playSfx('ricochet', 0.25);
          }
          if (sl.at < s - 70) { sl.state = 0; sl.streak.visible = false; }
        }
      }
    };
    d.frame.add(update);
    return { set on(v: boolean) { on = v; }, clear() { for (const sl of slots) { sl.state = 0; sl.line.visible = sl.streak.visible = false; } } };
  })();

  if (import.meta.env.DEV) (window as unknown as { __ride: unknown }).__ride = { bike, route, pre, kid, vans, bombs, bomber, thana: c.thana, get back() { return way; }, get way() { return way; }, get s() { return s; }, get ram() { return ram; }, get kidOn() { return kidOn; }, S_BARRAGE, S_NORTH, S_BARRIER };

  /** the scooter (him beside it, the boy on behind) at `cp` m along the way, the vans behind */
  const putAt = (cp: number) => {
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
    bombs.clear(); farFire.clear();
    throwT = 3; releaseT = -1; ram = 'trail'; ramT = 7;
  };

  /**
   * One leg of the chase: its waypoints along `way` (s: how far along it each is done). Knocked out: again from the last
   * of `checks` passed (the scooter on the road there, the boy on behind, the vans back behind). The scooter wrecked
   * (three bombs): the whole mission again (RESTART thrown: the caller starts it over)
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
      if (wrecked) throw RESTART;
      hooks.note('fail.s3.bombs');
      await d.until(() => !hooks.knockedOut?.());
      await d.wait(0.3);
      hits = 0;
      const cp = checks.filter((k) => k <= s).pop() ?? checks[0];
      putAt(cp);
      // the vans that are after him: back behind
      const after = vans.filter((v) => v.on && !v.hold);
      after.forEach((v, i) => { v.s = cp - 45 - i * 18; v.v = 0; v.turn = 0; v.off = v.want = LANES[i % 2]; putVan(v); });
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


  // ---- the way back: from the cars, over the barrage, down the ghat road to barrier 3 (and on a little past it)
  const STOP = S_BARRIER - 14;
  const B3: [number, number] = route.point(Math.max(60, S_BARRAGE - B3_BACK));
  const backFound = RoadPath.find(map.roads, [route.point(STOP), L.barrage_north, L.barrage_south, route.point(Math.max(10, S_BARRAGE - B3_BACK - 80))]);
  if (!backFound) throw new Error('stage 3: no road back down the ghat road');
  const back: RoadPath = backFound;
  const BACK_N = back.project(L.barrage_north[0], L.barrage_north[1]), BACK_S = back.project(L.barrage_south[0], L.barrage_south[1]);
  const BACK_SICKLE = BACK_N + (BACK_S - BACK_N) * SICKLE_K;
  const S_RAMP = back.project(B3[0], B3[1]) - RAMP_CARS;
  if (import.meta.env.DEV) Object.assign((window as unknown as { __ride: object }).__ride, { backPath: back, B3, BACK_SICKLE, S_RAMP });
  /** a place on the way back: `k` m along it, `side` m to its left */
  const BP = (k: number, side = 0, y = 0): THREE.Vector3 => {
    const [x, z] = back.point(k), h = back.heading(k);
    return new THREE.Vector3(x + Math.cos(h) * side, y, z - Math.sin(h) * side);
  };

  // ---- the sickle man and his van (the third): its place half way back over the barrage, facing them as they come back
  const sickleObj = (await gltfLoader().loadAsync('models/sickle.glb')).scene;
  sickleObj.traverse((o) => { o.castShadow = true; });
  // held as a stick: the handle along the holder's +y (the blade up past the fist)
  const sickle = new THREE.Group();
  sickleObj.rotation.x = Math.PI / 2;
  sickle.add(sickleObj);
  sickle.visible = false;
  world.add(sickle);
  const pistol = (await gltfLoader().loadAsync('models/beretta.glb')).scene;
  pistol.traverse((o) => { o.castShadow = true; });
  pistol.visible = false;
  world.add(pistol);
  const [man] = await makeActors(DAAKU_RIG, 1);
  world.add(man.root);
  man.root.visible = false;
  const goon = new Person(man, 0, 0, 0, 0);
  goon.talkClip = null;
  const held = new HandProp(sickle, 'stick', 0.07);
  /** the lane he comes back in (m left of the way's middle): the man stands a little to its right, the van beyond */
  let sickleLane = 0;
  const tailHome = (lane: number) => {
    sickleLane = lane;
    const m = BP(BACK_SICKLE, lane - 0.8), b = BP(BACK_SICKLE - 20, lane);
    man.root.visible = true;
    man.root.rotation.set(0, 0, 0);
    goon.place(m.x, m.z);
    goon.position.y = 0;
    goon.faceTowards(b.x, b.z);
    goon.hold('fight_idle');
    sickle.visible = true;
    held.holder(man.root);
    tailVan.on = false; tailVan.hold = true;
    tailVan.obj.visible = true;
    tailVan.obj.position.copy(BP(BACK_SICKLE + TAIL_BEYOND, lane + 0.3));
    tailVan.obj.rotation.set(0, back.heading(BACK_SICKLE + TAIL_BEYOND) + Math.PI, 0);
  };
  let raise = 0;
  const manRig = new Rider(man.root.children[0]);
  const manGuard = new ClipGuard(man.root, /(RightShoulder|RightArm|RightForeArm|RightHand\w*)$/);
  const UPV = new THREE.Vector3(0, 1, 0);
  // (until the scene with him: he stands there, the sickle in his hand)
  let sickleOn = false;
  d.frame.add((dt) => { if (sickleOn || !man.root.visible) return; goon.update(dt); held.update(); });

  /** (test starts) on the scooter on the way back, `at` m along it, the boy behind, the vans gone */
  const startBack = async (at: number) => {
    way = back;
    const [x, z] = back.point(at), h = back.heading(at);
    bike.put(x, z, h);
    ramu.standAt(x - Math.cos(h) * 1.0, z + Math.sin(h) * 1.0, 0);
    kidOn = true; kidW = 1; mountFrom = sideSpot();
    s = at;
    vansOff();
    bombFrom = Infinity;
    await d.mission(2, 'm.s3.ride', [{ at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => bike.on && kidW >= 1 }]);
  };

  /** on the scooter, a bullet rings off its shield; then, down the road behind them, the three vans coming */
  const shotAt = async () => {
    const h = bike.heading, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
    const hitAt = new THREE.Vector3(bike.x + fx * 0.52 + lx * 0.12, 0.72, bike.z + fz * 0.52 + lz * 0.12);
    // sparks off the steel, and the bullet's streak going away up and to one side
    const N = 26, pg = new THREE.BufferGeometry(), vel = new Float32Array(N * 3);
    pg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffd38a', size: 0.05, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false;
    const flash = new THREE.PointLight('#ffc070', 0, 6, 2);
    flash.position.copy(hitAt);
    const away = new THREE.Vector3(lx * 0.8 + fx * 0.3, 0.55, lz * 0.8 + fz * 0.3).normalize();
    const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.6, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff1c8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    world.add(pts, flash, streak);
    pts.visible = streak.visible = false;
    const pos = pg.getAttribute('position') as THREE.BufferAttribute;
    let sparkT = -1;
    const sparks = (dt: number) => {
      if (sparkT < 0) return;
      sparkT += dt;
      for (let i = 0; i < N; i++) {
        vel[i * 3 + 1] -= 9 * dt;
        pos.setXYZ(i, pos.getX(i) + vel[i * 3] * dt, pos.getY(i) + vel[i * 3 + 1] * dt, pos.getZ(i) + vel[i * 3 + 2] * dt);
      }
      pos.needsUpdate = true;
      (pts.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - sparkT / 0.7);
      flash.intensity = Math.max(0, 1 - sparkT / 0.12) * 40;
      streak.position.copy(hitAt).addScaledVector(away, 0.8 + sparkT * 60);
      streak.lookAt(streak.position.clone().add(away));
      (streak.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - sparkT / 0.35);
    };
    d.frame.add(sparks);
    await d.scene(async () => {
      d.shot({ pos: new THREE.Vector3(bike.x + fx * 2.6 + lx * 1.5, 1.15, bike.z + fz * 2.6 + lz * 1.5), look: new THREE.Vector3(bike.x, 0.95, bike.z), fov: 40 }, 0);
      await d.wait(0.7);
      for (let i = 0; i < N; i++) {
        pos.setXYZ(i, hitAt.x, hitAt.y, hitAt.z);
        vel[i * 3] = away.x * 2 + (Math.random() - 0.5) * 4; vel[i * 3 + 1] = 1 + Math.random() * 3; vel[i * 3 + 2] = away.z * 2 + (Math.random() - 0.5) * 4;
      }
      pts.visible = streak.visible = true;
      sparkT = 0;
      void playSfx('shot', 0.5);
      void playSfx('ricochet', 1);
      await d.wait(0.9);
      await d.say('kid', kid.face, 'goli');
      // the road behind: the vans, a long way off, coming fast
      vansCome(pre ? 150 : 60, 15);
      vans.forEach((v) => { v.hold = true; });
      const lead = bomberVan.obj.position, aheadOf = wpt(bomberVan.s + 55, [0, 0]);
      d.shot({ pos: new THREE.Vector3(aheadOf[0], 1.3, aheadOf[1]), look: new THREE.Vector3(lead.x, 1.0, lead.z), fov: 22 }, 0);
      const s0 = vans.map((v) => v.s);
      await d.tween(2.4, (k) => vans.forEach((v, i) => { v.s = s0[i] + 34 * k; putVan(v); }));
      d.shot(d.front(ramu, { dist: 2.6, side: -1.0, drop: 0.2, fov: 42 }), 0);
      await d.say('srinivas', null, 'aagaye');
    });
    d.frame.delete(sparks);
    world.remove(pts, flash, streak);
    // (skipped too: they are on the road behind, coming)
    if (!bomberVan.on) vansCome(pre ? 116 : 60, 15);
    vans.forEach((v) => { v.hold = false; v.v = 15; });
  };

  /** cars across the road; the vans pull up behind. The third has stopped half way back over the barrage: a man down from it, a sickle in his hand */
  const blocked = async () => {
    bombFrom = Infinity; farFire.on = false; farFire.clear(); ramOn = false;
    await d.scene(async () => {
      // he brakes hard to a stop short of the cars
      const s0 = s, v0 = Math.max(6, Math.abs(bike.speed)), T = Math.max(0.8, Math.min(2.2, (2 * (STOP - s0)) / v0));
      const [cx, cz] = route.point(S_BARRIER + 4), ch = route.heading(S_BARRIER);
      const [lx0, lz0] = route.point(STOP);
      d.shot({ pos: new THREE.Vector3(cx + Math.cos(ch) * 3.5, 3.1, cz - Math.sin(ch) * 3.5), look: new THREE.Vector3(lx0, 0.7, lz0), fov: 34 }, 0);
      const q0 = route.side(bike.x, bike.z, s0);
      await d.tween(T, (k) => {
        const at = s0 + (STOP - s0) * (1 - (1 - k) * (1 - k));
        const [x, z] = route.point(at), h = route.heading(at), q = q0 * (1 - k);
        bike.put(x + Math.cos(h) * q, z - Math.sin(h) * q, h);
        s = Math.max(s, at);
      });
      await d.say('srinivas', null, 'blocked');
      // two of the vans pull up behind them, one each side of the road
      const two = [bomberVan, ramVan], from0 = two.map((v) => (v.on ? v.s : STOP - 70)), to = [STOP - 17, STOP - 27];
      two.forEach((v, i) => { v.on = true; v.hold = true; v.obj.visible = true; v.want = LANES[i]; });
      d.shot(d.front(ramu, { dist: 3.2, side: -1.4, up: 0.4, drop: 0.3, fov: 46 }), 0);
      await d.tween(1.6, (k) => two.forEach((v, i) => { v.s = from0[i] + (to[i] - from0[i]) * (1 - (1 - k) * (1 - k)); v.v = 0; v.off += (v.want - v.off) * k; putVan(v); }));
      await d.say('kid', kid.face, 'behind');
      // the third, half way back: a man gets down from it and walks out into the road, a sickle in his hand
      tailHome(-1.6);
      // (in this shot the van is just behind him; it waits further off after)
      tailVan.obj.position.copy(BP(BACK_SICKLE + 12, -1.3));
      tailVan.obj.updateMatrixWorld(true);
      const stand = goon.position.clone(), door = tailVan.obj.localToWorld(new THREE.Vector3(1.5, 0, 0.2));
      goon.place(door.x, door.z);
      raise = 0;
      d.shot({ pos: BP(BACK_SICKLE - 8, -4.4, 1.3), look: BP(BACK_SICKLE + 7, -1.4, 1.0), fov: 36 }, 0);
      goon.walkClip = 'walk';
      goon.walkTo(stand.x, stand.z, 2.6);
      await d.wait(0.3);
      await d.say('goon', man.face, 'wapas');
      await d.until(() => !goon.walking);
      const b = BP(BACK_SICKLE - 20, -1.6);
      goon.faceTowards(b.x, b.z);
      raise = 1;
      await d.wait(0.5);
      d.shot(d.front(ramu, { dist: 2.6, side: 0.9, drop: 0.25, fov: 40 }), 0);
      await d.say('srinivas', null, 'turn');
    });
    // (skipped: everyone where the scene leaves them)
    { const [x, z] = route.point(STOP); if (Math.hypot(bike.x - x, bike.z - z) > 6) { bike.put(x, z, route.heading(STOP)); s = STOP; } }
    [bomberVan, ramVan].forEach((v, i) => { v.on = true; v.hold = true; v.obj.visible = true; v.s = [STOP - 17, STOP - 27][i]; v.off = v.want = LANES[i]; v.v = 0; putVan(v); });
    tailHome(-1.6);
  };

  // ---- the mission: to the barrier, round, and back to the man with the sickle. Three bombs: all of it again
  if (from <= 4) {
    for (let again = false; ;) {
      try {
        if (from <= 3 || again) {
          await leg([{ at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => bike.on && kidW >= 1 }], [0]);
          if (!again) await shotAt(); else vansCome(pre ? 110 : 60);
          ramOn = true; farFire.on = true; bombFrom = S_BOMBS_FROM; bombTo = S_BARRIER - 150;
          await leg([
            { at: S_BARRAGE, hint: 'm.s3.ride.h2', to: S_BARRAGE - 15 },
            { at: S_BARRIER - 20, hint: 'm.s3.ride.h3', to: S_BARRIER - 40 },
          ], [0, S_BARRAGE - 40, (S_BARRAGE + S_NORTH) / 2]);
        } else {
          // (a test start here: on the scooter, the boy behind, short of the cars, the vans behind)
          const [x, z] = route.point(STOP - 30);
          bike.put(x, z, route.heading(STOP - 30));
          ramu.standAt(x - Math.cos(route.heading(STOP - 30)) * 1.0, z + Math.sin(route.heading(STOP - 30)) * 1.0, 0);
          kidOn = true; kidW = 1; mountFrom = sideSpot();
          s = STOP - 30;
          vansCome(45, 0);
          await d.mission(2, 'm.s3.ride', [{ at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => bike.on && kidW >= 1 }]);
        }
        await blocked();
        // round, past the two vans, and back the other way: they turn and come after him
        way = back;
        s = back.project(bike.x, bike.z);
        const two = [bomberVan, ramVan];
        two.forEach((v) => { v.s = back.project(v.obj.position.x, v.obj.position.z); });
        const vanBack = Math.max(...two.map((v) => v.s));
        await leg([{ at: vanBack + 25, hint: 'm.s3.ride.h5', to: vanBack + 10 }], [vanBack + 60]);
        two.forEach((v, i) => { v.s = Math.min(v.s, s - 14 - i * 10); v.v = 6; v.hold = false; v.turn = Math.PI; });
        bombFrom = vanBack + 70; bombTo = BACK_SICKLE - 85;
        await leg([{ at: BACK_SICKLE, hint: 'm.s3.ride.h6', to: BACK_SICKLE - 48 }], [vanBack + 60]);
        break;
      } catch (e) {
        if (e !== RESTART) throw e;
        // the scooter gone up: the mission from its start (the scooter at the ghat, the boy on it, nobody behind yet)
        hooks.note('fail.s3.wrecked');
        bike.off();
        await d.wait(1.6);
        await d.fade(1, 0.5);
        await d.until(() => !hooks.knockedOut?.());
        await d.wait(0.3);
        hits = 0; wrecked = false;
        way = route;
        vansOff();
        man.root.visible = false; sickle.visible = false; held.holder(null);
        putAt(0);
        hooks.heal?.();
        again = true;
        void d.fade(0, 0.5);
      }
    }
  } else if (from === 5) {
    // (a test start: on the way back, on the scooter, 110 m short of the sickle man, two vans behind)
    way = back;
    const at = BACK_SICKLE - 110, [x, z] = back.point(at), h = back.heading(at);
    bike.put(x, z, h);
    ramu.standAt(x - Math.cos(h) * 1.0, z + Math.sin(h) * 1.0, 0);
    kidOn = true; kidW = 1; mountFrom = sideSpot();
    s = at;
    [bomberVan, ramVan].forEach((v, i) => { v.on = true; v.hold = false; v.obj.visible = true; v.s = at - 45 - i * 14; v.off = v.want = LANES[i]; putVan(v); });
    tailHome(-1.6);
    bombFrom = Infinity; ramOn = false;
    await d.mission(2, 'm.s3.ride', [
      { at: () => [bike.x, bike.z], hint: 'm.s3.ride.h1', done: () => bike.on && kidW >= 1 },
      { at: back.point(BACK_SICKLE), hint: 'm.s3.ride.h6', done: () => s >= BACK_SICKLE - 48 },
    ]);
  }

  // ---- 3: the sickle man
  if (from <= 5) {
    await sickleRide();
    hooks.step(3);
  }
  bombFrom = Infinity; ramOn = false;
  vansOff();

  // ---- 4: cars across the road again, road works in front of them: over them, flying
  if (from === 6) await startBack(S_RAMP - 160);
  if (from <= 6) await rampJump();

  // ---- over barrier 3: the mission ends (they are away). A cut: Thana Kohna, the boy left with the police (the reward, the bandage)
  ceasefire = true;
  if (from <= 6) await hooks.passed?.('m.s3.ride.away');
  if (from === 7) await startBack(back.length - 40);
  await atThana();

  /**
   * The man with the sickle stands in the road. Srinivas does not stop: as he passes (slow), the sickle comes down, he
   * catches the arm with one hand and the man's throat with the other, and carries him along beside the scooter. The
   * third van comes at them, a man firing from its window: Srinivas has the man he holds in front of him, and it is he
   * who is hit (slow, the bullet followed). He lets him fall, the sickle in his own hand. Then the player's: the
   * scooter holds its line, time runs slow, a pointer to put on the van's driver and throw (a click, Space, a tap). In
   * his chest: the van swerves to its right through the barrage's railing and goes into the river. Wide, or too late
   * (the van on them): again from where he took the sickle.
   */
  async function sickleRide(): Promise<void> {
    const bk = bike!;
    const S0 = BACK_SICKLE, lane = sickleLane;
    sickleOn = true;
    const driver = tailVan.crew[0];
    let grab = 0, carried = false, ownSickle = false, gunUp = 0;
    const ramuGuard = new ClipGuard(ramu.root, /(Shoulder|Arm|ForeArm|Hand\w*)$/);
    const sRig = new Rider(shooter.root.children[0]);
    const sHand = findBone(shooter.root, 'RightHand'), sIndex = findBone(shooter.root, 'RightHandIndex1');
    const sGuard = new ClipGuard(shooter.root, /(RightShoulder|RightArm|RightForeArm|RightHand\w*)$/);
    const fw = new THREE.Vector3(), rt = new THREE.Vector3(), shd = new THREE.Vector3(), tgt = new THREE.Vector3(), pole = new THREE.Vector3(), hd = new THREE.Vector3();
    const mPistol = new THREE.Matrix4(), qw = new THREE.Quaternion();
    const pose = (dt: number) => {
      // carried: beside the scooter's front, on its right, his back to Srinivas, heels dragging
      if (carried) {
        const h = bk.heading;
        goon.place(bk.x + Math.sin(h) * 0.42 - Math.cos(h) * 0.58, bk.z + Math.cos(h) * 0.42 + Math.sin(h) * 0.58, h + Math.PI);
        man.root.rotation.x = -0.2;
      }
      goon.update(dt);
      manGuard.begin();
      man.root.updateMatrixWorld(true);
      fw.set(-Math.sin(goon.facing), 0, -Math.cos(goon.facing));
      rt.crossVectors(fw, UPV);
      const arm = findBone(man.root, 'RightArm');
      if (raise > 0 && arm) {
        // the sickle up over his right shoulder, ready to come down
        arm.getWorldPosition(shd);
        tgt.copy(shd).addScaledVector(UPV, 0.42).addScaledVector(fw, 0.12 + grab * 0.18).addScaledVector(rt, 0.08);
        pole.copy(shd).addScaledVector(rt, 0.5).addScaledVector(UPV, -0.1);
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
          la.getWorldPosition(shd);
          tgt.copy(hd).addScaledVector(UPV, -0.17).addScaledVector(fw, 0.06).addScaledVector(rt, 0.05);
          pole.copy(shd).addScaledVector(rt, -0.5).addScaledVector(UPV, -0.3);
          r.reach('Left', tgt, pole, grab);
          r.handTo('Left', rt, fw.clone().negate(), 0.8 * grab);
        }
        // his right on the man's wrist (the arm with the sickle held up and back)
        if (ra && wrist && !ownSickle) {
          ra.getWorldPosition(shd);
          wrist.getWorldPosition(tgt);
          tgt.addScaledVector(fw, -0.05);
          pole.copy(shd).addScaledVector(rt, 0.5).addScaledVector(UPV, -0.4);
          r.reach('Right', tgt, pole, grab);
          r.grip('Right', 0.8 * grab);
        }
        ramu.root.updateMatrixWorld(true);
      }
      ramuGuard.end();
      held.update();
      // the man at the van's window: the pistol out, at Srinivas
      shooter.update(dt);
      sGuard.begin();
      if (gunUp > 0 && sHand) {
        faceTo(shooter, tailVan, SHOOTER_AT, bk.x, bk.z);
        shooter.root.updateMatrixWorld(true);
        sRig.grip('Right', 1);
        const f = gunInFist(sRig, sHand, sIndex);
        if (f) {
          mPistol.makeBasis(new THREE.Vector3().crossVectors(f.up, f.fwd), f.up, f.fwd);
          pistol.position.copy(world.worldToLocal(f.fist.clone()));
          pistol.quaternion.copy(world.getWorldQuaternion(qw).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(mPistol)));
          pistol.visible = true;
        }
      }
      sGuard.end();
    };
    const blood = new Blood((x, z, y) => solid ? Math.max(0.05, solid.floorAt(x, z, y)) : 0.05);
    world.add(blood.group);
    d.frame.add(pose);
    d.frame.add((dt) => blood.update(dt));
    const muzzleOf = () => pistol.getWorldPosition(new THREE.Vector3()).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(pistol.getWorldQuaternion(qw)), 0.18);

    // the scooter on its line down the road (`at` m along the way back), the van on its own coming the other way
    let at = s, vanAt = S0 + TAIL_BEYOND;
    const ride0 = back.side(bk.x, bk.z, s);
    let sideK = 0;                                     // (0: where he was across the road; 1: in the lane)
    const rail = () => {
      const [x, z] = back.point(at), h = back.heading(at), q = ride0 + (lane - ride0) * sideK;
      bk.put(x + Math.cos(h) * q, z - Math.sin(h) * q, h);
      s = Math.max(s, at);
    };
    const vanRail = () => { tailVan.obj.position.copy(BP(vanAt, lane + 0.3)); tailVan.obj.rotation.set(0, back.heading(vanAt) + Math.PI, 0); };
    bombFrom = Infinity; ramOn = false;
    bombs.clear();
    [bomberVan, ramVan].forEach((v) => { v.hold = true; });
    hooks.keepTrafficOff?.(BP(S0).x, BP(S0).z, 160);

    await d.scene(async () => {
      // ---- he comes on; the man in the road, the sickle up
      raise = 1;
      d.shot({ pos: BP(S0 + 5, lane - 3.6, 1.25), look: BP(S0 - 12, lane - 0.4, 1.0), fov: 40 }, 0);
      const a0 = at, v0 = Math.max(7, Math.abs(bk.speed)), a1 = S0 - 9, T = Math.max(0.9, Math.min(3, (a1 - a0) / ((v0 + AIM_V) / 2)));
      void d.say('goon', man.face, 'ruk');
      await d.tween(T, (k) => { at = a0 + (a1 - a0) * (k + (v0 - AIM_V) / (v0 + AIM_V) * k * (1 - k)); sideK = k; rail(); });
      // ---- past him, slow: the sickle comes down; the arm caught, the throat; he comes with them
      d.timeScale = 0.3;
      d.shot({ pos: BP(S0 + 2.2, lane + 2.4, 1.35), look: BP(S0 - 0.6, lane - 0.5, 1.15), fov: 44 }, 0);
      goon.gesture('punch', 'punch', 1.2);
      const b0 = at, b1 = S0 - 0.45;
      await d.tween((b1 - b0) / AIM_V, (k) => { at = b0 + (b1 - b0) * k; rail(); grab = Math.max(0, (k - 0.72) / 0.28); });
      grab = 1; carried = true;
      goon.hold('fight_idle');
      void playSfx('thud', 0.6);
      d.timeScale = 1;
      // carried along (the camera with them, from ahead and to the left)
      const c0 = at;
      const follow = () => { const h = bk.heading; d.shot({ pos: new THREE.Vector3(bk.x + Math.sin(h) * 3.4 + Math.cos(h) * 2.2, 1.3, bk.z + Math.cos(h) * 3.4 - Math.sin(h) * 2.2), look: new THREE.Vector3(bk.x + Math.sin(h) * 0.3 - Math.cos(h) * 0.3, 1.1, bk.z + Math.cos(h) * 0.3 + Math.sin(h) * 0.3), fov: 42 }, 0); };
      const talk = d.say('srinivas', null, 'shield');
      await d.tween(2.2, (k) => { at = c0 + AIM_V * 2.2 * k; rail(); follow(); });
      await talk;
      // ---- the van comes; the pistol out of its window: fired
      shooter.play('gun_point', 1, 0.2);
      gunUp = 1;
      const e0 = at, w0 = vanAt, w1 = Math.max(at + 46, w0 - 40);
      const vh = back.heading(w1) + Math.PI, vL = new THREE.Vector3(Math.cos(vh), 0, -Math.sin(vh)), vF = new THREE.Vector3(Math.sin(vh), 0, Math.cos(vh));
      await d.tween(1.5, (k) => {
        at = e0 + AIM_V * 1.5 * k; vanAt = w0 + (w1 - w0) * k; rail(); vanRail();
        d.shot({ pos: tailVan.obj.position.clone().addScaledVector(vL, 3.2).addScaledVector(vF, 6.5).setY(1.5), look: tailVan.obj.position.clone().addScaledVector(vL, 0.7).setY(1.35), fov: 36 }, 0);
      });
      // the bullet, slow: into the man held
      tailVan.obj.updateMatrixWorld(true);
      pose(0);
      const muzzle = muzzleOf();
      const chest = goon.position.clone().setY(1.25);
      const bullet = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c99a3a' }));
      const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.012, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }));
      world.add(bullet, trail);
      void playSfx('shot');
      d.timeScale = 0.05;
      const dir = chest.clone().sub(muzzle), len = dir.length();
      dir.normalize();
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      const camAt = muzzle.clone().addScaledVector(dir, len * 0.8).addScaledVector(side, 1.6).add(new THREE.Vector3(0, 0.3, 0));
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
      const f0 = at;
      await d.tween(0.5, (k) => { at = f0 + AIM_V * 0.5 * k; rail(); follow(); });
      // let go: he falls in the road; the sickle is Srinivas's now
      ownSickle = true;
      held.holder(ramu.root);
      raise = 0; carried = false;
      man.root.rotation.x = 0;
      goon.gesture('fall', 'fall', 999);
      await d.tween(0.3, (k) => { grab = 1 - k; at += AIM_V * 0.3 * 0.35 / 20; rail(); });
      d.timeScale = 1;
    });
    // (skipped: he has the sickle, the man is down, the van is coming)
    d.timeScale = 1;
    grab = 0; raise = 0; carried = false; ownSickle = true; gunUp = 1; sideK = 1;
    man.root.rotation.x = 0;
    goon.gesture('fall', 'fall', 999);
    held.holder(ramu.root);
    shooter.play('gun_point', 1, 0.2);
    if (at < S0) at = S0 + 8;
    vanAt = Math.max(at + 46, Math.min(vanAt, S0 + TAIL_BEYOND));
    rail(); vanRail();

    // ---- the player's: the pointer on the driver, and throw
    const aim = new AimThrow();
    const cam = d.camera, head = findBone(driver.root, 'Head') ?? driver.root, chestB = findBone(driver.root, 'Spine2') ?? driver.root;
    const hw = new THREE.Vector3(), ndc = new THREE.Vector3();
    const onScreen = (o: THREE.Object3D): [number, number] | null => {
      o.getWorldPosition(hw);
      ndc.copy(hw).project(cam);
      return ndc.z < 1 ? [(ndc.x * 0.5 + 0.5) * innerWidth, (-ndc.y * 0.5 + 0.5) * innerHeight] : null;
    };
    if (import.meta.env.DEV) (window as unknown as { __aim: unknown }).__aim = { aim, onDriver: () => { const p = onScreen(head); if (p) aim.put(p[0], p[1] + 8); } };
    const tracers: { l: THREE.Line; t: number }[] = [];
    const startAt = at, startVan = vanAt;
    for (;;) {
      let result: 'hit' | 'miss' | 'late' | null = null, fireT = 1.2;
      at = startAt; vanAt = startVan;
      rail(); vanRail();
      ramu.cinematic = true;
      d.locked = true;
      d.timeScale = AIM_SLOW;
      aim.onFire = (x, y) => {
        if (result) return;
        const p = onScreen(head), q = onScreen(chestB);
        const gap = vanAt - at, R = Math.max(24, Math.min(90, 1500 / gap));
        const near = (pp: [number, number] | null) => !!pp && Math.hypot(pp[0] - x, pp[1] - y) < R;
        result = near(p) || near(q) ? 'hit' : 'miss';
      };
      aim.start();
      const tick = (dt: number) => {
        if (result) return;
        at += AIM_V * dt; vanAt -= AIM_VAN_V * dt;
        rail(); vanRail();
        // from behind his right shoulder, down the road at the van
        const h = bk.heading, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
        d.shot({ pos: new THREE.Vector3(bk.x - fx * 2.5 - lx * 0.75, 1.75, bk.z - fz * 2.5 - lz * 0.75), look: new THREE.Vector3(bk.x + fx * 26, 1.15, bk.z + fz * 26), fov: 42 }, 0);
        // the man at the window keeps firing: some of it finds him
        if ((fireT -= dt) <= 0) {
          fireT = 0.7 + Math.random() * 0.5;
          const m = muzzleOf(), wild = new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.0 + Math.random() * 0.7, (Math.random() - 0.5) * 1.6);
          const end = new THREE.Vector3(bk.x, 0, bk.z).add(wild);
          const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([m, end]), new THREE.LineBasicMaterial({ color: '#ffe0a0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
          l.frustumCulled = false;
          world.add(l);
          tracers.push({ l, t: 0.09 });
          void playSfx('shot', 0.6);
          if (Math.random() < 0.3) hooks.hurt?.(5);
        }
        if (vanAt - at < AIM_LATE) result = 'late';
      };
      const fade = (dt: number) => {
        for (let i = tracers.length - 1; i >= 0; i--) {
          const t = tracers[i];
          t.t -= dt / Math.max(0.05, d.timeScale);
          (t.l.material as THREE.LineBasicMaterial).opacity = Math.max(0, t.t / 0.09);
          if (t.t <= 0) { world.remove(t.l); t.l.geometry.dispose(); (t.l.material as THREE.Material).dispose(); tracers.splice(i, 1); }
        }
      };
      d.frame.add(tick); d.frame.add(fade);
      await d.mission(2, 'm.s3.ride', [{ at: () => [tailVan.obj.position.x, tailVan.obj.position.z], hint: isTouch ? 'm.s3.ride.aim.touch' : 'm.s3.ride.aim', done: () => result !== null || !!hooks.knockedOut?.() }]);
      d.frame.delete(tick);
      aim.stop();
      d.timeScale = 1;
      if (result === 'hit') { d.frame.delete(fade); break; }
      // wide of him, or the van on them: again from where he took the sickle
      hooks.note(result === 'late' ? 'm.s3.sickle.late' : 'm.s3.sickle.miss');
      if (result === 'late') hooks.hurt?.(14);
      await d.fade(1, 0.35);
      await d.until(() => !hooks.knockedOut?.());
      d.frame.delete(fade);
      // (a knockout stands him by the road: back on the scooter)
      if (!bk.on) bk.mount?.();
      void d.fade(0, 0.35);
    }
    d.locked = false;

    // ---- the throw: over and over into the driver's chest (slow); the van to its right, through the railing, into the river
    await d.scene(async () => {
      d.timeScale = 0.22;
      const from = sickle.getWorldPosition(new THREE.Vector3());
      held.holder(null);
      const to = chestB.getWorldPosition(new THREE.Vector3());
      const flight = Math.min(1.1, from.distanceTo(to) / 34);
      const axis = new THREE.Vector3().crossVectors(to.clone().sub(from).normalize(), UPV).normalize();
      const q0 = sickle.quaternion.clone();
      await d.tween(flight * 0.22, (k) => {
        chestB.getWorldPosition(to);
        sickle.position.copy(world.worldToLocal(from.clone().lerp(to, k).add(new THREE.Vector3(0, Math.sin(Math.PI * k) * 0.5, 0))));
        sickle.quaternion.copy(q0).premultiply(new THREE.Quaternion().setFromAxisAngle(axis, -k * Math.PI * 2 * 3.25));
        const w = world.localToWorld(sickle.position.clone());
        d.shot({ pos: w.clone().addScaledVector(axis, 1.6).add(new THREE.Vector3(0, 0.3, 0)), look: w, fov: 36 }, 0);
      });
      // through the glass, in his chest: it stays there, with him
      chestB.attach(sickle);
      void playSfx('glass', 0.8);
      void playSfx('flesh', 0.8);
      driver.play('hit', 1, 0.05);
      gunUp = 0;
      pistol.visible = false;
      d.timeScale = 0.5;
      // the van: on a little, then hard to its right, through the railing, and down into the river
      const v0 = tailVan.obj.position.clone(), r0 = tailVan.obj.rotation.y;
      const vF = new THREE.Vector3(Math.sin(r0), 0, Math.cos(r0)), vR = new THREE.Vector3(-Math.cos(r0), 0, Math.sin(r0));
      // (how far to the railing on that side)
      const [, t0] = barrage.local(v0.x, v0.z), toDown = vR.x * barrage.p[0] + vR.z * barrage.p[1] > 0;
      const reach = Math.max(4, toDown ? 14.6 - t0 : t0 + 6.2) + 0.2;
      const eye = new THREE.Vector3(bk.x, 0, bk.z).addScaledVector(vR, -3.5).setY(2.1);
      const scoot0 = at;
      await d.tween(1.5, (k) => {
        const e = k * k;
        tailVan.obj.position.copy(v0).addScaledVector(vF, 15 * k).addScaledVector(vR, reach * e);
        tailVan.obj.rotation.y = r0 - 0.75 * e;
        at = scoot0 + 2.5 * 1.5 * k; rail();
        d.shot({ pos: eye, look: tailVan.obj.position.clone().setY(1.0), fov: 44 }, 0);
      });
      // the railing: posts and mesh flung out over the water
      void playSfx('thud', 1);
      void playSfx('glass', 0.6);
      const bits: { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3 }[] = [];
      const steel = new THREE.MeshStandardMaterial({ color: '#2f6db3', roughness: 0.5, metalness: 0.4 });
      for (let i = 0; i < 12; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4 + Math.random() * 1.4, 0.08), steel);
        m.position.copy(tailVan.obj.position).add(new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.5 + Math.random() * 2, (Math.random() - 0.5) * 2.4));
        world.add(m);
        bits.push({ m, v: vR.clone().multiplyScalar(4 + Math.random() * 6).add(new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 5, (Math.random() - 0.5) * 4)), w: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8) });
      }
      const fling = (dt: number) => { for (const b of bits) { b.v.y -= 9.8 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.w.x * dt; b.m.rotation.z += b.w.z * dt; if (b.m.position.y < LEVEL - 0.5) b.m.visible = false; } };
      d.frame.add(fling);
      // over and down
      const v1 = tailVan.obj.position.clone(), r1 = tailVan.obj.rotation.y;
      const dirOut = new THREE.Vector3(Math.sin(r1), 0, Math.cos(r1));
      d.shot({ pos: v1.clone().addScaledVector(vR, -7).addScaledVector(vF, 7).setY(2.6), look: v1.clone().addScaledVector(vR, 5).setY(-1.5), fov: 50 }, 0);
      d.timeScale = 0.55;
      let wet = false;
      await d.tween(1.5, (k) => {
        const y = 0.9 * k - (LEVEL * -1 + 2.2) * k * k;
        tailVan.obj.position.copy(v1).addScaledVector(dirOut, 9 * k).setY(y);
        tailVan.obj.rotation.set(0.95 * k, r1, 0.35 * k, 'YXZ');
        if (!wet && y < LEVEL + 0.6) { wet = true; splash.at(tailVan.obj.position.x, LEVEL + 0.05, tailVan.obj.position.z, 2); void playSfx('thud', 1); }
      });
      splash.at(tailVan.obj.position.x, LEVEL + 0.05, tailVan.obj.position.z, 2);
      d.timeScale = 1;
      await d.wait(0.7);
      tailVan.obj.visible = false;
      d.frame.delete(fling);
      for (const b of bits) world.remove(b.m);
      d.shot(d.front(ramu, { dist: 2.6, side: 0.9, drop: 0.25, fov: 40 }), 0);
      await d.say('kid', kid.face, 'gir');
      await d.say('srinivas', null, 'chalo');
    });
    d.timeScale = 1;
    d.frame.delete(pose);
    // (skipped: the van gone, the sickle with it)
    tailVan.obj.visible = false;
    sickle.visible = false;
    pistol.visible = false;
    held.holder(null);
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
    // ---- road works at the corner: a bank of rolled earth and stone up against a heap of it (the way up), heaps of
    // gravel, tar drums, barrier boards and a board that says so, cones
    {
      const g = new THREE.Group();
      const f = at(foot, RAMP_SIDE);
      g.position.set(f.x, 0, f.z);
      g.rotation.y = h;
      const earth = new THREE.MeshStandardMaterial({ color: '#8a735a', roughness: 1 }), stone = new THREE.MeshStandardMaterial({ color: '#7d7b76', roughness: 1 });
      // the bank: a wedge, RAMP_L long, up to RAMP_H (its top a little rounded off with loose earth either side)
      const wedge = new THREE.BufferGeometry();
      const w = RAMP_W / 2 + 0.25, w0 = w + 0.5;
      const P = [[-w0, 0, 0], [w0, 0, 0], [-w, RAMP_H, RAMP_L], [w, RAMP_H, RAMP_L], [-w0 - 0.5, 0, RAMP_L + 0.2], [w0 + 0.5, 0, RAMP_L + 0.2], [-w, 0, RAMP_L + 1.5], [w, 0, RAMP_L + 1.5]];
      const tri = [[0, 1, 3], [0, 3, 2], [0, 2, 4], [1, 5, 3], [2, 3, 7], [2, 7, 6], [2, 6, 4], [3, 5, 7]];
      wedge.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((t) => t.flatMap((k) => P[k])), 3));
      wedge.computeVertexNormals();
      const bank = new THREE.Mesh(wedge, earth);
      bank.castShadow = bank.receiveShadow = true;
      g.add(bank);
      // heaps: earth beside the bank, gravel and broken stone by the verge
      const heap = (x: number, z: number, r: number, hh: number, m: THREE.Material) => {
        const c = new THREE.Mesh(new THREE.ConeGeometry(r, hh, 9, 2), m);
        const pos = c.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * (0.85 + Math.random() * 0.3), pos.getY(i), pos.getZ(i) * (0.85 + Math.random() * 0.3));
        c.geometry.computeVertexNormals();
        c.position.set(x, hh / 2, z);
        c.castShadow = c.receiveShadow = true;
        g.add(c);
      };
      heap(2.3, RAMP_L - 0.4, 1.3, 1.0, earth); heap(3.4, RAMP_L - 3.2, 1.5, 0.9, stone); heap(2.6, -3.6, 1.1, 0.7, stone); heap(4.2, -1.0, 1.2, 0.8, earth);
      // tar drums, one on its side
      const drumMat = new THREE.MeshStandardMaterial({ color: '#23211f', roughness: 0.6, metalness: 0.3 });
      for (const [x, z, lying] of [[2.9, -6.2, 0], [3.7, -6.0, 0], [3.4, -7.1, 1]] as [number, number, number][]) {
        const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 14), drumMat);
        if (lying) { dr.rotation.z = Math.PI / 2; dr.position.set(x, 0.29, z); } else dr.position.set(x, 0.44, z);
        dr.castShadow = true;
        g.add(dr);
      }
      // barrier boards, red and white, on trestles; the board: "road works in progress"
      const stripes = (() => {
        const cv = document.createElement('canvas');
        cv.width = 256; cv.height = 32;
        const x = cv.getContext('2d')!;
        for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f1eee6' : '#c8281e'; x.fillRect(i * 32, 0, 32, 32); }
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })();
      const boardMat = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.8 }), leg = new THREE.MeshStandardMaterial({ color: '#5b564e', roughness: 0.9 });
      for (const [x, z, ry] of [[2.2, -9.5, 0.15], [4.4, -9.2, -0.1], [5.4, -4, 1.45]] as [number, number, number][]) {
        const b = new THREE.Group();
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.04), boardMat);
        bar.position.y = 0.95;
        b.add(bar);
        for (const sx of [-0.8, 0.8]) for (const sz of [-0.22, 0.22]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.08, 0.05), leg); l.position.set(sx, 0.52, sz); l.rotation.x = sz > 0 ? -0.2 : 0.2; b.add(l); }
        b.position.set(x, 0, z); b.rotation.y = ry;
        b.traverse((o) => { o.castShadow = true; });
        g.add(b);
      }
      const sign = (() => {
        const cv = document.createElement('canvas');
        cv.width = 512; cv.height = 256;
        const x = cv.getContext('2d')!;
        x.fillStyle = '#e8b21c'; x.fillRect(0, 0, 512, 256);
        x.strokeStyle = '#1c1a17'; x.lineWidth = 10; x.strokeRect(8, 8, 496, 240);
        x.fillStyle = '#1c1a17'; x.textAlign = 'center';
        x.font = 'bold 54px sans-serif'; x.fillText('सड़क निर्माण', 256, 92);
        x.font = 'bold 44px sans-serif'; x.fillText('कार्य प्रगति पर है', 256, 152);
        x.font = 'bold 30px sans-serif'; x.fillText('ROAD WORK AHEAD', 256, 214);
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })();
      const sb = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 0.03), [leg, leg, leg, leg, leg, new THREE.MeshStandardMaterial({ map: sign, roughness: 0.7 })]);
      sb.position.set(3.3, 1.35, -12); sb.rotation.y = 0.1;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.4, 0.06), leg);
      post.position.set(3.3, 0.7, -11.97);
      sb.castShadow = post.castShadow = true;
      g.add(sb, post);
      // cones along the edge of the works
      const cone = new THREE.MeshStandardMaterial({ color: '#e2541c', roughness: 0.7 });
      for (const [x, z] of [[1.45, -8], [1.45, -4.5], [1.5, -1.2], [1.55, RAMP_L + 2.2]] as [number, number][]) {
        const k = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.55, 10), cone);
        k.position.set(x, 0.275, z);
        k.castShadow = true;
        g.add(k);
      }
      // (the scooter's way up the bank: nothing of this is solid to it; the heaps and drums beside it are)
      bank.userData.passable = true;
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
      d.shot({ pos: at(foot - 7, RAMP_SIDE - 2.2).setY(1.3), look: at(top - 1, RAMP_SIDE + 1.2).setY(0.6), fov: 44 }, 0);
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
    vansOff(); bombFrom = Infinity; bombs.clear();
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
