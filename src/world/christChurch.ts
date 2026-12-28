import * as THREE from 'three';
import { walkAlong } from './city';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import type { Building, MapData, P2 } from './types';

/*
 Christ Church (the ninth of Kanpur's places built from references, 2026-12-28), off the Mall Road in the Chowk part.
 From frames of two visitors' videos (YouTube ids NuZR4RkypsU, AQcPIGWNjqU) and OpenStreetMap's footprint, kept exactly:

   the church    painted blue-grey with white dressings: a long nave of bays between buttresses, a tall pointed window
                 under a white hood in each (one drawn bay repeated along every wall), a toothed parapet, a pinnacle
                 over every buttress, a slim eight-sided turret with a little dome at each corner; the square tower at
                 one end with pointed openings, its own toothed parapet and four tall pinnacles; brown doors in white
                 pointed surrounds
   the hall      SUNDAY SCHOOL HALL, low, in the same paint, by the church's other end (on the footprint the map has there)
   the compound  lawns, paved walks edged with clipped hedges, royal palms, green and white benches, pots along the
                 church's foot, a blue-grey wall with white pillars, black gate piers and the church's board at the gate

 Which end carries the tower (I took the west, the usual), where the gate is on the lane, and the walks' lines are my own.
*/

const AREA = 'kidwai_nagar_7';
export const CHRIST_CHURCH: Building[] = [];
const PAINT = '#97a6b4', PAINT_D = '#7f8e9c', TRIM = '#f1f1ee', H = 10.5;
const GU = 19;                                              // the gate, along the lane
const Y0 = { u0: -34.5, u1: 44, s0: -23.5, s1: 24 };       // the compound, along and across the church's axis

