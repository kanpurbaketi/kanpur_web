import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 Kanpur Memorial Church, All Souls' Cathedral (the thirty-sixth of Kanpur's places built from references, 2026-12-29),
 the cantonment's memorial church of 1875. It lay south of the city map, so a new map part was added for it
 (kanpur_grid_s3_e4). OpenStreetMap has the church's footprint (22 corners: the nave with its aisles, the east end
 with the round apse, the block on the north where the tower stands), kept exactly, and Memorial Lane that rounds
 the apse and passes north of the church; the lawns, the memorial garden's place and what stands on them are my
 own. The look is from frames of three visitors' videos (YouTube ids Zleud3o007E, 0zUGpdmWEtI, lvdhAq--qQg):

   the church     red brick banded in sandstone on a stone plinth; low aisles with cross-shaped slits, the nave above
                  them with paired round-headed windows under a corbel table; the gabled west front with three
                  arched doors, a row of small arches and a great rose window between pinnacled turrets; the round
                  apse with tall two-light windows and a gallery of small arches under a half-cone roof; the tall
                  bell tower beside it with its belfry and stone spire
   the garden     the carved stone screen of pointed arches between pinnacled piers, the white angel before a cross
                  on a pedestal in its middle, flower beds
   the grounds    lawns, a paved apron, a curved hedge before the west front, graves inside a lattice fence, a banyan
                  on a round platform, a name stone by the lane, lamps, benches, old trees
*/

const AREA = 'kanpur_grid_s3_e4';
const O: P2 = [347, -495], U: P2 = [0.9984, 0.0562], N: P2 = [-0.0562, 0.9984];
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * N[0] + (z - O[1]) * N[1]];
const Z0 = -78, Z1 = 17, ZV0 = -22, ZV1 = 56;                      // the lawns' ends (Memorial Lane lies beyond u 18 and v -23)
const GARDEN: P2 = [-30, 36], GR = 9;                              // the memorial garden's middle and the screen's radius
export const MEMORIAL_CHURCH: Building[] = [];
let ON = false;

