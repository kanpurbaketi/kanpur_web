import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type MapData, type P2 } from './types';

/*
 CSJM University's main gate (the twenty-sixth of Kanpur's places built from references, 2026-12-28), Chhatrapati
 Shahu Ji Maharaj University on the GT Road at Kalyanpur, facing the Vishwavidyalaya metro station. OpenStreetMap has
 the road that leaves the highway into the campus, the garden named for Shahu Ji Maharaj beside it and that garden's
 paths; all are kept. The look is from frames of three visitors' videos (YouTube ids WdGiTJZhi30, nYa44NtcX9E,
 wqcQkjlhbW4):

   the gate       mustard yellow, two arches side by side between broad piers, white lines and round medallions, a
                  curved gable with a round emblem, the university's name in white on a dark band
   the front      red brick walls either side, notice boards, royal palms behind, lamps
   the avenue     inside: kerbs painted yellow and green, a red tiled footpath, hedges, a guard's cabin under a red
                  tiled roof, a yellow barrier with the red board, a long wall with a painted mural
   the garden     the statue of Chhatrapati Shahu Ji Maharaj in saffron on a black pedestal in a round of flowers,
                  paved paths, benches, a railing
 How far in the gate stands, the avenue's furniture and the statue's place on the garden's paths are mine.
*/

const AREA = 'armapur_3';
const O: P2 = [-332, 480], U: P2 = [0.958, 0.286], V: P2 = [0.286, -0.958];      // the turn off the highway; across the road; in to the campus
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
const GV = 17, ST: P2 = [-32, 107];                              // the gate's line; the statue
let ON = false;
export const CSJM_CLEAR: [number, number, number][] = [];

/** before the city is built: the kiosks on the gate's ground out, the garden's trees off its paths */
export function prepareCsjmGate(map: MapData): void {
  ON = false; CSJM_CLEAR.length = 0;
  if (map.area !== AREA) return;
  ON = true;
  const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * V[0] + (z - O[1]) * V[1]];
  const gone = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return (u > -52 && u < 16 && v > 9 && v < 52) || Math.hypot(u - ST[0], v - ST[1]) < 9; };
  map.buildings = map.buildings.filter((b) => !gone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !gone(q.p[0], q.p[1]));
  for (let u = -16; u <= 22; u += 5) { const [x, z] = W(u, GV - 5); CSJM_CLEAR.push([x, z, 3.6]); }
  for (const [u, v] of [[-22, 30], [-36, 28], [-46, 34], [14, 40], [-14, 62], [12, 66]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'csjm' });
}

