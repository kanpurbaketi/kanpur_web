import type { Ramu } from '../../player/ramu';
import type { MapData } from '../../world/types';
import { TANK, type WaterTank } from '../../world/waterTank';
import type { Director } from './director';
import type { StoryHooks } from './stage1';

/*
 Stage 2, part 1 (plans/11-stage2-vicky.md): Vicky, "Bicky", in Harsh Nagar. Built so far:
   the start   up on the water tank's roof (src/world/waterTank.ts)
   mission 1   the paan shop: down the ladder to the gallery (E at its top; E at its foot goes back up), round the gallery
               and down the winding stair, out of the compound's gate, to the paan shop on Chandra Gupta Road
   mission 2   Brijendra Swaroop Park: up to the main road, to the park's gate at the corner by the metro
 To come: the opening on the roof (the call from Sharma ji's PA, the shirt, "bus ka kiraya"), the paan and the baksa at the shop, the baksa in his hand, the decorated park.
 The places are the map's landmarks (tools/osm/areas.json harsh_nagar: the user's pins).
*/

/** seconds on the ladder, top to bottom (5 m: about 0.55 m a second) */
const CLIMB_S = 9;
/** how far one cycle of his ladder clip takes him (two rungs) */
const CYCLE_M = 0.6;

/** `from`: the mission to start at (a test start, from the Testing menu): Vicky is put where the one before leaves him */
export async function stage2(d: Director, ramu: Ramu, map: MapData, tank: WaterTank | null, hooks: StoryHooks, from = 1): Promise<void> {
  const lm = map.landmarks;
  const paan = lm.paan_shop, park = lm.bs_park_gate;
  if (!tank || !paan || !park) throw new Error('stage 2: the Harsh Nagar map has no water tank / paan_shop / bs_park_gate');
  const at = (p: [number, number], r: number) => (x: number, z: number) => Math.hypot(x - p[0], z - p[1]) < r;
  const inCompound = (x: number, z: number) => Math.abs(x - tank.cx) < TANK.half && Math.abs(z - tank.cz) < TANK.half;
  ladder(d, ramu, tank);

  if (from <= 1) {
    const s = tank.roofSpot;
    ramu.standAt(s.x, s.z, s.y);
    ramu.faceTowards(tank.ladder.top.x, tank.ladder.top.z);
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