/** before the city is built: the map's box for the church out (its footprint kept as the church's own), the lawns cleared and planted */
export function prepareMemorialChurch(map: MapData): void {
  MEMORIAL_CHURCH.length = 0; ON = false;
  if (map.area !== AREA) return;
  const b = map.buildings.find((x) => x.name === 'All Souls Cawnpore Memorial Church');
  if (!b) return;
  ON = true;
  MEMORIAL_CHURCH.push({ pts: b.pts, h: 9, name: '', kind: 'yes' } as unknown as Building);
  const inZone = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return u > Z0 - 2 && u < Z1 + 1 && v > ZV0 - 1 && v < ZV1 + 2; };
  map.buildings = map.buildings.filter((x) => x !== b && !inZone(x.pts.reduce((s, p) => s + p[0], 0) / x.pts.length, x.pts.reduce((s, p) => s + p[1], 0) / x.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  for (const [u, v] of [[-70, -14], [-73, 8], [-74, 32], [-70, 51], [-50, 53], [-10, 53], [8, 50], [12, 36], [-8, 24], [-52, -17], [-62, -6], [10, 16]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'memorial_church' });
}

const BRICK = '#a14a35', STONE = '#b89a7c', DARK = '#26303a', GLOW = '#e8c874';

/** a canvas of running brick with whatever `draw` lays over it */
function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, brick = true): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!;
  if (brick) { g.fillStyle = BRICK; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(50,18,10,0.22)'; g.fillRect(0, y, w, 1); for (let x = (y / 8) % 2 ? 0 : 12; x < w; x += 24) g.fillRect(x, y, 1, 8); } }
  draw(g);
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** a round-headed (or, with `pt`, pointed) opening from the sill `yb` up to the crown `yt` */
function arch(g: CanvasRenderingContext2D, x0: number, x1: number, yb: number, yt: number, pt = false): void {
  const r = (x1 - x0) / 2, ys = yt + (pt ? r * 1.5 : r);
  g.beginPath(); g.moveTo(x0, yb); g.lineTo(x0, ys);
  if (pt) { g.quadraticCurveTo(x0, yt + r * 0.5, x0 + r, yt); g.quadraticCurveTo(x1, yt + r * 0.5, x1, ys); } else g.arc(x0 + r, ys, r, Math.PI, 0);
  g.lineTo(x1, yb); g.closePath(); g.fill();
}
const lit = (): string => (NIGHT ? GLOW : DARK);

export class MemorialChurch {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): MemorialChurch | null { return map.area === AREA && ON ? new MemorialChurch() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), TILE = '#8e4a3a', HA = 7, HN = 14;
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const matOf = (t: THREE.Texture, alpha = false): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide, alphaTest: alpha ? 0.5 : 0, emissive: new THREE.Color(NIGHT && !alpha ? '#6a5a3a' : '#000000'), emissiveMap: NIGHT && !alpha ? t : null, emissiveIntensity: 0.45 });
    /** upright textured walls: each [a, b, y0, y1, n] is one quad with the texture repeated n times along it */
    const walls = (mat: THREE.Material, list: [P2, P2, number, number, number][]): void => {
      const pos: number[] = [], uv: number[] = [];
      for (const [a, b, y0, y1, n] of list) { pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]); uv.push(0, 0, n, 0, n, 1, 0, 0, n, 1, 0, 1); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.computeVertexNormals();
      const m = new THREE.Mesh(bg, mat); m.castShadow = m.receiveShadow = true; this.group.add(m);
    };
    const plain = (pos: number[], col: string): void => { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.computeVertexNormals(); const m = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = true; this.group.add(m); };
    const P = (u: number, y: number, v: number): number[] => { const [x, z] = W(u, v); return [x, y, z]; };
    const pinnacle = (u: number, v: number, top: number, w: number): void => { box(u, top / 2, v, w, top, w, BRICK); box(u, top + 0.12, v, w + 0.3, 0.24, w + 0.3, STONE); const [x, z] = W(u, v); g.add(new THREE.ConeGeometry(w * 0.72, w * 2.2, 4), STONE, new THREE.Matrix4().makeTranslation(x, top + 0.24 + w * 1.1, z).multiply(new THREE.Matrix4().makeRotationY(ry + Math.PI / 4))); };

    // ---- the aisles: the footprint's own walls, brick banded in sandstone on a stone plinth, a cross-shaped slit in every bay
    const aisle = tex(256, 256, (c) => { c.fillStyle = STONE; c.fillRect(0, 218, 256, 38); c.fillRect(0, 150, 256, 9); c.fillRect(0, 0, 256, 12); c.fillRect(0, 96, 256, 5);
      c.fillStyle = STONE; c.fillRect(108, 40, 40, 50); c.fillStyle = DARK; c.fillRect(123, 46, 10, 38); c.fillRect(113, 56, 30, 9); });
    const ring = MEMORIAL_CHURCH[0].pts as P2[];
    walls(matOf(aisle), ring.map((a, i): [P2, P2, number, number, number] => { const b = ring[(i + 1) % ring.length]; return [a, b, 0, HA, Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3.6))]; }));
    mb.polygon(ring, HA, C(TILE));
    // ---- the nave above them: paired round-headed windows between stone shafts under a corbel table, the tiled roof
    const V0 = -7.6, V1 = 4.6, UW = -35.9, UE = 6;
    const cler = tex(256, 256, (c) => { c.fillStyle = STONE; c.fillRect(0, 236, 256, 20); c.fillRect(0, 0, 256, 10); for (let x = 6; x < 256; x += 22) { c.fillStyle = STONE; arch(c, x, x + 16, 34, 12); c.fillStyle = BRICK; arch(c, x + 3, x + 13, 34, 16); }
      c.fillStyle = STONE; arch(c, 44, 122, 214, 62); arch(c, 134, 212, 214, 62); c.fillStyle = lit(); arch(c, 54, 112, 206, 74); arch(c, 144, 202, 206, 74); c.fillStyle = STONE; c.fillRect(0, 150, 256, 4); });
    walls(matOf(cler), [[W(UW, V0), W(UE, V0), HA, HN, 12], [W(UW, V1), W(UE, V1), HA, HN, 12]]);
    { const vm = (V0 + V1) / 2, rise = 4.6, e = 0.5, pos: number[] = [], gab: number[] = [];
      for (const v of [V0 - e, V1 + e]) pos.push(...P(UW - 0.2, HN, v), ...P(UE + e, HN, v), ...P(UE + e, HN + rise, vm), ...P(UW - 0.2, HN, v), ...P(UE + e, HN + rise, vm), ...P(UW - 0.2, HN + rise, vm));
      for (const u of [UW, UE]) gab.push(...P(u, HN, V0), ...P(u, HN, V1), ...P(u, HN + rise, vm));
      plain(pos, TILE); plain(gab, BRICK);
      box(UE, (HA + HN) / 2, vm, 0.3, HN - HA, V1 - V0, BRICK);
      // ---- the west front: three arched doors, a row of small arches, the great rose window, the cross on the gable, the turrets
      const front = tex(512, 592, (c) => { const S = STONE; c.fillStyle = S; c.fillRect(0, 556, 512, 36); c.fillRect(0, 330, 512, 12); c.fillRect(0, 0, 512, 10);
        for (const [x0, x1] of [[70, 170], [196, 316], [342, 442]] as P2[]) { c.fillStyle = S; arch(c, x0 - 12, x1 + 12, 560, x0 === 196 ? 340 : 372, true); c.fillStyle = '#2a1c16'; arch(c, x0, x1, 560, x0 === 196 ? 356 : 388, true); c.fillStyle = '#4a3226'; c.fillRect(x0 + 6, 470, x1 - x0 - 12, 90); }
        for (let x = 40; x < 470; x += 40) { c.fillStyle = S; arch(c, x, x + 30, 326, 268); c.fillStyle = lit(); arch(c, x + 7, x + 23, 322, 278); }
        const cx = 256, cy = 146, R = 96; c.fillStyle = S; c.beginPath(); c.arc(cx, cy, R + 14, 0, 7); c.fill(); c.fillStyle = BRICK; c.beginPath(); c.arc(cx, cy, R + 4, 0, 7); c.fill(); c.fillStyle = S; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill();
        c.fillStyle = lit(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.beginPath(); c.arc(cx + Math.cos(a) * 66, cy + Math.sin(a) * 66, 17, 0, 7); c.fill(); c.beginPath(); c.moveTo(cx + Math.cos(a - 0.17) * 26, cy + Math.sin(a - 0.17) * 26); c.lineTo(cx + Math.cos(a - 0.2) * 52, cy + Math.sin(a - 0.2) * 52); c.lineTo(cx + Math.cos(a + 0.2) * 52, cy + Math.sin(a + 0.2) * 52); c.lineTo(cx + Math.cos(a + 0.17) * 26, cy + Math.sin(a + 0.17) * 26); c.fill(); }
        c.beginPath(); c.arc(cx, cy, 16, 0, 7); c.fill(); });
      front.wrapS = THREE.ClampToEdgeWrapping;
      walls(matOf(front), [[W(UW - 0.06, V1), W(UW - 0.06, V0), 0, HN, 1]]);
      box(UW - 0.05, HN + 0.15, vm, 0.3, 0.3, V1 - V0 + 0.4, STONE); box(UW, HN + rise + 1.1, vm, 0.2, 2.2, 0.2, STONE); box(UW, HN + rise + 1.5, vm, 0.2, 0.2, 1.2, STONE);
      for (const v of [V0 - 0.3, V1 + 0.3]) pinnacle(UW + 0.4, v, HN + 3.2, 1.5);
      for (const v of [-10.5, 7.6]) pinnacle(-35.2, v, HA + 1.6, 1.1);
      for (const [u, v] of [[-12.6, -17.3], [7.6, 8.1], [-12, 10]] as P2[]) pinnacle(u, v, HA + 1.2, 0.9);
      for (let i = 0; i < 3; i++) box(UW - 0.9 - i * 0.45, 0.12 * (3 - i) / 2 + 0.02, vm, 0.45, 0.12 * (3 - i), V1 - V0 - 1, '#b9b4a8'); }
    // ---- the apse: round, tall two-light windows, a gallery of small arches under the eaves, a half-cone roof
    { const ap = tex(256, 512, (c) => { c.fillStyle = STONE; c.fillRect(0, 482, 256, 30); c.fillRect(0, 300, 256, 8); c.fillRect(0, 96, 256, 8); c.fillRect(0, 0, 256, 10);
        for (let x = 10; x < 250; x += 40) { c.fillStyle = STONE; arch(c, x, x + 30, 92, 26); c.fillStyle = DARK; arch(c, x + 6, x + 24, 90, 34); }
        c.fillStyle = STONE; arch(c, 58, 198, 290, 118, true); c.fillStyle = lit(); arch(c, 72, 122, 282, 150, true); arch(c, 134, 184, 282, 150, true);
        c.fillStyle = STONE; c.fillRect(0, 0, 10, 512); c.fillRect(246, 0, 10, 512); }), [x, z] = W(6, -1.8);
      ap.repeat.set(8, 1);
      const cy = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 12, 32, 1, true), matOf(ap)); cy.position.set(x, 6, z); cy.castShadow = true; this.group.add(cy);
      g.add(new THREE.ConeGeometry(6.4, 4, 32), TILE, new THREE.Matrix4().makeTranslation(x, 14, z)); g.cyl(x, 11.9, z, 6.15, 0.25, STONE, 32); }
    // ---- the bell tower: brick banded in stone, slits up its faces, the belfry's paired openings, the stone spire and cross
    { const u0 = 1.5, u1 = 7.7, v0 = -17.9, v1 = -11.7, HT = 27, um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
      const tw = tex(256, 1024, (c) => { c.fillStyle = STONE; for (const y of [0, 200, 420, 620, 800, 990]) c.fillRect(0, y, 256, y === 990 ? 34 : 12); c.fillRect(0, 0, 14, 1024); c.fillRect(242, 0, 14, 1024);
        c.fillStyle = STONE; arch(c, 52, 122, 196, 40, true); arch(c, 134, 204, 196, 40, true); c.fillStyle = '#16191d'; arch(c, 62, 112, 190, 56, true); arch(c, 144, 194, 190, 56, true);
        for (const y of [300, 500, 700]) { c.fillStyle = STONE; arch(c, 108, 148, y + 80, y - 10); c.fillStyle = DARK; arch(c, 118, 138, y + 74, y); }
        for (let x = 20; x < 236; x += 24) { c.fillStyle = STONE; arch(c, x, x + 18, 232, 212); } });
      tw.wrapS = THREE.ClampToEdgeWrapping;
      const q: P2[] = [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
      walls(matOf(tw), q.map((a, i): [P2, P2, number, number, number] => [a, q[(i + 1) % 4], 0, HT, 1]));
      mb.polygon(q, HT, C(STONE)); box(um, HT + 0.2, vm, u1 - u0 + 0.6, 0.4, v1 - v0 + 0.6, STONE);
      const [x, z] = W(um, vm); g.add(new THREE.ConeGeometry(4.2, 10, 4), '#9c7f66', new THREE.Matrix4().makeTranslation(x, HT + 5.4, z).multiply(new THREE.Matrix4().makeRotationY(ry + Math.PI / 4)));
      for (const u of [u0 + 0.4, u1 - 0.4]) for (const v of [v0 + 0.4, v1 - 0.4]) { const [px, pz] = W(u, v); g.add(new THREE.ConeGeometry(0.55, 2.6, 4), STONE, new THREE.Matrix4().makeTranslation(px, HT + 1.7, pz).multiply(new THREE.Matrix4().makeRotationY(ry + Math.PI / 4))); }
      box(um, HT + 11.2, vm, 0.16, 1.8, 0.16, '#3a3d40'); box(um, HT + 11.5, vm, 0.16, 0.16, 0.9, '#3a3d40'); }

    // ---- the grounds: lawns, the paved apron, the walk to the garden
    mb.polygon([W(Z0, ZV0), W(Z1, ZV0), W(Z1, ZV1), W(Z0, ZV1)], 0.03, C('#647f45'));
    mb.polygon([W(-46, -20), W(16, -20), W(16, 13), W(-46, 13)], 0.05, C('#a9a195'));
    k.walk([W(-30, 13), W(GARDEN[0], GARDEN[1] - GR)], 2.6, '#a9a195', 0.05); k.walk([W(16, 4), W(Z1 + 1, 4)], 3, '#a9a195', 0.05); k.walk([W(-46, -1.5), W(-56, -1.5), W(-62, 12)], 2.4, '#a9a195', 0.05);
    for (const [a0, a1] of [[100, 168], [192, 260]] as P2[]) k.hedge(Array.from({ length: 9 }, (_, i): P2 => { const a = ((a0 + ((a1 - a0) * i) / 8) * Math.PI) / 180; return W(-36 + Math.cos(a) * 17, -1.5 + Math.sin(a) * 17); }), 0.7, 0.7);
    // ---- the memorial garden: the carved stone screen of pointed arches between pinnacled piers, the white angel before a cross
    { const sc = tex(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.fillStyle = '#c9c2b2'; c.fillRect(0, 0, 256, 30); c.fillRect(0, 226, 256, 30);
        for (let x = 0; x < 256; x += 64) { c.fillRect(x - 5, 0, 10, 256); c.fillRect(x + 59, 0, 10, 256); c.lineWidth = 9; c.strokeStyle = '#c9c2b2'; c.beginPath(); c.moveTo(x + 5, 120); c.quadraticCurveTo(x + 5, 60, x + 32, 34); c.quadraticCurveTo(x + 59, 60, x + 59, 120); c.stroke(); c.beginPath(); c.arc(x + 32, 84, 11, 0, 7); c.stroke(); }
      }, false), list: [P2, P2, number, number, number][] = [];
      const pt = (i: number): P2 => { const a = ((i + 0.5) / 8) * Math.PI * 2; return W(GARDEN[0] + Math.cos(a) * GR, GARDEN[1] + Math.sin(a) * GR); };
      for (let i = 0; i < 8; i++) { const a = pt(i), b = pt(i + 1), [x, z] = a; if (i !== 5) list.push([a, b, 0, 3.2, 2]);
        g.box(x, 2.1, z, 0.7, 4.2, 0.7, '#c9c2b2', ry); g.add(new THREE.ConeGeometry(0.5, 1.8, 4), '#c9c2b2', new THREE.Matrix4().makeTranslation(x, 5.1, z).multiply(new THREE.Matrix4().makeRotationY(ry + Math.PI / 4))); k.solid.push([x, z, 0.6, 4]); }
      walls(matOf(sc, true), list);
      const [x, z] = W(GARDEN[0], GARDEN[1]); mb.disc(x, z, GR - 0.4, 0.06, C('#6a9448'), 24); mb.disc(x, z, 3.2, 0.08, C('#b9b4a8'), 20);
      g.cyl(x, 0.08, z, 1.5, 0.5, '#c9c2b2', 8).cyl(x, 0.58, z, 1.0, 1.0, '#d8d2c4', 8).cyl(x, 1.58, z, 0.5, 1.7, '#f4f1ea', 10, 0.26).sphere(x, 3.5, z, 0.25, '#f4f1ea'); k.solid.push([x, z, 1.6, 2]);
      for (const s of [-1, 1]) { const [wx, wz] = W(GARDEN[0] + s * 0.55, GARDEN[1] + 0.25); g.add(new THREE.BoxGeometry(0.75, 1.5, 0.12), '#f4f1ea', new THREE.Matrix4().makeTranslation(wx, 2.9, wz).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationZ(s * -0.35))); }
      box(GARDEN[0], 3.0, GARDEN[1] + 0.9, 0.22, 4.6, 0.22, '#d8d2c4'); box(GARDEN[0], 4.3, GARDEN[1] + 0.9, 1.7, 0.22, 0.22, '#d8d2c4');
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.shrub(x + Math.cos(a) * 5.6, z + Math.sin(a) * 5.6, ['#c2262d', '#f2c41c', '#e86aa0'][i % 3], 0.55); }
      if (NIGHT) k.bulbs.add(x, 4.5, z, '#ffe2a8', -1, 8); }
    // ---- graves inside a lattice fence, the banyan's platform, the name stone by the lane
    { const cu = -62, cv = 22; mb.polygon([W(cu - 6, cv - 5), W(cu + 6, cv - 5), W(cu + 6, cv + 5), W(cu - 6, cv + 5)], 0.05, C('#8a7a5c'));
      k.rail([W(cu - 6, cv - 5), W(cu + 6, cv - 5), W(cu + 6, cv + 5), W(cu - 6, cv + 5), W(cu - 6, cv - 2.5)], 1.1, '#d8d2c4');
      for (const [du, dv, c] of [[-3.6, -2.4, '#8a3a30'], [0, -2.4, '#b9b4a8'], [3.6, -2.4, '#d8d2c4'], [-3.6, 2.2, '#b9b4a8'], [0, 2.2, '#8a3a30'], [3.6, 2.2, '#b9b4a8']] as [number, number, string][]) { box(cu + du, 0.22, cv + dv, 2.1, 0.34, 1.0, c); box(cu + du - 1.2, 0.7, cv + dv, 0.14, 1.0, 0.14, '#d8d2c4'); box(cu + du - 1.2, 0.95, cv + dv, 0.14, 0.14, 0.6, '#d8d2c4'); k.shrub(...W(cu + du + 1.4, cv + dv + 0.9), '#c2262d', 0.3); } }
    { const [x, z] = W(-62, -6); g.cyl(x, 0, z, 3.4, 0.5, '#b9b4a8', 20).cyl(x, 0.5, z, 3.1, 0.05, '#8a7a5c', 20); k.solid.push([x, z, 3.4, 0.6]); }
    { const t = banner(1024, 420, '#d8d2c4', '#8a3a30', [{ text: "ALL SOULS' CATHEDRAL", size: 84, color: '#5a1f18', y: 96 }, { text: 'KANPUR MEMORIAL CHURCH', size: 66, color: '#5a1f18', y: 190 }, { text: 'कानपुर मेमोरियल चर्च', size: 70, color: '#5a1f18', y: 284 }, { text: 'A.D. 1875', size: 52, color: '#3a3d40', y: 368 }]);
      box(13.6, 1.1, 22, 0.5, 2.2, 5.2, '#b89a7c'); box(13.6, 0.15, 22, 1.0, 0.3, 5.8, '#9c7f66');
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.9), bannerMat(t, NIGHT ? 0.5 : 0.04)), [x, z] = W(13.87, 22); m.position.set(x, 1.15, z); m.rotation.y = Math.atan2(U[0], U[1]); this.group.add(m); }
    // ---- lamps and benches
    for (const [u, v] of [[-44, -18], [-44, 11], [-14, -18], [14, 11], [-34, 21], [-54, 30], [10, 26]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z); }
    for (const [u, v, r] of [[-22, 11.6, 0], [-4, 11.6, 0], [-44.6, -12, 1], [-44.6, 8, 1], [-18, 30, 1]] as [number, number, number][]) { const [x, z] = W(u, v); k.bench(x, z, ry + (r ? Math.PI / 2 : Math.PI)); }
    k.finish();
  }
}
