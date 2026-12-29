import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Valmiki Ashram (the forty-first of Kanpur's places built from references, 2026-12-29), the sage's hermitage at Bithoor
 where Sita is said to have lived and Luv and Kush to have been born, in the Bithoor Town part. OpenStreetMap has
 nothing of it but the lane that passes its place; it is set on the open ground north of that lane (about 50 by
 53 m), so its outline and the arrangement inside are my own. The look is from frames of three visitors' videos
 (YouTube ids APSIBoBUWMs, HELvCZu9-AA, _8AmoVWZDck):

   the birthplace   the Luv Kush temple, lilac, three cusped arches trimmed in yellow and blue, its name over the
                    middle one, garlands at the doors, palms and a blue board before it
   the mound        a stone-pitched bank with steps up to the sage's temple: salmon pink, a verandah of pink pillars
                    under a tin roof, a small white dome and flag, a black name board
   Sita Kund        a square tank in a pink kerb, two pink pillars with the rod of the pulley across
   the pond         a round railed pond with Luv and Kush and the white horse of the Ashvamedha
   the rest         Sita Rasoi, a small whitewashed room; the old tree on a round pink platform; pink benches,
                    a paved court, a white wall with pink piers, the gate on the lane
*/

const AREA = 'kanpur_grid_n12_w4';
const W = (u: number, v: number): P2 => [320 + u, 205 - v];                  // u east, v north of the lane
const U0 = -25, U1 = 24, V0 = 2.5, V1 = 55;
const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
const BLOCKS: [number, number, number, number, number][] = [[-22, -13, 8, 22, 5.2], [-12, 20, 35, 53, 2.2], [-22, -17, 27, 33, 3.2]];   // the Luv Kush temple, the mound, Sita Rasoi
export const VALMIKI: Building[] = [];
let ON = false;

/** before the city is built: the ashram's ground cleared, its own blocks kept for collision, its trees planted */
export function prepareValmikiAshram(map: MapData): void {
  VALMIKI.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  clearQuad(W(U0 - 2, V0 - 3), W(U1 + 2, V0 - 3), W(U0 - 2, V1 + 2));
  const inZone = (x: number, z: number): boolean => { const u = x - 320, v = 205 - z; return u > U0 - 1 && u < U1 + 1 && v > V0 - 1 && v < V1 + 1; };
  map.buildings = map.buildings.filter((b) => !inZone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  for (const [u0, u1, v0, v1, h] of BLOCKS) VALMIKI.push({ pts: rect(u0, u1, v0, v1), h, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-4, 26], [-22, 50], [22, 8], [-23, 5], [22, 32]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'valmiki' });
}

export class ValmikiAshram {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): ValmikiAshram | null { return map.area === AREA && ON ? new ValmikiAshram() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, PINK = '#e9a694', LILAC = '#d9bfe0', WHITE = '#f1ede4';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, 0); };
    const sign = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, face: 'e' | 's'): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.55 : 0.05)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = face === 'e' ? Math.PI / 2 : 0; this.group.add(m); };
    // ---- the court's paving, the white wall with pink piers, the gate on the lane with its boards
    mb.polygon(rect(U0, U1, V0, V1), 0.05, C('#c9998c')); mb.polygon(rect(-4, 4, 0, V0), 0.05, C('#a9a297'));
    for (const run of [[W(-3.2, V0), W(U0, V0), W(U0, V1), W(U1, V1), W(U1, V0), W(3.2, V0)]] as P2[][]) { mb.slab(run, 0.3, 0, 1.9, C(WHITE)); mb.slab(run, 0.4, 1.9, 2.04, C(PINK));
      for (let i = 0; i + 1 < run.length; i++) { const [a, b] = [run[i], run[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 6)); for (let j = 0; j <= n; j++) g.box(a[0] + ((b[0] - a[0]) * j) / n, 1.15, a[1] + ((b[1] - a[1]) * j) / n, 0.55, 2.3, 0.55, PINK, 0); } }
    for (const s of [-1, 1]) { box(s * 3.2, 1.7, V0, 0.9, 3.4, 0.9, WHITE); const [x, z] = W(s * 3.2, V0); g.sphere(x, 3.75, z, 0.5, WHITE, 1, 1.3, 1); k.solid.push([x, z, 0.7, 3]); for (let j = 0; j < 7; j++) { const [bx, bz] = W(s * 2.9, V0 + 0.5 + j * 0.36); g.cyl(bx, 0.1, bz, 0.035, 2.2, '#c98a8a', 5); } }
    sign(-6.4, 1.9, V0 - 0.22, 2.0, 2.6, banner(512, 660, '#1f4fa0', '#ffffff', [{ text: 'महर्षि वाल्मीकि', size: 62, color: '#ffffff', y: 110 }, { text: 'आश्रम', size: 78, color: '#f2c41c', y: 220 }, { text: 'लव कुश जन्म भूमि', size: 50, color: '#ffffff', y: 340 }, { text: 'सीता रसोई · सीता कुण्ड', size: 44, color: '#ffffff', y: 440 }, { text: 'VALMIKI ASHRAM', size: 46, color: '#f2c41c', y: 560 }]), 's');
    for (const u of [-7.3, -5.5]) box(u, 0.6, V0 - 0.3, 0.08, 1.2, 0.08, '#3a3d40');
    // ---- the Luv Kush temple: lilac, three cusped arches trimmed in yellow and blue, its name over the middle one, garlands at the doors
    { const [u0, u1, v0, v1, h] = BLOCKS[0], uf = u1; box((u0 + u1) / 2, h / 2, (v0 + v1) / 2, u1 - u0, h, v1 - v0, LILAC); box((u0 + u1) / 2, h + 0.15, (v0 + v1) / 2, u1 - u0 + 0.5, 0.3, v1 - v0 + 0.5, WHITE);
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384; const c = cv.getContext('2d')!; c.fillStyle = LILAC; c.fillRect(0, 0, 1024, 384);
      for (let i = 0; i < 3; i++) { const x = 60 + i * 320; for (const [col, lw] of [['#2a62b8', 22], ['#f2c41c', 12]] as [string, number][]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x, 384); c.lineTo(x, 190); for (let j = 0; j < 5; j++) c.arc(x + 26 + j * 53, 190 - Math.sin(((j + 0.5) / 5) * Math.PI) * 70, 27, Math.PI, 0); c.lineTo(x + 264, 384); c.stroke(); }
        c.fillStyle = NIGHT ? '#e8c874' : '#2a2430'; c.fillRect(x + 60, 200, 144, 184); c.fillStyle = WHITE; c.fillRect(x + 52, 192, 160, 8);
        for (let j = 0; j < 12; j++) { c.fillStyle = ['#f2c41c', '#e8792b', '#c2262d', '#1f7a43'][j % 4]; c.beginPath(); c.arc(x + 62 + j * 13, 206 + Math.sin((j / 11) * Math.PI) * 16, 7, 0, 7); c.fill(); } }
      c.fillStyle = '#a01f1f'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('श्री लव कुश जन्म स्थल मन्दिर', 512, 70);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; sign(uf + 0.04, h / 2 + 0.1, (v0 + v1) / 2, v1 - v0, h - 0.2, t, 'e');
      for (let i = 0; i < 3; i++) box(uf + 0.7 + i * 0.35, 0.08 * (3 - i), (v0 + v1) / 2, 0.35, 0.16 * (3 - i), v1 - v0 - 1, '#d8d2c4');
      for (const v of [v0 + 1, v1 - 1]) { const [x, z] = W(uf + 3.2, v); k.palm(x, z); }
      sign(uf + 2.4, 1.5, v1 + 1.2, 1.5, 2.0, banner(512, 680, '#1f4fa0', '#ffffff', [{ text: 'लव कुश', size: 84, color: '#f2c41c', y: 130 }, { text: 'जन्म भूमि', size: 84, color: '#f2c41c', y: 240 }, { text: 'यहीं माता सीता की', size: 44, color: '#ffffff', y: 360 }, { text: 'कुटिया थी और लव-कुश', size: 44, color: '#ffffff', y: 430 }, { text: 'का जन्म हुआ', size: 44, color: '#ffffff', y: 500 }]), 'e'); box(uf + 2.36, 0.5, v1 + 1.2, 0.08, 1.0, 0.08, '#3a3d40');
      if (NIGHT) { const [x, z] = W(uf + 2, (v0 + v1) / 2); k.bulbs.add(x, 4, z, '#ffe2a8', -1, 8); } }
    // ---- the mound: a stone-pitched bank with steps up, the sage's temple in salmon pink, its verandah, dome, flag and board
    { const [u0, u1, v0, v1, h] = BLOCKS[1]; box((u0 + u1) / 2, h / 2, (v0 + v1) / 2, u1 - u0, h, v1 - v0, '#9a958a'); mb.polygon(rect(u0, u1, v0, v1), h + 0.01, C('#c9998c'));
      { const [x, z] = W((u0 + u1) / 2, v0 - 1.1); g.add(new THREE.BoxGeometry(u1 - u0, 0.3, 3.2), '#8a857a', new THREE.Matrix4().makeTranslation(x, h / 2 - 0.1, z).multiply(new THREE.Matrix4().makeRotationX(-0.75))); }
      for (let i = 0; i < 10; i++) box(2, h - (i + 0.5) * 0.22, v0 - (i + 0.5) * 0.34 - 0.2, 4.4, 0.22, 0.34, '#b08a7e'); for (let i = 0; i < 10; i++) box(2, (h - (i + 1) * 0.22) / 2, v0 - (i + 0.5) * 0.34 - 0.2, 4.4, h - (i + 1) * 0.22, 0.34, '#a07a6e'); for (const s of [-1, 1]) box(2 + s * 2.4, h / 2 + 0.2, v0 - 1.9, 0.4, h + 0.4, 3.8, PINK);
      box(11, h + 2.3, 46.5, 12, 4.6, 9, PINK); box(11, h + 4.75, 46.5, 12.5, 0.3, 9.5, WHITE); box(11, h + 1.3, 41.96, 1.5, 2.6, 0.08, '#6b4a2e'); for (const u of [7.5, 14.5]) box(u, h + 2.6, 41.96, 1.1, 1.3, 0.08, NIGHT ? '#e8c874' : '#4a3a30');
      { const [x, z] = W(11, 46.5); g.cyl(x, h + 4.9, z, 2.0, 0.6, WHITE, 12).sphere(x, h + 5.5, z, 1.9, WHITE, 1, 0.9, 1).cyl(x, h + 7.1, z, 0.05, 2.2, '#8a6a3a', 5); box(11.55, h + 8.9, 46.5, 1.0, 0.6, 0.03, '#e8792b'); }
      for (const u of [-9.5, -5.5, -1.5, 2.5]) for (const v of [38, 45]) { box(u, h + 1.6, v, 0.5, 3.2, 0.5, PINK); const [x, z] = W(u, v); k.solid.push([x, z, 0.4, 6]); }
      { const [x, z] = W(-3.5, 41.5); g.add(new THREE.BoxGeometry(14.4, 0.1, 9.4), '#8f9aa2', new THREE.Matrix4().makeTranslation(x, h + 3.5, z).multiply(new THREE.Matrix4().makeRotationX(0.08))); }
      sign(-3.5, h + 2.75, 37.7, 3.4, 0.9, banner(1024, 270, '#16181c', '#c9a23a', [{ text: 'महाकवि वाल्मीकि जी', size: 100, color: '#f2e6c4', y: 120 }, { text: 'यहीं रामायण की रचना की', size: 56, color: '#ffffff', y: 220 }]), 's');
      for (const u of [u0 + 0.2, u1 - 0.2]) k.rail([W(u, v0), W(u, v1)], 0.9, PINK); k.rail([W(u0, v0), W(-0.6, v0)], 0.9, PINK); k.rail([W(4.6, v0), W(u1, v0)], 0.9, PINK);
      if (NIGHT) { const [x, z] = W(-3.5, 41.5); k.bulbs.add(x, h + 3, z, '#ffe2a8', -1, 7); } }
    // ---- Sita Kund: a square tank in a pink kerb, two pink pillars with the rod of the pulley across
    { const u = 15, v = 15, s = 2.6; mb.polygon(rect(u - s, u + s, v - s, v + s), 0.07, C('#3a342e')); mb.slab([...rect(u - s, u + s, v - s, v + s), W(u - s, v - s)], 0.5, 0, 0.9, C(PINK));
      for (const d of [-1, 1]) { box(u + d * (s + 0.1), 1.5, v, 0.6, 3.0, 0.6, PINK); const [x, z] = W(u + d * (s + 0.1), v); g.sphere(x, 3.15, z, 0.36, PINK); k.solid.push([x, z, 0.5, 3]); }
      const [ax, az] = W(u - s, v), [bx, bz] = W(u + s, v); k.rod([ax, 2.4, az], [bx, 2.4, bz], '#3a3d40', 0.05); const [x, z] = W(u, v); g.add(new THREE.TorusGeometry(0.28, 0.06, 6, 12), '#3a3d40', new THREE.Matrix4().makeTranslation(x, 2.4, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))); k.solid.push([x, z, s + 0.3, 1]);
      sign(u, 1.3, v - s - 1.0, 1.6, 0.8, banner(512, 256, '#f2c41c', '#a01f1f', [{ text: 'सीता कुण्ड', size: 96, color: '#a01f1f', y: 110 }, { text: 'SITA KUND', size: 60, color: '#1c1c1c', y: 210 }]), 's'); box(u, 0.45, v - s - 1.03, 0.08, 0.9, 0.06, '#3a3d40'); }
    // ---- the round railed pond with Luv and Kush and the white horse of the Ashvamedha
    { const [x, z] = W(14, 27); g.cyl(x, 0, z, 3.8, 0.5, '#5aa0c8', 24); mb.disc(x, z, 3.4, 0.52, C('#3f6a6a'), 24); k.rail(Array.from({ length: 17 }, (_, i): P2 => [x + Math.cos((i / 16) * Math.PI * 2) * 4.0, z + Math.sin((i / 16) * Math.PI * 2) * 4.0]), 0.8, '#c8ccd0', false); k.solid.push([x, z, 3.9, 1]);
      for (const d of [-1.5, -0.6]) { g.cyl(x + d, 0.5, z + 0.6, 0.3, 0.5, WHITE, 8).cyl(x + d, 1.0, z + 0.6, 0.17, 0.8, '#f2c41c', 8, 0.13).sphere(x + d, 1.95, z + 0.6, 0.15, '#e3c7a8').sphere(x + d, 2.07, z + 0.6, 0.12, '#1c1c1c', 1, 0.6, 1); k.rod([x + d + 0.2, 1.1, z + 0.6], [x + d + 0.3, 2.0, z + 0.6], '#8a6a3a', 0.02); }
      g.cyl(x + 1.2, 0.5, z - 0.4, 0.9, 0.3, WHITE, 10); g.box(x + 1.2, 1.55, z - 0.4, 1.3, 0.5, 0.45, WHITE, 0); for (const dx of [-0.5, 0.5]) for (const dz of [-0.15, 0.15]) g.cyl(x + 1.2 + dx, 0.8, z - 0.4 + dz, 0.07, 0.55, WHITE, 6);
      k.rod([x + 1.75, 1.6, z - 0.4], [x + 2.05, 2.25, z - 0.4], WHITE, 0.17); g.box(x + 2.2, 2.3, z - 0.4, 0.5, 0.22, 0.2, WHITE, 0); k.rod([x + 0.6, 1.7, z - 0.4], [x + 0.35, 1.2, z - 0.4], WHITE, 0.05); }
    // ---- Sita Rasoi, the old tree's round pink platform, benches, lamps, flags, shrubs
    { const [u0, u1, v0, v1, h] = BLOCKS[2]; box((u0 + u1) / 2, h / 2, (v0 + v1) / 2, u1 - u0, h, v1 - v0, WHITE); box((u0 + u1) / 2, 0.5, (v0 + v1) / 2, u1 - u0 + 0.06, 1.0, v1 - v0 + 0.06, '#8fb4d8'); box((u0 + u1) / 2, h + 0.12, (v0 + v1) / 2, u1 - u0 + 0.4, 0.24, v1 - v0 + 0.4, '#c9c2b0'); box(u1 + 0.03, 1.1, (v0 + v1) / 2, 0.06, 2.0, 1.1, '#2a2430');
      sign(u1 + 0.06, 2.6, (v0 + v1) / 2, 2.6, 0.7, banner(512, 140, '#a01f1f', '#f2c41c', [{ text: 'सीता रसोई', size: 92, color: '#fff3c4', y: 100 }]), 'e'); }
    { const [x, z] = W(-4, 26); g.cyl(x, 0, z, 3.0, 0.55, PINK, 20).cyl(x, 0.55, z, 2.7, 0.05, '#c9998c', 20); k.solid.push([x, z, 3.0, 0.6]); }
    for (const [u, v, r] of [[4, 12, 0], [-8, 33, 0], [21, 22, 1], [5, 30, 0]] as [number, number, number][]) { const [x, z] = W(u, v); k.bench(x, z, r ? Math.PI / 2 : 0); }
    for (const [u, v] of [[-6, 8], [8, 6], [-11, 30], [20, 33]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z); }
    for (const [u, v] of [[-10, 5], [10, 20], [-2, 33]] as P2[]) { const [x, z] = W(u, v); g.cyl(x, 0, z, 0.04, 5, '#8a6a3a', 5); g.box(x + 0.55, 4.6, z, 1.0, 0.6, 0.03, '#e8792b', 0); }
    for (let i = 0; i < 10; i++) { const [x, z] = W(-23.5 + (i % 2) * 46, 8 + i * 4.2); k.shrub(x, z, ['#c2262d', '#f2c41c', '#e86aa0'][i % 3], 0.5); }
    k.finish();
  }
}
