import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import { Rider } from '../../player/rider';
import { makeActors, type Actor } from '../../world/actors';
import { bouncerOn, kurtaOn } from '../../world/clothShell';
import { buildEidgahRow } from '../../world/eidgahRow';
import { findBone } from '../../world/handProp';
import { Person } from '../../world/person';
import { buildSchools } from '../../world/schoolSites';
import { buildHome, HOME_DOOR } from '../../world/srinivasHome';
import type { Director } from './director';
import { playSfx } from './sfx';
import type { StoryHooks } from './stage1';
import { Seat, Wheeled } from './stage7';
import { box, card, dist, P, roomSet, ryTo, std } from './stage8';

/*
 Stage 10, "Kachehri" (the user's notes of 2026-12-27). Srinivas, by day, from his door in Harsh Nagar.

   mission 1   with his wife and Ramu to the court: a tirri hired in the lane (she beats the fare down); the court room
               (a room of its own, out of sight): they sit; the judge comes; Lallan, in the dock, gets two years as an
               accomplice
   mission 2   before they take him, Lallan cries in his mother's arms; the tirri home; in at the door

 Lines the notes do not give are made up; so is the court's name.
*/

type P2 = [number, number];
const UP = new THREE.Vector3(0, 1, 0);

export async function stage10(d: Director, ramu: Ramu, hooks: StoryHooks, scene: THREE.Object3D, from = 0): Promise<void> {
  const solid = hooks.solid?.() ?? null;
  scene.add(buildHome(solid));
  scene.add(buildEidgahRow(solid));
  scene.add(buildSchools(solid).group);
  const start = Math.max(1, from);

  // ---- places: the lane outside his door (it runs east-west), the tirri along it
  const lane: P2 = [HOME_DOOR[0], HOME_DOOR[1] - 1.9];
  const tirriAt: P2 = [lane[0] + 11, lane[1] - 1.4], TH = -Math.PI / 2;        // (its nose to the west)
  hooks.keepTrafficOff?.(lane[0], lane[1], 30);
  const C = P(lane[0], lane[1], 400);                    // the court room

  // ---- the cast
  const [[wa], [ra], [la], [ja], cops, pub, [dr], [lw], tirri] = await Promise.all([
    makeActors('aunty', 1), makeActors('ramu', 1), makeActors('lallan', 1), makeActors('uncle', 1, false, ['uncle_e']),
    Promise.all([0, 1].map(() => makeActors('security', 1, false, ['police_khaki']))).then((a) => a.flat()),
    makeActors('uncle', 5, false, ['uncle_b', 'uncle_c', 'uncle_f', 'uncle_b', 'uncle_c']), makeActors('uncle', 1, false, ['uncle_f']), makeActors('pa', 1),
    Wheeled.make('tirri', scene),
  ]);
  const person = (a: Actor, p: readonly [number, number], shown = false, y = 0): Person => {
    scene.add(a.root);
    const q = new Person(a, p[0], y, p[1], 0);
    q.talkClip = null;
    q.visible = shown;
    d.frame.add((dt) => { if (q.visible) q.update(dt); });
    return q;
  };
  const wife = person(wa, [lane[0] + 0.9, lane[1] + 0.5], true), kid = person(ra, [lane[0] - 0.8, lane[1] + 0.4], true);
  const lallan = person(la, [C.x, C.z]), judge = person(ja, [C.x, C.z]), lawyer = person(lw, [C.x, C.z]);
  const [copA, copB] = cops.map((a) => person(a, [C.x, C.z]));
  const people = pub.map((a) => person(a, [C.x, C.z]));
  const driver = person(dr, tirriAt, true);
  bouncerOn(ja.root);                                    // (the judge's black)
  let kurta: THREE.Object3D | null = null;
  d.frame.add(() => { if (!kurta && ramu.skeleton) kurta = kurtaOn(ramu.skeleton); });
  tirri.park(tirriAt[0], tirriAt[1], TH);
  const dSeat = new Seat(driver, 'tirri', (m) => tirri.frame(m));
  dSeat.sit(true);
  d.frame.add((dt) => dSeat.update(dt, 0, 0));
  // those riding behind: on its bench, across it
  const fwd: P2 = [Math.sin(TH), Math.cos(TH)], lft: P2 = [Math.cos(TH), -Math.sin(TH)];
  const bench = (i: number, x = tirri.x, z = tirri.z): THREE.Vector3 => P(x - fwd[0] * 0.75 + lft[0] * (i - 1) * 0.42, z - fwd[1] * 0.75 + lft[1] * (i - 1) * 0.42, 0.62);
  let aboard = false;
  d.frame.add(() => {
    if (!aboard) return;
    const ry = ryTo(fwd[0], fwd[1]);
    const b0 = bench(0), b1 = bench(1), b2 = bench(2);
    wife.floor = null; kid.floor = null;
    wife.place(b0.x, b0.z, ry); wife.position.y = b0.y; kid.place(b1.x, b1.z, ry); kid.position.y = b1.y;
    ramu.sitAt(b2.x, b2.y, b2.z, ry, 'sitting_talking');
  });
  const sitAll = (): void => { aboard = true; wife.hold('sitting_talking', 0.8, 0); kid.hold('sitting_talking', 0.8, 0); };
  const offAll = (at: P2): void => {
    aboard = false;
    wife.idle(); kid.idle();
    wife.place(at[0] + 0.9, at[1] + 0.6); wife.position.y = 0; kid.place(at[0] - 0.8, at[1] + 0.7); kid.position.y = 0;
    ramu.standUp(at[0], at[1], 0);
  };
  // the two keep with him on foot
  let follow = false, fT = 0;
  d.frame.add((dt) => {
    if (!follow || (fT -= dt) > 0) return;
    fT = 0.5;
    const r = ramu.position, f: P2 = [-Math.sin(ramu.facing), -Math.cos(ramu.facing)];
    for (const [q, s] of [[wife, 1], [kid, -1]] as const) {
      const tx = r.x - f[0] * 1.1 + f[1] * s * 0.8, tz = r.z - f[1] * 1.1 - f[0] * s * 0.8;
      if (dist(q.position.x, q.position.z, tx, tz) > 0.8) q.walkTo(tx, tz, 1.7);
    }
  });
  const face = (who: Person | Ramu, fov = 38, side = 0.5, back = 2.1): void => d.shot(d.front(who, { dist: back, side, drop: 0.15, fov }), 0);
  const drive = async (x0: number, x1: number, secs: number): Promise<void> => {
    let last = x0;
    await d.tween(secs, (k) => { const e = k * k * (3 - 2 * k), x = x0 + (x1 - x0) * e; tirri.put(x, tirriAt[1], TH, Math.abs(x - last)); last = x; });
  };

  // ---- the court room
  const room = roomSet(scene, C, 11, 13, '#cfc6ae', '#7a5c40');
  const wood = std('#4d3320'), dark = std('#2f2016');
  room.g.add(box(4.6, 1.0, 1.2, wood, 0, 0.5, -4.9), box(4.8, 0.08, 1.4, dark, 0, 1.04, -4.9), box(1.0, 2.0, 0.12, dark, 0, 1.6, -6.2));
  room.g.add(box(1.3, 1.0, 0.08, wood, -3.4, 0.5, -2.3), box(0.08, 1.0, 1.1, wood, -4.05, 0.5, -1.75), box(0.08, 1.0, 1.1, wood, -2.75, 0.5, -1.75));   // the dock
  room.g.add(box(1.8, 0.75, 0.7, wood, 2.2, 0.375, -2.6));                                                                                             // the lawyers' table
  const chairs: THREE.Vector3[] = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 1.05 + (i > 2 ? 0.5 : -0.5), z = 0.6 + r * 1.3;
    room.g.add(box(0.5, 0.06, 0.5, wood, x, 0.46, z), box(0.5, 0.55, 0.05, wood, x, 0.76, z + 0.24));
    for (const [lx, lz] of [[-0.21, -0.21], [0.21, -0.21], [-0.21, 0.21], [0.21, 0.21]]) room.g.add(box(0.04, 0.46, 0.04, dark, x + lx, 0.23, z + lz));
    chairs.push(P(C.x + x, C.z + z, C.y + 0.5));
  }
  { const flag = box(0.9, 0.55, 0.02, std('#f2efe6'), 3.6, 2.1, -6.3); room.g.add(flag, box(0.9, 0.18, 0.025, std('#e8872b'), 3.6, 2.285, -6.3), box(0.9, 0.18, 0.025, std('#2e7d3a'), 3.6, 1.915, -6.3)); }
  const light2 = new THREE.PointLight('#fff1d6', 0, 14, 1.2); light2.position.set(0, 2.6, -3.5); room.g.add(light2);
  const judgeSeat = P(C.x, C.z - 5.6, C.y + 0.62), dock = P(C.x - 3.4, C.z - 1.75, C.y), door = P(C.x + 4.6, C.z - 4.9, C.y);
  const toFront = ryTo(0, -1);
  const seatP = (q: Person, at: THREE.Vector3, ry = toFront): void => { q.visible = true; q.floor = null; q.place(at.x, at.z, ry); q.position.y = at.y; q.hold('sitting_talking', 0.8, 0); };
  const standP = (q: Person, x: number, z: number, lookX: number, lookZ: number): void => { q.visible = true; q.floor = null; q.place(x, z); q.position.y = C.y; q.faceTowards(lookX, lookZ); q.idle(); };
  const courtUp = (): void => {
    room.g.visible = true; room.bulb.intensity = 16; light2.intensity = 18;
    seatP(wife, chairs[1]); seatP(kid, chairs[0]);
    ramu.sitAt(chairs[2].x, chairs[2].y, chairs[2].z, toFront, 'sitting_talking');
    people.forEach((q, i) => seatP(q, chairs[[4, 5, 7, 9, 10][i]]));
    standP(lallan, dock.x, dock.z, judgeSeat.x, judgeSeat.z);
    standP(copA, dock.x - 1.1, dock.z + 0.3, judgeSeat.x, judgeSeat.z); copA.hold('guard_stand');
    standP(copB, door.x - 0.5, door.z + 1.2, C.x, C.z); copB.hold('guard_stand');
    standP(lawyer, C.x + 2.2, C.z - 1.9, judgeSeat.x, judgeSeat.z);
    judge.visible = false;
  };
  // the hug: his arms round her, hers round him
  const lRig = new Rider(la.root.children[0]), wRig = new Rider(wa.root.children[0]);
  let hug = 0;
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
  d.frame.add(() => {
    if (hug <= 0) return;
    for (const [rig, own, other] of [[lRig, la, wa], [wRig, wa, la]] as const) {
      const back = findBone(other.root, 'Spine2') ?? findBone(other.root, 'Spine1');
      const chest = findBone(own.root, 'Spine1');
      if (!back || !chest) continue;
      back.getWorldPosition(_a); chest.getWorldPosition(_c);
      const dx = _a.x - _c.x, dz = _a.z - _c.z, l = Math.hypot(dx, dz) || 1;
      for (const [i, side] of (['Left', 'Right'] as const).entries()) {
        const s = i ? 1 : -1;
        _b.set(_a.x + (dx / l) * 0.06 + (-dz / l) * s * 0.13, _a.y + (i ? -0.02 : -0.16), _a.z + (dz / l) * 0.06 + (dx / l) * s * 0.13);
        rig.reach(side, _b, _c.clone().addScaledVector(UP, -0.7).add(new THREE.Vector3((-dz / l) * s * 0.7, 0, (dx / l) * s * 0.7)), hug);
      }
    }
  });

  if (import.meta.env.DEV) Object.assign(window, { __s10: { wife, kid, lallan, judge, tirri, lane, tirriAt, C, chairs } });

  // ================================================================================================= mission 1
  if (start <= 1) {
    await d.scene(async () => {
      ramu.sitAt(lane[0], 0, lane[1], ryTo(1, 0), 'idle');
      wife.faceTowards(lane[0], lane[1]); kid.faceTowards(lane[0], lane[1]);
      d.shot({ pos: P(lane[0] + 3.2, lane[1] - 3.6, 1.6), look: P(lane[0], lane[1] + 0.2, 1.1), fov: 46 }, 0, new THREE.Vector3(-0.04, 0, 0));
      await d.wait(1.4);
      face(wife, 36, 0.5, 1.9);
      await d.say('wife', wife.face, 'aaj_faisla');
      face(ramu, 36, -0.5, 2);
      await d.say('srinivas', ramu.face, 'chalo_kachehri');
      ramu.standUp(lane[0], lane[1], 0);
    });
    follow = true;
    let asked = false;
    d.prompt = { key: 'act.s10.tirri', when: () => !asked && dist(ramu.position.x, ramu.position.z, tirriAt[0], tirriAt[1]) < 3.2, act: () => { asked = true; } };
    await d.mission(1, 'm.s10.court', [{ at: tirriAt, hint: () => t('m.s10.court.h1'), done: () => asked }]);
    d.prompt = null;
    follow = false;
    await d.scene(async () => {
      const me: P2 = [tirriAt[0] + 0.4, tirriAt[1] + 1.7];
      ramu.sitAt(me[0], 0, me[1], ryTo(tirriAt[0] - me[0], tirriAt[1] - me[1]), 'idle');
      wife.place(me[0] + 0.9, me[1] + 0.2); wife.faceTowards(tirriAt[0], tirriAt[1]); wife.idle();
      kid.place(me[0] - 0.9, me[1] + 0.3); kid.faceTowards(tirriAt[0], tirriAt[1]); kid.idle();
      d.shot({ pos: P(tirriAt[0] - 3.4, tirriAt[1] + 3.6, 1.6), look: P(tirriAt[0] + 0.3, tirriAt[1] + 0.6, 1.1), fov: 46 }, 0);
      await d.say('srinivas', ramu.face, 'kachehri_chaloge');
      await d.say('driver', driver.face, 'sau_rupaye');
      face(wife, 36, 0.5, 1.9);
      await d.say('wife', wife.face, 'pachaas');
      await d.say('driver', driver.face, 'assi');
      await d.say('wife', wife.face, 'saath');
      d.shot({ pos: P(tirriAt[0] - 3.4, tirriAt[1] + 3.6, 1.6), look: P(tirriAt[0] + 0.3, tirriAt[1] + 0.6, 1.1), fov: 46 }, 0);
      await d.say('driver', driver.face, 'baitho');
      await d.fade(1, 0.4);
      sitAll();
      await d.fade(0, 0.4);
      d.shot({ pos: P(tirriAt[0] - 9, tirriAt[1] - 3.2, 1.5), look: P(tirriAt[0] - 2, tirriAt[1], 1.0), fov: 44 }, 0);
      await drive(tirriAt[0], tirriAt[0] - 34, 5.5);
      await d.fade(1, 0.7);
    });
  }

  // ---- the court
  await d.scene(async () => {
    const cd = card(t('s10.court'), t('s10.court.sub'));
    aboard = false;
    wife.idle(); kid.idle();
    courtUp();
    await d.wait(1.8);
    cd.style.opacity = '0'; setTimeout(() => cd.remove(), 700);
    void d.fade(0, 0.8);
    d.shot({ pos: P(C.x + 3.8, C.z + 5.2, C.y + 2.0), look: P(C.x - 0.6, C.z - 3.6, C.y + 1.0), fov: 50 }, 0, new THREE.Vector3(-0.05, 0, 0));
    await d.wait(2.4);
    d.shot(d.front(lallan, { dist: 2.2, side: 0.6, drop: 0.12, fov: 36 }), 0);
    await d.wait(1.4);
    d.shot(d.front(wife, { dist: 1.9, side: -0.5, drop: 0.1, fov: 36 }), 0);
    await d.say('wife', wife.face, 'he_bhagwan');
    // the judge comes: all rise
    d.shot({ pos: P(C.x + 1.5, C.z + 0.2, C.y + 1.5), look: P(C.x + 1.5, C.z - 5.2, C.y + 1.2), fov: 48 }, 0);
    await d.say('police', copB.face, 'khade_ho');
    for (const q of [wife, kid, ...people]) q.idle();
    ramu.sitAt(chairs[2].x, C.y, chairs[2].z - 0.35, toFront, 'idle');
    standP(judge, door.x, door.z, judgeSeat.x, judgeSeat.z);
    judge.walkTo(judgeSeat.x + 1.2, judgeSeat.z, 1.3);
    await d.until(() => !judge.walking || d.skipped);
    seatP(judge, judgeSeat, ryTo(0, 1));
    await d.wait(0.6);
    for (const q of [wife, kid, ...people]) q.hold('sitting_talking', 0.8, 0.3);
    ramu.sitAt(chairs[2].x, chairs[2].y, chairs[2].z, toFront, 'sitting_talking');
    judge.talkClip = null;
    d.shot({ pos: P(C.x + 0.8, C.z - 2.9, C.y + 1.5), look: P(judgeSeat.x, judgeSeat.z, C.y + 1.35), fov: 36 }, 0);
    await d.say('judge', judge.face, 'saboot');
    await d.say('judge', judge.face, 'lekin');
    d.shot(d.front(lallan, { dist: 2.0, side: -0.6, drop: 0.12, fov: 36 }), 0);
    await d.say('judge', judge.face, 'do_saal');
    void playSfx('thud', 0.9);
    await d.wait(0.8);
    d.shot(d.front(wife, { dist: 1.9, side: -0.5, drop: 0.1, fov: 36 }), 0);
    wife.talkClip = null;
    await d.say('wife', wife.face, 'mera_lallan');
    d.shot(d.front(ramu, { dist: 2.0, side: 0.5, drop: 0.12, fov: 36 }), 0);
    await d.wait(1.6);
    await d.fade(1, 0.6);
  });
  hooks.step(1);
  await hooks.passed?.('m.s10.court.done');

  // ================================================================================================= mission 2
  await d.scene(async () => {
    // by the door: the police wait a moment
    const hx = C.x + 2.4, hz = C.z + 4.2;
    for (const q of people) q.visible = false;
    judge.visible = false;
    standP(lallan, hx - 0.16, hz, hx + 1, hz);
    standP(wife, hx + 0.16, hz, hx - 1, hz);
    standP(copA, hx - 1.9, hz - 1.0, hx, hz); copA.hold('guard_stand');
    standP(copB, hx - 2.3, hz + 0.6, hx, hz); copB.hold('guard_stand');
    standP(kid, hx + 0.9, hz + 0.9, hx, hz);
    standP(lawyer, C.x - 3, C.z - 3, hx, hz);
    ramu.sitAt(hx + 1.2, C.y, hz - 0.8, ryTo(-1, 0.5), 'idle');
    hug = 1;
    void d.fade(0, 0.7);
    d.shot({ pos: P(hx + 0.4, hz + 2.6, C.y + 1.5), look: P(hx, hz, C.y + 1.25), fov: 40 }, 0, new THREE.Vector3(0.05, 0, 0));
    await d.wait(1.6);
    lallan.talkClip = null;
    await d.say('lallan', lallan.face, 'amma');
    await d.say('wife', wife.face, 'mera_baccha');
    d.shot({ pos: P(hx - 0.6, hz + 2.2, C.y + 1.45), look: P(hx - 0.1, hz, C.y + 1.35), fov: 34 }, 0);
    await d.say('lallan', lallan.face, 'maaf_karna');
    face(ramu, 36, 0.5, 2);
    await d.say('srinivas', ramu.face, 'do_saal_ki');
    d.shot({ pos: P(hx + 2.3, hz + 0.2, C.y + 1.3), look: P(hx + 0.9, hz + 0.9, C.y + 1.2), fov: 36 }, 0);
    await d.say('ramu', kid.face, 'bhaiya_jaldi');
    d.shot({ pos: P(hx + 2.2, hz + 1.9, C.y + 1.6), look: P(hx - 0.8, hz, C.y + 1.2), fov: 50 }, 0);
    await d.say('police', copA.face, 'time_ho_gaya');
    hug = 0;
    lallan.idle(); wife.idle();
    copA.walkTo(door.x - 0.8, door.z + 1.4, 1.3); copB.walkTo(door.x - 1.6, door.z + 2.6, 1.3);
    lallan.walkTo(door.x - 1.2, door.z + 2.0, 1.25);
    wife.faceTowards(door.x, door.z);
    await d.wait(3.4);
    await d.fade(1, 0.8);
    room.g.visible = false; room.bulb.intensity = 0; light2.intensity = 0;
    for (const q of [lallan, copA, copB, lawyer]) q.visible = false;
    // home again: the tirri puts them down in the lane
    const stop = lane[0] + 3.2;
    sitAll();
    tirri.put(stop + 30, tirriAt[1], TH);
    d.shot({ pos: P(stop - 6, tirriAt[1] - 3.4, 1.6), look: P(stop + 4, tirriAt[1], 1.0), fov: 46 }, 0);
    void d.fade(0, 0.8);
    await drive(stop + 30, stop, 5);
    await d.fade(1, 0.4);
    offAll([stop + 0.4, tirriAt[1] + 1.7]);
    await d.fade(0, 0.4);
  });
  follow = true;
  await d.mission(2, 'm.s10.home', [{ at: lane, hint: () => t('m.s10.home.h1'), done: (x, z) => dist(x, z, HOME_DOOR[0], HOME_DOOR[1]) < 2.4 }]);
  follow = false;
  hooks.step(2);
  await d.scene(async () => {
    ramu.sitAt(ramu.position.x, 0, ramu.position.z, ryTo(wife.position.x - ramu.position.x, wife.position.z - ramu.position.z), 'idle');
    wife.walkTo(ramu.position.x + 0.9, ramu.position.z - 0.5, 1.6); kid.walkTo(ramu.position.x - 0.8, ramu.position.z - 0.6, 1.6);
    d.shot({ pos: P(lane[0] + 3.0, lane[1] - 3.4, 1.6), look: P(lane[0], lane[1] + 0.4, 1.1), fov: 46 }, 0, new THREE.Vector3(-0.03, 0, 0));
    await d.wait(1.6);
    wife.faceTowards(ramu.position.x, ramu.position.z);
    await d.say('wife', wife.face, 'ghar_soona');
    face(ramu, 36, 0.5, 2);
    await d.say('srinivas', ramu.face, 'laut_aayega');
    await d.fade(1, 1.0);
    ramu.standUp(ramu.position.x, ramu.position.z, 0);
  });
  void d.fade(0, 0.8);
  await hooks.done(undefined, true);
}
