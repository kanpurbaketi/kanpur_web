import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Christ Church College (the fifty-eighth of Kanpur's places built from references, 2026-12-30), the old
 college beside Christ Church off the Mall Road, in the Chowk part. OpenStreetMap has only a small outline
 for it, north of the road that runs behind the Mall Road; it is built round that outline on a plot of
 60 by 46 m with every house that reaches onto it taken out, and the arrangement and sizes are my own. The look
 is from frames of two visitors' videos (YouTube ids UG2zT0kHEc8, hzyFyqCEIeI):

   the buildings  two floors of brick painted deep red with cream trim: an arcade of pointed arches below,
                  windows in cream arched surrounds above, a cream parapet, a gabled porch in the middle
   the quadrangle a lawn inside low kerbs with an old tree on a round platform, hedges, benches
   the front      a red wall with cream piers, dark iron gates standing open between pillars under an
                  arched name board, a blue lattice panel, a guard's cabin, parked motorcycles, lamps
*/

const AREA = 'kidwai_nagar_7';
const O: P2 = [-133, -316], U: P2 = [0.915, 0.402], N: P2 = [0.402, -0.915];        // u along the road, v into the plot
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const HU = 29, V0 = 6, V1 = 51, H = 9;
const BLOCKS: [number, number, number, number][] = [[-27, 27, 38, 48], [-27, -17, 15, 38], [17, 27, 15, 38]];
export const CC_COLLEGE: Building[] = [];
let ON = false;

/** before the city is built: every house that reaches onto the plot taken out, the three blocks kept for collision, the old tree planted */
export function prepareChristChurchCollege(map: MapData): void {
  CC_COLLEGE.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1]; return Math.abs(u) < HU + 2 && v > V0 - 1.5 && v < V1 + 2; };
  map.buildings = map.buildings.filter((b) => !b.pts.some((p) => inZone(p[0], p[1])));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  for (const [u0, u1, v0, v1] of BLOCKS) CC_COLLEGE.push({ pts: [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], h: H, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-5, 26], [-22, 10], [22, 10], [10, 10]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'cc_college' });
  clearQuad(W(-HU, V0), W(HU, V0), W(-HU, V1), 6);
}

