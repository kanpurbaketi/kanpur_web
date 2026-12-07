import * as THREE from 'three';
import { t } from '../../i18n';
import { gunInFist, MUZZLE, type Targets } from '../../player/gun';
import { Rider } from '../../player/rider';
import type { Ramu } from '../../player/ramu';
import { pressure } from '../../ui/pressure';
import { gltfLoader } from '../../world/gltf';
import { findBone } from '../../world/handProp';
import type { PalikaStadium } from '../../world/palikaStadium';
import type { Person } from '../../world/person';
import { cloneCar, loadPBR } from '../../world/vehicleModels';
import { Daakus } from '../daakus';
import { ClipGuard, gunAt, handsUp, headlock, Hostages } from '../hostages';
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
   the fight    eleven daakus at the stadium's cover (Daakus.placed, as in the venue): the roller, the goals, the hall's
                corners, the washroom, the pavilion's ends and the parked Eeco. They hunt him (Daakus.hunt): close in
                from cover to nearer cover, every third straight at him, and shoot from as far as 75 m. Then their leader: Vicky's bullet that
                kills him is followed in slow motion (the bullet cam)
   the PA       up on the stand's front walkway, Sharma ji's PA holds him in a headlock. He shoves him along it to the
                parapet and fires at his back: slow motion (SLOW), and Vicky has to hit that bullet with his own before
                it gets there. Sharma ji goes over the parapet and hangs from its edge (Vicky's hang clip, his hands kept
                on the ledge); the PA shoots at Vicky from the walkway, ducking behind the parapet by turns. HANG s to
                kill him, or Sharma ji's grip goes and he falls. Then Vicky goes up and pulls Sharma ji up over it
   the end      Sharma ji comes down to Vicky and gives him his own pistol (a Beretta); his white Ambassador comes in
                through the broken gate, he walks round Vicky to it, gets in and it leaves. Mission passed
 Test starts: 10 the chase (on foot by the bike), 11 inside the gate, 12 the PA, 13 the end.
*/

