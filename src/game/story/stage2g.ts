import * as THREE from 'three';
import { t } from '../../i18n';
import { gunInFist, type Targets } from '../../player/gun';
import { Rider } from '../../player/rider';
import type { Ramu } from '../../player/ramu';
import { pressure } from '../../ui/pressure';
import type { BsPark } from '../../world/bsPark';
import { gltfLoader } from '../../world/gltf';
import { findBone } from '../../world/handProp';
import type { Person } from '../../world/person';
import { Daakus } from '../daakus';
import { ClipGuard, handsUp, headlock, Hostages, slump } from '../hostages';
import type { Director } from './director';
import { playSfx } from './sfx';
import type { Combat, StoryHooks } from './stage1';
import { kerbStop } from './stage2c';
import type { Cast } from './stage2d';

/*
 Stage 2, part 2, beats 32-34 (plans/12-stage2-part2.md): the gate and the van (a Maruti Eeco: `omni` below, the
 story's Maruti van).
   the gate     the leader walks Sharma ji out through the arch in a headlock (his arm round the neck, the toz at the
                temple: hostages.ts headlock) to a white Maruti Eeco at the kerb (models/eeco.glb, build_vehicles.py eeco), three of his men covering the gate.
                Vicky kills the three (a bullet in Sharma ji: failed); then the leader shoves Sharma ji in through the
                sliding door, gets in at the wheel and pulls away
   three bullets  slow motion (Director.timeScale 0.15) while it goes; the revolver has 3 rounds. A head shot on the
                driver (the Omni is a target: its driver's head, through the glass) is followed by the bullet cam; the
                rear glass shatters, he slumps over the wheel, the Omni rolls to a stop. Three misses, or it gets clear:
                failed, again from the Omni pulling away
   Sharma ji    climbs out of the sliding door, shaken
   the end      (beat 35) Sharma ji gives Vicky his own pistol (a Beretta) ("Aaj se tum hamare aadmi ho."); Bips kisses him on the
                cheek and walks away. Mission passed: stage 2 done
 Test start 9: at the front of the chairs, the venue's gang dead, Bips behind Vicky. Test start 10: the end, the Omni
 stopped, Sharma ji out.
*/

type L = (x: number, f: number, y?: number) => THREE.Vector3;

const SLOW = 0.15;
const ROUNDS = 3;
const RUN_MAX = 42;                // m the Omni goes before it is clear away (less where the lane ends sooner)
const TOP = 8.5;                   // m/s (game time) it gets up to
const DRIVER = new THREE.Vector3(-0.3, 0.38, 0.3);       // in the Eeco (models/eeco.glb: front +z, driver on the right, -x)
const SLIDE = new THREE.Vector3(1.3, 0, -0.35);           // outside its sliding door (the kerb side, +x)
/** its rear glass (the hatch's), where the shards come from: across, up, back (build_vehicles.py eeco prints it) */
const REAR_GLASS = { w: 1.15, y0: 1.2, y1: 1.66, z: -1.72 };

export interface Gate {
  leader: Person; toz: THREE.Object3D; hostages: Hostages; combat: Combat;
  /** the test start (10: straight to the end) */
  start: number;
  /** Bips no longer keeping behind Vicky */
  unfollow: () => void;
}

