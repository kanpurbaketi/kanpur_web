import { studioScene } from '../../studio/apply';
import * as THREE from 'three';
import { gunInFist } from '../../player/gun';
import type { Ramu } from '../../player/ramu';
import { Rider } from '../../player/rider';
import { makeActors } from '../../world/actors';
import { AtmBooth } from '../../world/atmBooth';
import { buildEidgahRow } from '../../world/eidgahRow';
import { findBone } from '../../world/handProp';
import { Person } from '../../world/person';
import { buildHome, HOME_DOOR } from '../../world/srinivasHome';
import type { MapData } from '../../world/types';
import { Boxing, type Ring } from '../boxing';
import type { Shot } from './cutcam';
import type { Director } from './director';
import { hangUp, ring as phoneRing } from './phone';
import { audio, playSfx } from './sfx';
import { BossRoom, Crowd, Tail, wearChappals } from './stage5b';
import { kurtaOn, maskOn } from '../../world/clothShell';
import { t } from '../../i18n';
import type { StoryBike, StoryHooks } from './stage1';

/*
 Stage 5 (the user's script, 2026-12-19): Srinivas and the ATM. Harsh Nagar and Arya Nagar, by day.
   the opening  at his door, his wife: money from the ATM, the children's fees are due
   mission 1    on his scooter to the ATM in Arya Nagar (src/world/atmBooth.ts). In, the PIN, the notes come out; two
                men come in behind him, cloth over their mouths, a desi katta each, one at his head. "Tauji, o Tauji":
                he looks up at the CCTV camera for the voice. He will not put his hands up; he takes out his gutka,
                makes it, puts it in his mouth. "Thok do."
   mission 2    his fighting skill (src/game/boxing.ts): spit in the face of the one who takes aim; block each blow with
                its own button, then hit back. Taught the first time each comes, then on his own. Both men down to
                their last blow, each one's last sends him through the glass door on to the road
   mission 3    home, the money to his wife
 `from`: 0 the stage from its start; else a test start (src/game/stages.ts TEST_STARTS[5]): 2 mission 1, 3 at the ATM,
 4 the fight, 5 mission 3.
*/

const P = (x: number, z: number, y = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);
const _q = new THREE.Quaternion(), _X = new THREE.Vector3(1, 0, 0), _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

/** a desi katta: a length of pipe on a rough steel frame, a wooden grip (its origin in the fist, the barrel along +z) */
function katta(): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#3b3d40', roughness: 0.55, metalness: 0.8 });
  const wood = new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.85 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.19, 8), steel);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.035, 0.115);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.04, 0.085), steel);
  frame.position.set(0, 0.022, 0.03);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.1, 0.036), wood);
  grip.position.set(0, -0.035, -0.012);
  grip.rotation.x = -0.3;
  const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.026, 0.012), steel);
  hammer.position.set(0, 0.05, -0.012);
  g.add(barrel, frame, grip, hammer);
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
}

/** a key's beep (the ATM's pad) */
function beep(hz = 1180, secs = 0.07): void {
  try {
    const a = audio(), o = a.createOscillator(), v = a.createGain();
    o.type = 'square'; o.frequency.value = hz;
    v.gain.setValueAtTime(0.035, a.currentTime);
    v.gain.exponentialRampToValueAtTime(0.0008, a.currentTime + secs);
    o.connect(v).connect(a.destination);
    o.start(); o.stop(a.currentTime + secs);
  } catch { /* no sound yet */ }
}

