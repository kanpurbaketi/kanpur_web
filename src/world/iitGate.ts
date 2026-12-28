import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type MapData, type P2 } from './types';

/*
 IIT Kanpur's main gate (the twenty-fifth of Kanpur's places built from references, 2026-12-28), off the GT Road at
 Kalyanpur. OpenStreetMap has the institute's road from the highway, the railway that crosses it, the gate's point and
 the two lanes the road splits into round an island there; all are kept. The look is from frames of three visitors'
 videos (YouTube ids 5hJ0Pi45uRk, PVyTdHOgqlE, wumqDCrtbr8):

   the crossing   the railway's level crossing just before the gate: yellow and black booms, the gateman's cabin,
                  a warning cross
   the signs      a blue board high on two posts with the institute's name in Hindi and English; the red stone
                  name slab on splayed legs beside it
   the name wall  a long grey stone wall with INDIAN INSTITUTE OF TECHNOLOGY KANPUR along it, pots of plants at its
                  foot, a blue notice board
   the check      a security cabin on the island, red and white barrier frames on both lanes, a row of orange
                  cones down the road, red brick walls with black railings either side, trees and globe lamps
 The distances along the road, the cabin's place and the wall's length are mine.
*/

const AREA = 'kanpur_grid_n3_w6';
const ZR = 151.5, ZN = 145.2, ZS = 158.2;                       // the road's middle; the walls' lines north and south
let ON = false;
/** ground the street's carts and stalls keep off: before the name wall, the signs and the check */
export const IIT_GATE_CLEAR: [number, number, number][] = [];

/** before the city is built: the map's plain gate out, the avenue's trees in */
export function prepareIitGate(map: MapData): void {
  ON = false; IIT_GATE_CLEAR.length = 0;
  if (map.area !== AREA) return;
  ON = true;
  for (let x = -40; x <= 26; x += 5) IIT_GATE_CLEAR.push([x, ZN + 2, 3.4], [x, ZS - 2, 3.4]);
  map.furniture = map.furniture.filter((q) => !(q.p[0] > -64 && q.p[0] < 52 && q.p[1] > ZN - 1 && q.p[1] < ZS + 1));
  for (let x = -58; x <= 16; x += 12) { map.furniture.push({ t: 'tree', p: [x + 3, ZN - 4.5], src: 'iitgate' }); if (x < 6) map.furniture.push({ t: 'tree', p: [x, ZS + 4.5], src: 'iitgate' }); }
}

