import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import type { RidePose } from '../../player/rider';
import type { Targets } from '../../player/gun';
import { makeActors, type Actor } from '../../world/actors';
import { banyanOn, kurtaOn } from '../../world/clothShell';
import { melaPeople } from '../../world/figures';
import type { Mela } from '../../world/mela';
import { GALLERY, WELL_R, WELL_SHOW } from '../../world/mautKuan';
import { KUAN, SAMMELAN, SAMMELAN_GATES, STAGE, STAGE_STAIRS } from '../../world/melaSite';
import { Person } from '../../world/person';
import { cloneCar, loadPBR } from '../../world/vehicleModels';
import { Brawler, Fists } from '../brawl';
import { Daakus } from '../daakus';
import { gunAt, handsUp, headlock, Hostages } from '../hostages';
import type { Director } from './director';
import { playSfx } from './sfx';
import type { Combat, StoryHooks } from './stage1';
import { PoliceVan } from './stage4b';
import { Seat, Wheeled } from './stage7';
import { box, card, dist, manTarget, P, pistol, ryTo, std } from './stage8';

/*
 Stage 9, "Maut ka Kuan" (the user's notes of 2026-12-27). The mela by Moti Jheel, the same night, from where stage 8
 leaves them: father and son behind a stall, the minister's men shooting. Played in five parts, turn about (the page
 goes on from one to the next, as stage 5's and 8's do: the body he plays is the page's):

   part 1, Lallan     mission 1   from the stall to the well of death and up its stair, under fire; at the top a bullet
                                  grazes his shoulder and he goes over the rail, down into the well
   part 2, Srinivas   mission 2   their bullets spent, the gundas come at him: with his hands
   part 3, Lallan     mission 3   he comes to on the well's floor, Ramu calling; unties him; the door is shut; "ek tareeka
                                  hai bhaiya": the bike; a gun picked up; Ramu rides the wall (W faster, S slower, A up,
                                  D down), Lallan behind him shoots the fifty-two on the rim (the mouse; held: it keeps
                                  firing); then over the rim and out
   part 4, Srinivas   mission 4   a boxer, big; beaten; then eight more round him: "ek hi mushkil se sambhla hai"
   part 5, Lallan     mission 5   the eight shot off his father, without a bullet in his father
                      mission 6   the minister, his gun at the social worker's head, behind him as a shield, to the car:
                                  a bullet bent round the shield before he gets there; the police come

 The notes number these 1, 2, 3, 5, 6, 7: here 1 to 6. No automatic gun is modelled: the pistol stands for the "uzi",
 firing for as long as the button is held. Lines the notes do not give are made up.
*/

type P2 = [number, number];
const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
const RIM_TOTAL = 52;

