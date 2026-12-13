import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import { pressure } from '../../ui/pressure';
import { makeActors, type Actor } from '../../world/actors';
import type { BsPark } from '../../world/bsPark';
import { STAGE_F0, STAGE_H, STEPS_F } from '../../world/bsPark';
import { addFigures, ONLOOKER, type Spot } from '../../world/figures';
import { Person } from '../../world/person';
import { cloneCar, loadPBR } from '../../world/vehicleModels';
import { seatingRoute } from '../seating';
import { Escort, Fans, type JumpPoint, type Vip } from '../crowdControl';
import type { Director } from './director';
import { playSfx } from './sfx';
import { stage2d } from './stage2d';
import type { StoryHooks } from './stage1';

/*
 Stage 2, part 2, beats 18-20 (plans/12-stage2-part2.md): the guests.
   the crowd   the chairs filled, the poor crowd standing between the barrier and the inner kanat, and either side of
               the corridor between the two kanats (still figures)
   Bips        a white SUV pulls up at the kerb outside the arch; she gets out with two bodyguards. Mission: escort her
               in, along the barrier's inside to the steps at the stage's right, shoving the fans off her
               (src/game/crowdControl.ts). Up the steps; she waits at the back of the stage
   Sharma ji   his black Ambassador with the red light, Bahubali and two guards: up the aisle to his sofa, the same again
   keep clear  fans keep coming at both of them (the foot of the stage, the sofas) for 45 s
 The fans (the user's map): the poor crowd by the gate, either side of the corridor and at the barrier's front by its
 gap, climbs the steel barrier at the VIPs. Lallan's shove while one is on it throws him back over.
 The fans' pressure bar full: failed, and that part starts again. Test start 5: at the gate, the guests on their way.
*/

/** Sharma ji's hips on the sofa's cushion: the sitting clip is made for a chair's lower seat */
const SOFA_UP = 0.08;

/** the venue's frame: x across (to the left going in), f in from the gate */
type L = (x: number, f: number, y?: number) => THREE.Vector3;

