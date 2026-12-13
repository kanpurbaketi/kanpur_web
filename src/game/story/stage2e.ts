import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import { progress } from '../../ui/progress';
import { makeActors } from '../../world/actors';
import type { BsPark } from '../../world/bsPark';
import { SPOT } from '../../world/bsVenue';
import { gltfLoader } from '../../world/gltf';
import { findBone, HandProp } from '../../world/handProp';
import { Person } from '../../world/person';
import { Brawler, Fists } from '../brawl';
import { StoneThrow } from '../stone';
import type { Director } from './director';
import { playSfx } from './sfx';
import type { StoryHooks } from './stage1';
import { stage2f } from './stage2f';
import { aimBeam, beamGeometry, beamMat, type Cast, type Show } from './stage2d';

/*
 Stage 2, part 2, beats 23-27 (plans/12-stage2-part2.md): the blackout and mission 5.
   blackout   the floods, the spots, the bulb strings and the music go all at once (the music slurring down); the crowd boos
   Bahubali   his torch finds Lallan, the only light: "Aee electrician, ka bawaal macha rakkhe ho? ... Bhaag ke jaao
              generator pe!" "Ji bhaiya." Lallan's phone torch comes on
   mission 5  out through the staff gap to the generator room, in the dark. Behind a stack of drums: two daakus have cut the
              cable at the joint outside the door, a lantern on the ground. The one with the toz lays it on the tipped drum
              and rubs khaini in his palm; the other crouches at the cable with a big pair of cutters.
              A stone at Lallan's feet: E takes it; the punch key throws it along the arc (src/game/stone.ts). A head hit
              lays the toz man out; the other comes at Lallan, a fist fight (src/game/brawl.ts), and the toz man gets up and
              joins in with his fists. A miss: he takes up his gun and shoots Lallan dead; failed, again from the stone.
              Laid out in the fight: failed, again from the stone. Both down: E at the joint, the ring filling; the lights
              and the music come back, the crowd cheers, Lallan dances
 Test start 7: the show on, just before the blackout. Then stage2f.ts (the daakus take the show).
*/

type L = (x: number, f: number, y?: number) => THREE.Vector3;

const HIDE: [number, number] = [-24.6, 38.4];        // behind the drums, where the stone lies
const DRUMS: [number, number][] = [[-24.25, 39.55], [-24.95, 39.7], [-24.6, 40.15]];
const TOZ: [number, number] = [-22.9, 43.45];         // the man with the gun, his back half to Lallan
const CUTTER: [number, number] = [-22.45, 45.15];     // the man at the cable joint, crouched
const LANTERN: [number, number] = [-23.05, 44.5];
const GUN_ON: [number, number, number] = [-22.4, 42.6, 0.6];   // on the tipped drum (bsVenue.ts)

