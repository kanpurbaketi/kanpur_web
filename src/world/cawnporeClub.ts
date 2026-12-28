import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { pointInPoly, type Building, type MapData, type P2 } from './types';

/*
 The Cawnpore Club (the thirty-fifth of Kanpur's places built from references, 2026-12-29), the cantonment's old club.
 OpenStreetMap has the club house's footprint (about 35 by 81 m), kept exactly, the service road that passes its front
 and a very large outline for the grounds that takes in many houses; the club is built on the house's footprint and
 the ground behind it (about 105 by 130 m, the houses and the path the map has there taken out), the arrangement my
 own. The look is from frames of two visitors' videos (YouTube ids z54_MI_ZqBQ, TuMcZr5Ic6c), which show little of the
 outside, so much is a plain reading of them:

   the house      a white block of two floors with arches below and windows above, red bands, a porch with a dark
                  wooden door and "1898" over it; beside it a newer wing in dark cladding with glass and wood panels
   the front      a brick-paved forecourt with cars standing, tiers of red pots of flowers by the porch, a white
                  guard's cabin, a low white wall with a red top along the road
   behind         a glass roof on black posts along the house's back, a lawn with tables and chairs, the swimming
                  pool with a long low pavilion under a tiled roof, the cricket ground with its pitch, rope, green
                  sight net and a small scorer's hut
*/

const AREA = 'kanpur_grid_s2_e4';
const O: P2 = [467.3, 512.9], U: P2 = [0.617, -0.787], N: P2 = [0.787, 0.617];
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * N[0] + (z - O[1]) * N[1]];
const HU = 40.5, HV = 17.3, FV = 29.5;                             // the house's half-sizes, the forecourt's wall
const POOL: [number, number, number, number] = [-44, -22, -40, -29], PITCH: P2 = [16, -66], PR = 30;
export const CAWNPORE_CLUB: Building[] = [];
let ON = false;

/** before the city is built: the map's box for the house and the houses behind it out, the pool into the water, the grounds' trees */
export function prepareCawnporeClub(map: MapData): void {
  CAWNPORE_CLUB.length = 0; ON = false;
  if (map.area !== AREA) return;
  const b = map.buildings.find((x) => x.name === 'The Cannpore Club'), grounds = map.parks.find((p) => p.name === 'The Cawnpore Club');
  if (!b) return;
  ON = true;
  CAWNPORE_CLUB.push({ pts: [W(-HU, -HV), W(10, -HV), W(10, HV), W(-HU, HV)], h: 8, name: '', kind: 'yes' } as unknown as Building, { pts: [W(12, -HV), W(HU, -HV), W(HU, HV), W(12, HV)], h: 9, name: '', kind: 'yes' } as unknown as Building,
    { pts: [W(-48, -47), W(-18, -47), W(-18, -42.5), W(-48, -42.5)], h: 3.4, name: '', kind: 'yes' } as unknown as Building);
  const zone = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return u > -54 && u < 53 && v > -100 && v < FV + 1; };
  map.buildings = map.buildings.filter((x) => x !== b && !zone(x.pts.reduce((s, p) => s + p[0], 0) / x.pts.length, x.pts.reduce((s, p) => s + p[1], 0) / x.pts.length));
  map.furniture = map.furniture.filter((q) => !zone(q.p[0], q.p[1]));
  map.roads = map.roads.filter((r) => !(r.cls === 'service' && r.pts.length < 8 && r.pts.filter((p) => { const [u, v] = loc(p[0], p[1]); return u > -54 && u < 53 && v > -100 && v < -HV; }).length >= 3));
  map.water.push({ pts: [W(POOL[0], POOL[2]), W(POOL[1], POOL[2]), W(POOL[1], POOL[3]), W(POOL[0], POOL[3])], name: 'The Cawnpore Club' });
  let sd = 37; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  if (grounds) {                                              // the city would scatter the grounds' trees over the pitch and the pool
    grounds.kind = 'woods';
    const xs = grounds.pts.map((p) => p[0]), zs = grounds.pts.map((p) => p[1]);
    for (let i = 0; i < 420; i++) { const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + rnd() * (Math.max(...zs) - Math.min(...zs));
      if (!pointInPoly(x, z, grounds.pts) || zone(x, z) || Math.abs(x) > 590 || Math.abs(z) > 600) continue;
      if (map.buildings.some((h) => Math.hypot(h.pts[0][0] - x, h.pts[0][1] - z) < 26 && h.pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 5)) || map.roads.some((r) => r.pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 7))) continue;
      map.furniture.push({ t: 'tree', p: [x, z], src: 'cawnpore_club' }); }
  }
  for (const [u, v] of [[-50, -8], [-50, -22], [-51, -60], [-50, -78], [-38, -94], [-12, -97], [50, -40], [50, -92], [50, -20], [46, 24], [-46, 24]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'cawnpore_club' });
}

