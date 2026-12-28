import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, lineDist } from './parkKit';
import { pointInPoly, type Building, type MapData, type P2 } from './types';

/*
 G.S.V.M. Medical College (the seventeenth of Kanpur's places built from references, 2026-12-28), in the Swaroop Nagar
 part (kanpur_grid_n0_w1), north of the flyover. OpenStreetMap has the college's main building, a footprint of 37
 corners and about 8,400 m2, kept exactly, and the roads round it; the grounds before it are my own arrangement. The
 look is from frames of three students' videos (YouTube ids JJF7zRH_XuU, e_AMGFFA_bw, derX6yqIFAI):

   the building   four floors, white and cream, tall concrete fins standing between its bays of dark windows (one drawn
                  bay repeated along every wall), a flat roof with rows of solar panels; the porch with its canopy
                  where the drive comes up to the door
   the front      the name wall of beige stone with the college's name in blue letters, by the gate; the boundary wall
                  painted light blue with a grille over it and students' paintings along it
   the grounds    lawns either side of the drive, royal palms along it, old trees, hedges, a round bed with the flag
                  and a bust on a pedestal (the bust and the bed are my own)
*/

const AREA = 'kanpur_grid_n0_w1';
export const GSVM: Building[] = [];
const H = 15.6, WALL_Z = -104, GATE_X = 192.5;
const DRIVE: P2[] = [[190, -90], [207, -184]];
const LAWNS: P2[][] = [[[135, -110], [187.4, -110], [200.8, -182], [135, -193]], [[198.6, -110], [280, -110], [280, -170], [212.4, -178]]];
const BED: P2 = [164, -150];

/** before the city is built: the main building out of the city's build, the grounds' trees */
export function prepareGsvm(map: MapData): void {
  GSVM.length = 0;
  if (map.area !== AREA) return;
  const main = map.buildings.find((b) => b.pts.length === 37 && Math.abs(b.pts[0][0] - 240.3) < 3 && Math.abs(b.pts[0][1] + 288.1) < 3);
  if (!main) return;
  GSVM.push(main);
  map.buildings = map.buildings.filter((b) => b !== main);
  const ring = [...main.pts, main.pts[0]];
  let sd = 41; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let x = 74; x < 304; x += 13) for (let z = -350; z < -106; z += 13) {
    const tx = x + rnd() * 8, tz = z + rnd() * 8;
    if (pointInPoly(tx, tz, main.pts) || lineDist(tx, tz, ring) < 7.5) continue;
    if (lineDist(tx, tz, DRIVE) < 9 || Math.hypot(tx - BED[0], tz - BED[1]) < 9 || (Math.abs(tz - WALL_Z) < 5) || (Math.abs(tx - 177) < 17 && tz > -200 && tz < -174)) continue;
    if (map.buildings.some((b) => Math.abs(b.pts[0][0] - tx) < 60 && Math.abs(b.pts[0][1] - tz) < 60 && (pointInPoly(tx, tz, b.pts) || lineDist(tx, tz, [...b.pts, b.pts[0]]) < 3))) continue;
    if (map.roads.some((r) => r.pts.some((p) => Math.abs(p[0] - tx) < 130 && Math.abs(p[1] - tz) < 130) && lineDist(tx, tz, r.pts) < r.w / 2 + 2.5)) continue;
    const lawn = LAWNS.some((l) => pointInPoly(tx, tz, l));
    if (lawn && rnd() < 0.55) continue;                     // the lawns stay open
    map.furniture.push({ t: 'tree', p: [tx, tz], src: 'gsvm' });
  }
}