export class ChristChurchCollege {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): ChristChurchCollege | null { return map.area === AREA && ON ? new ChristChurchCollege() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), RED = '#9c2f27', CREAM = '#efe2bd', DARK = '#2b2422';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.45 : glow)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const OUT: P2 = [-N[0], -N[1]], IN: P2 = [N[0], N[1]], UP: P2 = [U[0], U[1]], UM: P2 = [-U[0], -U[1]];
    const rect = (u0: number, u1: number, v0: number, v1: number, y: number, col: string): void => { mb.polygon([W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], y, C(col)); };
    rect(-HU, HU, V0 - 1.5, V1, 0.05, '#b3aa9b');
    // ---- the buildings: deep red with cream trim, the arcade of pointed arches below, arched cream surrounds above
    const front = (len: number, arcade: boolean): THREE.Texture => { const bays = Math.max(2, Math.round(len / 3.4)), cw = bays * 170, cv = document.createElement('canvas'); cv.width = cw; cv.height = 512; const c = cv.getContext('2d')!;
      c.fillStyle = RED; c.fillRect(0, 0, cw, 512); c.fillStyle = CREAM; c.fillRect(0, 0, cw, 30); c.fillRect(0, 248, cw, 12); c.fillStyle = '#6e211c'; c.fillRect(0, 486, cw, 26);
      const arch = (x: number, y0: number, y1: number, w: number, fill: string): void => { c.fillStyle = fill; c.beginPath(); c.moveTo(x - w / 2, y1); c.lineTo(x - w / 2, y0 + w * 0.55); c.quadraticCurveTo(x - w / 2, y0 + w * 0.1, x, y0); c.quadraticCurveTo(x + w / 2, y0 + w * 0.1, x + w / 2, y0 + w * 0.55); c.lineTo(x + w / 2, y1); c.closePath(); c.fill(); };
      for (let i = 0; i < bays; i++) { const x = 85 + i * 170; arch(x, 62, 226, 116, CREAM); arch(x, 78, 226, 92, RED); c.fillStyle = '#7a5a3a'; c.fillRect(x - 36, 124, 72, 96); c.fillStyle = CREAM; c.fillRect(x - 40, 120, 80, 5); c.fillRect(x - 40, 218, 80, 6); c.fillRect(x - 2, 124, 4, 96);
        if (arcade) { arch(x, 290, 486, 122, CREAM); arch(x, 304, 486, 100, DARK); } else { arch(x, 300, 470, 104, CREAM); c.fillStyle = '#7a5a3a'; c.fillRect(x - 36, 352, 72, 110); c.fillStyle = CREAM; c.fillRect(x - 2, 352, 4, 110); } }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    for (const [u0, u1, v0, v1] of BLOCKS) { const um = (u0 + u1) / 2, vm = (v0 + v1) / 2, su = u1 - u0, sv = v1 - v0;
      box(um, H / 2, vm, su, H, sv, RED); box(um, H + 0.3, vm, su + 0.4, 0.6, sv + 0.4, CREAM);
      plane(um, H / 2, v0 - 0.04, su, H, front(su, su > 20), OUT, 0.07); plane(um, H / 2, v1 + 0.04, su, H, front(su, false), IN, 0.07);
      plane(u1 + 0.04, H / 2, vm, sv, H, front(sv, u1 < 0), UP, 0.07); plane(u0 - 0.04, H / 2, vm, sv, H, front(sv, u0 > 0), UM, 0.07); }
    { box(0, 5.4, 36.6, 8, 10.8, 3, RED); box(0, 10.95, 36.6, 8.4, 0.3, 3.4, CREAM);                                        // the porch in the middle, gabled
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 832; const c = cv.getContext('2d')!; c.clearRect(0, 0, 512, 832); c.fillStyle = RED; c.beginPath(); c.moveTo(0, 832); c.lineTo(0, 150); c.lineTo(256, 0); c.lineTo(512, 150); c.lineTo(512, 832); c.closePath(); c.fill();
      c.strokeStyle = CREAM; c.lineWidth = 16; c.beginPath(); c.moveTo(0, 150); c.lineTo(256, 8); c.lineTo(512, 150); c.stroke(); c.fillStyle = CREAM; c.fillRect(0, 150, 512, 12); c.fillRect(0, 470, 512, 12); c.beginPath(); c.arc(256, 108, 34, 0, 7); c.fill(); c.fillStyle = DARK; c.beginPath(); c.arc(256, 108, 22, 0, 7); c.fill();
      const arch = (x: number, y0: number, y1: number, w: number, fill: string): void => { c.fillStyle = fill; c.beginPath(); c.moveTo(x - w / 2, y1); c.lineTo(x - w / 2, y0 + w * 0.55); c.quadraticCurveTo(x - w / 2, y0 + w * 0.1, x, y0); c.quadraticCurveTo(x + w / 2, y0 + w * 0.1, x + w / 2, y0 + w * 0.55); c.lineTo(x + w / 2, y1); c.closePath(); c.fill(); };
      for (const x of [110, 256, 402]) { arch(x, 210, 440, 96, CREAM); arch(x, 224, 440, 74, '#7a5a3a'); } arch(256, 520, 832, 220, CREAM); arch(256, 540, 832, 184, '#5a3d24'); c.fillStyle = CREAM; c.fillRect(253, 560, 6, 272);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = bannerMat(t, NIGHT ? 0.45 : 0.07); m.alphaTest = 0.5; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8, 13), m), [x, z] = W(0, 35.05); mesh.position.set(x, 6.5, z); mesh.rotation.y = Math.atan2(OUT[0], OUT[1]); this.group.add(mesh);
      for (let i = 0; i < 3; i++) box(0, 0.1 + i * 0.1, 34.4 - i * 0.4 + 0.4, 5 - i * 0.0, 0.2 + i * 0.2, 0.4, '#c9c2b2'); if (NIGHT) { const [bx, bz] = W(0, 32); k.bulbs.add(bx, 4, bz, '#ffe2a8', -1, 12); } }
    // ---- the quadrangle: the lawn in its kerb, the old tree on a round platform, hedges and benches
    { rect(-12, 12, 17, 33, 0.07, '#5f8f47'); for (const [a, b] of [[W(-12, 17), W(12, 17)], [W(12, 17), W(12, 33)], [W(12, 33), W(-12, 33)], [W(-12, 33), W(-12, 17)]] as [P2, P2][]) mb.slab([a, b], 0.3, 0, 0.3, C('#d8d2c2'));
      const [tx, tz] = W(-5, 26); g.cyl(tx, 0, tz, 2.6, 0.55, '#8b3a30', 20); g.cyl(tx, 0.55, tz, 2.7, 0.08, CREAM, 20); k.solid.push([tx, tz, 2.6, 0.6]);
      k.hedge([W(-11, 18), W(-1.5, 18)], 0.8, 0.7); k.hedge([W(1.5, 18), W(11, 18)], 0.8, 0.7); k.hedge([W(-15.5, 16), W(-15.5, 36)], 0.9, 0.7); k.hedge([W(15.5, 16), W(15.5, 36)], 0.9, 0.7);
      for (const [u, v, r] of [[6, 34.2, Math.PI], [-9, 34.2, Math.PI], [13.4, 25, Math.PI / 2]] as [number, number, number][]) { const [x, z] = W(u, v); k.bench(x, z, ry + r); }
      for (const [u, v] of [[-13.5, 15], [13.5, 15], [-13.5, 35.5], [13.5, 35.5]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 4); }
      const [fx, fz] = W(8, 21); g.cyl(fx, 0, fz, 0.05, 9, '#c9ccd0', 6); const [gx, gz] = W(8.75, 21); g.box(gx, 8.5, gz, 1.5, 0.9, 0.03, '#f08c2a', ry); g.box(gx, 8.5, gz, 1.5, 0.3, 0.04, '#f4f4f0', ry); g.box(gx, 8.2, gz, 1.5, 0.3, 0.035, '#2e7d3a', ry); }
    // ---- the front: the red wall with cream piers, the iron gates under the arched board, the blue lattice panel, the cabin
    { const GW = 3; for (const [u0, u1] of [[-HU, -GW - 5], [GW, HU]] as P2[]) { mb.slab([W(u0, V0), W(u1, V0)], 0.3, 0, 2.3, C(RED)); mb.slab([W(u0, V0), W(u1, V0)], 0.38, 2.3, 2.45, C(CREAM)); for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / Math.round((u1 - u0) / 4.5)) box(u, 1.3, V0, 0.5, 2.6, 0.5, CREAM); k.rings.push({ ring: [W(u0, V0), W(u1, V0)], h: 2.4, thin: true }); }
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) box(-GW - 0.5 - i * 1.0, 0.6 + j * 1.0, V0, 0.9, 0.9, 0.12, (i + j) % 2 ? '#3f78c2' : '#5a94d6'); k.rings.push({ ring: [W(-GW - 5, V0), W(-GW, V0)], h: 2.2, thin: true });
      for (const s of [-1, 1]) { box(s * GW, 1.7, V0, 0.8, 3.4, 0.8, RED); box(s * GW, 3.5, V0, 1.0, 0.2, 1.0, CREAM); const [x, z] = W(s * GW, V0); k.solid.push([x, z, 0.6, 3.4]); box(s * (GW - 0.4), 1.25, V0 + 1.5, 0.07, 2.3, 2.6, '#26282b'); }
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 300; const c = cv.getContext('2d')!; c.clearRect(0, 0, 1024, 300); c.fillStyle = '#f3ead2'; c.beginPath(); c.moveTo(0, 300); c.lineTo(0, 190); c.quadraticCurveTo(512, -90, 1024, 190); c.lineTo(1024, 300); c.closePath(); c.fill(); c.strokeStyle = RED; c.lineWidth = 12; c.beginPath(); c.moveTo(6, 294); c.lineTo(6, 192); c.quadraticCurveTo(512, -78, 1018, 192); c.lineTo(1018, 294); c.closePath(); c.stroke();
      c.textAlign = 'center'; c.fillStyle = '#7a1f1a'; c.font = 'bold 84px sans-serif'; c.fillText('क्राइस्ट चर्च कॉलेज', 512, 160); c.fillStyle = '#1c2f5a'; c.font = 'bold 34px sans-serif'; c.fillText('CHRIST CHURCH COLLEGE · KANPUR · ESTD. 1866', 512, 246);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; for (const [n, dv] of [[OUT, -0.06], [IN, 0.06]] as [P2, number][]) { const m = bannerMat(t, NIGHT ? 0.5 : 0.08); m.alphaTest = 0.5; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(GW * 2 + 0.8, 2.0), m), [x, z] = W(0, V0 + dv); mesh.position.set(x, 4.5, z); mesh.rotation.y = Math.atan2(n[0], n[1]); this.group.add(mesh); }
      box(7.5, 1.3, V0 + 2.6, 2.6, 2.6, 2.2, '#e9e4d6'); box(7.5, 2.7, V0 + 2.6, 3.0, 0.14, 2.6, '#3f78c2'); box(7.5, 1.5, V0 + 3.72, 1.2, 0.9, 0.04, '#27323a'); { const [x, z] = W(7.5, V0 + 2.6); k.solid.push([x, z, 1.7, 2.6]); }
      for (let i = 0; i < 7; i++) { const u = -24 + i * 1.5; box(u, 0.55, V0 + 2.2, 0.35, 0.5, 1.5, ['#1c1c1e', '#8a1f1f', '#2a4a8a', '#5a5a5e'][i % 4]); box(u, 0.95, V0 + 2.0, 0.3, 0.14, 0.7, '#1c1c1e'); for (const dv of [-0.6, 0.6]) { const [x, z] = W(u, V0 + 2.2 + dv); g.sphere(x, 0.3, z, 0.3, '#151517', 0.35, 1, 1); } }
      for (const u of [-10, 12]) { const [x, z] = W(u, V0 + 1.6); k.lamp(x, z, 4.4); }
      for (const du of [-1.1, 1.1]) { const [x, z] = W(15 + du, 12.5); g.cyl(x, 0, z, 0.05, 2.2, '#55504a', 6); } plane(15, 1.6, 12.44, 2.8, 1.5, banner(768, 410, '#1f4f2f', '#efe2bd', [{ text: 'NOTICE', size: 80, color: '#f6d23a', y: 90 }, { text: 'Admissions open · forms at the office', size: 40, color: '#ffffff', y: 200 }, { text: 'Library 10 am to 4 pm', size: 40, color: '#ffffff', y: 290 }]), OUT, 0.07); }
    k.finish();
  }
}