/** one bay of the white block: an arch below, a shuttered window above, red bands */
function bayTexture(): THREE.CanvasTexture {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#f1efe9'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#b3352b'; g.fillRect(0, 0, S, 10); g.fillRect(0, 122, S, 7); g.fillRect(0, S - 12, S, 12);
  g.fillStyle = NIGHT ? '#e8c874' : '#3b4852'; g.beginPath(); g.moveTo(58, S - 12); g.lineTo(58, 190); g.arc(128, 190, 70, Math.PI, 0); g.lineTo(198, S - 12); g.closePath(); g.fill();
  g.strokeStyle = '#d9d5cb'; g.lineWidth = 6; g.beginPath(); g.moveTo(58, S - 12); g.lineTo(58, 190); g.arc(128, 190, 70, Math.PI, 0); g.lineTo(198, S - 12); g.stroke();
  g.fillStyle = NIGHT ? '#e8c874' : '#4a5a52'; g.fillRect(88, 34, 80, 70); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.strokeRect(88, 34, 80, 70); g.beginPath(); g.moveTo(128, 34); g.lineTo(128, 104); g.stroke();
  g.fillStyle = '#d9d5cb'; g.fillRect(0, 12, 8, S); g.fillRect(S - 8, 12, 8, S);
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class CawnporeClub {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): CawnporeClub | null { return map.area === AREA && ON ? new CawnporeClub() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), WHITE = '#f1efe9', RED = '#b3352b', DARK = '#3a3d42';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const rect = (u0: number, u1: number, v0: number, v1: number, y: number, col: string): void => { mb.polygon([W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], y, C(col)); };
    const face = (u: number, y: number, v: number, w: number, h: number, mat: THREE.Material, du: number, dv: number): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v), nx = U[0] * du + N[0] * dv, nz = U[1] * du + N[1] * dv; m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); };
    // ---- the grounds' floor: grass behind, brick paving in front
    rect(-53, 52, -99, -HV, 0.04, '#6f9a4a'); rect(-53, 52, HV, FV, 0.05, '#a8705a'); rect(-53, -HU, -HV, HV, 0.05, '#a8705a'); rect(HU, 52, -HV, HV, 0.05, '#a8705a');
    // ---- the white block: arches below, windows above, red bands, a parapet; the porch, its door and the year
    { const tex = bayTexture(), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: new THREE.Color(NIGHT ? '#6a5a3a' : '#000000'), emissiveMap: NIGHT ? tex : null, emissiveIntensity: 0.6 }), H = 8, ring: P2[] = [W(-HU, -HV), W(10, -HV), W(10, HV), W(-HU, HV)];
      const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < 4; i++) { const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % 4], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 4.2)); pos.push(bx, 0, bz, ax, 0, az, ax, H, az, bx, 0, bz, ax, H, az, bx, H, bz); uv.push(0, 0, n, 0, n, 1, 0, 0, n, 1, 0, 1); }
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide, emissive: mat.emissive, emissiveMap: mat.emissiveMap, emissiveIntensity: 0.6 })); m.castShadow = m.receiveShadow = true; this.group.add(m);
      mb.polygon(ring, H, C('#b9b4a8')); box(-15.25, H + 0.45, 0, 50.9, 0.9, 35, WHITE); box(-15.25, H + 0.93, 0, 50.5, 0.06, 34.6, '#b9b4a8'); for (const s of [-1, 1]) { box(-15.25, H + 0.95, s * (HV + 0.2), 51.3, 0.14, 0.5, RED); box(-15.25 + s * 25.45, H + 0.95, 0, 0.5, 0.14, 35.4, RED); } mb.polygon(ring.map((p): P2 => p), H + 0.92, C('#a9a49a'));
      box(-15, 2.6, HV + 2.2, 9, 5.2, 4.4, WHITE); box(-15, 5.35, HV + 2.2, 9.6, 0.3, 5.0, RED); for (const s of [-1, 1]) { const [x, z] = W(-15 + s * 4, HV + 4.2); g.cyl(x, 0, z, 0.3, 5.2, WHITE, 10); }
      box(-15, 1.7, HV + 4.42, 3.4, 3.4, 0.1, '#4a2f22'); box(-15, 3.7, HV + 4.44, 4.2, 0.6, 0.14, '#3a241a'); box(-15, 1.7, HV + 4.48, 0.06, 3.2, 0.04, '#2a1a12');
      face(-15, 4.45, HV + 4.46, 2.0, 0.6, bannerMat(banner(256, 80, '#3a241a', '#3a241a', [{ text: '1898', size: 58, color: '#e3c35a', y: 42 }]), NIGHT ? 0.6 : 0.05), 0, 1);
      face(-15, H + 0.48, HV + 0.03, 22, 0.8, bannerMat(banner(2048, 80, '#f1efe9', '#f1efe9', [{ text: 'THE  CAWNPORE  CLUB', size: 64, color: '#7a1f1f', y: 42 }]), NIGHT ? 0.5 : 0.04), 0, 1);
      for (let i = 0; i < 3; i++) box(-15, 0.1 + i * 0.0 + 0.07 * (3 - i), HV + 5.0 + i * 0.4, 7, 0.14 * (3 - i), 0.4, '#b9b4a8');
      if (NIGHT) for (const u of [-34, -15, 4]) { const [x, z] = W(u, HV + 2); k.bulbs.add(x, 4.6, z, '#ffe2a8', -1, 10); } }
    // ---- the newer wing: dark cladding, bands of glass, panels of wood and white
    box(26.25, 4.5, 0, 28.5, 9, 34.6, DARK); box(26.25, 9.1, 0, 29, 0.2, 35, '#2a2c30');
    for (const s of [-1, 1]) { box(26.25, 6.4, s * (HV + 0.02), 24, 1.7, 0.08, NIGHT ? '#e8d28a' : '#6f8792'); box(26.25, 2.4, s * (HV + 0.02), 24, 2.6, 0.08, NIGHT ? '#e8d28a' : '#6f8792'); for (let u = 15; u < 39; u += 4) box(u, 4.5, s * (HV + 0.05), 0.5, 9, 0.12, '#8a5a3c'); }
    box(HU + 0.02, 4.5, 0, 0.08, 7, 20, '#8a5a3c'); for (const v of [-12, 12]) box(HU + 0.04, 4.5, v, 0.1, 9, 3, WHITE);
    // ---- the forecourt: the low wall along the road with two ways in, the guard's cabin, cars standing, tiers of red pots
    for (const [u0, u1] of [[-53, -38], [-30, 26], [34, 52]] as P2[]) { k.wall([W(u0, FV), W(u1, FV)], WHITE); box((u0 + u1) / 2, 1.25, FV, u1 - u0, 0.14, 0.5, RED); }
    for (const u of [-38, -30, 26, 34]) { box(u, 1.2, FV, 0.6, 2.4, 0.6, WHITE); box(u, 2.5, FV, 0.8, 0.2, 0.8, RED); const [x, z] = W(u, FV); g.sphere(x, 2.85, z, 0.24, NIGHT ? '#fff4d0' : '#f4f1e6'); k.solid.push([x, z, 0.4, 2.4]); if (NIGHT) k.bulbs.add(x, 2.85, z, '#ffe2a8', -1, 5); }
    { box(-41, 1.3, FV - 2.2, 2.6, 2.6, 2.2, WHITE); box(-41, 2.7, FV - 2.2, 3.0, 0.14, 2.6, '#8f979c'); box(-41 + 1.31, 1.6, FV - 2.2, 0.04, 0.9, 1.2, '#2f3d47'); const [x, z] = W(-41, FV - 2.2); k.solid.push([x, z, 1.6, 2.6]);
      const [a, b] = [W(-37.4, FV - 1), W(-31, FV - 1)]; k.rod([a[0], 1.0, a[1]], [b[0], 1.0, b[1]], '#f2c41c', 0.05); g.cyl(a[0], 0, a[1], 0.08, 1.1, '#c2262d', 6); }
    const car = (u: number, v: number, col: string, across: boolean): void => { const l = across ? 1.8 : 4.2, w = across ? 4.2 : 1.8; box(u, 0.62, v, l, 0.7, w, col); box(u, 1.25, v + (across ? -0.2 : 0), across ? 1.6 : 2.3, 0.6, across ? 2.3 : 1.6, '#2a3038');
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const [x, z] = W(u + a * (across ? 0.85 : 1.35), v + b * (across ? 1.35 : 0.85)); g.add(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 10), '#151516', new THREE.Matrix4().makeTranslation(x, 0.33, z).multiply(new THREE.Matrix4().makeRotationY(ry + (across ? Math.PI / 2 : 0))).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); }
      const [x, z] = W(u, v); k.solid.push([x, z, 2.1, 1.4]); };
    ['#e9e8e3', '#8a8f94', '#1c1c1e', '#7a1f1f', '#e9e8e3', '#2a4a7a', '#b9bbb8'].forEach((col, i) => car(8 + i * 2.9 + (i > 3 ? 1 : 0), FV - 3.6, col, true)); car(-46, 4, '#e9e8e3', true); car(-46, -6, '#3a3d42', true);
    for (const s of [-1, 1]) for (let t = 0; t < 3; t++) { box(-15 + s * 7.5, 0.2 + t * 0.32, HV + 1.2 - t * 0.5, 3.4, 0.32, 0.5, WHITE); for (let j = 0; j < 5; j++) { const [x, z] = W(-15 + s * 7.5 - 1.4 + j * 0.7, HV + 1.2 - t * 0.5); g.cyl(x, 0.36 + t * 0.32, z, 0.13, 0.22, '#c2262d', 8, 0.17).sphere(x, 0.72 + t * 0.32, z, 0.19, ['#f2c41c', '#d8437a', '#f4f1e6', '#e8862a'][(j + t) % 4]); } }
    // ---- behind: the glass roof on black posts, the lawn's tables and chairs
    { rect(-HU, 10, -HV - 5, -HV, 0.07, '#8f8a80'); for (let u = -HU + 0.4; u <= 10; u += 5.6) { box(u, 1.6, -HV - 4.8, 0.14, 3.2, 0.14, '#1c1c1e'); box(u, 3.25, -HV - 2.4, 0.08, 0.08, 4.9, '#1c1c1e'); } box(-15.25, 3.2, -HV - 4.8, 50.6, 0.12, 0.12, '#1c1c1e');
      const m = new THREE.Mesh(new THREE.PlaneGeometry(50.6, 5), new THREE.MeshStandardMaterial({ color: '#bcd6dc', transparent: true, opacity: 0.38, side: THREE.DoubleSide, roughness: 0.1 })), [x, z] = W(-15.25, -HV - 2.4); m.position.set(x, 3.32, z); m.rotation.set(-Math.PI / 2, 0, -ry); this.group.add(m);
      for (let i = 0; i < 6; i++) { const [x2, z2] = W(-34 + i * 7.4, -HV - 2.4); g.cyl(x2, 0, z2, 0.05, 0.72, '#3a3d42', 5).cyl(x2, 0.72, z2, 0.55, 0.05, '#4a2f22', 12); for (const a of [0, 2.1, 4.2]) g.box(x2 + Math.cos(a) * 0.95, 0.3, z2 + Math.sin(a) * 0.95, 0.5, 0.6, 0.5, '#6a4a36', a); } }
    for (let i = 0; i < 8; i++) { const [x, z] = W(14 + (i % 4) * 8.4, -22 - Math.floor(i / 4) * 6.5); g.cyl(x, 0, z, 0.05, 0.74, '#3a3d42', 5).cyl(x, 0.74, z, 0.75, 0.05, '#f4f1ea', 14); for (let j = 0; j < 4; j++) { const a = (j / 4) * Math.PI * 2 + 0.4; g.box(x + Math.cos(a) * 1.2, 0.26, z + Math.sin(a) * 1.2, 0.45, 0.52, 0.45, '#1c1c1e', -a).box(x + Math.cos(a) * 1.42, 0.7, z + Math.sin(a) * 1.42, 0.06, 0.5, 0.45, '#1c1c1e', -a); } k.solid.push([x, z, 0.8, 0.8]); }
    // ---- the pool: its deck, blue kerb, loungers, the long low pavilion under a tiled roof
    { const [u0, u1, v0, v1] = POOL; rect(u0 - 4, u1 + 4, v0 - 2.5, v1 + 3, 0.07, '#d9d2c0'); mb.slab([W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1), W(u0, v0)], 0.5, 0.07, 0.2, C('#4a9ad0'));
      for (let i = 0; i < 5; i++) { box(u0 + 2.4 + i * 4.3, 0.3, v1 + 1.7, 0.75, 0.12, 2.0, '#f4f1ea'); box(u0 + 2.4 + i * 4.3, 0.55, v1 + 2.5, 0.75, 0.5, 0.1, '#f4f1ea'); }
      box(-33, 1.7, -44.75, 30, 3.4, 4.5, WHITE); for (let u = -47; u <= -19; u += 4) { box(u, 1.6, -41.4, 0.22, 3.2, 0.22, WHITE); box(u + 2, 1.5, -42.48, 1.5, 2.2, 0.06, '#4a5a52'); }
      for (const [dv, rz] of [[-44.75, -0.42], [-41.6, 0.42]] as P2[]) { const [x, z] = W(-33, dv); g.add(new THREE.BoxGeometry(31.4, 0.12, 4.2), '#a8553f', new THREE.Matrix4().makeTranslation(x, 4.05, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(rz))); }
      if (NIGHT) for (const u of [-40, -26]) { const [x, z] = W(u, -34.5); k.bulbs.add(x, 0.4, z, '#8fd8ff', -1, 9); } }
    // ---- the cricket ground: the mown round, the pitch, the rope, the green sight net, the scorer's hut
    { const [x, z] = W(PITCH[0], PITCH[1]); mb.disc(x, z, PR, 0.06, C('#5f9a3e'), 48); mb.disc(x, z, 11, 0.07, C('#6aa646'), 28); rect(PITCH[0] - 10, PITCH[0] + 10, PITCH[1] - 1.5, PITCH[1] + 1.5, 0.085, '#cbb98a');
      for (const s of [-1, 1]) { box(PITCH[0] + s * 8.8, 0.095, PITCH[1], 0.06, 0.01, 2.6, '#ffffff'); for (const d of [-0.11, 0, 0.11]) { const [sx, sz] = W(PITCH[0] + s * 10, PITCH[1] + d); g.cyl(sx, 0.08, sz, 0.018, 0.7, '#e9dcae', 5); } }
      g.add(new THREE.TorusGeometry(PR - 0.6, 0.05, 4, 60), '#f4f1ea', new THREE.Matrix4().makeTranslation(x, 0.12, z).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
      for (const u of [PITCH[0] + PR + 1.5]) { box(u, 3.2, PITCH[1], 0.1, 6.4, 12, '#2f7a4a'); for (const v of [-6, 0, 6]) { const [px, pz] = W(u + 0.1, PITCH[1] + v); g.cyl(px, 0, pz, 0.07, 6.6, '#8f979c', 5); } }
      box(PITCH[0] - 12, 1.4, PITCH[1] - PR - 1, 4, 2.8, 2.6, WHITE); box(PITCH[0] - 12, 2.95, PITCH[1] - PR - 1, 4.6, 0.14, 3.2, RED); face(PITCH[0] - 12, 1.7, PITCH[1] - PR + 0.32, 3, 1.1, bannerMat(banner(512, 190, '#17181a', '#f4f1ea', [{ text: 'HOME  142 / 4', size: 64, color: '#f6d23a', y: 60 }, { text: 'OVERS  16.2', size: 54, color: '#ffffff', y: 140 }]), NIGHT ? 0.6 : 0.05), 0, 1); }
    for (const [u, v] of [[-50, FV - 1], [-22, FV - 1], [18, FV - 1], [46, FV - 1], [-48, -26], [-10, -27], [48, -30], [-20, -62], [50, -64]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z); }
    k.hedge([W(-52, -98.5), W(51, -98.5)], 1.2, 0.9); k.hedge([W(-52.5, -98), W(-52.5, -19)], 1.2, 0.9); k.hedge([W(51.5, -98), W(51.5, -19)], 1.2, 0.9);
    k.finish();
  }
}