export async function stage2c(d: Director, ramu: Ramu, park: BsPark, world: THREE.Object3D, hooks: StoryHooks, pa: Person, audience: Audience, from: number): Promise<void> {
  const L: L = (x, f, y = 0) => park.at(f, x, y);
  const stageY = STAGE_H + 0.03;

  // the cast: Bips and her two, Sharma ji, Bahubali and his two, and the fans
  const [[bipsA], bg, [sharmaA], [bahubaliA], guards, fanBoys, fanUncles, fanGirls] = await Promise.all([
    makeActors('bips', 1),
    makeActors('security', 2, false),
    makeActors('politician', 1),
    makeActors('bahubali', 1),
    makeActors('security', 2, false),
    makeActors('boy', 4, true),
    makeActors('uncle', 3, true),
    makeActors('girl', 2, true),
  ]);
  const P = (a: Actor) => { const p = new Person(a, 0, 0, 0, 0); p.visible = false; world.add(a.root); return p; };
  const bips = P(bipsA), sharma = P(sharmaA);
  const bipsGuards = bg.map(P), bahubali = P(bahubaliA), sharmaGuards = guards.map(P);
  bips.talkClip = null;
  const people = [bips, sharma, ...bipsGuards, bahubali, ...sharmaGuards];
  d.frame.add((dt) => { for (const p of people) if (p.visible) p.update(dt); });

  const fans = new Fans([...fanBoys, ...fanUncles, ...fanGirls].sort(() => Math.random() - 0.5), world, ramu);
  fans.points = fanPoints(L);
  {
    // past the fences: in or out of the barrier's gap, never through a barrier
    const O = L(0, 0), F = L(0, 1).sub(O), X = L(1, 0).sub(O);
    const fOf = (p: THREE.Vector3) => (p.x - O.x) * F.x + (p.z - O.z) * F.z, xOf = (p: THREE.Vector3) => (p.x - O.x) * X.x + (p.z - O.z) * X.z;
    const inner = L(0, 13.1), outer = L(0, 11.9);
    const seats = seatingRoute(park);
    fans.route = (p, to, alt) => {
      const a = fOf(p), b = fOf(to), x = Math.abs(xOf(p));
      if (a < 12.5 && b > 12.5) return a < 11.7 || x > 0.9 ? outer : inner;      // up the corridor, then through
      if (a > 12.5 && b < 12.5) {
        if (a > 13.3) return seats(p, inner) ?? inner;                         // (out of the chairs by the aisle first)
        return x > 0.9 ? inner : outer;                                         // to the gap, then out
      }
      return a > 12.5 ? seats(p, to, alt) : null;                                    // inside: round the chairs, not through them
    };
    fans.solid = hooks.solid?.() ?? null;
    fans.bodies = () => people;
    fans.exit = L(0, -0.8);                                                         // given up: out by the arch
  }
  fans.onShove = () => void playSfx('thud', 0.55);
  let fansOn = false;
  d.frame.add((dt) => { if (fansOn) fans.update(dt); });
  if (import.meta.env.DEV) (window as unknown as { __cc: unknown }).__cc = { fans, bips, sharma, bahubali };

  // the cars: they pull up at the kerb outside the arch, the gate on their left
  const kerb = kerbStop(park);
  const [bolero, ambassador] = await Promise.all([loadPBR('bolero'), loadPBR('ambassador')]);
  const suv = cloneCar(bolero, '#ffffff'), amby = cloneCar(ambassador, '#ffffff');     // (their own paint: white, black)
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: '#ff2a1a', emissive: '#ff2a1a', emissiveIntensity: 3, roughness: 0.3 }));
  beacon.position.set(0.3, 1.58, 0.35);
  amby.add(beacon);
  for (const c of [suv, amby]) { c.visible = false; world.add(c); }

  // where everyone ends up (and where the show's test start puts them)
  const bipsSpot = L(-4.6, 40.6, stageY);
  const bipsGuardsAside = () => bipsGuards.forEach((g, k) => { const p = k ? L(-10.15, 39.7) : L(-8.1, 39.9); g.place(p.x, p.z); g.faceTowards(L(0, 25).x, L(0, 25).z); g.visible = true; });
  const sofa = L(1.9, 32.45);          // (on the front of the cushion: his knees over its edge)
  const seatSharma = () => {
    sharma.place(sofa.x, sofa.z);
    sharma.faceTowards(L(1.9, 40).x, L(1.9, 40).z);
    sharma.position.y = SOFA_UP;
    sharma.hold('sitting_talking');
    sharma.visible = true;
  };
  // his men between the sofas and the stage, facing the crowd; Bahubali at his shoulder
  const placeSharmaMen = () => [bahubali, ...sharmaGuards].forEach((g, k) => {
    const p = k === 0 ? L(3.3, 33.3) : L(-2.6 + (k - 1) * 8.6, 33.5);
    g.place(p.x, p.z);
    g.faceTowards(L(g === bahubali ? 3.3 : 0, 20).x, L(g === bahubali ? 3.3 : 0, 20).z);
    g.visible = true;
  });
  const bipsUp = () => {
    bips.place(bipsSpot.x, bipsSpot.z);
    bips.position.y = stageY;
    bips.faceTowards(L(0, 20).x, L(0, 20).z);
    bips.visible = true;
  };

  ramu.punchClip = 'shove';
  if (from <= 5) {
  // ---- Bips
  const bipsVip: Vip = { person: bips };
  const bipsPath = [L(0, 0.5), L(0, 12), L(0, 13.7), L(-11.2, 13.9), L(-12.3, 16), L(-12.3, 36.3), L(-9.4, 36.9), L(-9.4, STEPS_F)];
  await escortMission(d, ramu, park, fans, {
    car: suv, kerb, vip: bipsVip, guards: bipsGuards, path: bipsPath, mission: 'm.s2.bips',
    arrive: async () => {
      await d.say('audience', null, 'bips_aayi');
      d.shot(d.front(ramu, { dist: 2.0, side: 0.6, drop: 0.2, fov: 40 }), 0);
      await d.say('lallan', ramu.face, 'peeche');
    },
    setFans: (on) => { fansOn = on; }, failed: () => hooks.note('fail.s2.fans'),
  });
  // up the steps, to the back of the stage
  await d.scene(async () => {
    bipsGuardsAside();
    ramu.standUp(L(-9.4, 37.1).x, L(-9.4, 37.1).z, 0);
    ramu.faceTowards(bips.position.x, bips.position.z);
    bips.faceTowards(ramu.position.x, ramu.position.z);
    bips.lookAt(ramu);
    d.shot(d.front(bips, { dist: 1.9, side: 0.5, drop: 0.15, fov: 40 }), 0);
    await d.say('bips', bips.face, 'bips_thanks');
    bips.lookAt(null);
    d.shot({ pos: L(-12.6, 35.0, 1.8), look: L(-8.0, 39.4, 1.2), fov: 48 }, 0);
    bips.walkTo(L(-8.5, STEPS_F).x, L(-8.5, STEPS_F).z, 1);
    await d.until(() => !bips.walking);
    await climb(d, bips, L(-8.5, STEPS_F), L(-6.9, STEPS_F, stageY));
    const back = L(-4.6, 40.6, stageY);
    bips.walkTo(back.x, back.z, 1.1);
    await d.wait(1.5);
  });
  bipsUp();
  bipsGuardsAside();

  // ---- Sharma ji
  await d.scene(async () => {
    d.shot(d.front(pa, { dist: 2.0, side: -0.5, drop: 0.2, fov: 40 }), 0);
    pa.lookAt(ramu);
    await d.say('pa_live', pa.face, 'sharma_aaye');
    pa.lookAt(null);
  });
  const sharmaVip: Vip = { person: sharma };
  const sharmaPath = [L(0, 0.5), L(0, 12), L(0, 13.7), L(0, 31.3), L(1.9, 31.4)];
  await escortMission(d, ramu, park, fans, {
    car: amby, kerb, vip: sharmaVip, guards: [bahubali, ...sharmaGuards], path: sharmaPath, mission: 'm.s2.sharma',
    arrive: async () => {
      d.shot(d.front(bahubali, { dist: 2.2, side: 0.6, drop: 0.25, fov: 40 }), 0);
      await d.say('bahubali', bahubali.face, 'bb_side');
    },
    setFans: (on) => { fansOn = on; }, failed: () => hooks.note('fail.s2.fans'),
  });
  await d.scene(async () => {
    seatSharma();
    ramu.standUp(L(-0.4, 31.0).x, L(-0.4, 31.0).z, 0);
    ramu.faceTowards(sofa.x, sofa.z);
    d.shot({ pos: L(3.6, 35.0, 1.5), look: L(1.9, 32.2, 1.0), fov: 42 }, 0);
    await d.say('sharma', sharma.face, 'sharma_baith');
  });
  placeSharmaMen();

  // ---- keep them clear
  await d.scene(async () => {
    d.shot(d.front(pa, { dist: 2.0, side: 0.5, drop: 0.2, fov: 40 }), 0);
    await d.say('pa_live', pa.face, 'pa_clear');
  });
  // (reached across the gap in front of the sofas, and along the stage's front: the fans spread along it, not round them)
  const across = L(1, 0).sub(L(0, 0)).normalize();
  const bipsAtStage: Vip = { person: bips, reach: () => L(-4.6, STAGE_F0 - 0.6), line: across };
  const sharmaAtSofa: Vip = { person: sharma, reach: () => L(1.9, 31.57), line: across };
  for (;;) {
    fans.reset();
    fans.vips = [bipsAtStage, sharmaAtSofa];
    fans.guards = [];
    fans.spawnNear = 0; fans.spawnFar = 80;           // (from the gate, all the way in to them)
    fans.fill = 0.05; fans.guardEvery = 5.5;
    fansOn = true;
    let left = 45, failed = false;
    const tick = (dt: number) => {
      left -= dt;
      fans.most = left > 30 ? 3 : left > 15 ? 4 : 5;
      fans.every = left > 30 ? 2.6 : 2.0;
      pressure(t('cc.left', { s: Math.max(0, Math.ceil(left)) }), fans.pressure);
      if (fans.pressure >= 1) failed = true;
    };
    d.frame.add(tick);
    await d.mission(3, 'm.s2.clear', [{ at: () => [L(-1, 30).x, L(-1, 30).z], hint: 'm.s2.clear.h1', done: () => left <= 0 || failed }]);
    d.frame.delete(tick);
    if (!failed) break;
    hooks.note('fail.s2.fans');
    fans.disperse();
    pressure(null);
    await d.wait(1.5);
  }
  fans.disperse();
  pressure(null);
  hooks.step(4);
  hooks.note('story.s2.part2b');
  } else {
    // the show's test start: everyone in their places, Lallan by the stage
    bipsUp(); bipsGuardsAside(); seatSharma(); placeSharmaMen();
    const v = L(4.0, 34.9);          // between the sofas and the stage (clear of the shamiana pole at 5, 34)
    ramu.standUp(v.x, v.z, 0);
  }
  fans.reset(); fansOn = false;          // (the fans' people are the barrier's jumpers now)
  await stage2d(d, ramu, park, world, hooks, { bips, sharma, bahubali, bipsGuards, sharmaGuards, fans: fans.fans.map((f) => f.p), audience, pa }, from);
  ramu.punchClip = 'punch';
}

