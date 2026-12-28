import * as THREE from 'three';
import { walkAlong } from './city';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 Chandra Shekhar Azad University of Agriculture and Technology (the eighteenth of Kanpur's places built from references,
 2026-12-28), in the Nawabganj part (kanpur_grid_n1_w1). OpenStreetMap has the campus's outline and a service road
 through it but not the old main building, so the building is set beside that road where the map's point for the
 university falls, on a footprint of my own (about 86 by 24 m), and the houses the map has on that ground are taken out.
 The look is from frames of three visitors' videos (YouTube ids zFjSDtC078s, w0caun39hkY, 6Q_BL0p8kRU):

   the building   sand-coloured stone, a row of pointed arches with green doors along the ground floor (one drawn bay
                  repeated), a taller middle block with two great ribbed grey domes on drums, small domed kiosks at the
                  corners, a porch of three arches
   the court      paved before it, a round garden in a kerb painted in colours with a bust in its middle, the yellow
                  security board
   the tower      the red centenary pillar, square, white-trimmed, a clock on each face under a pointed red roof,
                  royal palms about it
   and            the yellow domed pavilion with a white statue on the lawn, the gate of yellow and white piers under
                  the university's name, the cream wall with maroon piers along the road, kerbs in red and white
*/

const AREA = 'kanpur_grid_n1_w1';
export const CSA: Building[] = [];
const O: P2 = [-529, 24], U: P2 = [0.827, 0.5625], V: P2 = [0.5625, -0.827];      // along the service road; away from it, to the building
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
const STONE = '#d9cba6', STONE_D = '#c2b28a', DOME = '#9d9a90';
const TOWER: P2 = [-41, 24], PAV: P2 = [41, 24], GARDEN: P2 = [0, 27];
let ON = false;

/** before the city is built: the ground cleared, the building's own footprints kept for collision, the campus's trees */
export function prepareCsaUniversity(map: MapData): void {
  CSA.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * V[0] + (z - O[1]) * V[1]];
  const inSite = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return u > -56 && u < 56 && v > 2 && v < 88; };
  map.buildings = map.buildings.filter((b) => !inSite(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !inSite(q.p[0], q.p[1]));
  for (const [u0, u1, v0, v1, h] of [[-15, 15, 44, 68, 9.4], [-43, -15, 47, 65, 6.6], [15, 43, 47, 65, 6.6]]) CSA.push({ pts: [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], h, name: '', kind: 'yes' } as unknown as Building);
  let sd = 53; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let u = -54; u < 56; u += 11) for (let v = 8; v < 88; v += 11) {
    const tu = u + rnd() * 7, tv = v + rnd() * 7;
    if (tv > 38 && tv < 73 && Math.abs(tu) < 48) continue;                              // the building
    if (tv < 42 && Math.abs(tu) < 30) continue;                                         // the court and the drive
    if (Math.hypot(tu - TOWER[0], tv - TOWER[1]) < 8 || Math.hypot(tu - PAV[0], tv - PAV[1]) < 8) continue;
    const [x, z] = W(tu, tv);
    map.furniture.push({ t: 'tree', p: [x, z], src: 'csa' });
  }
}

