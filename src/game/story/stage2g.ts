import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import { pressure } from '../../ui/pressure';
import type { BsPark } from '../../world/bsPark';
import { gltfLoader } from '../../world/gltf';
import type { Person } from '../../world/person';
import { Daakus } from '../daakus';
import { handsUp, headlock, Hostages } from '../hostages';
import type { Director } from './director';
import type { Combat, StoryHooks } from './stage1';
import { kerbStop } from './stage2c';
import { stage2h } from './stage2h';
import type { Cast } from './stage2d';

/*
 Stage 2, part 2, beat 32 (plans/12-stage2-part2.md, plans/13-stage2-part3.md): the gate. The leader walks Sharma ji out
 through the arch in a headlock (his arm round the neck, the toz at the temple: hostages.ts headlock) to a white Maruti
 Eeco at the kerb (models/eeco.glb; `omni` below, the story's Maruti van), three of his men covering the gate. Lallan
 kills the three (a bullet in Sharma ji: failed); then the leader shoves Sharma ji in through the sliding door, gets in
 at the wheel, and stage2h.ts takes over: the chase up the lane to Palika Stadium, and the end there.
 Test start 9: at the front of the chairs, the venue's gang dead. Test starts 10 on: straight to stage2h.ts.
*/

type L = (x: number, f: number, y?: number) => THREE.Vector3;

const DRIVER = new THREE.Vector3(-0.3, 0.38, 0.3);       // in the Eeco (models/eeco.glb: front +z, driver on the right, -x)
const SLIDE = new THREE.Vector3(1.3, 0, -0.35);           // outside its sliding door (the kerb side, +x)

export interface Gate {
  leader: Person; toz: THREE.Object3D; hostages: Hostages; combat: Combat;
  /** the test start (10: straight to the end) */
  start: number;
  /** Bips no longer keeping behind Lallan */
  unfollow: () => void;
}

export async function stage2g(d: Director, ramu: Ramu, park: BsPark, world: THREE.Object3D, hooks: StoryHooks, c: Cast, g: Gate): Promise<void> {
  const L: L = (x, f, y = 0) => park.at(f, x, y);
  const { leader, toz, combat } = g, { sharma, bips } = c;
  const kerb = kerbStop(park);
  if (import.meta.env.DEV) (window as unknown as { __park: unknown }).__park = { park, kerb };

  // ---- the van (a Maruti Eeco, the user's model; called omni here, as the story's Maruti van): white, at the kerb past the arch
  const omni = (await gltfLoader().loadAsync('models/eeco.glb')).scene;
  omni.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.name === 'paint') { m.material = mat.clone(); (m.material as THREE.MeshStandardMaterial).color.set('#e9e4d6'); }
  });
  world.add(omni);
  const parked = kerb.stop.clone().addScaledVector(kerb.along, 7.5);
  const park0 = () => { omni.position.copy(world.worldToLocal(parked.clone())); omni.rotation.set(0, kerb.heading, 0); omni.updateMatrixWorld(true); };
  park0();
  const slideDoor = () => omni.localToWorld(SLIDE.clone());
  // ---- who is where: the leader and Sharma ji in the arch, his three men in front of it
  let lock = false, seated = false;
  d.frame.add(() => {
    if (lock && leader.visible && sharma.visible) { handsUp(sharma, 0.65); headlock(leader, sharma, toz, world, sharma.walking ? 0.8 : 0); }
    if (seated) leader.pose = 'sitting_talking';
  });
  const toLock = () => {
    world.add(leader.actor.root);
    const a = L(0.3, 3.0);
    sharma.place(a.x, a.z); sharma.position.y = 0; sharma.visible = true; sharma.idle(); sharma.pose = null;
    sharma.faceTowards(L(0.3, -5).x, L(0.3, -5).z);
    leader.visible = true; leader.idle(); leader.pose = null;
    toz.visible = true;
    lock = true; seated = false;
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
  const seat = (on: boolean) => {
    seated = on;
    if (on) {
      omni.add(leader.actor.root);
      leader.actor.root.position.copy(DRIVER);
      leader.actor.root.rotation.set(0, Math.PI, 0);
      leader.driven = null; leader.visible = true;
      leader.hold('sitting_talking');
    } else {
      leader.pose = null;
      leader.idle();
    }
  };
  const getaway = () => stage2h(d, ramu, world, hooks, c, { omni, leader, toz, combat, parked, heading: kerb.heading, seat, start: g.start });
  if (g.start >= 10) {
    // the test starts past the gate: the leader at the wheel, Sharma ji in the back
    g.unfollow();
    bips.visible = false;
    toz.visible = false;
    sharma.visible = false;
    seat(true);
    await getaway();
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
      seat(true);                                            // round to the wheel
      d.shot(d.front(ramu, { dist: 2.0, side: 0.5, drop: 0.15, fov: 40 }), 0);
      await d.say('lallan', ramu.face, 'omni_bhaga');
    });
  };
  await getIn();
  g.unfollow();
  hooks.step(8);
  await getaway();
}
