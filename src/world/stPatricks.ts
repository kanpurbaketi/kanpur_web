import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 St. Patrick's Church (the thirty-fourth of Kanpur's places built from references, 2026-12-29), the Catholic church of
 the cantonment. OpenStreetMap has the church's footprint (23 corners: the nave, a porch at its west end, a wing to
 the north, the sanctuary at the east, a small wing to the south), kept exactly, and the road that passes south of
 it; the court between the two, its wall and what stands in it are my own. The look is from frames of two visitors'
 videos (YouTube ids 2-HDwOc0Sf4, 1JgrgdA0qHo):

   the church     red-brown brick with white trim, the corners edged in white stepped stones, pointed windows in white
                  surrounds, tiled roofs; the gabled west front with a round window, a cross on its peak and a
                  pinnacled turret either side, the porch before it
   the verandah   a lean-to of terracotta tiles on posts along the south side
   the court      paved, inside a red wall with white piers; the gate with the church's name; the grotto, a statue
                  under a white gabled canopy on a red plinth behind a black railing; a white statue in a railed
                  round; lamps, benches, hedges, trees
*/

const AREA = 'kanpur_grid_s2_e4';
const O: P2 = [459, 87], U: P2 = [-0.608, 0.794], N: P2 = [0.794, 0.608];
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * N[0] + (z - O[1]) * N[1]];
const U0 = -46, U1 = 30, V1 = 55, GU = -8;                         // the court's ends, the wall along the road, the gate
export const ST_PATRICKS: Building[] = [];
let ON = false;

/** before the city is built: the map's box for the church out (its footprint kept as the church's own), the court cleared and planted */
export function prepareStPatricks(map: MapData): void {
  ST_PATRICKS.length = 0; ON = false;
  if (map.area !== AREA) return;
  const b = map.buildings.find((x) => x.name === 'St. Patricks Church');
  if (!b) return;
  ON = true;
  ST_PATRICKS.push({ pts: b.pts, h: 8, name: '', kind: 'yes' } as unknown as Building);
  const inCourt = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return u > U0 - 1 && u < U1 + 1 && v > -10 && v < V1 + 4; };
  map.buildings = map.buildings.filter((x) => x !== b && !inCourt(x.pts.reduce((s, p) => s + p[0], 0) / x.pts.length, x.pts.reduce((s, p) => s + p[1], 0) / x.pts.length));
  map.furniture = map.furniture.filter((q) => !inCourt(q.p[0], q.p[1]));
  for (const [u, v] of [[-40, 22], [-41, 40], [-22, 50], [8, 50], [24, 44], [25, 24], [16, 30], [-36, -4], [-20, 22]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'st_patricks' });
}

