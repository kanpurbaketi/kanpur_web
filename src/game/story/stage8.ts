import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import { Rider } from '../../player/rider';
import type { Targets } from '../../player/gun';
import { makeActors, type Actor } from '../../world/actors';
import { banyanOn, kurtaOn, maskOn } from '../../world/clothShell';
import { melaPeople } from '../../world/figures';
import { findBone } from '../../world/handProp';
import type { Mela } from '../../world/mela';
import { GALLERY, WELL_R } from '../../world/mautKuan';
import { GATE, KUAN, SAMMELAN, SAMMELAN_GATES, STAGE, STAGE_STAIRS } from '../../world/melaSite';
import { Person } from '../../world/person';
import { SHIVAJI_START } from '../../world/stage1Site';
import { cloneCar, loadPBR } from '../../world/vehicleModels';
import { gunAt } from '../hostages';
import type { Director } from './director';
import { hangUp, ring as phoneRing } from './phone';
import { playSfx } from './sfx';
import type { Combat, StoryBike, StoryHooks } from './stage1';
import { PoliceVan } from './stage4b';

/*
 Stage 8, "Mele ki Raat" (the user's notes of 2026-12-27). The mela by Moti Jheel, at night, shut to the public: the
 minister holds it. Played in two parts (the page goes on to the second, as stage 5's do):

   part 1, Srinivas
     the opening   dinner at home (a room of its own, out of sight), the police on the phone: Lallan is in the lock-up
                   for shooting Netaji; his wife cries; a second call: Ramu is taken, one crore, the mela by Moti Jheel
                   tomorrow evening; Ramu's voice; the house's papers into a black bag, the bag on the scooter
     mission 1     to the mela on the scooter; the guard at its gate stops him: "hum Ramu ke papa hain"; let in
     (a scene)     the lock-up: "chalo bhai, tumhe ghuma ke laate hain"; the police Scorpio to the mela; the minister on
                   the stage's sofa, a girl pressing his hand; a car and two jeeps: the other party's men, the social
                   worker and Chandu; "apne jo bola tha wo maine kar diya"; how Bittu neta died (the social worker shot
                   him: seen)
     mission 2     to the well of death, up its stair: Ramu and a woman tied at the top, a gunda: "bag khol"; the papers
                   are not a crore: "jao stage pe, baat kar ke aao"
     mission 3     to the stage: father and son; "is social worker ko goli maar do"; a gun at Srinivas's head, a
                   policeman filming; Lallan turns the pistol on the minister; the gunda shoots
   part 2, Lallan
     mission 4     the bullet in the air: he stops time (the key of stage 4), shoots the bullet, then the gunda
     the end       the minister behind the sofa, father and son behind a stall

 The minister is stage 6's (the politician's body, his banyan); "Bittu neta" is stage 6's Netaji; the social worker is
 Dinesh Kapadia. Lines the notes do not give are made up.
*/

type P2 = [number, number];
const UP = new THREE.Vector3(0, 1, 0);
export const P = (x: number, z: number, y = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);
/** a person's (and the player's) heading that faces along (dx, dz) */
export const ryTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
const STOP_KEY = 'KeyT', STOP_SECS = 6;

export function card(text: string, sub = ''): HTMLElement {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5em;color:#f4efe2;font-family:Georgia,serif;pointer-events:none;text-shadow:0 2px 12px #000;transition:opacity .6s;opacity:0;background:#000';
  el.innerHTML = `<div style="font-size:clamp(28px,5vw,64px);font-weight:700;letter-spacing:.04em">${text}</div>${sub ? `<div style="font-size:clamp(14px,2vw,24px);opacity:.8">${sub}</div>` : ''}`;
  document.body.append(el);
  requestAnimationFrame(() => { el.style.opacity = '1'; });
  return el;
}

export const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
export function box(w: number, h: number, dp: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dp), m);
  b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true;
  return b;
}
/** a pistol: its origin in the fist, the barrel along +z */
export function pistol(): THREE.Group {
  const g = new THREE.Group(), m = std('#1b1c1f', { metalness: 0.7, roughness: 0.35 });
  g.add(box(0.03, 0.04, 0.19, m, 0, 0.035, 0.06), box(0.028, 0.1, 0.04, std('#2a211a'), 0, -0.03, 0));
  return g;
}
/** a phone: a dark slab, its screen lit */
function phone(): THREE.Mesh {
  const b = box(0.07, 0.145, 0.009, [std('#111'), std('#111'), std('#111'), std('#111'), std('#9fc3ff', { emissive: '#5f86c8', emissiveIntensity: 0.8 }), std('#111')] as unknown as THREE.Material);
  b.castShadow = false;
  return b;
}
/** a room out of sight: four walls and a floor seen from inside, a bulb */
export function roomSet(scene: THREE.Object3D, at: THREE.Vector3, w: number, dp: number, wall: string, floor: string): { g: THREE.Group; bulb: THREE.PointLight } {
  const g = new THREE.Group();
  g.position.copy(at);
  const wm = std(wall, { side: THREE.BackSide }), fm = std(floor, { side: THREE.BackSide });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(w, 3, dp), [wm, wm, wm, fm, wm, wm]);
  shell.position.y = 1.5; shell.receiveShadow = true;
  const bulb = new THREE.PointLight('#ffd9a0', 0, 10, 1.3);
  bulb.position.set(0, 2.5, 0);
  g.add(shell, bulb);
  g.visible = false;
  scene.add(g);
  return { g, bulb };
}

/** somebody a bullet can hit, standing: a ray against his upright middle */
export function manTarget(p: Person, alive: () => boolean, onShot: () => void): Targets {
  const a = new THREE.Vector3(), w = new THREE.Vector3(), c = new THREE.Vector3();
  return {
    shoot(o, dir, max) {
      if (!alive() || !p.visible) return null;
      let best = -1, bd = 0.34, head = false;
      for (let h = 0.25; h <= 1.7; h += 0.12) {
        a.set(p.position.x, p.position.y + h, p.position.z);
        const tc = w.copy(a).sub(o).dot(dir);
        if (tc < 0 || tc > max) continue;
        const dd = c.copy(o).addScaledVector(dir, tc).distanceTo(a);
        if (dd < bd) { bd = dd; best = tc; head = h > 1.45; }
      }
      return best < 0 ? null : { i: 0, t: best, head };
    },
    shot() { onShot(); return 'dead'; },
    chestOf(_i, out) { return out.set(p.position.x, p.position.y + 1.25, p.position.z); },
    scare() {},
  };
}

