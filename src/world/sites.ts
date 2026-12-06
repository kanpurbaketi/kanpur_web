/*
 What differs between the parts of Kanpur a stage can play in (plans/11-stage2-vicky.md, step 3).
   moti_jheel   stage 1 and roaming free: the mela, its route from the Shivaji Putla gate, the crowd three times a street's
   harsh_nagar  stage 2: Vicky's water tank, the paan shop on Chandra Gupta Road, Brijendra Swaroop Park
 main.ts picks the site by the map's area; a part of the city grid (src/game/parts.ts) has none of these and gets the
 defaults. The mela's own checks in src/world (melaSite.ts inMela and its users) stay where they are: the mela is only
 in the Moti Jheel map, and they already ask for it by area.
*/
import type { MapData } from './types';

export interface Site {
  /** the i18n key of the place's name (loading page, profile) */
  place: string;
  /** the street crowd, times a plain street's */
  crowd: number;
  /** the stage-1 world: the mela, its route, the Nagar Nigam, the cart keepers and the line at the gate */
  mela: boolean;
  /** where the player starts when nothing else says (x, z), or null: by the Moti Jheel metro (the old default) */
  spawn(map: MapData): [number, number] | null;
}

const DEFAULT: Site = { place: 'place.moti_jheel', crowd: 1, mela: false, spawn: () => null };

const SITES: Record<string, Site> = {
  moti_jheel: { place: 'place.moti_jheel', crowd: 3, mela: true, spawn: () => null },
  harsh_nagar: {
    place: 'place.harsh_nagar', crowd: 1, mela: false,
    // at the foot of the water tank, on the road side (until the tank is built: then up on its top, stage 2's start)
    spawn: (map) => { const t = map.landmarks.water_tank; return t ? [t[0] + 4, t[1] + 12] : null; },
  },
};

export const siteOf = (area: string): Site => SITES[area] ?? DEFAULT;
