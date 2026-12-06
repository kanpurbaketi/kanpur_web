/*
 What differs between the parts of Kanpur a stage can play in (plans/11-stage2-vicky.md, step 3).
   moti_jheel   stage 1 and roaming free: the mela, its route from the Shivaji Putla gate, the crowd three times a street's
   harsh_nagar  stage 2: Vicky's water tank, the paan shop on Chandra Gupta Road, Brijendra Swaroop Park dressed for the programme (all three built here)
 main.ts picks the site by the map's area; a part of the city grid (src/game/parts.ts) has none of these and gets the
 defaults. The mela's own checks in src/world (melaSite.ts inMela and its users) stay where they are: the mela is only
 in the Moti Jheel map, and they already ask for it by area.
*/
import * as THREE from 'three';
import { BsPark } from './bsPark';
import { dressHarshNagar, harshNagarGround } from './harshNagar';
import type { GroundTint } from './city';
import { PaanShop } from './paanShop';
import type { MapData } from './types';
import { WaterTank } from './waterTank';

export interface Site {
  /** the i18n key of the place's name (loading page, profile) */
  place: string;
  /** the street crowd, times a plain street's */
  crowd: number;
  /** the stage-1 world: the mela, its route, the Nagar Nigam, the cart keepers and the line at the gate */
  mela: boolean;
  /** where the player starts when nothing else says (x, z, and how high), or null: by the Moti Jheel metro (the old default) */
  spawn(map: MapData, built: SiteBuild | null): [number, number, number] | null;
  /** what the map leaves out, added to it before the city is built (Harsh Nagar: the water works' woods and basins) */
  dress?(map: MapData): void;
  /** the bare ground's colour, point by point (after dress); none: one dusty colour */
  ground?(map: MapData): GroundTint | null;
  /** ground kept clear of the city's trees (a site's own things stand there), true: clear; none: trees everywhere */
  clear?(map: MapData): ((x: number, z: number) => boolean) | null;
  /** the site's own structures (stage 2: the water tank), built once the map is in */
  build?(map: MapData): SiteBuild | null;
}

/** what a site builds: its meshes, and what Ramu walks on and into; `tank` for the story */
export interface SiteBuild {
  group: THREE.Group;
  walls: { ring: [number, number][]; h: number; base: number; camH: number; thin: boolean }[];
  floors: ((x: number, z: number) => number | null)[];
  tank?: WaterTank;
  paan?: PaanShop;
  park?: BsPark;
}

const DEFAULT: Site = { place: 'place.moti_jheel', crowd: 1, mela: false, spawn: () => null };

const SITES: Record<string, Site> = {
  moti_jheel: { place: 'place.moti_jheel', crowd: 3, mela: true, spawn: () => null },
  harsh_nagar: {
    place: 'place.harsh_nagar', crowd: 1, mela: false,
    dress: dressHarshNagar,
    ground: harshNagarGround,
    clear: (map) => BsPark.ground(map),
    // up on the water tank's roof (stage 2 starts there)
    spawn: (_map, built) => { const s = built?.tank?.roofSpot; return s ? [s.x, s.z, s.y] : null; },
    build: (map) => {
      const t = map.landmarks.water_tank;
      if (!t) return null;
      const tank = new WaterTank(t[0], t[1]);
      const paan = PaanShop.fromMap(map) ?? undefined;
      const park = BsPark.fromMap(map) ?? undefined;
      const group = new THREE.Group();
      group.add(tank.group);
      if (paan) group.add(paan.group);
      if (park) group.add(park.group);
      return { group, walls: [...tank.walls, ...(paan?.walls ?? []), ...(park?.walls ?? [])], floors: [...tank.floors, ...(park?.floors ?? [])], tank, paan, park };
    },
  },
};

export const siteOf = (area: string): Site => SITES[area] ?? DEFAULT;