export class IitGate {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): IitGate | null { return map.area === AREA && ON ? new IitGate() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb;
    this.group = k.group;
    const BRICK = '#a8503c', STONE = '#9c9d9f', RED = '#c8281e', WHITE = '#f1efe8', BLUE = '#1f5fb0';
    const face = (x: number, y: number, z: number, w: number, h: number, mat: THREE.Material, nx: number, nz: number): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    // ---- the level crossing: the planks between the rails, the booms raised, the gateman's cabin, the cross
    const D: P2 = [0.633, 0.774], Nn: P2 = [0.774, -0.633], RC: P2 = [38.6, ZR];
    mb.polygon([[RC[0] - D[0] * 6 - Nn[0] * 1.5, RC[1] - D[1] * 6 - Nn[1] * 1.5], [RC[0] + D[0] * 6 - Nn[0] * 1.5, RC[1] + D[1] * 6 - Nn[1] * 1.5], [RC[0] + D[0] * 6 + Nn[0] * 1.5, RC[1] + D[1] * 6 + Nn[1] * 1.5], [RC[0] - D[0] * 6 + Nn[0] * 1.5, RC[1] - D[1] * 6 + Nn[1] * 1.5]], 0.1, C('#55504a'));
    for (const [bx, bz, dir] of [[29.5, ZN + 1.2, 1], [48.5, ZS - 1.2, -1]] as number[][]) {
      g.box(bx, 0.6, bz, 0.5, 1.2, 0.5, '#3a3d40'); g.box(bx, 1.1, bz - dir * 0.9, 0.4, 0.5, 0.9, '#3a3d40');
      for (let i = 0; i < 9; i++) { const a = 1.22, s0 = i * 0.85, s1 = s0 + 0.85; k.rod([bx, 1.2 + Math.sin(a) * s0, bz + dir * Math.cos(a) * s0], [bx, 1.2 + Math.sin(a) * s1, bz + dir * Math.cos(a) * s1], i % 2 ? '#1c1c1e' : '#f2c41c', 0.07); }
      k.solid.push([bx, bz, 0.5, 1.4]);
    }
    g.box(27, 1.4, ZS + 2.4, 3.2, 2.8, 2.6, '#e9e2c8'); g.box(27, 2.95, ZS + 2.4, 3.8, 0.14, 3.2, '#8a8f94'); g.box(27, 1.5, ZS + 1.08, 1, 1.1, 0.05, '#2c5fa8');
    k.solid.push([27, ZS + 2.4, 2, 2.8]);
    for (const [x, z] of [[50.5, ZN + 0.6], [27.5, ZS - 0.4]] as P2[]) { g.cyl(x, 0, z, 0.05, 2.6, '#c9cdd0', 5); k.rod([x - 0.5, 2.9, z], [x + 0.5, 2.3, z], WHITE, 0.05); k.rod([x - 0.5, 2.3, z], [x + 0.5, 2.9, z], WHITE, 0.05); g.box(x, 1.9, z, 0.5, 0.5, 0.04, '#f2c41c'); }
    // ---- the blue board high on two posts; the red stone name slab on splayed legs
    { const x = 22, z = ZS + 0.8;
      for (const dz of [-2.9, 2.9]) { g.cyl(x, 0, z + 3.4 + dz, 0.11, 7.2, '#c9cdd0', 6); }
      g.box(x, 6.3, z + 3.4, 0.12, 1.7, 7.2, BLUE);
      const t = banner(1024, 256, '#1f5fb0', '#ffffff', [{ text: 'भारतीय प्रौद्योगिकी संस्थान कानपुर', size: 70, color: '#ffffff', y: 100 }, { text: 'INDIAN INSTITUTE OF TECHNOLOGY KANPUR', size: 46, color: '#ffffff', y: 190 }]);
      face(x + 0.07, 6.3, z + 3.4, 7, 1.6, bannerMat(t, NIGHT ? 0.6 : 0.05), 1, 0); face(x - 0.07, 6.3, z + 3.4, 7, 1.6, bannerMat(t, NIGHT ? 0.6 : 0.05), -1, 0); }
    { const x = 14, z = ZS + 3.6, SAND = '#a4523f';
      for (const d of [-1, 1]) { k.rod([x, 0, z + d * 0.6], [x, 2.4, z + d * 2.3], SAND, 0.16); k.rod([x, 0, z + d * 0.6], [x, 2.4, z + d * 0.2], SAND, 0.14); }
      g.box(x, 0.15, z, 1.2, 0.3, 2.4, '#8f463a'); g.box(x, 3.0, z, 0.5, 1.3, 6.2, SAND);
      const t = banner(1024, 220, '#a4523f', '#8f463a', [{ text: 'आईआईटी कानपुर', size: 130, color: '#f3e6d8', y: 150 }]);
      face(x + 0.26, 3.0, z, 5.8, 1.15, bannerMat(t, NIGHT ? 0.4 : 0.03), 1, 0); face(x - 0.26, 3.0, z, 5.8, 1.15, bannerMat(t, NIGHT ? 0.4 : 0.03), -1, 0);
      k.solid.push([x, z, 1.4, 3]); }
    // ---- the long grey name wall on the north side, pots at its foot, a blue notice board
    { const x0 = -36, x1 = -6, z = ZN - 0.4;
      g.box((x0 + x1) / 2, 1.15, z, x1 - x0, 2.3, 0.5, STONE); g.box((x0 + x1) / 2, 2.36, z, x1 - x0 + 0.3, 0.12, 0.7, '#85878a');
      for (let x = x0 + 3; x < x1; x += 3) g.box(x, 1.15, z + 0.255, 0.04, 2.3, 0.01, '#8a8c8e');
      k.rings.push({ ring: [[x0, z - 0.3], [x1, z - 0.3], [x1, z + 0.3], [x0, z + 0.3], [x0, z - 0.3]], h: 2.3, thin: false });
      const t = banner(2048, 150, '#9c9d9f', '#9c9d9f', [{ text: 'INDIAN INSTITUTE OF TECHNOLOGY KANPUR', size: 92, color: '#1d1f22', y: 106 }]);
      face((x0 + x1) / 2, 1.5, z + 0.27, 26, 1.1, bannerMat(t, NIGHT ? 0.35 : 0.02), 0, 1);
      for (let x = x0 + 2; x < x1; x += 4.6) { g.cyl(x, 0, z + 1.1, 0.24, 0.4, '#a8623a', 8, 0.32); g.sphere(x, 0.75, z + 1.1, 0.42, x % 3 > 1 ? '#3f7a3d' : '#4f8f45', 1, 1, 1); }
      const nb = banner(512, 384, '#1f5fb0', '#ffffff', [{ text: 'आगंतुक कृपया', size: 54, color: '#ffffff', y: 110 }, { text: 'पहचान पत्र दिखाएँ', size: 54, color: '#ffffff', y: 190 }, { text: 'Visitors: show ID at the gate', size: 32, color: '#ffffff', y: 290 }]);
      g.cyl(x1 + 2.2, 0, z + 0.4, 0.05, 3.4, '#c9cdd0', 5); face(x1 + 2.2, 3, z + 0.46, 1.6, 1.2, bannerMat(nb, NIGHT ? 0.5 : 0.04), 0, 1); }
    // ---- red brick walls with black railings either side, piers with stone caps
    const brickWall = (x0: number, x1: number, z: number): void => {
      g.box((x0 + x1) / 2, 0.45, z, Math.abs(x1 - x0), 0.9, 0.35, BRICK); g.box((x0 + x1) / 2, 0.93, z, Math.abs(x1 - x0), 0.06, 0.45, '#c9c4b8');
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1) + 0.01; x += 4) { g.box(x, 1.0, z, 0.55, 2.0, 0.55, BRICK); g.box(x, 2.05, z, 0.7, 0.1, 0.7, '#c9c4b8'); }
      for (let x = Math.min(x0, x1) + 0.4; x < Math.max(x0, x1); x += 0.4) g.box(x, 1.4, z, 0.04, 0.9, 0.04, '#1c1c1e');
      g.box((x0 + x1) / 2, 1.85, z, Math.abs(x1 - x0), 0.05, 0.05, '#1c1c1e');
      k.rings.push({ ring: [[x0, z - 0.25], [x1, z - 0.25], [x1, z + 0.25], [x0, z + 0.25], [x0, z - 0.25]], h: 2, thin: false });
    };
    brickWall(-4, 24, ZN); brickWall(-62, -38, ZN); brickWall(-62, 8, ZS);
    // ---- the check on the island: the cabin, barrier frames on both lanes, the cones down the road
    g.box(-5, 1.3, 152, 2.2, 2.6, 1.8, '#dfe2e4'); g.box(-5, 2.1, 152, 2.24, 0.4, 1.84, BLUE); g.box(-5, 2.7, 152, 2.8, 0.12, 2.4, '#6f757b');
    g.box(-3.88, 1.5, 152, 0.03, 0.8, 1.1, '#2c343a'); k.solid.push([-5, 152, 1.4, 2.6]);
    { const t = banner(512, 128, '#1f5fb0', '#ffffff', [{ text: 'SECURITY · सुरक्षा', size: 56, color: '#ffffff', y: 84 }]); face(-5, 2.1, 152.93, 2, 0.38, bannerMat(t, NIGHT ? 0.6 : 0.04), 0, 1); face(-5, 2.1, 151.07, 2, 0.38, bannerMat(t, NIGHT ? 0.6 : 0.04), 0, -1); }
    const frame = (x: number, z: number): void => {
      for (const dz of [-1.2, 1.2]) { g.cyl(x, 0, z + dz, 0.03, 1.1, RED, 5); k.rod([x - 0.4, 0.02, z + dz], [x + 0.4, 0.02, z + dz], RED, 0.03); }
      k.rod([x, 1.1, z - 1.2], [x, 1.1, z + 1.2], RED, 0.03); k.rod([x, 0.35, z - 1.2], [x, 0.35, z + 1.2], RED, 0.03);
      for (let i = 0; i < 4; i++) g.box(x, 0.72, z - 0.9 + i * 0.6, 0.04, 0.34, 0.6, i % 2 ? WHITE : RED);
      k.solid.push([x, z, 1.2, 1.1]);
    };
    frame(-1, 147.6); frame(-9, 147.9); frame(-1, 156.2); frame(-9, 155.9); frame(18, 147.4); frame(12, 156.6);
    for (let x = -22; x <= 24; x += 3.2) { if (Math.abs(x + 5) < 3) continue; g.cyl(x, 0, ZR + 0.2, 0.2, 0.05, '#d8531c', 6).cyl(x, 0.05, ZR + 0.2, 0.14, 0.62, '#e8641c', 8, 0.03).cyl(x, 0.3, ZR + 0.2, 0.105, 0.12, WHITE, 8, 0.085); }
    // ---- globe lamps along the road, a bench by the wall
    for (let x = -56; x <= 20; x += 19) { for (const z of [ZN + 0.9, ZS - 0.9]) { g.cyl(x, 0, z, 0.06, 4.2, '#5a5f64', 6).sphere(x, 4.4, z, 0.3, NIGHT ? '#fff4d0' : '#f1efe8'); if (NIGHT) k.bulbs.add(x, 4.3, z, '#ffe9b0', -1, 9); } }
    k.bench(-44, ZN + 1.2, 0);
    k.finish();
  }
}
