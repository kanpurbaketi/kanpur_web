import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Patthar Ghat (the forty-second of Kanpur's places built from references, 2026-12-29), the red sandstone ghat of
 Raja Tikait Rai at Bithoor, with its Shiva temple and baradari, a little downstream of Brahmavart Ghat in the
 Bithoor Town part. OpenStreetMap has nothing of it, only the river's edge; it is set on that bank 110 m below
 Brahmavart Ghat, the houses the map has on that ground taken out, its place and every size my own. The look is
 from frames of three visitors' videos (YouTube ids HMU9yiYYbI0, F57fELF6HyA, P6zS_dW7cX8):

   the terrace     red sandstone, high over the river, a toothed parapet, an eight-sided domed kiosk on a bastion
                   at each end
   the temple      the Shiva temple: a square carved body with a small turret at each corner under a great ribbed
                   dome and finial, a trident before it
   the baradari    a long hall of cusped arches on the terrace, plastered rooms behind, small domed kiosks on its roof
   the steps       broad stone steps down to the sand with an arched gateway standing in the middle of them
   the way in      a lane from the road past a painted wall, the council's green board, a black history board
   the bed         sand, boats, a solar lamp
*/

const AREA = 'kanpur_grid_n12_w4';
const O: P2 = [495.5, -288], U: P2 = [0.232, 0.973], N: P2 = [0.973, -0.232];   // U down the bank, N out into the river
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * N[0] + (z - O[1]) * N[1]];
const TH = 3.2, S = 0.42;                                         // the terrace's top, the sand's top
const BLOCKS: [number, number, number, number, number][] = [[-20, -10, -24, -14, 9], [-4, 30, -27, -19, 5.4]];   // the temple's body, the baradari
export const PATTHAR: Building[] = [];
let ON = false;

/** before the city is built: the ghat's ground cleared, its own blocks kept for collision */
export function preparePattharGhat(map: MapData): void {
  PATTHAR.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  clearQuad(W(-40, -52), W(40, -52), W(-40, 42), 6);
  const inZone = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return (u > -40 && u < 40 && v > -32 && v < 42) || (u > -38 && u < -24 && v > -52 && v <= -32); };
  map.buildings = map.buildings.filter((b) => !inZone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  for (const [u0, u1, v0, v1, h] of BLOCKS) PATTHAR.push({ pts: [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], h: TH + h, name: '', kind: 'yes' } as unknown as Building);
}

