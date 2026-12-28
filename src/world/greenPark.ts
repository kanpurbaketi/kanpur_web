import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { pointInPoly, type Building, type MapData, type P2 } from './types';

/*
 Green Park Stadium (the eighth of Kanpur's places built from references, 2026-12-28). It stands on the line between two
 parts of the city's map (Parmat and Civil Lines), and both maps hold its field and its ring of stands whole, so it is
 built in whichever of the two is loaded. From frames of two visitors' videos (YouTube ids 1Hvo6suhnhI, rrIELkFNPWs) and
 OpenStreetMap's outlines of the field and of the stands, kept exactly:

   the field     the turf oval, a lighter round in the middle, the pitch strip with its creases, the boundary rope,
                 a sight screen at each end
   the stands    rising in steps from the field's edge out to the ring's outer wall, the seats in blocks of yellow,
                 green, red and blue with aisles between, a white wall at the foot; the outer wall yellow below and
                 white above; open on the west as the map's ring is
   the gallery   the old roofed gallery over the north stands, its roof on posts
   and           four floodlight masts, the media box at the top of the south stands, the scoreboard at the top of the
                 east, the gate's green doors and yellow boards in the outer wall

 The pavilion block in the open west side, which stand carries the roof, and where the media box, scoreboard and gate
 sit round the ring are my own placing: the frames show them but not where.
*/

const AREAS = ['kidwai_nagar_2', 'kidwai_nagar_3'];
export const GREEN_PARK: Building[] = [];
let PITCH: P2[] = [];
const SEATS = ['#d9b320', '#2f9a4e', '#c9322b', '#2a62b8'], CONCRETE = '#b7b3aa', ROWS = 16, RISE = 0.7, FOOT = 1.5, N = 180;

const mid = (pts: P2[]): P2 => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];

/** how far the ray from (cx, cz) at angle a goes before it last crosses the ring (0: it never does) */
function reach(poly: P2[], cx: number, cz: number, a: number): number {
  const dx = Math.cos(a), dz = Math.sin(a); let best = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % poly.length], ex = x2 - x1, ez = z2 - z1, den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((x1 - cx) * ez - (z1 - cz) * ex) / den, u = ((x1 - cx) * dz - (z1 - cz) * dx) / den;
    if (t > best && u >= 0 && u <= 1) best = t;
  }
  return best;
}

/** before the city is built: the stands and whatever stands inside them out of the city's build, the trees off the field */
export function prepareGreenPark(map: MapData): void {
  if (!AREAS.includes(map.area)) return;
  const stands = map.buildings.filter((b) => b.pts.length >= 50 && Math.abs(mid(b.pts)[1] + 326) < 40 && Math.abs(Math.abs(mid(b.pts)[0]) - 598) < 40);
  GREEN_PARK.splice(0, GREEN_PARK.length, ...stands.slice(0, 1));
  if (!GREEN_PARK.length) return;
  const sc = mid(GREEN_PARK[0].pts);
  const pitch = map.parks.filter((p) => p.kind === 'pitch' && p.pts.length >= 20 && Math.hypot(mid(p.pts)[0] - sc[0], mid(p.pts)[1] - sc[1]) < 60)[0];
  if (!pitch) { GREEN_PARK.length = 0; return; }
  PITCH = pitch.pts;
  const [cx, cz] = mid(PITCH), ring = GREEN_PARK[0].pts;
  map.buildings = map.buildings.filter((b) => {
    if (stands.includes(b)) return false;
    const m = mid(b.pts);
    return !(pointInPoly(m[0], m[1], ring) || pointInPoly(m[0], m[1], PITCH) || (Math.hypot(m[0] - cx, m[1] - cz) < 122 && m[0] < cx - 60 && Math.abs(m[1] - cz) < 40));
  });
  map.furniture = map.furniture.filter((f) => !(f.t === 'tree' && Math.hypot(f.p[0] - cx, f.p[1] - cz) < 124));
  // the city scatters its own trees over every park, and the field is one and the big park east of it lies over the ground
  // too: none scattered there; the big park's planted here instead, off the stadium
  pitch.kind = 'woods';
  let sd = 11; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (const pk of map.parks) {
    if (pk === pitch || pk.kind === 'woods' || !pk.pts.some((q) => Math.hypot(q[0] - cx, q[1] - cz) < 240)) continue;
    const xs = pk.pts.map((q) => q[0]), zs = pk.pts.map((q) => q[1]);
    if (!(Math.min(...xs) < cx + 124 && Math.max(...xs) > cx - 124 && Math.min(...zs) < cz + 124 && Math.max(...zs) > cz - 124)) continue;
    pk.kind = 'woods';
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 10.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 10.5) {
      const tx = x + rnd() * 8, tz = z + rnd() * 8;
      if (pointInPoly(tx, tz, pk.pts) && Math.hypot(tx - cx, tz - cz) > 128) map.furniture.push({ t: 'tree', p: [tx, tz], src: 'green_park' });
    }
  }
}

