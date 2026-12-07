import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import { pressure } from '../../ui/pressure';
import { makeActors } from '../../world/actors';
import type { BsPark } from '../../world/bsPark';
import { STAGE_H } from '../../world/bsPark';
import { gltfLoader } from '../../world/gltf';
import { Person } from '../../world/person';
import { Daakus } from '../daakus';
import { seatingRoute } from '../seating';
import { gunAt, handsUp, Hostages } from '../hostages';
import type { Director } from './director';
import { playSfx } from './sfx';
import type { StoryHooks } from './stage1';
import type { Cast, Show } from './stage2d';
import { stage2g } from './stage2g';

/*
 Stage 2, part 2, beats 28-31 (plans/12-stage2-part2.md): the daakus take the show.
   the shot     a gunshot inside; one of Sharma ji's guards comes flying backwards out through the inner kanat beside
                Vicky, tearing it, and lies dead at his feet, his pistol (a 1911) by him
   the gun      E takes it up (Gun, through hooks.combat: its gun slot, the 1911's model)
   the tear     through it: the crowd running; on the stage Bips with her hands up, a daaku's toz at her back; at the
                sofas Sharma ji and Bahubali with theirs up, the daakus' leader on them. The leader takes Sharma ji off
                (to the gate: beats 32-34, the next part); Bahubali runs
   mission 6    the man on Bips first (he keeps his place, and shoots back); down, she runs to Vicky and keeps behind
                him. The rest of them (src/game/daakus.ts: they see him, come for him, shoot) in any order. A bullet
                of his in Bips, or laid out by theirs: failed, again from the tear, the gun in his hand
 Test start 8: at the generator room, the lights back, just before the shot. Then stage2g.ts (the gate, the Omni).
*/

type L = (x: number, f: number, y?: number) => THREE.Vector3;

const STAGE_Y = STAGE_H + 0.03;
const ME: [number, number] = [-23.0, 41.0];               // Vicky, after his dance
const FLY: [number, number, number] = [-20.7, -22.1, 44.75];   // past the baksa, in front of the door   // the guard: from x, to x (his fall carries him a metre on), at f
const PISTOL: [number, number] = [-22.25, 44.0];
const TEAR_IN: [number, number] = [-21.9, 43.5];
const BIPS: [number, number] = [0.2, 38.7];
/** the gang (x, f, on the stage, keeps his place): the first holds Bips */
const GANG: [number, number, boolean, boolean][] = [
  [1.05, 39.45, true, true], [-4.6, 39.3, true, true],
  [-5.2, 29.4, false, false], [5.6, 26.2, false, false], [-2.6, 20.95, false, false], [8.3, 33.4, false, false],
];
/** where the gang get down in the fight: between the rows of chairs (the gaps' middles), and behind the sofas */
const COVER: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let k = 0; k < 15; k++) {
    const f = 15.2 + k * 1.05 + 0.505;
    for (const ax of [1.6, 2.8, 4.0, 5.2, 6.4, 7.6, 8.8]) for (const sx of [-1, 1]) {
      if (Math.abs(ax - 5) < 0.5 && Math.abs(f - 24) < 0.6) continue;       // (the shamiana's pole there)
      out.push([sx * ax, f]);
    }
  }
  for (const x of [-6.1, -4.0, -1.9, 1.9, 4.0, 6.1]) out.push([x, 33.25]);
  return out;
})();