export class PattharGhat {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): PattharGhat | null { return map.area === AREA && ON ? new PattharGhat() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), RED = '#a8553f', DARK = '#8f4534', PALE = '#c98a6e';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const sign = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.05): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.5 : glow)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const arches = (n: number, wpx: number, door: string, wall: string, trim: string): THREE.CanvasTexture => { const cv = document.createElement('canvas'); cv.width = n * wpx; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = wall; c.fillRect(0, 0, cv.width, 256);
      for (let i = 0; i < n; i++) { const x = i * wpx + wpx * 0.18, w = wpx * 0.64; c.fillStyle = door; c.beginPath(); c.moveTo(x, 256); c.lineTo(x, 120); for (let j = 0; j < 5; j++) c.arc(x + (w / 10) * (2 * j + 1), 120 - Math.sin(((j + 0.5) / 5) * Math.PI) * 62, w / 10, Math.PI, 0); c.lineTo(x + w, 256); c.fill(); c.strokeStyle = trim; c.lineWidth = 5; c.stroke(); c.fillStyle = trim; c.fillRect(i * wpx, 0, 6, 256); }
      c.fillStyle = trim; c.fillRect(0, 0, cv.width, 14); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const kiosk = (u: number, v: number, y: number, r: number, h: number): void => { const [x, z] = W(u, v); g.cyl(x, y, z, r + 0.25, 0.25, DARK, 8);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; g.cyl(x + Math.cos(a) * r, y + 0.25, z + Math.sin(a) * r, 0.14, h, RED, 6); }
      const y1 = y + 0.47 + h; g.cyl(x, y + 0.25 + h, z, r + 0.45, 0.22, DARK, 8).cyl(x, y1, z, r + 0.1, r * 0.4, PALE, 12, r * 0.85).cyl(x, y1 + r * 0.4, z, r * 0.85, r * 0.3, PALE, 12, r * 0.45).cyl(x, y1 + r * 0.7, z, r * 0.45, r * 0.15, PALE, 12, 0.08).cyl(x, y1 + r * 0.85, z, 0.07, 0.8, '#c9a23a', 5); };
    // ---- the way in: a lane from the road, the council's green board, the painted wall, steps up to the terrace
    mb.polygon([W(-34, -52), W(-26, -52), W(-26, -30), W(-34, -30)], 0.05, C('#b5ac9c'));
    box(-35, 1.3, -42, 0.3, 2.6, 18, '#e9e2d0'); for (const [v, t] of [[-46, 0], [-38, 1]] as P2[]) sign(-34.83, 1.4, v, 7, 2.2, banner(1024, 320, t ? '#2f7fd0' : '#f2c41c', '#ffffff', t ? [{ text: 'गंगा हमारी धरोहर है', size: 110, color: '#ffffff', y: 150 }, { text: 'नगर पंचायत · बिठूर', size: 64, color: '#fff3c4', y: 260 }] : [{ text: 'स्वच्छ बिठूर · सुन्दर बिठूर', size: 100, color: '#1f7a43', y: 150 }, { text: 'घाट पर गंदगी न फैलाएँ', size: 64, color: '#a01f1f', y: 260 }]), [U[0], U[1]]);
    sign(-25.5, 2.9, -51, 2.2, 1.3, banner(512, 300, '#1f7a43', '#ffffff', [{ text: 'पत्थर घाट', size: 110, color: '#ffffff', y: 120 }, { text: 'नगर पंचायत बिठूर', size: 60, color: '#ffffff', y: 230 }]), [-N[0], -N[1]]); for (const d of [-0.9, 0.9]) box(-25.5 + d, 1.15, -51, 0.08, 2.3, 0.08, '#3a3d40');
    { const n = 12, d = 0.5; for (let i = 0; i < n; i++) { const top = ((i + 1) / n) * TH; box(-30, top / 2, -36 + (i + 0.5) * d, 6, top, d, i % 2 ? DARK : RED); } for (const s of [-1, 1]) box(-30 + s * 3.2, TH / 2 + 0.4, -33, 0.4, TH + 0.8, 6, RED); }
    // ---- the terrace: red sandstone, a toothed parapet on the river side, a bastion with a domed kiosk at each end
    box(0, TH / 2, -15, 76, TH, 30, RED); mb.polygon([W(-38, -30), W(38, -30), W(38, 0), W(-38, 0)], TH + 0.01, C('#b9684f')); box(0, TH - 0.25, 0.2, 76.6, 0.3, 0.5, DARK);
    for (const [u0, u1] of [[-38, -9], [9, 38]]) { box((u0 + u1) / 2, TH + 0.3, -0.2, u1 - u0, 0.6, 0.35, DARK); for (let u = u0 + 0.5; u < u1; u += 1.2) box(u, TH + 0.8, -0.2, 0.6, 0.4, 0.35, RED); }
    box(0, TH + 0.4, -30, 76, 0.8, 0.35, DARK); box(38, TH + 0.4, -15, 0.35, 0.8, 30, DARK); box(-38, TH + 0.4, -18, 0.35, 0.8, 24, DARK); box(-36.6, TH + 0.4, -30, 3, 0.8, 0.35, DARK);
    for (const s of [-1, 1]) { const [x, z] = W(s * 38, 0); g.cyl(x, 0, z, 3.4, TH + 0.5, RED, 8, 3.8); g.cyl(x, TH + 0.5, z, 3.6, 0.2, DARK, 8); kiosk(s * 38, 0, TH + 0.7, 2.3, 2.6); k.solid.push([x, z, 3.6, TH + 4]); }
    // ---- the Shiva temple: a square carved body, a turret at each corner, the great ribbed dome and finial, a trident before it
    { const [u0, u1, v0, v1, h] = BLOCKS[0], um = (u0 + u1) / 2, vm = (v0 + v1) / 2, [x, z] = W(um, vm), y = TH + h;
      box(um, TH + 0.4, vm, 11.4, 0.8, 11.4, DARK); box(um, TH + h / 2, vm, 10, h, 10, RED); for (const yy of [TH + 3.2, TH + 6.2, y]) box(um, yy, vm, 10.6, 0.3, 10.6, DARK);
      const t = arches(1, 256, NIGHT ? '#e8b060' : '#3a2018', RED, '#d9a58c'); for (const [du, dv, n] of [[0, 5.03, N], [0, -5.03, [-N[0], -N[1]]], [5.03, 0, U], [-5.03, 0, [-U[0], -U[1]]]] as [number, number, P2][]) { sign(um + du, TH + 2.0, vm + dv, 3.2, 2.6, t, n); sign(um + du, TH + 4.9, vm + dv, 2.2, 1.9, t, n); }
      for (const su of [-1, 1]) for (const sv of [-1, 1]) { const [tx, tz] = W(um + su * 4.3, vm + sv * 4.3); g.cyl(tx, y, tz, 0.8, 2.2, RED, 8).sphere(tx, y + 2.2, tz, 0.85, PALE, 1, 1.5, 1).cyl(tx, y + 3.3, tz, 0.05, 0.6, '#c9a23a', 5); }
      g.cyl(x, y, z, 4.1, 1.4, DARK, 16); g.sphere(x, y + 1.4, z, 4.0, PALE, 1, 1.55, 1); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; for (let j = 1; j < 7; j++) { const f = j / 7, r = 4.05 * Math.cos(f * 1.5), yy = y + 1.4 + 6.2 * Math.sin(f * 1.5); g.sphere(x + Math.cos(a) * r, yy, z + Math.sin(a) * r, 0.28, RED, 1, 2.2, 1); } }
      g.cyl(x, y + 7.4, z, 0.7, 0.5, DARK, 10).sphere(x, y + 8.3, z, 0.55, '#c9a23a', 1, 1.2, 1).cyl(x, y + 8.8, z, 0.05, 1.2, '#c9a23a', 5);
      const [sx, sz] = W(um, vm + 7.5); g.cyl(sx, TH, sz, 0.5, 0.4, DARK, 8).cyl(sx, TH + 0.4, sz, 0.05, 2.6, '#c9a23a', 5); for (const d of [-0.3, 0, 0.3]) { const [px, pz] = W(um + d, vm + 7.5); g.cyl(px, TH + 2.7 + Math.abs(d) * 0.3, pz, 0.035, 0.7 - Math.abs(d), '#c9a23a', 4); } box(um, TH + 2.7, vm + 7.5, 0.7, 0.05, 0.05, '#c9a23a');
      if (NIGHT) k.bulbs.add(sx, TH + 3, sz, '#ffb060', -1, 9); }
    // ---- the baradari: a long hall of cusped arches, plastered rooms behind, small domed kiosks on its roof
    { const [u0, u1, v0, v1, h] = BLOCKS[1], um = (u0 + u1) / 2, vm = (v0 + v1) / 2; box(um, TH + h / 2, vm, u1 - u0, h, v1 - v0, RED); box(um, TH + h + 0.2, vm, u1 - u0 + 0.8, 0.4, v1 - v0 + 0.8, DARK); for (let u = u0 + 0.6; u < u1; u += 1.3) box(u, TH + h + 0.65, v1 + 0.2, 0.65, 0.5, 0.3, RED);
      sign(um, TH + h / 2, v1 + 0.04, u1 - u0, h, arches(9, 128, NIGHT ? '#d9a050' : '#2a1a16', RED, '#d9a58c'), N); sign(um, TH + h / 2, v0 - 0.04, u1 - u0, h, arches(9, 128, '#6b4a3a', '#d8cdb8', '#b9684f'), [-N[0], -N[1]]);
      for (const u of [u0 + 2, u1 - 2]) kiosk(u, vm, TH + h + 0.4, 1.3, 1.8);
      sign(u0 - 2.2, TH + 1.7, v1 - 0.5, 2.6, 1.7, banner(768, 500, '#111214', '#d8d2c4', [{ text: 'टिकैतराय शिव मंदिर एवं बारादरी', size: 46, color: '#ffffff', y: 80 }, { text: 'लाल बलुआ पत्थर का यह घाट,', size: 36, color: '#ffffff', y: 190 }, { text: 'मंदिर और बारादरी 19वीं सदी में', size: 36, color: '#ffffff', y: 250 }, { text: 'राजा टिकैतराय ने बनवाए थे।', size: 36, color: '#ffffff', y: 310 }, { text: 'कृपया स्मारक को स्वच्छ रखें', size: 34, color: '#f2c41c', y: 430 }]), N); for (const d of [-1.1, 1.1]) box(u0 - 2.2 + d, TH + 0.45, v1 - 0.55, 0.08, 0.9, 0.08, '#3a3d40'); }
    // ---- the steps down to the sand, the arched gateway standing in the middle of them
    { const n = 14, d = 0.62, h = (TH - S) / n; for (let i = 0; i < n; i++) { const top = TH - (i + 1) * h; box(0, top / 2, 0.45 + (i + 0.5) * d, 69, top, d, i % 2 ? DARK : RED); }
      for (const s of [-1, 1]) { box(s * 2.6, TH + 1.6, 1.4, 1.3, 6.4, 1.6, RED); const [x, z] = W(s * 2.6, 1.4); k.solid.push([x, z, 0.9, 7]); } box(0, TH + 4.1, 1.4, 6.5, 1.5, 1.6, RED); box(0, TH + 5.0, 1.4, 7.1, 0.3, 2.0, DARK);
      { const [x, z] = W(0, 1.4); g.add(new THREE.TorusGeometry(1.95, 0.28, 6, 14, Math.PI), PALE, new THREE.Matrix4().makeTranslation(x, TH + 2.3, z).multiply(new THREE.Matrix4().makeRotationY(ry))); } for (const s of [-1, 1]) kiosk(s * 2.6, 1.4, TH + 5.15, 0.8, 1.2); }
    // ---- the bed: sand, boats, a solar lamp, flags and lamps on the terrace
    { const sand: P2[] = [W(-44, 8), W(44, 8), W(48, 20), W(36, 34), W(8, 40), W(-22, 36), W(-46, 24)]; mb.polygon(sand, S, C('#d8cbab')); mb.slab([...sand, sand[0]], 1.6, -0.2, S - 0.02, C('#cbbd9c'));
      const boat = (u: number, v: number, a: number, hood: boolean): void => { const [x, z] = W(u, v), M = new THREE.Matrix4().makeTranslation(x, 0.72, z).multiply(new THREE.Matrix4().makeRotationY(ry + a));
        g.add(new THREE.BoxGeometry(5.2, 0.5, 1.5), '#6b4a2e', M); g.add(new THREE.BoxGeometry(4.6, 0.08, 1.2), '#8a6a45', M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.3, 0)));
        if (hood) g.add(new THREE.CylinderGeometry(0.9, 0.9, 2.4, 10, 1, true, 0, Math.PI), '#c9a86a', M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.3, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))); k.solid.push([x, z, 1.6, 1]); };
      boat(-28, 31, 0.2, true); boat(-8, 38.5, -0.1, false); boat(14, 39, 0.1, true); boat(34, 33, -0.5, false);
      const [x, z] = W(20, 14); g.cyl(x, S, z, 0.09, 6, '#8f9499', 6); g.box(x, S + 6.2, z, 1.4, 0.06, 0.9, '#1f2d4a', ry); if (NIGHT) k.bulbs.add(x, S + 5.6, z, '#fff2d0', -1, 12); }
    for (const [u, v] of [[-24, -4], [8, -6], [32, -10], [-8, -28]] as P2[]) { const [x, z] = W(u, v); g.cyl(x, TH, z, 0.07, 3.6, '#3a3d40', 6).sphere(x, TH + 3.75, z, 0.22, NIGHT ? '#fff2d0' : '#f1ede4'); if (NIGHT) k.bulbs.add(x, TH + 3.6, z, '#ffe2a8', -1, 9); }
    for (const [u, v] of [[-5, -4], [34, -27]] as P2[]) { const [x, z] = W(u, v); g.cyl(x, TH, z, 0.05, 5.5, '#8a6a3a', 5); g.box(x + 0.5, TH + 5.1, z, 1.0, 0.6, 0.03, '#e8792b', ry); }
    k.finish();
  }
}