export async function stage8(d: Director, ramu: Ramu, mela: Mela, hooks: StoryHooks, scene: THREE.Object3D, from = 0, part = 1): Promise<void> {
  const start = part === 2 ? Math.max(6, from) : Math.min(5, Math.max(1, from));
  const at = (n: number): boolean => start <= n;
  const two = part === 2;

  // ---- the mela shut: nobody after him, the kavi sammelan's people and its audience gone
  mela.crowd.huntIf = () => false;
  melaPeople.wake();                                     // (its people load only once he is near: the stage's places come with them)
  const S = await mela.sammelan;
  let emptied = 0;
  d.frame.add((dt) => { if ((emptied += dt) < 6) mela.crowd.setCount(0); });   // (the public sent home; the crowd fills itself as it loads)
  for (const p of [S.kumar, S.anchor, ...S.poets]) p.visible = false;
  S.micProp.object.visible = false;
  const hideAudience = (): void => { for (const s of S.audience) s.actor.root.visible = false; };
  hideAudience();
  d.frame.add(hideAudience);                             // (they come in as they load)

  // ---- places: the stage (its front faces east: +x), the well, the gate
  const FL = S.floor, sx = S.seats[4][0], zc = S.seats[4][1];
  const stairFoot: P2 = [(STAGE_STAIRS.x0 + STAGE_STAIRS.x1) / 2, STAGE.z0 - 4.6], stairTop: P2 = [stairFoot[0], STAGE.z0 + 0.7];
  const MK = {
    lallan: [sx + 2.3, zc - 0.9] as P2, kapadia: [sx + 2.7, zc + 1.7] as P2, chandu: [sx + 2.5, zc + 2.9] as P2,
    papa: [sx + 3.0, zc - 3.0] as P2, gunda: [sx + 3.6, zc + 4.2] as P2, cop: [STAGE.x1 - 0.8, zc - 1.2] as P2, cop2: [sx + 1.2, zc - 4.6] as P2,
  };
  const kuan = (a: number, r: number): P2 => [KUAN.x - Math.sin(a) * r, KUAN.z + Math.cos(a) * r];
  const GY = GALLERY.y, gr = WELL_R + 0.95;
  const kFoot = kuan(GALLERY.a0, WELL_R + 2.9), kTop = kuan(GALLERY.a1 + 0.06, WELL_R + 2.9);
  const kMe = kuan(GALLERY.a1 - 0.05, gr), kGunda = kuan(GALLERY.a1 - 0.32, gr), kRamu = kuan(GALLERY.a1 - 0.62, WELL_R + 1.45), kWoman = kuan(GALLERY.a1 - 0.8, WELL_R + 1.45);
  const gateOut: P2 = [GATE.x, GATE.z + 4.5], gateIn: P2 = [GATE.x, GATE.z - 5];
  const eastGate: P2 = [SAMMELAN.x1, SAMMELAN_GATES.east.z];
  const stallAt: P2 = [STAGE.x0 + 5.2, Math.max(SAMMELAN.z0 + 2.4, STAGE.z0 - 9)];
  hooks.keepTrafficOff?.(SHIVAJI_START[0], SHIVAJI_START[1], 14);
  hooks.keepTrafficOff?.(gateOut[0], gateOut[1], 22);

  // ---- the cast (in part 1 Lallan is somebody the story moves; in part 2, Srinivas)
  const [[other], [min], [ga], pas, [ba], [wa, wo], [ra], secs, boys, uncles, van, swift, bolero] = await Promise.all([
    makeActors(two ? 'srinivas' : 'lallan', 1), makeActors('politician', 1), makeActors('girl', 1, false, ['college_girl_e']), makeActors('pa', 2), makeActors('buddha', 1),
    makeActors('aunty', 2), makeActors('ramu', 1),
    Promise.all([0, 1, 2].map(() => makeActors('security', 1, false, ['police_khaki']))).then((a) => a.flat()),
    makeActors('boy', 5, false, ['college_boy_b', 'college_boy_d', '', 'college_boy_f', 'college_boy_c']), makeActors('uncle', 4, false, ['uncle_b', 'uncle_e', 'uncle_c', 'uncle_f']),
    PoliceVan.make(scene), loadPBR('swift').catch(() => []), loadPBR('bolero').catch(() => []),
  ]);
  const person = (a: Actor, p: readonly [number, number], shown = false, y = 0): Person => {
    scene.add(a.root);
    const q = new Person(a, p[0], y, p[1], 0);
    q.talkClip = null;
    q.visible = shown;
    d.frame.add((dt) => { if (q.visible) q.update(dt); });
    return q;
  };
  const onStage = (q: Person, p: P2, faceTo?: P2): void => { q.visible = true; q.floor = S.ground; q.place(p[0], p[1]); q.position.y = S.ground(p[0], p[1]); if (faceTo) q.faceTowards(faceTo[0], faceTo[1]); };
  const mate = person(other, MK.lallan);                 // (part 1: Lallan; part 2: Srinivas)
  const mantri = person(min, S.seats[4]), girl = person(ga, S.seats[5]);
  const kapadia = person(pas[0], MK.kapadia), kapadia2 = person(pas[1], MK.kapadia), bittu = person(ba, MK.kapadia);
  const wife = person(wa, MK.kapadia), woman = person(wo, kWoman), kidRamu = person(ra, kRamu);
  const [copA, copB, guard] = secs.map((a) => person(a, gateOut));
  const chandu = person(boys[0], MK.chandu), gunda = person(boys[1], MK.gunda), kGoon = person(boys[2], kGunda);
  const goons = [boys[3], boys[4], ...uncles].map((a) => person(a, eastGate));
  maskOn(boys[2].root, '#2b2f36');
  banyanOn(min.root);
  van.visible = false;
  // the minister on the sofa, the girl beside him, her hands on his arm
  const seat = (q: Person, i: number, clip = 'sitting_talking'): void => { q.visible = true; q.floor = null; q.place(S.seats[i][0], S.seats[i][1], S.facing); q.position.y = S.seatY; q.hold(clip, 0.8, 0); };
  const girlRig = new Rider(ga.root.children[0]);
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
  let massage = false, mT = 0;
  d.frame.add((dt) => {
    if (!massage || !girl.visible || !mantri.visible) return;
    mT += dt;
    const arm = findBone(min.root, 'RightForeArm') ?? findBone(min.root, 'LeftForeArm');
    if (!arm) return;
    arm.getWorldPosition(_a);
    for (const [i, side] of (['Left', 'Right'] as const).entries()) {
      _b.copy(_a).addScaledVector(UP, 0.05 + Math.sin(mT * 3 + i * 1.7) * 0.012); _b.x += (i ? 0.06 : -0.06);
      _c.copy(_b).addScaledVector(UP, -0.3); _c.z += i ? 0.3 : -0.3;
      girlRig.reach(side, _b, _c, 1);
    }
  });
  const sitMantri = (): void => {
    seat(mantri, 4); seat(girl, 5);
    girl.position.x += 0.05;
    girl.faceTowards(S.seats[4][0], S.seats[4][1]);
    girl.place(girl.position.x, girl.position.z, ryTo(0.55, S.seats[4][1] - S.seats[5][1]));
    girl.position.y = S.seatY;
    massage = true;
  };

  // ---- cars: the other party's car and two jeeps (in through the sammelan's east gate, in a line)
  const cars = [swift, bolero, bolero].map((parts, i) => { const c = parts.length ? cloneCar(parts, ['#e8e6df', '#2c3a2f', '#3a3d42'][i]) : new THREE.Group(); c.visible = false; c.rotation.y = -Math.PI / 2; scene.add(c); return c; });
  const carStop = [STAGE.x1 + 8, STAGE.x1 + 14.5, STAGE.x1 + 21].map((x) => Math.min(x, SAMMELAN.x1 - 3));
  const carsIn = (): void => { cars.forEach((c, i) => { c.visible = true; c.position.set(carStop[i], S.ground(carStop[i], eastGate[1]), eastGate[1]); }); };
  const goonsOut = (): void => {
    goons.forEach((g, i) => { const k = 1 + (i >> 1), sd = i % 2 ? 1 : -1; g.visible = true; g.place(carStop[k] - 1 + (i % 3) * 0.7, eastGate[1] + sd * (1.7 + (i % 3) * 0.5)); g.faceTowards(STAGE.x1, zc); g.hold(i % 2 ? 'guard_stand' : 'idle'); });
  };

  // ---- things in hands: pistols (the gunda's, Kapadia's in what is remembered, the one given to Lallan), phones
  const gGun = pistol(), kGun = pistol(), lGun = pistol(), copPhone = phone(), myPhone = phone();
  for (const o of [gGun, kGun, lGun, copPhone, myPhone]) { o.visible = false; scene.add(o); }
  const aim = { gunda: null as THREE.Vector3 | null, kap: null as THREE.Vector3 | null, mate: null as THREE.Vector3 | null, film: false, call: 0 };
  const aimPose = (q: Person): void => { if (q.actor.has('shotting_pistol')) { q.hold('shotting_pistol', 0, 0.15); q.actor.holdAt('shotting_pistol', 0.9, 0.15); } };
  const copRig = new Rider(secs[0].root.children[0]);
  const _h = new THREE.Vector3(), _f = new THREE.Vector3();
  d.frame.add(() => {
    gGun.visible = !!aim.gunda && gunda.visible; if (gGun.visible) gunAt(gunda, gGun, scene, aim.gunda!);
    kGun.visible = !!aim.kap && kapadia2.visible; if (kGun.visible) gunAt(kapadia2, kGun, scene, aim.kap!);
    lGun.visible = !!aim.mate && mate.visible && !two; if (lGun.visible) gunAt(mate, lGun, scene, aim.mate!);
    copPhone.visible = aim.film && copA.visible;
    if (copPhone.visible && copA.headPosition(_h)) {
      _f.set(-Math.sin(copA.facing), 0, -Math.cos(copA.facing));
      _a.copy(_h).addScaledVector(_f, 0.38).addScaledVector(UP, -0.08);
      _b.copy(_a).addScaledVector(UP, -0.35).addScaledVector(_f, -0.1);
      copRig.reach('Right', _a, _b, 1);
      copPhone.position.copy(_a).addScaledVector(UP, 0.07);
      copPhone.rotation.set(0, copA.facing, Math.PI / 2);
    }
    // Srinivas's phone at his ear (part 1: he is the player)
    myPhone.visible = aim.call > 0 && !two;
    if (myPhone.visible && ramu.rider && ramu.headPosition(_h)) {
      _f.set(-Math.sin(ramu.facing), 0, -Math.cos(ramu.facing));
      _c.crossVectors(_f, UP);
      _a.copy(_h).addScaledVector(_c, 0.11).addScaledVector(UP, -0.02).addScaledVector(_f, 0.03);
      _b.copy(_a).addScaledVector(_c, 0.3).addScaledVector(UP, -0.35);
      ramu.rider.reach('Right', _a, _b, aim.call);
      myPhone.position.copy(_a);
      myPhone.rotation.set(0, ramu.facing + Math.PI / 2, 0.15);
    }
  });

  // ---- moving people about
  const walkP = async (p: Person, to: readonly [number, number], speed = 1.5): Promise<void> => {
    p.walkTo(to[0], to[1], speed);
    await d.until(() => !p.walking || d.skipped);
    p.place(to[0], to[1]);
    if (p.floor) p.position.y = p.floor(to[0], to[1]);
  };
  const upStage = async (p: Person, mark: P2, speed = 1.6): Promise<void> => { p.floor = S.ground; await walkP(p, stairFoot, speed); await walkP(p, stairTop, speed * 0.8); await walkP(p, mark, speed); };
  const walkMe = async (to: readonly [number, number], speed = 1.4, clip = 'walk'): Promise<void> => {
    const x0 = ramu.position.x, z0 = ramu.position.z, dx = to[0] - x0, dz = to[1] - z0, len = Math.hypot(dx, dz), ry = ryTo(dx, dz);
    if (len > 0.05) await d.tween(Math.max(0.3, len / speed), (k) => { const x = x0 + dx * k, z = z0 + dz * k; ramu.sitAt(x, S.ground(x, z), z, ry, clip); });
    ramu.sitAt(to[0], S.ground(to[0], to[1]), to[1], ry, 'idle');
  };
  const meAt = (p: P2, faceTo: P2, y = S.ground(p[0], p[1]), clip = 'idle'): void => ramu.sitAt(p[0], y, p[1], ryTo(faceTo[0] - p[0], faceTo[1] - p[1]), clip);
  const face = (who: Person | Ramu, fov = 38, side = 0.5, back = 2.1): void => d.shot(d.front(who, { dist: back, side, drop: 0.15, fov }), 0);
  const wide = (fromX: number, fromZ: number, y: number, to: P2, toY: number, fov = 46, drift?: THREE.Vector3): void => d.shot({ pos: P(fromX, fromZ, y), look: P(to[0], to[1], toY), fov }, 0, drift);

  // ---- the stage as it stands once everybody is on it
  const tableau = (withPapa: boolean): void => {
    sitMantri();
    onStage(kapadia, MK.kapadia, S.seats[4]); kapadia.idle();
    onStage(chandu, MK.chandu, S.seats[4]); chandu.idle();
    onStage(gunda, MK.gunda, MK.papa); gunda.idle();
    onStage(copA, MK.cop, S.seats[4]); copA.idle();
    onStage(copB, MK.cop2, MK.lallan); copB.hold('guard_stand');
    carsIn(); goonsOut();
    if (!two) { onStage(mate, MK.lallan, S.seats[4]); mate.idle(); }
    else if (withPapa) { onStage(mate, MK.papa, MK.lallan); mate.idle(); }
  };

  let combat: Combat | null = null;
  const arms = (): Combat => {
    if (!combat) { combat = hooks.combat!(); void combat.gun.useModel('beretta'); combat.gun.ammo = null; combat.gun.sealed = true; }
    return combat;
  };
  const draw = (): void => { const c = arms(); c.gun.sealed = false; c.gun.choose('revolver'); document.body.classList.add('armed'); };
  const holster = (): void => { if (!combat) return; combat.gun.sealed = false; combat.gun.choose('fists'); combat.gun.sealed = true; ramu.lowerGun(); document.body.classList.remove('armed'); };

  if (import.meta.env.DEV) Object.assign(window, { __s8: { S, MK, mate, mantri, girl, kapadia, gunda, kGoon, kidRamu, woman, guard, cars, van, stairFoot, stairTop, kFoot, kTop, kMe, gateOut, gateIn, stallAt, GY } });

  // =========================================================================================================== part 1
  let bike: StoryBike | null = null;
  const bag = box(0.42, 0.3, 0.14, std('#101012', { roughness: 0.6 }));
  bag.visible = false; scene.add(bag);
  // the bag in his left hand whenever he is on his feet with it
  let carrying = false;
  // his kurta, for going out (at dinner he sits as he is at home); in part 2 it is on the Srinivas the story moves
  let kurta: THREE.Object3D | null = null, kurtaWant = false;
  if (two) kurtaOn(other.root);
  else d.frame.add(() => { if (!kurta && ramu.skeleton) kurta = kurtaOn(ramu.skeleton); if (kurta) kurta.visible = kurtaWant; });
  d.frame.add(() => {
    bag.visible = carrying;
    if (!carrying) return;
    const hand = ramu.skeleton ? findBone(ramu.skeleton, 'LeftHand') : null;
    if (bike?.on || !hand) { bag.visible = !!bike && bike.on; if (bike?.on) { bag.position.set(bike.x, 0.62, bike.z); bag.rotation.y = bike.heading; } return; }
    hand.getWorldPosition(_a);
    bag.position.copy(_a).addScaledVector(UP, -0.2);
    bag.rotation.y = ramu.facing;
  });

  if (!two) {
    const scooterAt: [number, number, number] = [SHIVAJI_START[0] + 1.6, SHIVAJI_START[1] + 1, Math.PI];
    bike = hooks.bike?.(scooterAt[0], scooterAt[1], scooterAt[2], 'scooter') ?? null;
    const here = (): P2 => (bike?.on ? [bike.x, bike.z] : [ramu.position.x, ramu.position.z]);

    // ------------------------------------------------------------------------------------------- the opening: dinner
    if (at(1)) {
      const H = P(SHIVAJI_START[0], SHIVAJI_START[1], 340), home = roomSet(scene, H, 4.2, 4.6, '#b9a98a', '#6e5a48');
      const mat = box(2.2, 0.02, 1.5, std('#8a2f2a'), 0, 0.012, 0); home.g.add(mat);
      for (const sx0 of [-0.45, 0.45]) { const th = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.025, 20), std('#c9ccd0', { metalness: 0.8, roughness: 0.3 })); th.position.set(sx0 * 0.55, 0.04, 0.0); home.g.add(th); }
      home.g.add(box(0.9, 0.5, 0.4, std('#4a3524'), 1.5, 0.25, -1.9), box(0.5, 0.32, 0.06, std('#0d0d10'), 1.5, 0.75, -1.95));
      const sitMe: P2 = [H.x - 0.62, H.z], sitHer: P2 = [H.x + 0.62, H.z];
      await d.scene(async () => {
        home.g.visible = true; home.bulb.intensity = 14;
        wife.visible = true; wife.floor = null;
        wife.place(sitHer[0], sitHer[1]); wife.position.y = H.y; wife.faceTowards(sitMe[0], sitMe[1]);
        wife.hold(wife.actor.has('floor_cross') ? 'floor_cross' : 'sitting_talking', 0.8, 0);
        meAt(sitMe, sitHer, H.y, 'floor_cross');
        wide(H.x - 0.2, H.z + 2.1, H.y + 1.25, [H.x, H.z - 0.2], H.y + 0.45, 44, new THREE.Vector3(0.04, 0, 0));
        await d.wait(2.2);
        // the first call
        const stop = d.skipped ? null : phoneRing(0.45);
        await d.wait(1.8);
        stop?.();
        await d.tween(0.5, (k) => { aim.call = k; });
        face(ramu, 36, 0.5, 1.7);
        await d.say('police_phone', null, 'andar');
        meAt(sitMe, sitHer, H.y, 'idle');                 // (up on his feet)
        wide(H.x - 0.4, H.z + 2.2, H.y + 1.45, [sitMe[0], sitMe[1]], H.y + 1.2, 40);
        await d.say('srinivas', ramu.face, 'kahe');
        await d.say('police_phone', null, 'goli');
        await d.say('srinivas', ramu.face, 'kaun_thana');
        await d.say('police_phone', null, 'thana');
        if (!d.skipped) hangUp();
        await d.tween(0.4, (k) => { aim.call = 1 - k; });
        face(wife, 36, -0.5, 1.8);
        await d.say('wife', wife.face, 'ka_hua');
        face(ramu, 36, 0.5, 1.8);
        await d.say('srinivas', ramu.face, 'jail');
        wide(H.x + 0.1, H.z + 1.9, H.y + 0.9, [sitHer[0], sitHer[1]], H.y + 0.55, 36);
        wife.hold(wife.actor.has('floor_knees') ? 'floor_knees' : 'disappointed', 0.9, 0.3);
        wife.face.laughing = false;
        await d.say('wife', wife.face, 'maiya');
        // the second call
        const stop2 = d.skipped ? null : phoneRing(0.45);
        await d.wait(1.6);
        stop2?.();
        await d.tween(0.4, (k) => { aim.call = k; });
        face(ramu, 34, -0.5, 1.6);
        await d.say('kidnapper', null, 'crore');
        await d.say('srinivas', ramu.face, 'are_ramu');
        await d.say('ramu_phone', null, 'bacha_lo');
        if (!d.skipped) hangUp();
        await d.tween(0.4, (k) => { aim.call = 1 - k; });
        await d.wait(0.8);
        // the house's papers into a black bag
        const papers = box(0.3, 0.02, 0.21, std('#e8e2cf'), H.x - 1.3, H.y + 0.03, H.z - 0.9);
        scene.add(papers);
        bag.visible = true; bag.position.set(H.x - 1.3, H.y + 0.16, H.z - 1.25); bag.rotation.set(0, 0, 0);
        meAt([H.x - 1.25, H.z - 0.35], [H.x - 1.3, H.z - 1.2], H.y, 'idle');
        wide(H.x - 0.1, H.z + 0.6, H.y + 1.3, [H.x - 1.3, H.z - 1.0], H.y + 0.3, 38);
        ramu.gesture('pick_up', 0.9, 0.3);
        await d.wait(1.3);
        scene.remove(papers);
        void playSfx('thud', 0.15);
        await d.wait(0.9);
        await d.fade(1, 0.6);
        home.g.visible = false; home.bulb.intensity = 0; wife.visible = false;
        // outside: the bag on the scooter
        carrying = true; kurtaWant = true;
        ramu.standUp(SHIVAJI_START[0], SHIVAJI_START[1], 0);
        ramu.faceTowards(scooterAt[0], scooterAt[1]); ramu.yaw = Math.PI;
        const c = card(t('s8.nextday'), t('s8.nextday.sub'));
        await d.wait(2.2);
        c.style.opacity = '0'; setTimeout(() => c.remove(), 700);
        await d.fade(0, 0.7);
      });
      ramu.standUp(SHIVAJI_START[0], SHIVAJI_START[1], 0);
    }
    carrying = true; kurtaWant = true;

    // ------------------------------------------------------------------------------------------- mission 1: to the mela
    if (at(2)) {
      guard.visible = true; guard.place(GATE.x + 1.6, GATE.z + 2.2); guard.faceTowards(gateOut[0], gateOut[1] + 6); guard.hold('guard_stand');
      if (start === 2) { bike?.put(gateOut[0] + 3, gateOut[1] + 9, Math.PI); ramu.standAt(gateOut[0], gateOut[1] + 9); }
      else await d.mission(1, 'm.s8.mela', [
        { at: () => (bike ? [bike.x, bike.z] : gateOut), hint: 'm.s8.mela.h1', done: () => !bike || bike.on },
        { at: gateOut, hint: 'm.s8.mela.h2', done: () => dist(here()[0], here()[1], gateOut[0], gateOut[1]) < 9 },
      ]);
      if (bike?.on) { const out = bike.off(); if (out) ramu.standAt(out[0], out[1]); }
      await d.scene(async () => {
        meAt(gateOut, [guard.position.x, guard.position.z], 0);
        guard.faceTowards(gateOut[0], gateOut[1]);
        wide(gateOut[0] - 3.2, gateOut[1] + 3.4, 1.6, [GATE.x + 0.8, GATE.z + 2.6], 1.3, 46, new THREE.Vector3(0.06, 0, 0));
        guard.gesture('angry_point', 'ruko', 1.5);
        await d.say('guard', guard.face, 'band');
        face(ramu, 38, 0.5);
        await d.say('srinivas', ramu.face, 'ramu_ke_papa');
        face(guard, 38, -0.5);
        await d.say('guard', guard.face, 'jaane_do');
        guard.hold('guard_stand');
        wide(gateOut[0] + 2.4, gateOut[1] + 5, 1.7, gateIn, 1.2, 46);
        await walkMe(gateIn, 1.4);
      });
      ramu.standUp(gateIn[0], gateIn[1], 0);
      hooks.step(1);
      await hooks.passed?.('m.s8.mela.done');
    }

    // ------------------------------------------------------------------------------------------- Lallan brought to the mela
    if (at(3)) {
      const C = P(GATE.x, GATE.z, 360), cell = roomSet(scene, C, 3.4, 6.4, '#6f6a5c', '#4a463e');
      const iron = std('#1d1e21', { metalness: 0.6, roughness: 0.5 });
      for (let x = -1.65; x <= 1.66; x += 0.15) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 3, 6), iron); b.position.set(x, 1.5, 0.6); cell.g.add(b); }
      cell.g.add(box(1.8, 0.08, 0.5, std('#5a4632'), -0.4, 0.44, -2.75));
      cell.bulb.position.set(0, 2.6, 1.9);
      await d.scene(async () => {
        await d.fade(1, 0.5);
        meAt(gateIn, [STAGE.x1, zc], 0);
        cell.g.visible = true; cell.bulb.intensity = 9;
        mate.visible = true; mate.floor = null; mate.place(C.x - 0.4, C.z - 2.62, Math.PI); mate.position.y = C.y - 0.02; mate.hold('sitting_talking', 0.6, 0);
        copB.visible = true; copB.floor = null; copB.place(C.x + 0.5, C.z + 1.4, 0); copB.position.y = C.y; copB.faceTowards(mate.position.x, mate.position.z);
        wide(C.x + 0.3, C.z + 2.7, C.y + 1.45, [C.x - 0.4, C.z - 2.6], C.y + 0.95, 40, new THREE.Vector3(0, 0, -0.08));
        const c = card(t('s8.thana'), t('s8.thana.sub'));
        await d.wait(1.8);
        c.style.opacity = '0'; setTimeout(() => c.remove(), 700);
        await d.fade(0, 0.7);
        copB.gesture('angry_point', 'chalo', 1.6);
        await d.say('police', copB.face, 'ghuma');
        wide(C.x - 0.1, C.z + 0.9, C.y + 1.25, [C.x - 0.4, C.z - 2.6], C.y + 1.0, 30);
        await d.say('lallan', mate.face, 'kahan');
        await d.fade(1, 0.6);
        cell.g.visible = false; cell.bulb.intensity = 0;
        // the police car to the mela's gate
        const y0 = GATE.z + 9;
        van.visible = true; van.put(GATE.x + 60, y0, -1, 0); van.sirenOn(false);
        const flash = (dt: number): void => van.update(dt, () => 3, 0);
        d.frame.add(flash);
        mate.visible = false; copB.visible = false;
        wide(GATE.x - 6, GATE.z + 15, 1.7, [GATE.x + 10, y0], 1.0, 44);
        await d.fade(0, 0.6);
        await d.tween(4.2, (k) => { const e = 1 - (1 - k) * (1 - k); van.moveTo(GATE.x + 60 - e * 57, y0); });
        await d.wait(0.6);
        await d.fade(1, 0.5);
        d.frame.delete(flash);
        van.visible = false;
        // the stage: the minister, the girl at his hand
        sitMantri();
        onStage(copA, stairFoot); onStage(copB, [stairFoot[0] + 0.8, stairFoot[1] - 1]); onStage(mate, [stairFoot[0], stairFoot[1] - 1.2]);
        mate.idle(); copA.idle(); copB.idle();
        wide(STAGE.x1 + 3.5, zc + 2.2, FL + 1.5, S.seats[4], FL + 0.9, 40, new THREE.Vector3(-0.06, 0, 0));
        await d.fade(0, 0.7);
        await d.wait(1.6);
        void upStage(copA, MK.cop, 1.7);
        void upStage(copB, MK.cop2, 1.5);
        wide(STAGE.x1 + 1.5, STAGE.z0 - 1.5, FL + 1.7, stairTop, FL + 1.1, 46);
        await upStage(mate, MK.lallan, 1.5);
        mate.faceTowards(S.seats[4][0], S.seats[4][1]); copA.faceTowards(S.seats[4][0], S.seats[4][1]); copB.faceTowards(MK.lallan[0], MK.lallan[1]);
        face(mantri, 34, 0.5, 2.3);
        await d.say('sharma', mantri.face, 'aao_baitho');
        // the other party: a car, two jeeps
        cars.forEach((c2) => { c2.visible = true; });
        wide(STAGE.x1 + 1.2, zc - 3.4, FL + 1.8, [carStop[1], eastGate[1]], 0.9, 50);
        await d.tween(4.2, (k) => { const e = 1 - (1 - k) * (1 - k); cars.forEach((c2, i) => { const x0 = SAMMELAN.x1 + 26 + i * 8; c2.position.set(x0 + (carStop[i] - x0) * e, 0.02, eastGate[1]); }); });
        void playSfx('thud', 0.5);
        goonsOut();
        for (const [i, q] of [kapadia, chandu].entries()) { q.visible = true; q.floor = S.ground; q.place(carStop[0] - 0.5, eastGate[1] + (i ? 1.4 : -1.4)); }
        await d.wait(1.0);
        const round: P2 = [STAGE.x1 + 2.2, STAGE.z0 - 4.8];
        void (async () => { await walkP(chandu, [round[0] + 0.8, round[1]], 1.9); await upStage(chandu, MK.chandu, 1.9); chandu.faceTowards(S.seats[4][0], S.seats[4][1]); })();
        await walkP(kapadia, round, 1.9);
        wide(STAGE.x1 + 1.5, STAGE.z0 - 1.5, FL + 1.7, stairTop, FL + 1.1, 46);
        await upStage(kapadia, MK.kapadia, 1.8);
        kapadia.faceTowards(S.seats[4][0], S.seats[4][1]);
        await d.until(() => !chandu.walking || d.skipped);
        face(mantri, 34, -0.5, 2.3);
        await d.say('sharma', mantri.face, 'aao_chandu');
        face(kapadia, 36, 0.5);
        kapadia.talkClip = 'talk';
        await d.say('kapadia', kapadia.face, 'biwi');
        face(mantri, 34, 0.5, 2.3);
        await d.say('sharma', mantri.face, 'le_jaana');
        face(mate, 36, -0.5);
        mate.talkClip = 'talk';
        await d.say('lallan', mate.face, 'nahi_maare');
        face(mantri, 32, 0.5, 2.1);
        await d.say('sharma', mantri.face, 'pata_hai');
        // as it was: the social worker's shot
        await d.fade(1, 0.35);
        const F = P(KUAN.x, KUAN.z, 380), then = roomSet(scene, F, 9, 9, '#2a2c33', '#34322e');
        then.g.visible = true; then.bulb.color.set('#9fb4ff'); then.bulb.intensity = 16; then.bulb.position.set(0, 2.7, 1);
        for (const q of [kapadia2, bittu]) { q.visible = true; q.floor = null; }
        bittu.place(F.x, F.z - 1.6); bittu.position.y = F.y; bittu.faceTowards(F.x - 3, F.z - 1.6); bittu.idle();
        kapadia2.place(F.x + 1.4, F.z + 1.6); kapadia2.position.y = F.y; kapadia2.faceTowards(F.x, F.z - 1.6);
        aimPose(kapadia2);
        aim.kap = P(F.x, F.z - 1.6, F.y + 1.35);
        wide(F.x + 2.6, F.z + 3.4, F.y + 1.5, [F.x, F.z - 1.4], F.y + 1.2, 40, new THREE.Vector3(-0.1, 0, -0.1));
        await d.fade(0, 0.35);
        await d.wait(1.5);
        void playSfx('shot', 1);
        bittu.gesture('fall', 'bittu', 99999);
        await d.wait(2.2);
        await d.fade(1, 0.4);
        aim.kap = null; kapadia2.visible = false; bittu.visible = false; then.g.visible = false; then.bulb.intensity = 0;
        face(kapadia, 34, -0.5);
        await d.fade(0, 0.4);
        await d.wait(1.8);
        await d.fade(1, 0.5);
        ramu.standUp(gateIn[0], gateIn[1], 0);
        ramu.faceTowards(KUAN.x, KUAN.z); ramu.yaw = ramu.facing;
        void d.fade(0, 0.7);
      });
    }
    tableau(false);
    kapadia.talkClip = 'talk'; mate.talkClip = 'talk';

    // ------------------------------------------------------------------------------------------- mission 2: the well of death
    const tie = (q: Person, p: P2): void => {
      q.visible = true; q.floor = null; q.place(p[0], p[1]); q.position.y = GY; q.faceTowards(KUAN.x + (p[0] - KUAN.x) * 2, KUAN.z + (p[1] - KUAN.z) * 2); q.idle();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), std('#d8dbde', { metalness: 0.5 }));
      const bx = p[0] - Math.sin(q.facing) * -0.2, bz = p[1] - Math.cos(q.facing) * -0.2;
      post.position.set(bx, GY + 1.1, bz); scene.add(post);
      for (const h of [0.75, 0.95, 1.15]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.014, 6, 18), std('#8a6a3a')); r.rotation.x = Math.PI / 2; r.position.set((p[0] + bx) / 2, GY + h * (q === kidRamu ? 0.88 : 1), (p[1] + bz) / 2); scene.add(r); }
    };
    tie(kidRamu, kRamu); tie(woman, kWoman);
    kGoon.visible = true; kGoon.floor = null; kGoon.place(kGunda[0], kGunda[1]); kGoon.position.y = GY; kGoon.faceTowards(kTop[0], kTop[1]); kGoon.hold('guard_stand');
    if (at(4)) {
      if (start === 4) { ramu.standAt(gateIn[0], gateIn[1]); }
      await d.mission(2, 'm.s8.kuan', [
        { at: kFoot, hint: 'm.s8.kuan.h1', done: (x, z) => dist(x, z, kFoot[0], kFoot[1]) < 4 },
        { at: kTop, hint: 'm.s8.kuan.h2', done: (x, z) => ramu.position.y > GY - 0.6 && dist(x, z, kTop[0], kTop[1]) < 3.4 },
      ]);
      await d.scene(async () => {
        meAt(kMe, kGunda, GY);
        kGoon.faceTowards(kMe[0], kMe[1]);
        const out = (p: P2, k: number): P2 => [KUAN.x + (p[0] - KUAN.x) * k, KUAN.z + (p[1] - KUAN.z) * k];
        const eye = out(kMe, 1.12);
        wide(eye[0], eye[1], GY + 1.6, kRamu, GY + 1.1, 50);
        await d.wait(1.6);
        face(kidRamu, 34, 0.4, 1.7);
        kidRamu.talkClip = 'talk';
        await d.say('ramu', kidRamu.face, 'papa');
        face(kGoon, 36, -0.5, 1.9);
        kGoon.gesture('angry_point', 'bag', 1.4);
        await d.say('goon', kGoon.face, 'bag_khol');
        face(ramu, 36, 0.5, 1.9);
        ramu.gesture('give', 0.9, 0.6);
        await d.say('srinivas', ramu.face, 'papers');
        face(kGoon, 36, -0.5, 1.9);
        kGoon.gesture('argue', 'abe', 2.2);
        await d.say('goon', kGoon.face, 'stage_pe');
        kGoon.hold('guard_stand');
      });
      ramu.standUp(kMe[0], kMe[1], GY);
      hooks.step(2);
      await hooks.passed?.('m.s8.kuan.done');
    }

    // ------------------------------------------------------------------------------------------- mission 3: the stage
    if (start === 5) ramu.standAt(stairFoot[0] + 6, stairFoot[1] - 4);
    await d.mission(3, 'm.s8.stage', [
      { at: stairFoot, hint: 'm.s8.stage.h1', done: (x, z) => dist(x, z, stairFoot[0], stairFoot[1]) < 3 || (ramu.position.y > FL - 0.3 && dist(x, z, stairTop[0], stairTop[1]) < 4) },
    ]);
    await d.scene(async () => {
      meAt(stairFoot, stairTop);
      wide(STAGE.x1 + 1.5, STAGE.z0 - 1.5, FL + 1.7, stairTop, FL + 1.1, 46);
      await walkMe(stairTop, 1.3);
      await walkMe(MK.papa, 1.3);
      meAt(MK.papa, MK.lallan);
      mate.faceTowards(MK.papa[0], MK.papa[1]);
      face(ramu, 38, 0.5);
      await d.say('srinivas', ramu.face, 'are_lallan');
      face(mate, 38, -0.5);
      await d.say('lallan', mate.face, 'papa_yahan');
      face(ramu, 38, 0.5);
      await d.say('srinivas', ramu.face, 'kidnap');
      mate.faceTowards(S.seats[4][0], S.seats[4][1]);
      face(mate, 36, -0.5);
      await d.say('lallan', mate.face, 'chhod_do');
      face(mantri, 32, 0.5, 2.2);
      await d.say('sharma', mantri.face, 'ek_kaam');
      face(mate, 36, -0.5);
      await d.say('lallan', mate.face, 'chi_chi');
      face(mantri, 32, -0.5, 2.2);
      await d.say('sharma', mantri.face, 'aankhe_band');
      // a gun at Srinivas's head; a policeman's phone up
      void playSfx('cock', 0.8);
      aimPose(gunda);
      ramu.headPosition(_h);
      aim.gunda = _h.clone();
      aim.film = true;
      copA.faceTowards(MK.lallan[0], MK.lallan[1]);
      wide(STAGE.x1 + 2.4, zc + 0.8, FL + 1.7, MK.papa, FL + 1.3, 44, new THREE.Vector3(0, 0, -0.08));
      await d.wait(2.2);
      face(copA, 36, 0.5, 1.8);
      await d.wait(1.6);
      face(mantri, 30, 0.5, 2.0);
      await d.say('sharma', mantri.face, 'blame');
      // the pistol in Lallan's hand: on the social worker; a long moment; then on the minister
      mate.faceTowards(MK.kapadia[0], MK.kapadia[1]);
      aimPose(mate);
      aim.mate = P(MK.kapadia[0], MK.kapadia[1], FL + 1.45);
      kapadia.hold('crouch', 0.7); kapadia.talkClip = null;
      wide(sx + 4.6, zc - 2.6, FL + 1.6, MK.kapadia, FL + 1.2, 40, new THREE.Vector3(-0.05, 0, 0.05));
      await d.wait(1.6);
      face(mate, 30, -0.4, 1.6);
      await d.wait(2.6);
      mate.faceTowards(S.seats[4][0], S.seats[4][1]);
      aim.mate = P(S.seats[4][0], S.seats[4][1], S.seatY + 1.15);
      wide(STAGE.x1 + 1.6, zc - 3.6, FL + 1.7, S.seats[4], FL + 1.0, 42);
      await d.wait(0.9);
      face(mate, 34, -0.5);
      await d.say('lallan', mate.face, 'thok_denge');
      face(mantri, 30, 0.5, 2.0);
      await d.wait(1.2);
      wide(sx + 0.4, zc - 1.2, FL + 1.6, MK.gunda, FL + 1.3, 40);
      await d.wait(0.9);
      void playSfx('shot', 1);
      await d.wait(0.12);
      d.timeScale = 0.05;
      await d.wait(0.05);
    });
    d.timeScale = 1;
    hooks.step(3);
    hooks.nextPart?.();
    return;
  }

  // =========================================================================================================== part 2
  tableau(true);
  aimPose(gunda);
  aim.film = true;
  kapadia.hold('crouch', 0.7);
  const lallanAt = MK.lallan, toMantri = ryTo(S.seats[4][0] - lallanAt[0], S.seats[4][1] - lallanAt[1]);
  ramu.standAt(lallanAt[0], lallanAt[1], FL);
  ramu.yaw = Math.atan2(MK.gunda[0] - lallanAt[0], MK.gunda[1] - lallanAt[1]) + Math.PI; ramu.pitch = -0.05;
  void toMantri;

  // ------------------------------------------------------------------------------------------- mission 4: the bullet
  const muzzle = P(MK.gunda[0], MK.gunda[1], FL + 1.45), headOf = P(MK.papa[0], MK.papa[1], FL + 1.5);
  { const dd = headOf.clone().sub(muzzle).setY(0).normalize(); muzzle.addScaledVector(dd, 0.55); }
  aim.gunda = headOf;
  const slug = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffe9a8' }));
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.003, 1.1, 8).rotateX(Math.PI / 2).translate(0, 0, -0.55), new THREE.MeshBasicMaterial({ color: '#ffb44a', transparent: true, opacity: 0.75 }));
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffb030', transparent: true, opacity: 0.28, depthWrite: false }));
  slug.add(trail, glow); slug.visible = false; scene.add(slug);
  slug.lookAt(headOf);
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;transition:opacity .25s;background:radial-gradient(ellipse at center,rgba(90,140,255,0) 35%,rgba(40,70,190,0.42) 100%);box-shadow:inset 0 0 0 3px rgba(150,190,255,0.5)';
  document.body.append(veil);
  const FLIGHT = 7;                                       // seconds the bullet takes if nothing is done
  const st = { k: 0, on: false, met: false, reached: false, held: 0, down: false };
  const bulletAt = (k: number, out = new THREE.Vector3()): THREE.Vector3 => out.copy(muzzle).lerp(headOf, k);
  const bulletT: Targets = {
    hard: true,
    shoot(o, dir, max) {
      if (!st.on) return null;
      const p = bulletAt(st.k), tc = p.clone().sub(o).dot(dir);
      if (tc < 0 || tc > max) return null;
      return o.clone().addScaledVector(dir, tc).distanceTo(p) < 0.3 ? { i: 0, t: tc, head: false } : null;
    },
    shot() { st.met = true; st.on = false; slug.visible = false; return 'dead'; },
    chestOf(_i, o) { return bulletAt(st.k, o); },
    scare() {},
  };
  const gundaT = manTarget(gunda, () => !st.down, () => { st.down = true; aim.gunda = null; gunda.gesture('fall', `down${performance.now()}`, 99999); });
  const stopTime = (): void => { if (st.held > 0 || d.cutting || st.down) return; st.held = STOP_SECS; veil.style.opacity = '1'; void playSfx('thud', 0.25); };
  const onKey = (e: KeyboardEvent): void => { if (e.code === STOP_KEY && !e.repeat) stopTime(); };
  window.addEventListener('keydown', onKey);
  let refire = 0;
  d.frame.add((dt) => {
    if (st.held > 0 && (st.held -= dt) <= 0) veil.style.opacity = '0';
    if (st.held > 0 || st.down) return;
    if (st.on) {
      st.k += dt / FLIGHT;
      if (st.k >= 1) { st.on = false; st.reached = true; slug.visible = false; }
      bulletAt(st.k, slug.position);
    } else if (st.met && !st.reached && (refire -= dt) <= 0) {          // (his bullet stopped: he fires again)
      st.met = false; st.k = 0; st.on = true; slug.visible = true; refire = 2.4; void playSfx('shot', 0.9);
    }
  });
  if (import.meta.env.DEV) Object.assign((window as unknown as { __s8: object }).__s8, { st, slug, bulletT, gundaT });
  const c = arms();
  for (;;) {
    draw();
    st.k = 0.06; st.on = true; st.met = false; st.reached = false; st.down = false; st.held = 0; refire = 2.4;
    slug.visible = true; bulletAt(st.k, slug.position);
    aim.gunda = headOf; aimPose(gunda);
    c.gun.addTargets(bulletT); c.gun.addTargets(gundaT);
    await d.mission(4, 'm.s8.bullet', [{ at: null, hint: () => t(st.met || !st.on ? 'm.s8.bullet.h2' : 'm.s8.bullet.h1'), done: () => st.down || st.reached }]);
    c.gun.removeTargets(bulletT); c.gun.removeTargets(gundaT);
    veil.style.opacity = '0'; st.held = 0;
    if (st.down) break;
    // the bullet got there
    void playSfx('flesh', 0.9);
    mate.gesture('fall', `papa${performance.now()}`, 99999);
    hooks.note('fail.s8.bullet');
    await d.wait(1.8);
    await d.fade(1, 0.6);
    mate.idle(); onStage(mate, MK.papa, MK.lallan);
    ramu.standAt(lallanAt[0], lallanAt[1], FL);
    await d.fade(0, 0.6);
  }
  window.removeEventListener('keydown', onKey);
  veil.remove();
  slug.visible = false;
  hooks.step(4);

  // ------------------------------------------------------------------------------------------- the end: behind the sofa, behind a stall
  { const s = new THREE.Group(), cloth = std('#b5342c'), wood = std('#6a4a2c');
    s.add(box(2.6, 0.9, 1.1, wood, 0, 0.45, 0), box(2.8, 0.06, 1.3, cloth, 0, 2.2, 0));
    for (const [x, z] of [[-1.25, -0.5], [1.25, -0.5], [-1.25, 0.5], [1.25, 0.5]]) s.add(box(0.06, 2.2, 0.06, wood, x, 1.1, z));
    s.position.set(stallAt[0], 0, stallAt[1]); scene.add(s); }
  await d.scene(async () => {
    holster();
    meAt(lallanAt, MK.papa);
    wide(STAGE.x1 + 2.6, zc + 1.2, FL + 1.8, [sx + 1, zc], FL + 1.0, 48);
    // the jeeps' men open up; everybody for cover
    for (let i = 0; i < 3; i++) setTimeout(() => void playSfx('shot', 0.7), i * 260);
    void playSfx('screams', 0.7);
    aim.film = false;
    massage = false;
    mantri.floor = null; mantri.place(sx - 0.75, zc + 0.3); mantri.position.y = FL; mantri.faceTowards(sx + 3, zc); mantri.hold('crouch', 0.7);
    girl.place(sx - 0.8, zc + 1.3); girl.position.y = FL; girl.hold(girl.actor.has('crouch') ? 'crouch' : 'idle', 0.7);
    chandu.hold('crouch', 0.8); copA.hold('crouch', 0.8);
    for (const [i, g] of goons.entries()) { g.faceTowards(STAGE.x1, zc); if (i % 2 === 0) aimPose(g); }
    await d.say('lallan', ramu.face, 'peeche_aao');
    const down: P2 = [stairFoot[0], stairFoot[1] - 0.4], hideMe: P2 = [stallAt[0] - 0.5, stallAt[1] - 1.1], hidePa: P2 = [stallAt[0] + 0.6, stallAt[1] - 1.1];
    mate.floor = S.ground;
    void (async () => { await walkP(mate, stairTop, 3.6); await walkP(mate, down, 3.2); await walkP(mate, hidePa, 3.8); mate.floor = null; mate.faceTowards(stallAt[0], stallAt[1] + 3); mate.hold('crouch', 0.7); })();
    wide(STAGE.x1 + 1.5, STAGE.z0 - 2.5, FL + 1.9, stairTop, FL + 0.9, 50);
    await walkMe(stairTop, 3.6, 'run');
    await walkMe(down, 3.2, 'run');
    wide(stallAt[0] + 3.2, stallAt[1] - 4.2, 1.5, stallAt, 0.9, 46);
    await walkMe(hideMe, 3.8, 'run');
    meAt(hideMe, [stallAt[0], stallAt[1] + 3], 0, 'crouch');
    await d.until(() => !mate.walking || d.skipped);
    for (let i = 0; i < 4; i++) setTimeout(() => void playSfx('shot', 0.6), i * 330);
    face(mate, 36, 0.5, 1.8);
    mate.talkClip = null;
    await d.say('srinivas', mate.face, 'ramu_upar');
    face(ramu, 36, -0.5, 1.8);
    await d.say('lallan', ramu.face, 'nikalenge');
    // the minister, behind his sofa
    wide(sx + 1.7, zc - 2.6, FL + 2.0, [sx - 0.75, zc + 0.3], FL + 0.5, 40);
    mantri.talkClip = null;
    await d.say('sharma', mantri.face, 'maaro');
    await d.fade(1, 1.0);
    const cd = card(t('s8.tbc'), t('s8.tbc.sub'));
    await d.wait(2.6);
    cd.style.opacity = '0'; setTimeout(() => cd.remove(), 700);
    ramu.standUp(hideMe[0], hideMe[1], 0);
  });
  void d.fade(0, 0.8);
  await hooks.done(undefined, true);
}
