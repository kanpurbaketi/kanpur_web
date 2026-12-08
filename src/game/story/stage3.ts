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
   mission 1     the boy is out in the river, crying for help, the current taking him slowly downstream; the two men
                 shoot from the barrage's fence (few hit from there; none under water). Near him he goes under: Srinivas
                 dives (Space) and grabs him (E) before he is lost (25 s), the boy on his back, and swims him back to the
                 steps. Failed: the boy lost, or Srinivas shot down: again from the foot of the steps.
 The kid is the teen Ramu's body made smaller (actors.ts `kid`) until he has his own model.
   mission 2     to the police on his scooter, the boy behind him (stage3b.ts)
 Test starts (?debug&stage=3&from=): 1 the opening; 2 mission 1, in the water at the foot of the steps; 3 mission 2.
*/

/** the Eeco on the barrage: how far along it stops (from its south end), the carriageway nearer the ghat */
const STOP_S = 52, LANE_T = 8.4;
/** where the boy goes over: the downstream fence, a little south of the van */
const THROW_S = 44;
/** where the boy is in the river when the mission starts (the ghat's frame: upstream, out) */
const KID_U = -42, KID_V = 58;
/** he goes under when Srinivas is this near; lost this long after */
const SINK_NEAR = 9, LOST_S = 25;
const KID_SCALE = 1;
/** how far below the surface his feet are, floating (his head and shoulders out): for his 1.40 m */
const KID_FLOAT = 0.94;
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
  men.onHurt = (dmg) => hooks.hurt?.(dmg);
  men.onShot = (muzzle, end) => {
    void playSfx('shot', 0.25);
    // where the shot meets the water: a little white burst
    const k = (muzzle.y - (LEVEL + 0.05)) / Math.max(0.01, muzzle.y - end.y);
    const at = muzzle.clone().lerp(end, Math.min(1.4, Math.max(0, k)));
    if (ganga.onRiver(at.x, at.z)) splash.at(at.x, LEVEL + 0.05, at.z, 0.35);
  };
  const menVisible = (v: boolean) => { men.group.visible = v; };
  menVisible(false);

  // ---- the boy in the river
  type KidState = 'gone' | 'drag' | 'fall' | 'crying' | 'sinking' | 'back' | 'out';
  let kidState: KidState = 'gone';
  const kidPos = new THREE.Vector3();
  let sinkT = 0, cryT = 0;
  const spine = (() => { let b: THREE.Object3D | null = null; return () => { if (!b) ramu.skeleton?.traverse((o) => { if (!b && /Spine2$/.test(o.name)) b = o; }); return b; }; })();
  const sp = new THREE.Vector3(), eu = new THREE.Euler();
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  d.frame.add((dt) => {
    const r = kidA.root;
    if (kidState === 'crying') {
      kidPos.addScaledVector(new THREE.Vector3(ghat.a[0], 0, ghat.a[1]), 0.12 * dt);      // the current takes him downstream
      r.position.set(kidPos.x, LEVEL - KID_FLOAT * KID_SCALE + Math.sin(performance.now() / 260) * 0.08, kidPos.z);
      r.rotation.set(0, Math.atan2(-(ramu.position.x - kidPos.x), -(ramu.position.z - kidPos.z)), 0);
      if ((cryT -= dt) <= 0) { cryT = 2.2 + Math.random() * 1.5; splash.at(kidPos.x, LEVEL + 0.05, kidPos.z, 0.5); }
    } else if (kidState === 'sinking') {
      sinkT += dt;
      r.position.set(kidPos.x, Math.max(LEVEL - 3.6, LEVEL - KID_FLOAT * KID_SCALE - sinkT * 0.5), kidPos.z);
    } else if (kidState === 'back') {
      const b = spine();
      if (!b) return;
      b.getWorldPosition(sp);
      const f = ramu.facing, fx = -Math.sin(f), fz = -Math.cos(f);
      // lying along his back, face down, the arms forward over his shoulders
      r.position.set(sp.x - fx * 0.85, sp.y - 0.02, sp.z - fz * 0.85);
      r.quaternion.setFromEuler(eu.set(Math.PI / 2 - 0.08, f + Math.PI, 0, 'YXZ')).multiply(turn);   // turned round first: face down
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
  if (import.meta.env.DEV) (window as unknown as { __s3: unknown }).__s3 = { kid: kidA.root, kidPos, ghat, get state() { return kidState; }, men };
  const kidCrying = () => {
    kidPos.copy(G(KID_U, KID_V));
    kid.visible = true;
    kidState = 'crying'; sinkT = 0; cryT = 0;
    kid.hold('fall_balance', 1.2);
  };

  // ---- the opening
  if (from <= 1) {
    ramu.sitAt(mySeat[0], 0, mySeat[1], mySeat[2], 'sitting_talking');
    kid.visible = false;
    await opening(d, ramu, { friends, kid, van, putVan, B, G, splash, men, menVisible, setKid: (s) => { kidState = s; } });
  }
  hooks.step(1);

  // ---- mission 1: the boy
  const steps = { top: G(5, -1), foot: G(5, 13) };
  const atSteps = () => { const [u, v] = ghat.local(ramu.position.x, ramu.position.z); return u > -10 && u < 20 && v < 12 && !ramu.swimming; };
  for (; from <= 2;) {
    if (!ramu.swimming) ramu.swimAt(steps.foot.x, steps.foot.z, Math.atan2(-(kidPos.x - steps.foot.x), -(kidPos.z - steps.foot.z)));
    friends.forEach((f) => { f.idle(); });
    friends.forEach((f, i) => { const p = G(-2 + i * 4, -1.6); f.place(p.x, p.z); f.position.y = 0; f.faceTowards(kidPos.x, kidPos.z); });
    kidCrying();
    ramu.swimLoad = 1;
    menVisible(true); menOn = true; men.holdFire = false;
    let failed: string | null = null, grabbed = false;
    const lost = () => kidState === 'sinking' && sinkT > LOST_S;
    const why = () => (hooks.knockedOut?.() ? 'fail.s3.shot' : lost() ? 'fail.s3.kid' : null);
    d.prompt = {
      key: 'act.grab_kid',
      when: () => kidState === 'sinking' && ramu.under && ramu.position.distanceTo(kidA.root.position) < 2.2,
      act: () => { grabbed = true; kidState = 'back'; kid.hold('hang_idle'); ramu.swimLoad = 0.75; void d.say('srinivas', null, 'holdon'); },
    };
    const kidAt = (): [number, number] => [kidA.root.position.x, kidA.root.position.z];
    let helpT = 0;
    const help = (dt: number) => { if (kidState === 'crying' && (helpT -= dt) <= 0) { helpT = 7; void d.say('kid', kid.face, 'help'); } };
    d.frame.add(help);
    await d.mission(1, 'm.s3.kid', [
      {
        at: kidAt, hint: 'm.s3.kid.h1',
        done: (x, z) => {
          if (why()) return !!(failed = why());
          if (Math.hypot(x - kidPos.x, z - kidPos.z) < SINK_NEAR) { kidState = 'sinking'; sinkT = 0; kid.hold('falling', 0.5); return true; }
          return false;
        },
      },
      { at: kidAt, hint: 'm.s3.kid.h2', done: () => grabbed || !!(failed = why()) },
      { at: [steps.top.x, steps.top.z], hint: 'm.s3.kid.h3', done: () => { if (grabbed && atSteps()) { setDown(); return true; } return !!(failed = why()); } },
    ]);
    d.frame.delete(help);
    d.prompt = null;
    if (!failed) break;
    hooks.note(failed);
    menOn = false; men.holdFire = true;
    kidState = 'gone';
    await d.wait(1.5);
    await d.until(() => !hooks.knockedOut?.());     // (a knockout ends with him stood at the spawn: in the water after that)
    await d.wait(0.2);
    ramu.swimAt(steps.foot.x, steps.foot.z, 0);
  }
  menOn = false; men.holdFire = true;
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
  splash: Splashes; men: Daakus; menVisible: (v: boolean) => void; setKid: (s: 'gone' | 'drag' | 'fall' | 'crying') => void;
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
    await d.wait(1.2);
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