interface EscortSpec {
  car: THREE.Object3D;
  kerb: { stop: THREE.Vector3; heading: number; along: THREE.Vector3; door: THREE.Vector3 };
  vip: Vip;
  guards: Person[];
  path: THREE.Vector3[];
  mission: string;
  arrive: () => Promise<void>;
  setFans: (on: boolean) => void;
  /** the bar went full (a toast) */
  failed: () => void;
}

/**
 A car pulls up, the VIP and the guards get out; the escort's mission: the path walked at their pace, the fans coming once
 they are through the corridor, the bar filling while fans are on the VIP. Failed: back to the car's door and again.
*/
async function escortMission(d: Director, ramu: Ramu, park: BsPark, fans: Fans, s: EscortSpec): Promise<void> {
  const { car, kerb } = s, vip = s.vip.person;
  const L: L = (x, f, y = 0) => park.at(f, x, y);
  const outAt = (k: number) => kerb.door.clone().addScaledVector(kerb.along, -0.6 - k * 0.9);
  const lineUp = () => {
    vip.place(kerb.door.x, kerb.door.z);
    vip.faceTowards(L(0, 3).x, L(0, 3).z);
    vip.visible = true;
    s.guards.forEach((g, k) => { const p = outAt(k); g.place(p.x, p.z); g.faceTowards(L(0, 3).x, L(0, 3).z); g.visible = true; });
  };
  // the car comes along the road and stops at the kerb
  car.visible = true;
  car.rotation.y = kerb.heading;
  await d.scene(async () => {
    ramu.standUp(L(0.6, -1.2).x, L(0.6, -1.2).z, 0);
    ramu.faceTowards(kerb.stop.x, kerb.stop.z);
    d.shot({ pos: L(4.2, -2.2, 1.7), look: kerb.stop.clone().setY(0.9), fov: 50 }, 0);
    await d.tween(4.5, (k) => {
      const e = 1 - (1 - k) ** 2.2;                 // braking to a stop
      car.position.copy(kerb.stop).addScaledVector(kerb.along, -(1 - e) * 30);
    });
    lineUp();
    await d.wait(0.6);
    await s.arrive();
  });
  car.position.copy(kerb.stop);
  for (;;) {
    lineUp();
    fans.reset();
    fans.vips = [s.vip];
    fans.guards = s.guards;
    fans.spawnNear = 1.5; fans.spawnFar = 11;
    fans.fill = 0.14; fans.guardEvery = 9;            // (short and sharp: the corridor is soon walked)
    s.setFans(true);
    const escort = new Escort(s.vip, s.path, s.guards, fans);
    let failed = false;
    const tick = () => {
      escort.update();
      // the poor crowd by the gate comes over the barrier at them while they are in its reach: from the outer sheet in
      // to the chairs (the user's map); the ones already over chase on after that
      const fIn = (vip.position.x - park.at(0, 0).x) * park.inward.x + (vip.position.z - park.at(0, 0).z) * park.inward.z;
      fans.most = fIn < 2.5 || fIn > 16 ? 0 : 4;
      fans.every = 1.4;
      pressure(t('cc.pressure'), fans.pressure);
      if (fans.pressure >= 1) failed = true;
    };
    d.frame.add(tick);
    const end = s.path[s.path.length - 1];
    await d.mission(3, s.mission, [{ at: [end.x, end.z], hint: `${s.mission}.h1`, done: () => escort.done || failed }]);
    d.frame.delete(tick);
    fans.disperse();
    pressure(null);
    if (!failed) break;
    s.failed();
    await d.wait(1.2);
  }
  for (const g of [vip, ...s.guards]) g.place(g.position.x, g.position.z);     // (stopped where they are, done walking)
  car.visible = false;           // (driven off to park)
}

