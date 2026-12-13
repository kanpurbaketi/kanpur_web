import * as THREE from 'three';
import type { Ramu } from '../../player/ramu';
import { makeActors } from '../../world/actors';
import { HandProp } from '../../world/handProp';
import type { BsPark } from '../../world/bsPark';
import { BAKSA_GRIP, baksa, paan as paanMesh, type PaanShop } from '../../world/paanShop';
import { Person } from '../../world/person';
import { BED_LALLAN_W, RoofBed } from '../../world/roofBed';
import type { MapData } from '../../world/types';
import { TANK, type WaterTank } from '../../world/waterTank';
import type { Director } from './director';
import { hangUp, ring } from './phone';
import { playSfx } from './sfx';
import type { StoryHooks } from './stage1';
import { stage2b, type Baksa } from './stage2b';

/*
 Stage 2, part 1 (plans/11-stage2-lallan.md): Lallan, in Harsh Nagar. Built so far:
   the opening on the roof (beats 1-5): the morning after, the call from Sharma ji's PA, the shirt, "bus ka kiraya"
               (src/world/roofBed.ts: the bed, the bottles, the woman; ./phone.ts: the ring)
   the paan    at the counter (beat 10; src/world/paanShop.ts): the paan, the baksa into his left hand
   mission 1   the paan shop: down the ladder to the gallery (E at its top; E at its foot goes back up), round the gallery
               and down the winding stair, out of the compound's gate, to the paan shop on Chandra Gupta Road
   mission 2   Brijendra Swaroop Park: up to the main road, to the park's gate at the corner by the metro
    the park    mission 2 ends at the gate: through the arch, over the shamiana to the stage (src/world/bsPark.ts), "chalo,
               kaam shuru". Part 2, the programme, goes on from there (./stage2b.ts).
 The places are the map's landmarks (tools/osm/areas.json harsh_nagar: the user's pins).
*/

/** seconds on the ladder, top to bottom (5 m: about 0.55 m a second) */
const CLIMB_S = 9;
/** how far one cycle of his ladder clip takes him (two rungs) */
const CYCLE_M = 0.6;

/** the vest look (the bed scene; his shirt is on the railing) */
const VEST = 'models/looks/ramu_adult_vest.jpg';
/** his lying and floor-sitting clips' floor is this far below where they are played (their hips kept at standing height:
 his back, lying, 0.78 m under them) */
const LIE = 0.78;
/** the bed: this far round the roof from the ladder (clear of the vents and the manhole), this far from the middle */
const BED_A = 1.15, BED_R = 3.4;