export async function stage9(d: Director, ramu: Ramu, mela: Mela, hooks: StoryHooks, scene: THREE.Object3D, from = 0, part = 1): Promise<void> {
  const six = part === 5 && from === 6;                  // (a test start: straight to the minister and his shield)

  // ---- the mela shut, as in stage 8
  mela.crowd.huntIf = () => false;
  melaPeople.wake();
  const S = await mela.sammelan;
  let emptied = 0;
  d.frame.add((dt) => { if ((emptied += dt) < 6) mela.crowd.setCount(0); });
  for (const p of [S.kumar, S.anchor, ...S.poets]) p.visible = false;
  S.micProp.object.visible = false;
  const hideAudience = (): void => { for (const s of S.audience) s.actor.root.visible = false; };
  hideAudience();
  d.frame.add(hideAudience);
  // the well's show put away: its bikes and cars, the light they throw, the onlookers round its gallery
  const wellGroup = (WELL_SHOW.ride[0] as unknown as { obj?: THREE.Object3D } | undefined)?.obj?.parent ?? null;
  d.frame.add(() => {
    if (!wellGroup) return;
    for (const c of wellGroup.children) {
      if (c.userData.s9) continue;
      const m = c as THREE.Mesh;
      if (!m.isMesh || m.renderOrder === 2) c.visible = false;
    }
  });

  // ---- places (stage 8's)
  const FL = S.floor, sx = S.seats[4][0], zc = S.seats[4][1];
  const stairFoot: P2 = [(STAGE_STAIRS.x0 + STAGE_STAIRS.x1) / 2, STAGE.z0 - 4.6], stairTop: P2 = [stairFoot[0], STAGE.z0 + 0.7];
  const kuan = (a: number, r: number): P2 => [KUAN.x - Math.sin(a) * r, KUAN.z + Math.cos(a) * r];
  const GY = GALLERY.y;
  const kFoot = kuan(GALLERY.a0, WELL_R + 2.9), kTop = kuan(GALLERY.a1 + 0.06, WELL_R + 2.9), kRail = kuan(GALLERY.a1 - 0.1, WELL_R + 0.7);
  const eastGate: P2 = [SAMMELAN.x1, SAMMELAN_GATES.east.z];
  const stallAt: P2 = [STAGE.x0 + 5.2, Math.max(SAMMELAN.z0 + 2.4, STAGE.z0 - 9)];
  const hideMe: P2 = [stallAt[0] - 0.5, stallAt[1] - 1.1], hidePa: P2 = [stallAt[0] + 0.6, stallAt[1] - 1.1];
  const carStop = [STAGE.x1 + 8, STAGE.x1 + 14.5, STAGE.x1 + 21].map((x) => Math.min(x, SAMMELAN.x1 - 3));
  /** the open ground the fights are on: between the stage's stair and the cars */
  const yard: P2 = [STAGE.x1 + 5.5, STAGE.z0 - 3.2];
  const gnd = (x: number, z: number): number => S.ground(x, z);

  // ---- the cast every part has: the minister and the girl down behind the sofa, the social worker, the cars, the stall
  const lal = part % 2 === 1;
  const [[min], [ga], [ka], swift, bolero, mates] = await Promise.all([
    makeActors('politician', 1), makeActors('girl', 1, false, ['college_girl_e']), makeActors('pa', 1),
    loadPBR('swift').catch(() => []), loadPBR('bolero').catch(() => []),
    lal && part !== 3 ? makeActors('srinivas', 1) : Promise.resolve([] as Actor[]),
  ]);
  const person = (a: Actor, p: readonly [number, number], shown = false, y = 0): Person => {
    scene.add(a.root);
    const q = new Person(a, p[0], y, p[1], 0);
    q.talkClip = null;
    q.visible = shown;
    d.frame.add((dt) => { if (q.visible) q.update(dt); });
    return q;
  };
  const mantri = person(min, [sx - 0.75, zc + 0.3], true, FL), girl = person(ga, [sx - 0.8, zc + 1.3], true, FL), kapadia = person(ka, [sx + 2.7, zc + 1.7], true, FL);
  banyanOn(min.root);
  for (const q of [mantri, girl, kapadia]) { q.floor = null; q.position.y = FL; q.faceTowards(sx + 6, zc); q.hold(q.actor.has('crouch') ? 'crouch' : 'idle', 0.7, 0); }
  const mate = mates[0] ? person(mates[0], hidePa) : null;       // (Srinivas, when Lallan is played)
  if (mates[0]) kurtaOn(mates[0].root);
  const cars = [swift, bolero, bolero].map((parts, i) => {
    const c = parts.length ? cloneCar(parts, ['#e8e6df', '#2c3a2f', '#3a3d42'][i]) : new THREE.Group();
    c.rotation.y = -Math.PI / 2; c.position.set(carStop[i], gnd(carStop[i], eastGate[1]), eastGate[1]); scene.add(c);
    return c;
  });
  { const s = new THREE.Group(), cloth = std('#b5342c'), wood = std('#6a4a2c');
    s.add(box(2.6, 0.9, 1.1, wood, 0, 0.45, 0), box(2.8, 0.06, 1.3, cloth, 0, 2.2, 0));
    for (const [x, z] of [[-1.25, -0.5], [1.25, -0.5], [-1.25, 0.5], [1.25, 0.5]]) s.add(box(0.06, 2.2, 0.06, wood, x, 1.1, z));
    s.position.set(stallAt[0], 0, stallAt[1]); scene.add(s); }
  // Srinivas played: his kurta
  if (!lal) { let kurta: THREE.Object3D | null = null; d.frame.add(() => { if (!kurta && ramu.skeleton) kurta = kurtaOn(ramu.skeleton); }); }

  // ---- moving people about
  const walkP = async (p: Person, to: readonly [number, number], speed = 1.5): Promise<void> => {
    p.walkTo(to[0], to[1], speed);
    await d.until(() => !p.walking || d.skipped);
    p.place(to[0], to[1]);
    if (p.floor) p.position.y = p.floor(to[0], to[1]);
  };
  const meAt = (p: readonly [number, number], faceTo: readonly [number, number], y = gnd(p[0], p[1]), clip = 'idle'): void => ramu.sitAt(p[0], y, p[1], ryTo(faceTo[0] - p[0], faceTo[1] - p[1]), clip);
  const walkMe = async (to: readonly [number, number], speed = 1.4, clip = 'walk', y?: number): Promise<void> => {
    const x0 = ramu.position.x, z0 = ramu.position.z, dx = to[0] - x0, dz = to[1] - z0, len = Math.hypot(dx, dz), ry = ryTo(dx, dz);
    if (len > 0.05) await d.tween(Math.max(0.3, len / speed), (k) => { const x = x0 + dx * k, z = z0 + dz * k; ramu.sitAt(x, y ?? gnd(x, z), z, ry, clip); });
    ramu.sitAt(to[0], y ?? gnd(to[0], to[1]), to[1], ry, 'idle');
  };
  const face = (who: Person | Ramu, fov = 38, side = 0.5, back = 2.1): void => d.shot(d.front(who, { dist: back, side, drop: 0.15, fov }), 0);
  const wide = (fromX: number, fromZ: number, y: number, to: readonly [number, number], toY: number, fov = 46, drift?: THREE.Vector3): void => d.shot({ pos: P(fromX, fromZ, y), look: P(to[0], to[1], toY), fov }, 0, drift);
  const aimPose = (q: Person): void => { if (q.actor.has('shotting_pistol')) { q.hold('shotting_pistol', 0, 0.15); q.actor.holdAt('shotting_pistol', 0.9, 0.15); } };
  const shots = (n: number, gap = 300, vol = 0.6): void => { for (let i = 0; i < n; i++) setTimeout(() => void playSfx('shot', vol), i * gap); };
  const nextCard = async (key: 's9.next.papa' | 's9.next.lallan'): Promise<void> => {
    await d.fade(1, 0.8);
    const cd = card(t(key));
    await d.wait(1.6);
    cd.style.opacity = '0'; setTimeout(() => cd.remove(), 700);
    hooks.nextPart?.();
    await new Promise<void>(() => {});                    // (the page goes)
  };

  // ---- his gun
  let combat: Combat | null = null;
  const arms = (): Combat => {
    if (!combat) { combat = hooks.combat!(); void combat.gun.useModel('beretta'); combat.gun.ammo = null; combat.gun.sealed = true; }
    return combat;
  };
  const draw = (): void => { const c = arms(); c.gun.sealed = false; c.gun.choose('revolver'); document.body.classList.add('armed'); };
  const holster = (): void => { if (!combat) return; combat.gun.sealed = false; combat.gun.choose('fists'); combat.gun.sealed = true; ramu.lowerGun(); document.body.classList.remove('armed'); };
  const gangs = new Set<Daakus>();
  d.frame.add((dt) => { for (const g of gangs) g.update(dt); });
  const gangAt = async (places: P2[], aimAt: P2, stay = false): Promise<Daakus> => {
    const c = arms();
    const g = await Daakus.placed(c.world, ramu, places.map(([x, z]) => ({ x, z, heading: Math.atan2(aimAt[0] - x, aimAt[1] - z), stay })), { rig: 'goon', katta: true });
    g.onShot = (muzzle, end, loud, flesh, streak) => c.gun.shotFx(muzzle, end, loud, flesh, streak);
    g.onHurt = (dmg) => c.shotBy(Math.max(1, Math.round(dmg * 0.2)));
    g.blind = true; g.holdFire = true;
    g.sightRange = 90; g.shootRange = 80;
    scene.add(g.group);
    gangs.add(g);
    return g;
  };
  const loose = (g: Daakus): void => { arms().gun.addTargets(g); g.blind = false; for (let i = 0; i < 12; i++) g.rouse(i); setTimeout(() => { if (gangs.has(g)) g.holdFire = false; }, 2500); };
  const dropGang = (g: Daakus): void => { scene.remove(g.group); combat?.gun.removeTargets(g); gangs.delete(g); };
  const byJeeps = (n: number): P2[] => Array.from({ length: n }, (_, i) => [carStop[1 + (i % 2)] - 1.6 + (i >> 1) * 0.5, eastGate[1] + (i % 2 ? 1 : -1) * (2.0 + (i >> 1) * 0.7)] as P2);

  if (import.meta.env.DEV) Object.assign(window, { __s9: { S, mantri, kapadia, mate, cars, stallAt, hideMe, hidePa, yard, kFoot, kTop, kRail, GY, stairFoot, stairTop, carStop, eastGate } });

  // =========================================================================================================== part 1
  if (part === 1 && mate) {
    const sitPapa = (): void => { mate.visible = true; mate.place(hidePa[0], hidePa[1]); mate.faceTowards(stallAt[0], stallAt[1] + 3); mate.hold('crouch', 0.7, 0); };
    sitPapa();
    let gang = await gangAt(byJeeps(6), hideMe);
    await d.scene(async () => {
      meAt(hideMe, [stallAt[0], stallAt[1] + 3], 0, 'crouch');
      wide(stallAt[0] + 3.4, stallAt[1] - 4.4, 1.5, stallAt, 0.9, 46, new THREE.Vector3(-0.05, 0, 0));
      shots(5, 280);
      await d.wait(1.6);
      face(mate, 36, 0.5, 1.8);
      await d.say('srinivas', mate.face, 'kuan_mein');
      face(ramu, 36, -0.5, 1.8);
      await d.say('lallan', ramu.face, 'theek_papa');
    });
    for (;;) {
      ramu.standUp(hideMe[0], hideMe[1], 0);
      draw();
      loose(gang);
      let out = false;
      const ko = (): boolean => (out = out || !!hooks.knockedOut?.());
      await d.mission(1, 'm.s9.well', [
        { at: kFoot, hint: () => t('m.s9.well.h1'), done: (x, z) => ko() || dist(x, z, kFoot[0], kFoot[1]) < 3.2 },
        { at: kTop, hint: () => t('m.s9.well.h2'), done: (x, z) => ko() || (dist(x, z, kTop[0], kTop[1]) < 2.6 && ramu.position.y > GY - 1.2) },
      ]);
      if (!out) break;
      hooks.note('fail.s9.shot');
      gang.holdFire = true; gang.blind = true;
      await d.until(() => !hooks.knockedOut?.());
      await d.wait(1.5);
      await d.fade(1, 0.6);
      dropGang(gang);
      gang = await gangAt(byJeeps(6), hideMe);
      await d.fade(0, 0.6);
    }
    gang.holdFire = true; gang.blind = true;
    hooks.step(1);
    // the top of the stair: a bullet across his shoulder; over the rail, down into the well
    await d.scene(async () => {
      holster();
      const here: P2 = [ramu.position.x, ramu.position.z];
      meAt(here, kRail, GY);
      wide(here[0] + (here[0] - KUAN.x) * 0.25, here[1] + (here[1] - KUAN.z) * 0.25, GY + 2.2, kRail, GY + 1.0, 50);
      await walkMe(kRail, 2.4, 'run', GY);
      void playSfx('shot', 1); void playSfx('flesh', 0.8);
      ramu.gesture('hit2');
      await d.wait(0.5);
      await d.say('lallan', ramu.face, 'aah');
      // over he goes
      const inX = KUAN.x + (kRail[0] - KUAN.x) * 0.55, inZ = KUAN.z + (kRail[1] - KUAN.z) * 0.55, ry = ryTo(KUAN.x - kRail[0], KUAN.z - kRail[1]);
      wide(KUAN.x + (kRail[0] - KUAN.x) * 0.1, KUAN.z + (kRail[1] - KUAN.z) * 0.1, 6.5, [KUAN.x + (kRail[0] - KUAN.x) * 0.8, KUAN.z + (kRail[1] - KUAN.z) * 0.8], GY * 0.55, 62);
      await d.tween(1.5, (k) => { const e = k * k; ramu.sitAt(kRail[0] + (inX - kRail[0]) * Math.min(1, k * 1.6), GY + 0.9 * Math.sin(Math.min(1, k * 3) * Math.PI) - e * GY, kRail[1] + (inZ - kRail[1]) * Math.min(1, k * 1.6), ry, 'falling'); });
      void playSfx('thud', 1);
      ramu.sitAt(inX, 0.03, inZ, ry, 'fall'); ramu.holdClip('fall', true);
      await d.wait(1.2);
    });
    await nextCard('s9.next.papa');
  }

  // =========================================================================================================== part 2
  /** a fight with the hands: `crew` at him three at a time, till all are out; again if he goes down */
  const brawl = async (n: number, key: 'm.s9.hands' | 'm.s9.boxer', men: Person[], hp: number, power: number, reset: () => void): Promise<void> => {
    const hurt = (k: number): void => hooks.hurt?.(k);
    for (let again = false; ; again = true) {
      if (again) reset();
      ramu.standUp(yard[0], yard[1], 0);
      hooks.heal?.();
      const crew = men.map((p) => new Brawler(p, hp, ramu, hurt, power));
      const fists = new Fists(ramu, crew, () => void playSfx('punch', 1));
      const waiting = new Set(crew);
      const control = (dt: number): void => {
        fists.update(dt);
        let active = 0;
        for (const b of crew) if (!waiting.has(b) && !b.out) active++;
        const r = ramu.position;
        for (const b of [...waiting]) {
          if (active < 3 || dist(b.p.position.x, b.p.position.z, r.x, r.z) < 2.0) { waiting.delete(b); b.go(); active++; continue; }
          b.p.turn(b.p.towards(r.x, r.z));
        }
        for (const b of crew) b.update(dt);
      };
      d.frame.add(control);
      const left = (): number => crew.filter((b) => !b.out).length;
      if (import.meta.env.DEV) Object.assign((window as unknown as { __s9: object }).__s9, { crew });
      await d.mission(n, key, [{ at: null, hint: () => t(`${key}.h1`, { n: left() }), done: () => left() === 0 || !!hooks.knockedOut?.() }]);
      d.frame.delete(control);
      if (left() === 0) break;
      hooks.note('fail.s9.down');
      await d.fade(1, 0.5);
      await d.until(() => !hooks.knockedOut?.());
      hooks.heal?.();
      await d.fade(0, 0.5);
    }
  };
  const ringOf = (n: number, c: P2, r: number, a0 = 0): P2[] => Array.from({ length: n }, (_, i) => [c[0] + Math.sin(a0 + (i / n) * TAU) * r, c[1] + Math.cos(a0 + (i / n) * TAU) * r] as P2);

  if (part === 2) {
    const men = (await makeActors('goon', 8)).map((a) => person(a, eastGate));
    const reset = (): void => { byJeeps(8).forEach((p, i) => { men[i].visible = true; men[i].place(p[0], p[1]); men[i].faceTowards(yard[0], yard[1]); men[i].idle(); }); };
    reset();
    await d.scene(async () => {
      meAt(hidePa, [stallAt[0], stallAt[1] + 3], 0, 'crouch');
      wide(carStop[1] + 2.5, eastGate[1] + 5, 1.7, [carStop[1] - 2, eastGate[1]], 1.2, 46);
      for (const m of men.slice(0, 4)) aimPose(m);
      await d.wait(1.2);
      void playSfx('thud', 0.3);
      face(men[0], 36, 0.5, 2);
      await d.say('goon', men[0].face, 'goli_khatam');
      for (const m of men) m.idle();
      face(ramu, 36, -0.5, 1.8);
      meAt(hidePa, yard);
      await d.say('srinivas', ramu.face, 'aao_beta');
      wide(yard[0] + 5, yard[1] - 5, 2.0, yard, 1.0, 50);
      await walkMe(yard, 1.7);
      ringOf(8, yard, 5.2, 0.4).forEach((p, i) => men[i].walkTo(p[0], p[1], 3.0));
      await d.wait(1.6);
    });
    await brawl(2, 'm.s9.hands', men, 2, 4, () => ringOf(8, yard, 5.2, 0.4).forEach((p, i) => { men[i].visible = true; men[i].place(p[0], p[1]); men[i].faceTowards(yard[0], yard[1]); men[i].idle(); }));
    hooks.step(2);
    await d.scene(async () => {
      ramu.sitAt(ramu.position.x, gnd(ramu.position.x, ramu.position.z), ramu.position.z, ryTo(KUAN.x - ramu.position.x, KUAN.z - ramu.position.z), 'idle');
      face(ramu, 36, 0.5, 2);
      await d.say('srinivas', ramu.face, 'lallan_kahan');
    });
    await nextCard('s9.next.lallan');
  }

  // =========================================================================================================== part 3
  if (part === 3) {
    // the well's own frame (mautKuan.ts): a point (a, r, y) of it at (cos a r, y, sin a r)
    const ring = new THREE.Group();
    ring.userData.s9 = true;
    ring.position.set(KUAN.x, 0, KUAN.z); ring.rotation.y = -Math.PI / 2;
    scene.add(ring);
    ring.updateMatrixWorld(true);
    const W = (x: number, y: number, z: number, out = new THREE.Vector3()): THREE.Vector3 => ring.localToWorld(out.set(x, y, z));
    const R = WELL_R;
    const [bikeW, [ra], rim] = await Promise.all([Wheeled.make('enfield_black', ring), makeActors('ramu', 1), makeActors('goon', 12)]);
    const lamp = new THREE.PointLight('#ffe2b0', 60, 40, 1.4); lamp.position.set(0, 9, 0); ring.add(lamp);
    const lieAt = W(2.2, 0.03, 1.0), postAt = W(-3.2, 0, -0.6), bikeAt = W(-0.5, 0, 4.2), gunLies = W(1.0, 0, 3.0);
    const kid = person(ra, [postAt.x + 0.25, postAt.z], true);
    kid.floor = null; kid.faceTowards(lieAt.x, lieAt.z); kid.idle();
    const post = new THREE.Group();
    post.add(box(0.14, 2.3, 0.14, std('#5a4630'), 0, 1.15, 0));
    const ropes = new THREE.Group();
    for (const y of [0.75, 0.95, 1.15]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.018, 6, 20), std('#c8b27a')); r.rotation.x = Math.PI / 2; r.position.set(0.12, y, 0); ropes.add(r); }
    post.add(ropes); post.position.copy(postAt); post.lookAt(lieAt.x, 0, lieAt.z); post.rotateY(-Math.PI / 2); scene.add(post);
    const uzi = new THREE.Group();
    { const m = std('#17181b', { metalness: 0.7, roughness: 0.35 }); uzi.add(box(0.05, 0.07, 0.3, m, 0, 0.035, 0), box(0.04, 0.16, 0.05, m, 0, -0.06, -0.02), box(0.035, 0.2, 0.04, m, 0, -0.08, 0.07)); }
    uzi.position.copy(gunLies).setY(0.12); uzi.rotation.z = Math.PI / 2; scene.add(uzi);
    const parkBike = (): void => { bikeW.group.matrixAutoUpdate = true; const l = ring.worldToLocal(bikeAt.clone()); bikeW.park(l.x, l.z, 0.6); };
    parkBike();

    // ---- the bike on the wall
    const ride = { on: false, a: 0, y: 3, v: 11, keys: new Set<string>(), fire: false, fireT: 0 };
    const kidSeat = new Seat(kid, 'enfield_black', (m) => bikeW.frame(m));
    const mine: RidePose = { frame: new THREE.Matrix4(), kind: 'enfield_black_pillion', steer: 0, dist: 0, w: 1, sx: 0, sz: 0 };
    const f = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), r3 = new THREE.Vector3(), mm = new THREE.Matrix4(), wp = new THREE.Vector3(), camC = new THREE.Vector3();
    const model = (ramu as unknown as { model: THREE.Object3D }).model;
    /** the bike at angle a, height y, leaning to the wall by `lean` (0: upright on the floor .. 1: flat to the wall) */
    const putBike = (a: number, y: number, rad: number, lean: number, moved: number): void => {
      f.set(-Math.sin(a), 0, Math.cos(a));
      n.set(-Math.cos(a), 0, -Math.sin(a));
      const phi = 0.12 + (1 - lean) * (Math.PI / 2 - 0.12);
      u.copy(n).multiplyScalar(Math.cos(phi)).addScaledVector(UP, Math.sin(phi)).normalize();
      r3.crossVectors(u, f);
      bikeW.put(0, 0, 0, moved);
      mm.makeBasis(r3, u, f).setPosition(Math.cos(a) * rad, y, Math.sin(a) * rad);
      bikeW.group.matrixAutoUpdate = false;
      bikeW.group.matrix.copy(mm);
      bikeW.group.matrixWorldNeedsUpdate = true;
    };
    const seatMe = (): void => {
      bikeW.frame(mine.frame);
      wp.setFromMatrixPosition(mine.frame);
      ramu.sitAt(wp.x, wp.y, wp.z, ramu.facing, 'idle');
      ramu.rider?.apply(ramu.root, model, mine);
    };
    const onKey = (e: KeyboardEvent): void => { if (e.type === 'keydown') ride.keys.add(e.code); else ride.keys.delete(e.code); };
    const onMouse = (e: MouseEvent): void => { if (e.button === 0) ride.fire = e.type === 'mousedown'; };
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
    window.addEventListener('mousedown', onMouse); window.addEventListener('mouseup', onMouse);
    const held = (...codes: string[]): boolean => codes.some((c) => ride.keys.has(c));
    d.frame.add((dt) => {
      if (!ride.on) return;
      if (!d.cutting) {
        ride.v = Math.min(17, Math.max(9, ride.v + ((held('KeyW', 'ArrowUp') ? 1 : 0) - (held('KeyS', 'ArrowDown') ? 1 : 0)) * 7 * dt));
        ride.y = Math.min(9.6, Math.max(2.2, ride.y + ((held('KeyA', 'ArrowLeft') ? 1 : 0) - (held('KeyD', 'ArrowRight') ? 1 : 0)) * 3.4 * dt));
      }
      ride.a += (ride.v / R) * dt;
      putBike(ride.a, ride.y, R - 0.04, 1, ride.v * dt);
      kidSeat.update(dt, ride.v * dt, 0);
      seatMe();
      if (combat) (combat.gun as unknown as { cool: number }).cool = 0.5;      // (the pistol's own shot kept quiet: the bursts are fired below)
      // the camera: in from the wall beside him (behind him it would be through the planks), turned as he aims
      if (!d.cutting) { W(0, 0, 0, camC); camC.sub(wp).setY(0).normalize(); d.camera.position.copy(wp).addScaledVector(camC, 2.3).addScaledVector(UP, 0.7); }
      // the "uzi": it fires for as long as the button is held
      ride.fireT -= dt;
      if (!d.cutting && ride.fire && tally.on && ride.fireT <= 0) { ride.fireT = 0.11; burst(); }
    });

    // ---- the fifty-two on the rim: twelve bodies, each up again as another man at another place
    interface RimMan { p: Person; gun: THREE.Group; mark: THREE.Mesh; alive: boolean; back: number; fire: number; a: number }
    const rimMen: RimMan[] = rim.map((a, i) => { const p = person(a, [KUAN.x, KUAN.z]); const gun = pistol(); gun.visible = false; scene.add(gun); const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: '#ff4a2e' })); mark.visible = false; scene.add(mark); return { p, gun, mark, alive: false, back: 0, fire: 0, a: (i / 12) * TAU }; });
    const tally = { down: 0, sent: 0, on: false };
    const aimAt = new THREE.Vector3(), chest = new THREE.Vector3(), muz = new THREE.Vector3();
    const standRim = (m: RimMan): void => {
      m.a += 0.6 + Math.random() * 1.4;
      const w = W(Math.cos(m.a) * (R + 0.55), GY, Math.sin(m.a) * (R + 0.55));
      m.p.visible = true; m.p.floor = null; m.p.place(w.x, w.z); m.p.position.y = GY; m.p.faceTowards(KUAN.x, KUAN.z);
      aimPose(m.p);
      m.alive = true; m.fire = 1.5 + Math.random() * 3; tally.sent++;
    };
    const rimT: Targets = {
      shoot(o, dir, max) {
        let best: { i: number; t: number; head: boolean } | null = null;
        rimMen.forEach((m, i) => {
          if (!m.alive) return;
          for (let h = 0.3; h <= 1.75; h += 0.14) {
            chest.set(m.p.position.x, m.p.position.y + h, m.p.position.z);
            const tc = aimAt.copy(chest).sub(o).dot(dir);
            if (tc < 0 || tc > max || (best && tc > best.t)) continue;
            if (aimAt.copy(o).addScaledVector(dir, tc).distanceTo(chest) < 0.55) best = { i, t: tc, head: h > 1.45 };
          }
        });
        return best;
      },
      shot(i) {
        const m = rimMen[i];
        if (!m.alive) return 'dead';
        m.alive = false; m.back = 1.5; m.gun.visible = false; tally.down++;
        m.p.gesture(m.p.actor.has('fall_back') ? 'fall_back' : 'fall', `rim${performance.now()}`, 99999);
        return 'dead';
      },
      chestOf(i, out) { const q = rimMen[i].p.position; return out.set(q.x, q.y + 1.25, q.z); },
      scare() {},
    };
    d.frame.add((dt) => {
      for (const m of rimMen) {
        m.mark.visible = m.alive && m.p.visible && tally.on;
        if (m.mark.visible) { m.mark.position.set(m.p.position.x, m.p.position.y + 2.25, m.p.position.z); m.mark.rotation.y += dt * 3; }
        if (!m.p.visible) continue;
        if (!m.alive) {
          if (tally.on && (m.back -= dt) <= 0) { if (tally.sent < RIM_TOTAL) standRim(m); else m.p.visible = false; }
          continue;
        }
        aimAt.copy(ramu.position).addScaledVector(UP, 1.0);
        m.p.faceTowards(aimAt.x, aimAt.z);
        m.gun.visible = true; gunAt(m.p, m.gun, scene, aimAt);
        if (!tally.on || !ride.on || d.cutting || (m.fire -= dt) > 0) continue;
        m.fire = 2.4 + Math.random() * 3.2;
        const hit = Math.random() < 0.1;
        m.gun.getWorldPosition(muz);
        if (!hit) aimAt.add(chest.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(2.4));
        const c = arms();
        c.gun.shotFx(muz, aimAt, 0.5, hit, true);
        if (hit) c.shotBy(3);
      }
    });
    /** one round of the burst: along the crosshair from the camera (which rides beside him here) */
    const bo = new THREE.Vector3(), bd = new THREE.Vector3(), be = new THREE.Vector3(), bm = new THREE.Vector3();
    const burst = (): void => {
      const c = arms();
      bo.copy(d.camera.position); d.camera.getWorldDirection(bd);
      const hit = rimT.shoot(bo, bd, 80);
      be.copy(bo).addScaledVector(bd, hit ? hit.t : 60);
      const hand = ramu.skeleton?.getObjectByName('RightHand') ?? ramu.skeleton?.getObjectByName('mixamorigRightHand');
      if (hand) hand.getWorldPosition(bm); else bm.copy(bo).addScaledVector(bd, 1);
      c.gun.shotFx(bm, be, 0.8, !!hit, true);
      void playSfx('shot', 0.55);
      if (hit) rimT.shot(hit.i, bd, hit.head);
    };
    const rimUp = (): void => { tally.down = 0; tally.sent = 0; for (const m of rimMen) { m.p.idle(); standRim(m); } };
    if (import.meta.env.DEV) Object.assign((window as unknown as { __s9: object }).__s9, { ride, tally, rimMen, rimT, kid, bikeW });

    // ---- he comes to
    await d.scene(async () => {
      const ry = ryTo(postAt.x - lieAt.x, postAt.z - lieAt.z);
      ramu.sitAt(lieAt.x, 0.03, lieAt.z, ry, 'fall'); ramu.holdClip('fall', true);
      kid.talkClip = null;
      d.shot({ pos: W(2.4, 5.5, 2.2), look: lieAt.clone(), fov: 40 }, 0, new THREE.Vector3(0, -0.12, 0));
      await d.say('ramu', kid.face, 'dada_dada');
      await d.wait(0.6);
      await d.say('ramu', kid.face, 'dada_utho');
      ramu.sitAt(lieAt.x, 0.03, lieAt.z, ry, ramu.rider ? 'get_up' : 'idle');
      d.shot({ pos: W(4.6, 1.3, 3.4), look: lieAt.clone().setY(0.8), fov: 44 }, 0);
      await d.wait(1.7);
      ramu.sitAt(lieAt.x, 0.03, lieAt.z, ry, 'idle');
      face(ramu, 36, 0.5, 2);
      await d.say('lallan', ramu.face, 'ramu_tu');
      d.shot({ pos: W(0.6, 1.6, 3.8), look: postAt.clone().setY(1.0), fov: 46 }, 0);
      await walkMe([postAt.x + 0.9, postAt.z + 0.3], 1.8, 'walk', 0.03);
      meAt([postAt.x + 0.9, postAt.z + 0.3], [postAt.x, postAt.z], 0.03);
      ramu.gesture('take');
      await d.wait(1.0);
      ropes.visible = false;
      kid.place(postAt.x + 0.7, postAt.z - 0.7); kid.faceTowards(ramu.position.x, ramu.position.z);
      face(ramu, 36, -0.5, 2);
      await d.say('lallan', ramu.face, 'bahar_kaise');
      face(kid, 36, 0.5, 1.9);
      kid.faceTowards(bikeAt.x, bikeAt.z);
      if (kid.actor.has('angry_point')) kid.gesture('angry_point', 'pt', 2.2);
      await d.say('ramu', kid.face, 'ek_tareeka');
      d.shot({ pos: W(1.8, 1.2, 6.2), look: bikeAt.clone().setY(0.7), fov: 40 }, 0, new THREE.Vector3(0.05, 0, 0));
      await d.wait(1.6);
      // the gun on the floor
      d.shot({ pos: W(2.4, 1.0, 4.2), look: gunLies.clone().setY(0.3), fov: 40 }, 0);
      await walkMe([gunLies.x + 0.5, gunLies.z], 1.8, 'walk', 0.03);
      ramu.gesture('pick_up');
      await d.wait(0.9);
      uzi.visible = false;
      await d.say('lallan', ramu.face, 'ye_mili');
      // up on the rim
      rimUp();
      d.shot({ pos: W(0, 1.5, 0), look: W(R * 0.8, GY + 1, R * 0.5), fov: 62 }, 0, new THREE.Vector3(0.3, 0, 0));
      shots(3, 350, 0.5);
      await d.wait(0.5);
      await d.say('goon', rimMen[0].p.face, 'upar_se');
      face(kid, 36, 0.5, 1.9);
      await d.say('ramu', kid.face, 'baitho');
      await d.fade(1, 0.5);
      kidSeat.sit(true);
    });

    // ---- mission 3: round the wall
    for (;;) {
      draw();
      ride.a = 0.4; ride.y = 3.2; ride.v = 12; ride.on = true; ride.fire = false;
      putBike(ride.a, ride.y, R - 0.04, 1, 0);
      seatMe();
      ramu.yaw = ramu.facing; ramu.pitch = -0.35;
      tally.on = true;
      void d.fade(0, 0.5);
      let out = false;
      await d.mission(3, 'm.s9.wall', [{ at: null, hint: () => t('m.s9.wall.h1', { n: RIM_TOTAL - tally.down }), done: () => (out = !!hooks.knockedOut?.()) || tally.down >= RIM_TOTAL }]);
      tally.on = false;
      if (!out) break;
      ride.on = false;
      hooks.note('fail.s9.shot');
      await d.until(() => !hooks.knockedOut?.());
      await d.wait(1.5);
      await d.fade(1, 0.6);
      rimUp();
    }
    hooks.step(3);
    // over the rim and out
    await d.scene(async () => {
      holster();
      for (const m of rimMen) { m.gun.visible = false; }
      const a0 = ride.a, y0 = ride.y;
      ride.on = false;
      d.shot({ pos: W(0, GY + 3.5, 0), look: W(Math.cos(a0 + 2.6) * R, GY, Math.sin(a0 + 2.6) * R), fov: 58 }, 0);
      let a = a0;
      await d.tween(2.6, (k) => {
        a = a0 + k * 3.0;
        const up = y0 + (GY + 0.2 - y0) * Math.min(1, k * 1.25), over = Math.max(0, k * 1.25 - 1) * 4;
        putBike(a, up + Math.sin(Math.min(1, over) * Math.PI) * 1.6, R - 0.04 + over * 5, 1 - Math.min(1, over), 0.5);
        kidSeat.update(0.016, 0.5, 0); seatMe();
      });
      void playSfx('thud', 0.8);
      await d.say('ramu', kid.face, 'nikal_gaye');
      await d.say('lallan', ramu.face, 'shabaash');
    });
    window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
    window.removeEventListener('mousedown', onMouse); window.removeEventListener('mouseup', onMouse);
    await nextCard('s9.next.papa');
  }

  // =========================================================================================================== part 4
  if (part === 4) {
    const [[bx], big] = await Promise.all([makeActors('bahubali', 1), makeActors('goon', 8)]);
    bx.root.scale.setScalar(1.12);
    for (const a of big) a.root.scale.setScalar(1.14);
    const boxer = person(bx, [carStop[0] - 2, eastGate[1]]), men = big.map((a) => person(a, eastGate));
    const boxerIn = (): void => { boxer.visible = true; boxer.place(yard[0] + 4.5, yard[1]); boxer.faceTowards(yard[0], yard[1]); boxer.idle(); };
    await d.scene(async () => {
      meAt(yard, [yard[0] + 6, yard[1]]);
      boxer.visible = true; boxer.place(carStop[0] - 2.2, eastGate[1] - 2); boxer.idle();
      wide(yard[0] - 2.5, yard[1] - 3.5, 1.7, [yard[0] + 5, yard[1]], 1.3, 46);
      await walkP(boxer, [yard[0] + 4.5, yard[1]], 1.5);
      boxer.faceTowards(yard[0], yard[1]);
      d.shot(d.front(boxer, { dist: 2.4, side: 0.5, drop: -0.1, fov: 36 }), 0);
      boxer.hold(boxer.actor.has('fight_idle') ? 'fight_idle' : 'idle', 1, 0.2);
      await d.say('boxer', boxer.face, 'ab_main');
      face(ramu, 36, -0.5, 2);
      await d.say('srinivas', ramu.face, 'aao_pehelwan');
    });
    await brawl(4, 'm.s9.boxer', [boxer], 12, 9, boxerIn);
    // eight more
    await d.scene(async () => {
      const me: P2 = [ramu.position.x, ramu.position.z];
      ramu.sitAt(me[0], gnd(me[0], me[1]), me[1], ryTo(eastGate[0] - me[0], eastGate[1] - me[1]), 'idle');
      byJeeps(8).forEach((p, i) => { men[i].visible = true; men[i].place(p[0], p[1]); men[i].idle(); });
      wide(me[0] - 3, me[1] - 4, 2.2, [carStop[1] - 2, eastGate[1]], 1.2, 50);
      ringOf(8, me, 2.6, 0.3).forEach((p, i) => men[i].walkTo(p[0], p[1], 2.4));
      await d.wait(2.4);
      face(ramu, 36, 0.5, 2);
      await d.say('srinivas', ramu.face, 'aath_aath');
      d.shot({ pos: P(me[0] + 0.5, me[1] - 6, 4.5), look: P(me[0], me[1], 1.0), fov: 46 }, 0, new THREE.Vector3(0, -0.15, 0));
      await d.until(() => men.every((m) => !m.walking) || d.skipped);
      for (const m of men) { m.faceTowards(me[0], me[1]); m.hold(m.actor.has('fight_idle') ? 'fight_idle' : 'idle', 1, 0.2); }
      await d.say('goon', men[0].face, 'gher_lo');
      await d.wait(0.8);
    });
    hooks.step(4);
    await nextCard('s9.next.lallan');
  }

  // =========================================================================================================== part 5
  if (part === 5 && mate) {
    const [big, [ra], vanA, vanB] = await Promise.all([makeActors('goon', 8), makeActors('ramu', 1), PoliceVan.make(scene), PoliceVan.make(scene)]);
    for (const a of big) a.root.scale.setScalar(1.14);
    const men = big.map((a) => person(a, eastGate));
    const lallanAt: P2 = [yard[0] + 11.5, yard[1] - 0.5], kidAt: P2 = [lallanAt[0] + 1.7, lallanAt[1] - 2.7];   // (along the north side, east of the fight: a clear line to it)
    const kid = person(ra, kidAt, true);
    kid.faceTowards(yard[0], yard[1]);
    vanA.visible = false; vanB.visible = false;
    const c = arms();

    // ---------------------------------------------------------------------------------- mission 5: the eight off him
    if (!six) {
      const st = { hp: [] as number[], papa: 100, hitPapa: false, on: false, t: 0 };
      const ringUp = (): void => {
        mate.visible = true; mate.place(yard[0], yard[1]); mate.faceTowards(lallanAt[0], lallanAt[1]); mate.hold('crouch', 0.7, 0);
        ringOf(8, yard, 1.5, 0.3).forEach((p, i) => { const m = men[i]; m.visible = true; m.place(p[0], p[1]); m.faceTowards(yard[0], yard[1]); m.hold(m.actor.has('fight_idle') ? 'fight_idle' : 'idle', 1, 0); });
        st.hp = men.map(() => 2); st.papa = 100; st.hitPapa = false;
      };
      const left = (): number => st.hp.filter((h) => h > 0).length;
      const o2 = new THREE.Vector3(), c2 = new THREE.Vector3();
      const bigT: Targets = {
        shoot(o, dir, max) {
          let best: { i: number; t: number; head: boolean } | null = null;
          men.forEach((m, i) => {
            if (st.hp[i] <= 0) return;
            for (let h = 0.3; h <= 1.9; h += 0.14) {
              c2.set(m.position.x, m.position.y + h, m.position.z);
              const tc = o2.copy(c2).sub(o).dot(dir);
              if (tc < 0 || tc > max || (best && tc > best.t)) continue;
              if (o2.copy(o).addScaledVector(dir, tc).distanceTo(c2) < 0.36) best = { i, t: tc, head: h > 1.6 };
            }
          });
          return best;
        },
        shot(i, _dir, head) {
          st.hp[i] -= head ? 2 : 1;
          if (st.hp[i] > 0) { men[i].gesture('hit2', `bg${performance.now()}`, 0.7); return 'hurt'; }
          men[i].gesture('fall', `bd${performance.now()}`, 99999);
          return 'dead';
        },
        chestOf(i, out) { const q = men[i].position; return out.set(q.x, q.y + 1.3, q.z); },
        scare() {},
      };
      const papaT = new Hostages([mate]);
      papaT.onShot = () => { st.hitPapa = true; };
      // they beat him: now one, now another swings
      d.frame.add((dt) => {
        if (!st.on) return;
        st.papa -= dt * 1.7 * (0.35 + left() / 8);
        if ((st.t -= dt) > 0) return;
        st.t = 0.7;
        const up = men.filter((_, i) => st.hp[i] > 0);
        const m = up[Math.floor(Math.random() * up.length)];
        if (m) { m.faceTowards(yard[0], yard[1]); m.gesture(Math.random() < 0.5 ? 'punch' : 'kick', `sw${performance.now()}`, 0.8); void playSfx('punch', 0.5); }
      });
      if (import.meta.env.DEV) Object.assign((window as unknown as { __s9: object }).__s9, { st, bigT, men, kid });
      ringUp();
      let gang = await gangAt(byJeeps(3), lallanAt, true);
      await d.scene(async () => {
        meAt(lallanAt, yard);
        wide(yard[0] + 3.5, yard[1] - 4.5, 2.6, yard, 1.0, 46, new THREE.Vector3(-0.06, 0, 0));
        st.on = true;
        await d.wait(2.0);
        st.on = false;
        face(kid, 36, 0.5, 1.9);
        await d.say('ramu', kid.face, 'papa_ko');
        face(ramu, 36, -0.5, 2);
        await d.say('lallan', ramu.face, 'tu_yahin');
      });
      for (;;) {
        ramu.standUp(lallanAt[0], lallanAt[1], 0);
        ramu.faceTowards(yard[0], yard[1]); ramu.yaw = ramu.facing; ramu.pitch = 0;
        draw();
        c.gun.addTargets(bigT); c.gun.addTargets(papaT);
        loose(gang);
        st.on = true;
        let out = false;
        await d.mission(5, 'm.s9.save', [{ at: null, hint: () => t('m.s9.save.h1', { n: left(), hp: Math.max(0, Math.round(st.papa)) }), done: () => (out = !!hooks.knockedOut?.()) || left() === 0 || st.hitPapa || st.papa <= 0 }]);
        st.on = false;
        c.gun.removeTargets(bigT); c.gun.removeTargets(papaT);
        gang.holdFire = true; gang.blind = true;
        if (left() === 0 && !st.hitPapa) break;
        hooks.note(st.hitPapa ? 'fail.s9.papa' : out ? 'fail.s9.shot' : 'fail.s9.late');
        if (st.hitPapa || st.papa <= 0) mate.gesture('fall', `pf${performance.now()}`, 99999);
        if (out) await d.until(() => !hooks.knockedOut?.());
        await d.wait(1.5);
        await d.fade(1, 0.6);
        dropGang(gang);
        gang = await gangAt(byJeeps(3), lallanAt, true);
        mate.idle(); for (const m of men) m.idle();
        ringUp();
        await d.fade(0, 0.6);
      }
      dropGang(gang);
      hooks.step(5);
      await d.scene(async () => {
        holster();
        ramu.sitAt(ramu.position.x, gnd(ramu.position.x, ramu.position.z), ramu.position.z, ryTo(yard[0] - ramu.position.x, yard[1] - ramu.position.z), 'idle');
        mate.idle(); mate.faceTowards(ramu.position.x, ramu.position.z);
        face(mate, 36, 0.5, 2);
        await d.say('srinivas', mate.face, 'jeete_raho');
      });
    } else {
      for (const m of men) m.visible = false;
    }

    // ---------------------------------------------------------------------------------- mission 6: the shield
    const mGun = pistol(); mGun.visible = false; scene.add(mGun);
    const path: P2[] = [[sx + 2.6, zc - 1.5], stairTop, stairFoot, [carStop[0] - 2.4, eastGate[1] - 1.6]];
    const legs = path.slice(1).map((p, i) => dist(p[0], p[1], path[i][0], path[i][1])), total = legs.reduce((a, b) => a + b, 0);
    const along = (s: number): P2 => {
      let k = Math.min(total, Math.max(0, s));
      for (let i = 0; i < legs.length; i++) { if (k <= legs[i] || i === legs.length - 1) { const q = Math.min(1, k / legs[i]); return [path[i][0] + (path[i + 1][0] - path[i][0]) * q, path[i][1] + (path[i + 1][1] - path[i][1]) * q]; } k -= legs[i]; }
      return path[path.length - 1];
    };
    const sh = { s: 0, on: false, moving: 0, down: false, hitK: false };
    const SPEED = 0.42;
    const mate2: P2 = [lallanAt[0] + 0.5, lallanAt[1] - 2.3];
    // the social worker before him, turned always to Lallan; the minister close behind, the gun at his head
    d.frame.add((dt) => {
      if (!sh.on) return;
      if (sh.moving) sh.s += SPEED * dt;
      const [x, z] = along(sh.s);
      kapadia.floor = null; mantri.floor = null;
      kapadia.place(x, z, ryTo(ramu.position.x - x, ramu.position.z - z));
      kapadia.position.y = gnd(x, z);
      kapadia.driven = sh.moving ? SPEED : null;
      if (!sh.down) headlock(mantri, kapadia, mGun, scene, sh.moving ? SPEED : 0);
      handsUp(kapadia, 0.6);
    });
    const mantriT = manTarget(mantri, () => !sh.down, () => { sh.down = true; mGun.visible = false; mantri.driven = null; mantri.gesture('fall', `mf${performance.now()}`, 99999); });
    const kapT = new Hostages([kapadia]);
    kapT.onShot = () => { sh.hitK = true; };
    if (import.meta.env.DEV) Object.assign((window as unknown as { __s9: object }).__s9, { sh, mantriT, kapT });
    const setShield = (): void => {
      sh.s = 0; sh.down = false; sh.hitK = false; sh.on = true; sh.moving = 0;
      mantri.idle(); kapadia.idle(); mantri.visible = true; kapadia.visible = true; mGun.visible = true;
      mate.visible = true; mate.place(mate2[0], mate2[1]); mate.faceTowards(sx, zc); mate.idle();
    };
    setShield();
    await d.scene(async () => {
      meAt(lallanAt, path[0]);
      d.shot({ pos: P(sx + 5.4, zc - 3.6, FL + 1.6), look: P(path[0][0], path[0][1], FL + 1.3), fov: 40 }, 0);
      await d.wait(1.0);
      mantri.talkClip = null;
      await d.say('sharma', mantri.face, 'pagal_family');
      face(ramu, 36, 0.5, 2);
      await d.say('lallan', ramu.face, 'chhod_do');
    });
    for (;;) {
      ramu.standUp(lallanAt[0], lallanAt[1], 0);
      ramu.faceTowards(path[0][0], path[0][1]); ramu.yaw = ramu.facing; ramu.pitch = 0.05;
      draw();
      c.gun.curve = true;
      c.gun.addTargets(mantriT); c.gun.addTargets(kapT);
      sh.moving = 1;
      await d.mission(6, 'm.s9.shield', [{ at: null, hint: () => t('m.s9.shield.h1', { m: Math.max(0, Math.round(total - sh.s)) }), done: () => sh.down || sh.hitK || sh.s >= total }]);
      sh.moving = 0;
      c.gun.curve = false;
      c.gun.removeTargets(mantriT); c.gun.removeTargets(kapT);
      if (sh.down) break;
      hooks.note(sh.hitK ? 'fail.s9.kapadia' : 'fail.s9.car');
      if (sh.hitK) { sh.on = false; kapadia.gesture('fall', `kf${performance.now()}`, 99999); }
      await d.wait(1.6);
      await d.fade(1, 0.6);
      setShield();
      await d.fade(0, 0.6);
    }
    hooks.step(6);

    // ---------------------------------------------------------------------------------- the end: the police
    await d.scene(async () => {
      holster();
      sh.on = false;
      kapadia.driven = null;
      const [kx, kz] = along(sh.s);
      kapadia.place(kx + 1.2, kz - 0.8); kapadia.position.y = gnd(kx + 1.2, kz - 0.8); kapadia.hold('crouch', 0.7, 0.3);
      meAt([ramu.position.x, ramu.position.z], [kx, kz]);
      d.shot({ pos: P(kx + 3.5, kz - 3.5, mantri.position.y + 1.6), look: P(kx, kz, mantri.position.y + 0.3), fov: 44 }, 0, new THREE.Vector3(0, 0.05, 0));
      await d.wait(2.0);
      // the sirens, in through the east gate
      const y0 = eastGate[1] + 3.6, y1 = eastGate[1] - 3.6, x1 = carStop[1];
      for (const [v, z, back] of [[vanA, y0, 0], [vanB, y1, 9]] as const) { v.visible = true; v.put(eastGate[0] + 40 + back, z, -1, 0); }
      vanA.sirenOn(true);
      const flash = (dt: number): void => { vanA.update(dt, () => 3, 0); vanB.update(dt, () => 3, 0); };
      d.frame.add(flash);
      wide(x1 - 6, eastGate[1] - 7, 2.4, [x1 + 8, eastGate[1]], 1.0, 52);
      await d.tween(4.0, (k) => { const e = 1 - (1 - k) * (1 - k); vanA.moveTo(eastGate[0] + 40 - e * (eastGate[0] + 40 - x1), y0); vanB.moveTo(eastGate[0] + 49 - e * (eastGate[0] + 49 - x1 - 1.5), y1); });
      vanA.sirenOn(false);
      kid.walkTo(mate2[0] - 0.7, mate2[1] + 0.2, 3.2);
      face(ramu, 36, 0.5, 2);
      await d.say('police', null, 'haath_upar');
      ramu.gesture('give');
      await d.say('lallan', ramu.face, 'sab_khatam');
      mate.faceTowards(ramu.position.x, ramu.position.z);
      face(mate, 36, -0.5, 2);
      await d.say('srinivas', mate.face, 'ghar_chalenge');
      await d.fade(1, 1.0);
      d.frame.delete(flash);
      ramu.standUp(ramu.position.x, ramu.position.z, 0);
    });
    void d.fade(0, 0.8);
    await hooks.done(undefined, true);
  }
}
