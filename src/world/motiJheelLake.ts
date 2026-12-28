import * as THREE from 'three';
import { walkAlong } from './city';
import { Bulbs, FEST, Geo, banner, bannerMat, litMat, rnd } from './geo';
import { makeGroundMaterial } from './ground';
import { MeshBuilder, offsetLines } from './meshBuilder';
import { NIGHT } from './night';
import type { SolidRing, Solid } from './solid';
import { pointInPoly, signedArea, type MapData, type P2 } from './types';

/*
 Moti Jheel and Kargil Park (the first of Kanpur's places built from references, 2026-12-28): the lake beside the mela's
 ground, as it is seen in walks through it filmed by visitors (YouTube: "Moti Jheel & Kargil Park Kanpur", "Kargil Park |
 Motijheel Kanpur ... Swami Vivekananda Statue | Full Tour", "Moti Jheel | Kargil Park | Nagar Nigam, Kanpur", "Japanese
 Garden Kanpur") and placed from OpenStreetMap's outlines of the two sheets of water and of the park:

   the banks      red sandstone coping, a stone balustrade round both sheets of water, a walk of grey paving with a red
                  tile band, lamp posts with white globes, benches, clipped shrubs, royal palms
   the platform   the square of land out in the lake (the map's notch in its east bank, with its neck): paved in red
                  stone; in its middle Swami Vivekananda, in saffron, arms folded, under a canopy on four white fluted
                  columns with a small dome
   the gate       "जय जवान द्वार", the arch on the road side: white piers, the red band, KARGIL PARK over it
   the boundary   a low wall with an iron grille between pillars
   on the water   swan pedal boats and plain ones going round slowly; white geese on the west bank and in the water
   the south end  a children's playground: the painted kerb, swings, a slide, a climbing dome, a see-saw, a roundabout
   elsewhere      a round fountain basin with steel rails at the north end, the boating counter by the neck, a plaque stone

 Outsides and scenery: nobody rides the boats. Names on boards are the places' own; nothing here is a shop.
*/

const RED = '#a9543f', RED_D = '#8f4233', PINK = '#c8907c', PAVE = '#b6b0a4', TILE = '#9a4a3a', WHITE = '#efeae0', IRON = '#2c3530', GREEN = '#2f5d3a';
const C = (h: string): THREE.Color => new THREE.Color(h);
const closed = (pts: P2[]): P2[] => [...pts, pts[0]];
const centroid = (pts: P2[]): P2 => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

/** the park's ground in the map: Kargil Park's outline (it holds both sheets of water) */
const parkRing = (map: MapData): P2[] | null => map.parks.find((p) => p.name === 'Kargil Park')?.pts ?? null;

/** before the city is built: the map's boxes standing inside the park are taken out (what stands there is drawn here) */
export function clearMotiJheelLake(map: MapData): void {
  const ring = map.area === 'moti_jheel' ? parkRing(map) : null;
  if (!ring) return;
  map.buildings = map.buildings.filter((b) => { const [x, z] = centroid(b.pts); return !pointInPoly(x, z, ring); });
  // its trees: none scattered by the city (they stood on the walk and on the statue's square); planted here instead, on the
  // lawns behind the walk, away from the gate, the square, the fountain and the children's ground
  const park = map.parks.find((p) => p.name === 'Kargil Park')!;
  park.kind = 'woods';
  map.furniture = map.furniture.filter((f) => !(f.t === 'tree' && pointInPoly(f.p[0], f.p[1], ring)));
  const waters = map.water.filter((w) => pointInPoly(...centroid(w.pts), ring)).map((w) => w.pts);
  const L = layout(map);
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 8.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 8.5) {
    const px = x + rnd(x * 1.7 + z) * 5, pz = z + rnd(x - z * 2.3) * 5;
    if (rnd(px * 3.1 + pz * 0.7) > 0.72 || !pointInPoly(px, pz, ring) || edgeDist(px, pz, ring) < 2.5) continue;
    if (waters.some((w) => pointInPoly(px, pz, w) || edgeDist(px, pz, w) < 11.5)) continue;
    if (L && L.keep.some(([cx, cz, r]) => Math.hypot(px - cx, pz - cz) < r)) continue;
    map.furniture.push({ t: 'tree', p: [px, pz], src: 'moti_jheel_lake' });
  }
}

/** how far (x, z) is from a ring's edge */
function edgeDist(x: number, z: number, ring: P2[]): number {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
/** the ring's westmost (side -1) or eastmost (+1) crossing of the line z */
function sideX(ring: P2[], z: number, side: number): number {
  let best = -side * Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    if ((az - z) * (bz - z) > 0 || az === bz) continue;
    const x = ax + (bx - ax) * (z - az) / (bz - az);
    if (side * (x - best) > 0) best = x;
  }
  return best;
}