/**
 `from`: 0 the stage from its start (the opening); else the mission to start at (a test start, from the Testing menu):
 Lallan is put where the one before leaves him
*/
export async function stage2(d: Director, ramu: Ramu, map: MapData, tank: WaterTank | null, shop: PaanShop | null, bsPark: BsPark | null, hooks: StoryHooks, from = 0): Promise<void> {
  const park = map.landmarks.bs_park_gate;
  if (!tank || !shop || !park || !bsPark) throw new Error('stage 2: the Harsh Nagar map has no water tank / paan_shop / bs_park_gate (or the park)');
  const world = tank.group.parent ?? tank.group;
  const front: [number, number] = [shop.front.x, shop.front.z];
  const at = (p: [number, number], r: number) => (x: number, z: number) => Math.hypot(x - p[0], z - p[1]) < r;
  const inCompound = (x: number, z: number) => Math.abs(x - tank.cx) < TANK.half && Math.abs(z - tank.cz) < TANK.half;
  ladder(d, ramu, tank);
  // the bed on the roof stays all through the stage (she sleeps on)
  const bed = new RoofBed(tank, TANK.ladderA + BED_A, BED_R);
  tank.group.parent?.add(bed.group);
  void bed.addWoman(tank.group.parent ?? bed.group);
  d.frame.add((dt) => bed.update(dt));
  // the paanwala, behind his counter all through
  const wala = await paanwala(shop, world);
  d.frame.add((dt) => wala.update(dt));

  if (from <= 1) {
    // the opening (a test start of mission 1 skips it: it lands where it ends)
    d.fastForward = from === 1;
    await opening(d, ramu, tank, bed);
    d.fastForward = false;
    const top: [number, number] = [tank.ladder.top.x, tank.ladder.top.z];
    const y = () => ramu.position.y;
    await d.mission(1, 'm.s2.paan', [
      { at: top, hint: 'm.s2.paan.h0', done: () => y() < TANK.roofY - 1 },                  // down the ladder
      { at: tank.stairTop, hint: 'm.s2.paan.h1', done: () => y() < TANK.slabY - 1.5 },       // round the gallery onto the stair
      { at: tank.gate, hint: 'm.s2.paan.h2', done: (x, z) => y() < 1.5 && !inCompound(x, z) }, // down it, out of the gate
      { at: front, hint: 'm.s2.paan.h3', done: at(front, 1.6) },
    ]);
    hooks.step(1);
  } else ramu.standAt(shop.front.x, shop.front.z);
  // at the counter: the paan, the baksa (a test start of mission 2 skips it: he leaves with the box in his hand)
  d.fastForward = from >= 2;
  const baksaInHand = await paanScene(d, ramu, shop, wala, world);
  d.fastForward = false;
  // off up the road, the park's way: turned along it from the counter, the camera behind him (not behind the gumti)
  {
    const o = ramu.position, go = bsPark.at(-3, 0);
    const ax = Math.cos(shop.frontFace), az = -Math.sin(shop.frontFace);
    const sign = ax * (go.x - o.x) + az * (go.z - o.z) >= 0 ? 1 : -1;
    ramu.faceTowards(o.x + sign * ax * 5, o.z + sign * az * 5);
    ramu.yaw = ramu.facing;
  }

  // the park's workers, getting it ready (there by the time he is)
  const crew = workers(bsPark, world);
  d.frame.add((dt) => { for (const w of crew) w.update(dt); });
  const outside = bsPark.at(-3, 0);
  if (from <= 2) await d.mission(2, 'm.s2.park', [{ at: [outside.x, outside.z], hint: 'm.s2.park.h1', done: at(park, 6) }]);
  d.fastForward = from >= 3;
  await arrival(d, ramu, bsPark);
  d.fastForward = false;
  hooks.step(2);
  // part 2: the programme (./stage2b.ts)
  await stage2b(d, ramu, bsPark, world, baksaInHand, hooks, from, crew);
}

