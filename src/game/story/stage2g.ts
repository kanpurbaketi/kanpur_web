import * as THREE from 'three';
import { t } from '../../i18n';
import type { Targets } from '../../player/gun';
import type { Ramu } from '../../player/ramu';
import { pressure } from '../../ui/pressure';
import type { BsPark } from '../../world/bsPark';
import { gltfLoader } from '../../world/gltf';
import type { Person } from '../../world/person';
import { Daakus } from '../daakus';
import { handsUp, headlock, Hostages, slump } from '../hostages';
import type { Director } from './director';
import { playSfx } from './sfx';
import type { Combat, StoryHooks } from './stage1';
import { kerbStop } from './stage2c';
import type { Cast } from './stage2d';

/*
 Stage 2, part 2, beats 32-34 (plans/12-stage2-part2.md): the gate and the Omni.
   the gate     the leader walks Sharma ji out through the arch in a headlock (his arm round the neck, the toz at the
                temple: hostages.ts headlock) to a white Maruti Omni at the kerb, three of his men covering the gate.
                Vicky kills the three (a bullet in Sharma ji: failed); then the leader shoves Sharma ji in through the
                sliding door, gets in at the wheel and pulls away
   three bullets  slow motion (Director.timeScale 0.15) while it goes; the revolver has 3 rounds. A head shot on the
                driver (the Omni is a target: its driver's head, through the glass) is followed by the bullet cam; the
                rear glass shatters, he slumps over the wheel, the Omni rolls to a stop. Three misses, or it gets clear:
                failed, again from the Omni pulling away
   Sharma ji    climbs out of the sliding door, shaken
 Test start 9: at the front of the chairs, the venue's gang dead, Bips behind Vicky.
*/

type L = (x: number, f: number, y?: number) => THREE.Vector3;

const SLOW = 0.15;
const ROUNDS = 3;
const RUN = 42;                    // m the Omni goes before it is clear away
const TOP = 8.5;                   // m/s (game time) it gets up to
const DRIVER = new THREE.Vector3(-0.33, 0.13, 0.3);      // in the Omni (models/omni.glb: front +z, driver on the right, -x)
const SLIDE = new THREE.Vector3(1.25, 0, -0.2);           // outside its sliding door (the kerb side, +x)

export interface Gate { leader: Person; toz: THREE.Object3D; hostages: Hostages; combat: Combat }

export async function stage2g(d: Director, ramu: Ramu, park: BsPark, world: THREE.Object3D, hooks: StoryHooks, c: Cast, g: Gate): Promise<void> {
  const L: L = (x, f, y = 0) => park.at(f, x, y);
  const { leader, toz, combat } = g, { sharma, bips } = c;
  const kerb = kerbStop(park);

  // ---- the Omni: white, a little dusty, at the kerb past the arch
  const omni = (await gltfLoader().loadAsync('models/omni.glb')).scene;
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

  // ---- the shards of the rear glass
  const shards: { m: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; rest: boolean }[] = [];
  const shardGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.05, 0.01, 0, 0.02, 0.06, 0], 3));
  shardGeo.computeVertexNormals();
  const shardMat = new THREE.MeshStandardMaterial({ color: '#cfe0e8', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const shatter = (dir: THREE.Vector3) => {
    if (rear) rear.visible = false;
    for (let i = 0; i < 70; i++) {
      const m = new THREE.Mesh(shardGeo, shardMat);
      const p = omni.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 1.0, 1.08 + Math.random() * 0.42, -1.64));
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
      s += v * dt;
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

  // ---- Sharma ji out of the sliding door, shaken
  await d.scene(async () => {
    const door = slideDoor(), out = omni.localToWorld(new THREE.Vector3(2.4, 0, 0.4));
    const me = omni.localToWorld(new THREE.Vector3(3.6, 0, 1.4));
    ramu.lowerGun();
    ramu.standUp(me.x, me.z, 0);
    ramu.faceTowards(door.x, door.z);
    bips.place(omni.localToWorld(new THREE.Vector3(4.4, 0, 2.4)).x, omni.localToWorld(new THREE.Vector3(4.4, 0, 2.4)).z);
    sharma.place(door.x, door.z); sharma.visible = true; sharma.idle();
    sharma.walkTo(out.x, out.z, 0.6);
    d.shot({ pos: omni.localToWorld(new THREE.Vector3(4.6, 1.5, -1.6)), look: omni.localToWorld(new THREE.Vector3(1.6, 1.0, 0.2)), fov: 48 }, 0);
    await d.until(() => !sharma.walking);
    sharma.faceTowards(ramu.position.x, ramu.position.z);
    // from the side of the two of them (in front of Sharma ji, Vicky would be in the way)
    d.shot({ pos: omni.localToWorld(new THREE.Vector3(5.1, 1.55, -1.1)), look: omni.localToWorld(new THREE.Vector3(2.6, 1.45, 0.5)), fov: 36 }, 0);
    await d.say('sharma', sharma.face, 'bach_gaye');
  });
  hooks.step(8);
  await hooks.done('story.s2.part2f', true);
}