interface Layout { lake: P2[]; south: P2[] | null; park: P2[]; sq: [number, number, number, number] | null; gate: P2; fountain: P2; play: P2 | null; boat: P2 | null; keep: [number, number, number][] }
/** where each thing stands, from the map's outlines */
function layout(map: MapData): Layout | null {
  const lake = map.water.find((w) => w.name === 'Moti Jheel')?.pts, park = parkRing(map);
  if (!lake || !park) return null;
  const south = map.water.find((w) => w.name !== 'Moti Jheel' && pointInPoly(...centroid(w.pts), park))?.pts ?? null;
  // the square of land out in the lake: the points of the notch in the east bank
  const n = lake.filter(([x, z]) => x > -370 && x < -330 && z > 245 && z < 285);
  const sq: Layout['sq'] = n.length >= 4 ? [Math.min(...n.map((p) => p[0])), Math.max(...n.map((p) => p[0])), Math.min(...n.map((p) => p[1])), Math.max(...n.map((p) => p[1]))] : null;
  const zs = lake.map((p) => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const gz = sq ? sq[3] + 20 : (z0 + z1) / 2, gate: P2 = [sideX(park, gz, 1), gz];
  const fz = z0 + (z1 - z0) * 0.3, fountain: P2 = [(sideX(lake, fz, -1) + sideX(park, fz, -1)) / 2 - 3.5, fz];
  const play: P2 | null = south ? [centroid(south)[0] - 2, Math.max(...south.map((p) => p[1])) + 16.5] : null;
  const boat: P2 | null = sq ? [sideX(lake, sq[2] - 14, 1) + 12.5, sq[2] - 14] : null;
  const keep: Layout['keep'] = [[gate[0] - 6, gate[1], 11], [fountain[0], fountain[1], 10]];
  if (sq) keep.push([(sq[0] + sq[1]) / 2, (sq[2] + sq[3]) / 2, 24]);
  if (play) keep.push([play[0] - 14, play[1], 13], [play[0], play[1], 13], [play[0] + 14, play[1], 13]);
  if (boat) keep.push([boat[0], boat[1], 7]);
  return { lake, south, park, sq, gate, fountain, play, boat, keep };
}

interface Boat { g: THREE.Group; cx: number; cz: number; rx: number; rz: number; w: number; a0: number }
interface Goose { g: THREE.Group; x: number; z: number; r: number; w: number; a0: number }

export class MotiJheelLake {
  readonly group = new THREE.Group();
  private mb = new MeshBuilder();
  private geo = new Geo();
  private bulbs = new Bulbs();
  private solid: Solid[] = [];
  private rings: SolidRing[] = [];
  private boats: Boat[] = [];
  private geese: Goose[] = [];
  private gateAt: P2 = [0, 0];

  /** null where there is no Moti Jheel (any other part of the city) */
  static make(map: MapData): MotiJheelLake | null {
    if (map.area !== 'moti_jheel') return null;
    const L = layout(map);
    return L ? new MotiJheelLake(L) : null;
  }

  private constructor(L: Layout) {
    const { lake, south, park } = L;
    this.gateAt = L.gate;
    this.bank(lake, 1);
    if (south) this.bank(south, 2);
    if (L.sq) { const [x0, x1, z0, z1] = L.sq; this.platform((x0 + x1) / 2 - 2, (z0 + z1) / 2, x1 - x0 - 3, z1 - z0); }
    if (L.boat) this.boating(L.boat[0], L.boat[1]);
    this.boundary(park, L.gate);
    this.gate(L.gate[0], L.gate[1]);
    this.plaque(L.gate[0] - 5.5, L.gate[1] + 6.5);
    this.fountain(L.fountain[0], L.fountain[1]);
    if (L.play) this.playground(L.play[0], L.play[1]);
    this.afloat(lake, south);

    const ground = new THREE.Mesh(this.mb.build(), makeGroundMaterial());
    ground.receiveShadow = true;
    const things = new THREE.Mesh(this.geo.build(), litMat({ roughness: 0.82, metalness: 0.04 }));
    things.castShadow = things.receiveShadow = true;
    things.userData.solid = this.solid;
    things.userData.solidRings = this.rings;
    this.group.add(ground, things, this.bulbs.object(0.9));
  }

  // ---------------------------------------------------------------------------------------------------- the banks
  /** round one sheet of water: the coping, the balustrade, the walk, lamps, benches, shrubs, palms */
  private bank(pts: P2[], seed: number): void {
    const ring = closed(pts), out = signedArea(pts) > 0 ? 1 : 0;
    const at = (d: number): P2[] => offsetLines(ring, d)[out];
    const { mb, geo } = this;
    mb.slab(at(0.55), 1.1, -0.5, 0.42, C(RED));                     // the coping over the water
    mb.ribbon(at(4.2), 5.6, 0.06, C(PAVE));                         // the walk
    mb.ribbon(at(6.75), 0.5, 0.07, C(TILE));                        // its red band
    mb.ribbon(at(1.75), 0.5, 0.07, C(TILE));
    // the balustrade: square posts, two rails, small balusters between
    const rail = at(1.15);
    walkAlong(rail, 2.4, (x, z, dx, dz) => {
      const ry = Math.atan2(dx, dz);
      geo.box(x, 0.6, z, 0.24, 1.2, 0.24, PINK, ry);
      geo.box(x, 1.24, z, 0.32, 0.08, 0.32, RED_D, ry);
    }, 0.1);
    walkAlong(rail, 0.48, (x, z, dx, dz) => geo.box(x, 0.56, z, 0.07, 0.62, 0.07, PINK, Math.atan2(dx, dz)), 0.3);
    mb.slab(rail, 0.2, 0.9, 1.02, C(RED));
    mb.slab(rail, 0.16, 0.16, 0.26, C(RED));
    this.rings.push({ ring: rail, h: 1.15, thin: true });
    // lamps and benches, in turn along the outside of the walk; a shrub between them; a palm now and then
    let n = 0;
    walkAlong(at(7.7), 12, (x, z, dx, dz) => {
      const ry = Math.atan2(dx, dz), k = n++;
      if (k % 2 === 0) this.lamp(x, z);
      else if (k % 4 === 1) this.bench(x, z, ry);
      else { geo.sphere(x, 0.5, z, 0.62, '#3f7a3d', 1, 0.85, 1); geo.sphere(x + dz * 0.5, 0.42, z - dx * 0.5, 0.45, '#4b8a44'); }
    }, 5);
    walkAlong(at(9.6), 27, (x, z) => { if (Math.hypot(x - this.gateAt[0] + 5, z - this.gateAt[1]) > 9) this.palm(x, z, rnd(x * 0.7 + z * 1.3 + seed)); }, 11);
  }

  /** a lamp post: dark green, a white globe (lit at night) */
  private lamp(x: number, z: number, h = 3.9): void {
    this.geo.cyl(x, 0, z, 0.11, 0.5, GREEN, 8, 0.08).cyl(x, 0.5, z, 0.055, h - 0.5, GREEN, 6);
    this.geo.sphere(x, h + 0.2, z, 0.24, NIGHT ? '#fff4d0' : '#f4f1e6');
    if (NIGHT) this.bulbs.add(x, h + 0.2, z, '#ffe2a8', -1, 5);
    this.solid.push([x, z, 0.12, h]);
  }

  /** a park bench: wooden slats on iron ends, its back to the outside */
  private bench(x: number, z: number, ry: number): void {
    const g = this.geo, c = Math.cos(ry), s = Math.sin(ry);
    for (const u of [-0.75, 0.75]) g.box(x + s * u, 0.25, z + c * u, 0.06, 0.5, 0.5, IRON, ry);
    for (const v of [-0.14, 0, 0.14]) g.box(x + c * v, 0.47, z - s * v, 0.11, 0.035, 1.7, '#8a6238', ry);
    for (const y of [0.68, 0.84]) g.box(x + c * 0.24, y, z - s * 0.24, 0.035, 0.1, 1.7, '#8a6238', ry);
    this.solid.push([x, z, 0.5, 0.9]);
  }

  /** a royal palm: a grey ringed trunk swelling at its middle, a green crown shaft, drooping fronds */
  private palm(x: number, z: number, h01: number): void {
    const g = this.geo, H = 7 + h01 * 4;
    g.cyl(x, 0, z, 0.3, H * 0.55, '#a39d92', 8, 0.24).cyl(x, H * 0.55, z, 0.24, H * 0.3, '#a8a297', 8, 0.17).cyl(x, H * 0.85, z, 0.17, H * 0.15, '#5f9a4c', 8, 0.11);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + h01 * 5, L = 2.7 + rnd(i + h01 * 9) * 1.0;
      const tip = new THREE.Vector3(x + Math.sin(a) * L, H + 0.1 - (i % 3) * 0.75, z + Math.cos(a) * L), mid = new THREE.Vector3(x + Math.sin(a) * L * 0.5, H + 0.95 - (i % 3) * 0.15, z + Math.cos(a) * L * 0.5);
      g.rod(new THREE.Vector3(x, H, z), mid, 0.045, '#3f7d3a', 4).rod(mid, tip, 0.03, '#3f7d3a', 4);
      // the leaflets: a flat blade along each half
      const m = new THREE.Matrix4().lookAt(mid, tip, new THREE.Vector3(0, 1, 0)).setPosition(mid.clone().lerp(tip, 0.5));
      g.add(new THREE.BoxGeometry(0.42, 0.02, L * 0.52), '#4a8f40', m);
      const m2 = new THREE.Matrix4().lookAt(new THREE.Vector3(x, H, z), mid, new THREE.Vector3(0, 1, 0)).setPosition(new THREE.Vector3(x, H, z).lerp(mid, 0.55));
      g.add(new THREE.BoxGeometry(0.36, 0.02, L * 0.5), '#458a3c', m2);
    }
    this.solid.push([x, z, 0.3, H]);
  }

  // ------------------------------------------------------------------------------------------------- the platform
  /** the square in the lake: paved red; the canopy and the statue at (cx, cz) */
  private platform(cx: number, cz: number, w: number, d: number): void {
    const { mb, geo } = this;
    mb.polygon([[cx - w / 2 + 1, cz - d / 2 + 1], [cx + w / 2 + 12, cz - d / 2 + 1], [cx + w / 2 + 12, cz + d / 2 - 1], [cx - w / 2 + 1, cz + d / 2 - 1]], 0.075, C('#b0604a'));
    for (let i = -2; i <= 2; i++) mb.ribbon([[cx - w / 2 + 1.5, cz + i * 4.2], [cx + w / 2 - 1.5, cz + i * 4.2]], 0.16, 0.085, C('#d8c8b0'));
    for (let i = -2; i <= 2; i++) mb.ribbon([[cx + i * 4.2, cz - d / 2 + 1.5], [cx + i * 4.2, cz + d / 2 - 1.5]], 0.16, 0.085, C('#d8c8b0'));
    // the plinth, two steps
    geo.box(cx, 0.18, cz, 8.4, 0.36, 8.4, RED).box(cx, 0.54, cz, 7.2, 0.36, 7.2, RED_D);
    this.solid.push([cx, cz, 3.6, 0.72]);
    // four fluted columns
    const TOP = 6.1;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = cx + sx * 2.75, z = cz + sz * 2.75;
      geo.box(x, 0.98, z, 0.95, 0.52, 0.95, RED).cyl(x, 1.24, z, 0.36, TOP - 1.6, WHITE, 14, 0.3);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; geo.cyl(x + Math.sin(a) * 0.31, 1.3, z + Math.cos(a) * 0.31, 0.045, TOP - 1.75, '#dcd6ca', 4, 0.04); }
      geo.box(x, TOP - 0.2, z, 0.9, 0.34, 0.9, RED);
    }
    // the roof: a deep red slab, a white soffit ring, a stepped top, the drum, the dome and its finial
    geo.box(cx, TOP + 0.3, cz, 8.0, 0.6, 8.0, RED).box(cx, TOP - 0.03, cz, 6.6, 0.08, 6.6, WHITE).box(cx, TOP + 0.72, cz, 8.5, 0.24, 8.5, RED_D);
    geo.box(cx, TOP + 1.05, cz, 4.4, 0.45, 4.4, RED).cyl(cx, TOP + 1.27, cz, 1.75, 0.75, PINK, 8);
    geo.sphere(cx, TOP + 2.0, cz, 1.7, RED, 1, 0.78, 1).cyl(cx, TOP + 3.2, cz, 0.2, 0.4, '#d8b24a', 8, 0.08).sphere(cx, TOP + 3.75, cz, 0.2, '#d8b24a').cyl(cx, TOP + 3.9, cz, 0.05, 0.5, '#d8b24a', 5, 0.01);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) geo.cyl(cx + sx * 3.6, TOP + 0.84, cz + sz * 3.6, 0.2, 0.55, PINK, 6, 0.06);
    // Swami Vivekananda: on his pedestal, in robe and turban, arms folded, facing the bank (east)
    const SAF = '#d28a1e', SAF_D = '#b9741a';
    geo.box(cx, 1.22, cz, 1.7, 1.0, 1.7, WHITE).box(cx, 1.78, cz, 1.9, 0.12, 1.9, RED_D).box(cx + 0.86, 1.25, cz, 0.03, 0.55, 1.1, '#23262b');
    const y0 = 1.84;
    geo.cyl(cx, y0, cz, 0.46, 1.35, SAF, 10, 0.34);                      // the robe to the waist
    geo.cyl(cx, y0 + 1.35, cz, 0.34, 0.62, SAF, 10, 0.38);               // the chest
    geo.sphere(cx, y0 + 1.98, cz, 0.4, SAF, 1.05, 0.45, 0.8);            // the shoulders
    geo.box(cx + 0.3, y0 + 1.5, cz, 0.2, 0.2, 0.74, SAF_D);              // the folded arms
    for (const s of [-1, 1]) geo.cyl(cx + 0.08, y0 + 1.42, cz + s * 0.43, 0.105, 0.5, SAF_D, 6, 0.1);
    geo.cyl(cx, y0 + 2.05, cz, 0.1, 0.16, SAF, 6).sphere(cx, y0 + 2.36, cz, 0.21, SAF, 0.95, 1.08, 0.95);
    geo.sphere(cx - 0.02, y0 + 2.5, cz, 0.25, SAF_D, 1.0, 0.62, 1.05).cyl(cx - 0.14, y0 + 2.14, cz - 0.14, 0.05, 0.36, SAF_D, 5);   // the turban, its tail
    for (const s of [-1, 1]) geo.box(cx + 0.14, y0 + 0.03, cz + s * 0.16, 0.34, 0.08, 0.16, SAF_D);
    this.solid.push([cx, cz, 1.0, 4.6]);
    // solar lamps at the square's corners, stone seats along its sides
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.lamp(cx + sx * (w / 2 - 3), cz + sz * (d / 2 - 3), 4.6);
    for (const s of [-1, 1]) { geo.box(cx, 0.24, cz + s * (d / 2 - 3.2), 3.2, 0.48, 0.6, PINK); this.solid.push([cx, cz + s * (d / 2 - 3.2), 0.9, 0.5]); }
  }

  /** the boating counter by the neck: a low block in red stone, a board over its window, a deck on the water before it */
  private boating(x: number, z: number): void {
    const g = this.geo;
    g.box(x, 1.5, z, 6.4, 3.0, 5.0, '#b9684f').box(x, 3.1, z, 7.0, 0.22, 5.6, '#7a3a2c').box(x - 3.22, 1.55, z, 0.06, 1.1, 2.6, '#23262b').box(x - 3.5, 2.5, z, 0.9, 0.08, 3.4, '#8a4636');
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.8), bannerMat(banner(1024, 180, '#16335c', '#f4f1e6', [{ text: 'नौका विहार  ·  BOATING', size: 104, color: '#fff6d8', y: 94 }]), NIGHT ? 0.55 : 0.12));
    board.position.set(x - 3.26, 3.0, z); board.rotation.y = -Math.PI / 2;
    this.group.add(board);
    this.solid.push([x, z, 3.0, 3.2]);
    // the deck: planks out over the water, the boats tie up here
    g.box(x - 15.5, 0.46, z - 1, 7.0, 0.14, 3.2, '#8a6a48');
    for (const u of [-3, 0, 3]) for (const v of [-1.4, 1.4]) g.cyl(x - 15.5 + u, -0.6, z - 1 + v, 0.09, 1.1, '#5a4630', 6);
  }

  // ------------------------------------------------------------------------------------------- the boundary, the gate
  /** a low wall with a grille between pillars round the park, open at the gate on its east side */
  private boundary(park: P2[], gate: P2): void {
    const { mb, geo } = this;
    const ring = closed(park);
    let dir: P2 = [0, 1];
    for (let i = 0; i < ring.length - 1; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[i + 1], L = Math.hypot(bx - ax, bz - az);
      if ((az - gate[1]) * (bz - gate[1]) <= 0 && Math.abs(ax + (bx - ax) * (gate[1] - az) / (bz - az || 1) - gate[0]) < 0.5) dir = [(bx - ax) / L, (bz - az) / L];
    }
    const GAP = 5.2;
    const runs: P2[][] = [];
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t = ((gate[0] - a[0]) * (b[0] - a[0]) + (gate[1] - a[1]) * (b[1] - a[1])) / (L * L);
      const onThis = t > 0 && t < 1 && Math.hypot(a[0] + (b[0] - a[0]) * t - gate[0], a[1] + (b[1] - a[1]) * t - gate[1]) < 0.5;
      if (!onThis) { runs.push([a, b]); continue; }
      runs.push([a, [gate[0] - dir[0] * GAP, gate[1] - dir[1] * GAP]], [[gate[0] + dir[0] * GAP, gate[1] + dir[1] * GAP], b]);
    }
    for (const run of runs) {
      mb.slab(run, 0.3, 0, 0.75, C('#e6dfcf'));
      mb.slab(run, 0.36, 0.75, 0.82, C(RED_D));
      mb.slab(run, 0.05, 1.72, 1.78, C(IRON));
      walkAlong(run, 3.2, (x, z, dx, dz) => { const ry = Math.atan2(dx, dz); geo.box(x, 1.0, z, 0.42, 2.0, 0.42, '#e6dfcf', ry).box(x, 2.06, z, 0.52, 0.12, 0.52, RED_D, ry); }, 0.2);
      walkAlong(run, 0.16, (x, z) => geo.cyl(x, 0.82, z, 0.012, 0.96, IRON, 3), 0.1);
      this.rings.push({ ring: run, h: 1.9, thin: true });
    }
  }

  /** the arch on the road side: "जय जवान द्वार" on its red band, KARGIL PARK above */
  private gate(x: number, z: number): void {
    const g = this.geo, H = 5.4, HALF = 4.4;
    for (const s of [-1, 1]) {
      g.box(x, H / 2, z + s * HALF, 1.5, H, 1.5, WHITE).box(x, 0.35, z + s * HALF, 1.8, 0.7, 1.8, RED).box(x, H + 0.1, z + s * HALF, 1.8, 0.2, 1.8, RED_D);
      g.sphere(x, H + 0.55, z + s * HALF, 0.36, NIGHT ? '#fff4d0' : '#f1eee2');
      if (NIGHT) this.bulbs.add(x, H + 0.55, z + s * HALF, '#fff0c0', -1, 7);
      this.solid.push([x, z + s * HALF, 0.8, H]);
    }
    // the arch: a flat band on a shallow curve of blocks
    for (let i = -6; i <= 6; i++) { const u = i / 6, y = H - 0.55 + Math.cos(u * 1.35) * 1.45 - 0.32; g.box(x, y, z + u * (HALF - 0.4), 1.1, 0.95, 0.72, i % 2 ? WHITE : '#e4ddcd'); }
    const band = banner(1024, 150, '#b3261e', '#f4e9c8', [{ text: 'जय जवान द्वार', size: 104, color: '#ffffff', y: 80 }]);
    const name = banner(1024, 256, '#101418', '#d8b24a', [{ text: 'WELCOME TO SMART CITY KANPUR', size: 46, color: '#f4f1e6', y: 52 }, { text: 'KARGIL PARK', size: 118, color: '#ffcf3a', y: 132 }, { text: 'कारगिल पार्क  ·  मोती झील', size: 50, color: '#f4f1e6', y: 214 }]);
    for (const [tex, w, h, y] of [[band, 6.6, 0.95, H - 0.55], [name, 5.2, 1.3, H + 1.75]] as const) for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(tex, NIGHT ? 0.75 : 0.1));
      m.position.set(x + s * 0.58, y, z); m.rotation.y = s * Math.PI / 2;
      this.group.add(m);
    }
    g.box(x, H + 1.75, z, 0.1, 1.42, 5.4, '#101418');
    for (const s of [-1, 1]) g.cyl(x, H + 0.6, z + s * 2.2, 0.05, 0.6, IRON, 5);
    // the paving through it
    this.mb.ribbon([[x + 9, z], [x - 3.2, z]], 7.4, 0.065, C(PAVE));
    this.mb.ribbon([[x + 9, z - 3.5], [x - 3.2, z - 3.5]], 0.4, 0.075, C(TILE));
    this.mb.ribbon([[x + 9, z + 3.5], [x - 3.2, z + 3.5]], 0.4, 0.075, C(TILE));
  }

  /** the development authority's plaque: a red stone slab, a black panel with white lines */
  private plaque(x: number, z: number): void {
    const g = this.geo;
    g.box(x, 0.2, z, 0.9, 0.4, 2.2, RED_D).box(x, 1.45, z, 0.42, 2.1, 1.7, RED).box(x, 2.56, z, 0.56, 0.12, 1.9, RED_D).box(x + 0.22, 1.5, z, 0.02, 1.5, 1.3, '#15181c');
    for (let i = 0; i < 9; i++) g.box(x + 0.235, 2.05 - i * 0.15, z, 0.01, 0.045, 0.95 - (i % 3) * 0.18, '#e9e4d2');
    this.solid.push([x, z, 0.9, 2.6]);
  }

  // ----------------------------------------------------------------------------------------- the fountain, the playground
  /** a round basin, blue-tiled, shallow water, a steel rail round it, jets' nozzles */
  private fountain(x: number, z: number): void {
    const { geo: g, mb } = this, R = 5.2;
    mb.disc(x, z, R + 2.2, 0.065, C(PAVE), 28);
    g.add(new THREE.CylinderGeometry(R, R, 0.55, 32, 1, true), '#d9d4c8', new THREE.Matrix4().makeTranslation(x, 0.275, z));
    g.add(new THREE.RingGeometry(R - 0.3, R + 0.1, 32).rotateX(-Math.PI / 2), '#cfc9bb', new THREE.Matrix4().makeTranslation(x, 0.56, z));
    mb.disc(x, z, R - 0.25, 0.36, C('#3f9ec4'), 28);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2, r = R + 0.75;
      const p = new THREE.Vector3(x + Math.sin(a) * r, 0, z + Math.cos(a) * r), q = new THREE.Vector3(x + Math.sin(b) * r, 0, z + Math.cos(b) * r);
      g.cyl(p.x, 0, p.z, 0.03, 0.95, '#b9bfc4', 5);
      for (const y of [0.5, 0.93]) g.rod(p.clone().setY(y), q.clone().setY(y), 0.022, '#b9bfc4', 4);
    }
    g.cyl(x, 0.3, z, 0.5, 0.5, '#c9c3b6', 10, 0.3).cyl(x, 0.8, z, 0.05, 0.5, '#8d9399', 5);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.cyl(x + Math.sin(a) * 3.2, 0.34, z + Math.cos(a) * 3.2, 0.04, 0.22, '#8d9399', 5); }
    this.solid.push([x, z, R + 0.75, 0.95]);
  }

  /** the children's ground: rubber floor in red and blue, a painted kerb, swings, a slide, a climbing dome, a see-saw, a roundabout */
  private playground(cx: number, cz: number): void {
    const { geo: g, mb } = this, W = 44, D = 15;
    mb.polygon([[cx - W / 2, cz - D / 2], [cx + W / 2, cz - D / 2], [cx + W / 2, cz + D / 2], [cx - W / 2, cz + D / 2]], 0.065, C('#a84a40'));
    mb.polygon([[cx - 6, cz - D / 2 + 1.5], [cx + 7, cz - D / 2 + 1.5], [cx + 7, cz + D / 2 - 1.5], [cx - 6, cz + D / 2 - 1.5]], 0.075, C('#3a6fae'));
    // the kerb, a block of each colour in turn; open at the middle of its north side
    const kerb: P2[] = [[cx - 3, cz - D / 2], [cx - W / 2, cz - D / 2], [cx - W / 2, cz + D / 2], [cx + W / 2, cz + D / 2], [cx + W / 2, cz - D / 2], [cx + 3, cz - D / 2]];
    let n = 0;
    walkAlong(kerb, 1.0, (x, z, dx, dz) => g.box(x, 0.2, z, 0.3, 0.4, 0.96, FEST[(n++ * 3) % FEST.length], Math.atan2(dx, dz)), 0.5);
    this.rings.push({ ring: kerb, h: 0.4, thin: true });
    const pole = (a: [number, number, number], b: [number, number, number], col: string, r = 0.04): void => { g.rod(new THREE.Vector3(...a), new THREE.Vector3(...b), r, col, 5); };
    // swings: two A-frames, a bar, three seats on chains
    { const x = cx - 15, z = cz - 1, L = 5.4, H = 2.5;
      for (const s of [-1, 1]) for (const t of [-1, 1]) pole([x + s * L / 2, H, z], [x + s * L / 2 + s * 0.3, 0, z + t * 1.1], '#e9c420', 0.05);
      pole([x - L / 2, H, z], [x + L / 2, H, z], '#2f8f3f', 0.05);
      for (const u of [-1.6, 0, 1.6]) { const sw = u * 0.12; for (const t of [-0.22, 0.22]) pole([x + u + t, H, z], [x + u + t, 0.55, z + sw], '#8d9399', 0.012); g.box(x + u, 0.52, z + sw, 0.5, 0.04, 0.2, '#c0392b'); }
      this.solid.push([x - L / 2, z, 0.3, H], [x + L / 2, z, 0.3, H]); }
    // a slide: a ladder, a platform, the chute
    { const x = cx - 3, z = cz + 1.5;
      g.box(x, 1.7, z, 1.1, 0.08, 1.1, '#e9c420');
      for (const s of [-1, 1]) for (const t of [-1, 1]) pole([x + s * 0.5, 0, z + t * 0.5], [x + s * 0.5, 2.5, z + t * 0.5], '#c0392b', 0.04);
      for (let i = 1; i <= 5; i++) pole([x - 0.55 - (5 - i) * 0.16, i * 0.3, z - 0.4], [x - 0.55 - (5 - i) * 0.16, i * 0.3, z + 0.4], '#2f8f3f', 0.025);
      for (const t of [-0.4, 0.4]) pole([x - 1.35, 0, z + t], [x - 0.55, 1.7, z + t], '#2f8f3f', 0.03);
      const m = new THREE.Matrix4().makeRotationZ(-0.52).setPosition(x + 2.0, 0.92, z);
      g.add(new THREE.BoxGeometry(3.6, 0.05, 0.7), '#3a86ff', m);
      for (const t of [-0.37, 0.37]) g.add(new THREE.BoxGeometry(3.6, 0.2, 0.04), '#2a66cf', new THREE.Matrix4().makeRotationZ(-0.52).setPosition(x + 2.0, 1.02, z + t));
      this.solid.push([x, z, 0.8, 2.5], [x + 2.2, z, 0.6, 1.2]); }
    // a climbing dome: hoops of green and yellow
    { const x = cx + 4, z = cz - 2.2, R = 1.9;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI;
        for (let i = 0; i < 8; i++) {
          const t0 = (i / 8) * Math.PI, t1 = ((i + 1) / 8) * Math.PI;
          pole([x + Math.cos(t0) * R * Math.cos(a), Math.sin(t0) * R, z + Math.cos(t0) * R * Math.sin(a)], [x + Math.cos(t1) * R * Math.cos(a), Math.sin(t1) * R, z + Math.cos(t1) * R * Math.sin(a)], k % 2 ? '#e9c420' : '#2f8f3f', 0.03);
        }
      }
      for (const y of [0.7, 1.35]) { const r = Math.sqrt(R * R - y * y); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2; pole([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], '#c0392b', 0.025); } }
      this.solid.push([x, z, R * 0.8, R]); }
    // a see-saw
    { const x = cx + 12, z = cz + 2;
      g.box(x, 0.3, z, 0.3, 0.6, 0.5, '#2a66cf');
      g.add(new THREE.BoxGeometry(3.4, 0.07, 0.24), '#c0392b', new THREE.Matrix4().makeRotationZ(0.2).setPosition(x, 0.66, z));
      for (const s of [-1, 1]) pole([x + s * 1.35, 0.66 + s * 0.27, z - 0.2], [x + s * 1.35, 1.0 + s * 0.27, z + 0.2], '#e9c420', 0.02);
      this.solid.push([x, z, 0.4, 0.7]); }
    // a roundabout
    { const x = cx + 17.5, z = cz - 2, R = 1.5;
      g.cyl(x, 0.3, z, R, 0.08, '#2a66cf', 16).cyl(x, 0, z, 0.1, 1.1, '#8d9399', 6);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; pole([x, 1.05, z], [x + Math.cos(a) * R, 0.9, z + Math.sin(a) * R], '#c0392b', 0.025); pole([x + Math.cos(a) * R, 0.9, z + Math.sin(a) * R], [x + Math.cos(a) * R, 0.34, z + Math.sin(a) * R], '#c0392b', 0.025); }
      this.solid.push([x, z, R, 1.0]); }
    for (const [u, ry] of [[-20, 0], [20, 0], [0, 0]] as const) this.bench(cx + u, cz + D / 2 - 1.2, ry + Math.PI / 2);
    this.lamp(cx - W / 2 + 1, cz - D / 2 + 1); this.lamp(cx + W / 2 - 1, cz - D / 2 + 1); this.lamp(cx - W / 2 + 1, cz + D / 2 - 1); this.lamp(cx + W / 2 - 1, cz + D / 2 - 1);
  }

  // ---------------------------------------------------------------------------------------------------- on the water
  private afloat(lake: P2[], south: P2[] | null): void {
    const mat = litMat({ roughness: 0.6, metalness: 0.05 });
    const swan = (body: string, roof: string): THREE.Group => {
      const g = new Geo();
      g.box(0, 0.22, 0, 1.5, 0.44, 2.6, body).box(0, 0.5, -0.2, 1.3, 0.12, 1.5, '#e9e4d8').box(0, 0.75, -0.75, 1.2, 0.5, 0.1, body);
      for (const s of [-1, 1]) g.cyl(s * 0.6, 0.5, 0.5, 0.025, 1.25, '#d9d4c8', 4).cyl(s * 0.6, 0.5, -0.95, 0.025, 1.25, '#d9d4c8', 4);
      g.box(0, 1.78, -0.22, 1.5, 0.06, 1.8, roof);
      // the swan: a breast, a long neck curving forward, a head, an orange bill
      g.sphere(0, 0.62, 1.25, 0.5, '#f6f4ee', 0.9, 0.9, 1.1);
      const pts = [[0.9, 1.3], [1.35, 1.42], [1.8, 1.5], [2.15, 1.62], [2.3, 1.82]];
      for (let i = 0; i < pts.length - 1; i++) g.rod(new THREE.Vector3(0, pts[i][0], pts[i][1]), new THREE.Vector3(0, pts[i + 1][0], pts[i + 1][1]), 0.13 - i * 0.012, '#f6f4ee', 6);
      g.sphere(0, 2.32, 1.92, 0.17, '#f6f4ee', 1, 1, 1.25).box(0, 2.28, 2.18, 0.1, 0.07, 0.24, '#e8862a');
      const out = new THREE.Group(), m = new THREE.Mesh(g.build(), mat);
      m.castShadow = true; out.add(m);
      return out;
    };
    const pedal = (body: string): THREE.Group => {
      const g = new Geo();
      g.box(0, 0.2, 0, 1.4, 0.4, 2.3, body).box(0, 0.36, 0.7, 1.1, 0.3, 0.7, body).box(0, 0.46, -0.35, 1.1, 0.1, 0.9, '#2b2f36').box(0, 0.7, -0.78, 1.1, 0.42, 0.08, '#2b2f36');
      for (const s of [-1, 1]) g.cyl(s * 0.72, 0.1, -0.2, 0.28, 0.08, '#8d9399', 8);
      const out = new THREE.Group(), m = new THREE.Mesh(g.build(), mat);
      m.castShadow = true; out.add(m);
      return out;
    };
    const [lx] = centroid(lake), zs = lake.map((p) => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const put = (g: THREE.Group, cx: number, cz: number, rx: number, rz: number, w: number, a0: number): void => { this.group.add(g); this.boats.push({ g, cx, cz, rx, rz, w, a0 }); };
    put(swan('#2f7fd0', '#f2c230'), lx - 8, z0 + (z1 - z0) * 0.38, 22, 60, 0.035, 0.4);
    put(swan('#e0528a', '#f4f1e6'), lx - 4, z0 + (z1 - z0) * 0.3, 30, 42, -0.028, 2.6);
    put(pedal('#e9c420'), lx - 12, z0 + (z1 - z0) * 0.62, 26, 34, 0.04, 4.4);
    put(pedal('#e9c420'), lx - 2, z0 + (z1 - z0) * 0.2, 16, 22, -0.05, 1.3);
    if (south) { const [sx, sz] = centroid(south); put(swan('#2f7fd0', '#f4f1e6'), sx, sz, 22, 70, 0.03, 3.3); put(pedal('#3fae5a'), sx + 2, sz - 20, 18, 40, -0.036, 0.2); }
    // geese: white, orange bills and feet; a flock on the west bank by the walk, a few on the water
    const goose = (): THREE.Group => {
      const g = new Geo();
      g.sphere(0, 0.3, 0, 0.19, '#f8f6f0', 0.85, 0.8, 1.35).rod(new THREE.Vector3(0, 0.36, 0.2), new THREE.Vector3(0, 0.62, 0.3), 0.045, '#f8f6f0', 5).sphere(0, 0.66, 0.33, 0.06, '#f8f6f0', 1, 1, 1.2).box(0, 0.65, 0.42, 0.04, 0.03, 0.09, '#e8862a').sphere(0, 0.36, -0.26, 0.07, '#f8f6f0', 1, 0.7, 1.4);
      for (const s of [-1, 1]) g.cyl(s * 0.06, 0, 0.02, 0.012, 0.16, '#e8862a', 4).box(s * 0.06, 0.012, 0.06, 0.07, 0.015, 0.1, '#e8862a');
      const out = new THREE.Group(), m = new THREE.Mesh(g.build(), mat);
      m.castShadow = true; out.add(m);
      return out;
    };
    const wx = Math.min(...lake.map((p) => p[0]));
    for (let i = 0; i < 11; i++) {
      const g = goose(), x = wx - 9.5 - rnd(i * 3.1) * 2.6, z = z0 + (z1 - z0) * 0.52 + (i - 5) * 1.3 + rnd(i * 7.7) * 0.8;
      g.position.set(x, 0.07, z); g.rotation.y = rnd(i * 1.9) * 6.28;
      this.group.add(g);
      this.geese.push({ g, x, z, r: 0, w: 0.5 + rnd(i) * 0.6, a0: i });
    }
    for (let i = 0; i < 6; i++) {
      const g = goose();
      this.group.add(g);
      this.geese.push({ g, x: wx + 10 + i * 1.6, z: z0 + (z1 - z0) * 0.5 + (i % 3) * 3, r: 3 + i * 0.8, w: 0.11 + i * 0.012, a0: i * 1.3 });
    }
  }

  /** the boats go round, the geese paddle and peck (t: seconds) */
  update(t: number): void {
    for (const b of this.boats) {
      const a = b.a0 + t * b.w;
      b.g.position.set(b.cx + Math.sin(a) * b.rx, 0.04 + Math.sin(t * 1.3 + b.a0) * 0.025, b.cz + Math.cos(a) * b.rz);
      b.g.rotation.set(Math.sin(t * 1.1 + b.a0) * 0.02, Math.atan2(Math.cos(a) * b.rx * b.w, -Math.sin(a) * b.rz * b.w), Math.sin(t * 0.9 + b.a0) * 0.025);
    }
    for (const q of this.geese) {
      if (q.r > 0) {          // on the water: its legs under it
        const a = q.a0 + t * q.w;
        q.g.position.set(q.x + Math.sin(a) * q.r, -0.1 + Math.sin(t * 2 + q.a0) * 0.012, q.z + Math.cos(a) * q.r * 1.6);
        q.g.rotation.y = Math.atan2(Math.cos(a) * q.r, -Math.sin(a) * q.r * 1.6);
      } else q.g.rotation.x = Math.max(0, Math.sin(t * q.w + q.a0 * 2.1)) ** 6 * 0.5;      // on the bank: a peck at the ground now and then
    }
  }
}
