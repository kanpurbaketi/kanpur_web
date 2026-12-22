/*
 What differs between the parts of Kanpur a stage can play in (plans/11-stage2-lallan.md, step 3).
   moti_jheel   stage 1 and roaming free: the mela, its route from the Shivaji Putla gate, the crowd three times a street's
   harsh_nagar  stage 2: Lallan's water tank, the paan shop on Chandra Gupta Road, Brijendra Swaroop Park dressed for the programme (all three built here);
                Benajhabar Road as it is, divided under the metro (src/world/dualRoads.ts), and old bazaar arcades among its shops;
                Chandra Gupta Road's market from the paan shop to the lights (src/world/chandraGupta.ts)
 main.ts picks the site by the map's area; a part of the city grid (src/game/parts.ts) has none of these and gets the
 defaults. The mela's own checks in src/world (melaSite.ts inMela and its users) stay where they are: the mela is only
 in the Moti Jheel map, and they already ask for it by area.
*/
import * as THREE from 'three';
import { BsPark } from './bsPark';
import { dressHarshNagar, harshNagarGround } from './harshNagar';
import { AtalGhat } from './atalGhat';
import { approachLine, buildGhatRoad } from './ghatRoad';
import { buildPylons, towerSpots } from './pylons';
import { pointInPoly } from './types';
import { Barrage } from './barrage';
import { KohnaThana } from './kohnaThana';
import { Ganga, LEVEL as GANGA_LEVEL } from './ganga';
import { RiverLife } from './riverLife';
import type { CityOpts, GroundTint } from './city';
import { buildChandraGupta, dressChandraGupta } from './chandraGupta';
import { buildEidgahEnd, cutEidgahRoad, woodEidgahCorner } from './eidgahEnd';
import { buildDualRoads, markOldRows, spreadDualRoads } from './dualRoads';
import type { ParkSpot } from './props';
import { PaanShop } from './paanShop';
import { PalikaStadium } from './palikaStadium';
import { centroid, type MapData, type P2 } from './types';
import { WaterTank } from './waterTank';
import { aryaGround, aryaKeepOff, buildAryaNagar, dressAryaNagar } from './aryaNagarRoad';
import { buildRidePlaces, dressRide, rideGround, rideKeepOff } from './lallanRide';
import { buildSisamau, dressSisamau, sisamauGround, sisamauKeepOff } from './sisamauBazar';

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
  /** where the street detail plants no street trees (`tree`) or poles (`pole`) */
  keepOff?(): (x: number, z: number, what: 'tree' | 'pole') => boolean;
  /** ways people walk that are no street of the map's (Pedestrians.addWalks): after build */
  walks?(): { pts: [number, number][]; y: number }[];
  /** how the city is drawn here (src/world/city.ts CityOpts) */
  city?: CityOpts;
  /** the site's own structures (stage 2: the water tank), built once the map is in; `pillars`: the metro's piers */
  build?(map: MapData, ctx: { pillars: P2[] }): SiteBuild | null;
}

/** what a site builds: its meshes, and what Ramu walks on and into; `tank` for the story */
export interface SiteBuild {
  group: THREE.Group;
  walls: { ring: [number, number][]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean }[];
  floors: ((x: number, z: number) => number | null)[];
  tank?: WaterTank;
  paan?: PaanShop;
  park?: BsPark;
  /** Palika Stadium, up the lane (stage 2, part 3) */
  stadium?: PalikaStadium;
  /** the Ganga at Atal Ghat (stage 3): its banks and bed are the ground there (World.ground) */
  ganga?: Ganga;
  /** stage 3: the ghat and the barrage */
  ghat?: AtalGhat;
  barrage?: Barrage;
  /** stage 3: Thana Kohna, where the boy is taken */
  thana?: KohnaThana;
  /** what moves on its own every frame (the river's ripples) */
  update?(dt: number): void;
  /** vehicles to stand at the kerb, locked (Traffic.pin) */
  parking?: ParkSpot[];
  /** street lamps of its own (the median's), for the night's lights */
  lamps?: [number, number][];
}

/** stage 3: the river's outlines, taken out of the map's water by dress (the city leaves its ground open there) */
let gangaRings: P2[][] = [];
let ghat: AtalGhat | null = null, barrage: Barrage | null = null, thana: KohnaThana | null = null;
/** the road out of the ghat to the city (ghatRoad.ts), the power line's towers */
let approach: ReturnType<typeof approachLine> = null, towers: P2[] = [];