export async function stage2e(d: Director, ramu: Ramu, park: BsPark, world: THREE.Object3D, hooks: StoryHooks, c: Cast, show: Show, start = 0): Promise<void> {
  const L: L = (x, f, y = 0) => park.at(f, x, y);
  if (start >= 8) {
    // the gunfight's test start: the lights back, Lallan at the generator room
    const me = L(-23.0, 41.0);
    ramu.standUp(me.x, me.z, 0);
    return stage2f(d, ramu, park, world, hooks, c, show, start);
  }
  const v = park.venue;
  const { bahubali } = c;

  // ---- the lights this part brings: Bahubali's torch, Lallan's phone, the daakus' lantern (made now, all off)
  const torch = new THREE.SpotLight('#fff3dc', 0, 30, 0.22, 0.5, 2);
  const torchBeam = new THREE.Mesh(beamGeometry(), beamMat('#fff3dc', 0.22));
  torchBeam.visible = false;
  torchBeam.frustumCulled = false;
  const phone = new THREE.SpotLight('#eef4ff', 0, 16, 0.6, 0.65, 2);
  const lantern = new THREE.PointLight('#ffb35a', 0, 9, 2);
  lantern.position.copy(L(LANTERN[0], LANTERN[1], 0.45));
  world.add(torch, torch.target, torchBeam, phone, phone.target, lantern);
  const torchObj = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.2, 10).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#1d1d1f', roughness: 0.5, metalness: 0.4 }));
  world.add(torchObj);
  torchObj.visible = false;
  const torchHeld = new HandProp(torchObj, 'palm');
  const hand = findBone(bahubali.actor.root, 'RightHand');
  let torchOn = false, phoneOn = false;
  const head = new THREE.Vector3(), from = new THREE.Vector3();
  d.frame.add(() => {
    if (torchOn) {
      torchHeld.update();
      if (hand) hand.getWorldPosition(from); else from.copy(bahubali.position).setY(1.2);
      ramu.headPosition(head);
      torch.position.copy(from);
      torch.target.position.copy(head);
      torchBeam.position.copy(from);
      aimBeam(torchBeam, head);
      torchBeam.scale.x = torchBeam.scale.z = 0.28;     // a hand torch's beam, not a follow spot's
    }
    if (phoneOn) {
      const fx = -Math.sin(ramu.facing), fz = -Math.cos(ramu.facing), p = ramu.position;
      phone.position.set(p.x + fx * 0.35, p.y + 1.25, p.z + fz * 0.35);
      phone.target.position.set(p.x + fx * 6, p.y + 0.2, p.z + fz * 6);
    }
  });
  const torchUp = (on: boolean) => {
    torchOn = on; torch.intensity = on ? 110 : 0; torchBeam.visible = torchObj.visible = on;
    torchHeld.holder(on ? bahubali.actor.root : null);
  };
  const phoneUp = (on: boolean) => { phoneOn = on; phone.intensity = on ? 70 : 0; };

  // ---- the blackout
  await d.scene(async () => {
    const me = L(4.0, 34.9);
    ramu.standUp(me.x, me.z, 0);
    ramu.faceTowards(L(0, 38).x, L(0, 38).z);
    d.shot({ pos: L(2.8, 24, 2.6), look: L(0.5, 38.5, 2.0), fov: 46 }, 0);
    await d.wait(1.6);
    show.blackout();
    await d.wait(0.6);
    void playSfx('boo', 0.85, 4.5);
    await d.wait(2.2);
    // the torch: from behind Bahubali, onto Lallan's face
    bahubali.faceTowards(ramu.position.x, ramu.position.z);
    bahubali.lookAt(ramu);
    torchUp(true);
    ramu.faceTowards(bahubali.position.x, bahubali.position.z);
    d.shot(d.front(ramu, { dist: 2.4, side: -0.5, drop: 0.15, fov: 38 }), 0);
    await d.wait(0.8);
    d.shot(d.front(bahubali, { dist: 2.0, side: 0.6, drop: 0.2, fov: 40 }), 0);
    await d.say('bahubali', bahubali.face, 'bb_torch');
    d.shot(d.front(ramu, { dist: 2.0, side: -0.5, drop: 0.15, fov: 38 }), 0);
    await d.say('lallan', ramu.face, 'ji_bhaiya_b');
  });
  torchUp(false);
  bahubali.lookAt(null);
  bahubali.faceTowards(L(3.3, 20).x, L(3.3, 20).z);
  phoneUp(true);

  // ---- the two daakus, the stone, the drums
  const [daakus, tozScene] = await Promise.all([makeActors('daaku_member', 2), gltfLoader().loadAsync('models/toz.glb').then((g) => g.scene)]);
  const [tozMan, cutMan] = daakus.map((a) => { const p = new Person(a, 0, 0, 0, 0); p.talkClip = null; world.add(a.root); return p; });
  const gun = tozScene;
  gun.traverse((o) => { o.castShadow = true; });
  world.add(gun);
  const cutters = cutterMesh();
  world.add(cutters);
  const cutHeld = new HandProp(cutters, 'palm');
  for (const [x, f] of DRUMS) world.add(drum(L(x, f)));
  const lamp = lanternMesh();
  lamp.position.copy(L(LANTERN[0], LANTERN[1]));
  world.add(lamp);
  const stone = new StoneThrow(ramu, world);
  stone.targets = [tozMan];
  const toz = new Brawler(tozMan, 3, ramu, (n) => hooks.hurt?.(n));
  const cut = new Brawler(cutMan, 4, ramu, (n) => hooks.hurt?.(n), 9);
  const fists = new Fists(ramu, [toz, cut], () => void playSfx('punch', 1));
  let fight = false, gunUp = false;
  const tozHand = findBone(tozMan.actor.root, 'RightHand');
  const _f = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3(), _x = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
  d.frame.add((dt) => {
    stone.update(dt);
    if (fight) { fists.update(dt); toz.update(dt); cut.update(dt); }
    else { tozMan.update(dt); cutMan.update(dt); }
    if (cutHeld.held) cutHeld.update();
    // the gun taken up: from his right fist, the barrels on Lallan's chest
    if (gunUp && tozHand) {
      tozMan.actor.root.updateMatrixWorld(true);
      tozHand.getWorldPosition(_f);
      _t.set(ramu.position.x, ramu.position.y + 1.2, ramu.position.z).sub(_f).normalize();
      _u.set(0, 1, 0).addScaledVector(_t, -_t.y).normalize();
      _m.makeBasis(_x.crossVectors(_u, _t), _u, _t);
      gun.position.copy(world.worldToLocal(_f.clone()));
      gun.quaternion.copy(world.getWorldQuaternion(_q).invert().multiply(_q2.setFromRotationMatrix(_m)));
    }
    // the toz man's khaini: rubbing it in his palm, now and then; still (his head a fair mark) once Lallan has the stone
    if (toz.state === 'wait' && !gunUp && !stone.inHand && !stone.inAir && !tozMan.busy && Math.random() < dt * 0.5) tozMan.gesture(Math.random() < 0.5 ? 'take' : 'give', `kh${Math.random()}`, 1.8);
  });
  const atPosts = () => {
    const a = L(TOZ[0], TOZ[1]), b = L(CUTTER[0], CUTTER[1]);
    for (const [p, at] of [[tozMan, a], [cutMan, b]] as const) { p.place(at.x, at.z); p.position.y = 0; p.idle(); p.visible = true; }
    tozMan.faceTowards(b.x, b.z);
    cutMan.faceTowards(L(SPOT.cable.face[0], SPOT.cable.face[1]).x, L(SPOT.cable.face[0], SPOT.cable.face[1]).z);
    cutMan.hold('crouch');
    toz.state = 'wait'; cut.state = 'wait'; toz.hp = 3; cut.hp = 4;
    gunUp = false;
    gun.position.copy(world.worldToLocal(L(GUN_ON[0], GUN_ON[1], GUN_ON[2])));
    gun.rotation.set(0, Math.atan2(park.inward.x, park.inward.z) + 1.2, Math.PI / 2);
    cutHeld.holder(cutMan.actor.root);
    lantern.intensity = 14;
    stone.lay(L(HIDE[0] + 0.5, HIDE[1] - 0.2));
    fight = false;
  };
  atPosts();
  if (import.meta.env.DEV) (window as unknown as { __dk: unknown }).__dk = { toz, cut, stone, tozMan, cutMan };

  // mission 5: to the generator, in the dark
  const near = (p: THREE.Vector3, r: number) => () => Math.hypot(ramu.position.x - p.x, ramu.position.z - p.z) < r;
  const hide = L(HIDE[0], HIDE[1]);
  await d.mission(5, 'm.s2.gen2', [
    { at: [v.barrierGap.x, v.barrierGap.z], hint: 'm.s2.gen2.h1', done: near(v.barrierGap, 2) },
    { at: [v.staffGap.x, v.staffGap.z], hint: 'm.s2.gen2.h2', done: near(v.staffGap, 2) },
    { at: [hide.x, hide.z], hint: 'm.s2.gen2.h3', done: near(hide, 3.2) },
  ]);

  // behind the drums: what they're doing
  await d.scene(async () => {
    ramu.standUp(hide.x, hide.z, 0);
    ramu.faceTowards(L(TOZ[0], TOZ[1]).x, L(TOZ[0], TOZ[1]).z);
    ramu.yaw = ramu.facing;
    d.shot({ pos: L(HIDE[0] - 0.7, HIDE[1] - 1.0, 1.45), look: L(-22.7, 44.2, 0.9), fov: 44 }, 0);
    await d.say('lallan', ramu.face, 'daaku_dekh');
    d.shot({ pos: L(-23.6, 46.6, 1.2), look: L(CUTTER[0], CUTTER[1], 0.6), fov: 42 }, 0);
    await d.say('daaku', cutMan.face, 'kat_gaya');
    d.shot(d.front(tozMan, { dist: 1.7, side: 0.4, drop: 0.35, fov: 42 }), 0);
    tozMan.gesture('take', 'khaini', 1.8);
    await d.say('daaku', tozMan.face, 'khaini');
    d.shot(d.front(ramu, { dist: 1.6, side: 0.5, drop: 0.2, fov: 40 }), 0);
    await d.say('lallan', ramu.face, 'ek_patthar');
  });

  // the stone, the fight: again from the stone on a miss or a knock-out
  for (;;) {
    ramu.standUp(hide.x, hide.z, 0);
    ramu.faceTowards(L(TOZ[0], TOZ[1]).x, L(TOZ[0], TOZ[1]).z);
    ramu.yaw = ramu.facing;
    let landed: number | null = null;
    stone.onLand = (i) => { landed = i; };
    d.prompt = { key: 'act.s2.stone', when: () => !stone.inHand && !stone.inAir && landed === null && near(L(HIDE[0] + 0.5, HIDE[1] - 0.2), 1.3)(), act: () => stone.take() };
    await d.mission(5, 'm.s2.stone', [{ at: [hide.x, hide.z], hint: () => (stone.inHand ? 'm.s2.stone.h2' : 'm.s2.stone.h1'), done: () => landed !== null }]);
    d.prompt = null;
    if (landed === -1) {
      // a miss: he hears it, takes up his gun, and that's that
      await d.scene(async () => {
        d.shot({ pos: L(HIDE[0] - 1.6, HIDE[1] - 1.2, 1.7), look: L(-23.2, 42.6, 1.2), fov: 46 }, 0);
        tozMan.faceTowards(ramu.position.x, ramu.position.z);
        await d.say('daaku', tozMan.face, 'kaun_hai');
        tozMan.gesture('pick_up', 'gun', 0.9);
        await d.wait(0.7);
        gunUp = true;
        tozMan.faceTowards(ramu.position.x, ramu.position.z);
        tozMan.hold('gun_aim');
        d.shot(d.front(tozMan, { dist: 2.4, side: -0.6, drop: 0.3, fov: 40 }), 0);
        await d.wait(0.9);
        void playSfx('shot', 1);
        tozMan.gesture('rifle_fire', 'fire', 0.3);
        ramu.sitAt(ramu.position.x, 0, ramu.position.z, ramu.facing, 'fall');
        await d.wait(0.5);
        d.shot({ pos: L(-23.4, 41.4, 2.3), look: L(HIDE[0], HIDE[1] - 0.9, 0.3), fov: 50 }, 0);   // from where he stands, over the drums
        await d.wait(2.0);
      });
      hooks.note('fail.s2.shot');
      await d.wait(1.0);
      atPosts();
      continue;
    }
    // a head hit: the toz man goes down, the other comes at him
    void playSfx('thud', 1);
    toz.knockDown(6.5);
    fight = true;
    cutHeld.holder(null);
    cutters.position.copy(world.worldToLocal(L(CUTTER[0], CUTTER[1] + 0.3, 0.03)));
    cut.go();
    void d.say('daaku', cutMan.face, 'pakdo');
    let ko = false;
    await d.mission(5, 'm.s2.fight', [{ at: null, hint: 'm.s2.fight.h1', done: () => (toz.out && cut.out) || (ko = !!hooks.knockedOut?.()) }]);
    if (!ko) break;
    hooks.note('fail.s2.ko');
    await d.until(() => !hooks.knockedOut?.());
    atPosts();
  }

  // ---- the fix: the cable joined
  const joint = L(SPOT.cable.stand[0], SPOT.cable.stand[1]), face = L(SPOT.cable.face[0], SPOT.cable.face[1]);
  let joined = false, busy = false;
  d.prompt = {
    key: 'act.s2.join', when: () => !joined && !busy && near(joint, 1.1)(),
    act: () => {
      busy = true;
      ramu.sitAt(joint.x, 0, joint.z, Math.atan2(-(face.x - joint.x), -(face.z - joint.z)), 'pick_low');
      void d.scene(async () => {
        d.shot({ pos: L(-21.85, 43.5, 1.5), look: L(-22.45, 45.6, 0.35), fov: 50 }, 0);
        await d.tween(4, (k) => progress(t('job.s2.join'), k));
        progress(null);
      }).then(() => { progress(null); joined = true; busy = false; });
    },
  };
  await d.mission(5, 'm.s2.fix', [{ at: [joint.x, joint.z], hint: 'm.s2.fix.h1', done: () => joined }]);
  d.prompt = null;
  phoneUp(false);
  // the lights back, the music, the cheer; Lallan dances
  await d.scene(async () => {
    ramu.standUp(joint.x, joint.z, 0);
    const out = L(-23.0, 41.0), south = L(-23.0, 30);
    ramu.standUp(out.x, out.z, 0);
    ramu.faceTowards(south.x, south.z);
    d.shot({ pos: L(-22.6, 43.6, 1.7), look: L(-15, 35, 4.5), fov: 58 }, 0);
    show.restore();
    lantern.intensity = 0;
    void playSfx('applause', 1, 5);
    await d.wait(1.6);
    d.shot(d.front(ramu, { dist: 3.0, side: 0.4, drop: 0.5, fov: 44 }), 0);
    await d.say('lallan', ramu.face, 'jai_ho');
    ramu.sitAt(ramu.position.x, 0, ramu.position.z, ramu.facing, 'dance_silly');
    await d.wait(4.2);
  });
  ramu.standUp(ramu.position.x, ramu.position.z, 0);
  lantern.intensity = 0;
  stone.dispose();
  hooks.step(6);
  hooks.note('story.s2.part2d');
  await stage2f(d, ramu, park, world, hooks, c, show);
}