/**
 Beats 1-5: dawn on the tank (a push in over Harsh Nagar to the roof), Lallan asleep in his vest beside the woman; the
 phone rings, the PA's call (he sits up at "Sharma ji"), he gets up, takes his shirt off the railing and puts it on; she
 asks for the bus fare, "are hato", and he turns for the ladder. Skipped, it lands in the same place: dressed, standing
 by the railing, the blanket off his side, the phone in his pocket.
 The woman is only ever seen from behind (her back, her hair) or at a distance.
*/
async function opening(d: Director, ramu: Ramu, tank: WaterTank, bed: RoofBed): Promise<void> {
  const top = bed.top, roof = TANK.roofY;
  const V = bed.at(0, BED_LALLAN_W, top - LIE);
  const at = (u: number, w: number, y: number) => bed.at(u, w, y);
  const head = new THREE.Vector3();
  const headAt = () => (ramu.headPosition(head) ? head.clone() : V.clone().setY(top + 0.2));
  const phone = new HandProp(bed.phone, 'palm');
  const inHand = () => phone.update();
  const rings = { stop: null as (() => void) | null };
  /** a once-through clip, held where it ends: played over `secs` (its length), `f` alongside */
  const once = (clip: string, secs: number, f?: (k: number) => void) =>
    d.tween(secs, (k) => { ramu.holdClip(clip, false, k * secs); f?.(k); });
  /** walking him from where he is to (x, z), at 1.2 m/s, his feet from height y0 to y1 */
  const walk = async (to: THREE.Vector3, y1: number) => {
    const from = ramu.position.clone(), len = Math.hypot(to.x - from.x, to.z - from.z);
    const ry = Math.atan2(-(to.x - from.x), -(to.z - from.z));
    await d.tween(len / 1.2, (k) => ramu.sitAt(from.x + (to.x - from.x) * k, from.y + (y1 - from.y) * k, from.z + (to.z - from.z) * k, ry, 'walk'));
  };

  await ramu.setLook(VEST);
  ramu.sitAt(V.x, V.y, V.z, bed.lallanFace, 'lie_sleep');
  await d.scene(async () => {
    // 1. dawn over Harsh Nagar, in to the roof
    d.shot({ pos: at(-35, 110, roof + 16), look: at(0, 0, roof + 0.5), fov: 38 }, 0);
    await d.wait(0.05);
    d.shot({ pos: at(-2.8, 8.5, roof + 4.2), look: at(-0.1, 0.2, top), fov: 38 }, 7);
    await d.wait(7.4);
    // the two of them, from his side: her back to us
    d.shot({ pos: at(-1.1, -2.6, top + 1.45), look: at(0, 0.05, top + 0.1), fov: 42 }, 0, new THREE.Vector3(0, -0.02, 0));
    await d.wait(2.6);
    // 2. the phone
    bed.phoneState('ringing');
    rings.stop = ring();
    const ph = bed.phone.getWorldPosition(new THREE.Vector3());
    d.shot({ pos: at(0.35, -1.05, top + 0.5), look: ph, fov: 30 }, 0);
    await d.wait(2.6);
    // he gropes for it, eyes shut, and answers
    d.shot({ pos: at(0.45, -1.7, top + 0.85), look: at(0.3, BED_LALLAN_W, top + 0.15), fov: 40 }, 0);
    await once('lie_phone', 1.2);
    phone.holder(ramu.model);
    d.frame.add(inHand);
    await once('lie_phone', 1.43, (k) => ramu.holdClip('lie_phone', false, 1.2 + k * 1.43));
    rings.stop?.(); rings.stop = null;
    bed.phoneState('call');
    ramu.holdClip('lie_talk');
    const face = () => ({ pos: at(-0.15, -1.0, top + 0.7), look: headAt(), fov: 32 });
    d.shot(face(), 0);
    await d.say('lallan', ramu.face, 'kaun');
    await d.say('pa', null, 'pa1');
    await d.say('lallan', ramu.face, 'kiska');
    await d.say('pa', null, 'pa2');
    // 3. "Sharma ji": he sits bolt upright, the blanket off his legs
    d.shot({ pos: at(-1.95, BED_LALLAN_W - 0.55, top + 1.0), look: at(-0.1, BED_LALLAN_W, top + 0.8), fov: 38 }, 0);
    bed.blanketOff();
    await once('sit_up', 1.03);
    ramu.holdClip('sit_talk');
    await d.say('lallan', ramu.face, 'namaste');
    await d.say('pa', null, 'pa3');
    await d.say('lallan', ramu.face, 'mauka');
    hangUp();
    bed.phoneState('off');
    await d.wait(1.0);
    // 4. up, the phone in his pocket, to the railing for his shirt
    phone.holder(null);
    d.frame.delete(inHand);
    bed.phone.visible = false;
    d.shot({ pos: at(-0.6, -2.8, top + 1.35), look: at(-0.2, BED_LALLAN_W, top + 0.85), fov: 46 }, 0);
    await once('floor_rise', 1.63, (k) => { ramu.position.y = top - LIE * (1 - THREE.MathUtils.smoothstep(k, 0.15, 0.85)); });
    const [su, sw] = bed.shirtUW;
    d.shot({ pos: at(su - 2.6, sw - 1.4, roof + 1.7), look: at(su * 0.5 - 0.4, sw * 0.5, roof + 1.0), fov: 50 }, 0);
    await walk(at(-1.35, BED_LALLAN_W, roof), top);
    await walk(bed.shirtSpot, roof);
    ramu.sitAt(bed.shirtSpot.x, roof, bed.shirtSpot.z, bed.shirtFace, 'shirt_on');
    bed.shirt.visible = false;
    d.shot({ pos: at(su - 2.3, sw - 0.5, roof + 1.5), look: at(su, sw, roof + 1.15), fov: 40 }, 0);
    await once('shirt_on', 1.55);
    void ramu.setLook(null);                      // the shirt over his shoulders
    await once('shirt_on', 1.88, (k) => ramu.holdClip('shirt_on', false, 1.55 + k * 1.88));
    // 5. she does not turn round
    ramu.holdClip('idle');
    // over her shoulder from behind (her back, her hair in the front of the frame), him at the railing beyond
    d.shot({ pos: at(0.85, -0.35, top + 0.85), look: at(su * 0.5 + 0.2, sw * 0.5 + 0.1, top + 0.5), fov: 56 }, 0);
    await d.wait(0.4);
    await d.say('woman', null, 'kiraya');
    ramu.gesture('head_no');
    await d.say('lallan', ramu.face, 'hato');
  });
  // where it ends (skipped too): dressed, on his feet by the railing, facing the ladder's way
  rings.stop?.();
  phone.holder(null);
  d.frame.delete(inHand);
  bed.phone.visible = false;
  bed.phoneState('off');
  bed.blanketOff();
  bed.shirt.visible = false;
  void ramu.setLook(null);
  ramu.standUp(bed.shirtSpot.x, bed.shirtSpot.z, roof);
  ramu.faceTowards(tank.ladder.top.x, tank.ladder.top.z);
}