/** the gate's face: yellow with the two arches cut through it, white lines, round medallions */
function gateTexture(): THREE.CanvasTexture {
  const Wd = 1024, H = 512, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#e2a021'; g.fillRect(0, 0, Wd, H);
  let s = 3; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(120,70,10,${0.02 + r() * 0.05})`; g.fillRect(r() * Wd, r() * H, 10 + r() * 60, 6 + r() * 70); }
  // 16.6 m wide by 6.4 m high: 61.7 px a metre across, 80 px a metre up
  const arch = (cx: number): void => {
    const hw = 160, spring = H - 4.1 * 80, top = H - 6.0 * 80;
    const path = (grow: number): void => { g.beginPath(); g.moveTo(cx - hw - grow, H); g.lineTo(cx - hw - grow, spring); g.bezierCurveTo(cx - hw - grow, top - grow + 30, cx - 90, top - grow, cx, top - grow); g.bezierCurveTo(cx + 90, top - grow, cx + hw + grow, top - grow + 30, cx + hw + grow, spring); g.lineTo(cx + hw + grow, H); g.closePath(); };
    g.strokeStyle = '#f6efd9'; g.lineWidth = 6; path(16); g.stroke();
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000000'; path(0); g.fill(); g.globalCompositeOperation = 'source-over';
  };
  arch(512 - 203); arch(512 + 203);
  g.strokeStyle = '#f6efd9'; g.lineWidth = 5;
  for (const x of [8, 100, Wd - 100, Wd - 8]) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, H); g.stroke(); }
  g.strokeRect(118, 14, 788, 4);
  for (const [x, y] of [[54, 300], [Wd - 54, 300], [512 - 203, 44], [512 + 203, 44]]) { g.fillStyle = '#f6efd9'; g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill(); g.fillStyle = '#e2a021'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); g.fillStyle = '#f6efd9'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class CsjmGate {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): CsjmGate | null { return map.area === AREA && ON ? new CsjmGate() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]);
    this.group = k.group;
    const YEL = '#e2a021', CREAM = '#f6efd9', BRICK = '#a8503c';
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
    const face = (u: number, y: number, v: number, w: number, h: number, mat: THREE.Material, du: number, dv: number): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v), nx = U[0] * du + V[0] * dv, nz = U[1] * du + V[1] * dv;
      m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    const ring = (u0: number, u1: number, v0: number, v1: number, h: number): void => { const r = rect(u0, u1, v0, v1); k.rings.push({ ring: [...r, r[0]], h, thin: false }); };
    // ---- the forecourt off the highway
    mb.polygon(rect(-16, 16, 8, GV + 3), 0.045, C('#a9a59c'));
    // ---- the gate: piers, the face with its two arches, the name's band, the curved gable and its emblem
    for (const u of [-7.3, 7.3]) { box(u, 3.2, GV, 2.0, 6.4, 2.6, YEL); box(u, 0.3, GV, 2.2, 0.6, 2.8, '#b87a14'); ring(u - 1, u + 1, GV - 1.3, GV + 1.3, 6); }
    box(0, 2.05, GV, 0.9, 4.1, 2.6, YEL); ring(-0.45, 0.45, GV - 1.3, GV + 1.3, 4);
    { const mat = new THREE.MeshStandardMaterial({ map: gateTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, emissive: new THREE.Color(NIGHT ? '#3a2606' : '#000000') });
      face(0, 3.2, GV - 1.31, 16.6, 6.4, mat, 0, -1); face(0, 3.2, GV + 1.31, 16.6, 6.4, mat, 0, 1); }
    box(0, 7.3, GV, 16.6, 1.8, 2.6, YEL); box(0, 8.3, GV, 17.2, 0.22, 3.0, CREAM);
    for (let i = 0; i < 7; i++) { const w = 16.6 * Math.sqrt(Math.max(0.05, 1 - Math.pow((i + 0.5) / 7.4, 2))); box(0, 8.55 + i * 0.3, GV, w, 0.3, 2.4, YEL); if (i < 6) box(0, 8.72 + i * 0.3, GV, w + 0.3, 0.05, 2.5, CREAM); }
    { const t = banner(2048, 150, '#2a1a14', CREAM, [{ text: 'छत्रपति शाहू जी महाराज विश्वविद्यालय, कानपुर', size: 96, color: '#ffffff', y: 106 }]);
      face(0, 7.3, GV - 1.32, 14.6, 1.05, bannerMat(t, NIGHT ? 0.7 : 0.05), 0, -1); face(0, 7.3, GV + 1.32, 14.6, 1.05, bannerMat(t, NIGHT ? 0.7 : 0.05), 0, 1); }
    { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d')!;
      c.fillStyle = YEL; c.fillRect(0, 0, 256, 256); c.fillStyle = '#f6efd9'; c.beginPath(); c.arc(128, 128, 118, 0, 7); c.fill(); c.fillStyle = '#c2354a'; c.beginPath(); c.arc(128, 128, 100, 0, 7); c.fill();
      c.fillStyle = '#f6efd9'; c.beginPath(); c.arc(128, 128, 64, 0, 7); c.fill(); c.fillStyle = '#c2354a'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('CSJM', 128, 144);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      face(0, 9.35, GV - 1.22, 1.3, 1.3, bannerMat(t, NIGHT ? 0.6 : 0.04), 0, -1); face(0, 9.35, GV + 1.22, 1.3, 1.3, bannerMat(t, NIGHT ? 0.6 : 0.04), 0, 1); }
    if (NIGHT) for (const u of [-3.3, 3.3]) { const [x, z] = W(u, GV); k.bulbs.add(x, 5.6, z, '#ffe2a0', -1, 9); }
    // ---- the front: red brick walls either side with piers, notice boards, palms behind
    const wall = (u0: number, u1: number): void => {
      box((u0 + u1) / 2, 1.1, GV, u1 - u0, 2.2, 0.35, BRICK); box((u0 + u1) / 2, 2.25, GV, u1 - u0, 0.1, 0.5, '#c9c4b8');
      for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / Math.round((u1 - u0) / 4.2)) { box(u, 1.3, GV, 0.6, 2.6, 0.6, '#96452f'); box(u, 2.65, GV, 0.75, 0.1, 0.75, '#c9c4b8'); }
      ring(u0, u1, GV - 0.25, GV + 0.25, 2.2);
    };
    wall(-50, -8.4); wall(8.4, 21);
    for (const u of [-46, -38, -30, -22, -14, 13, 19]) { const [x, z] = W(u, GV + 4.5); k.palm(x, z); }
    const sign = (u: number, v: number, w: number, h: number, y: number, bg: string, fg: string, lines: [string, number][]): void => {
      const [x, z] = W(u, v), t = banner(512, Math.round(512 * h / w), bg, fg, lines.map(([text, size], i) => ({ text, size, color: fg, y: Math.round(512 * h / w) * (i + 1) / (lines.length + 1) + size * 0.35 })));
      for (const d of [-w / 2 + 0.1, w / 2 - 0.1]) { const [px, pz] = W(u + d, v); g.cyl(px, 0, pz, 0.05, y + h / 2, '#6f757b', 5); }
      face(u, y, v - 0.04, w, h, bannerMat(t, NIGHT ? 0.6 : 0.04), 0, -1); k.solid.push([x, z, w / 2, 2]);
    };
    sign(11.4, GV - 2.2, 2.4, 2.6, 2.3, '#f2c41c', '#5a1a1a', [['प्रवेश सूचना', 60], ['पहचान पत्र', 52], ['अनिवार्य है', 52]]);
    sign(-11.2, GV - 2.4, 2.6, 1.6, 2.0, '#16181c', '#f6d23a', [['NAAC A++', 92], ['Accredited University', 40]]);
    sign(-15.4, GV - 2.2, 1.6, 2.6, 2.2, '#1f6a3a', '#ffffff', [['हरित', 80], ['परिसर', 80], ['Green Campus', 44]]);
    // ---- the avenue inside: painted kerbs, the red tiled footpath, hedges, lamps
    for (const s of [-1, 1]) {
      for (let v = GV + 3; v < 74; v += 1.6) box(s * 4.1, 0.13, v + 0.8, 0.3, 0.26, 1.6, Math.round(v / 1.6) % 2 ? '#f2c41c' : '#2e8b57');
      mb.polygon(rect(s * 4.3, s * 6.6, GV + 3, 74), 0.05, C('#b5553f'));
      k.hedge([W(s * 7.2, GV + 5), W(s * 7.2, 73)], 0.8, 0.9);
      for (let v = GV + 8; v < 74; v += 16) { const [x, z] = W(s * 6.9, v); k.lamp(x, z, 4); if (NIGHT) k.bulbs.add(x, 4.2, z, '#ffe9b0', -1, 9); }
    }
    // the guard's cabin under its red tiled roof; the yellow barrier with the red board
    { box(6.2, 1.2, GV + 8, 2.6, 2.4, 2.6, '#f1ead6'); box(6.2, 1.55, GV + 6.68, 1.5, 0.9, 0.05, '#2c343a'); box(6.2, 2.5, GV + 8, 3.4, 0.14, 3.4, '#8f463a');
      const [x, z] = W(6.2, GV + 8); g.cyl(x, 2.57, z, 2.3, 0.9, '#b5402f', 4, 0.2); k.solid.push([x, z, 1.7, 2.4]); }
    { for (const u of [-5.6, -2.6]) { const [x, z] = W(u, GV + 6); g.cyl(x, 0, z, 0.04, 1.2, '#f2c41c', 5); }
      box(-4.1, 1.2, GV + 6, 3.1, 0.06, 0.06, '#f2c41c'); box(-4.1, 0.7, GV + 6, 3, 0.9, 0.03, '#d9d6cf');
      const t = banner(512, 200, '#b8201a', '#ffffff', [{ text: 'विश्वविद्यालय', size: 96, color: '#ffffff', y: 132 }]); face(-4.1, 0.6, GV + 5.96, 2.6, 0.9, bannerMat(t, NIGHT ? 0.5 : 0.04), 0, -1);
      const [x, z] = W(-4.1, GV + 6); k.solid.push([x, z, 1.5, 1.2]); }
    // the long wall with its painted mural
    { box(-27, 0.6, 40, 30, 1.2, 0.4, '#d9cdb4'); box(-27, 2.0, 40, 30, 1.6, 0.3, '#2f8a86'); ring(-42, -12, 39.8, 40.2, 2.8);
      const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 128; const c = cv.getContext('2d')!;
      c.fillStyle = '#2f8a86'; c.fillRect(0, 0, 2048, 128); c.fillStyle = '#4fb0a4'; c.fillRect(0, 84, 2048, 44);
      let s = 21; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let i = 0; i < 46; i++) { const x = 40 + i * 43 + r() * 12, h = 46 + r() * 22; c.fillStyle = i % 5 === 2 ? '#f2c9a0' : '#f3efe4'; c.beginPath(); c.arc(x, 108 - h, 7, 0, 7); c.fill(); c.fillRect(x - 6, 114 - h, 12, h - 16); c.fillRect(x - 12, 118 - h, 24, 5); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      face(-27, 2.0, 39.84, 30, 1.6, bannerMat(t, NIGHT ? 0.25 : 0.02), 0, -1); face(-27, 2.0, 40.16, 30, 1.6, bannerMat(t, NIGHT ? 0.25 : 0.02), 0, 1); }
    // ---- the garden: the statue on its pedestal in a round of flowers, paths, benches
    { const [x, z] = W(ST[0], ST[1]);
      mb.disc(x, z, 7.2, 0.05, C('#b9b3a6')); mb.disc(x, z, 4.6, 0.07, C('#4f8f45'));
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; g.sphere(x + Math.cos(a) * 3.9, 0.3, z + Math.sin(a) * 3.9, 0.36, i % 2 ? '#e8862a' : '#d8437a', 1, 0.7, 1); }
      g.box(x, 0.2, z, 3.6, 0.4, 3.6, '#55504a', ry).box(x, 1.5, z, 2.2, 2.2, 2.2, '#1d1c1c', ry).box(x, 2.68, z, 2.5, 0.16, 2.5, '#2a2828', ry);
      const SAF = '#d96a2a', SKIN = '#c98a5a';
      g.cyl(x, 2.76, z, 0.5, 1.5, SAF, 10, 0.42).cyl(x, 4.26, z, 0.46, 1.1, SAF, 10, 0.5).sphere(x, 5.7, z, 0.27, SKIN, 1, 1.1, 1).sphere(x, 5.98, z, 0.36, '#c8281e', 1, 0.6, 1).cyl(x, 6.1, z, 0.1, 0.3, '#d8b24a', 6, 0.02);
      const nx = -V[0], nz = -V[1];
      k.rod([x - nz * 0.5, 5.2, z + nx * 0.5], [x - nz * 0.62 + nx * 0.1, 4.2, z + nx * 0.62 + nz * 0.1], SAF, 0.13); k.rod([x + nz * 0.5, 5.2, z - nx * 0.5], [x + nz * 0.5 + nx * 0.45, 4.5, z - nx * 0.5 + nz * 0.45], SAF, 0.13);
      k.rod([x + nz * 0.5 + nx * 0.5, 2.8, z - nx * 0.5 + nz * 0.5], [x + nz * 0.5 + nx * 0.5, 4.6, z - nx * 0.5 + nz * 0.5], '#8a8f94', 0.03);
      const t = banner(512, 384, '#1d1c1c', '#d8b24a', [{ text: 'छत्रपति', size: 70, color: '#e9d28a', y: 110 }, { text: 'शाहू जी महाराज', size: 62, color: '#e9d28a', y: 200 }, { text: '1874 – 1922', size: 50, color: '#e9d28a', y: 300 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.3), bannerMat(t, NIGHT ? 0.4 : 0.03)); m.position.set(x + nx * 1.11, 1.5, z + nz * 1.11); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
      const rr: P2[] = []; for (let i = 0; i <= 16; i++) { const a = 0.5 + i / 16 * (Math.PI * 2 - 1); rr.push([x + Math.cos(a) * 5, z + Math.sin(a) * 5]); }
      k.rail(rr, 0.9, '#1c1c1e', false); k.solid.push([x, z, 1.6, 4]);
      if (NIGHT) { k.bulbs.add(x + nx * 4, 1, z + nz * 4, '#ffe2a0', -1, 10); }
      for (const a of [0.9, 2.4, 3.9, 5.4]) k.bench(x + Math.cos(a) * 6.3, z + Math.sin(a) * 6.3, -a + Math.PI / 2);
      k.walk([W(ST[0], ST[1]), W(-2, ST[1] - 1)], 2.6, '#b5553f'); k.walk([W(ST[0], ST[1]), W(ST[0] - 6, 84)], 2.4, '#b5553f'); k.walk([W(ST[0], ST[1]), W(ST[0] - 4, 150)], 2.4, '#b5553f');
      for (const [u, v] of [[-14, 104], [-22, 118], [-46, 100], [-40, 122], [-24, 92]] as P2[]) { const [sx, sz] = W(u, v); k.shrub(sx, sz, u % 4 ? '#d8437a' : '#f2c41c', 1); }
      for (const [u, v] of [[-12, 110], [-50, 112], [-30, 128]] as P2[]) { const [lx, lz] = W(u, v); k.lamp(lx, lz, 3.4); if (NIGHT) k.bulbs.add(lx, 3.6, lz, '#ffe9b0', -1, 8); }
    }
    k.finish();
  }
}