export async function stage5(d: Director, ramu: Ramu, map: MapData, hooks: StoryHooks, scene: THREE.Object3D, from = 0): Promise<void> {
  void map;
  const solid = hooks.solid?.() ?? null;
  scene.add(buildHome(solid));
  scene.add(buildEidgahRow(solid));
  const booth = new AtmBooth(solid);
  scene.add(booth.group);
  d.frame.add((dt) => booth.update(dt));

  // ---- the places
  const lane: [number, number] = [HOME_DOOR[0], HOME_DOOR[1] - 1.9];            // outside the red door
  const scooterAt: [number, number] = [HOME_DOOR[0] + 2.6, HOME_DOOR[1] - 2.0];
  const front: [number, number] = [HOME_DOOR[0], HOME_DOOR[1] - 3.6];
  const park: [number, number] = [booth.park.x, booth.park.z];
  const roadH = booth.out + Math.PI / 2;                                         // (a vehicle's heading along the road past the booth)
  hooks.keepTrafficOff?.(scooterAt[0], scooterAt[1], 10);
  hooks.keepTrafficOff?.(booth.front.x, booth.front.z, 17);

  const bike: StoryBike | null = hooks.bike?.(scooterAt[0], scooterAt[1], -Math.PI / 2, 'scooter') ?? null;
  const here = (): [number, number] => (bike?.on ? [bike.x, bike.z] : [ramu.position.x, ramu.position.z]);
  const near = (p: [number, number], r: number) => dist(here()[0], here()[1], p[0], p[1]) < r;

  // ---- the cast: his wife at the door, the two men (out of sight until the ATM)
  // (the two men in what anybody wears, a shirt and trousers; a cloth tied over the mouth and nose of each: put on below)
  const [[wa], ma, crowd, tail, room] = await Promise.all([makeActors('aunty', 1), makeActors('uncle', 2, false, ['uncle_c', 'uncle_e']),
    Crowd.make(scene), Tail.make(scene), BossRoom.make(scene, booth.front.x, booth.front.z)]);
  d.frame.add(wearChappals(ramu, scene));
  ma.forEach((a, i) => maskOn(a.root, i ? '#3a2f2a' : '#2b2f36'));
  // his kurta for the market (on once his body has loaded); off for the news, filmed at the ghat on the day
  let kurta: THREE.Object3D | null = null;
  const dress = (): void => { if (!kurta && ramu.skeleton) kurta = kurtaOn(ramu.skeleton); if (kurta) d.frame.delete(dress); };
  d.frame.add(dress);
  const kurtaWorn = (on: boolean): void => { if (kurta) kurta.visible = on; };
  d.frame.add((dt) => { crowd.update(dt); tail.update(dt); room.update(dt); });
  // the man on the old motorcycle: by the kerb past the booth, turned to its door
  const along = booth.at(1, 0).sub(booth.at(0, 0)), outward = booth.at(0, 0).sub(booth.at(0, 1));
  const tailAt = booth.at(8.6, 2.75);
  tail.put(tailAt.x, tailAt.z, -along.x, -along.z);
  // where the market's people come from: up and down the road
  const starts = [booth.at(-10, 2.5), booth.at(9.5, 1.6), booth.at(-8, -3.5), booth.at(11, -3)];
  const wife = new Person(wa, HOME_DOOR[0] - 0.15, 0, HOME_DOOR[1] - 0.55, 0);
  wife.talkClip = 'talk';
  scene.add(wa.root);
  const men = ma.map((a) => { scene.add(a.root); const p = new Person(a, 0, 0, 0, 0); p.visible = false; return p; });
  for (const p of [wife, ...men]) d.frame.add((dt) => p.update(dt));
  // ... a katta in each one's right fist
  const guns = men.map((p) => {
    const g = katta();
    g.visible = false;
    scene.add(g);
    return { g, held: true, rig: new Rider(p.actor.root.children[0]), hand: findBone(p.actor.root, 'RightHand'), arm: findBone(p.actor.root, 'RightForeArm'), index: findBone(p.actor.root, 'RightHandIndex1'), fwd: new THREE.Vector3(0, 0, 1) };
  });
  d.frame.add(() => {
    men.forEach((p, i) => {
      const k = guns[i];
      if (!k.held) return;
      k.g.visible = p.visible;
      if (!p.visible || !k.hand) return;
      p.actor.root.updateMatrixWorld(true);
      k.rig.grip('Right', 1);
      const f = gunInFist(k.rig, k.hand, k.index);
      if (!f) return;
      // the barrel along his forearm (the clips' wrists are not a pistol's), its top up
      const fwd = k.arm ? k.hand.getWorldPosition(_a).sub(k.arm.getWorldPosition(_b)).normalize() : f.fwd;
      const up = _b.set(0, 1, 0).addScaledVector(fwd, -fwd.y).normalize();
      k.g.position.copy(f.fist);
      k.g.quaternion.setFromRotationMatrix(_m.makeBasis(new THREE.Vector3().crossVectors(up, fwd), up, fwd));
      k.fwd.copy(fwd);
    });
  });
  // the katta's flash
  const flash = new THREE.PointLight('#ffd9a0', 0, 7, 1.5);
  scene.add(flash);
  let flashT = 0;
  d.frame.add((dt) => { flashT = Math.max(0, flashT - dt); flash.intensity = flashT > 0 ? 60 : 0; });
  const fire = (i: number): void => {
    flash.position.copy(guns[i].g.position).addScaledVector(guns[i].fwd, 0.25);
    flashT = 0.07;
    void playSfx('shot', 0.9);
  };

  // ---- he looks up (at the CCTV dome): the head and neck tipped back over the clip's pose
  let lookUp = 0, lookUpTo = 0, headBones: THREE.Object3D[] | null = null;
  d.frame.add((dt) => {
    lookUp += (lookUpTo - lookUp) * Math.min(1, dt * 6);
    if (lookUp < 0.01) return;
    if (!headBones) { const l: THREE.Object3D[] = []; ramu.skeleton?.traverse((o) => { if (/(Neck|Head)$/.test(o.name)) l.push(o); }); headBones = l; }
    for (const b of headBones) b.quaternion.premultiply(_q.setFromAxisAngle(_X, -lookUp * 0.42));
  });

  /** he walks (a scene moves him) to a place, and stands there facing `face` (or the way he came) */
  const walkMe = async (to: THREE.Vector3, face?: number, speed = 1.3): Promise<void> => {
    const x0 = ramu.position.x, z0 = ramu.position.z, dx = to.x - x0, dz = to.z - z0, len = Math.hypot(dx, dz);
    const ry = Math.atan2(-dx, -dz);
    if (len > 0.05) await d.tween(Math.max(0.3, len / speed), (k) => ramu.sitAt(x0 + dx * k, 0, z0 + dz * k, ry, 'walk'));
    ramu.sitAt(to.x, 0, to.z, face ?? ry, 'idle');
  };
  const walkP = async (p: Person, to: THREE.Vector3, speed = 1.5): Promise<void> => {
    p.walkTo(to.x, to.z, speed);
    await d.until(() => !p.walking || d.skipped);
    p.place(to.x, to.z);
  };
  if (import.meta.env.DEV) Object.assign(window, { __s5: { booth, men, wife, bike } });

  // =========================================================== the opening
  if (from <= 2) {
    ramu.standAt(lane[0] + 1.2, lane[1] - 0.4);
    ramu.faceTowards(scooterAt[0], scooterAt[1]);
    d.fastForward = from === 2;
    await d.scene(async () => {
      d.shot({ pos: P(HOME_DOOR[0] - 5.5, HOME_DOOR[1] - 7.5, 1.7), look: P(HOME_DOOR[0] + 0.6, HOME_DOOR[1] - 1.2, 1.25), fov: 46 }, 0, new THREE.Vector3(0.12, 0, 0.05));
      wife.lookAt(ramu);
      await d.wait(1.4);
      d.shot(d.front(wife, { dist: 2.3, side: -0.7, drop: 0.15, fov: 38 }), 0);
      await d.say('wife', wife.face, 'fees1');
      ramu.faceTowards(wife.position.x, wife.position.z);
      d.shot(d.front(ramu, { dist: 2.4, side: 0.8, drop: 0.2, fov: 40 }), 0);
      await d.say('srinivas', ramu.face, 'fees2');
      d.shot(d.front(wife, { dist: 1.9, side: -0.5, drop: 0.12, fov: 36 }), 0);
      wife.gesture('angry_point', 'warn', 2.2);
      await d.say('wife', wife.face, 'fees3');
    });
    d.fastForward = false;
    wife.lookAt(null);
    ramu.faceTowards(scooterAt[0], scooterAt[1]);
    ramu.yaw = ramu.facing;

    // ========================================================= mission 1: to the ATM
    await d.mission(1, 'm.s5.atm', [
      { at: () => (bike ? [bike.x, bike.z] : park), hint: 'm.s5.atm.h1', done: () => !bike || bike.on },
      { at: park, hint: 'm.s5.atm.h2', done: () => near(park, 9) },
    ]);
  }
  wife.visible = false;                                   // (indoors until he is back)

  // ---- the ring: where he and the men stand for the fight, the camera behind the back wall
  // (where the studio put them: studio.html, Scenes, "Stage 5: the fight in the ATM")
  const fixed = studioScene<{ cast?: Record<string, { dx: number; dz: number; turn: number }> }>('s5.fight')?.cast;
  const moved = (who: string, at: THREE.Vector3): [number, number] => [at.x + (fixed?.[who]?.dx ?? 0), at.z + (fixed?.[who]?.dz ?? 0)];
  const ring: Ring = {
    me: moved('me', booth.at(0, 11.6)), face: booth.out + (fixed?.me?.turn ?? 0),
    spot: moved('thief', booth.at(0.3, 10.45)),
    waits: [[booth.at(-1.8, 9.3).x, booth.at(-1.8, 9.3).z], moved('thief2', booth.at(1.9, 9.3))],
  };
  const fightCam: Shot = { pos: booth.at(0.95, 14.5, 2.1), look: booth.at(0.15, 10.6, 1.14), fov: 43 };
  const [c1, c2] = men;

  if (from <= 4) {
    // ---- at the ATM: off the scooter, in, the PIN, the notes; the two men
    if (bike) {
      if (from >= 3 || !bike.on) bike.put(park[0], park[1], roadH);
      else {
        const x0 = bike.x, z0 = bike.z, h0 = bike.heading;
        await d.tween(0.9, (k) => { const e = 1 - (1 - k) * (1 - k); bike.put(x0 + (park[0] - x0) * e, z0 + (park[1] - z0) * e, h0 + Math.atan2(Math.sin(roadH - h0), Math.cos(roadH - h0)) * e); });
      }
      if (bike.on) bike.off(park[0], park[1], roadH);
    }
    ramu.standAt(booth.front.x, booth.front.z);
    d.fastForward = from === 4;
    await d.scene(async () => {
      // the booth from across the road; he goes in
      ramu.sitAt(booth.front.x, 0, booth.front.z, booth.in, 'idle');
      d.shot({ pos: booth.at(-5.5, -2.5, 1.6), look: booth.at(0, 8, 1.7), fov: 48 }, 0, new THREE.Vector3(0.1, 0, 0));
      await d.wait(1.6);
      void d.tween(0.6, (k) => booth.swing(k));
      await walkMe(booth.at(0, 8.4), booth.in);
      void d.tween(0.8, (k) => booth.swing(1 - k));
      booth.cut(true);
      d.shot({ pos: booth.at(0.4, 9.6, 1.65), look: booth.at(-2.2, 12.9, 1.15), fov: 50 }, 0);
      await walkMe(booth.machine, booth.in);
      // the card, the PIN
      ramu.gesture('pockets');
      await d.wait(1.5);
      booth.screen(1);
      d.shot({ pos: booth.at(-1.5, 12.15, 1.55), look: booth.at(-2.14, 12.8, 1.1), fov: 34 }, 0);
      ramu.gesture('push_one', 1.2);
      for (let i = 0; i < 4; i++) { if (!d.skipped) beep(); await d.wait(0.42); }
      booth.screen(2);
      if (!d.skipped) beep(880, 0.2);
      await d.wait(1.3);
      // the notes
      booth.screen(3);
      d.shot({ pos: booth.at(-1.55, 12.2, 1.15), look: booth.at(-2.2, 12.7, 0.86), fov: 30 }, 0);
      await d.tween(0.8, (k) => booth.cashOut(k));
      await d.wait(0.7);
      ramu.gesture('take');
      await d.wait(0.8);
      booth.cashOut(0);
      booth.screen(0);

      // the door: two men, cloth over their mouths
      for (const [i, p] of men.entries()) { p.visible = true; const a = booth.at(i ? 0.5 : -0.2, i ? 4.6 : 5.6); p.place(a.x, a.z, booth.in); p.idle(); }
      d.shot({ pos: booth.at(2.5, 12.7, 1.6), look: booth.at(0, 7.4, 1.35), fov: 44 }, 0);
      void d.tween(0.5, (k) => booth.swing(k));
      await walkP(c1, booth.at(-0.1, 8.3), 1.7);
      c2.walkTo(booth.at(0.2, 8.0).x, booth.at(0.2, 8.0).z, 1.7);
      await walkP(c1, booth.at(-1.95, 11.15), 1.5);
      c1.faceTowards(booth.machine.x, booth.machine.z);
      c1.hold('gun_aim');
      await walkP(c2, booth.at(-0.5, 10.2), 1.5);
      c2.faceTowards(booth.machine.x, booth.machine.z);
      void d.tween(0.8, (k) => booth.swing(1 - k));
      // the katta at the back of his head
      d.shot({ pos: booth.at(-0.2, 12.6, 1.62), look: booth.at(-2.1, 11.7, 1.45), fov: 40 }, 0);
      await d.wait(0.9);
      await d.say('chor1', c1.face, 'tauji');
      // he looks up at the camera for the voice
      lookUpTo = 1;
      const head = new THREE.Vector3();
      ramu.headPosition(head);
      d.shot({ pos: booth.at(-1.25, 12.55, 2.8), look: head.clone().setY(head.y + 0.05), fov: 46 }, 0);
      await d.wait(2.4);
      d.shot({ pos: booth.at(0.2, 12.7, 1.6), look: booth.at(-2.0, 11.6, 1.45), fov: 44 }, 0);
      await d.say('chor1', c1.face, 'idhar');
      // he turns, and comes away from the machine at them
      lookUpTo = 0;
      c1.walkTo(booth.at(-0.9, 10.25).x, booth.at(-0.9, 10.25).z, 1.4);
      c2.walkTo(booth.at(0.9, 10.15).x, booth.at(0.9, 10.15).z, 1.2);
      d.shot({ pos: booth.at(1.1, 13.2, 1.75), look: booth.at(-0.5, 10.7, 1.2), fov: 52 }, 0);
      await walkMe(P(ring.me[0], ring.me[1]), booth.out, 1.0);
      for (const p of men) { p.place(p === c1 ? booth.at(-0.9, 10.25).x : booth.at(0.9, 10.15).x, p === c1 ? booth.at(-0.9, 10.25).z : booth.at(0.9, 10.15).z); p.faceTowards(ring.me[0], ring.me[1]); p.lookAt(ramu); }
      c1.hold('gun_aim');
      c2.hold('gun_point');
      d.shot(d.front(c1, { dist: 1.9, side: -0.5, drop: 0.1, fov: 38 }), 0);
      await d.say('chor1', c1.face, 'haath');
      d.shot(d.front(ramu, { dist: 2.0, side: 0.5, drop: 0.15, fov: 38 }), 0);
      ramu.gesture('head_no');
      await d.say('srinivas', ramu.face, 'budda');
      d.shot(d.front(c2, { dist: 1.9, side: 0.6, drop: 0.12, fov: 38 }), 0);
      c2.hold('gun_aim');
      await d.say('chor2', c2.face, 'katta');
      // his hand to his pocket
      d.shot({ pos: booth.at(1.6, 9.4, 1.5), look: booth.at(-0.1, 11.5, 1.15), fov: 42 }, 0);
      ramu.gesture('pockets');
      await d.wait(0.9);
      d.shot(d.front(c1, { dist: 1.7, side: -0.4, drop: 0.08, fov: 36 }), 0);
      await d.say('chor1', c1.face, 'maar');
      // the gutka: out, made in the palm, in
      d.shot(d.front(ramu, { dist: 1.9, side: 0.45, drop: 0.2, fov: 38 }), 0);
      await d.say('srinivas', ramu.face, 'gutka');
      for (let i = 0; i < 3; i++) { if (!d.skipped) void playSfx('thud', 0.22); await d.wait(0.28); }
      ramu.gesture('eat_pan');
      await d.wait(2.0);
      ramu.sitAt(ring.me[0], 0, ring.me[1], booth.out, 'chew');
      await d.wait(1.0);
      // "thok do"
      c1.lookAt(c2);
      d.shot({ pos: booth.at(0.2, 12.9, 1.7), look: booth.at(0, 10.2, 1.4), fov: 46 }, 0);
      await d.say('chor1', c1.face, 'thok');
      c1.lookAt(null);
      c1.hold('fight_idle');
      c1.walkTo(ring.waits[0][0], ring.waits[0][1], 1.4);
      await walkP(c2, P(ring.spot[0], ring.spot[1]), 1.0);
    });
    d.fastForward = false;
    hooks.step(1);
  }
  // where the scene ends (skipped too)
  lookUpTo = 0;
  booth.cashOut(0); booth.screen(0); booth.swing(0);
  booth.cut(true);
  for (const p of men) { p.visible = true; p.lookAt(null); }

  // =========================================================== mission 2: the fight
  let flying = false;
  /** down on the road, groaning ("Laying Moaning", 2026-12-23), lying as the flight left him */
  const groan = (p: Person): void => { if (p.actor.has('lie_moan')) p.hold('lie_moan', 0.9 + Math.random() * 0.2, 0.6); };
  const landing = (i: number): THREE.Vector3 => booth.at(i ? 2.3 : -2.2, i ? 3.3 : 2.9);
  const finish = async (i: number, first: boolean): Promise<void> => {
    flying = true;
    const p = men[i], k = guns[i];
    // each through a glass of his own: the big pane on his side of the door
    const side = i ? 1 : -1;
    const x0 = p.position.x, z0 = p.position.z, to = landing(i);
    d.timeScale = 0.32;
    booth.cut(false);
    d.shot({ pos: booth.at(side * -4.6, 0.4, 1.0), look: booth.at(side * 1.6, 5.2, 1.0), fov: 58 }, 0);
    // "Flying Back Death" (2026-12-23): off his feet backward, legs over, down on his back; slowed so that he comes down
    // where the throw does (its feet leave the ground 0.2 s in, it lands 0.73 s later)
    const fly = p.actor.has('fly_back');
    p.gesture(fly ? 'fly_back' : 'fall', `fly${i}${performance.now()}`, 999);
    if (fly) p.actor.rate(0.77);
    // the katta out of his hand, on the floor
    k.held = false;
    k.g.position.set(x0, 0.03, z0);
    k.g.rotation.set(0, Math.random() * 6, Math.PI / 2);
    p.faceTowards(ring.me[0], ring.me[1]);
    await d.tween(0.95, (t) => {
      p.position.set(x0 + (to.x - x0) * t, 4 * (fly ? 0.45 : 0.85) * t * (1 - t), z0 + (to.z - z0) * t);   // (the clip rises too)
      if (t > 0.4) booth.shatter(7, side);
    });
    booth.shatter(7, side);
    p.position.set(to.x, 0, to.z);
    void playSfx('thud', 1);
    hooks.impact?.(to.x, to.z, 0.8, 6.5, 70);      // out on the road: whoever is passing there, whatever is parked there
    d.timeScale = 1;
    await d.wait(1.0);
    groan(p);
    if (first) {
      // the market comes round him, and talks
      crowd.gather(to, outward, starts);
      d.shot({ pos: booth.at(side * -3.2, -2.6, 1.75), look: to.clone().setY(0.7), fov: 50 }, 0, new THREE.Vector3(0, 0.02, 0));
      const t0 = performance.now();
      await d.until(() => crowd.ready || performance.now() - t0 > 6000);
      await d.wait(0.8);
      const a = crowd.people[0], b = crowd.people[2];
      d.shot(d.front(a, { dist: 2.4, side: 0.7, drop: 0.15, fov: 40 }), 0);
      await d.say('crowd', a.face, 'gossip1');
      d.shot(d.front(b, { dist: 2.4, side: -0.6, drop: 0.15, fov: 40 }), 0);
      await d.say('crowd', b.face, 'gossip2');
    } else {
      // the second: those nearest go over to him
      const some = crowd.nearest(to.x, to.z, 3);
      crowd.gather(to, outward, starts, some);
      d.shot({ pos: booth.at(side * -2.6, -2.8, 1.75), look: to.clone().setY(0.7), fov: 52 }, 0);
      const t0 = performance.now();
      await d.until(() => crowd.ready || performance.now() - t0 > 4000);
      const a = crowd.people[some[0]];
      await d.say('crowd', a.face, 'gossip3');
    }
    booth.cut(true);
    d.shot(fightCam, 0);
    flying = false;
  };
  if (from <= 4) {
    for (let again = false; ; again = true) {
      for (const k of guns) k.held = true;
      const fight = new Boxing(d, ramu, men, ring, {
        hurt: (n) => hooks.hurt?.(n),
        down: () => !!hooks.knockedOut?.(),
        shot: fire,
        finish,
        jolt: () => {
          const s = fightCam, pos = s.pos.clone().lerp(s.look, 0.07);
          d.shot({ pos, look: s.look, fov: s.fov }, 0.05);
          setTimeout(() => { if (!fight.over && !d.cutting && !flying) d.shot(fightCam, 0.3); }, 130);
        },
      }, scene, { lessons: !again, first: 1 });
      if (import.meta.env.DEV) Object.assign(window, { __fight: fight });
      booth.cut(true);
      d.shot(fightCam, again ? 0 : 0.8);
      fight.start();
      await d.mission(2, 'm.s5.fight', [{ at: null, hint: () => fight.hint || ' ', done: () => fight.over !== null }]);
      fight.stop();
      if (fight.over === 'won') break;
      // down: up again, the two of them back where they began
      hooks.note('m.s5.fight.again');
      await d.fade(1, 0.5);
      await d.until(() => !hooks.knockedOut?.());
      hooks.heal?.();
      await d.fade(0, 0.5);
    }
    hooks.step(2);
    // out through what is left of the door
    await d.scene(async () => {
      booth.cut(false);
      d.shot({ pos: booth.at(-3.4, 2.2, 1.3), look: booth.at(0, 6.6, 1.3), fov: 46 }, 0);
      ramu.sitAt(ring.me[0], 0, ring.me[1], booth.out, 'idle');
      await walkMe(booth.at(0, 8.0), booth.out, 1.2);
      void d.tween(0.5, (k) => booth.swing(k));
      await walkMe(booth.at(0, 5.7), booth.out, 1.2);
      crowd.look(ramu.position.x, ramu.position.z);
      const who = crowd.people[4];
      d.shot(d.front(who, { dist: 2.4, side: 0.6, drop: 0.15, fov: 40 }), 0);
      await d.say('crowd', who.face, 'gossip4');
      d.shot(d.front(ramu, { dist: 2.3, side: 0.6, drop: 0.2, fov: 38 }), 0);
      await d.say('srinivas', ramu.face, 'after');
    });
    await hooks.passed?.('m.s5.fight.done');
  } else {
    // (a test start past the fight: the two of them on the road, the door broken)
    booth.shatter(0, -1); booth.shatter(0, 1);
    men.forEach((p, i) => { const a = landing(i); p.place(a.x, a.z, booth.in); if (p.actor.has('lie_moan')) groan(p); else p.gesture('fall', `lie${i}`, 999); guns[i].held = false; guns[i].g.visible = false; });
    crowd.gather(landing(1), outward, starts, undefined, true);
    crowd.gather(landing(0), outward, starts, [1, 3, 5], true);
    if (bike) bike.put(park[0], park[1], roadH);
  }
  booth.cut(false);
  const out = booth.at(0, 5.7);
  // ---- the man on the motorcycle knows him; he rings the boss
  d.fastForward = false;
  await d.scene(async () => {
    ramu.sitAt(out.x, 0, out.z, booth.out, 'idle');
    const th = new THREE.Vector3();
    tail.headAt(th);
    const eye = (dist: number, side: number): Shot => ({ pos: th.clone().addScaledVector(tail.dir, dist).addScaledVector(outward, side).setY(th.y - 0.05), look: th.clone().setY(th.y - 0.04), fov: 36 });
    d.shot({ pos: P(tail.x, tail.z, 1.5).addScaledVector(tail.dir, -2.6).addScaledVector(outward, 1.3), look: P(out.x, out.z, 1.3), fov: 40 }, 0);
    await d.wait(1.6);
    d.shot(eye(2.1, 0.8), 0);
    await d.say('tail', tail.man.face, 'pehchan');
    tail.mode = 'call';
    await d.wait(1.5);
    // the boss's room: dark, the TV
    await d.fade(1, 0.4);
    room.show(true);
    d.shot({ pos: room.at(2.3, 1.5, 1.5), look: room.at(0, 0.95, -1.0), fov: 40 }, 0, new THREE.Vector3(-0.06, 0, 0));
    await d.fade(0, 0.6);
    await d.wait(2.6);
    d.shot({ pos: room.at(-1.15, 1.45, -2.35), look: room.at(0, 1.1, 2.5), fov: 36 }, 0, new THREE.Vector3(0, 0, 0.05));
    await d.say('reporter', null, 'news1');
    // the news itself: the reporter's mic, Srinivas
    const me = room.news(-0.38, 0, 0), rep = room.reporter;
    ramu.sitAt(me.x, me.y, me.z, Math.PI + 0.95, 'idle');
    kurtaWorn(false);
    room.interview(true, { head: t('s5.news.head'), sub: t('s5.news.sub'), channel: t('s5.news.channel') });
    d.shot({ pos: room.news(0.2, 1.5, 2.7), look: room.news(0.05, 1.36, 0), fov: 30 }, 0);
    await d.say('reporter', rep.face, 'news2');
    const mouth = new THREE.Vector3();
    ramu.headPosition(mouth);
    room.micTo = mouth.setY(mouth.y - 0.09);
    d.shot({ pos: room.news(0.5, 1.5, 2.3), look: room.news(-0.2, 1.42, 0), fov: 28 }, 0);
    await d.wait(0.6);
    await d.say('srinivas', ramu.face, 'news3');
    room.interview(false, { head: '', sub: '', channel: '' });
    kurtaWorn(true);
    ramu.sitAt(out.x, 0, out.z, booth.out, 'idle');
    // his phone, on the sofa beside him
    d.shot({ pos: room.at(1.0, 1.12, 0.75), look: room.at(0.1, 0.98, -1.15), fov: 36 }, 0, new THREE.Vector3(-0.03, 0, 0));
    const stop = d.skipped ? null : phoneRing(0.45);
    room.ringing(true);
    await d.wait(1.8);
    await d.tween(1.3, (k) => { room.pick = k; });
    stop?.();
    room.ringing(false);
    await d.say('tail_phone', null, 'call1');
    d.shot({ pos: room.at(0.55, 1.18, 0.1), look: room.at(0.02, 1.12, -1.15), fov: 30 }, 1.4);
    await d.wait(0.9);
    await d.say('boss', room.boss.face, 'call2');
    if (!d.skipped) hangUp();
    await d.fade(1, 0.4);
    room.show(false);
    tail.mode = 'ride';
    d.shot({ pos: P(out.x, out.z, 1.6).addScaledVector(outward, 4.5).addScaledVector(along, -2.5), look: P(out.x, out.z, 1.3), fov: 42 }, 0);
    await d.fade(0, 0.5);
  });
  room.show(false);
  room.interview(false, { head: '', sub: '', channel: '' });
  kurtaWorn(true);
  tail.mode = 'ride';
  ramu.standUp(out.x, out.z, 0);
  ramu.faceTowards(park[0], park[1]);
  ramu.yaw = ramu.facing;
  d.cam.release(0.6);

  // =========================================================== mission 3: home
  wife.visible = true;
  const trail = (dt: number): void => { const [hx, hz] = here(); tail.follow(hx, hz, dt, 16); };
  d.frame.add(trail);
  await d.mission(3, 'm.s5.home', [
    { at: () => (bike ? [bike.x, bike.z] : front), hint: 'm.s5.home.h1', done: () => !bike || bike.on },
    { at: front, hint: 'm.s5.home.h2', done: () => near(front, 8) },
  ]);
  await d.scene(async () => {
    d.shot({ pos: P(HOME_DOOR[0] - 6, HOME_DOOR[1] - 8, 1.7), look: P(HOME_DOOR[0], HOME_DOOR[1], 1.4), fov: 44 }, 0);
    let [ox, oz] = here();
    if (bike?.on) {
      const x0 = bike.x, z0 = bike.z, h0 = bike.heading, tx = front[0] + 2.6, tz = front[1] + 1.4, th = -Math.PI / 2;
      await d.tween(1.1, (k) => { const e = 1 - (1 - k) * (1 - k); bike.put(x0 + (tx - x0) * e, z0 + (tz - z0) * e, h0 + Math.atan2(Math.sin(th - h0), Math.cos(th - h0)) * e); });
      [ox, oz] = bike.off() ?? [tx - 1, tz];
      ramu.standAt(ox, oz, 0);
      await d.wait(0.3);
    }
    ramu.sitAt(ox, 0, oz, ramu.facing, 'idle');
    wife.lookAt(ramu);
    await walkMe(P(HOME_DOOR[0] + 0.15, HOME_DOOR[1] - 1.75), 0, 1.3);
    ramu.faceTowards(wife.position.x, wife.position.z);
    wife.faceTowards(ramu.position.x, ramu.position.z);
    d.shot({ pos: P(HOME_DOOR[0] + 2.3, HOME_DOOR[1] - 2.9, 1.55), look: P(HOME_DOOR[0], HOME_DOOR[1] - 1.1, 1.3), fov: 40 }, 0);
    ramu.gesture('give');
    await d.say('srinivas', ramu.face, 'paise');
    wife.gesture('take', 'money', 1.5);
    d.shot(d.front(wife, { dist: 1.9, side: -0.5, drop: 0.12, fov: 36 }), 0);
    await d.say('wife', wife.face, 'der');
    d.shot({ pos: P(HOME_DOOR[0] - 1.7, HOME_DOOR[1] - 1.5, 1.5), look: P(HOME_DOOR[0] + 0.15, HOME_DOOR[1] - 1.75, 1.42), fov: 38 }, 0);
    await d.say('srinivas', ramu.face, 'bheed');
    // the man who came after him: a picture of the house, on his phone
    d.frame.delete(trail);
    // (he has stopped up the lane, where the door can be seen from)
    { const tx = HOME_DOOR[0] - 6.5, tz = HOME_DOOR[1] - 7.5, l = Math.hypot(6.5, 7.5); tail.put(tx, tz, 6.5 / l, 7.5 / l); }
    const th = new THREE.Vector3();
    tail.headAt(th);
    const sideV = new THREE.Vector3().crossVectors(tail.dir, new THREE.Vector3(0, 1, 0));
    d.shot({ pos: th.clone().addScaledVector(tail.dir, 1.9).addScaledVector(sideV, 0.9).setY(th.y + 0.05), look: th.clone().setY(th.y - 0.05), fov: 38 }, 0);
    tail.mode = 'shoot';
    await d.wait(1.6);
    d.shot({ pos: th.clone().addScaledVector(tail.dir, -1.3).addScaledVector(sideV, -0.55).setY(th.y + 0.25), look: P(HOME_DOOR[0], HOME_DOOR[1], 1.4), fov: 40 }, 0);
    await d.wait(0.9);
    if (!d.skipped) { beep(2600, 0.03); setTimeout(() => beep(1900, 0.05), 70); }
    flash.position.copy(th).addScaledVector(tail.dir, 0.5);
    flashT = 0.09;
    await d.wait(1.5);
    await d.fade(1, 1.2);
  });
  ramu.standUp(HOME_DOOR[0] + 0.15, HOME_DOOR[1] - 1.75, 0);
  hooks.step(3);
  await d.fade(0, 0.8);
  await hooks.done('m.s5.home.done', true);
}