const GAP_MAX = 70, GAP_SECS = 4;
const HANG = 30;
const MEN = 11;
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
  /**
   * A car's line through `pts`, its points pushed clear of the walls and the metro's piers by its half width (but not at
   * the gate: its leaves go down as it gets there), and `avoid` (people) by a couple of metres
   */
  const clearLine = (ps: THREE.Vector3[], avoid: THREE.Vector3[] = []): THREE.CatmullRomCurve3 => {
    const c0 = new THREE.CatmullRomCurve3(ps, false, 'centripetal');
    const n = Math.max(2, Math.ceil(c0.getLength() / 1.5)), out: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const q = c0.getPointAt(i / n);
      if (i > 0 && i < n) {
        for (const a of avoid) { const dx = q.x - a.x, dz = q.z - a.z, l = Math.hypot(dx, dz); if (l < 2.6 && l > 1e-3) { q.x = a.x + dx / l * 2.6; q.z = a.z + dz / l * 2.6; } }
        if (q.distanceTo(gate.mid) > 4.5) for (let k = 0; k < 3; k++) [q.x, q.z] = walls.resolve(q.x, q.z, 1.15, 0);
      }
      out.push(q);
    }
    // smoothed a little (a push out of a post leaves a kink)
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < out.length - 1; i++) {
      const m = out[i - 1].clone().add(out[i + 1]).multiplyScalar(0.5), q = out[i].clone().lerp(m, 0.5);
      const [x, z] = q.distanceTo(gate.mid) > 4.5 ? walls.resolve(q.x, q.z, 1.15, 0) : [q.x, q.z];
      out[i].set(x, 0, z);
    }
    return new THREE.CatmullRomCurve3(out, false, 'centripetal');
  };
  const line = clearLine(pts);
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
  // the Eeco where it stopped, by the stand: solid (its body stops bullets), and places to crouch behind it
  let eecoRing: [number, number][] | null = null;
  const eecoCover: [number, number][] = [];
  const parkEeco = () => {
    if (eecoRing) return;
    putOmni(total);
    const c = _p.clone(), f = _t.clone().setY(0).normalize(), sd = new THREE.Vector3(-f.z, 0, f.x);
    const at = (a: number, b: number): [number, number] => [c.x + f.x * a + sd.x * b, c.z + f.z * a + sd.z * b];
    eecoRing = [at(-1.9, -0.85), at(1.9, -0.85), at(1.9, 0.85), at(-1.9, 0.85)];
    walls.addWall(eecoRing, 1.9, true, 0);
    eecoCover.push(at(0, 1.9), at(0, -1.9), at(-2.9, 0.4));
  };
  /** the pulsar he chased on (null: none, or he is past the chase) */
  let storyBike: StoryBike | null = null;
  const toInside = (riding = false) => {
    parkEeco();
    gateDown();
    g.seat(false);
    offStage();
    if (!riding) ramu.standUp(inside.x, inside.z, 0);
    look(stadium.middle.x, stadium.middle.z);
    combat.gun.choose('revolver');
  };

  // ==== the chase (beats 33-35)
  if (start <= 10) {
    const kerbH = g.heading, kf = v3(Math.sin(kerbH), Math.cos(kerbH));
    const bikeAt = g.parked.clone().addScaledVector(kf, -11.5);
    const bike: StoryBike | null = hooks.bike?.(bikeAt.x, bikeAt.z, kerbH) ?? null;
    storyBike = bike;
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
    // still on the bike (if he came on it): it stops back down the lane out of the shots, then in at the broken gate
    const riding = !!bike?.on;
    await d.scene(async () => {
      if (riding) bike!.put(outside.x - ld.x * 6, outside.z - ld.z * 6, Math.atan2(ld.x, ld.z));
      else ramu.standUp(outside.x - ld.x * 6, outside.z - ld.z * 6, 0);       // (out of the shots till he comes up to the gate)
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
      if (riding && bike!.on) bike!.put(inside.x, inside.z, Math.atan2(stadium.middle.x - inside.x, stadium.middle.z - inside.z));
      else {
        ramu.standUp(inside.x, inside.z, 0);
        ramu.faceTowards(stadium.middle.x, stadium.middle.z);
      }
      await d.wait(0.1);
      d.shot(d.front(ramu, { dist: 2.4, side: 0.7, drop: 0.1, fov: 44 }), 0);
      await d.say('vicky', ramu.face, 'palika');
    });
    const onIt = !!bike?.on;
    if (bike && !onIt) bike.off(gate.mid.x - gate.inward.x * 4 + ld.x * 4, gate.mid.z - gate.inward.z * 4 + ld.z * 4, bikeH);
    toInside(onIt);
    hooks.step(9);
  } else {
    toInside();
  }

  // ==== the fight (beats 36-37): eleven daakus at the cover, then their leader
  const heading = (x: number, z: number) => Math.atan2(x - inside.x, z - inside.z);   // (a daaku's heading: he looks along -sin, -cos of it)
  // (in the ground: behind the roller, the goals, the pavilion's and the hall's sides, the washroom, the floodlights'
  // bases, the Eeco; spread out, one behind the Eeco first)
  const coverPick = (): [number, number][] => {
    const near: [number, number][] = [...eecoCover, ...stadium.fightCover].filter(([x, z]) => { const r = Math.hypot(x - inside.x, z - inside.z); return r > 25 && r < 90; });
    const pick: [number, number][] = [near[0]];
    while (pick.length < MEN && pick.length < near.length) {
      let best = near[0], bd = -1;
      for (const q of near) { const m = Math.min(...pick.map((p) => Math.hypot(p[0] - q[0], p[1] - q[1]))); if (m > bd) { bd = m; best = q; } }
      pick.push(best);
    }
    // (more men than places: the rest out on the open ground, beyond the oval's middle)
    for (let k = 0; pick.length < MEN; k++) {
      const a = k * 2.4, m = stadium.middle;
      pick.push([m.x + Math.sin(a) * 14, m.z + Math.cos(a) * 14]);
    }
    return pick;
  };
  const gangOf = async (places: { x: number; z: number; heading: number; leader?: boolean }[]) => {
    const gg = await Daakus.placed(walls, ramu, places);
    // out to kill him: they know where he is, close in from cover (a few straight at him), shoot from far off
    gg.hunt = true; gg.sightRange = 110; gg.shootRange = 75;
    // (the way round the hall to the gate: off its corners, and the forecourt's drive, as the Eeco came)
    const ways = [inside.clone(), ...stadium.drive.map((p) => p.clone()), ...stadium.ways];
    gg.route = routeBy(ways);
    gg.cover = [...stadium.cover, ...eecoCover].map(([x, z]) => [x, z] as [number, number]);
    world.add(gg.group);
    combat.gun.addTargets(gg);
    gg.onShot = (muzzle, end, loud, flesh, streak) => combat.gun.shotFx(muzzle, end, loud, flesh, streak);
    gg.onHurt = (dmg) => combat.shotBy(dmg);
    return gg;
  };
  /**
   * The way to a place round what is in the way: the shortest over `ways` (points seen from one another are joined),
   * from the first of them in sight. Null: in sight already (straight there)
   */
  const open = (a: THREE.Vector3, b: THREE.Vector3) => walls.fireLine(a.x, 1.0, a.z, b.x, 1.0, b.z) >= 0.98;
  function routeBy(ways: THREE.Vector3[]): (from: THREE.Vector3, to: THREE.Vector3) => THREE.Vector3 | null {
    const n = ways.length, link: number[][] = ways.map(() => []);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (open(ways[i], ways[j])) { link[i].push(j); link[j].push(i); }
    // (to the place: each way point's distance there, kept a little while: the place is Vicky, who moves)
    let cache = { x: NaN, z: NaN, t: 0, dist: [] as number[] };
    const toward = (to: THREE.Vector3): number[] => {
      const now = performance.now();
      if (Math.hypot(cache.x - to.x, cache.z - to.z) < 1.5 && now - cache.t < 250) return cache.dist;
      const dist = ways.map((w) => (open(w, to) ? w.distanceTo(to) : Infinity)), done = new Array(n).fill(false);
      for (;;) {
        let k = -1;
        for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (k < 0 || dist[i] < dist[k])) k = i;
        if (k < 0) break;
        done[k] = true;
        for (const j of link[k]) dist[j] = Math.min(dist[j], dist[k] + ways[k].distanceTo(ways[j]));
      }
      cache = { x: to.x, z: to.z, t: now, dist };
      return dist;
    };
    return (from, to) => {
      if (open(from, to)) return null;
      const dist = toward(to);
      let best: THREE.Vector3 | null = null, bc = Infinity;
      ways.forEach((w, i) => {
        const c = Math.hypot(from.x - w.x, from.z - w.z) + dist[i];
        if (c < bc && Math.hypot(from.x - w.x, from.z - w.z) > 0.8 && open(from, w)) { bc = c; best = w; }
      });
      return best;
    };
  }
  const drop = (gg: Daakus) => { world.remove(gg.group); combat.gun.removeTargets(gg); };
  const again = async () => {
    await d.until(() => !hooks.knockedOut?.());
    await d.wait(1.0);
    combat.heal();
    if (storyBike?.on) storyBike.off();
    ramu.standUp(inside.x, inside.z, 0);
    look(stadium.middle.x, stadium.middle.z);
    combat.gun.choose('revolver');
  };

  if (start <= 11) {
    const spots = coverPick();
    let gangOn = true;
    // the eleven
    for (;;) {
      const men = await gangOf(spots.map(([x, z], i) => ({ x, z, heading: heading(x, z), rush: i % 3 === 2 })));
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
      if (dev) Object.assign(dev, { boss, combat });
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
      // the shot that puts him down: followed in slow motion (the bullet cam)
      combat.gun.onHitting = (crowd, i, muzzle, end, land, head) => crowd === boss && boss.isLeader(i) && boss.wouldDie(i, head) && combat.bulletCam.start(muzzle, end, land);
      let failed = false;
      await d.mission(8, 'm.s2.stadium', [{ at: () => boss.leaderAt, hint: 'm.s2.stadium.h2', done: () => boss.left === 0 || (failed = !!hooks.knockedOut?.()) }]);
      await d.until(() => !combat.bulletCam.active);
      combat.gun.onHitting = null;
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

  // ==== the PA (beats 38-39): on the stand's front walkway, Sharma ji in his headlock. He shoves Sharma ji along it and
  // fires at him: slow motion, and Vicky has to hit that bullet with one of his own (DUEL s to do it). Sharma ji, off
  // his feet, goes over the parapet and hangs from its edge; the PA shoots at Vicky from the walkway, down behind the
  // parapet by turns: HANG s to put him down before Sharma ji's grip goes
  const paGun = (await gltfLoader().loadAsync('models/revolver.glb')).scene;
  paGun.traverse((o) => { o.castShadow = true; });
  paGun.visible = false;
  world.add(paGun);
  // Sharma ji's hang: the clip Vicky hangs by (his rig's), on Sharma ji's skeleton (the same bones by name)
  const hangClip = await gltfLoader().loadAsync('models/ramu_adult_rig.glb').then((x) => x.animations.find((a) => a.name === 'hang_idle') ?? null).catch(() => null);
  if (hangClip) sharma.actor.borrow('hang_idle', hangClip);
  const PA_S = 1.5, SHOVE = 3.4;
  const out = stadium.standOut, along = stadium.standAlong;
  const held = stadium.standAt(PA_S, 0);
  const grip = stadium.ledge(PA_S + SHOVE);
  /** where the shove leaves him: against the parapet, along from the PA */
  const shoved = grip.clone().addScaledVector(out, -0.45).setY(held.y);
  const meAt = stadium.standFront(PA_S + SHOVE / 2, 12);
  const UPV = new THREE.Vector3(0, 1, 0);
  let paLock = false, paDown = false;
  let aimAt: THREE.Vector3 | null = null;                    // (the PA's revolver on it: Sharma ji's back, Vicky)
  d.frame.add(() => {
    if (paLock && pa.visible && sharma.visible) headlock(pa, sharma, paGun, world, 0, 0.3);
    else if (aimAt && pa.visible && paGun.visible) { aimFace(aimAt); gunAt(pa, paGun, world, aimAt); }
  });
  // the shooting clip turns him side-on to his arm: turned so the arm (shoulder to hand) is on the mark
  const paHand = findBone(pa.actor.root, 'RightHand'), paArm = findBone(pa.actor.root, 'RightArm');
  const _ha = new THREE.Vector3(), _sa = new THREE.Vector3();
  function aimFace(at: THREE.Vector3): void {
    pa.faceTowards(at.x, at.z);
    if (pa.pose !== 'shotting_pistol' || !paHand || !paArm) return;
    const root = pa.actor.root;
    root.updateMatrixWorld(true);
    root.worldToLocal(paHand.getWorldPosition(_ha));
    root.worldToLocal(paArm.getWorldPosition(_sa));
    pa.facing -= Math.atan2(-(_ha.x - _sa.x), -(_ha.z - _sa.z));       // (a facing r looks along -sin r, -cos r: local -z)
  }
  // hanging from the ledge: his hands kept on it (the body moved under them, each frame, after his clip)
  const hang = { on: false, drop: 0 };
  const lh = findBone(sharma.actor.root, 'LeftHand'), rh = findBone(sharma.actor.root, 'RightHand');
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  d.frame.add(() => {
    if (!hang.on || !sharma.visible) return;
    sharma.facing = Math.atan2(out.x, out.z);                // (to the wall)
    if (!hangClip) handsUp(sharma, 1);
    sharma.actor.root.updateMatrixWorld(true);
    if (!lh || !rh) return;
    lh.getWorldPosition(_a); rh.getWorldPosition(_b);
    const m = _a.add(_b).multiplyScalar(0.5);
    const want = grip.clone().addScaledVector(out, 0.06).addScaledVector(UPV, -hang.drop);
    sharma.position.add(want.sub(m));
  });
  const hangOn = () => {
    sharma.floor = null;
    sharma.place(grip.x + out.x * 0.3, grip.z + out.z * 0.3);
    sharma.position.y = grip.y - 2.1;
    sharma.hold(hangClip ? 'hang_idle' : 'idle');
    hang.on = true; hang.drop = 0;
  };
  /** the PA's arm out with his revolver: the shooting clip held where the arm is level (it raises, fires and lowers) */
  const aimPose = () => { pa.hold('shotting_pistol', 0, 0.2); pa.actor.holdAt('shotting_pistol', 0.9); };
  const vickyChest = () => new THREE.Vector3(ramu.position.x, ramu.position.y + 1.3, ramu.position.z);

  /** the PA's bullet at Sharma ji: drawn bigger than life and glowing (it is seen from the ground), its streak behind */
  const glow = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const gg = c.getContext('2d')!, gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,248,220,1)'); gr.addColorStop(0.3, 'rgba(255,200,110,0.7)'); gr.addColorStop(1, 'rgba(255,160,60,0)');
    gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const pb = new THREE.Group();
  const brass = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 14).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d4aa4f', metalness: 0.85, roughness: 0.3, emissive: '#3a2808' }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffd28a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.onBeforeRender = (_r, _s, cam) => { halo.scale.setScalar(Math.max(0.12, cam.position.distanceTo(pb.position) * 0.03)); };
  const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.02, 1.2, 8, 1, true).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  streak.position.z = -0.65;
  pb.add(brass, halo, streak);
  pb.visible = false;
  world.add(pb);
  const flight = { on: false, k: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), met: false, reached: false };
  const SLOW = 0.2, DUEL = 6.5;
  const bulletAt = (k: number) => flight.from.clone().lerp(flight.to, k);
  d.frame.add((dt) => {
    if (!flight.on) return;
    const real = d.timeScale > 0 ? dt / d.timeScale : dt;
    flight.k = Math.min(1, flight.k + real / DUEL);
    const p = bulletAt(flight.k);
    pb.position.copy(world.worldToLocal(p.clone()));
    pb.lookAt(world.localToWorld(pb.position.clone()).add(flight.to.clone().sub(flight.from)));
    if (flight.k >= 1) { flight.on = false; flight.reached = true; pb.visible = false; }
  });
  const bulletT: Targets = {
    hard: true,
    shoot(o, dir, max) {
      if (!flight.on) return null;
      const p = bulletAt(flight.k), tc = p.clone().sub(o).dot(dir);
      if (tc < 0 || tc > max) return null;
      return o.clone().addScaledVector(dir, tc).distanceTo(p) < 0.35 ? { i: 0, t: tc, head: false } : null;
    },
    shot() { flight.met = true; flight.on = false; pb.visible = false; return 'dead'; },
    chestOf(_i, o) { return o.copy(bulletAt(flight.k)); },
    scare() {},
  };
  const fireAtSharma = () => {
    if (flight.on || flight.met || flight.reached) return;
    paGun.updateMatrixWorld(true);
    const muzzle = paGun.getWorldPosition(new THREE.Vector3());
    paGun.localToWorld(muzzle.copy(MUZZLE));
    flight.from.copy(muzzle);
    sharma.headPosition(flight.to);
    flight.to.y -= 0.45;
    flight.to.addScaledVector(along, -0.12);
    flight.k = 0; flight.on = true; pb.visible = true;
    combat.gun.shotFx(muzzle, muzzle, 1, true, false);
    d.timeScale = SLOW;
  };

  // the PA as a target: his head beside Sharma ji's (the headlock's side step), his body behind
  let paHits = 0;
  const _h = new THREE.Vector3(), _c = new THREE.Vector3();
  const paT: Targets = {
    shoot(o, dir, max) {
      if (paDown || !pa.visible || !pa.headPosition(_h)) return null;
      const tc = _c.copy(_h).sub(o).dot(dir);
      if (tc > 0 && tc < max && _c.copy(o).addScaledVector(dir, tc).distanceTo(_h) < 0.14) return { i: 0, t: tc, head: true };
      const P = pa.position, h2 = dir.x * dir.x + dir.z * dir.z;
      if (h2 < 1e-6) return null;
      const tb = ((P.x - o.x) * dir.x + (P.z - o.z) * dir.z) / h2;
      if (tb < 0 || tb > max) return null;
      const mx = P.x - o.x - dir.x * tb, mz = P.z - o.z - dir.z * tb, y = o.y + dir.y * tb - P.y;
      return mx * mx + mz * mz < 0.05 && y > 0.1 && y < _h.y - P.y - 0.1 ? { i: 0, t: tb, head: false } : null;
    },
    shot(_i, _dir, head) {
      paHits++;
      if (!head && paHits < 2) { pa.gesture('hit2', `paHit${paHits}`, 0.6); fightS.t = Math.max(fightS.t, 0.4); return 'hurt'; }
      paDown = true;
      return 'dead';
    },
    chestOf(_i, o) { return o.copy(pa.position).setY(pa.position.y + 1.3); },
    scare() {},
  };
  if (dev) Object.assign(dev, { paT, bulletT, flight, hang, pa });
  const sharmaT = new Hostages([sharma]);
  let sharmaShot = false;
  sharmaT.onShot = () => { sharmaShot = true; };

  // the PA's fight from the walkway: up to shoot (two or three), down behind the parapet, a step along, up again
  const fightS = { on: false, phase: 'up' as 'up' | 'down' | 'move', t: 1.0, shots: 0 };
  const paFire = () => {
    paGun.updateMatrixWorld(true);
    const muzzle = paGun.localToWorld(MUZZLE.clone()), chest = vickyChest();
    let p = 0.36;
    if (ramu.speed > 3) p *= 0.5;
    const hit = Math.random() < p;
    let end = chest;
    if (!hit) {
      const dir = chest.clone().sub(muzzle).normalize(), side = new THREE.Vector3().crossVectors(dir, UPV).normalize();
      const off = chest.clone().addScaledVector(side, (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.8)).addScaledVector(UPV, (Math.random() - 0.4) * 0.8);
      const far = muzzle.clone().addScaledVector(off.sub(muzzle).normalize(), muzzle.distanceTo(chest) + 25);
      end = muzzle.clone().lerp(far, Math.min(1, walls.fireLine(muzzle.x, muzzle.y, muzzle.z, far.x, far.y, far.z)));
    }
    combat.gun.shotFx(muzzle, end, 0.85, hit);
    if (hit) combat.shotBy(8 + Math.round(Math.random() * 4));
  };
  d.frame.add((dt) => {
    if (!fightS.on || paDown) return;
    if (fightS.phase !== 'up') pa.faceTowards(ramu.position.x, ramu.position.z);
    fightS.t -= dt;
    if (fightS.phase === 'up') {
      aimAt = vickyChest();
      if (pa.pose !== 'shotting_pistol') aimPose();
      if (fightS.t <= 0) {
        paFire();
        fightS.shots++;
        fightS.t = 0.9 + Math.random() * 0.7;
        if (fightS.shots >= 2 + Math.round(Math.random())) { fightS.phase = 'down'; fightS.t = 1.3 + Math.random() * 1.2; fightS.shots = 0; pa.hold('crouch'); }
      }
    } else if (fightS.phase === 'down') {
      aimAt = pa.position.clone().addScaledVector(out, 3).setY(pa.position.y + 0.4);
      if (fightS.t <= 0) {
        const s = PA_S - 2.5 + Math.random() * 3.5, to = stadium.standAt(s, 0);
        pa.walkTo(to.x, to.z, 1.6);
        fightS.phase = 'move';
      }
    } else if (!pa.walking) { fightS.phase = 'up'; fightS.t = 0.6; }
  });

  /** the start of it all: the headlock on the walkway, Vicky below in front, his revolver out */
  const toPA = () => {
    if (storyBike?.on) storyBike.off();
    offStage();
    hang.on = false; flight.on = false; flight.met = false; flight.reached = false; pb.visible = false;
    fightS.on = false; aimAt = null; d.timeScale = 1;
    sharma.floor = floor; pa.floor = floor;
    sharma.place(held.x, held.z); sharma.position.y = held.y; sharma.visible = true; sharma.idle(); sharma.pose = null;
    sharma.faceTowards(meAt.x, meAt.z);
    world.add(pa.actor.root);
    pa.visible = true; pa.idle(); pa.pose = null; pa.driven = null;
    pa.place(held.x, held.z); pa.position.y = held.y;
    paGun.visible = true;
    paLock = true; paDown = false; paHits = 0; sharmaShot = false;
    ramu.standUp(meAt.x, meAt.z, 0);
    ramu.faceTowards(held.x, held.z);
    combat.gun.choose('revolver');
  };
  /** after the bullet: Sharma ji hanging from the ledge, the PA on the walkway with his revolver, Vicky below */
  const toHang = () => {
    toPA();
    paLock = false;
    hangOn();
    const p0 = stadium.standAt(PA_S - 0.5, 0);
    pa.place(p0.x, p0.z); pa.position.y = p0.y; pa.idle();
    pa.faceTowards(meAt.x, meAt.z);
    fightS.phase = 'up'; fightS.t = 1.2; fightS.shots = 0;
  };
  const mid = shoved.clone().lerp(held, 0.5);

  if (start <= 12) {
    // ---- the shove and the bullet
    for (let tries = 0; ; tries++) {
      toPA();
      await d.scene(async () => {
        ramu.lowerGun();
        if (tries === 0) {
          const sh = new THREE.Vector3(); sharma.headPosition(sh);
          d.shot({ pos: meAt.clone().setY(1.7).lerp(sh, 0.15), look: sh.clone().setY(sh.y - 0.2), fov: 30 }, 0);
          await d.wait(1.0);
          const toMe = new THREE.Vector3(meAt.x - held.x, 0, meAt.z - held.z).normalize();
          const close = sh.clone().addScaledVector(toMe, 3.0).addScaledVector(new THREE.Vector3(toMe.z, 0, -toMe.x), -1.0);
          d.shot({ pos: close.setY(sh.y + 0.1), look: sh.clone().setY(sh.y - 0.05), fov: 30 }, 0);
          await d.say('pa_live', pa.face, 'pa_kursi');
          await d.say('sharma', sharma.face, 'sharma_tum');
        }
        // the shove: along the walkway, Sharma ji stumbling to the parapet
        d.shot({ pos: mid.clone().addScaledVector(out, 6).setY(held.y + 1.2), look: mid.clone().setY(held.y + 1.1), fov: 44 }, 0);
        await d.say('pa_live', pa.face, 'pa_dhakka');
        paLock = false;
        pa.gesture('shove', 'paShove', 0.9);
        sharma.gesture('hit2', 'shoved', 1.2);
        const from = sharma.position.clone();
        await d.tween(0.8, (k) => { const e = ease(k); sharma.position.set(from.x + (shoved.x - from.x) * e, held.y, from.z + (shoved.z - from.z) * e); });
        sharma.faceTowards(meAt.x, meAt.z);
        // up with the revolver, at his back
        pa.faceTowards(shoved.x, shoved.z);
        aimPose();
        aimAt = shoved.clone().setY(held.y + 1.3);
        await d.wait(0.8);
        fireAtSharma();
        // the bullet, slowed, from beside its way
        const bw = flight.from.clone().lerp(flight.to, 0.3), ahead = flight.from.clone().lerp(flight.to, 0.62);
        d.shot({ pos: bw.clone().addScaledVector(out, 1.6).addScaledVector(along, -0.9).setY(bw.y + 0.2), look: ahead, fov: 50 }, 0);
        await d.wait(1.4 * SLOW);
      });
      paLock = false;
      if (!flight.on && !flight.met && !flight.reached) {
        // (skipped before he fired)
        sharma.place(shoved.x, shoved.z); sharma.position.y = held.y; sharma.faceTowards(meAt.x, meAt.z);
        aimPose(); pa.faceTowards(shoved.x, shoved.z);
        aimAt = shoved.clone().setY(held.y + 1.3);
        pa.actor.update(0.5);
        fireAtSharma();
      }
      flight.k = Math.max(flight.k, 0.22);
      d.timeScale = SLOW;
      look(mid.x, mid.z, 0.2);
      combat.gun.addTargets(bulletT);
      combat.gun.addTargets(sharmaT);
      sharmaShot = false;
      const bar = () => pressure(t('m.s2.bullet'), Math.max(0, 1 - flight.k));
      d.frame.add(bar);
      await d.mission(9, 'm.s2.bullet', [{ at: [mid.x, mid.z], hint: 'm.s2.bullet.h1', done: () => flight.met || flight.reached || sharmaShot || !!hooks.knockedOut?.() }]);
      d.frame.delete(bar);
      pressure(null, 0);
      combat.gun.removeTargets(bulletT);
      combat.gun.removeTargets(sharmaT);
      d.timeScale = 1;
      if (flight.met && !sharmaShot) break;
      flight.on = false; pb.visible = false;
      void playSfx('flesh', 0.9);
      sharma.gesture('fall', 'sharmaShot', 1e6);
      hooks.note(sharmaShot ? 'fail.s2.sharma' : 'fail.s2.bullet');
      await d.wait(1.6);
      await d.until(() => !hooks.knockedOut?.());
      combat.heal();
    }
    // ---- over the parapet, and the PA's fight
    let first = true;
    for (;;) {
      if (first) {
        await d.scene(async () => {
          // off balance from the shove, over the parapet: he catches its edge
          ramu.lowerGun();
          d.shot({ pos: grip.clone().addScaledVector(out, 7).addScaledVector(along, -2).setY(1.6), look: grip.clone().setY(grip.y - 0.8), fov: 40 }, 0);
          const from = sharma.position.clone(), over = grip.clone().addScaledVector(out, 0.5);
          sharma.gesture('hit2', 'over', 1.0);
          await d.tween(0.5, (k) => { sharma.position.set(from.x + (over.x - from.x) * k, held.y + Math.sin(Math.PI * k) * 0.4 - k * k * 1.2, from.z + (over.z - from.z) * k); });
          hangOn();
          hang.drop = 0.35;
          await d.tween(0.35, (k) => { hang.drop = 0.35 * (1 - k); });
          await d.wait(0.5);
          d.shot({ pos: grip.clone().addScaledVector(out, 3.2).addScaledVector(along, 1.2).setY(grip.y - 0.6), look: grip.clone().setY(grip.y - 0.4), fov: 38 }, 0);
          await d.say('sharma', sharma.face, 'sharma_bachao');
          const pp = pa.position.clone();
          d.shot({ pos: pp.clone().addScaledVector(out, 4).setY(pp.y + 1.4), look: pp.clone().setY(pp.y + 1.4), fov: 40 }, 0);
          pa.faceTowards(meAt.x, meAt.z);
          aimPose();
          aimAt = vickyChest();
          await d.say('pa_live', pa.face, 'pa_ab_tu');
        });
        first = false;
        if (!hang.on) { hangOn(); }
        fightS.phase = 'up'; fightS.t = 1.0; fightS.shots = 0;
      } else toHang();
      look(mid.x, mid.z, 0.2);
      combat.gun.addTargets(paT);
      combat.gun.addTargets(sharmaT);
      fightS.on = true;
      let left = HANG, failed: string | null = null;
      const clock = (dt: number) => {
        left -= dt;
        pressure(t('cc.secs', { n: Math.max(0, Math.ceil(left)) }), Math.max(0, left / HANG));
      };
      d.frame.add(clock);
      await d.mission(9, 'm.s2.pa', [{
        at: [mid.x, mid.z], hint: 'm.s2.pa.h2',
        done: () => paDown || !!(failed = sharmaShot ? 'fail.s2.sharma' : left <= 0 ? 'fail.s2.fell' : hooks.knockedOut?.() ? 'fail.s2.gunned' : null),
      }]);
      d.frame.delete(clock);
      pressure(null, 0);
      fightS.on = false;
      combat.gun.removeTargets(paT);
      combat.gun.removeTargets(sharmaT);
      if (!failed) break;
      if (failed === 'fail.s2.fell' || failed === 'fail.s2.sharma') {
        // his grip goes: down to the ground below
        hang.on = false;
        sharma.gesture('fall', 'sharmaFell', 1e6);
        const y0 = sharma.position.y;
        void d.tween(0.7, (k) => { sharma.position.y = y0 * (1 - k * k); sharma.position.addScaledVector(out, 0.01); });
      }
      hooks.note(failed);
      await d.wait(1.8);
      await d.until(() => !hooks.knockedOut?.());
      combat.heal();
    }
    // he goes down
    pa.gesture('fall', 'paDead', 1e6);
    aimAt = null;
    paGun.visible = false;
    void playSfx('thud', 0.4);
    await d.wait(1.0);
    hooks.step(11);
    // ---- Vicky up the stand, Sharma ji pulled up over the parapet
    await d.scene(async () => {
      ramu.lowerGun();
      combat.gun.choose('fists');
      const v = grip.clone().addScaledVector(out, -0.5).addScaledVector(along, -0.35);
      ramu.standUp(v.x, v.z, held.y);
      ramu.faceTowards(grip.x + out.x * 3, grip.z + out.z * 3);
      d.shot({ pos: grip.clone().addScaledVector(out, 4.5).addScaledVector(along, 2.2).setY(grip.y + 0.4), look: grip.clone().setY(grip.y - 0.2), fov: 44 }, 0);
      await d.say('vicky', ramu.face, 'haath_do');
      // he bends over the parapet and pulls: Sharma ji straight up outside it, over the railing, down onto the walkway
      d.shot({ pos: grip.clone().addScaledVector(out, 5.5).addScaledVector(along, -2.5).setY(grip.y + 0.2), look: grip.clone().setY(grip.y + 0.1), fov: 42 }, 0);
      ramu.gesture('pick_up', 1);
      await d.wait(0.45);
      hang.on = false;
      const from = sharma.position.clone();
      const clearY = held.y + 1.05, outside = from.clone().addScaledVector(out, 0.2).setY(clearY);
      const inside = grip.clone().addScaledVector(out, -0.35).addScaledVector(along, 0.6);
      await d.tween(1.0, (k) => { const e = ease(k); sharma.position.copy(from).lerp(outside, e).setY(from.y + (clearY - from.y) * e); });
      sharma.idle();
      await d.tween(0.5, (k) => { const e = ease(k); sharma.position.set(outside.x + (inside.x - outside.x) * e, clearY, outside.z + (inside.z - outside.z) * e); });
      await d.tween(0.3, (k) => { sharma.position.set(inside.x, clearY + (held.y - clearY) * k * k, inside.z); });
      sharma.position.y = held.y;
      sharma.floor = floor;
      sharma.faceTowards(v.x, v.z);
      await d.wait(1.0);
    });
    hooks.step(11);
  } else {
    // the test start at the end: the PA down on the walkway, Sharma ji up again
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
    const inLine = clearLine([
      gate.mid.clone().addScaledVector(gate.inward, -7).addScaledVector(ld, -14),
      gate.mid.clone().addScaledVector(gate.inward, -2),
      ...drive.map((p) => p.clone()),
      carStop.clone().addScaledVector(fromGate, -8),
      carStop.clone(),
    ], [me]);
    const outLine = clearLine([
      carStop.clone(),
      carStop.clone().addScaledVector(fromGate, 8).addScaledVector(across, 3),
      carStop.clone().addScaledVector(across, 12),
      ...drive.slice(1).reverse().map((p) => p.clone()),
      gate.mid.clone(),
      gate.mid.clone().addScaledVector(gate.inward, -6).addScaledVector(ld, -4),
      gate.mid.clone().addScaledVector(gate.inward, -9.9).addScaledVector(ld, -40),
    ], [me]);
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
      // round Vicky on the door's side, not through him
      const sd = door.clone().sub(me).dot(across) < 0 ? -1 : 1;
      const by1 = hisAt.clone().addScaledVector(across, sd * 1.7), by2 = me.clone().addScaledVector(across, sd * 1.7).addScaledVector(toStand, -1.2);
      d.shot({ pos: me.clone().addScaledVector(toStand, 1.2).addScaledVector(across, -sd * 1.6).setY(1.7), look: carStop.clone().setY(1.0), fov: 46 }, 0);
      sharma.walkTo(by1.x, by1.z, 0.9);
      await walked(sharma, 3);
      sharma.walkTo(by2.x, by2.z, 0.9);
      await walked(sharma, 3);
      sharma.walkTo(door.x, door.z, 0.9);
      await walked(sharma, 5);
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