/** three of the tent house's men about the park: one on the stage, one among the chairs, one by the generator */
function workers(park: BsPark, parent: THREE.Object3D): Person[] {
  const out: Person[] = [];
  const spots: [THREE.Vector3, string, number][] = [
    [park.stageFront.clone().add(park.at(1.5, -2.5).sub(park.at(0, 0))), 'look_around', 0],
    [park.at(20, 4.6), 'pick_up', 0.6],
    [park.generator.clone().add(park.at(-1, 1.7).sub(park.at(0, 0))), 'idle', 1.2],
  ];
  void makeActors('uncle', spots.length).then((as) => as.forEach((a, i) => {
    const [p, clip, turn] = spots[i];
    const face = Math.atan2(park.inward.x, park.inward.z) + Math.PI + turn;   // toward the gate, more or less
    const w = new Person(a, p.x, p.y, p.z, face);
    parent.add(a.root);
    w.hold(clip, clip === 'pick_up' ? 0.6 : 1);
    out.push(w);
  }));
  return out;
}

/**
 Beat 12: at the park's gate. Through the marigold arch, then a crane over the shamiana and its chairs to the stage
 (its truss, the speakers, the generator, the men at work); back to Lallan, the box in his hand: "chalo, kaam shuru".
*/
async function arrival(d: Director, ramu: Ramu, park: BsPark): Promise<void> {
  const g = park.at(-2.2, 0.4);
  ramu.standUp(g.x, g.z, 0);
  ramu.model.rotation.y = Math.atan2(-park.inward.x, -park.inward.z);           // facing in
  await d.scene(async () => {
    // behind him, low, through the arch
    d.shot({ pos: park.at(-7, 1.1, 1.5), look: park.at(8, -0.2, 3.2), fov: 46 }, 0, new THREE.Vector3(0, 0.08, 0));
    await d.wait(3.2);
    // up over the arch and in, over the chairs, to the stage
    d.shot({ pos: park.at(2, 2.5, 7.5), look: park.at(30, 0, 2.5), fov: 50 }, 0);
    await d.wait(0.05);
    d.shot({ pos: park.at(15, 2.4, 3.1), look: park.at(37, 0, 2.4), fov: 50 }, 6);
    await d.wait(6.4);
    // the generator and its cables, the job in hand
    d.shot({ pos: park.at(48.8, -22.2, 2.0), look: park.at(45, -24.5, 0.9), fov: 52 }, 0);
    await d.wait(2.6);
    // him, at the gate
    d.shot(d.front(ramu, { dist: 1.9, side: 0.6, drop: 0.25, fov: 40 }), 0);
    await d.wait(0.4);
    await d.say('lallan', ramu.face, 'kaam');
  });
  ramu.standUp(g.x, g.z, 0);
}