const DEFAULT: Site = { place: 'place.moti_jheel', crowd: 1, mela: false, spawn: () => null };

const SITES: Record<string, Site> = {
  moti_jheel: { place: 'place.moti_jheel', crowd: 3, mela: true, spawn: () => null },
  harsh_nagar: {
    place: 'place.harsh_nagar', crowd: 1, mela: false,
    dress: (map) => { cutEidgahRoad(map); PalikaStadium.dress(map); spreadDualRoads(map); markOldRows(map); dressChandraGupta(map); dressHarshNagar(map); woodEidgahCorner(map); dressAryaNagar(map); dressRide(map); dressSisamau(map); },
    city: { twinViaduct: true, arcades: 0.4 },
    ground: harshNagarGround,
    clear: (map) => { const park = BsPark.ground(map), stadium = PalikaStadium.ground(); return (x, z) => stadium(x, z) || !!park?.(x, z) || aryaGround(x, z) || rideGround(x, z) || sisamauGround(x, z); },
    keepOff: () => { const stadium = PalikaStadium.keepOff(); return (x, z, what) => stadium(x, z, what) || aryaKeepOff(x, z, what) || rideKeepOff(x, z) || sisamauKeepOff(x, z); },
    // up on the water tank's roof (stage 2 starts there)
    spawn: (_map, built) => { const s = built?.tank?.roofSpot; return s ? [s.x, s.z, s.y] : null; },
    build: (map, ctx) => {
      const t = map.landmarks.water_tank;
      if (!t) return null;
      const tank = new WaterTank(t[0], t[1]);
      const paan = PaanShop.fromMap(map) ?? undefined;
      const park = BsPark.fromMap(map) ?? undefined;
      const group = new THREE.Group();
      group.add(tank.group);
      if (paan) group.add(paan.group);
      if (park) group.add(park.group);
      const stadium = new PalikaStadium();
      group.add(stadium.group);
      // the divided road's median, its walls and parked cars: clear of the park's ground and the story's places
      const spots = [t, map.landmarks.paan_shop, map.landmarks.bs_park_gate].filter((p): p is [number, number] => !!p);
      const roads = buildDualRoads(map, ctx.pillars, BsPark.ground(map), spots);
      group.add(roads.group);
      const cg = buildChandraGupta(map);
      if (cg) group.add(cg.group);
      const end = buildEidgahEnd();
      group.add(end.group);
      const arya = buildAryaNagar();                       // the way to the ATM: BS Park Lane past the stadium, Sabzi Mandi Road
      group.add(arya.group);
      const ride = buildRidePlaces();                     // stage 4's ride with Bips: the parking, her house, the chai tapri
      group.add(ride.group);
      const bazaar = buildSisamau();                      // Sisamau Bazar: the lanes the police van is lost in
      group.add(bazaar.group);
      return {
        group, walls: [...tank.walls, ...(paan?.walls ?? []), ...(park?.walls ?? []), ...stadium.walls, ...roads.walls, ...(cg?.walls ?? []), ...end.walls, ...arya.walls, ...ride.walls, ...bazaar.walls], floors: [...tank.floors, ...(park?.floors ?? []), ...stadium.floors],
        tank, paan, park, stadium, parking: roads.parking, lamps: [...roads.lamps, ...(cg?.lamps ?? [])],
      };
    },
  },
};

