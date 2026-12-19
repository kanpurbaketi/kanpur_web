import * as THREE from 'three';
import type { Ramu } from '../../player/ramu';
import { makeActors, type Actor } from '../../world/actors';
import type { KohnaThana } from '../../world/kohnaThana';
import type { AtalGhat } from '../../world/atalGhat';
import type { Barrage } from '../../world/barrage';
import { LEVEL, type Ganga } from '../../world/ganga';
import { gltfLoader } from '../../world/gltf';
import { Person } from '../../world/person';
import { Splashes } from '../../world/splash';
import { Logs, makeSnag } from '../../world/logs';
import { T_DOWN } from '../../world/barrage';
import { findBone } from '../../world/handProp';
import { Daakus } from '../daakus';
import type { Director } from './director';
import { playSfx } from './sfx';
import type { StoryHooks } from './stage1';
import { ride } from './stage3b';
import type { MapData } from '../../world/types';

/*
 Stage 3 (plans/14-stage3-srinivas.md): Srinivas at Atal Ghat. Built so far:
   the opening   tea on the benches by the stall with three friends, talking about life; a white Eeco stops on the barrage,
                 two masked men drag a schoolboy out of it to the downstream fence and throw him in; "Dada, wo dekho!";
                 Srinivas up to the top of the steps, "Har Har Mahadev!" (one knee up, both arms to the sky: his rig's
                 mahadev), down the steps at a run and into the river (Run To Dive)
   mission 1     the river runs hard to the barrage. The boy has come up by a dead tree caught on one of its piers and
                 hangs on to a bough. A cut: Srinivas well out in the stream, the current taking him to the barrage. He
                 swims to the boy and takes him on his back (E), the two men shooting from the fence above (none under
                 water); then back against the current, logs coming down at him with it (round them, or under: Space);
                 clear of them, a cut to the ghat: the last of it to the steps. Shot down: again (from the boy, if he
                 had him).
 The kid is the teen Ramu's body made smaller (actors.ts `kid`) until he has his own model.
   mission 2     to the police on his scooter, the boy behind him (stage3b.ts)
 Test starts (?debug&stage=3&from=): 1 the opening; 2 mission 1, in the water at the foot of the steps; 3 mission 2.
*/

/** the Eeco on the barrage: how far along it stops (from its south end), the carriageway nearer the ghat */
const STOP_S = 52, LANE_T = 8.4;
/** where the boy goes over: the downstream fence, a little south of the van */
const THROW_S = 44;
/** the dead tree caught on the pier by where he went in: its foot against the pier's tail, its end out in the river (the barrage's frame) */
const SNAG_FOOT: [number, number] = [37.9, 24.5], SNAG_TIP: [number, number] = [45.5, 32.5];
/** the mission starts with Srinivas this far from the boy (m, up the river toward the ghat); with the boy on his back he
 * has to make this much of it back against the current before the cut to the ghat */
const SWIM_FROM = 105, SWIM_BACK = 80;
/** the current (m/s) by the barrage; it eases off this far up the river (m from the barrage's face) */
const CURRENT = 1.15, CURRENT_REACH = 280;
/** the men on the barrage: their shots' damage scaled by this (he is in the water a long while) */
const MEN_DMG = 0.55;
/** a log: what it costs him, how often one is put in (s, least and most), how far ahead (m) */
const LOG_DMG = 9, LOG_EVERY: [number, number] = [1.5, 2.9], LOG_AHEAD = 44;
const KID_SCALE = 1;
/** the Eeco's model: front +z */
const VAN_SEAT = new THREE.Vector3(1.3, 0, -0.35);

