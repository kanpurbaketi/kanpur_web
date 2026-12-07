import * as THREE from 'three';
import { t } from '../../i18n';
import { gunInFist, type Targets } from '../../player/gun';
import { Rider } from '../../player/rider';
import type { Ramu } from '../../player/ramu';
import { pressure } from '../../ui/pressure';
import { gltfLoader } from '../../world/gltf';
import { findBone } from '../../world/handProp';
import type { PalikaStadium } from '../../world/palikaStadium';
import type { Person } from '../../world/person';
import { cloneCar, loadPBR } from '../../world/vehicleModels';
import { Daakus } from '../daakus';
import { ClipGuard, handsUp, headlock, Hostages } from '../hostages';
import type { Director } from './director';
import { playSfx } from './sfx';
import type { Combat, StoryBike, StoryHooks } from './stage1';
import type { Cast } from './stage2d';

/*
 Stage 2, part 3, beats 33-39 (plans/13-stage2-part3.md): the chase up BS Park Lane to Palika Stadium, and the end.
   the chase    the leader drives off with Sharma ji in the Eeco. A bike (a pulsar) stands at the kerb: Vicky rides
                after it. The Eeco keeps a fixed line up the lane to Gate 1; its speed eases off when he falls behind and
                picks up when he is close. More than GAP_MAX m behind for GAP_SECS s: failed, again from the bike
   Gate 1       on BS Park Lane at the junction, straight ahead up the lane. The Eeco rams it: both leaves burst off
                their posts and fall. It drives along the forecourt past the hall, across the ground and stops by the
                stand (the cut to the stand skips it on past the hall); the leader drags Sharma ji out and up into the
                stand. Vicky at the broken gate, on foot
   the fight    seven daakus at the stadium's cover (Daakus.placed, as in the venue), then their leader
   the PA       up on the stand, Sharma ji's PA holds him in a headlock, a revolver at his temple. TIMER s to shoot the
                PA: a bullet in Sharma ji, or the time running out, failed
   the end      Sharma ji comes down to Vicky and gives him his own pistol (a Beretta); his white Ambassador comes in
                through the broken gate, he gets in and it leaves. Mission passed
 Test starts: 10 the chase (on foot by the bike), 11 inside the gate, 12 the PA, 13 the end.
*/

const GAP_MAX = 70, GAP_SECS = 4;
const TIMER = 20;
const MEN = 7;
const SLIDE = new THREE.Vector3(1.3, 0, -0.35);           // outside its sliding door (+x)
/** the lane (BS Park Lane, OSM 44135093) from the park's gate to the junction past Gate 1 */
/** the lane (BS Park Lane, OSM 44135093, and past the junction under the metro Palika Stadium Lane) from the park's gate */
const LANE: [number, number][] = [[156, -272], [217, -323], [254, -354], [286, -382], [349, -434], [367, -451], [446, -517], [518, -579]];

export interface Getaway {
  omni: THREE.Object3D; leader: Person; toz: THREE.Object3D; combat: Combat;
  /** where it stands at the kerb, its heading */
  parked: THREE.Vector3; heading: number;
  /** the leader at the wheel (sitting) or not */
  seat: (on: boolean) => void;
  /** the test start */
  start: number;
}

const ease = (k: number) => k * k * (3 - 2 * k);