/** up the steps at the stage's side: walked up a ramp from `foot` to `top` */
async function climb(d: Director, p: Person, foot: THREE.Vector3, top: THREE.Vector3): Promise<void> {
  p.place(foot.x, foot.z);
  p.faceTowards(top.x, top.z);
  p.walkTo(top.x, top.z, 0.9);
  const from = foot.clone(), len = Math.hypot(top.x - foot.x, top.z - foot.z);
  p.floor = (x, z) => Math.min(1, Math.hypot(x - from.x, z - from.z) / len) * top.y;
  await d.until(() => !p.walking);
  p.floor = () => top.y;
}

/** where a car stops for the gate: on the road outside the arch, its left (the kerb side) to the gate */
export function kerbStop(park: BsPark): { stop: THREE.Vector3; heading: number; along: THREE.Vector3; door: THREE.Vector3 } {
  // the road past the gate (Mall Road's service lane): from (156.5, -272.1) to (121.2, -239.6)
  const a = new THREE.Vector2(121.2, -239.6), b = new THREE.Vector2(156.5, -272.1);
  const g = park.at(0, 0), G = new THREE.Vector2(g.x, g.z);
  const u = b.clone().sub(a).normalize();
  const c = a.clone().addScaledVector(u, G.clone().sub(a).dot(u));
  const n = G.clone().sub(c).normalize();                       // from the road toward the gate
  const v = new THREE.Vector2(-n.y, n.x);                        // driving with the gate on its left
  const stop = c.clone().addScaledVector(n, 2.4).addScaledVector(v, 2.0);   // (its back door at the arch)
  return {
    stop: new THREE.Vector3(stop.x, 0, stop.y),
    heading: Math.atan2(v.x, v.y),
    along: new THREE.Vector3(v.x, 0, v.y),
    door: new THREE.Vector3(stop.x + n.x * 1.4 - v.x * 0.5, 0, stop.y + n.y * 1.4 - v.y * 0.5),
  };
}