interface Frame { ox: number; oz: number; ux: number; uz: number; half: number; wide: number }
function frame(b: Building): Frame {
  const p = b.pts, ox = (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, oz = (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4;
  let best = 0, ux = 1, uz = 0;
  for (let i = 0; i < 4; i++) { const dx = p[(i + 1) % 4][0] - p[i][0], dz = p[(i + 1) % 4][1] - p[i][1], l = Math.hypot(dx, dz); if (l > best) { best = l; ux = dx / l; uz = dz / l; } }
  if (ux < 0) { ux = -ux; uz = -uz; }
  const us = p.slice(0, 4).map((q) => (q[0] - ox) * ux + (q[1] - oz) * uz), ss = p.slice(0, 4).map((q) => -(q[0] - ox) * uz + (q[1] - oz) * ux);
  return { ox, oz, ux, uz, half: (Math.max(...us) - Math.min(...us)) / 2, wide: (Math.max(...ss) - Math.min(...ss)) / 2 };
}
const local = (f: Frame, x: number, z: number): P2 => [(x - f.ox) * f.ux + (z - f.oz) * f.uz, -(x - f.ox) * f.uz + (z - f.oz) * f.ux];

/** before the city is built: the church and the hall out of the city's build, the compound's trees planted */
export function prepareChristChurch(map: MapData): void {
  if (map.area !== AREA) return;
  const church = map.buildings.find((b) => b.name === 'Christ Church');
  CHRIST_CHURCH.length = 0;
  if (!church) return;
  const f = frame(church), inYard = (b: Building): boolean => { const [u, s] = local(f, b.pts.reduce((a, p) => a + p[0], 0) / b.pts.length, b.pts.reduce((a, p) => a + p[1], 0) / b.pts.length); return u > Y0.u0 && u < Y0.u1 && s > Y0.s0 && s < Y0.s1; };
  const hall = map.buildings.find((b) => b !== church && inYard(b));
  CHRIST_CHURCH.push(church, ...(hall ? [hall] : []));
  map.buildings = map.buildings.filter((b) => b === church ? false : !inYard(b));
  map.furniture = map.furniture.filter((t) => { if (t.t !== 'tree') return true; const [u, s] = local(f, t.p[0], t.p[1]); return !(u > Y0.u0 && u < Y0.u1 && s > Y0.s0 && s < Y0.s1); });
  map.furniture = map.furniture.filter((t) => { const [u, s] = local(f, t.p[0], t.p[1]); return !(Math.abs(u - GU) < 6 && Math.abs(s - Y0.s0) < 5); });      // nothing of the street's in the gateway
  for (const [u, s] of [[-28, 19], [-12, 20.5], [6, 19.5], [24, 20.5], [39, 14], [40, -17], [-30, -19]]) map.furniture.push({ t: 'tree', p: [f.ox + f.ux * u - f.uz * s, f.oz + f.uz * u + f.ux * s], src: 'christ_church' });
}

/** one bay: blue-grey paint between buttresses, a tall pointed window under a white hood, a string course, the foot */
function bayTexture(): THREE.CanvasTexture {
  const W = 256, HH = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = HH;
  const g = cv.getContext('2d')!;
  g.fillStyle = PAINT; g.fillRect(0, 0, W, HH);
  let s = 5; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '40,50,60'},${0.02 + r() * 0.04})`; g.fillRect(r() * W, r() * HH, 8 + r() * 50, 3 + r() * 30); }
  for (const x of [0, 232]) { g.fillStyle = '#a2b0bd'; g.fillRect(x, 0, 24, HH); g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(x === 0 ? 24 : 228, 0, 4, HH); g.fillStyle = TRIM; g.fillRect(x, 150, 24, 9); g.fillRect(x, 318, 24, 9); }
  g.fillStyle = TRIM; g.fillRect(0, 26, W, 9); g.fillRect(24, 132, 208, 6);
  g.fillStyle = PAINT_D; g.fillRect(0, 462, W, 50); g.fillStyle = TRIM; g.fillRect(0, 456, W, 7);
  const arch = (x0: number, x1: number, top: number, spring: number, foot: number): void => { const m = (x0 + x1) / 2; g.beginPath(); g.moveTo(x0, foot); g.lineTo(x0, spring); g.quadraticCurveTo(x0 + 2, top + 26, m, top); g.quadraticCurveTo(x1 - 2, top + 26, x1, spring); g.lineTo(x1, foot); g.closePath(); };
  g.fillStyle = TRIM; arch(76, 180, 158, 262, 420); g.fill();
  g.fillStyle = '#2b333d'; arch(88, 168, 178, 266, 410); g.fill();
  g.save(); arch(88, 168, 178, 266, 410); g.clip();
  g.strokeStyle = 'rgba(190,200,210,0.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 178); g.lineTo(128, 410); g.stroke();
  g.lineWidth = 1.5; for (let y = 190; y < 410; y += 20) { g.beginPath(); g.moveTo(88, y); g.lineTo(168, y); g.stroke(); }
  for (let x = 98; x < 168; x += 10) { g.beginPath(); g.moveTo(x, 178); g.lineTo(x, 410); g.stroke(); }
  g.restore();
  g.fillStyle = TRIM; g.fillRect(72, 418, 112, 9);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class ChristChurch {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): ChristChurch | null { return map.area === AREA && CHRIST_CHURCH.length ? new ChristChurch(CHRIST_CHURCH[0], CHRIST_CHURCH[1]) : null; }

  private constructor(b: Building, hall?: Building) {
    const k = this.k, g = k.geo, mb = k.mb, f = frame(b), ry = -Math.atan2(f.uz, f.ux);
    this.group = k.group;
    const W = (u: number, s: number): P2 => [f.ox + f.ux * u - f.uz * s, f.oz + f.uz * u + f.ux * s];
    const mat = new THREE.MeshStandardMaterial({ map: bayTexture(), roughness: 0.8, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#20262c' : '#000000') });
    const wallsOn = (pts: P2[], y0: number, y1: number, bay: number): void => {
      const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / bay));
        pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az); uv.push(0, 0, n, 0, n, 1, 0, 0, n, 1, 0, 1);
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, mat); m.castShadow = m.receiveShadow = true; this.group.add(m);
    };
    /** a toothed parapet along a ring at height y */
    const teeth = (pts: P2[], y: number): void => {
      const ring = [...pts, pts[0]];
      walkAlong(ring, 1.7, (x, z, dx, dz) => g.box(x, y + 0.95, z, 0.9, 0.75, 0.4, PAINT, Math.atan2(dx, dz) + Math.PI / 2), 0.5);
      for (let i = 0; i < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, bz - az); g.box((ax + bx) / 2, y + 0.3, (az + bz) / 2, l, 0.6, 0.42, PAINT, -Math.atan2(bz - az, bx - ax)).box((ax + bx) / 2, y + 0.02, (az + bz) / 2, l + 0.2, 0.14, 0.6, TRIM, -Math.atan2(bz - az, bx - ax)); }
    };
    const pinnacle = (x: number, z: number, y: number, r: number, h: number): void => { g.box(x, y + r, z, r * 2, r * 2, r * 2, PAINT, ry).box(x, y + r * 2, z, r * 2.5, 0.12, r * 2.5, TRIM, ry).cyl(x, y + r * 2, z, r * 0.95, h, PAINT, 4, 0.03).sphere(x, y + r * 2 + h, z, 0.13, TRIM); };
    // ---- the nave on its footprint
    const pts = b.pts.slice(0, 4);
    wallsOn(pts, 0, H, 5.3);
    mb.polygon(pts, H - 0.05, C('#8d8f90'));
    teeth(pts, H);
    for (let i = 0; i < 4; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 5.3)), cx = (pts[0][0] + pts[2][0]) / 2, cz = (pts[0][1] + pts[2][1]) / 2;
      let nx = (bz - az) / l, nz = -(bx - ax) / l; if (nx * ((ax + bx) / 2 - cx) + nz * ((az + bz) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
      for (let j = 1; j < n; j++) {                           // a buttress at every bay's edge, a pinnacle over it
        const x = ax + ((bx - ax) * j) / n, z = az + ((bz - az) * j) / n;
        g.box(x + nx * 0.35, 3.4, z + nz * 0.35, 0.95, 6.8, 0.8, '#a2b0bd', -Math.atan2(bz - az, bx - ax)).box(x + nx * 0.22, 8.6, z + nz * 0.22, 0.8, 3.7, 0.5, '#a2b0bd', -Math.atan2(bz - az, bx - ax));
        pinnacle(x + nx * 0.1, z + nz * 0.1, H + 0.6, 0.3, 2.3);
      }
      // the corner's turret: eight-sided, banded white, a little dome
      g.cyl(ax, 0, az, 0.78, H + 2.6, '#a2b0bd', 8).cyl(ax, H + 0.5, az, 0.9, 0.16, TRIM, 8).cyl(ax, H + 2.6, az, 0.95, 0.16, TRIM, 8).sphere(ax, H + 2.75, az, 0.74, PAINT, 1, 1.05, 1).cyl(ax, H + 3.4, az, 0.05, 0.7, TRIM, 4, 0.01);
      k.solid.push([ax, az, 0.9, H]);
    }
    // ---- the tower at the west end: square, pointed openings, its toothed parapet, four tall pinnacles
    const TU = -f.half - 2.4, TW = 3.7, TH = 22.5, [tx, tz] = W(TU, 0);
    const tp: P2[] = [W(TU - TW, -TW), W(TU + TW, -TW), W(TU + TW, TW), W(TU - TW, TW)];
    g.box(tx, TH / 2, tz, TW * 2, TH, TW * 2, PAINT, ry);
    for (const y of [6.2, H + 0.6, 16.4, TH - 0.1]) g.box(tx, y, tz, TW * 2 + 0.3, 0.22, TW * 2 + 0.3, TRIM, ry);
    for (const [du, ds] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const face = (y: number, w: number, h: number, col: string, off: number): void => { const [x, z] = W(TU + du * (TW + off), ds * (TW + off)); g.box(x, y, z, du ? 0.12 : w, h, du ? w : 0.12, col, ry); };
      for (const y of [13.4, 19.2]) { face(y, 2.3, 3.7, TRIM, 0.02); face(y - 0.12, 1.7, 3.2, '#2b333d', 0.06); const [x, z] = W(TU + du * (TW + 0.1), ds * (TW + 0.1)); g.cyl(x, y + 1.5, z, 1.02, 1.1, TRIM, 4, 0.02).cyl(x + f.ux * du * 0.05 - f.uz * ds * 0.05, y + 1.48, z + f.uz * du * 0.05 + f.ux * ds * 0.05, 0.75, 0.8, '#2b333d', 4, 0.02); }
      if (du === -1) { face(2.3, 3.2, 4.6, TRIM, 0.02); face(2.0, 2.3, 4.0, '#6b4226', 0.07); face(2.0, 0.08, 4.0, '#3c2414', 0.12); }
      const [bx, bz] = W(TU + du * TW + ds * TW, ds * TW - du * TW);                              // the corner buttresses
      g.box(bx, TH / 2, bz, 1.1, TH, 1.1, '#a2b0bd', ry);
    }
    teeth(tp, TH);
    for (const p of tp) pinnacle(p[0], p[1], TH + 0.2, 0.5, 4.6);
    mb.polygon(tp, TH - 0.02, C('#8d8f90'));
    k.solid.push([tx, tz, TW + 0.6, TH]);
    // a side door in a white pointed surround on the lane's side; steps
    { const [x, z] = W(-2.65, -f.wide - 0.08); g.box(x, 2.05, z, 2.9, 4.1, 0.14, TRIM, ry).box(x - f.uz * -0.05, 1.8, z + f.ux * -0.05, 2.0, 3.6, 0.14, '#6b4226', ry);
      for (let i = 0; i < 3; i++) { const [sx, sz] = W(-2.65, -f.wide - 0.5 - i * 0.4); g.box(sx, 0.09 + (2 - i) * 0.09, sz, 4, 0.18 + (2 - i) * 0.18, 0.42, '#c9c5bb', ry); } }
    // ---- the Sunday School Hall, low, in the same paint
    if (hall) {
      const hp = hall.pts.slice(0, 4), HHt = 5.6;
      wallsOn(hp, 0, HHt, 3.4);
      mb.polygon(hp, HHt - 0.04, C('#8d8f90'));
      teeth(hp, HHt);
      let e = 0; for (let i = 1; i < 4; i++) if (local(f, (hp[i][0] + hp[(i + 1) % 4][0]) / 2, (hp[i][1] + hp[(i + 1) % 4][1]) / 2)[1] < local(f, (hp[e][0] + hp[(e + 1) % 4][0]) / 2, (hp[e][1] + hp[(e + 1) % 4][1]) / 2)[1]) e = i;
      const [ax, az] = hp[e], [bx, bz] = hp[(e + 1) % 4], l = Math.hypot(bx - ax, bz - az);
      const tex = banner(1024, 150, PAINT, TRIM, [{ text: 'SUNDAY SCHOOL HALL', size: 84, color: '#f6f6f2', y: 104 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(l - 0.6, 7), Math.min(l - 0.6, 7) * 0.146), bannerMat(tex, NIGHT ? 0.3 : 0.03));
      m.position.set((ax + bx) / 2 + f.uz * 0.06, HHt - 0.75, (az + bz) / 2 - f.ux * 0.06); m.rotation.y = Math.atan2(f.uz, -f.ux); this.group.add(m);
    }
    // ---- the compound: lawns, walks between hedges, palms, benches, pots, the wall, the gate
    const yard: P2[] = [W(Y0.u0, Y0.s0), W(Y0.u1, Y0.s0), W(Y0.u1, Y0.s1), W(Y0.u0, Y0.s1)];
    mb.polygon(yard, 0.045, C('#5c9a45'));
    const NS = -f.wide - 4.4;                                                 // the walk beside the church
    k.walk([W(GU, Y0.s0), W(GU, NS)], 5, '#cfcbc1');
    k.walk([W(-f.half - 9.5, NS), W(f.half + 3, NS)], 4.4, '#cfcbc1');
    k.walk([W(-f.half - 9, NS), W(-f.half - 9, 4)], 4.4, '#cfcbc1');
    k.walk([W(-2.65, NS), W(-2.65, -f.wide)], 4, '#cfcbc1');
    mb.polygon([W(-f.half - 11.2, -5), W(-f.half - 6.2, -5), W(-f.half - 6.2, 5), W(-f.half - 11.2, 5)], 0.064, C('#cfcbc1'));
    k.hedge([W(-f.half - 6, NS - 2.7), W(GU - 3, NS - 2.7)], 0.7, 0.8);
    k.hedge([W(GU + 3, NS - 2.7), W(f.half + 3, NS - 2.7)], 0.7, 0.8);
    for (const d of [-3, 3]) k.hedge([W(GU + d, Y0.s0 + 2), W(GU + d, NS - 3)], 0.7, 0.8);
    for (let u = -f.half - 4; u < f.half + 2; u += 8.5) if (Math.abs(u - GU) > 4.5) { const [x, z] = W(u, NS - 4.6); k.palm(x, z); }
    for (let u = -f.half + 2; u < f.half; u += 2.6) for (const s of [-f.wide - 1.1, f.wide + 1.1]) { if (s < 0 && Math.abs(u + 2.65) < 2.4) continue; const [x, z] = W(u, s); g.cyl(x, 0, z, 0.2, 0.34, '#a8553a', 7, 0.28).sphere(x, 0.62, z, 0.36, u % 5.2 < 2.6 ? '#3f7a3d' : '#4d8a3f', 1, 0.9, 1); }
    for (const u of [-18, -4, 10, 24]) { const [x, z] = W(u, f.wide + 7.5); k.bench(x, z, ry); }
    for (const u of [-10, 18]) { const [x, z] = W(u, f.wide + 5); k.shrub(x, z, '#e0563a'); }
    for (const [u, s] of [[-f.half - 9, NS - 2.6], [GU + 4.2, Y0.s0 + 5], [f.half + 5, NS]] as P2[]) { const [x, z] = W(u, s); k.solarLamp(x, z, ry); }
    k.wall([W(GU + 3.4, Y0.s0), W(Y0.u1, Y0.s0), W(Y0.u1, Y0.s1), W(Y0.u0, Y0.s1), W(Y0.u0, Y0.s0), W(GU - 3.4, Y0.s0)], PAINT);
    for (const d of [-1, 1]) { const [x, z] = W(GU + d * 3.4, Y0.s0); g.box(x, 1.6, z, 0.8, 3.2, 0.8, '#1f2327', ry).box(x, 3.3, z, 1, 0.2, 1, '#3a4046', ry).sphere(x, 3.62, z, 0.26, NIGHT ? '#fff2cc' : '#eeeeea'); if (NIGHT) k.bulbs.add(x, 3.62, z, '#ffe9b8', -1, 5); k.solid.push([x, z, 0.5, 3.2]);
      const [lx, lz] = W(GU + d * 3.2, Y0.s0 + 1.5); g.box(lx, 1.2, lz, 0.08, 2.2, 2.8, '#1f2327', ry); }                 // the leaves, stood open
    const name = banner(1024, 420, '#f5f4ef', '#3d5a78', [{ text: 'CHRIST CHURCH', size: 120, color: '#27425e', y: 130 }, { text: 'क्राइस्ट चर्च', size: 104, color: '#27425e', y: 262 }, { text: 'KANPUR', size: 64, color: '#4a4a4a', y: 366 }]);
    { const [x, z] = W(GU - 7.2, Y0.s0 + 2.6); k.board(x, z, Math.atan2(f.uz, -f.ux), 3.4, 1.4, 1.6, bannerMat(name, NIGHT ? 0.4 : 0.04)); }
    k.finish();
  }
}