/** one bay of the brick wall: a pointed window in a white surround, a white band at the foot and the eaves */
function bayTexture(): THREE.CanvasTexture {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#8f4130'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 8) { g.fillStyle = 'rgba(40,15,10,0.22)'; g.fillRect(0, y, S, 1); for (let x = (y / 8) % 2 ? 0 : 12; x < S; x += 24) g.fillRect(x, y, 1, 8); }
  g.fillStyle = '#efe9dc'; g.fillRect(0, 0, S, 12); g.fillRect(0, S - 22, S, 22);
  const arch = (x0: number, x1: number, yb: number, ys: number, yp: number): void => { g.beginPath(); g.moveTo(x0, yb); g.lineTo(x0, ys); g.quadraticCurveTo(x0, yp + 14, (x0 + x1) / 2, yp); g.quadraticCurveTo(x1, yp + 14, x1, ys); g.lineTo(x1, yb); g.closePath(); g.fill(); };
  g.fillStyle = '#efe9dc'; arch(84, 172, 196, 110, 42);
  g.fillStyle = NIGHT ? '#e8c874' : '#2c3a44'; arch(96, 160, 188, 112, 60);
  g.strokeStyle = '#efe9dc'; g.lineWidth = 4; g.beginPath(); g.moveTo(128, 62); g.lineTo(128, 188); g.moveTo(96, 130); g.lineTo(160, 130); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class StPatricks {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): StPatricks | null { return map.area === AREA && ON ? new StPatricks() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), BRICK = '#8f4130', TRIM = '#efe9dc', TILE = '#a8553f', H = 6.6;
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const tex = bayTexture(), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#6a5a3a' : '#000000'), emissiveMap: NIGHT ? tex : null, emissiveIntensity: 0.5 });
    const ring = ST_PATRICKS[0].pts as P2[];
    { const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < ring.length; i++) { const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 3.6));
        pos.push(ax, 0, az, bx, 0, bz, bx, H, bz, ax, 0, az, bx, H, bz, ax, H, az); uv.push(0, 0, n, 0, n, 1, 0, 0, n, 1, 0, 1);
        for (let j = 0; j < 9; j++) g.box(ax, 0.4 + j * 0.72, az, j % 2 ? 0.7 : 0.48, 0.36, j % 2 ? 0.7 : 0.48, TRIM, ry); }
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, mat); m.castShadow = m.receiveShadow = true; this.group.add(m); }
    mb.polygon(ring, H, C('#9a8f84'));
    /** a pitched roof over a rectangle: ridge along u (or along v), gables of brick at its ends */
    const roof = (u0: number, u1: number, v0: number, v1: number, y0: number, rise: number, alongU: boolean): void => {
      const P = (u: number, y: number, v: number): [number, number, number] => { const [x, z] = W(u, v); return [x, y, z]; }, pos: number[] = [], gab: number[] = [], e = 0.5;
      const quad = (a: number[], b: number[], c: number[], d: number[], out: number[]): void => { out.push(...a, ...b, ...c, ...a, ...c, ...d); };
      if (alongU) { const vm = (v0 + v1) / 2; quad(P(u0 - e, y0, v0 - e), P(u1 + e, y0, v0 - e), P(u1 + e, y0 + rise, vm), P(u0 - e, y0 + rise, vm), pos); quad(P(u0 - e, y0, v1 + e), P(u1 + e, y0, v1 + e), P(u1 + e, y0 + rise, vm), P(u0 - e, y0 + rise, vm), pos);
        for (const u of [u0, u1]) gab.push(...P(u, y0, v0), ...P(u, y0, v1), ...P(u, y0 + rise * 0.96, vm)); }
      else { const um = (u0 + u1) / 2; quad(P(u0 - e, y0, v0 - e), P(u0 - e, y0, v1 + e), P(um, y0 + rise, v1 + e), P(um, y0 + rise, v0 - e), pos); quad(P(u1 + e, y0, v0 - e), P(u1 + e, y0, v1 + e), P(um, y0 + rise, v1 + e), P(um, y0 + rise, v0 - e), pos);
        for (const v of [v0, v1]) gab.push(...P(u0, y0, v), ...P(u1, y0, v), ...P(um, y0 + rise * 0.96, v)); }
      for (const [arr, col] of [[pos, TILE], [gab, BRICK]] as [number[], string][]) { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); bg.computeVertexNormals(); const m = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = true; this.group.add(m); }
    };
    // ---- the nave under its tiled roof (its walls carried up above the wings), the north wing, the sanctuary, the south wing, the porch
    box(-1.9, H + 1.2, -0.2, 31.8, 2.4, 15.2, BRICK); box(-1.9, H + 2.5, -0.2, 32.2, 0.25, 15.6, TRIM); roof(-17.8, 14, -7.8, 7.4, H + 2.6, 5.2, true);
    roof(-1.5, 11.3, -17.2, -7.9, H, 3.6, false); roof(14.3, 19, -4.5, 2.8, H, 2.6, true); roof(2.3, 9.7, 8.3, 14.5, H, 2.4, false); roof(-27.2, -17.9, -2.9, 2.1, H, 2.4, true);
    for (let u = -14; u < 13; u += 3.6) for (const v of [-7.85, 7.45]) box(u, H + 1.25, v, 1.0, 1.5, 0.08, NIGHT ? '#e8c874' : '#2c3a44');
    // ---- the west front: the round window, the cross on the peak, a pinnacled turret either side, the porch's door
    { const uf = -17.85; for (const v of [-7.6, 7.2]) { box(uf, 6.5, v, 1.3, 13, 1.3, BRICK); box(uf, 13.1, v, 1.6, 0.25, 1.6, TRIM); const [x, z] = W(uf, v); g.add(new THREE.ConeGeometry(0.95, 2.6, 4), TRIM, new THREE.Matrix4().makeTranslation(x, 14.5, z).multiply(new THREE.Matrix4().makeRotationY(ry + Math.PI / 4))); for (let j = 0; j < 8; j++) box(uf - 0.66, 1 + j * 1.5, v, 0.06, 0.5, 0.9, TRIM); }
      const [x, z] = W(uf - 0.06, -0.2); const rw = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshStandardMaterial({ color: NIGHT ? '#e8c874' : '#2c3a44', emissive: new THREE.Color(NIGHT ? '#8a6a2a' : '#000000') })); rw.position.set(x, H + 4.6, z); rw.rotation.y = Math.atan2(-U[0], -U[1]); this.group.add(rw);
      g.add(new THREE.TorusGeometry(1.55, 0.14, 6, 24), TRIM, new THREE.Matrix4().makeTranslation(x, H + 4.6, z).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(-U[0], -U[1]))));
      box(uf, H + 8.9, -0.2, 0.18, 2.0, 0.18, TRIM); box(uf, H + 9.3, -0.2, 0.18, 0.18, 1.1, TRIM);
      box(-27.25, 1.6, -0.4, 0.08, 3.2, 2.2, '#4a3226'); box(-27.27, 3.4, -0.4, 0.1, 0.4, 2.8, TRIM); box(-27.2, H + 3.0, -0.4, 0.14, 1.4, 0.14, TRIM); box(-27.2, H + 3.3, -0.4, 0.14, 0.14, 0.8, TRIM);
      for (let i = 0; i < 3; i++) box(-27.8 - i * 0.4, 0.1 + (2 - i) * 0.0 + 0.05 * (3 - i), -0.4, 0.4, 0.1 * (3 - i), 4.4, '#b9b4a8'); }
    // ---- the verandah: a lean-to of terracotta tiles on posts along the south side
    { const u0 = -11.6, u1 = -1.4, v0 = 7.4, v1 = 10.8; for (let u = u0 + 0.4; u <= u1; u += 3.2) box(u, 1.6, v1 - 0.2, 0.22, 3.2, 0.22, TRIM);
      const [x, z] = W((u0 + u1) / 2, (v0 + v1) / 2); g.add(new THREE.BoxGeometry(u1 - u0 + 0.8, 0.12, v1 - v0 + 0.9), TILE, new THREE.Matrix4().makeTranslation(x, 3.9, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(0.42)));
      mb.polygon([W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], 0.12, C('#b9b4a8')); }
    // ---- the court: paving, the red wall with white piers, the gate and the name
    mb.polygon([W(U0, 16), W(U1, 16), W(U1, V1), W(U0, V1)], 0.05, C('#a9a69d')); mb.polygon([W(U0, -10), W(-18, -10), W(-18, 16), W(U0, 16)], 0.05, C('#a9a69d'));
    for (const run of [[W(-18, -10), W(U0, -10), W(U0, V1), W(GU - 3.4, V1)], [W(GU + 3.4, V1), W(U1, V1), W(U1, 16)]] as P2[][]) {
      k.wall(run, '#b23a2c');
      for (let i = 0; i + 1 < run.length; i++) { const [a, b] = [run[i], run[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t <= l + 0.1; t += l / Math.max(1, Math.round(l / 4))) g.box(a[0] + ((b[0] - a[0]) * t) / l, 0.85, a[1] + ((b[1] - a[1]) * t) / l, 0.5, 1.7, 0.5, TRIM, ry); } }
    for (const s of [-1, 1]) { box(GU + s * 3.4, 1.7, V1, 0.8, 3.4, 0.8, TRIM); box(GU + s * 3.4, 3.5, V1, 1.0, 0.25, 1.0, '#b23a2c'); box(GU + s * 3.4, 4.1, V1, 0.1, 0.9, 0.1, TRIM); box(GU + s * 3.4, 4.25, V1, 0.5, 0.1, 0.1, TRIM); const [x, z] = W(GU + s * 3.4, V1); k.solid.push([x, z, 0.5, 3.4]);
      for (let j = 0; j < 8; j++) { const [bx, bz] = W(GU + s * 3.2, V1 - 0.5 - j * 0.36); g.cyl(bx, 0.1, bz, 0.03, 2.3, '#1c1c1e', 4); } }
    { const t = banner(1024, 300, '#f4f1ea', '#b23a2c', [{ text: "ST. PATRICK'S CHURCH", size: 92, color: '#7a1f1f', y: 92 }, { text: 'संत पैट्रिक चर्च', size: 78, color: '#7a1f1f', y: 190 }, { text: 'Kanpur Cantt', size: 44, color: '#3a3d40', y: 262 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.5), bannerMat(t, NIGHT ? 0.5 : 0.04)), [x, z] = W(GU + 8.2, V1 + 0.32); m.position.set(x, 1.5, z); m.rotation.y = Math.atan2(N[0], N[1]); this.group.add(m); box(GU + 8.2, 1.5, V1 + 0.2, 5.6, 1.9, 0.14, '#b23a2c'); }
    // ---- the grotto: a statue under a white gabled canopy on a red plinth behind a black railing; the white statue in a railed round
    { const gu = -32, gv = 32; box(gu, 0.6, gv, 3.6, 1.2, 3.0, '#b23a2c'); box(gu, 1.25, gv, 3.8, 0.12, 3.2, TRIM); for (const s of [-1, 1]) box(gu + s * 1.5, 3.0, gv, 0.3, 3.4, 2.4, TRIM); box(gu, 3.0, gv - 1.1, 3.0, 3.4, 0.2, TRIM);
      roof(gu - 1.7, gu + 1.7, gv - 1.3, gv + 1.3, 4.7, 1.6, false); box(gu, 6.8, gv, 0.12, 1.0, 0.12, TRIM); box(gu, 7.0, gv, 0.6, 0.12, 0.12, TRIM);
      const [x, z] = W(gu, gv); g.cyl(x, 1.3, z, 0.42, 1.5, '#2f5f9a', 10, 0.26).sphere(x, 3.05, z, 0.26, '#e3c7a8').cyl(x, 2.2, z, 0.34, 0.75, '#f4f1ea', 10, 0.24); k.solid.push([x, z, 2.2, 3]);
      const R: P2[] = [W(gu - 2.6, gv - 1.6), W(gu - 2.6, gv + 2.8), W(gu + 2.6, gv + 2.8), W(gu + 2.6, gv - 1.6)]; k.rail(R, 1.0, '#1c1c1e'); if (NIGHT) k.bulbs.add(x, 4.2, z, '#ffe2a8', -1, 7); }
    { const [x, z] = W(6, 36); g.cyl(x, 0, z, 3.0, 0.35, '#b23a2c', 20).cyl(x, 0.35, z, 2.7, 0.08, TRIM, 20).cyl(x, 0.4, z, 0.7, 1.5, TRIM, 8).cyl(x, 1.9, z, 0.36, 1.5, '#f4f1ea', 10, 0.2).sphere(x, 3.6, z, 0.24, '#f4f1ea'); k.solid.push([x, z, 3, 1]);
      k.rail(Array.from({ length: 13 }, (_, i): P2 => [x + Math.cos((i / 12) * Math.PI * 2) * 3.1, z + Math.sin((i / 12) * Math.PI * 2) * 3.1]), 0.8, TRIM, false);
      for (let i = 0; i < 6; i++) k.shrub(x + Math.cos(i * 1.05) * 2.1, z + Math.sin(i * 1.05) * 2.1, i % 2 ? '#c2262d' : '#f2c41c', 0.5); }
    // ---- lamps, benches, hedges
    for (const [u, v] of [[-40, 18], [-14, 20], [22, 20], [-28, 50], [14, 50], [-38, 2]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z); }
    for (const [u, v, r] of [[-20, 52.5, 0], [0, 52.5, 0], [18, 52.5, 0], [-43.5, 26, 1], [-43.5, 44, 1]] as [number, number, number][]) { const [x, z] = W(u, v); k.bench(x, z, ry + (r ? Math.PI / 2 : Math.PI)); }
    k.hedge([W(-10, 16.6), W(1, 16.6)], 0.7, 0.6); k.hedge([W(11, 16.6), W(28, 16.6)], 0.7, 0.6); k.hedge([W(-44, -8), W(-20, -8)], 0.7, 0.6);
    k.finish();
  }
}