export async function stage3(d: Director, ramu: Ramu, ghat: AtalGhat, barrage: Barrage, ganga: Ganga, map: MapData, hooks: StoryHooks, from = 0, thana: KohnaThana | null = null): Promise<void> {
  const world = ghat.group.parent!;
  const splash = new Splashes();
  world.add(splash.group);
  d.frame.add((dt) => splash.update(dt));
  const B = (s: number, t: number, y = 0) => { const [x, z] = barrage.at(s, t); return new THREE.Vector3(x, y, z); };
  const G = (u: number, v: number, y = 0) => { const [x, z] = ghat.at(u, v); return new THREE.Vector3(x, y, z); };

  // ---- the cast: three friends, the boy, the van (the masked men are Daakus: they shoot)
  const [[f1], [f2], [f3], [kidA]] = await Promise.all([makeActors('uncle', 1, false, ['']), makeActors('buddha', 1), makeActors('uncle', 1, false, ['uncle_e']), makeActors('kid', 1)]);
  const friends = [f1, f2, f3].map((a) => { world.add(a.root); return new Person(a, 0, 0, 0, 0); });
  world.add(kidA.root);
  kidA.root.scale.setScalar(KID_SCALE);
  const kid = new Person(kidA, 0, 0, 0, 0);
  kid.talkClip = null;
  const van = (await gltfLoader().loadAsync('models/eeco.glb')).scene;
  van.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.name === 'paint') { m.material = mat.clone(); (m.material as THREE.MeshStandardMaterial).color.set('#ecebe4'); }
  });
  world.add(van);
  const south = Math.atan2(-barrage.d[0], -barrage.d[1]);            // the van's heading (its front +z) driving south
  const putVan = (s: number) => { van.position.copy(B(s, LANE_T)); van.rotation.set(0, south, 0); };
  putVan(STOP_S);
  for (const p of [...friends, kid]) d.frame.add((dt) => p.update(dt));

  // the benches: two seats each; Srinivas on the second's left
  const [b1, b2] = ghat.spots.benches;
  const seatAt = (b: [number, number, number], side: number): [number, number, number] => {
    const ax = ghat.a[0] * side, az = ghat.a[1] * side, bx = ghat.n[0] * -0.12, bz = ghat.n[1] * -0.12;
    return [b[0] + ax + bx, b[1] + az + bz, b[2]];
  };
  const seats = [seatAt(b1, -0.5), seatAt(b1, 0.5), seatAt(b2, 0.5)];
  const mySeat = seatAt(b2, -0.5);
  const sitFriends = () => friends.forEach((f, i) => { f.visible = true; f.place(seats[i][0], seats[i][1], seats[i][2]); f.position.y = 0; f.hold('sitting_talking'); });
  sitFriends();

  // ---- the masked men: two at the fence where the boy went over, holding their fire until the mission
  const combatWorld = hooks.solid?.();
  if (!combatWorld) throw new Error('stage 3: no collision world');
  const fence = [B(THROW_S - 1.5, 13.2), B(THROW_S + 2, 13.2)];
  const ghatward = Math.atan2(-(G(0, 30).x - fence[0].x), -(G(0, 30).z - fence[0].z));
  const men = await Daakus.placed(combatWorld, ramu, fence.map((p) => ({ x: p.x, z: p.z, heading: ghatward, stay: true })));
  men.sightRange = 900; men.shootRange = 900; men.holdFire = true;
  world.add(men.group);
  let menOn = false;
  d.frame.add((dt) => { if (!men.group.visible) return; men.blind = !menOn || ramu.under || !ramu.swimming; men.update(dt); });
  men.onHurt = (dmg) => hooks.hurt?.(Math.max(1, Math.round(dmg * MEN_DMG)));
  men.onShot = (muzzle, end) => {
    void playSfx('shot', 0.25);
    // where the shot meets the water: a little white burst
    const k = (muzzle.y - (LEVEL + 0.05)) / Math.max(0.01, muzzle.y - end.y);
    const at = muzzle.clone().lerp(end, Math.min(1.4, Math.max(0, k)));
    if (ganga.onRiver(at.x, at.z)) splash.at(at.x, LEVEL + 0.05, at.z, 0.35);
  };
  const menVisible = (v: boolean) => { men.group.visible = v; };
  menVisible(false);

  // ---- the river: it runs to the barrage, hard by it; the dead tree on the pier; the logs it brings down
  const flow: [number, number] = [-barrage.p[0], -barrage.p[1]];
  ramu.stream = (x, z) => {
    const dFace = barrage.local(x, z)[1] - T_DOWN;
    // (slack right under the barrage's face, so he is not held against it; easing off up the river)
    const k = CURRENT * Math.max(0.2, Math.min(1, dFace / 12)) * Math.max(0.22, Math.min(1, 1 - (dFace - CURRENT_REACH) / 160));
    return [flow[0] * k, flow[1] * k];
  };
  const snag = makeSnag(B(SNAG_FOOT[0], SNAG_FOOT[1]), B(SNAG_TIP[0], SNAG_TIP[1]), LEVEL);
  world.add(snag.group);
  const logs = new Logs(LEVEL);
  world.add(logs.group);
  let logsOn = false, logT = 2, logTold = false;
  /** up the river from the boy, straight out from the barrage (the bank bends in toward the ghat: the open water is
   * this way): the way he comes, and goes back */
  const upRiver = new THREE.Vector3(barrage.p[0], 0, barrage.p[1]);
  const across = new THREE.Vector3(-upRiver.z, 0, upRiver.x);
  const upFrom = (m: number, side = 0) => new THREE.Vector3(snag.hold.x + upRiver.x * m + across.x * side, 0, snag.hold.z + upRiver.z * m + across.z * side);
  /** how far up the river from the boy a place is */
  const upOf = (x: number, z: number) => (x - snag.hold.x) * upRiver.x + (z - snag.hold.z) * upRiver.z;
  d.frame.add((dt) => {
    logs.update(dt, (x, z) => barrage.local(x, z)[1] < T_DOWN + 3 || !ganga.onRiver(x, z));
    if (!logsOn || !ramu.swimming) return;
    const p = ramu.position;
    if ((logT -= dt) <= 0) {
      logT = LOG_EVERY[0] + Math.random() * (LOG_EVERY[1] - LOG_EVERY[0]);
      // most at him (where he is across the river now), some to one side: he has to keep looking
      const my = (p.x - snag.hold.x) * across.x + (p.z - snag.hold.z) * across.z;
      const side = my + (Math.random() < 0.6 ? (Math.random() - 0.5) * 2.4 : (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 5));
      const at = upFrom(upOf(p.x, p.z) + LOG_AHEAD + Math.random() * 10, side);
      if (ganga.onRiver(at.x, at.z) && ganga.heightAt(at.x, at.z) < LEVEL - 1) {
        const v = 2.0 + Math.random() * 1.3;
        logs.spawn(at.x, at.z, -upRiver.x * v, -upRiver.z * v, Math.atan2(across.x, across.z) + (Math.random() - 0.5) * 1.1);
      }
    }
    // one reaches him (not when he is well under it)
    if (ramu.under && p.y < LEVEL - 1.45) return;
    const hit = logs.hits(p.x, p.z, 0.42);
    if (!hit) return;
    hooks.hurt?.(LOG_DMG);
    ramu.vel.x += hit.vx * 1.5; ramu.vel.z += hit.vz * 1.5;
    splash.at(p.x, LEVEL + 0.05, p.z, 1.1);
    void playSfx('thud', 0.8);
    if (!logTold) { logTold = true; hooks.note('m.s3.kid.log'); }
  });

  // ---- the boy
  type KidState = 'gone' | 'drag' | 'fall' | 'cling' | 'back' | 'out';
  let kidState: KidState = 'gone';
  const kidPos = new THREE.Vector3(snag.hold.x, 0, snag.hold.z);
  let cryT = 0, reach = 1.2;
  const spine = (() => { let b: THREE.Object3D | null = null; return () => { if (!b) ramu.skeleton?.traverse((o) => { if (!b && /Spine2$/.test(o.name)) b = o; }); return b; }; })();
  const sp = new THREE.Vector3(), eu = new THREE.Euler(), hp = new THREE.Vector3();
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const kidHand = findBone(kidA.root, 'RightHand');
  d.frame.add((dt) => {
    const r = kidA.root;
    if (kidState === 'cling') {
      // hanging from the bough by both hands, in the water to his chest, the current pulling his legs to the barrage
      if (kidHand) { kidHand.getWorldPosition(hp); const up = hp.y - r.position.y; if (up > 0.8 && up < 1.9) reach += (up - reach) * Math.min(1, dt * 4); }
      r.position.set(kidPos.x, snag.hold.y - reach + Math.sin(performance.now() / 300) * 0.035, kidPos.z);
      r.rotation.set(0.22, Math.atan2(-upRiver.x, -upRiver.z), 0, 'YXZ');
      if ((cryT -= dt) <= 0) { cryT = 1.6 + Math.random() * 1.2; splash.at(kidPos.x - upRiver.x * 0.5, LEVEL + 0.05, kidPos.z - upRiver.z * 0.5, 0.45); }
    } else if (kidState === 'back') {
      const b = spine();
      if (!b) return;
      b.getWorldPosition(sp);
      const f = ramu.facing, fx = -Math.sin(f), fz = -Math.cos(f);
      // lying along his back, face down, the arms forward over his shoulders
      // (Srinivas swims with his body under: the boy rides higher than his back, his head and shoulders out of the water)
      r.position.set(sp.x - fx * 0.85, sp.y - 0.05, sp.z - fz * 0.85);
      r.quaternion.setFromEuler(eu.set(Math.PI / 2 - 0.2, f + Math.PI, 0, 'YXZ')).multiply(turn);   // turned round first: face down
    }
  });
  // out on the steps: set down beside him, on his feet
  const setDown = () => {
    kidState = 'out';
    const f = ramu.facing, rx = Math.cos(f), rz = -Math.sin(f);          // his right
    const x = ramu.position.x + rx * 0.8, z = ramu.position.z + rz * 0.8;
    const r = kidA.root;
    r.quaternion.identity();
    kid.place(x, z);
    kid.position.y = combatWorld.floorAt(x, z, ramu.position.y + 0.5);
    kid.faceTowards(ramu.position.x, ramu.position.z);
    kid.idle();
  };
  if (import.meta.env.DEV) (window as unknown as { __s3: unknown }).__s3 = { kid: kidA.root, kidPos, ghat, get state() { return kidState; }, men, logs, snag, upFrom, upOf };
  const kidCling = () => {
    kid.visible = true;
    kidA.root.quaternion.identity();
    kidState = 'cling'; cryT = 0;
    kid.hold('hang_idle', 1);
  };

  // ---- the opening
  if (from <= 1) {
    ramu.sitAt(mySeat[0], 0, mySeat[1], mySeat[2], 'sitting_talking');
    kid.visible = false;
    await opening(d, ramu, { friends, kid, van, putVan, B, G, splash, men, menVisible, setKid: (s) => { kidState = s; }, kidCling, hold: snag.hold, upRiver });
  }
  hooks.step(1);

  // ---- mission 1: the boy
  const steps = { top: G(5, -1), foot: G(5, 13) };
  const atSteps = () => { const [u, v] = ghat.local(ramu.position.x, ramu.position.z); return u > -10 && u < 20 && v < 12 && !ramu.swimming; };
  const start = upFrom(SWIM_FROM), backTo = upFrom(SWIM_BACK);
  const facing = (to: THREE.Vector3, at: THREE.Vector3) => Math.atan2(-(to.x - at.x), -(to.z - at.z));
  let grabbed = false;
  if (from <= 2) {
    friends.forEach((f) => { f.idle(); });
    friends.forEach((f, i) => { const p = G(-2 + i * 4, -1.6); f.place(p.x, p.z); f.position.y = 0; f.faceTowards(kidPos.x, kidPos.z); });
    await d.fade(1, from <= 1 ? 0.5 : 0);
  }
  for (; from <= 2;) {
    // (a cut: he has swum most of the way; or, again with the boy on his back, from the tree)
    if (grabbed) {
      const p = upFrom(2.5);
      ramu.swimAt(p.x, p.z, ramu.yaw = facing(backTo, p));
      kidA.root.quaternion.identity();
      kidState = 'back'; kid.hold('hang_idle');
      ramu.swimLoad = 0.9;
    } else {
      ramu.swimAt(start.x, start.z, ramu.yaw = facing(kidPos, start));
      kidCling();
      ramu.swimLoad = 1;
    }
    logs.clear(); logsOn = grabbed; logT = 1.5;
    menVisible(true); menOn = true; men.holdFire = false;
    void d.fade(0, 0.6);
    let failed: string | null = null;
    const why = () => (hooks.knockedOut?.() ? 'fail.s3.shot' : null);
    d.prompt = {
      key: 'act.grab_kid',
      when: () => kidState === 'cling' && ramu.swimming && Math.hypot(ramu.position.x - kidPos.x, ramu.position.z - kidPos.z) < 2.9,
      act: () => { grabbed = true; kidState = 'back'; kid.hold('hang_idle'); ramu.swimLoad = 0.9; logsOn = true; logT = 2.5; void d.say('srinivas', null, 'holdon'); },
    };
    let helpT = 0;
    const help = (dt: number) => { if (kidState === 'cling' && (helpT -= dt) <= 0) { helpT = 7; void d.say('kid', kid.face, 'help'); } };
    d.frame.add(help);
    await d.mission(1, 'm.s3.kid', [
      ...(grabbed ? [] : [{ at: (): [number, number] => [kidPos.x, kidPos.z], hint: 'm.s3.kid.h1', done: () => grabbed || !!(failed = why()) }]),
      { at: [backTo.x, backTo.z] as [number, number], hint: 'm.s3.kid.h2', done: (x: number, z: number) => !!(failed = why()) || (grabbed && upOf(x, z) >= SWIM_BACK) },
    ]);
    d.frame.delete(help);
    d.prompt = null;
    menOn = false; men.holdFire = true; logsOn = false;
    if (!failed) break;
    hooks.note(failed);
    await d.wait(1.5);
    await d.until(() => !hooks.knockedOut?.());     // (a knockout ends with him stood at the spawn: in the water after that)
    await d.fade(1, 0.4);
  }
  if (from <= 2) {
    // clear of the logs: a cut to the ghat, the last of it to the steps
    await d.fade(1, 0.6);
    logs.clear();
    const near = G(5, 13 + 24);
    ramu.swimAt(near.x, near.z, ramu.yaw = facing(steps.foot, near));
    void d.fade(0, 0.7);
    await d.mission(1, 'm.s3.kid', [{ at: [steps.top.x, steps.top.z], hint: 'm.s3.kid.h3', done: () => { if (atSteps()) { setDown(); return true; } return false; } }]);
  }
  ramu.swimLoad = 1;
  if (from <= 2) {
    hooks.step(2);
    hooks.note('m.s3.kid.done');
    await d.wait(1.5);
  } else kidState = 'out';

  // ---- mission 2: to the police on the scooter (stage3b.ts)
  await ride(d, ramu, { ghat, barrage, map, kid, van, men, menVisible, thana }, hooks, from);
}