/** a 200 l oil drum, blue, its paint chipped */
function drum(at: THREE.Vector3): THREE.Mesh {
  const paint = new THREE.MeshStandardMaterial({ color: '#25406b', roughness: 0.75, metalness: 0.3 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 20), paint);
  m.position.set(at.x, 0.44, at.z);
  m.castShadow = m.receiveShadow = true;
  // the two rolling hoops and the rims, rusted
  const rust = new THREE.MeshStandardMaterial({ color: '#5b3a26', roughness: 0.9, metalness: 0.2 });
  for (const y of [-0.43, -0.15, 0.15, 0.43]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.292, 0.012, 6, 24).rotateX(Math.PI / 2), Math.abs(y) > 0.4 ? rust : paint);
    r.position.y = y;
    m.add(r);
  }
  return m;
}

/** a hurricane lantern: a tin base and cap, a glass chimney glowing */
function lanternMesh(): THREE.Group {
  const g = new THREE.Group(), tin = new THREE.MeshStandardMaterial({ color: '#5a4a32', roughness: 0.6, metalness: 0.5 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.1, 12), tin);
  base.position.y = 0.05;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10).scale(1, 1.3, 1), new THREE.MeshStandardMaterial({ color: '#ffd08a', emissive: '#ffb35a', emissiveIntensity: 4 }));
  glass.position.y = 0.19;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.07, 12), tin);
  cap.position.y = 0.31;
  g.add(base, glass, cap);
  return g;
}

/** a big pair of cable cutters: two long red-gripped handles, short steel jaws */
function cutterMesh(): THREE.Group {
  const g = new THREE.Group();
  const grip = new THREE.MeshStandardMaterial({ color: '#b3261e', roughness: 0.7 }), steel = new THREE.MeshStandardMaterial({ color: '#8e9296', roughness: 0.35, metalness: 0.8 });
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), grip);
    h.rotation.z = Math.PI / 2 + s * 0.07;
    h.position.set(0.05, s * 0.015, 0);
    const j = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.03), steel);
    j.position.set(0.31, s * 0.006, 0);
    g.add(h, j);
  }
  return g;
}
