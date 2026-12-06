import * as THREE from 'three';
import type { Ramu } from '../../player/ramu';
import { HandProp } from '../../world/handProp';
import { BED_VICKY_W, RoofBed } from '../../world/roofBed';
import type { MapData } from '../../world/types';
import { TANK, type WaterTank } from '../../world/waterTank';
import type { Director } from './director';
import { hangUp, ring } from './phone';
import type { StoryHooks } from './stage1';

/*
 Stage 2, part 1 (plans/11-stage2-vicky.md): Vicky, "Bicky", in Harsh Nagar. Built so far:
   the opening on the roof (beats 1-5): the morning after, the call from Sharma ji's PA, the shirt, "bus ka kiraya"
               (src/world/roofBed.ts: the bed, the bottles, the woman; ./phone.ts: the ring)
   mission 1   the paan shop: down the ladder to the gallery (E at its top; E at its foot goes back up), round the gallery
               and down the winding stair, out of the compound's gate, to the paan shop on Chandra Gupta Road
   mission 2   Brijendra Swaroop Park: up to the main road, to the park's gate at the corner by the metro
 To come: the paan and the baksa at the shop, the baksa in his hand, the decorated park.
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
 Vicky is put where the one before leaves him
*/
export async function stage2(d: Director, ramu: Ramu, map: MapData, tank: WaterTank | null, hooks: StoryHooks, from = 0): Promise<void> {
  const lm = map.landmarks;
  const paan = lm.paan_shop, park = lm.bs_park_gate;
  if (!tank || !paan || !park) throw new Error('stage 2: the Harsh Nagar map has no water tank / paan_shop / bs_park_gate');
  const at = (p: [number, number], r: number) => (x: number, z: number) => Math.hypot(x - p[0], z - p[1]) < r;
  const inCompound = (x: number, z: number) => Math.abs(x - tank.cx) < TANK.half && Math.abs(z - tank.cz) < TANK.half;
  ladder(d, ramu, tank);
  // the bed on the roof stays all through the stage (she sleeps on)
  const bed = new RoofBed(tank, TANK.ladderA + BED_A, BED_R);
  tank.group.parent?.add(bed.group);
  void bed.addWoman(tank.group.parent ?? bed.group);
  d.frame.add((dt) => bed.update(dt));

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
      { at: paan, hint: 'm.s2.paan.h3', done: at(paan, 3) },
    ]);
    hooks.step(1);
  } else ramu.standAt(paan[0] + 2, paan[1] + 2);

  await d.mission(2, 'm.s2.park', [{ at: park, hint: 'm.s2.park.h1', done: at(park, 6) }]);
  hooks.step(2);
  await hooks.done('story.s2.part1', true);
}

/**
 Beats 1-5: dawn on the tank (a push in over Harsh Nagar to the roof), Vicky asleep in his vest beside the woman; the
 phone rings, the PA's call (he sits up at "Sharma ji"), he gets up, takes his shirt off the railing and puts it on; she
 asks for the bus fare, "are hato", and he turns for the ladder. Skipped, it lands in the same place: dressed, standing
 by the railing, the blanket off his side, the phone in his pocket.
 The woman is only ever seen from behind (her back, her hair) or at a distance.
*/
async function opening(d: Director, ramu: Ramu, tank: WaterTank, bed: RoofBed): Promise<void> {
  const top = bed.top, roof = TANK.roofY;
  const V = bed.at(0, BED_VICKY_W, top - LIE);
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
  ramu.sitAt(V.x, V.y, V.z, bed.vickyFace, 'lie_sleep');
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
    d.shot({ pos: at(0.45, -1.7, top + 0.85), look: at(0.3, BED_VICKY_W, top + 0.15), fov: 40 }, 0);
    await once('lie_phone', 1.2);
    phone.holder(ramu.model);
    d.frame.add(inHand);
    await once('lie_phone', 1.43, (k) => ramu.holdClip('lie_phone', false, 1.2 + k * 1.43));
    rings.stop?.(); rings.stop = null;
    bed.phoneState('call');
    ramu.holdClip('lie_talk');
    const face = () => ({ pos: at(-0.15, -1.0, top + 0.7), look: headAt(), fov: 32 });
    d.shot(face(), 0);
    await d.say('vicky', ramu.face, 'kaun');
    await d.say('pa', null, 'pa1');
    await d.say('vicky', ramu.face, 'kiska');
    await d.say('pa', null, 'pa2');
    // 3. "Sharma ji": he sits bolt upright, the blanket off his legs
    d.shot({ pos: at(-1.95, BED_VICKY_W - 0.55, top + 1.0), look: at(-0.1, BED_VICKY_W, top + 0.8), fov: 38 }, 0);
    bed.blanketOff();
    await once('sit_up', 1.03);
    ramu.holdClip('sit_talk');
    await d.say('vicky', ramu.face, 'namaste');
    await d.say('pa', null, 'pa3');
    await d.say('vicky', ramu.face, 'mauka');
    hangUp();
    bed.phoneState('off');
    await d.wait(1.0);
    // 4. up, the phone in his pocket, to the railing for his shirt
    phone.holder(null);
    d.frame.delete(inHand);
    bed.phone.visible = false;
    d.shot({ pos: at(-0.6, -2.8, top + 1.35), look: at(-0.2, BED_VICKY_W, top + 0.85), fov: 46 }, 0);
    await once('floor_rise', 1.63, (k) => { ramu.position.y = top - LIE * (1 - THREE.MathUtils.smoothstep(k, 0.15, 0.85)); });
    const [su, sw] = bed.shirtUW;
    d.shot({ pos: at(su - 2.6, sw - 1.4, roof + 1.7), look: at(su * 0.5 - 0.4, sw * 0.5, roof + 1.0), fov: 50 }, 0);
    await walk(at(-1.35, BED_VICKY_W, roof), top);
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
    await d.say('vicky', ramu.face, 'hato');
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