SITES.atal_ghat = {
  place: 'place.atal_ghat', crowd: 1.5, mela: false,
  // the river out of the city's water (its own, deep), the ghat and the barrage placed from it, the map's houses off their ground
  dress: (map) => {
    gangaRings = Ganga.take(map);
    ghat = AtalGhat.fromMap(map, gangaRings);
    if (import.meta.env.DEV) (window as unknown as { __ghat: unknown }).__ghat = ghat;
    barrage = Barrage.fromMap(map);
    thana = KohnaThana.fromMap(map);
    approach = ghat ? approachLine(map, ghat.at(-27, -64)) : null;
    towers = towerSpots(map);
    const off = (x: number, z: number) => !!ghat?.grounds(x, z) || !!barrage?.steep(x, z) || towers.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 9);
    // (the thana: any house with a corner in its compound goes, not only those centred in it)
    map.buildings = map.buildings.filter((b) => { const [x, z] = centroid(b.pts); return !off(x, z) && !b.pts.some(([px, pz]) => thana?.grounds(px, pz)); });
  },
  get city() { return { holes: gangaRings }; },
  // people on the ghat (along the river's side of the promenade, along its middle, across between them, and in the
  // parking) and on the barrage's two footpaths
  walks: () => {
    const out: { pts: P2[]; y: number }[] = [];
    if (ghat) {
      const G = (u: number, v: number): P2 => ghat!.at(u, v);
      // (clear of the lamps and benches by the edge, between the two rows of planters, across where the rows have gaps)
      // (the river's side stops short of the hall at the far end)
      const EDGE = -10, MID = -24.3, xs = [-46, -19, -8.5, 11, 24];
      out.push({ pts: xs.map((u) => G(u, EDGE)), y: 0.04 }, { pts: [...xs, 45, 56].map((u) => G(u, MID)), y: 0.04 });
      for (const u of xs.slice(1)) out.push({ pts: [G(u, EDGE), G(u, MID)], y: 0.04 });
      out.push({ pts: [G(-36, -50), G(-18, -50), G(2, -50), G(20, -50)], y: 0.04 });
    }
    if (barrage) for (const t of [-5.1, 13.5]) {
      const pts: P2[] = [];
      for (let s = 6; s < barrage.length - 6; s += 50) pts.push(barrage.at(s, t));
      pts.push(barrage.at(barrage.length - 6, t));
      out.push({ pts, y: 0.2 });
    }
    return out;
  },
  clear: () => (x, z) => !!ghat?.grounds(x, z) || !!barrage?.steep(x, z) || !!thana?.grounds(x, z) || towers.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 8),
  // the street's own poles and trees off the approach road (ghatRoad.ts dresses it) and the towers' feet
  keepOff: () => (x, z) => towers.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 8) || (!!approach && nearLine(approach.pts, x, z) < approach.w / 2 + 14),
  // on the ghat's promenade by the tea stall (the river in front)
  spawn: (map) => { const t = ghat?.spots.tea; if (t) return [t[0], t[1], 0]; const g = map.landmarks.atal_ghat; return g ? [g[0], g[1], 0] : null; },
  build: (map) => {
    // the river runs to the barrage (the ghat is upstream of it): hard, by the gates
    const flow: P2 = barrage ? [-barrage.p[0], -barrage.p[1]] : [0.8, 0.6];
    const ganga = new Ganga(gangaRings, (x, z) => !!barrage?.steep(x, z) || !!ghat?.steep(x, z), [flow[0] * 0.95, flow[1] * 0.95]);
    const group = new THREE.Group();
    group.add(ganga.group);
    // its stones, reeds, weed, fish and birds: along the bank from the barrage to past the ghat, and the water between
    const life = ghat && barrage ? new RiverLife({
      heightAt: (x, z) => ganga.heightAt(x, z), onRiver: (x, z) => ganga.onRiver(x, z), level: GANGA_LEVEL, shore: ganga.shore, flow,
      keepOff: (x, z) => barrage!.steep(x, z) || ghat!.steep(x, z) || ghat!.land(x, z),
      line: [ghat.at(60, 20), ghat.at(5, 30), barrage.at(40, 60)], reach: 210,
    }) : null;
    if (life) group.add(life.group);
    if (ghat) group.add(ghat.group);
    if (barrage) group.add(barrage.group);
    if (thana) group.add(thana.group);
    const pylons = buildPylons(map, (x, z) => gangaRings.some((r) => pointInPoly(x, z, r)));
    group.add(pylons.group);
    const road = approach && ghat ? buildGhatRoad(map, approach, (x, z) => ghat!.grounds(x, z) || towers.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 7)) : null;
    if (road) group.add(road.group);
    return {
      group, walls: [...(ghat?.walls ?? []), ...(barrage?.walls ?? []), ...(thana?.walls ?? []), ...pylons.walls, ...(road?.walls ?? []), ...(life?.walls ?? [])], floors: [...(ghat?.floors ?? [])], ganga, ghat: ghat ?? undefined, barrage: barrage ?? undefined,
      lamps: road?.lamps ?? [],
      thana: thana ?? undefined,
      update: (dt) => { ganga.update(dt); ghat?.update(dt); barrage?.update(dt); life?.update(dt); },
    };
  },
};

/** distance from (x, z) to a polyline */
function nearLine(pts: P2[], x: number, z: number): number {
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return d;
}

export const siteOf = (area: string): Site => SITES[area] ?? DEFAULT;