export async function stage2f(d: Director, ramu: Ramu, park: BsPark, world: THREE.Object3D, hooks: StoryHooks, c: Cast, show: Show, start = 0): Promise<void> {
  const skip = start >= 9;          // the gate's test start: the venue's gang already dead, Bips behind him
  const L: L = (x, f, y = 0) => park.at(f, x, y);
  const v = park.venue;
  const combat = hooks.combat!();
  const { bips, sharma, bahubali } = c, anchor = show.anchor;
  const [flier, ...deadGuards] = [...c.sharmaGuards, ...c.bipsGuards];
  const face = (p: Person, x: number, f: number) => { const q = L(x, f); p.faceTowards(q.x, q.z); };
  const at = (p: Person, x: number, f: number, y = 0) => { const q = L(x, f); p.place(q.x, q.z); p.position.y = y; p.visible = true; p.idle(); };

  // ---- the leader (a person of the story's: he takes Sharma ji off), the guard's pistol (a 1911: Vicky's for the fight)
  const [[leaderA], revScene, tozScene] = await Promise.all([makeActors('daaku_leader', 1),
    gltfLoader().loadAsync('models/pistol_1911.glb').then((g) => g.scene), gltfLoader().loadAsync('models/toz.glb').then((g) => g.scene)]);
  const leader = new Person(leaderA, 0, 0, 0, 0);
  leader.talkClip = null;
  world.add(leaderA.root, revScene, tozScene);
  revScene.traverse((o) => { o.castShadow = true; });
  tozScene.traverse((o) => { o.castShadow = true; });
  leaderA.root.visible = revScene.visible = tozScene.visible = false;

  const runners = c.fans.slice(0, 9);
  // hands up: who, and how far (eased)
  const up = new Map<Person, number>();
  let leaderAim = false;
  d.frame.add((dt) => {
    if (leader.visible) leader.update(dt);
    for (const p of runners) if (p.visible) p.update(dt);
    for (const [p, w] of up) { const k = Math.min(1, w + dt * 2.5); up.set(p, k); if (p.visible) handsUp(p, k); }
    if (leaderAim && leader.visible) { const s = sharma.position; gunAt(leader, tozScene, world, new THREE.Vector3(s.x, s.y + 1.2, s.z)); }
  });

  // ---- the tableau, set while Vicky is out at the generator room (nobody sees it till the tear)
  show.stop();
  c.audience.clear();
  c.pa.visible = false;
  at(bips, BIPS[0], BIPS[1], STAGE_Y); face(bips, BIPS[0], 20); bips.floor = (x, z) => combat.world.floorAt(x, z, bips.position.y + 0.6);
  at(anchor, 5.4, 38.2, STAGE_Y); face(anchor, 3, 20);
  at(sharma, 1.9, 31.7); face(sharma, 1.9, 20);
  at(bahubali, 3.4, 31.4); face(bahubali, 2, 20);
  at(leader, 1.5, 29.9); face(leader, 1.9, 31.7);
  for (const p of [bips, anchor, sharma, bahubali]) up.set(p, 1);
  leader.hold('gun_aim'); leaderAim = true; tozScene.visible = true;
  // the guards they shot: down by the sofas and the stage's steps
  const lie: [number, number, number][] = [[4.7, 30.3, 1.2], [-1.2, 30.8, -2.0], [-7.6, 37.4, 0.6], [-6.4, 35.6, 2.6]];
  deadGuards.forEach((g, i) => { const [x, f, ry] = lie[i % lie.length]; at(g, x, f); g.place(g.position.x, g.position.z, ry); g.gesture('fall', `dead${i}`, 1e6); });
  flier.visible = false;

  // the gang
  const R = (x: number, f: number) => { const q = L(x, f); return q; };
  const gang = async () => {
    const g = await Daakus.placed(combat.world, ramu, GANG.map(([x, f, onStage, stay]) => {
      const p = R(x, f), s = L(x * 0.5, 18);
      return { x: p.x, z: p.z, y: onStage ? STAGE_Y : undefined, stay, heading: Math.atan2(p.x - s.x, p.z - s.z) };
    }));
    world.add(g.group);
    g.cover = COVER.map(([x, f]) => { const q = L(x, f); return [q.x, q.z] as [number, number]; });
    g.blind = true;                       // (their eyes on the hostages till he fires: not on him through the tear)
    g.route = seatingRoute(park);
    combat.gun.addTargets(g);
    g.onShot = (muzzle, end, loud, flesh, streak) => combat.gun.shotFx(muzzle, end, loud, flesh, streak);
    g.onHurt = (dmg) => combat.shotBy(dmg);
    return g;
  };
  let daakus = await gang();
  daakus.holdFire = true;
  let gangOn = true;
  d.frame.add((dt) => { if (gangOn) daakus.update(dt); });
  const hostages = new Hostages([bips, anchor]);
  combat.gun.addTargets(hostages);
  if (import.meta.env.DEV) (window as unknown as { __gang: unknown }).__gang = { get daakus() { return daakus; }, bips, hostages };

  let freed = false, bipsShot = false, bipsDown = false, downAt = 0;
  hostages.onShot = (i) => { if (hostages.people[i] === bips) bipsShot = true; };
  const follow = (dt: number) => {
    if (!freed || !bips.visible) return;
    const r = ramu.position, fx = -Math.sin(ramu.facing), fz = -Math.cos(ramu.facing);
    // behind him and off to his left (out of the camera's way over his right shoulder)
    const gx = r.x - fx * 1.5 + fz * 0.9, gz = r.z - fz * 1.5 - fx * 0.9, dd = Math.hypot(gx - bips.position.x, gz - bips.position.z);
    if (dd > 1.0) bips.walkTo(gx, gz, dd > 4 ? 3.6 : 2.0);
    else if (!bips.walking) bips.faceTowards(r.x, r.z);
    const [x, z] = combat.world.resolve(bips.position.x, bips.position.z, 0.28, bips.position.y);
    bips.position.x = x; bips.position.z = z;
    void dt;
  };
  d.frame.add(follow);

  const tearIt = () => { v.tear(); combat.world.removeWall(park.walls[v.tearWall].ring); };
  // ---- the shot: a guard through the kanat
  const me = L(ME[0], ME[1]);
  if (skip) tearIt();
  else await d.scene(async () => {
    ramu.standUp(me.x, me.z, 0);
    ramu.faceTowards(L(-20, 42.5).x, L(-20, 42.5).z);
    d.shot({ pos: L(-22.9, 38.4, 1.6), look: L(-22.0, 44.2, 1.0), fov: 55 }, 0);
    await d.wait(1.2);
    void playSfx('shot', 0.9);
    await d.wait(0.25);
    void playSfx('screams', 0.9, 5);
    const a = L(FLY[0], FLY[2]), b = L(FLY[1], FLY[2] + 0.2);      // (angled off the baksa)
    flier.place(a.x, a.z);
    flier.faceTowards(a.x + (a.x - b.x), a.z + (a.z - b.z));       // his back to the kanat: he goes over backwards
    flier.visible = true;
    flier.gesture('fall', 'fly', 1e6);
    let torn = false;
    await d.tween(0.5, (k) => {
      flier.position.set(a.x + (b.x - a.x) * k, Math.sin(k * Math.PI) * 0.35, a.z + (b.z - a.z) * k);
      if (!torn && k > 0.3) { torn = true; tearIt(); }
    });
    if (!torn) tearIt();
    void playSfx('thud', 1);
    ramu.flinch();
    const pis = L(PISTOL[0], PISTOL[1], 0.03);
    revScene.position.copy(world.worldToLocal(pis));
    revScene.rotation.set(0, 1.1, Math.PI / 2);
    revScene.visible = true;
    await d.wait(1.6);
    d.shot({ pos: L(-21.9, 42.6, 1.4), look: L(-22.8, 44.8, 0.2), fov: 52 }, 0);
    await d.say('vicky', ramu.face, 'goli');
  });

  // mission 6: the gun, the tear
  const near = (p: THREE.Vector3, r: number) => () => Math.hypot(ramu.position.x - p.x, ramu.position.z - p.z) < r;
  const pis = L(PISTOL[0], PISTOL[1]);
  let armed = skip;
  d.prompt = { key: 'act.s2.pistol', when: () => !armed && near(pis, 1.3)(), act: () => {
    armed = true; revScene.visible = false; ramu.gesture?.('pick_low');
    void combat.gun.useModel('pistol_1911');
    combat.gun.choose('revolver');
  } };
  const tear = L(TEAR_IN[0], TEAR_IN[1]);
  if (!skip) await d.mission(6, 'm.s2.save', [
    { at: [pis.x, pis.z], hint: 'm.s2.save.h1', done: () => armed },
    { at: [tear.x, tear.z], hint: 'm.s2.save.h2', done: () => armed && near(tear, 1.4)() },   // (a step on is no skip: the pistol first)
  ]);
  d.prompt = null;

  // ---- through the tear
  if (!skip) await d.scene(async () => {
    ramu.standUp(tear.x, tear.z, 0);
    ramu.faceTowards(L(-16, 41).x, L(-16, 41).z);
    runners.forEach((p, i) => {
      const s = L(-20.2 + (i % 3) * 1.6, 44.8 - Math.floor(i / 3) * 2.2), g = L(-18.4 + (i % 3) * 1.2, 10.5);
      p.place(s.x, s.z); p.position.y = 0; p.visible = true; p.walkTo(g.x, g.z, 3.4 + (i % 3) * 0.4);
    });
    void playSfx('screams', 1, 6);
    d.shot({ pos: L(-21.1, 43.6, 1.7), look: L(-16, 38.5, 1.2), fov: 58 }, 0);   // what he sees through it
    await d.wait(2.4);
    d.shot({ pos: L(-3.6, 33.2, 2.1), look: L(0.2, 39, 2.0), fov: 44 }, 0);
    await d.wait(2.2);
    d.shot({ pos: L(-0.4, 27.6, 1.55), look: L(2.2, 31.4, 1.35), fov: 46 }, 0);
    await d.say('daaku', leader.face, 'hilna_mat');
    await d.say('daaku', leader.face, 'chalo_netaji');
    d.shot(d.front(ramu, { dist: 1.8, side: 0.5, drop: 0.15, fov: 40 }), 0);
    await d.say('vicky', ramu.face, 'bachana');
  });
  // the leader takes Sharma ji off to the gate (the next part finds them there); Bahubali runs; the crowd is out
  for (const p of [leader, sharma, bahubali, ...runners]) p.visible = false;
  leaderAim = false; tozScene.visible = false;
  up.delete(sharma); up.delete(bahubali);

  // ---- the gunfight
  const B = 0;                                              // the man on Bips
  const total = GANG.length;
  if (skip) {
    gangOn = false;
    world.remove(daakus.group);
    combat.gun.removeTargets(daakus);
    void combat.gun.useModel('pistol_1911');
    combat.gun.choose('revolver');
    up.delete(bips);
    const r = L(-1.4, 14.5), b = L(-2.4, 15.6);
    ramu.standUp(r.x, r.z, 0);
    ramu.faceTowards(L(0, 2).x, L(0, 2).z);
    at(bips, -2.4, 15.6); bips.place(b.x, b.z);
    freed = true;
  }
  while (!skip) {
    // the gang's eyes on their hostages, not on him: nobody sees him till he fires. His first shot must be the man on
    // Bips: one in any of the others first, and that man shoots her
    daakus.holdFire = false;
    daakus.blind = true;
    let failed: string | null = null, wrongFirst = false;
    bipsDown = false;
    const shots0 = combat.gun.tally.shots;
    const shot0 = daakus.shot.bind(daakus);
    daakus.shot = (i, dir, head) => { if (i !== B && !daakus.isOut(B)) wrongFirst = true; return shot0(i, dir, head); };
    const left = () => { let n = 0; for (let i = 0; i < total; i++) if (!daakus.isOut(i)) n++; return n; };
    const tick = () => {
      if (daakus.blind && combat.gun.tally.shots !== shots0) daakus.blind = false;      // (they heard it)
      if (wrongFirst && !bipsDown && !daakus.isOut(B)) {
        bipsDown = true; downAt = performance.now();
        void playSfx('shot', 1);
        up.delete(bips);
        bips.gesture('fall', 'bipsShot', 1e6);
      }
      pressure(t('cc.daakus', { n: total - left(), max: total }), (total - left()) / total);
      if (!freed && daakus.isOut(B)) {
        freed = true;
        up.delete(bips);
        bips.idle();
        void d.say('bips', bips.face, 'bips_bachao');
      }
    };
    d.frame.add(tick);
    const bAt = new THREE.Vector3();
    await d.mission(6, 'm.s2.save', [
      { at: () => { daakus.at(B, bAt); return [bAt.x, bAt.z]; }, hint: 'm.s2.save.h3', done: () => daakus.isOut(B) || !!(failed = why()) },
      { at: null, hint: 'm.s2.save.h4', done: () => left() === 0 || !!(failed = why()) },
    ]);
    d.frame.delete(tick);
    pressure(null, 0);
    if (!failed) break;
    // failed: again from the tear, the gun in his hand
    hooks.note(failed);
    daakus.holdFire = true;
    await d.until(() => !hooks.knockedOut?.());
    await d.wait(1.0);
    gangOn = false;
    world.remove(daakus.group);
    combat.gun.removeTargets(daakus);
    daakus = await gang();
    gangOn = true;
    freed = false; bipsShot = false;
    at(bips, BIPS[0], BIPS[1], STAGE_Y); face(bips, BIPS[0], 20); up.set(bips, 1);
    combat.heal();
    ramu.standUp(tear.x, tear.z, 0);
    ramu.faceTowards(L(-16, 41).x, L(-16, 41).z);
    combat.gun.choose('revolver');
  }

  function why(): string | null {
    if (bipsDown) return performance.now() - downAt > 1800 ? 'fail.s2.bipsfirst' : null;   // (her fall seen first)
    if (bipsShot) return 'fail.s2.bips';
    if (hooks.knockedOut?.()) return 'fail.s2.gunned';
    return null;
  }

  // all down: Bips safe behind him
  up.delete(anchor);
  anchor.idle();
  hooks.step(7);
  if (!skip) hooks.note('story.s2.part2e');
  await stage2g(d, ramu, park, world, hooks, c, { leader, toz: tozScene, hostages, combat, start, unfollow: () => d.frame.delete(follow) });
}
