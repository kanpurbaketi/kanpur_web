import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Kanpur Anwarganj railway station (the fifty-first of Kanpur's places built from references, 2026-12-29), the
 old metre-gauge terminus of the city, in the Anwarganj part. OpenStreetMap has the station's point, the line
 through it and the road that runs along its east side; the building, platforms, extra tracks and footbridge
 are not on it, so they are set along that line at the point and their sizes are my own. The look is from
 frames of two visitors' videos (YouTube ids snXZ1gTH7xw, a_ImPan8Cgs):

   the building    long and low in ochre with maroon trim, an arcade of dark arches, a gabled porch in the middle
                   with a pointed arch, a round window and pinnacles, the name on blue boards either side
   the platforms   two, paved grey with a yellow line, a tin shelter with an upswept roof on posts, yellow name
                   boards with black letters on banded posts, benches, ticket machines by the door
   the yard        three tracks on ballast, overhead wire portals, a rake of blue wagons standing on the far
                   track, a footbridge under an arched roof
   the forecourt   paving to the road, a yellow and black railing, parked motorcycles and autos
*/

const AREA = 'kidwai_nagar_11';
const O: P2 = [-179, 139], U: P2 = [0.592, 0.805], N: P2 = [0.805, -0.592];
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const L = 82, BU = 24, BV0 = 10.5, BV1 = 20, BH = 6.6, TRACKS = [0, -4.6, -15.2];
export const ANWARGANJ: Building[] = [];
let ON = false;

/** before the city is built: the houses on the station's ground taken out, the building kept for collision, the vendors kept off */
export function prepareAnwarganj(map: MapData): void {
  ANWARGANJ.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1]; return Math.abs(u) < L + 4 && v > -20 && v < 38.5; };
  map.buildings = map.buildings.filter((q) => !inZone(q.pts.reduce((s, p) => s + p[0], 0) / q.pts.length, q.pts.reduce((s, p) => s + p[1], 0) / q.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  ANWARGANJ.push({ pts: [W(-BU, BV0), W(BU, BV0), W(BU, BV1), W(-BU, BV1)], h: BH, name: '', kind: 'yes' } as unknown as Building);
  for (const u of [-70, -52, -38, 38, 52, 70]) map.furniture.push({ t: 'tree', p: W(u, 30), src: 'anwarganj' });
  clearQuad(W(-L, -19), W(L, -19), W(-L, 37), 7);
}

export class AnwarganjStation {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): AnwarganjStation | null { return map.area === AREA && ON ? new AnwarganjStation() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), OCHRE = '#e3c35a', MAROON = '#7a2a22', STEEL = '#9aa1a8';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const q4 = (u0: number, u1: number, v0: number, v1: number): P2[] => [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
    const NP: P2 = [N[0], N[1]], NM: P2 = [-N[0], -N[1]], UP: P2 = [U[0], U[1]], UM: P2 = [-U[0], -U[1]];
    // ---- the yard: ballast, three tracks, the overhead wire's portals
    mb.polygon(q4(-L - 2, L + 2, -18.5, 2.2), 0.04, C('#8d857a'));
    for (const v of TRACKS) { mb.polygon(q4(-L - 2, L + 2, v - 1.5, v + 1.5), 0.06, C('#6f675d')); for (let u = -L; u <= L; u += 1.3) box(u, 0.1, v, 0.28, 0.1, 2.5, '#5a5046'); for (const s of [-0.84, 0.84]) box(0, 0.2, v + s, L * 2 + 4, 0.14, 0.08, '#5f6368'); }
    for (let u = -72; u <= 72; u += 36) { for (const v of [-18, 2.6]) { const [x, z] = W(u, v); g.cyl(x, 0, z, 0.11, 7.4, STEEL, 6); k.solid.push([x, z, 0.2, 7]); } box(u, 7.2, -7.7, 0.14, 0.3, 20.8, STEEL); box(u, 6.75, -7.7, 0.08, 0.08, 20.8, STEEL); }
    for (const v of TRACKS) { const a = W(-L - 2, v), b = W(L + 2, v); k.rod([a[0], 5.9, a[1]], [b[0], 5.9, b[1]], '#3a3a3c', 0.02); k.rod([a[0], 6.5, a[1]], [b[0], 6.5, b[1]], '#3a3a3c', 0.015); }
    // ---- the platforms: grey paving a step up, a yellow line at the edge, the island's upswept tin shelter
    for (const [v0, v1] of [[2.2, BV0], [-12.6, -7.2]] as P2[]) { mb.polygon(q4(-L, L, v0, v1), 0.3, C('#b9b6ae')); mb.slab([W(-L, v0), W(L, v0)], 0.3, 0, 0.3, C('#a9a69e')); mb.slab([W(-L, v1), W(L, v1)], 0.3, 0, 0.3, C('#a9a69e')); }
    for (const v of [3.0, -8.0, -11.8]) mb.polygon(q4(-L, L, v - 0.18, v + 0.18), 0.31, C('#e0b21c'));
    for (const [u0, u1, vc] of [[-50, 50, -9.9], [-70, -26, 6.6], [26, 70, 6.6]] as [number, number, number][]) { for (let u = u0 + 2; u <= u1 - 2; u += 8) { const [x, z] = W(u, vc); g.cyl(x, 0.3, z, 0.1, 3.5, '#5a646c', 6); k.solid.push([x, z, 0.2, 4]); box(u, 3.75, vc, 0.14, 0.14, 4.6, '#5a646c'); }
      for (const s of [-1, 1]) { const [x, z] = W((u0 + u1) / 2, vc + s * 1.3); g.add(new THREE.BoxGeometry(u1 - u0, 0.06, 2.8), '#aab2b8', new THREE.Matrix4().makeTranslation(x, 4.1, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(-s * 0.2))); } if (NIGHT) for (let u = u0 + 6; u < u1; u += 16) { const [x, z] = W(u, vc); k.bulbs.add(x, 3.5, z, '#fff2d0', -1, 7); } }
    // ---- the building: ochre and maroon, an arcade of dark arches, the gabled porch with its pointed arch, the blue name boards
    { box(0, BH / 2, (BV0 + BV1) / 2, BU * 2, BH, BV1 - BV0, OCHRE); box(0, BH + 0.15, (BV0 + BV1) / 2, BU * 2 + 0.5, 0.3, BV1 - BV0 + 0.5, MAROON);
      const front = (road: boolean): THREE.Texture => { const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 448; const c = cv.getContext('2d')!; c.clearRect(0, 0, 2048, 448); c.fillStyle = OCHRE; c.fillRect(0, 166, 2048, 282); c.fillStyle = MAROON; c.fillRect(0, 166, 2048, 12); c.fillRect(0, 214, 2048, 8); c.fillRect(0, 430, 2048, 18);
        for (let i = 0; i < 12; i++) { const cx = 85 + i * 171; if (road && (i === 5 || i === 6)) continue; c.fillStyle = MAROON; c.beginPath(); c.moveTo(cx - 58, 430); c.lineTo(cx - 58, 300); c.arc(cx, 300, 58, Math.PI, 0); c.lineTo(cx + 58, 430); c.fill(); c.fillStyle = i % 3 === 1 && !road ? '#5f7482' : '#3a2a22'; c.beginPath(); c.moveTo(cx - 48, 430); c.lineTo(cx - 48, 300); c.arc(cx, 300, 48, Math.PI, 0); c.lineTo(cx + 48, 430); c.fill(); }
        if (road) { c.fillStyle = OCHRE; c.beginPath(); c.moveTo(860, 448); c.lineTo(860, 150); c.lineTo(1024, 16); c.lineTo(1188, 150); c.lineTo(1188, 448); c.fill(); c.strokeStyle = MAROON; c.lineWidth = 12; c.beginPath(); c.moveTo(860, 448); c.lineTo(860, 150); c.lineTo(1024, 16); c.lineTo(1188, 150); c.lineTo(1188, 448); c.stroke();
          c.fillStyle = OCHRE; for (const x of [846, 1024, 1202]) { c.fillRect(x - 12, x === 1024 ? 0 : 96, 24, 60); } c.fillStyle = MAROON; c.beginPath(); c.arc(1024, 150, 36, 0, 7); c.fill(); c.fillStyle = '#5f7482'; c.beginPath(); c.arc(1024, 150, 24, 0, 7); c.fill();
          c.fillStyle = MAROON; c.beginPath(); c.moveTo(930, 448); c.lineTo(930, 320); c.quadraticCurveTo(940, 240, 1024, 206); c.quadraticCurveTo(1108, 240, 1118, 320); c.lineTo(1118, 448); c.fill(); c.fillStyle = '#2a1c18'; c.beginPath(); c.moveTo(946, 448); c.lineTo(946, 322); c.quadraticCurveTo(956, 258, 1024, 228); c.quadraticCurveTo(1092, 258, 1102, 322); c.lineTo(1102, 448); c.fill();
          for (const x of [430, 1618]) { c.fillStyle = '#1f5fb0'; c.fillRect(x - 190, 96, 380, 66); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = x < 1000 ? 'bold 50px sans-serif' : 'bold 35px sans-serif'; c.fillText(x < 1000 ? 'कानपुर अनवरगंज' : 'KANPUR ANWARGANJ', x, x < 1000 ? 148 : 142); } }
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      plane(0, 5.3, BV1 + 0.04, BU * 2, 10.6, front(true), NP, 0.07, true); plane(0, 5.3, BV0 - 0.04, BU * 2, 10.6, front(false), NM, 0.07, true);
      const side = banner(512, 352, OCHRE, MAROON, [{ text: '', size: 10, color: OCHRE, y: 10 }]); plane(BU + 0.04, BH / 2, (BV0 + BV1) / 2, BV1 - BV0, BH, side, UP); plane(-BU - 0.04, BH / 2, (BV0 + BV1) / 2, BV1 - BV0, BH, side, UM);
      if (NIGHT) { const [x, z] = W(0, BV1 + 5); k.bulbs.add(x, 4.2, z, '#ffe2a8', -1, 12); }
      for (const [du, col] of [[-3.0, '#c2382c'], [-1.9, '#c2382c'], [3.0, '#2a4a8a']] as [number, string][]) { box(du, 1.2, BV0 - 0.5, 0.7, 1.8, 0.5, col); box(du, 1.6, BV0 - 0.77, 0.45, 0.4, 0.03, '#bfe0f0'); const [x, z] = W(du, BV0 - 0.5); k.solid.push([x, z, 0.45, 2]); } }
    // ---- the name boards: yellow with black letters, on posts banded black and white
    { const t = banner(1024, 560, '#f2c41c', '#1c1c1e', [{ text: 'कानपुर', size: 150, color: '#1c1c1e', y: 150 }, { text: 'अनवरगंज', size: 150, color: '#1c1c1e', y: 300 }, { text: 'KANPUR ANWARGANJ', size: 84, color: '#1c1c1e', y: 420 }, { text: 'समुद्र तल से ऊँचाई 126 मी.', size: 46, color: '#1c1c1e', y: 510 }]);
      for (const [u, v] of [[-76, 6], [76, 6], [-58, -9.9], [58, -9.9]] as P2[]) { for (const du of [-1.5, 1.5]) { const [x, z] = W(u + du, v); for (let i = 0; i < 6; i++) g.cyl(x, 0.3 + i * 0.5, z, 0.07, 0.5, i % 2 ? '#f1f1ee' : '#1c1c1e', 6); k.solid.push([x, z, 0.15, 3]); } plane(u, 2.6, v + 0.05, 3.6, 2.0, t, NP, 0.12); plane(u, 2.6, v - 0.05, 3.6, 2.0, t, NM, 0.12); } }
    // ---- the footbridge under its arched roof, with a stair down to each platform
    { const ub = 40; for (const v of [-13.5, -6.3, 1.4, 9.0]) for (const du of [-1.6, 1.6]) { const [x, z] = W(ub + du, v); g.cyl(x, 0, z, 0.14, 6.4, STEEL, 6); k.solid.push([x, z, 0.25, 6]); }
      box(ub, 6.5, -2.2, 3.6, 0.3, 24, '#8f969c'); for (const du of [-1.75, 1.75]) { box(ub + du, 7.2, -2.2, 0.06, 1.1, 24, '#c8ccd0'); }
      for (let v = -13.5; v <= 9.1; v += 2.5) for (let i = 0; i < 6; i++) { const a0 = (i / 6) * Math.PI, a1 = ((i + 1) / 6) * Math.PI, [x0, z0] = W(ub + Math.cos(a0) * 1.8, v), [x1, z1] = W(ub + Math.cos(a1) * 1.8, v); k.rod([x0, 8.0 + Math.sin(a0) * 1.1, z0], [x1, 8.0 + Math.sin(a1) * 1.1, z1], '#4f7fb8', 0.04); }
      for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI, [x, z] = W(ub + Math.cos(a) * 1.8, -2.2); g.add(new THREE.BoxGeometry(1.0, 0.04, 24), i % 2 ? '#e8ecf0' : '#6f9fd0', new THREE.Matrix4().makeTranslation(x, 8.0 + Math.sin(a) * 1.1, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationZ(a - Math.PI / 2))); }
      for (const [v, s] of [[6.4, 1], [-9.9, 1]] as P2[]) for (let i = 0; i < 12; i++) { box(ub + 2.6 + s * (i * 0.9 + 0.45), 6.35 - i * 0.5 - 0.25, v, 0.9, 0.5, 2.0, '#8f969c'); if (i % 4 === 0) { const [x, z] = W(ub + 2.6 + s * (i * 0.9 + 0.45), v); k.solid.push([x, z, 1.2, 6.3 - i * 0.5]); } } }
    // ---- a rake of blue wagons on the far track, benches, a water booth
    for (let i = 0; i < 9; i++) { const u = -62 + i * 13.4; box(u, 2.25, TRACKS[2], 12.6, 3.0, 2.9, i % 4 === 3 ? '#3a6a9a' : '#2f5f9f'); box(u, 0.6, TRACKS[2], 12.2, 0.4, 2.4, '#2a2a2c'); for (const du of [-4, -2.6, 2.6, 4]) for (const s of [-0.84, 0.84]) { const [x, z] = W(u + du, TRACKS[2] + s); g.add(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 10), '#1c1c1e', new THREE.Matrix4().makeTranslation(x, 0.62, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))); } for (let j = -2; j <= 2; j++) box(u + j * 2.4, 2.25, TRACKS[2] + 1.47, 0.12, 2.8, 0.06, '#254f86'); }
    k.rings.push({ ring: [W(-68.5, TRACKS[2]), W(51.7, TRACKS[2])], h: 4, thin: true });
    for (const u of [-60, -44, -30, 30, 60]) { const [x, z] = W(u, 8.8); k.bench(x, z, ry); } for (const u of [-30, -10, 10, 30]) { const [x, z] = W(u, -9.9); k.bench(x, z, ry); }
    { box(-27.5, 1.4, 8.6, 2.2, 2.2, 1.6, '#3c8fc2'); box(-27.5, 2.6, 8.6, 2.5, 0.2, 1.9, '#f1f1ee'); const [x, z] = W(-27.5, 8.6); k.solid.push([x, z, 1.3, 2.6]); }
    // ---- the forecourt: paving to the road, a yellow and black railing, parked motorcycles and autos, lamps
    mb.polygon(q4(-L, L, BV0, 38), 0.05, C('#a8a39a')); mb.polygon(q4(-BU - 4, BU + 4, BV1, 34), 0.06, C('#b9b4aa'));
    for (const [u0, u1] of [[-L, -8], [8, L]] as P2[]) { for (let u = u0; u < u1 - 0.1; u += 2) { box(u + 1, 0.55, 36.8, 2.0, 0.9, 0.08, Math.round(u / 2) % 2 ? '#f2c41c' : '#1c1c1e'); } k.rings.push({ ring: [W(u0, 36.8), W(u1, 36.8)], h: 1.0, thin: true }); }
    for (let i = 0; i < 12; i++) { const u = -22 + i * 1.3; box(u, 0.6, 31.5, 0.5, 0.6, 1.7, ['#1c1c1e', '#b3261e', '#2a4a8a', '#5a5a5c'][i % 4]); box(u, 1.0, 31.1, 0.45, 0.2, 0.7, '#2a2a2c'); for (const dv of [-0.7, 0.7]) { const [x, z] = W(u, 31.5 + dv); g.add(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10), '#18181a', new THREE.Matrix4().makeTranslation(x, 0.3, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2))); } }
    k.rings.push({ ring: [W(-22.5, 31.5), W(-7, 31.5)], h: 1.2, thin: true });
    for (const u of [12, 16.5, 21]) { box(u, 0.95, 31, 1.4, 1.3, 2.6, '#1c1c1e'); box(u, 1.75, 31, 1.45, 0.3, 2.7, '#f2c41c'); box(u, 0.5, 31, 1.3, 0.5, 2.5, '#2e7d4f'); const [x, z] = W(u, 31); k.solid.push([x, z, 1.4, 2]); }
    for (const u of [-60, -30, 30, 60]) { const [x, z] = W(u, 26); k.lamp(x, z, 5); }
    k.finish();
  }
}