/**
 The audience: the chairs (as the park lays them out) filled but for one in six, the poor crowd standing in the band
 between the barrier and the inner kanat, all facing the stage. Returns the empty seats near the aisle and places in the
 crowd near the gap, where fans come from.
*/
export interface Audience {
  /** up on their feet (the show), or in their seats */
  stand(on: boolean): void;
  /** bobbing to the music: the beat count (each beat they change pose) */
  dance(beat: number): void;
  /** all gone (they ran: the daakus) */
  clear(): void;
}

export function seatAudience(park: BsPark, world: THREE.Object3D): Audience {
  const L: L = (x, f, y = 0) => park.at(f, x, y);
  const spots: Spot[] = [];
  const toStage = (p: THREE.Vector3, x = 0) => { const s = L(x, 40); return Math.atan2(-(s.x - p.x), -(s.z - p.z)); };
  const h = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  let n = 0;
  // the chairs: SF0 + 1.2 to SF1 - 2.8, every 1.05 m; across every 0.62 m, the aisle clear (src/world/bsPark.ts)
  for (let f = 15.2; f < 31.2; f += 1.05) for (let s = -9.2; s <= 9.2 + 1e-3; s += 0.62) {
    if (Math.abs(s) < 1.1) continue;
    if (h(s, f) < 0.14) continue;
    const p = L(s, f + 0.06);
    spots.push({ x: p.x, y: 0, z: p.z, ry: toStage(p, s), pose: 'chair', n: n++ });
  }
  // the poor crowd, standing: in front of the barrier, and down both sides
  const band = (x0: number, x1: number, f0: number, f1: number, step: number) => {
    for (let f = f0; f < f1; f += step) for (let x = x0; x < x1; x += step) {
      if (h(x * 1.3, f) < 0.35) continue;
      const p = L(x + (h(f, x) - 0.5) * 0.4, f + (h(x, f * 1.7) - 0.5) * 0.4);
      spots.push({ x: p.x, y: 0, z: p.z, ry: toStage(p) + (h(f, x * 2) - 0.5) * 0.5, pose: ONLOOKER[n % ONLOOKER.length], n: n++ });
    }
  };
  band(-20.8, -3.8, 9.3, 12.0, 0.85);
  band(3.8, 20.8, 9.3, 12.0, 0.85);
  // and between the two sheets, either side of the corridor (on its right, a lane left clear from the staff gap)
  band(3.8, 15.6, 5.1, 8.0, 0.85);
  band(-15.6, -3.8, 5.0, 5.7, 0.85);
  band(-15.6, -3.8, 7.6, 8.1, 0.85);
  band(-20.8, -15.8, 12.8, 34, 0.85);
  band(17.2, 20.8, 12.8, 34, 0.85);
  const seated = new THREE.Group(), upA = new THREE.Group(), upB = new THREE.Group();
  addFigures(seated, spots);
  // standing, two poses each (shown in turn on the beat): in front of their chairs, toward the stage. Clapping on the
  // beat, dancing, cheering, a few whistling
  const DANCE: [Spot['pose'], Spot['pose']][] = [
    ['clap_a', 'clap_b'], ['dance_a', 'dance_b'], ['clap_b', 'clap_a'], ['cheer_a', 'stand_c'], ['dance_c', 'dance_d'],
    ['clap_a', 'clap_b'], ['whistle', 'cheer_b'], ['dance_b', 'dance_a'], ['clap_b', 'clap_a'], ['cheer_b', 'clap_a'], ['dance_d', 'dance_c'],
  ];
  const a: Spot[] = [], b: Spot[] = [];
  spots.forEach((sp, i) => {
    const k = DANCE[(sp.n ?? i) % DANCE.length], fwd = sp.pose === 'chair' ? 0.42 : 0;
    const q = { ...sp, x: sp.x - Math.sin(sp.ry) * fwd, z: sp.z - Math.cos(sp.ry) * fwd };
    a.push({ ...q, pose: k[0] }); b.push({ ...q, pose: k[1], ry: q.ry + 0.12 });
  });
  addFigures(upA, a); addFigures(upB, b);
  upA.visible = upB.visible = false;
  world.add(seated, upA, upB);
  let up = false;
  return {
    stand(on) { up = on; seated.visible = !on; upA.visible = on; upB.visible = false; },
    dance(beat) { if (!up) return; const odd = Math.floor(beat) % 2 === 1; upA.visible = !odd; upB.visible = odd; },
    clear() { up = false; seated.visible = upA.visible = upB.visible = false; },
  };
}

/**
 Where the fans climb (the user's map): the corridor's barriers, either side, in both bands (on its right, not at the
 staff gap), and the barrier's front either side of its gap. Each: outside it, inside it, and where in the crowd he
 comes from.
*/
function fanPoints(L: L): JumpPoint[] {
  const out: JumpPoint[] = [];
  const h = (a: number) => { const v = Math.sin(a * 91.7) * 43758.5453; return v - Math.floor(v); };
  const side = (s: number, f: number) => out.push({ out: L(s * 3.35, f), in: L(s * 2.25, f), from: L(s * (4.6 + h(f * s) * 1.4), f + (h(f + s) - 0.5) * 0.5), run: [] });
  for (const f of [5.3, 6.6, 7.8, 9.4, 10.5, 11.5]) side(1, f);
  for (const f of [5.2, 7.9, 9.4, 10.5, 11.5]) side(-1, f);
  for (const x of [3.7, 5.3, -3.7, -5.3]) out.push({ out: L(x, 11.95), in: L(x, 13.05), from: L(x + Math.sign(x) * 0.9, 10.1), run: [] });
  return out;
}