/** one bay, four floors: cream wall, a white fin down each side, a dark window with a sill on every floor */
function bayTexture(): THREE.CanvasTexture {
  const W = 256, HH = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = HH;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#e9e3d2'; g.fillRect(0, 0, W, HH);
  g.fillStyle = '#d2ccba'; g.fillRect(0, 0, W, 46);                                   // the parapet
  g.fillStyle = '#b9b3a2'; g.fillRect(0, 44, W, 6);
  for (let f = 0; f < 4; f++) {
    const y = 60 + f * 236;
    g.fillStyle = '#d8d2c0'; g.fillRect(44, y + 176, 168, 44);                         // the panel under the window
    g.fillStyle = NIGHT && (f * 7) % 3 === 0 ? '#c9b676' : '#27323a'; g.fillRect(48, y + 22, 160, 150);
    g.fillStyle = '#e9e3d2'; g.fillRect(126, y + 22, 5, 150); g.fillRect(48, y + 76, 160, 4);
    g.fillStyle = '#a9a392'; g.fillRect(40, y + 172, 176, 7);
    g.fillStyle = 'rgba(60,50,30,0.14)'; g.fillRect(44, y + 180, 168, 12);
  }
  for (const x0 of [0, 226]) {                                                         // the fins, lit on one side
    g.fillStyle = '#f6f3ea'; g.fillRect(x0, 50, 30, HH - 50);
    g.fillStyle = 'rgba(40,35,25,0.22)'; g.fillRect(x0 === 0 ? 26 : 226, 50, 5, HH - 50);
  }
  g.fillStyle = '#9d9a90'; g.fillRect(0, HH - 40, W, 40);                              // the foot
  g.fillStyle = 'rgba(70,60,40,0.18)'; for (let i = 0; i < 9; i++) g.fillRect(30 + i * 23, 50 + (i % 4) * 9, 3, 60 + i * 17);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** the students' paintings on the boundary wall */
function muralTexture(n: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 256;
  const g = cv.getContext('2d')!, pal = ['#19b8d9', '#f2c41c', '#e8552f', '#7a3fb0', '#2f9a4e', '#f08ab2'];
  g.fillStyle = pal[n % 6]; g.fillRect(0, 0, 768, 256);
  for (let i = 0; i < 9; i++) { g.fillStyle = pal[(n + i * 2 + 1) % 6]; g.beginPath(); g.arc(60 + i * 84, 128 + Math.sin(i * 1.7 + n) * 50, 30 + ((i * 13 + n * 7) % 34), 0, 7); g.fill(); }
  g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.beginPath(); for (let x = 0; x <= 768; x += 16) g.lineTo(x, 200 + Math.sin(x / 40 + n) * 22); g.stroke();
  g.fillStyle = '#1e2430'; g.beginPath(); g.arc(384, 104, 44, 0, 7); g.fill(); g.fillRect(350, 140, 68, 90);              // a figure
  g.fillStyle = '#ffffff'; g.fillRect(376, 150, 16, 60); g.fillRect(354, 172, 60, 16);                                       // the cross on its coat
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class Gsvm {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): Gsvm | null { return map.area === AREA && GSVM.length ? new Gsvm(GSVM[0].pts) : null; }

  private constructor(pts: P2[]) {
    const k = this.k, g = k.geo, mb = k.mb, n = pts.length, ring = [...pts, pts[0]];
    this.group = k.group;
    // ---- the building on its footprint
    {
      const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < n; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3.7));
        pos.push(ax, 0, az, bx, 0, bz, bx, H, bz, ax, 0, az, bx, H, bz, ax, H, az); uv.push(0, 0, nb, 0, nb, 1, 0, 0, nb, 1, 0, 1);
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: bayTexture(), roughness: 0.8, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#1f1d19' : '#000000') }));
      m.castShadow = m.receiveShadow = true; this.group.add(m);
    }
    mb.polygon(pts, H - 0.3, C('#a8a69d'));
    mb.slab(ring, 0.5, H, H + 0.22, C('#c9c3b1'));
    // the solar panels, in rows along the front wing's line
    const fe = { a: pts[30], b: pts[31] }, fl = Math.hypot(fe.b[0] - fe.a[0], fe.b[1] - fe.a[1]), dx = (fe.b[0] - fe.a[0]) / fl, dz = (fe.b[1] - fe.a[1]) / fl;
    const ry = -Math.atan2(dz, dx);
    for (let x = 80; x < 262; x += 6.4) for (let z = -326; z < -184; z += 4.2) {
      if (!pointInPoly(x, z, pts) || lineDist(x, z, ring) < 3.6 || (Math.round(x / 6.4) + Math.round(z / 4.2)) % 9 === 0) continue;
      g.add(new THREE.BoxGeometry(5.6, 0.06, 2.3), '#1d3260', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, 0)).multiply(new THREE.Matrix4().makeRotationX(0.3)).setPosition(x, H + 0.55, z));
    }
    for (const [x, z] of [[130, -260], [236, -240], [170, -214]] as P2[]) if (pointInPoly(x, z, pts)) g.box(x, H + 1.5, z, 6, 3, 5, '#d8d2c0', ry).cyl(x, H + 3, z, 1.3, 1.8, '#3a3d42', 10);
    // ---- the porch: a canopy on four posts where the drive comes up, steps, the doors, the name on its edge
    let nx = dz, nz = -dx;
    const mx = (fe.a[0] + fe.b[0]) / 2 + dx * 9, mz = (fe.a[1] + fe.b[1]) / 2 + dz * 9;      // a street tree stands before the wall's middle, so the porch is 9 m along
    if (pointInPoly(mx + nx * 2, mz + nz * 2, pts)) { nx = -nx; nz = -nz; }
    const at = (t: number, o: number): P2 => [mx + dx * t + nx * o, mz + dz * t + nz * o];
    const box = (t: number, y: number, o: number, st: number, sy: number, so: number, col: string): void => { const [x, z] = at(t, o); g.box(x, y, z, st, sy, so, col, ry); };
    mb.polygon([at(-15, 0.2), at(15, 0.2), at(15, 16), at(-15, 16)], 0.07, C('#b9b5aa'));
    box(0, 4.6, 5.6, 16, 0.5, 9.4, '#f1eee6'); box(0, 5.0, 5.6, 16.6, 0.3, 9.9, '#c9c3b1');
    for (const t of [-7, 7]) for (const o of [1.6, 9.4]) { box(t, 2.2, o, 0.7, 4.4, 0.7, '#f1eee6'); const [x, z] = at(t, o); k.solid.push([x, z, 0.5, 4.4]); }
    for (let i = 0; i < 3; i++) box(0, 0.1 + i * 0.16, 2.4 - i * 0.5, 11 - i * 0.4, 0.16, 1.2, '#a9a59c');
    box(0, 1.9, 0.08, 7.2, 3.3, 0.14, '#2a3a44'); for (const t of [-1.8, 0, 1.8]) box(t, 1.9, 0.18, 0.1, 3.3, 0.08, '#c9cdd2');
    {
      const tex = banner(1024, 128, '#1f4fa3', '#ffffff', [{ text: 'गणेश शंकर विद्यार्थी स्मारक चिकित्सा महाविद्यालय, कानपुर', size: 50, color: '#ffffff', y: 82 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.5), bannerMat(tex, NIGHT ? 0.45 : 0.04)); const [x, z] = at(0, 10.62); m.position.set(x, 5.9, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
      box(0, 5.9, 10.5, 13.3, 1.7, 0.12, '#173d80');
      if (NIGHT) for (const t of [-4, 4]) { const [bx, bz] = at(t, 5.6); k.bulbs.add(bx, 4.2, bz, '#fff0cc', -1, 8); }
    }
    for (const t of [-11.5, 11.5]) for (let o = 1.5; o < 14; o += 3.1) { const [x, z] = at(t, o); k.shrub(x, z, t < 0 ? '#d8437a' : '#e8862a', 0.9); }
    // ---- the grounds: the lawns, the drive's palms and hedges, the round bed with the flag and the bust
    for (const l of LAWNS) { mb.polygon(l, 0.055, C('#6f9a4c')); mb.slab([...l, l[0]], 0.3, 0, 0.2, C('#b9b5aa')); }
    for (let z = -114; z > -176; z -= 9) {
      const xd = DRIVE[0][0] + ((z - DRIVE[0][1]) / (DRIVE[1][1] - DRIVE[0][1])) * (DRIVE[1][0] - DRIVE[0][0]);
      k.palm(xd - 7.4, z); k.palm(xd + 7.4, z);
      if (Math.round(z / 9) % 2 === 0) { k.lamp(xd - 5.2, z + 4.5); k.lamp(xd + 5.2, z + 4.5); }
    }
    k.hedge([[137, -112], [185.6, -112]], 0.9, 0.9); k.hedge([[200.6, -112], [278, -112]], 0.9, 0.9);
    {
      const [bx, bz] = BED;
      mb.disc(bx, bz, 6.2, 0.1, C('#7a5a3c'), 24);
      mb.slab(Array.from({ length: 25 }, (_, i): P2 => [bx + Math.cos((i / 24) * Math.PI * 2) * 6.2, bz + Math.sin((i / 24) * Math.PI * 2) * 6.2]), 0.3, 0, 0.4, C('#e9e3d2'));
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, r = i % 2 ? 4.6 : 3.1; g.sphere(bx + Math.cos(a) * r, 0.42, bz + Math.sin(a) * r, 0.42, ['#d8437a', '#f2c41c', '#e8552f'][i % 3], 1, 0.7, 1); g.sphere(bx + Math.cos(a) * r, 0.26, bz + Math.sin(a) * r, 0.5, '#3f7a3d', 1, 0.5, 1); }
      g.box(bx, 0.9, bz, 1.5, 1.8, 1.5, '#e9e3d2').box(bx, 1.9, bz, 1.8, 0.2, 1.8, '#c9c3b1').box(bx, 2.25, bz, 0.9, 0.5, 0.55, '#3d3a36').sphere(bx, 2.78, bz, 0.3, '#3d3a36', 1, 1.15, 1);
      const tex = banner(512, 256, '#f1eee6', '#1f4fa3', [{ text: 'गणेश शंकर विद्यार्थी', size: 50, color: '#1f4fa3', y: 110 }, { text: '1890 – 1931', size: 44, color: '#3d3a36', y: 190 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), bannerMat(tex, 0.04)); m.position.set(bx, 1.1, bz + 0.76); this.group.add(m);
      k.solid.push([bx, bz, 1.2, 3]);
      const fx = bx + 9, fz = bz + 4;
      g.cyl(fx, 0, fz, 0.5, 0.5, '#c9c3b1', 10).cyl(fx, 0.5, fz, 0.07, 13.5, '#d4d8dc', 6).sphere(fx, 14.1, fz, 0.13, '#d9b23c');
      for (const [i, col] of ['#f08a2c', '#f4f2ec', '#2f8a3a'].entries()) g.box(fx + 1.25, 13.5 - i * 0.55, fz, 2.4, 0.55, 0.03, col);
      g.cyl(fx + 1.25, 12.72, fz + 0.03, 0.2, 0.01, '#1f3fa3', 12);
      k.solid.push([fx, fz, 0.5, 13]);
    }
    for (const [x, z] of [[150, -170], [176, -128], [230, -130], [258, -156], [222, -160]] as P2[]) k.bench(x, z, x > 200 ? Math.PI : 0);
    // ---- the front: the gate, the name wall, the light blue wall with the students' paintings
    for (const run of [[[112, WALL_Z], [GATE_X - 5, WALL_Z]], [[GATE_X + 5, WALL_Z], [282, WALL_Z]]] as P2[][]) {
      mb.slab(run, 0.3, 0, 2.0, C('#9cc4dc'));
      mb.slab(run, 0.36, 2.0, 2.08, C('#e9e3d2'));
      for (let x = run[0][0]; x <= run[1][0]; x += 0.18) g.cyl(x, 2.08, WALL_Z, 0.012, 0.8, '#2c3530', 3);
      for (const y of [2.5, 2.88]) k.rod([run[0][0], y, WALL_Z], [run[1][0], y, WALL_Z], '#2c3530', 0.018);
      for (let x = run[0][0]; x <= run[1][0] + 0.1; x += (run[1][0] - run[0][0]) / Math.round((run[1][0] - run[0][0]) / 9)) g.box(x, 1.25, WALL_Z, 0.5, 2.5, 0.5, '#e9e3d2');
      let i = Math.round(run[0][0]);
      for (let x = run[0][0] + 5; x < run[1][0] - 4; x += 9) { const m = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.7), bannerMat(muralTexture(i++), 0.04)); m.position.set(x, 1.05, WALL_Z + 0.17); this.group.add(m); }
      k.rings.push({ ring: run, h: 2.9, thin: true });
    }
    for (const s of [-1, 1]) {
      const x = GATE_X + s * 5;
      g.box(x, 1.7, WALL_Z, 1, 3.4, 1, '#e9e3d2').box(x, 3.5, WALL_Z, 1.25, 0.2, 1.25, '#1f4fa3').sphere(x, 3.9, WALL_Z, 0.32, NIGHT ? '#fff4d0' : '#f4f1e6');
      if (NIGHT) k.bulbs.add(x, 3.9, WALL_Z, '#ffe2a8', -1, 6);
      k.solid.push([x, WALL_Z, 0.7, 3.5]);
      const cx = x - s * 0.6, cz = WALL_Z - 2.3;                          // a leaf of the gate, swung in
      for (let j = 0; j < 12; j++) g.cyl(cx, 0.1, cz + 1.8 - j * 0.34, 0.02, 2.2, '#22282c', 3);
      g.box(cx, 0.3, cz, 0.05, 0.08, 3.9, '#22282c').box(cx, 2.2, cz, 0.05, 0.08, 3.9, '#22282c');
    }
    {                                                                      // the name wall: beige stone, blue letters
      const x = GATE_X + 15, z = WALL_Z + 3.4;
      g.box(x, 2.3, z, 14, 4.6, 0.7, '#cbbf9f').box(x + 8.4, 3.1, z, 2.6, 6.2, 1.0, '#bdb08e').box(x, 0.2, z, 15, 0.4, 1.3, '#a9a59c');
      const tex = banner(1024, 330, '#cbbf9f', '#cbbf9f', [{ text: 'G. S. V. M.', size: 112, color: '#1f4fa3', y: 130 }, { text: 'MEDICAL COLLEGE, KANPUR', size: 70, color: '#1f4fa3', y: 250 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 4.2), bannerMat(tex, NIGHT ? 0.35 : 0.03)); m.position.set(x, 2.4, z + 0.37); this.group.add(m);
      for (let i = 0; i < 7; i++) k.shrub(x - 6 + i * 2, z + 1.8, i % 2 ? '#d8437a' : '#f2c41c', 0.6);
      k.rings.push({ ring: [[x - 7, z], [x + 9.6, z]], h: 4.6, thin: true });
    }
    k.finish();
  }
}