interface OpeningCast {
  friends: Person[]; kid: Person; van: THREE.Object3D; putVan: (s: number) => void;
  B: (s: number, t: number, y?: number) => THREE.Vector3; G: (u: number, v: number, y?: number) => THREE.Vector3;
  splash: Splashes; men: Daakus; menVisible: (v: boolean) => void; setKid: (s: 'gone' | 'drag' | 'fall') => void;
  /** the boy at the dead tree, holding on; where his hands are; the way up the river from there */
  kidCling: () => void; hold: THREE.Vector3; upRiver: THREE.Vector3;
}

/** beats 1-5: tea, the van, the boy thrown in, "Har Har Mahadev", the dive */
async function opening(d: Director, ramu: Ramu, c: OpeningCast): Promise<void> {
  const { friends, kid, B, G, splash } = c;
  const [f1, f2, f3] = friends;
  await d.scene(async () => {
    // tea: the benches from in front (the river behind the camera), then closer on them as they talk
    d.shot({ pos: G(-24, -3, 1.4), look: G(-24.5, -12.5, 0.9), fov: 50 }, 0);
    for (const f of friends) f.lookAt(ramu);
    await d.say('friend', f1.face, 'chat1');
    f1.lookAt(null);
    d.shot(d.front(ramu, { dist: 1.6, side: 0.3, drop: 0.1, fov: 40 }), 0);
    await d.say('srinivas', null, 'chat2');
    d.shot({ pos: G(-27, -6, 1.3), look: G(-25, -12.3, 1.0), fov: 42 }, 0);
    await d.say('friend', f2.face, 'chat3');
    await d.say('friend', f3.face, 'chat4');
    for (const f of friends) f.lookAt(null);
    // the barrage: the van comes down it and stops; two men drag the boy out to the fence
    c.menVisible(true);
    c.men.group.visible = false;
    c.putVan(STOP_S + 80);
    d.shot({ pos: B(STOP_S - 7, 13.4, 1.5), look: B(STOP_S + 25, LANE_T, 0.7), fov: 45 }, 0);
    await d.tween(4.0, (k) => c.putVan(STOP_S + 80 * (1 - k) * (1 - k)));
    c.putVan(STOP_S);
    c.men.group.visible = true;
    kid.visible = true;
    c.setKid('drag');
    const door = c.van.localToWorld(VAN_SEAT.clone());
    kid.place(door.x, door.z);
    kid.position.y = 0;
    kid.hold('fall_balance', 1.4);
    d.shot({ pos: B(THROW_S - 7, 10.6, 1.7), look: B(THROW_S + 2, 12.6, 0.9), fov: 48 }, 0);
    await d.wait(1.0);
    const edge = B(THROW_S, 13.9);
    await d.tween(2.4, (k) => { kid.position.set(door.x + (edge.x - door.x) * k, 0, door.z + (edge.z - door.z) * k); kid.faceTowards(edge.x, edge.z); });
    // "Dada, wo dekho!"
    f3.gesture('angry_point', 'look', 2.2);
    f3.faceTowards(edge.x, edge.z);
    d.shot({ pos: G(-20, -4, 1.4), look: new THREE.Vector3(f3.position.x, 1.1, f3.position.z), fov: 24 }, 0);
    await d.say('friend', f3.face, 'look');
    for (const f of friends) f.lookAt(edge);
    // over the fence: lifted, thrown, the long fall, the splash
    d.shot({ pos: B(THROW_S + 3, 29, -4.6), look: B(THROW_S, 16, -1.8), fov: 50 }, 0);
    c.setKid('fall');
    kid.hold('falling', 1);
    const top = B(THROW_S, 14.6, 1.7), water = B(THROW_S + 1, 20.5, LEVEL - 0.6);
    await d.tween(0.6, (k) => { kid.position.set(edge.x + (top.x - edge.x) * k, 1.7 * Math.sin(k * Math.PI / 2), edge.z + (top.z - edge.z) * k); });
    await d.tween(1.5, (k) => {
      const y = 1.7 + 2.2 * k - (1.7 + 2.2 - (LEVEL - 0.6)) * k * k;
      kid.position.set(top.x + (water.x - top.x) * k, y, top.z + (water.z - top.z) * k);
      rootOf(kid).rotation.x = -k * 1.2;
    });
    splash.at(water.x, LEVEL + 0.05, water.z, 1.4);
    void playSfx('thud', 0.6);
    kid.visible = false;
    rootOf(kid).rotation.x = 0;
    c.setKid('gone');
    await d.wait(0.9);
    // he comes up by a dead tree the river has left against the pier, and gets hold of a bough
    c.kidCling();
    splash.at(c.hold.x, LEVEL + 0.05, c.hold.z, 0.9);
    d.shot({ pos: c.hold.clone().addScaledVector(c.upRiver, 5.5).add(new THREE.Vector3(-c.upRiver.z * 2.2, 0.7, c.upRiver.x * 2.2)), look: c.hold.clone().add(new THREE.Vector3(0, -0.25, 0)), fov: 38 }, 0);
    await d.wait(0.5);
    await d.say('kid', kid.face, 'help');
    // Srinivas: up, to the top of the steps, "Har Har Mahadev!"
    const top2 = G(5, -0.4);
    ramu.standUp(top2.x, top2.z, 0);
    ramu.faceTowards(G(5, 20).x, G(5, 20).z);
    for (const f of friends) { f.idle(); f.lookAt(ramu); }
    ramu.sitAt(top2.x, 0, top2.z, ramu.facing, 'mahadev');
    d.shot(d.front(ramu, { dist: 4.2, side: 1.2, up: -0.6, drop: 0.5, fov: 42 }), 0);
    await d.wait(0.9);
    await d.say('srinivas', null, 'mahadev');
    // down the steps at a run, and in
    d.shot({ pos: G(16, 4, 0.5), look: G(5, 8, -3.5), fov: 50 }, 0);
    const run0 = G(5, -0.4), run1 = G(5, 8.2, -4.8);
    ramu.sitAt(run0.x, 0, run0.z, ramu.facing, 'run');
    await d.tween(1.3, (k) => ramu.sitAt(run0.x + (run1.x - run0.x) * k, -(Math.floor(k * 8.2 / 0.55)) * 0.3, run0.z + (run1.z - run0.z) * k, ramu.facing, 'run'));
    const fall = G(5, 15, LEVEL - 0.4);
    ramu.sitAt(run1.x, run1.y, run1.z, ramu.facing, 'dive');
    await d.tween(1.0, (k) => {
      const y = -4.8 + 1.2 * Math.sin(k * Math.PI) + (LEVEL - 0.4 + 4.8) * k * k;
      ramu.sitAt(run1.x + (fall.x - run1.x) * k, y, run1.z + (fall.z - run1.z) * k, ramu.facing, 'dive');
    });
    splash.at(fall.x, LEVEL + 0.05, fall.z, 2);
    void playSfx('thud', 0.8);
    ramu.swimAt(fall.x, fall.z, ramu.facing);
    await d.wait(0.6);
  });
  for (const f of friends) f.lookAt(null);
  c.men.group.visible = true;
}

const rootOf = (p: Person): THREE.Object3D => (p.actor as Actor).root;