/** the paanwala (the user's panwadi model), behind the counter */
async function paanwala(shop: PaanShop, parent: THREE.Object3D): Promise<Person> {
  const [a] = await makeActors('panwadi', 1);
  const p = new Person(a, shop.keeper.x, shop.keeper.y, shop.keeper.z, shop.keeperFace);
  parent.add(a.root);
  return p;
}

/**
 Beat 10: "paan lagao ek, aur humara baksa de do". The paanwala folds a paan (his hands together at the counter), holds it
 out; Lallan takes it, puts it in his mouth and chews; the paanwala bends down under the counter and thumps the baksa on
 it; Lallan takes it in his left hand. Skipped, it lands the same: the paan eaten, the box in his left hand, which it
 stays in from here on.
*/
async function paanScene(d: Director, ramu: Ramu, shop: PaanShop, wala: Person, world: THREE.Object3D): Promise<Baksa> {
  const leaf = paanMesh(), box = baksa();
  leaf.visible = false;
  box.visible = false;
  world.add(leaf, box);
  const inWala = new HandProp(leaf, 'palm'), boxHeld = new HandProp(box, 'hang', BAKSA_GRIP, 0, 'Left');
  const props = () => { inWala.update(); boxHeld.update(); };
  d.frame.add(props);
  const F = shop.front, K = shop.keeper;
  const along = new THREE.Vector3(Math.cos(shop.frontFace), 0, -Math.sin(shop.frontFace));   // Lallan's right, at the counter
  const out = new THREE.Vector3(Math.sin(shop.frontFace), 0, Math.cos(shop.frontFace));      // behind him, to the road
  /** a point `a` to his right, `o` behind him (toward the road; negative: toward the shop), from `p`, at height y */
  const v = (a: number, o: number, y: number, p = F) => p.clone().addScaledVector(along, a).addScaledVector(out, o).setY(y);
  const mid = (y: number) => F.clone().add(K).multiplyScalar(0.5).setY(y);
  ramu.standUp(F.x, F.z, 0);
  ramu.model.rotation.y = shop.frontFace;
  await d.scene(async () => {
    // the two of them across the counter, from the side
    // over his shoulder from the road, into the gumti: the paanwala at his counter
    d.shot({ pos: v(0.7, 1.4, 1.75), look: mid(1.4), fov: 40 }, 0);
    await d.wait(0.5);
    await d.say('lallan', ramu.face, 'paan');
    await d.say('paanwala', wala.face, 'abhi');
    // he folds it: hands together over the leaves
    leaf.visible = true;
    inWala.holder(wala.actor.root);
    wala.gesture('ticket_check', 'fold', 3.2);
    d.shot({ pos: v(0.4, 0.5, 1.9), look: v(0, 0.3, 1.15, K), fov: 34 }, 0);
    await d.wait(3.2);
    // and holds it out; Lallan takes it
    d.shot({ pos: v(0.95, 0.9, 1.5), look: mid(1.2), fov: 38 }, 0);
    wala.gesture('give', 'give', 2.0);
    ramu.gesture('take');
    await d.wait(0.95);
    inWala.holder(ramu.model);
    await d.wait(0.9);
    // into his mouth, and chewing
    // from inside the gumti, over the paanwala's shoulder
    d.shot({ pos: v(-0.3, -0.3, 1.75, K), look: v(0, 0, 1.5), fov: 34 }, 0);
    ramu.gesture('eat_pan');
    await d.wait(0.95);
    leaf.visible = false;
    inWala.holder(null);
    await d.wait(1.1);
    ramu.gesture('chew', 1, 2.5);
    // the baksa, from under the counter: thump
    wala.gesture('pick_up', 'pick', 2.6);
    // from inside the gumti (he is bent down under the counter): the counter between them, Lallan across it
    d.shot({ pos: v(0.3, -0.35, 1.8, K), look: v(-0.2, -0.45, 1.15), fov: 44 }, 0);
    await d.wait(1.3);
    box.position.copy(world.worldToLocal(shop.boxSpot.clone()));
    box.rotation.y = shop.frontFace + Math.PI / 2;
    box.visible = true;
    void playSfx('thud', 1);
    await d.wait(1.0);
    // (from the paanwala's other side: he is up again) "here's your baksa"; he takes it by the handle, in his left hand
    d.shot({ pos: v(-0.55, -0.4, 1.42, K), look: v(-0.3, -0.45, 1.2), fov: 46 }, 0);
    await d.say('paanwala', wala.face, 'baksa');
    ramu.gesture('take_box');
    await d.wait(0.75);
    boxHeld.holder(ramu.model);
    await d.wait(1.0);
  });
  leaf.visible = false;
  inWala.holder(null);
  box.visible = true;
  boxHeld.holder(ramu.model);
  ramu.carry = 'carry_l';                         // the arm held for it, not swinging
  wala.idle();
  ramu.standUp(ramu.position.x, ramu.position.z, 0);
  return { mesh: box, held: boxHeld };
}