export class GreenPark {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): GreenPark | null { return AREAS.includes(map.area) && GREEN_PARK.length ? new GreenPark(GREEN_PARK[0].pts) : null; }

  private constructor(ring: P2[]) {
    const k = this.k, g = k.geo, mb = k.mb, [cx, cz] = mid(PITCH), top = FOOT + (ROWS - 1) * RISE;
    this.group = k.group;
    const ang = (i: number): number => (i / N) * Math.PI * 2;
    const ri: number[] = [], ro: number[] = [];
    for (let i = 0; i < N; i++) { ri.push(reach(PITCH, cx, cz, ang(i))); ro.push(reach(ring, cx, cz, ang(i))); }
    const has = (i: number): boolean => { const j = ((i % N) + N) % N; return ro[j] - ri[j] > 15; };
    const seg = (i: number): boolean => has(i) && has(i + 1);
    const at = (i: number, r: number, y: number): [number, number, number] => { const a = ang(i); return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };
    const rowR = (i: number, j: number): number => { const q = ((i % N) + N) % N; return ri[q] + 4 + (j * (ro[q] - ri[q] - 5)) / ROWS; };
    const quad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number], n: [number, number, number], col: THREE.Color): void => { mb.tri(a, b, c, n, col); mb.tri(a, c, d, n, col); };
    // the outer wall in plain paint, its own mesh (the ground's material would weather it grey)
    const wp: number[] = [], wc: number[] = [];
    const wq = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number], _n: [number, number, number], col: THREE.Color): void => { for (const v of [a, b, c, a, c, d]) { wp.push(v[0], v[1], v[2]); wc.push(col.r, col.g, col.b); } };
    // ---- the field
    mb.polygon(PITCH.map(([x, z]): P2 => [cx + (x - cx) * 1.045, cz + (z - cz) * 1.045]), 0.05, C('#9c9488'));       // the track round it
    mb.polygon(PITCH, 0.065, C('#4f9a3c'));
    mb.disc(cx, cz, 27.4, 0.075, C('#5aa646'), 40);
    g.box(cx, 0.09, cz, 3.05, 0.03, 20.12, '#cdb884');
    for (const d of [-1, 1]) { g.box(cx, 0.11, cz + d * 8.84, 3.66, 0.012, 0.07, '#ffffff').box(cx, 0.11, cz + d * 10.06, 2.64, 0.012, 0.07, '#ffffff'); for (const s of [-0.11, 0, 0.11]) g.cyl(cx + s, 0.1, cz + d * 10.06, 0.02, 0.71, '#e8dfc4', 5); }
    for (let i = 0; i < PITCH.length; i++) { const p = PITCH[i], q = PITCH[(i + 1) % PITCH.length], f = 0.93; g.rod(new THREE.Vector3(cx + (p[0] - cx) * f, 0.14, cz + (p[1] - cz) * f), new THREE.Vector3(cx + (q[0] - cx) * f, 0.14, cz + (q[1] - cz) * f), 0.07, '#f4f4f4', 5); }
    for (const d of [-1, 1]) { const r = reach(PITCH, cx, cz, d * Math.PI / 2) + 1.5; g.box(cx, 3, cz + d * r, 10, 5.2, 0.3, '#f6f6f2').box(cx - 4.6, 1.5, cz + d * (r + 0.6), 0.2, 3, 1.2, '#8a8f94').box(cx + 4.6, 1.5, cz + d * (r + 0.6), 0.2, 3, 1.2, '#8a8f94'); k.solid.push([cx - 3, cz + d * r, 2, 5], [cx + 3, cz + d * r, 2, 5]); }
    // ---- the stands, a slice every two degrees
    let run = 0;
    for (let i = 0; i < N; i++) {
      if (!seg(i)) continue;
      const am = ang(i + 0.5), inn: [number, number, number] = [-Math.cos(am), 0, -Math.sin(am)], out: [number, number, number] = [Math.cos(am), 0, Math.sin(am)];
      const aisle = i % 6 === 0, seat = SEATS[Math.floor(i / 6) % 4];
      for (let j = 0; j < ROWS; j++) {
        const y = FOOT + j * RISE, y0 = j ? y - RISE : 0;
        const col = aisle ? C(CONCRETE) : C(seat).multiplyScalar(j % 2 ? 0.86 : 1);
        quad(at(i, rowR(i, j), y), at(i + 1, rowR(i + 1, j), y), at(i + 1, rowR(i + 1, j + 1), y), at(i, rowR(i, j + 1), y), [0, 1, 0], col);
        quad(at(i, rowR(i, j), y0), at(i + 1, rowR(i + 1, j), y0), at(i + 1, rowR(i + 1, j), y), at(i, rowR(i, j), y), inn, C(j ? '#a39f96' : '#f1efe8'));
      }
      const q = ((i % N) + N) % N, q1 = (q + 1) % N, pa = ro[q] - 1, pb = ro[q1] - 1, T = top + 1.1, WH = T + 0.5;
      quad(at(i, pa, top), at(i + 1, pb, top), at(i + 1, pb, T), at(i, pa, T), inn, C('#e6e3da'));                  // the parapet at the back of the top row
      quad(at(i, pa, T), at(i + 1, pb, T), at(i + 1, ro[q1], T), at(i, ro[q], T), [0, 1, 0], C('#d9d6cc'));
      wq(at(i, ro[q], 0), at(i + 1, ro[q1], 0), at(i + 1, ro[q1], 3.2), at(i, ro[q], 3.2), out, C(run % 8 === 3 ? '#2d7a43' : '#e2b41c'));   // the outer wall: yellow below (a green door now and then)
      wq(at(i, ro[q], 3.2), at(i + 1, ro[q1], 3.2), at(i + 1, ro[q1], WH), at(i, ro[q], WH), out, C(run % 2 ? '#efece3' : '#e7e3d8'));
      wq(at(i, ro[q], 3.2), at(i + 1, ro[q1], 3.2), at(i + 1, ro[q1] + 0.25, 3.45), at(i, ro[q] + 0.25, 3.45), out, C('#8c8a84'));
      run++;
      for (const [e, miss] of [[i, !seg(i - 1)], [i + 1, !seg(i + 1)]] as [number, boolean][]) {                         // the end wall where the ring stops
        if (!miss) continue;
        const a = ang(e), side: [number, number, number] = [-Math.sin(a) * (e === i ? -1 : 1), 0, Math.cos(a) * (e === i ? -1 : 1)], r1 = ro[((e % N) + N) % N];
        for (let j = 0; j < ROWS; j++) quad(at(e, rowR(e, j), 0), at(e, rowR(e, j + 1), 0), at(e, rowR(e, j + 1), FOOT + j * RISE), at(e, rowR(e, j), FOOT + j * RISE), side, C('#e7e3d8'));
        quad(at(e, r1 - 1, 0), at(e, r1, 0), at(e, r1, WH), at(e, r1 - 1, WH), side, C('#e7e3d8'));
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3)); wg.computeVertexNormals();
    const wall = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
    wall.castShadow = wall.receiveShadow = true; this.group.add(wall);
    // ---- the old roofed gallery over the north stands
    const NA = Math.round(N * (240 / 360)), NB = Math.round(N * (300 / 360)), RY = top + 6.4;
    for (let i = NA; i < NB; i++) {
      if (!seg(i)) continue;
      const q = i % N, q1 = (i + 1) % N;
      for (const dy of [0, -0.18]) quad(at(i, ri[q] + 13, RY + 1.3 + dy), at(i + 1, ri[q1] + 13, RY + 1.3 + dy), at(i + 1, ro[q1] + 1.4, RY + dy), at(i, ro[q] + 1.4, RY + dy), [0, dy ? -1 : 1, 0], C(dy ? '#8d9296' : '#aeb6ba'));
      quad(at(i, ri[q] + 13, RY + 0.6), at(i + 1, ri[q1] + 13, RY + 0.6), at(i + 1, ri[q1] + 13, RY + 1.3), at(i, ri[q] + 13, RY + 1.3), [-Math.cos(ang(i)), 0, -Math.sin(ang(i))], C('#e9e6dc'));
      if ((i - NA) % 3 === 0 || i === NB - 1) {
        const e = i === NB - 1 ? i + 1 : i, qe = e % N, r0 = ri[qe] + 14, rr = ro[qe] - 0.5, j0 = Math.floor(((r0 - ri[qe] - 4) * ROWS) / (ro[qe] - ri[qe] - 5));
        const [x0, , z0] = at(e, r0, 0), [x1, , z1] = at(e, rr, 0), yb = FOOT + j0 * RISE;
        g.cyl(x0, yb, z0, 0.13, RY + 1.2 - yb, '#dfe3e6', 6).cyl(x1, top + 1.1, z1, 0.16, RY - top - 1, '#dfe3e6', 6);
      }
    }
    // ---- the floodlight masts
    for (const deg of [45, 135, 225, 315]) {
      const a = (deg / 180) * Math.PI, q = Math.round((deg / 360) * N) % N, r = (has(q) ? ro[q] : 112) + 6, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, ry = Math.PI / 2 - a;
      g.cyl(x, 0, z, 0.6, 46, '#c9cdd0', 8, 0.3).box(x, 48.5, z, 8, 5.6, 0.5, '#70757a', ry);
      for (let u = -3; u <= 3; u++) for (let v = -2; v <= 2; v++) {
        const lx = x - Math.cos(a) * 0.32 + Math.sin(a) * u * 1.05, lz = z - Math.sin(a) * 0.32 - Math.cos(a) * u * 1.05;
        g.box(lx, 48.5 + v * 1.05, lz, 0.8, 0.8, 0.14, NIGHT ? '#fffbe6' : '#e9edf0', ry);
        if (NIGHT && (u + v) % 2 === 0) k.bulbs.add(lx - Math.cos(a) * 0.2, 48.5 + v * 1.05, lz - Math.sin(a) * 0.2, '#fff8dc', -1, 9);
      }
      k.solid.push([x, z, 0.7, 46]);
    }
    // ---- the media box at the top of the south stands, the scoreboard at the top of the east
    { const q = Math.round(N / 4), r = ro[q] - 5, x = cx, z = cz + r;
      if (has(q)) { g.box(x, top + 3.6, z, 20, 5, 7, '#f3f1ea').box(x, top + 4.2, z - 3.52, 18.6, 2.2, 0.12, '#2c3a48').box(x, top + 6.3, z, 21, 0.4, 8, '#2a62b8'); for (const d of [-8, 0, 8]) g.box(x + d, (top + 1.1) / 2 + 0.6, z + 2, 0.5, top + 1.1, 0.5, '#bdb9b0'); } }
    { const r = ro[0] - 2.2, x = cx + r;
      if (has(0)) {
        g.box(x, top + 5.6, cz, 0.9, 7.6, 17, '#17191c').box(x, top + 1.5, cz - 6, 0.5, 1.2, 0.5, '#5d6166').box(x, top + 1.5, cz + 6, 0.5, 1.2, 0.5, '#5d6166');
        const tex = banner(1024, 460, '#101214', '#d9b320', [{ text: 'GREEN PARK  ·  KANPUR', size: 76, color: '#f2f2f2', y: 96 }, { text: 'TOTAL  245 / 4', size: 110, color: '#ffd23a', y: 232 }, { text: 'OVERS  62.3      LAST WKT  198', size: 64, color: '#e9e9e9', y: 372 }]);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 7.2), bannerMat(tex, NIGHT ? 0.9 : 0.25)); m.position.set(x - 0.47, top + 5.6, cz); m.rotation.y = -Math.PI / 2; this.group.add(m);
        // the gate under it, in the outer wall: green doors between yellow boards
        const ox = cx + ro[0] + 0.14;
        g.box(ox, 2.1, cz, 0.2, 4.2, 5.4, '#256b3a').box(ox + 0.1, 4.6, cz, 0.5, 0.8, 7, '#c7ccd0');
        for (const d of [-1, 1]) g.box(ox + 0.1, 2.5, cz + d * 3.1, 0.5, 5, 0.8, '#c7ccd0');
        const gt = banner(1024, 256, '#e2b41c', '#1c1c1c', [{ text: 'GATE No. 2-A', size: 92, color: '#1c1c1c', y: 100 }, { text: 'ENTRANCE', size: 80, color: '#1c1c1c', y: 200 }]);
        for (const d of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.3), bannerMat(gt, NIGHT ? 0.35 : 0.05)); b.position.set(ox + 0.02, 1.75, cz + d * 9); b.rotation.y = Math.PI / 2; this.group.add(b); }
      } }
    // ---- the pavilion block in the open west side: white, bands of blue glass and yellow, galleries toward the field
    { const r = reach(PITCH, cx, cz, Math.PI), px = cx - r - 17, H = 15;
      g.box(px, H / 2, cz, 15, H, 48, '#f1efe9').box(px, H + 0.3, cz, 16.4, 0.6, 49.4, '#d7d3c9');
      for (let f = 0; f < 3; f++) {
        g.box(px + 7.56, 3.2 + f * 4.4, cz, 0.12, 2.5, 44, '#3f6f96').box(px + 9.2, 1.4 + f * 4.4, cz, 3.4, 0.25, 46, '#e3dfd5').box(px + 10.85, 1.95 + f * 4.4, cz, 0.1, 1, 46, '#c9cdd0');
        g.box(px - 7.56, 3.2 + f * 4.4, cz, 0.12, 2.5, 44, '#3f6f96');
      }
      for (let i = -3; i <= 3; i++) { g.box(px - 7.6, H / 2, cz + i * 7.2, 0.3, H, 1.3, i % 2 ? '#e2b41c' : '#f1efe9').box(px + 7.6, H / 2, cz + i * 7.2, 0.3, H, 0.8, '#e9e6dc'); }
      for (let i = 0; i < 6; i++) g.box(px + 9.6 + i * 0.9, 0.35 + (5 - i) * 0.1, cz, 0.9, 0.7 - i * 0.1 + 0.001, 30, i % 2 ? '#d9d5cb' : '#cfcbc0');
      const tex = banner(1536, 300, '#f6f4ee', '#2a62b8', [{ text: 'ग्रीन पार्क स्टेडियम', size: 120, color: '#1e4f9a', y: 112 }, { text: 'GREEN PARK STADIUM  ·  KANPUR', size: 78, color: '#2a2a2a', y: 232 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.7), bannerMat(tex, NIGHT ? 0.5 : 0.05)); m.position.set(px - 7.78, H - 3, cz); m.rotation.y = -Math.PI / 2; this.group.add(m);
      for (let z = -22; z <= 22; z += 5.5) k.solid.push([px, cz + z, 8, H]);
    }
    k.finish();
  }
}