export async function stage2g(d: Director, ramu: Ramu, park: BsPark, world: THREE.Object3D, hooks: StoryHooks, c: Cast, g: Gate): Promise<void> {
  const L: L = (x, f, y = 0) => park.at(f, x, y);
  const { leader, toz, combat } = g, { sharma, bips } = c;
  const kerb = kerbStop(park);
  if (import.meta.env.DEV) (window as unknown as { __park: unknown }).__park = { park, kerb };

  // ---- the van (a Maruti Eeco, the user's model; called omni here, as the story's Maruti van): white, at the kerb past the arch
  const omni = (await gltfLoader().loadAsync('models/eeco.glb')).scene;
  let rear: THREE.Mesh | null = null;
  omni.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.name === 'paint') { m.material = mat.clone(); (m.material as THREE.MeshStandardMaterial).color.set('#e9e4d6'); }
    if (o.name.startsWith('rear_glass')) rear = m;
  });
  world.add(omni);
  const parked = kerb.stop.clone().addScaledVector(kerb.along, 7.5);
  const park0 = () => { omni.position.copy(world.worldToLocal(parked.clone())); omni.rotation.set(0, kerb.heading, 0); omni.updateMatrixWorld(true); };
  park0();
  const slideDoor = () => omni.localToWorld(SLIDE.clone());
  // the lane ends (onto Mall Road: kerbStop's road) this far on from where it is parked: it is gone well before that, and
  // shot, rolls to a stop short of it. (Past the first few metres a wall runs 2.4 m off its kerb side: the scenes after
  // it stops are played behind it and on the road side.)
  const laneLeft = (156.5 - parked.x) * kerb.along.x + (-272.1 - parked.z) * kerb.along.z;
  const RUN = Math.min(RUN_MAX, laneLeft - 9);
  const at = (x: number, z: number) => omni.localToWorld(new THREE.Vector3(x, 0, z));
  /** behind the stopped Omni, on the lane: Vicky, and Bips back from him */
  const ME: [number, number] = [0.2, -4.6], BIPS_AT: [number, number] = [-1.0, -5.7];

  // ---- the shards of the rear glass
  const shards: { m: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; rest: boolean }[] = [];
  const shardGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.05, 0.01, 0, 0.02, 0.06, 0], 3));
  shardGeo.computeVertexNormals();
  const shardMat = new THREE.MeshStandardMaterial({ color: '#cfe0e8', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const shatter = (dir: THREE.Vector3) => {
    if (rear) rear.visible = false;
    for (let i = 0; i < 70; i++) {
      const m = new THREE.Mesh(shardGeo, shardMat);
      const p = omni.localToWorld(new THREE.Vector3((Math.random() - 0.5) * REAR_GLASS.w, REAR_GLASS.y0 + Math.random() * (REAR_GLASS.y1 - REAR_GLASS.y0), REAR_GLASS.z));
      m.position.copy(world.worldToLocal(p));
      m.scale.setScalar(0.6 + Math.random() * 1.6);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      world.add(m);
      const v = dir.clone().multiplyScalar(0.6 + Math.random() * 1.6).add(new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.2, (Math.random() - 0.5) * 2));
      shards.push({ m, v, spin: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9), rest: false });
    }
  };
  const clearShards = () => { for (const s of shards) world.remove(s.m); shards.length = 0; if (rear) rear.visible = true; };
  d.frame.add((dt) => {
    for (const s of shards) {
      if (s.rest) continue;
      s.v.y -= 9.8 * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt;
      if (s.m.position.y <= 0.01) { s.m.position.y = 0.01; s.rest = true; s.m.rotation.set(-Math.PI / 2, 0, Math.random() * 6); }
    }
  });

  // ---- who is where: the leader and Sharma ji in the arch, his three men in front of it
  let lock = false, seated = false, dead = 0, sharmaHands = 0.65;
  d.frame.add((dt) => {
    if (lock && leader.visible && sharma.visible) { handsUp(sharma, sharmaHands); headlock(leader, sharma, toz, world, sharma.walking ? 0.8 : 0); }
    if (seated) { leader.pose = 'sitting_talking'; slump(leader, dead); if (dead > 0) dead = Math.min(1, dead + dt * 3); }
  });
  const toLock = () => {
    world.add(leader.actor.root);
    const a = L(0.3, 3.0);
    sharma.place(a.x, a.z); sharma.position.y = 0; sharma.visible = true; sharma.idle(); sharma.pose = null;
    sharma.faceTowards(L(0.3, -5).x, L(0.3, -5).z);
    leader.visible = true; leader.idle(); leader.pose = null;
    toz.visible = true;
    lock = true; seated = false; dead = 0;
  };

  // ---- the end (beat 35): Sharma ji's own pistol (a Beretta) for Vicky, Bips' kiss, Mission passed
  async function ending(): Promise<void> {
    combat.gun.onHitting = null;
    combat.gun.ammo = null;
    // his pistol, in his right fist as the hand holds it (gunInFist), till it is in Vicky's
    const gift = (await gltfLoader().loadAsync('models/beretta.glb')).scene;
    gift.traverse((o) => { o.castShadow = true; });
    gift.visible = false;
    world.add(gift);
    const sRoot = sharma.actor.root, sRig = new Rider(sRoot.children[0]);
    const sHand = findBone(sRoot, 'RightHand'), sIndex = findBone(sRoot, 'RightHandIndex1');
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
    // the arm held out to Vicky (his rig's 'give' squats to the floor: his arm's IK instead), `giveW` of the way
    let giveW = 0;
    const sArm = findBone(sRoot, 'RightArm');
    const sGuard = new ClipGuard(sRoot, /(RightShoulder|RightArm|RightForeArm|RightHand\w*)$/);
    const bGuard = new ClipGuard(bips.actor.root, /(Spine\d?|Neck|Head)$/);
    const holdGift = () => {
      sGuard.begin();
      if (giveW > 0 && sArm) {
        sRoot.updateMatrixWorld(true);
        const sh = sArm.getWorldPosition(new THREE.Vector3()), r = ramu.position;
        const to = new THREE.Vector3(r.x - sh.x, 0, r.z - sh.z).normalize(), side = new THREE.Vector3(-to.z, 0, to.x);
        const target = sh.clone().addScaledVector(to, 0.42).add(new THREE.Vector3(0, -0.22, 0)).addScaledVector(side, -0.08);
        const pole = sh.clone().add(new THREE.Vector3(0, -0.6, 0)).addScaledVector(side, 0.3);
        sRig.reach('Right', target, pole, giveW);
      }
      if (!gift.visible || !sHand) { sGuard.end(); return; }
      sRoot.updateMatrixWorld(true);
      sRig.grip('Right', 1);
      sGuard.end();
      const f = gunInFist(sRig, sHand, sIndex);
      if (!f) return;
      _m.makeBasis(new THREE.Vector3().crossVectors(f.up, f.fwd), f.up, f.fwd);
      gift.position.copy(world.worldToLocal(f.fist.clone()));
      gift.quaternion.copy(world.getWorldQuaternion(_q).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(_m)));
    };
    // Bips' lean to his cheek (no clip for it: her spine and neck bent forward, `kiss` of the way)
    let kiss = 0;
    const lean = () => {
      bGuard.begin();
      if (kiss > 0) {
        for (const [name, a] of [['Spine', 0.08], ['Spine1', 0.1], ['Spine2', 0.1], ['Neck', 0.16], ['Head', 0.1]] as const) findBone(bips.actor.root, name)?.rotateX(a * kiss);
        bips.actor.root.updateMatrixWorld(true);
      }
      bGuard.end();
    };
    d.frame.add(holdGift);
    d.frame.add(lean);

    await d.scene(async () => {
      ramu.lowerGun();
      combat.gun.choose('fists');                          // the guard's pistol away, his hands free
      const me = ramu.position.clone();
      const f = new THREE.Vector3(sharma.position.x - me.x, 0, sharma.position.z - me.z).normalize();
      // across, to the road side (the Omni's -x: open; its kerb side has a wall close by)
      const road = new THREE.Vector3(-1, 0, 0).transformDirection(omni.matrixWorld).setY(0).normalize();
      const right = new THREE.Vector3(-f.z, 0, f.x);
      if (right.dot(road) < 0) right.negate();
      ramu.faceTowards(me.x + f.x, me.z + f.z);
      // Sharma ji up to him
      const at = me.clone().addScaledVector(f, 0.95);
      sharma.walkTo(at.x, at.z, 0.7);
      const mid = () => me.clone().addScaledVector(f, 0.48);
      const side = (k: number, y: number) => mid().addScaledVector(right, k).setY(y);
      d.shot({ pos: side(2.6, 1.55), look: mid().setY(1.35), fov: 40 }, 0);
      await d.until(() => !sharma.walking);
      sharma.faceTowards(me.x, me.z);
      const sh = new THREE.Vector3();
      sharma.headPosition(sh);
      d.shot({ pos: side(1.5, 1.6), look: sh.clone().setY(sh.y - 0.1), fov: 32 }, 0);
      await d.say('sharma', sharma.face, 'hamare_aadmi');
      // the pistol: out, held out to him, taken
      d.shot({ pos: side(2.0, 1.45), look: mid().setY(1.15), fov: 38 }, 0);
      gift.visible = true;
      await d.tween(0.6, (k) => { giveW = k * k * (3 - 2 * k); });
      ramu.gesture('offer');
      await d.wait(0.75);
      gift.visible = false;
      void combat.gun.useModel('beretta');                 // his own now
      combat.gun.choose('revolver');                       // (its click as it changes hands)
      await d.tween(0.5, (k) => { giveW = 1 - k; });
      giveW = 0;
      await d.wait(0.4);
      const vh = new THREE.Vector3();
      d.shot({ pos: side(1.6, 1.6), look: me.clone().setY(1.45), fov: 32 }, 0);
      await d.say('vicky', ramu.face, 'shukriya');
      // Sharma ji steps back; Bips comes round to his side (the road side, toward the camera)
      const back = me.clone().addScaledVector(f, 1.6).addScaledVector(right, -0.9);
      sharma.walkTo(back.x, back.z, 0.8);
      const bAt = me.clone().addScaledVector(right, 0.4).addScaledVector(f, 0.16);
      bips.walkTo(bAt.x, bAt.z, 1.0);
      d.shot({ pos: me.clone().addScaledVector(f, 1.9).addScaledVector(right, 1.1).setY(1.55), look: me.clone().addScaledVector(right, 0.2).setY(1.42), fov: 36 }, 0);
      await d.until(() => !bips.walking && !sharma.walking);
      sharma.faceTowards(me.x, me.z);
      ramu.headPosition(vh);
      bips.faceTowards(vh.x, vh.z);
      await d.tween(0.5, (k) => { kiss = k; });
      await d.wait(0.7);
      await d.tween(0.4, (k) => { kiss = 1 - k; });
      kiss = 0;
      // and away, back through the arch
      const away = L(0.3, 3.0);
      bips.walkTo(away.x, away.z, 1.1);
      await d.wait(0.6);
      ramu.faceTowards(away.x, away.z);
      // he watches her go: from beyond him, on the road side
      d.shot({ pos: me.clone().addScaledVector(f, 2.4).addScaledVector(right, 2.0).setY(1.6), look: me.clone().addScaledVector(f, -2.5).setY(1.2), fov: 44 }, 0);
      await d.wait(2.2);
    });
    kiss = 0; giveW = 0;
    gift.visible = false;
    await d.wait(0.15);                                    // (a frame or two with nothing posed: the clips' own pose back)
    d.frame.delete(holdGift);
    d.frame.delete(lean);
    world.remove(gift);
    combat.gun.choose('revolver');
    hooks.step(9);
    await hooks.done('story.s2.done', true);
  }

  const sharmaT = new Hostages([sharma]);
  let sharmaShot = false;
  sharmaT.onShot = () => { sharmaShot = true; };

  const COVER: [number, number][] = [[-2.9, -1.6], [3.2, -1.2], [0.8, -4.4]];
  const gang = async () => {
    const gg = await Daakus.placed(combat.world, ramu, COVER.map(([x, f]) => {
      const p = L(x, f), s = L(x * 0.3, 12);
      return { x: p.x, z: p.z, heading: Math.atan2(p.x - s.x, p.z - s.z) };
    }));
    world.add(gg.group);
    combat.gun.addTargets(gg);
    gg.onShot = (muzzle, end, loud, flesh, streak) => combat.gun.shotFx(muzzle, end, loud, flesh, streak);
    gg.onHurt = (dmg) => combat.shotBy(dmg);
    return gg;
  };
  if (g.start >= 10) {
    // the test start at the end: the Omni stopped up the kerb, its driver slumped, Sharma ji out by it
    g.unfollow();
    combat.gun.choose('revolver');
    toz.visible = false;
    omni.position.copy(world.worldToLocal(parked.clone().addScaledVector(kerb.along, Math.min(14, laneLeft - 2))));
    omni.updateMatrixWorld(true);
    omni.add(leader.actor.root);
    leader.actor.root.position.copy(DRIVER);
    leader.actor.root.rotation.set(0, Math.PI, 0);
    leader.driven = null; leader.visible = true;
    leader.hold('sitting_talking');
    seated = true; dead = 1;
    const glass = rear as THREE.Mesh | null; if (glass) glass.visible = false;
    const me = at(...ME), out = at(ME[0] + 0.2, ME[1] + 0.95), bp = at(...BIPS_AT);
    sharma.place(out.x, out.z); sharma.position.y = 0; sharma.visible = true; sharma.idle(); sharma.pose = null;
    ramu.standUp(me.x, me.z, 0);
    ramu.faceTowards(out.x, out.z);
    sharma.faceTowards(me.x, me.z);
    bips.place(bp.x, bp.z); bips.position.y = 0; bips.visible = true; bips.idle();
    await ending();
    return;
  }
  let men = await gang();
  men.holdFire = true;
  let menOn = true;
  d.frame.add((dt) => { if (menOn) men.update(dt); });
  toLock();
  combat.gun.addTargets(sharmaT);
  if (import.meta.env.DEV) (window as unknown as { __gate: unknown }).__gate = { get men() { return men; }, omni, leader, sharma };

  // ---- the gate: they are going out
  await d.scene(async () => {
    const door = slideDoor();
    sharma.walkTo(door.x, door.z, 0.8);
    d.shot({ pos: L(-2.2, 9.0, 1.8), look: L(0.3, 1.5, 1.3), fov: 46 }, 0);
    await d.wait(1.6);
    // from outside the arch, looking in at them (in the passage a front shot would be inside its kanat)
    const hd = new THREE.Vector3(); sharma.headPosition(hd);
    d.shot({ pos: L(0.9, -2.8, 1.6), look: hd.setY(hd.y - 0.15), fov: 34 }, 0);
    await d.say('daaku', leader.face, 'netaji_khopdi');
    d.shot({ pos: L(0.4, -6.5, 2.4), look: L(0, 1.0, 1.0), fov: 52 }, 0);
    await d.wait(1.8);
  });

  for (;;) {
    men.holdFire = false;
    let failed: string | null = null;
    const why = () => (sharmaShot ? 'fail.s2.sharma' : hooks.knockedOut?.() ? 'fail.s2.gunned' : null);
    const left = () => COVER.reduce((n, _, i) => n + (men.isOut(i) ? 0 : 1), 0);
    const tick = () => pressure(t('cc.daakus', { n: COVER.length - left(), max: COVER.length }), (COVER.length - left()) / COVER.length);
    d.frame.add(tick);
    const arch = L(0, 0.5);
    await d.mission(6, 'm.s2.arch', [{ at: [arch.x, arch.z], hint: 'm.s2.arch.h1', done: () => left() === 0 || !!(failed = why()) }]);
    d.frame.delete(tick);
    pressure(null, 0);
    if (!failed) break;
    hooks.note(failed);
    men.holdFire = true;
    await d.until(() => !hooks.knockedOut?.());
    await d.wait(1.0);
    menOn = false; world.remove(men.group); combat.gun.removeTargets(men);
    men = await gang(); menOn = true;
    sharmaShot = false;
    toLock();
    const door = slideDoor();
    sharma.walkTo(door.x, door.z, 0.8);
    combat.heal();
    const r = L(-1.4, 12.5);
    ramu.standUp(r.x, r.z, 0);
    ramu.faceTowards(arch.x, arch.z);
    combat.gun.choose('revolver');
  }
  combat.gun.removeTargets(sharmaT);
  menOn = false;

  // ---- the Omni: a head shot through the glass, followed by the bullet cam
  const head = new THREE.Vector3(), near = new THREE.Vector3();
  let hit = false;
  const driverT: Targets = {
    shoot(o, dir, max) {
      if (!seated || dead > 0 || !leader.headPosition(head)) return null;
      const tc = near.copy(head).sub(o).dot(dir);
      if (tc < 0 || tc > max) return null;
      return near.copy(o).addScaledVector(dir, tc).distanceTo(head) < 0.15 ? { i: 0, t: tc, head: true } : null;
    },
    shot(_i, dir) { hit = true; dead = 0.01; shatter(dir); void playSfx('thud', 0.5); return 'dead'; },
    chestOf(_i, out) { return leader.headPosition(out) ? out.setY(out.y - 0.4) : out; },
    scare() {},
  };
  combat.gun.addTargets(driverT);
  combat.gun.onHitting = (crowd, _i, muzzle, end, land) => crowd === driverT && combat.bulletCam.start(muzzle, end, land, false, 'pistol', 0.2);

  const getIn = async () => {
    await d.scene(async () => {
      ramu.lowerGun();
      const door = slideDoor();
      d.shot({ pos: omni.localToWorld(new THREE.Vector3(2.7, 1.6, 2.3)), look: omni.localToWorld(new THREE.Vector3(1.4, 1.25, -1.3)), fov: 48 }, 0);
      sharma.walkTo(door.x, door.z, 0.8);
      await d.until(() => !sharma.walking);
      await d.wait(0.5);
      leader.gesture('push', 'in', 1.0);
      lock = false;
      await d.wait(0.6);
      sharma.visible = false;                                // in, down on the floor between the seats
      toz.visible = false;
      // round to the wheel
      omni.add(leader.actor.root);
      leader.actor.root.position.copy(DRIVER);
      leader.actor.root.rotation.set(0, Math.PI, 0);
      leader.driven = null;
      leader.hold('sitting_talking');
      seated = true;
      d.shot(d.front(ramu, { dist: 2.0, side: 0.5, drop: 0.15, fov: 40 }), 0);
      await d.say('vicky', ramu.face, 'omni_bhaga');
    });
  };
  await getIn();

  // it goes: slow motion, three rounds
  for (;;) {
    let s = 0, v = 0, gone = false;
    hit = false;
    combat.gun.ammo = ROUNDS;
    d.timeScale = SLOW;
    let after = -1;
    const drive = (dt: number) => {
      if (hit && v > 0) v = Math.max(0, v - 5 * dt);                // rolling to a stop
      else if (!hit) v = Math.min(TOP, v + 2.4 * dt);
      s = Math.min(s + v * dt, laneLeft - 2);
      if (s >= laneLeft - 2) v = 0;
      omni.position.copy(world.worldToLocal(parked.clone().addScaledVector(kerb.along, s)));
      if (!hit && s > RUN) gone = true;
      if (!hit && combat.gun.ammo === 0 && !combat.bulletCam.active) { if (after < 0) after = 0.25; else if ((after -= dt) <= 0) gone = true; }
      if (!hit && !combat.bulletCam.active) d.timeScale = SLOW;
    };
    d.frame.add(drive);
    pressure(t('cc.bullets', { n: ROUNDS }), 1);
    const bullets = () => hit ? pressure(null, 0) : pressure(t('cc.bullets', { n: combat.gun.ammo ?? 0 }), (combat.gun.ammo ?? 0) / ROUNDS);
    d.frame.add(bullets);
    await d.mission(6, 'm.s2.omni', [{ at: () => [omni.position.x, omni.position.z], hint: 'm.s2.omni.h1', done: () => (hit && v === 0 && !combat.bulletCam.active) || gone }]);
    d.frame.delete(drive); d.frame.delete(bullets);
    pressure(null, 0);
    d.timeScale = 1;
    if (hit) break;
    hooks.note('fail.s2.omni');
    await d.wait(1.2);
    clearShards();
    park0();
    combat.gun.ammo = ROUNDS;
  }
  combat.gun.onHitting = null;
  combat.gun.removeTargets(driverT);
  combat.gun.ammo = null;

  // ---- Sharma ji out of the sliding door (on the kerb side, by the wall), shaken, and round the back to Vicky
  g.unfollow();
  await d.scene(async () => {
    const door = slideDoor(), me = at(...ME), bp = at(...BIPS_AT);
    ramu.lowerGun();
    ramu.standUp(me.x, me.z, 0);
    ramu.faceTowards(door.x, door.z);
    bips.place(bp.x, bp.z); bips.position.y = 0; bips.idle();
    sharma.place(door.x, door.z); sharma.position.y = 0; sharma.visible = true; sharma.idle();
    const gap = at(1.55, -0.6);
    sharma.walkTo(gap.x, gap.z, 0.6);
    // from behind it, along the gap between it and the wall
    d.shot({ pos: omni.localToWorld(new THREE.Vector3(1.5, 1.65, -5.2)), look: omni.localToWorld(new THREE.Vector3(1.3, 1.1, -0.4)), fov: 44 }, 0);
    await d.until(() => !sharma.walking);
    const corner = at(1.45, -2.4), front = at(ME[0] + 0.2, ME[1] + 0.95);
    sharma.walkTo(corner.x, corner.z, 0.7);
    await d.until(() => !sharma.walking);
    sharma.walkTo(front.x, front.z, 0.7);
    await d.until(() => !sharma.walking);
    sharma.faceTowards(me.x, me.z);
    ramu.faceTowards(sharma.position.x, sharma.position.z);
    // from the road side of the two of them
    d.shot({ pos: omni.localToWorld(new THREE.Vector3(-2.3, 1.55, ME[1] + 0.6)), look: omni.localToWorld(new THREE.Vector3(ME[0] + 0.1, 1.45, ME[1] + 0.5)), fov: 38 }, 0);
    await d.say('sharma', sharma.face, 'bach_gaye');
  });
  hooks.step(8);
  await ending();
}