export async function stage2h(d: Director, ramu: Ramu, world: THREE.Object3D, hooks: StoryHooks, c: Cast, g: Getaway): Promise<void> {
  const { omni, leader, toz, combat } = g, { sharma, pa } = c;
  const stadium = hooks.stadium?.() as PalikaStadium;
  const dev: Record<string, unknown> | null = import.meta.env.DEV ? { stadium } : null;
  if (dev) (window as unknown as { __s2h: unknown }).__s2h = dev;
  const gate = stadium.gate;
  const walls = combat.world;
  const start = g.start;
  /** Vicky (and the play camera) turned toward x, z */
  const look = (x: number, z: number, pitch = -0.3) => { ramu.faceTowards(x, z); ramu.yaw = ramu.facing; ramu.pitch = pitch; };

  // the ground under people on the stand
  const floor = (x: number, z: number) => {
    let y = 0;
    for (const f of stadium.floors) { const h = f(x, z); if (h !== null && h > y) y = h; }
    return y;
  };
  /** a walk that cannot hang a scene: done when they get there, after `secs`, or skipped */
  const walked = (p: Person, secs: number) => { const t0 = performance.now(); return d.until(() => !p.walking || d.skipped || performance.now() - t0 > secs * 1000); };

  // ---- the Eeco's line: up the lane on its left, straight on in through Gate 1 (on BS Park Lane at the junction, the
  // lane's way ahead), along the forecourt past the hall, across the ground to the stand
  const v3 = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  const left = (p: THREE.Vector3, q: THREE.Vector3, m: number) => { const f = q.clone().sub(p).normalize(); return p.clone().add(v3(f.z * m, -f.x * m)); };
  /** along BS Park Lane past the gate (toward the junction) */
  const ld = gate.along.clone();
  const stop = stadium.standFront(-4, 7);
  const lanePts: THREE.Vector3[] = [];
  for (let i = 0; i < LANE.length - 1; i++) {
    const p = v3(...LANE[i]), q = v3(...LANE[i + 1]);
    if (gate.mid.clone().sub(p).dot(gate.inward) < 16) break;     // (from there it heads for the gate)
    lanePts.push(left(p, q, 1.0));
    if (q.distanceTo(p) > 60) lanePts.push(left(p.clone().lerp(q, 0.5), q, 1.0));
  }
  const pts = [
    g.parked.clone(),
    ...lanePts,
    gate.mid.clone().addScaledVector(gate.inward, -10),
    gate.mid.clone().addScaledVector(gate.inward, -2.5),
    ...stadium.drive.map((p) => p.clone()),
    stop.clone().add(stadium.middle.clone().sub(stop).setY(0).normalize().multiplyScalar(4)).lerp(stop, 0.5),
    stop.clone(),
  ];
  const line = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const total = line.getLength();
  const nearest = (to: THREE.Vector3) => { let best = 0, bd = 1e9; for (let i = 0; i <= 400; i++) { const q = line.getPointAt(i / 400); const dd = q.distanceTo(to); if (dd < bd) { bd = dd; best = i / 400; } } return best * total; };
  const atGate = nearest(gate.mid);
  /** past the hall's end (the cut to the stand skips the forecourt and most of the ground) */
  const pastHall = nearest(stadium.drive[3]);
  let s = 0;
  const _p = new THREE.Vector3(), _t = new THREE.Vector3();
  const putOmni = (at: number) => {
    s = Math.max(0, Math.min(total, at));
    line.getPointAt(s / total, _p); line.getTangentAt(s / total, _t);
    omni.position.copy(world.worldToLocal(_p.clone()));
    omni.rotation.set(0, Math.atan2(_t.x, _t.z), 0);
    omni.updateMatrixWorld(true);
  };
  const slideDoor = () => omni.localToWorld(SLIDE.clone());

  // ---- Gate 1: both leaves swung in off their posts, then down on the ground (`k` of the way)
  const leafFall = gate.leaves.map((h) => {
    const mesh = h.children[0], ry0 = h.rotation.y;
    // which way each turns in (its free end into the ground), which way it falls (its top further in)
    const tip = (ry: number, rx: number) => {
      h.rotation.y = ry; mesh.rotation.x = rx; h.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(mesh), c0 = box.getCenter(new THREE.Vector3());
      return c0.sub(gate.mid).dot(gate.inward);
    };
    const sy = tip(ry0 + 1.2, 0) > tip(ry0 - 1.2, 0) ? 1 : -1;
    const sx = tip(ry0 + sy * 1.2, 1.4) > tip(ry0 + sy * 1.2, -1.4) ? 1 : -1;
    h.rotation.y = ry0; mesh.rotation.x = 0;
    return { h, mesh, ry0, sy, sx, y0: mesh.position.y };
  });
  let down = false;
  const knock = (k: number) => {
    for (const l of leafFall) {
      const a = Math.min(1, k / 0.45), b = Math.max(0, (k - 0.3) / 0.7);
      l.h.rotation.y = l.ry0 + l.sy * 1.25 * ease(a);
      l.mesh.rotation.x = l.sx * (Math.PI / 2 - 0.06) * b * b;
      l.mesh.position.y = l.y0 + Math.sin(Math.PI * Math.min(1, k * 1.4)) * 0.35;
    }
  };
  const gateDown = () => {
    knock(1);
    if (down) return;
    down = true;
    for (const r of gate.rings) walls.removeWall(r);
  };

  // ---- the leader with Sharma ji in a headlock (out of the Eeco, up into the stand)
  let lock = false;
  const sFloor = sharma.floor, lFloor = leader.floor, pFloor = pa.floor;
  d.frame.add(() => { if (lock && leader.visible && sharma.visible) { handsUp(sharma, 0.65); headlock(leader, sharma, toz, world, sharma.walking ? 0.8 : 0); } });
  const offStage = () => {
    lock = false;
    leader.visible = false; toz.visible = false;
    sharma.visible = false;
  };

  // ---- the stadium's end state (after the gate scene, played or skipped): the Eeco by the stand, the gate down,
  // Vicky on foot just inside it
  const inside = gate.mid.clone().addScaledVector(gate.inward, 2.5);
  const toInside = () => {
    putOmni(total);
    gateDown();
    g.seat(false);
    offStage();
    ramu.standUp(inside.x, inside.z, 0);
    look(stadium.middle.x, stadium.middle.z);
    combat.gun.choose('revolver');
  };

  // ==== the chase (beats 33-35)
  if (start <= 10) {
    const kerbH = g.heading, kf = v3(Math.sin(kerbH), Math.cos(kerbH));
    const bikeAt = g.parked.clone().addScaledVector(kf, -11.5);
    const bike: StoryBike | null = hooks.bike?.(bikeAt.x, bikeAt.z, kerbH) ?? null;
    const myStart = bikeAt.clone().add(v3(-kf.z * 1.4, kf.x * 1.4));     // beside it, on the road's side
    putOmni(0);
    g.seat(true);
    if (start === 10) {
      ramu.standUp(myStart.x, myStart.z, 0);
      ramu.faceTowards(bikeAt.x, bikeAt.z);
      combat.gun.choose('revolver');
    }
    if (import.meta.env.DEV) (window as unknown as { __chase: unknown }).__chase = { bike, omni, line, total, atGate, get s() { return s; } };

    if (bike) {
      await d.scene(async () => {
        ramu.lowerGun();
        d.shot(d.front(ramu, { dist: 2.2, side: 0.6, drop: 0.1, fov: 42 }), 0);
        await d.say('vicky', ramu.face, 'bike');
      });
      look(bikeAt.x, bikeAt.z);
      for (;;) {
        s = 0;
        putOmni(0);
        let behind = 0, failed = false, moving = false, waitT = 0;
        const gap = () => {
          const x = bike.on ? bike.x : ramu.position.x, z = bike.on ? bike.z : ramu.position.z;
          return Math.hypot(omni.position.x - x, omni.position.z - z);
        };
        let v = 0;
        const drive = (dt: number) => {
          const gp = gap();
          if (!moving) { waitT += dt; if (bike.on || waitT > 6) moving = true; else return; }
          const want = Math.max(3, Math.min(12.5, 12.5 - (gp - 14) * 0.32));
          v += Math.max(-6 * dt, Math.min(3.5 * dt, want - v));
          putOmni(s + v * dt);
          behind = gp > GAP_MAX ? behind + dt : 0;
          if (behind > GAP_SECS) failed = true;
        };
        const bar = () => { const gp = gap(); pressure(t('cc.gap', { n: Math.round(gp) }), Math.max(0, 1 - gp / GAP_MAX)); };
        d.frame.add(drive); d.frame.add(bar);
        await d.mission(7, 'm.s2.chase', [
          { at: () => [bike.x, bike.z], hint: 'm.s2.chase.h1', done: () => bike.on || failed || s >= atGate - 14 },
          { at: () => [omni.position.x, omni.position.z], hint: 'm.s2.chase.h2', done: () => failed || s >= atGate - 14 },
        ]);
        d.frame.delete(drive); d.frame.delete(bar);
        pressure(null, 0);
        if (!failed) break;
        hooks.note('fail.s2.chase');
        await d.wait(1.0);
        bike.reset();
        ramu.standUp(myStart.x, myStart.z, 0);
        look(bikeAt.x, bikeAt.z);
      }
    } else {
      // (no bike to be had: traffic off in a test) straight to the gate
      putOmni(atGate - 14);
    }

    // ---- Gate 1 (beat 35): rammed, the Eeco in, the leader and Sharma ji out and up into the stand
    const outside = gate.mid.clone().addScaledVector(gate.inward, -6).addScaledVector(ld, -3);
    const bikeH = Math.atan2(gate.inward.x, gate.inward.z);
    await d.scene(async () => {
      if (bike?.on) bike.off();
      ramu.standUp(outside.x - ld.x * 6, outside.z - ld.z * 6, 0);       // (out of the shots till he comes up to the gate)
      const cam = gate.mid.clone().addScaledVector(gate.inward, 9.5).addScaledVector(gate.along, -6.5);
      d.shot({ pos: cam.setY(2.0), look: gate.mid.clone().setY(1.1), fov: 50 }, 0);
      let hit = false, v = 11;
      const go = (dt: number) => {
        if (s >= total) return;
        if (s > total - 14) v = Math.max(2, v - 7 * dt);
        putOmni(s + v * dt);
        if (!hit && s >= atGate - 2.2) {
          hit = true;
          void playSfx('thud', 1);
          void playSfx('ricochet', 0.6);
          void d.tween(0.9, knock).then(gateDown);
          v *= 0.6;
        }
        if (hit && v < 9 && s < total - 14) v = Math.min(9, v + 3 * dt);
      };
      d.frame.add(go);
      await d.until(() => hit || d.skipped);
      await d.wait(1.6);
      // across the ground to the stand: from the stand's front
      const hd = stop.clone().addScaledVector(gate.inward, 0);
      if (s < Math.max(pastHall, total - 45)) putOmni(Math.max(pastHall, total - 45));
      d.shot({ pos: stadium.standFront(4, 2).setY(2.6), look: hd.setY(1.0), fov: 46 }, 0);
      await d.until(() => s >= total || d.skipped);
      d.frame.delete(go);
      putOmni(total);
      gateDown();
      // out: the leader, Sharma ji in his arm, up the stand
      g.seat(false);
      world.add(leader.actor.root);
      const door = slideDoor();
      sharma.floor = floor; leader.floor = floor;
      sharma.place(door.x, door.z); sharma.position.y = 0; sharma.visible = true; sharma.idle(); sharma.pose = null;
      leader.visible = true; leader.idle(); leader.pose = null; toz.visible = true;
      const up = stadium.stairFoot;
      sharma.faceTowards(up.x, up.z);
      lock = true;
      sharma.walkTo(up.x, up.z, 0.9);
      d.shot({ pos: stadium.standFront(2, 8).setY(1.8), look: stadium.stairFoot.clone().lerp(stop, 0.4).setY(1.4), fov: 50 }, 0);
      await d.wait(2.4);
      await d.say('daaku', leader.face, 'khatam_karo');
      await d.wait(0.6);
      // Vicky at the broken gate
      offStage();
      ramu.standUp(inside.x, inside.z, 0);
      ramu.faceTowards(stadium.middle.x, stadium.middle.z);
      d.shot(d.front(ramu, { dist: 2.4, side: 0.7, drop: 0.1, fov: 44 }), 0);
      await d.say('vicky', ramu.face, 'palika');
    });
    if (bike) bike.off(gate.mid.x - gate.inward.x * 4 + ld.x * 4, gate.mid.z - gate.inward.z * 4 + ld.z * 4, bikeH);
    toInside();
    hooks.step(9);
  } else {
    toInside();
  }

  // ==== the fight (beats 36-37): seven daakus at the cover, then their leader
  const heading = (x: number, z: number) => Math.atan2(x - inside.x, z - inside.z);   // (a daaku's heading: he looks along -sin, -cos of it)
  const coverPick = (): [number, number][] => {
    const near = stadium.cover.filter(([x, z]) => { const dd = Math.hypot(x - inside.x, z - inside.z); return dd > 14 && dd < 95 && stadium.seen(inside.x, inside.z, x, z); });
    const pick: [number, number][] = [near.sort((a, b) => Math.hypot(a[0] - inside.x, a[1] - inside.z) - Math.hypot(b[0] - inside.x, b[1] - inside.z))[Math.floor(near.length / 3)]];
    while (pick.length < MEN && pick.length < near.length) {
      let best = near[0], bd = -1;
      for (const q of near) { const m = Math.min(...pick.map((p) => Math.hypot(p[0] - q[0], p[1] - q[1]))); if (m > bd) { bd = m; best = q; } }
      pick.push(best);
    }
    return pick;
  };
  const gangOf = async (places: { x: number; z: number; heading: number; leader?: boolean }[]) => {
    const gg = await Daakus.placed(walls, ramu, places);
    gg.cover = stadium.cover.map(([x, z]) => [x, z] as [number, number]);
    world.add(gg.group);
    combat.gun.addTargets(gg);
    gg.onShot = (muzzle, end, loud, flesh, streak) => combat.gun.shotFx(muzzle, end, loud, flesh, streak);
    gg.onHurt = (dmg) => combat.shotBy(dmg);
    return gg;
  };
  const drop = (gg: Daakus) => { world.remove(gg.group); combat.gun.removeTargets(gg); };
  const again = async () => {
    await d.until(() => !hooks.knockedOut?.());
    await d.wait(1.0);
    combat.heal();
    ramu.standUp(inside.x, inside.z, 0);
    look(stadium.middle.x, stadium.middle.z);
    combat.gun.choose('revolver');
  };

  if (start <= 11) {
    const spots = coverPick();
    let gangOn = true;
    // the seven
    for (;;) {
      const men = await gangOf(spots.map(([x, z]) => ({ x, z, heading: heading(x, z) })));
      const tick = (dt: number) => {
        if (gangOn) men.update(dt);
        pressure(t('cc.daakus', { n: spots.length - men.left, max: spots.length + 1 }), (spots.length - men.left) / (spots.length + 1));
      };
      d.frame.add(tick);
      if (dev) dev.men = men;
      let failed = false;
      await d.mission(8, 'm.s2.stadium', [{ at: [stadium.middle.x, stadium.middle.z], hint: 'm.s2.stadium.h1', done: () => men.left === 0 || (failed = !!hooks.knockedOut?.()) }]);
      if (!failed) { await d.wait(1.2); d.frame.delete(tick); drop(men); break; }
      hooks.note('fail.s2.gunned');
      men.holdFire = true;
      await again();
      d.frame.delete(tick); drop(men);
    }
    // the leader, down from the stand
    for (;;) {
      const at = stadium.standFront(-10, 1.2);
      const boss = await gangOf([{ x: at.x, z: at.z, heading: heading(at.x, at.z), leader: true }]);
      gangOn = true;
      const tick = (dt: number) => {
        if (gangOn) boss.update(dt);
        pressure(t('cc.daakus', { n: spots.length + (boss.left ? 0 : 1), max: spots.length + 1 }), (spots.length + (boss.left ? 0 : 1)) / (spots.length + 1));
      };
      d.frame.add(tick);
      if (dev) dev.boss = boss;
      boss.holdFire = true;
      await d.scene(async () => {
        // from in front of him, toward the gate, a little to the side
        const bp = boss.at(0, new THREE.Vector3()), to = new THREE.Vector3(inside.x - bp.x, 0, inside.z - bp.z).normalize();
        const sideV = new THREE.Vector3(-to.z, 0, to.x);
        d.shot({ pos: bp.clone().addScaledVector(to, 4.0).addScaledVector(sideV, 1.2).setY(1.7), look: bp.clone().setY(1.45), fov: 38 }, 0);
        await d.wait(1.6);
      });
      boss.holdFire = false;
      boss.rouse(0);
      let failed = false;
      await d.mission(8, 'm.s2.stadium', [{ at: () => boss.leaderAt, hint: 'm.s2.stadium.h2', done: () => boss.left === 0 || (failed = !!hooks.knockedOut?.()) }]);
      if (!failed) {
        await d.wait(1.0);
        d.frame.delete(tick);
        pressure(null, 0);
        await d.scene(async () => {
          ramu.lowerGun();
          d.shot(d.front(ramu, { dist: 2.0, side: 0.5, drop: 0.15, fov: 40 }), 0);
          await d.say('vicky', ramu.face, 'khel_khatam');
        });
        gangOn = false;
        break;
      }
      hooks.note('fail.s2.gunned');
      boss.holdFire = true;
      await again();
      d.frame.delete(tick); drop(boss);
    }
    pressure(null, 0);
    hooks.step(10);
  }

  // ==== the PA (beat 38): on the stand, Sharma ji in his headlock, a revolver at the temple
  const paGun = (await gltfLoader().loadAsync('models/revolver.glb')).scene;
  paGun.traverse((o) => { o.castShadow = true; });
  paGun.visible = false;
  world.add(paGun);
  const PA_S = 4, PA_ROW = 3;
  const held = stadium.standAt(PA_S, PA_ROW);
  const meAt = stadium.standFront(PA_S - 3, 13);
  let paLock = false, paDown = false;
  d.frame.add(() => { if (paLock && pa.visible && sharma.visible) headlock(pa, sharma, paGun, world, 0, 0.3); });
  const toPA = () => {
    offStage();
    sharma.floor = floor; pa.floor = floor;
    sharma.place(held.x, held.z); sharma.position.y = held.y; sharma.visible = true; sharma.idle(); sharma.pose = null;
    sharma.faceTowards(meAt.x, meAt.z);
    world.add(pa.actor.root);
    pa.visible = true; pa.idle(); pa.pose = null; pa.driven = null;
    pa.place(held.x, held.z); pa.position.y = held.y;
    paGun.visible = true;
    paLock = true; paDown = false;
    ramu.standUp(meAt.x, meAt.z, 0);
    ramu.faceTowards(held.x, held.z);
    combat.gun.choose('revolver');
  };
  // the PA as a target: his head beside Sharma ji's (the headlock's side step), his body behind
  let paHits = 0;
  const _h = new THREE.Vector3(), _c = new THREE.Vector3();
  const paT: Targets = {
    shoot(o, dir, max) {
      if (!paLock || paDown || !pa.headPosition(_h)) return null;
      const tc = _c.copy(_h).sub(o).dot(dir);
      if (tc > 0 && tc < max && _c.copy(o).addScaledVector(dir, tc).distanceTo(_h) < 0.13) return { i: 0, t: tc, head: true };
      const P = pa.position, h2 = dir.x * dir.x + dir.z * dir.z;
      if (h2 < 1e-6) return null;
      const tb = ((P.x - o.x) * dir.x + (P.z - o.z) * dir.z) / h2;
      if (tb < 0 || tb > max) return null;
      const mx = P.x - o.x - dir.x * tb, mz = P.z - o.z - dir.z * tb, y = o.y + dir.y * tb - P.y;
      return mx * mx + mz * mz < 0.04 && y > 0.1 && y < _h.y - P.y - 0.1 ? { i: 0, t: tb, head: false } : null;
    },
    shot(_i, _dir, head) {
      paHits++;
      if (!head && paHits < 2) { pa.gesture('hit2', `paHit${paHits}`, 0.6); return 'hurt'; }
      paDown = true;
      return 'dead';
    },
    chestOf(_i, out) { return out.copy(pa.position).setY(pa.position.y + 1.3); },
    scare() {},
  };
  if (dev) dev.paT = paT;
  const sharmaT = new Hostages([sharma]);
  let sharmaShot = false;
  sharmaT.onShot = () => { sharmaShot = true; };

  if (start <= 12) {
    toPA();
    await d.scene(async () => {
      ramu.lowerGun();
      const sh = new THREE.Vector3(); sharma.headPosition(sh);
      d.shot({ pos: meAt.clone().setY(1.7).lerp(sh, 0.15), look: sh.clone().setY(sh.y - 0.2), fov: 30 }, 0);
      await d.wait(1.0);
      const toMe = new THREE.Vector3(meAt.x - held.x, 0, meAt.z - held.z).normalize();
      // from in front and a little to his right: the PA's face out past Sharma ji's
      const close = sh.clone().addScaledVector(toMe, 3.0).addScaledVector(new THREE.Vector3(toMe.z, 0, -toMe.x), -1.0);
      d.shot({ pos: close.setY(sh.y + 0.1), look: sh.clone().setY(sh.y - 0.05), fov: 30 }, 0);
      await d.say('pa_live', pa.face, 'pa_kursi');
      await d.say('sharma', sharma.face, 'sharma_tum');
      d.shot(d.front(ramu, { dist: 2.0, side: 0.5, drop: 0.15, fov: 40 }), 0);
      await d.wait(0.8);
    });
    look(held.x, held.z, 0.15);
    combat.gun.addTargets(paT);
    combat.gun.addTargets(sharmaT);
    for (;;) {
      let left = TIMER, failed: string | null = null;
      paHits = 0; sharmaShot = false;
      const clock = (dt: number) => {
        left -= dt;
        pressure(t('cc.secs', { n: Math.max(0, Math.ceil(left)) }), Math.max(0, left / TIMER));
      };
      d.frame.add(clock);
      await d.mission(9, 'm.s2.pa', [{
        at: [held.x, held.z], hint: 'm.s2.pa.h1',
        done: () => paDown || !!(failed = sharmaShot ? 'fail.s2.sharma' : left <= 0 ? 'fail.s2.pa' : hooks.knockedOut?.() ? 'fail.s2.gunned' : null),
      }]);
      d.frame.delete(clock);
      pressure(null, 0);
      if (!failed) break;
      if (failed === 'fail.s2.pa') {
        void playSfx('shot', 1);
        paLock = false;
        sharma.gesture('fall', 'sharmaShot', 1e6);
      }
      hooks.note(failed);
      await d.wait(1.6);
      await d.until(() => !hooks.knockedOut?.());
      combat.heal();
      toPA();
      look(held.x, held.z, 0.15);
    }
    combat.gun.removeTargets(paT);
    combat.gun.removeTargets(sharmaT);
    // he goes down
    paLock = false;
    pa.gesture('fall', 'paDead', 1e6);
    paGun.visible = false;
    void playSfx('thud', 0.4);
    sharma.idle();
    await d.wait(1.4);
    hooks.step(11);
  } else {
    // the test start at the end: the PA down on the stand, Sharma ji standing
    toPA();
    paLock = false;
    pa.gesture('fall', 'paDead', 1e6);
    paGun.visible = false;
    sharma.idle();
  }

  // ==== the end (beat 39)
  await ending();

  async function ending(): Promise<void> {
    combat.gun.onHitting = null;
    combat.gun.ammo = null;
    // his car: the white Ambassador with its red beacon, in at the broken gate
    const amby = cloneCar(await loadPBR('ambassador'), '#ffffff');
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#ff2a1a', emissive: '#ff2a1a', emissiveIntensity: 2 }));
    beacon.position.set(0.3, 1.58, 0.35);
    amby.add(beacon);
    amby.traverse((o) => { o.castShadow = true; });
    amby.visible = false;
    world.add(amby);
    // his pistol, in his right fist as the hand holds it (gunInFist), till it is in Vicky's
    const gift = (await gltfLoader().loadAsync('models/beretta.glb')).scene;
    gift.traverse((o) => { o.castShadow = true; });
    gift.visible = false;
    world.add(gift);
    const sRoot = sharma.actor.root, sRig = new Rider(sRoot.children[0]);
    const sHand = findBone(sRoot, 'RightHand'), sIndex = findBone(sRoot, 'RightHandIndex1');
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
    let giveW = 0;
    const sArm = findBone(sRoot, 'RightArm');
    const sGuard = new ClipGuard(sRoot, /(RightShoulder|RightArm|RightForeArm|RightHand\w*)$/);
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
    d.frame.add(holdGift);

    // where they meet: in front of the stand, below where he was held
    const meet = stadium.standFront(-8, 3.5);
    const toStand = new THREE.Vector3(held.x - meet.x, 0, held.z - meet.z).normalize();
    const across = new THREE.Vector3(-toStand.z, 0, toStand.x);
    const me = meet.clone();
    const hisAt = me.clone().addScaledVector(toStand, 0.95);
    // the car's way in and out: through the gate, round to them, and back out up the lane
    const carStop = me.clone().addScaledVector(toStand, -5).addScaledVector(across, 1.5);
    // (round the hall: the forecourt's way, as the Eeco came)
    const drive = stadium.drive, last = drive[drive.length - 1];
    const fromGate = carStop.clone().sub(last).setY(0).normalize();
    const inLine = new THREE.CatmullRomCurve3([
      gate.mid.clone().addScaledVector(gate.inward, -7).addScaledVector(ld, -14),
      gate.mid.clone().addScaledVector(gate.inward, -2),
      ...drive.map((p) => p.clone()),
      carStop.clone().addScaledVector(fromGate, -8),
      carStop.clone(),
    ], false, 'centripetal');
    const outLine = new THREE.CatmullRomCurve3([
      carStop.clone(),
      carStop.clone().addScaledVector(fromGate, 8).addScaledVector(across, 3),
      carStop.clone().addScaledVector(across, 12),
      ...drive.slice(1).reverse().map((p) => p.clone()),
      gate.mid.clone(),
      gate.mid.clone().addScaledVector(gate.inward, -6).addScaledVector(ld, -4),
      gate.mid.clone().addScaledVector(gate.inward, -9.9).addScaledVector(ld, -40),
    ], false, 'centripetal');
    const carOn = (cv: THREE.CatmullRomCurve3, k: number) => {
      const u = Math.max(0, Math.min(1, k));
      cv.getPointAt(u, _p); cv.getTangentAt(u, _t);
      amby.position.copy(world.worldToLocal(_p.clone()));
      amby.rotation.set(0, Math.atan2(_t.x, _t.z), 0);
    };

    await d.scene(async () => {
      ramu.lowerGun();
      combat.gun.choose('fists');
      ramu.standUp(me.x, me.z, 0);
      ramu.faceTowards(held.x, held.z);
      // Sharma ji down the pavilion's stair (off the shot) and across to him
      sharma.floor = floor;
      const sf = stadium.stairFoot;
      sharma.place(sf.x, sf.z); sharma.position.y = 0; sharma.idle();
      sharma.walkTo(hisAt.x, hisAt.z, 0.8);
      const mid = () => me.clone().addScaledVector(toStand, 0.48);
      const side = (k: number, y: number) => mid().addScaledVector(across, k).setY(y);
      d.shot({ pos: me.clone().addScaledVector(toStand, -4).addScaledVector(across, 2.5).setY(1.8), look: sf.clone().lerp(me, 0.5).setY(1.2), fov: 50 }, 0);
      await walked(sharma, 10);
      sharma.place(hisAt.x, hisAt.z); sharma.position.y = 0;
      sharma.faceTowards(me.x, me.z);
      ramu.faceTowards(hisAt.x, hisAt.z);
      const sh = new THREE.Vector3();
      sharma.headPosition(sh);
      d.shot({ pos: side(1.5, 1.6), look: sh.clone().setY(sh.y - 0.1), fov: 32 }, 0);
      await d.say('sharma', sharma.face, 'hamare_aadmi');
      d.shot({ pos: side(2.0, 1.45), look: mid().setY(1.15), fov: 38 }, 0);
      gift.visible = true;
      await d.tween(0.6, (k) => { giveW = ease(k); });
      ramu.gesture('offer');
      await d.wait(0.75);
      gift.visible = false;
      void combat.gun.useModel('beretta');
      combat.gun.choose('revolver');
      await d.tween(0.5, (k) => { giveW = 1 - k; });
      giveW = 0;
      await d.wait(0.4);
      d.shot({ pos: side(1.6, 1.6), look: me.clone().setY(1.45), fov: 32 }, 0);
      await d.say('vicky', ramu.face, 'shukriya');
      // his car in at the broken gate
      amby.visible = true;
      carOn(inLine, 0);
      d.shot({ pos: me.clone().addScaledVector(toStand, 1.5).addScaledVector(across, -2.2).setY(1.7), look: carStop.clone().setY(1.0), fov: 50 }, 0);
      await d.tween(7, (k) => carOn(inLine, 1 - (1 - k) * (1 - k)));
      sharma.faceTowards(carStop.x, carStop.z);
      d.shot({ pos: side(1.8, 1.6), look: sh.clone().setY(sh.y - 0.1), fov: 34 }, 0);
      await d.say('sharma', sharma.face, 'kal_milna');
      // in, and away
      amby.updateMatrixWorld(true);
      const dl = amby.localToWorld(new THREE.Vector3(1.3, 0, -0.4)), dr = amby.localToWorld(new THREE.Vector3(-1.3, 0, -0.4));
      const door = dl.distanceTo(sharma.position) < dr.distanceTo(sharma.position) ? dl : dr;
      sharma.walkTo(door.x, door.z, 0.9);
      d.shot({ pos: me.clone().addScaledVector(toStand, 1.2).addScaledVector(across, -1.0).setY(1.7), look: carStop.clone().setY(1.0), fov: 46 }, 0);
      await walked(sharma, 6);
      sharma.visible = false;
      await d.wait(0.5);
      ramu.faceTowards(gate.mid.x, gate.mid.z);
      d.shot({ pos: me.clone().addScaledVector(toStand, 2.5).addScaledVector(across, 3).setY(2.4), look: gate.mid.clone().lerp(carStop, 0.5).setY(1.0), fov: 52 }, 0);
      await d.tween(9, (k) => carOn(outLine, k * k));
      await d.wait(0.6);
    });
    giveW = 0;
    gift.visible = false;
    amby.visible = false;
    sharma.visible = false;
    await d.wait(0.15);
    d.frame.delete(holdGift);
    world.remove(gift);
    world.remove(amby);
    combat.gun.choose('revolver');
    sharma.floor = sFloor; leader.floor = lFloor; pa.floor = pFloor;
    hooks.step(12);
    await hooks.done('story.s2.done', true);
  }
}