/** one bay of the wall: a pointed arch with a green door below; on the taller block a window under a stone shade above */
function bayTexture(floors: 1 | 2): THREE.CanvasTexture {
  const Wd = 256, HH = floors === 1 ? 480 : 700, cv = document.createElement('canvas'); cv.width = Wd; cv.height = HH;
  const g = cv.getContext('2d')!;
  let s = 29; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.fillStyle = STONE; g.fillRect(0, 0, Wd, HH);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${90 + r() * 60},${80 + r() * 50},${50 + r() * 40},${0.04 + r() * 0.05})`; g.fillRect(r() * Wd, r() * HH, 20 + r() * 70, 4 + r() * 14); }
  for (let x = 6; x < Wd; x += 36) { g.fillStyle = STONE_D; g.fillRect(x, 0, 24, 22); }  // the toothed top
  g.fillStyle = STONE_D; g.fillRect(0, 34, Wd, 10); g.fillStyle = '#b3a37c'; g.fillRect(0, 44, Wd, 4);
  const base = HH - 30, top = HH - 330;                                                  // the arch
  g.fillStyle = '#b8a880'; g.beginPath(); g.moveTo(36, base); g.lineTo(36, top + 120); g.quadraticCurveTo(40, top + 30, 128, top - 14); g.quadraticCurveTo(216, top + 30, 220, top + 120); g.lineTo(220, base); g.fill();
  g.fillStyle = '#2a2620'; g.beginPath(); g.moveTo(50, base); g.lineTo(50, top + 124); g.quadraticCurveTo(56, top + 50, 128, top + 8); g.quadraticCurveTo(200, top + 50, 206, top + 124); g.lineTo(206, base); g.fill();
  g.fillStyle = NIGHT ? '#3c5a3e' : '#2f7d4a'; g.fillRect(72, base - 150, 112, 150);
  g.fillStyle = '#1f5a34'; g.fillRect(126, base - 150, 4, 150); for (let y = base - 140; y < base; y += 16) g.fillRect(76, y, 104, 3);
  g.fillStyle = '#a89870'; g.fillRect(0, base, Wd, 30);
  if (floors === 2) {
    g.fillStyle = STONE_D; g.fillRect(0, 300, Wd, 12);
    g.fillStyle = '#b3a37c'; g.fillRect(60, 96, 136, 12);                               // the stone shade
    g.fillStyle = NIGHT ? '#c9b676' : '#2c3238'; g.fillRect(80, 112, 96, 150);
    g.fillStyle = STONE; g.fillRect(126, 112, 4, 150); g.fillRect(80, 180, 96, 4);
    g.fillStyle = '#b3a37c'; g.fillRect(72, 262, 112, 8);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class CsaUniversity {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): CsaUniversity | null { return map.area === AREA && ON ? new CsaUniversity() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]);
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const line = (w: P2[]): P2[] => w.map(([u, v]) => W(u, v));
    const face = (u: number, y: number, v: number, w: number, h: number, mat: THREE.Material, du: number, dv: number): void => {
      const nx = U[0] * du + V[0] * dv, nz = U[1] * du + V[1] * dv, [x, z] = W(u, v), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    const mats = { 1: new THREE.MeshStandardMaterial({ map: bayTexture(1), roughness: 0.85, side: THREE.DoubleSide }), 2: new THREE.MeshStandardMaterial({ map: bayTexture(2), roughness: 0.85, side: THREE.DoubleSide }) };
    /** a block of the building: four drawn walls, a flat roof with a rim */
    const block = (u0: number, u1: number, v0: number, v1: number, h: number, floors: 1 | 2): void => {
      const pts = line([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < 4; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4], nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3.5)); pos.push(ax, 0, az, bx, 0, bz, bx, h, bz, ax, 0, az, bx, h, bz, ax, h, az); uv.push(0, 0, nb, 0, nb, 1, 0, 0, nb, 1, 0, 1); }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, mats[floors]); m.castShadow = m.receiveShadow = true; this.group.add(m);
      mb.polygon(pts, h - 0.25, C('#a8a08a'));
      mb.slab([...pts, pts[0]], 0.7, h - 0.5, h - 0.3, C(STONE_D));
    };
    /** a small domed kiosk on four posts */
    const kiosk = (u: number, y: number, v: number, s = 1): void => {
      const [x, z] = W(u, v);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.cyl(x + a * 0.6 * s, y, z + b * 0.6 * s, 0.09 * s, 1.5 * s, STONE, 5);
      g.box(x, y + 1.56 * s, z, 1.9 * s, 0.14 * s, 1.9 * s, STONE_D, ry).sphere(x, y + 1.62 * s, z, 0.85 * s, DOME, 1, 0.85, 1).cyl(x, y + 2.3 * s, z, 0.04 * s, 0.5 * s, '#6b675e', 4);
    };
    /** a great ribbed dome on an eight-sided drum, kiosks at its four corners */
    const dome = (u: number, v: number, y: number, r: number): void => {
      const [x, z] = W(u, v);
      g.cyl(x, y, z, r * 1.06, 2.2, STONE, 8).cyl(x, y + 2.2, z, r * 1.12, 0.3, STONE_D, 8);
      g.sphere(x, y + 2.4, z, r, DOME, 1, 1.06, 1);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; for (let j = 0; j < 6; j++) { const e0 = (j / 6) * 1.45, e1 = ((j + 1) / 6) * 1.45; g.rod(new THREE.Vector3(x + Math.cos(a) * Math.cos(e0) * r * 1.01, y + 2.4 + Math.sin(e0) * r * 1.07, z + Math.sin(a) * Math.cos(e0) * r * 1.01), new THREE.Vector3(x + Math.cos(a) * Math.cos(e1) * r * 1.01, y + 2.4 + Math.sin(e1) * r * 1.07, z + Math.sin(a) * Math.cos(e1) * r * 1.01), 0.07, '#8a877e', 4); } }
      g.cyl(x, y + 2.4 + r * 1.04, z, 0.3, 0.5, '#8a877e', 8).sphere(x, y + 3.1 + r * 1.04, z, 0.28, '#8a877e').cyl(x, y + 3.2 + r * 1.04, z, 0.05, 1.0, '#6b675e', 4);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kiosk(u + a * (r + 0.6), y, v + b * (r + 0.6), 1.05);
    };
    mb.polygon(line([[-56, 4.7], [56, 4.7], [56, 88], [-56, 88]]), 0.045, C('#6d8f4c'));          // the campus's grass under it all
    // ---- the building: the middle block with its two domes, a wing each side, the porch of three arches
    block(-15, 15, 44, 68, 9.4, 2);
    block(-43, -15, 47, 65, 6.6, 1);
    block(15, 43, 47, 65, 6.6, 1);
    dome(-7.2, 56, 9.4, 4.9); dome(7.2, 56, 9.4, 4.9);
    for (const s of [-1, 1]) { kiosk(s * 41.6, 6.6, 48.4, 1.2); kiosk(s * 41.6, 6.6, 63.6, 1.2); kiosk(s * 29, 6.6, 56, 1.5); }
    {
      const pts = line([[-6.5, 38.5], [6.5, 38.5], [6.5, 44], [-6.5, 44]]), pos: number[] = [], uv: number[] = [];
      for (const [i, nb] of [[3, 1], [0, 3], [1, 1]]) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4]; pos.push(ax, 0, az, bx, 0, bz, bx, 6.6, bz, ax, 0, az, bx, 6.6, bz, ax, 6.6, az); uv.push(0, 0, nb, 0, nb, 1, 0, 0, nb, 1, 0, 1); }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, mats[1]); m.castShadow = true; this.group.add(m);
      mb.polygon(pts, 6.4, C('#a8a08a')); mb.slab([...pts, pts[0]], 0.6, 6.1, 6.35, C(STONE_D));
      kiosk(-5.4, 6.6, 39.6, 1); kiosk(5.4, 6.6, 39.6, 1);
      for (let i = 0; i < 3; i++) box(0, 0.08 + i * 0.15, 37.4 - i * 0.45 + 0.45, 12 - i, 0.15, 0.9, '#b3a37c');
      const tex = banner(1024, 128, STONE, STONE, [{ text: 'कृषि महाविद्यालय  ·  स्थापित 1893', size: 64, color: '#5a3a1c', y: 84 }]);
      face(0, 7.9, 43.9, 12, 1.1, bannerMat(tex, NIGHT ? 0.25 : 0.03), 0, -1);
      k.rings.push({ ring: line([[-6.5, 44], [-6.5, 38.5], [6.5, 38.5], [6.5, 44]]), h: 6.6, thin: true });
    }
    // ---- the court: paving, the round garden in its coloured kerb, the bust, the security board
    mb.polygon(line([[-30, 8], [30, 8], [30, 43.6], [-30, 43.6]]), 0.07, C('#a8705c'));
    mb.ribbon(line([[0, 0], [0, 12]]), 9, 0.075, C('#8f8a80'));
    {
      const [gu, gv] = GARDEN, [x, z] = W(gu, gv), R = 8.2, cols = ['#d9432f', '#27b6c9', '#f4f2ec', '#f2c41c'];
      mb.disc(x, z, R, 0.1, C('#6f9a4c'), 28);
      for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; g.box(x + Math.cos(a) * R, 0.2, z + Math.sin(a) * R, 1.2, 0.4, 0.36, cols[i % 4], -(a + Math.PI / 2)); }
      for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; g.box(x + Math.cos(a) * (R - 1.4), 0.4, z + Math.sin(a) * (R - 1.4), 2.2, 0.7, 0.7, '#3f7a3d', -(a + Math.PI / 2)); }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3; k.shrub(x + Math.cos(a) * 3.6, z + Math.sin(a) * 3.6, i % 2 ? '#d8437a' : '#f2c41c', 0.6); }
      g.box(x, 0.8, z, 1.4, 1.6, 1.4, '#e9e3d2', ry).box(x, 1.7, z, 1.7, 0.2, 1.7, STONE_D, ry).box(x, 2.05, z, 0.85, 0.5, 0.5, '#3d3a36', ry).sphere(x, 2.56, z, 0.29, '#3d3a36', 1, 1.15, 1);
      const tex = banner(512, 256, '#f1eee6', '#7a2a1c', [{ text: 'चन्द्र शेखर आज़ाद', size: 56, color: '#7a2a1c', y: 110 }, { text: '1906 – 1931', size: 44, color: '#3d3a36', y: 190 }]);
      face(gu, 1.0, gv - 0.72, 1.2, 0.6, bannerMat(tex, 0.04), 0, -1);
      k.rings.push({ ring: Array.from({ length: 21 }, (_, i): P2 => [x + Math.cos((i / 20) * Math.PI * 2) * R, z + Math.sin((i / 20) * Math.PI * 2) * R]), h: 0.7, thin: true });
      const sec = banner(512, 256, '#f2c41c', '#b0261e', [{ text: 'STOP', size: 60, color: '#b0261e', y: 78 }, { text: 'UNIVERSITY SECURITY', size: 44, color: '#22262a', y: 150 }, { text: 'C.S.A. University, Kanpur-2', size: 32, color: '#22262a', y: 210 }]);
      const [sx, sz] = W(7.5, 12.5); k.board(sx, sz, ry, 2.4, 1.2, 1.1, bannerMat(sec, 0.04));
    }
    // kerbs in red and white along the drive and the court's front, lamps
    for (const run of [line([[-4.7, 5], [-4.7, 8], [-30, 8]]), line([[4.7, 5], [4.7, 8], [30, 8]])]) { let n = 0; walkAlong(run, 1.0, (x, z, dx, dz) => { g.box(x, 0.16, z, 1.0, 0.32, 0.34, n++ % 2 ? '#f4f2ec' : '#c2262d', -Math.atan2(dz, dx)); }, 0.5); }
    for (const [u, v] of [[-28, 11], [28, 11], [-28, 40], [28, 40], [-12, 11], [12, 11]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z); }
    for (const [u, v] of [[-22, 41.4], [22, 41.4]] as P2[]) { const [x, z] = W(u, v); k.bench(x, z, ry + Math.PI / 2); }
    // ---- the red centenary pillar, royal palms about it
    {
      const [tu, tv] = TOWER, [x, z] = W(tu, tv), RD = '#a8322a', WH = '#f1eee6';
      g.box(x, 0.4, z, 5.6, 0.8, 5.6, '#b9b3a6', ry).box(x, 5.0, z, 3.6, 8.4, 3.6, RD, ry).box(x, 9.3, z, 4.0, 0.3, 4.0, WH, ry).box(x, 11.0, z, 3.0, 3.2, 3.0, RD, ry).box(x, 12.7, z, 3.5, 0.3, 3.5, WH, ry);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const [cx, cz] = W(tu + a * 1.8, tv + b * 1.8); g.box(cx, 5.0, cz, 0.3, 8.4, 0.3, WH, ry); }
      g.add(new THREE.ConeGeometry(2.7, 3.2, 4), RD, new THREE.Matrix4().makeRotationY(ry + Math.PI / 4).setPosition(x, 14.45, z));
      g.cyl(x, 16.0, z, 0.05, 1.2, '#6b675e', 4);
      const clock = this.clock(), name = banner(512, 256, '#a8322a', '#f1eee6', [{ text: 'शताब्दी स्तंभ', size: 84, color: '#f1eee6', y: 110 }, { text: '1921 – 2021', size: 64, color: '#f1eee6', y: 200 }]);
      for (const [du, dv] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        face(tu + du * 1.52, 11.0, tv + dv * 1.52, 2.1, 2.1, new THREE.MeshStandardMaterial({ map: clock, transparent: true, emissive: new THREE.Color(NIGHT ? '#6a6250' : '#000000') }), du, dv);
        face(tu + du * 1.82, 6.8, tv + dv * 1.82, 2.9, 1.45, bannerMat(name, NIGHT ? 0.3 : 0.04), du, dv);
        box(tu + du * 1.82, 2.6, tv + dv * 1.82, du ? 0.06 : 1.4, 2.6, du ? 1.4 : 0.06, WH);
      }
      k.solid.push([x, z, 2.9, 14]);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.4, [px, pz] = W(tu + Math.cos(a) * 6.4, tv + Math.sin(a) * 6.4); k.palm(px, pz); }
    }
    // ---- the yellow pavilion with the white statue, on its lawn
    {
      const [pu, pv] = PAV, [x, z] = W(pu, pv), Y = '#e8b83c';
      mb.disc(x, z, 7.5, 0.08, C('#6f9a4c'), 24); mb.disc(x, z, 3.4, 0.22, C('#d9cdb4'), 16);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; g.cyl(x + Math.cos(a) * 2.5, 0.22, z + Math.sin(a) * 2.5, 0.2, 4.2, Y, 8); k.solid.push([x + Math.cos(a) * 2.5, z + Math.sin(a) * 2.5, 0.25, 4]); }
      g.cyl(x, 4.4, z, 3.1, 0.5, Y, 8).cyl(x, 4.9, z, 2.6, 0.5, '#d9a82c', 8).sphere(x, 5.3, z, 2.4, Y, 1, 0.8, 1).cyl(x, 7.1, z, 0.2, 0.5, '#d9a82c', 6).sphere(x, 7.75, z, 0.22, '#d9a82c');
      g.box(x, 0.75, z, 1.2, 1.1, 1.2, '#e9e3d2', ry).cyl(x, 1.3, z, 0.24, 1.25, '#f4f2ec', 8, 0.2).sphere(x, 2.72, z, 0.2, '#f4f2ec').box(x, 2.1, z, 0.7, 0.16, 0.2, '#f4f2ec', ry);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (Math.abs(Math.cos(a - 3.9)) < 0.93) g.box(x + Math.cos(a) * 6.6, 0.45, z + Math.sin(a) * 6.6, 3.2, 0.9, 0.8, '#3f7a3d', -(a + Math.PI / 2)); }
      k.solid.push([x, z, 0.8, 2.8]);
      for (let i = 0; i < 5; i++) { const [px, pz] = W(pu + 9.5, pv - 8 + i * 5); k.palm(px, pz); }
    }
    // ---- the gate under the university's name, the cream wall with maroon piers along the road
    {
      const Y = '#e8c44c', WH = '#f4f2ec';
      for (const s of [-1, 1]) {
        const [x, z] = W(s * 6.2, 4.4);
        for (let i = 0; i < 6; i++) g.box(x, 0.5 + i, z, 1.7, 1.0, 1.7, i % 2 ? WH : Y, ry);
        g.box(x, 6.15, z, 2.1, 0.3, 2.1, '#8a2a22', ry); kiosk(s * 6.2, 6.3, 4.4, 0.9);
        k.solid.push([x, z, 1.1, 6]);
        const [lx, lz] = W(s * 5.0, 6.4);
        for (let j = 0; j < 12; j++) g.cyl(lx + V[0] * (j * 0.34 - 1.4), 0.1, lz + V[1] * (j * 0.34 - 1.4), 0.02, 2.1, '#5a2a22', 3);
      }
      box(0, 6.0, 4.4, 12.4, 1.7, 0.3, WH);
      const tex = banner(2048, 256, '#f4f2ec', '#8a2a22', [{ text: 'चन्द्र शेखर आज़ाद कृषि एवं प्रौद्योगिक विश्वविद्यालय, कानपुर', size: 100, color: '#1f6a3a', y: 162 }]);
      for (const dv of [-1, 1]) face(0, 6.0, 4.4 + dv * 0.17, 12, 1.5, bannerMat(tex, NIGHT ? 0.4 : 0.04), 0, dv);
      for (const run of [line([[-55, 4.4], [-7.2, 4.4]]), line([[7.2, 4.4], [55, 4.4]])]) {
        mb.slab(run, 0.3, 0, 1.3, C('#e6d9a8'));
        walkAlong(run, 4.2, (x, z) => { g.box(x, 1.0, z, 0.5, 2.0, 0.5, '#8a2a22', ry).box(x, 2.06, z, 0.62, 0.12, 0.62, '#6f2019', ry); }, 0.2);
        walkAlong(run, 0.2, (x, z) => { g.cyl(x, 1.3, z, 0.012, 0.6, '#5a2a22', 3); }, 0.1);
        mb.slab(run, 0.05, 1.86, 1.92, C('#5a2a22'));
        k.rings.push({ ring: run, h: 2, thin: true });
      }
    }
    k.finish();
  }

  /** the clock's face: white, black numerals' ticks and hands */
  private clock(): THREE.CanvasTexture {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!;
    x.fillStyle = '#f6f3ea'; x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill(); x.strokeStyle = '#3d3a36'; x.lineWidth = 8; x.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.lineWidth = i % 3 ? 4 : 8; x.beginPath(); x.moveTo(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); x.lineTo(128 + Math.sin(a) * 112, 128 - Math.cos(a) * 112); x.stroke(); }
    x.lineWidth = 9; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + 52, 128 - 34); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 - 30, 128 - 84); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
}