/**
 The tank's ladder, all through the stage: E at its top climbs down (he swings over the roof's edge onto it and goes down
 it, facing the tank), E at its foot climbs back up. He is held in the pose while he climbs.
*/
function ladder(d: Director, ramu: Ramu, tank: WaterTank): void {
  const L = tank.ladder;
  let busy = false;
  const climb = async (down: boolean) => {
    busy = true;
    const hi = L.on.y, lo = TANK.slabY + 0.05;
    // the clip goes down the rungs; backwards, up them. Its pace from the climb's
    ramu.clipSpeed('ladder', (down ? 1 : -1) * (5 / CLIMB_S) / CYCLE_M);
    // onto the ladder: from where he stands to hanging on it at the top (or at the bottom), a short move
    const from = ramu.position.clone();
    const start = down ? L.on.clone() : L.on.clone().setY(lo);
    await d.tween(0.45, (k) => ramu.sitAt(from.x + (start.x - from.x) * k, from.y + (start.y - from.y) * k, from.z + (start.z - from.z) * k, L.face, 'ladder'));
    await d.tween(CLIMB_S * ((hi - lo) / 5), (k) => {
      const y = down ? hi + (lo - hi) * k : lo + (hi - lo) * k;
      ramu.sitAt(L.on.x, y, L.on.z, L.face, 'ladder');
    });
    const end = down ? L.bottom : L.top;
    ramu.standUp(end.x, end.z, end.y);
    if (!down) ramu.faceTowards(tank.cx, tank.cz);
    busy = false;
  };
  d.prompt = {
    key: () => (tank.atLadderTop(ramu.position) ? 'act.ladder.down' : 'act.ladder.up'),
    when: () => !busy && !ramu.posed && (tank.atLadderTop(ramu.position) || tank.atLadderFoot(ramu.position)),
    act: () => { void climb(tank.atLadderTop(ramu.position)); },
  };
}
