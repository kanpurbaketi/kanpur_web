import type { Ramu } from '../../player/ramu';
import type { MapData } from '../../world/types';
import type { Director } from './director';
import type { StoryHooks } from './stage1';

/*
 Stage 2, part 1 (plans/11-stage2-vicky.md): Vicky, "Bicky", in Harsh Nagar. Built so far (step 3, the stage's frame):
   mission 1  the paan shop: out of the water tank's compound, onto the road, to the paan shop on Chandra Gupta Road
   mission 2  Brijendra Swaroop Park: up to the main road, to the park's gate at the corner by the metro
 To come: the opening on the tank top (the call from Sharma ji's PA, the shirt, "bus ka kiraya"), the ladder and the
 spiral stair (mission 1's first places), the paan and the baksa at the shop, the baksa in his hand, the decorated park.
 The places are the map's landmarks (tools/osm/areas.json harsh_nagar: the user's pins).
*/

/** within this many m of the place, it is reached */
const NEAR = 4;

/** `from`: the mission to start at (a test start, from the Testing menu): Vicky is put where the one before leaves him */
export async function stage2(d: Director, ramu: Ramu, map: MapData, hooks: StoryHooks, from = 1): Promise<void> {
  const lm = map.landmarks;
  const tank = lm.water_tank, paan = lm.paan_shop, park = lm.bs_park_gate;
  if (!tank || !paan || !park) throw new Error('stage 2: the Harsh Nagar map has no water_tank / paan_shop / bs_park_gate');
  const at = (p: [number, number], r = NEAR) => (x: number, z: number) => Math.hypot(x - p[0], z - p[1]) < r;
  // the compound's gate: on the way from the tank to the road (until the tank and its compound are built, a spot
  // between the tank and the road, toward the paan shop)
  const gate: [number, number] = [tank[0] + (paan[0] - tank[0]) * 0.12, tank[1] + 30];

  if (from <= 1) {
    await d.mission(1, 'm.s2.paan', [
      { at: gate, hint: 'm.s2.paan.h1', done: (x, z) => at(gate, 8)(x, z) || !at(tank, 24)(x, z) },   // (or anywhere out of the compound)
      { at: paan, hint: 'm.s2.paan.h2', done: at(paan, 3) },
    ]);
    hooks.step(1);
  } else ramu.standAt(paan[0] + 2, paan[1] + 2);

  await d.mission(2, 'm.s2.park', [{ at: park, hint: 'm.s2.park.h1', done: at(park, 6) }]);
  hooks.step(2);
  await hooks.done('story.s2.part1', true);
}
