import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Bara Devi Mandir (the fifty-ninth of Kanpur's places built from references, 2026-12-30), the old temple of
 the goddess in the south of the city that gives the Baradevi part its name. OpenStreetMap has nothing of it
 and no coordinates were found; it is set by estimate on a block between four lanes near the middle of that
 part, a plot of 44 by 38 m with every house that reaches onto it taken out. The arrangement and sizes are my
 own. The look is from frames of two visitors' videos (YouTube ids vjK9yoWHJbI, 11nANkMYo5Q):

   the temple     two floors in cream: steps up to the door between red granite pillars under rows of brass
                  bells, a gallery of scalloped arches above with painted figures, orange ribbed domes on the
                  roof and a white open tower of three tiers with a flag
   the forecourt  chequered paving, a great bell on a frame, stalls hung with red and gold scarves
   beside it      a small salmon-pink eight-sided shrine under a pale dome, a yellow painted wall, an old tree
*/

const AREA = 'kidwai_nagar_20';
const O: P2 = [-413.5, -78], U: P2 = [0.568, -0.823], N: P2 = [-0.823, -0.568];      // u along the lane, v into the block
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const HU = 22, V0 = 4, V1 = 42, TB: [number, number, number, number] = [-13, 13, 20, 37], H = 8.6;
export const BARA_DEVI: Building[] = [];
let ON = false;

/** before the city is built: every house that reaches onto the plot taken out, the temple kept for collision, the old tree planted */
export function prepareBaraDevi(map: MapData): void {
  BARA_DEVI.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1]; return Math.abs(u) < HU + 1 && v > V0 - 0.5 && v < V1 + 1; };
  map.buildings = map.buildings.filter((b) => !b.pts.some((p) => inZone(p[0], p[1])));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  BARA_DEVI.push({ pts: [W(TB[0], TB[2]), W(TB[1], TB[2]), W(TB[1], TB[3]), W(TB[0], TB[3])], h: H, name: '', kind: 'yes' } as unknown as Building);
  map.furniture.push({ t: 'tree', p: W(18, 30), src: 'bara_devi' }, { t: 'tree', p: W(-19, 34), src: 'bara_devi' });
  clearQuad(W(-HU, V0), W(HU, V0), W(-HU, V1), 6);
}

export class BaraDevi {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): BaraDevi | null { return map.area === AREA && ON ? new BaraDevi() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), CREAM = '#f0dfae', ORANGE = '#d8732a', GRAN = '#8a3328', BRASS = '#c79a3a', WHITE = '#f4f1e8';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const OUT: P2 = [-N[0], -N[1]], UP: P2 = [U[0], U[1]], UM: P2 = [-U[0], -U[1]];
    // ---- the forecourt: chequered paving
    { mb.polygon([W(-HU, V0), W(HU, V0), W(HU, V1), W(-HU, V1)], 0.05, C('#c9c1b2')); for (let i = 0; i < 22; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) mb.polygon([W(-11 + i, V0 + j * 2), W(-10 + i, V0 + j * 2), W(-10 + i, V0 + j * 2 + 2), W(-11 + i, V0 + j * 2 + 2)], 0.06, C('#8f5b52')); }
    // ---- the temple: cream, the steps and door between red granite pillars, the gallery of scalloped arches, domes and the tiered tower
    { const um = 0, vm = (TB[2] + TB[3]) / 2, su = TB[1] - TB[0], sv = TB[3] - TB[2];
      box(um, H / 2, vm, su, H, sv, CREAM); box(um, H + 0.2, vm, su + 0.5, 0.4, sv + 0.5, '#e2c98a');
      const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 680; const c = cv.getContext('2d')!; c.fillStyle = CREAM; c.fillRect(0, 0, 2048, 680); c.fillStyle = '#e2c98a'; c.fillRect(0, 0, 2048, 26); c.fillRect(0, 318, 2048, 22);
      for (let i = 0; i < 7; i++) { const x = 146 + i * 292.6, w = 220; c.fillStyle = '#5a4636'; c.beginPath(); c.moveTo(x - w / 2, 300); c.lineTo(x - w / 2, 130); for (let s = 0; s < 5; s++) c.arc(x - w / 2 + (s + 0.5) * (w / 5), 130 - Math.sin(((s + 0.5) / 5) * Math.PI) * 50, w / 10, Math.PI, 0); c.lineTo(x + w / 2, 300); c.closePath(); c.fill();
        c.fillStyle = ['#c2261e', '#2f6fb5', '#e2a52a', '#2e7d4f', '#c2261e', '#7a3fa0', '#e2a52a'][i]; c.fillRect(x - 26, 176, 52, 110); c.fillStyle = '#e9b78c'; c.beginPath(); c.arc(x, 160, 20, 0, 7); c.fill(); c.fillStyle = '#e2c230'; c.fillRect(x - 22, 134, 44, 10);
        c.fillStyle = '#c9ccd0'; c.fillRect(x - w / 2, 262, w, 5); c.fillRect(x - w / 2, 282, w, 5); for (let s = 0; s <= 8; s++) c.fillRect(x - w / 2 + s * (w / 8) - 2, 262, 4, 40); c.fillStyle = CREAM; c.fillRect(x + w / 2, 60, 72, 260); c.fillStyle = '#e2c98a'; c.fillRect(x + w / 2 + 24, 110, 24, 208); }
      c.fillStyle = '#b3aa96'; c.fillRect(0, 340, 2048, 340); c.fillStyle = CREAM; c.fillRect(0, 340, 700, 340); c.fillRect(1348, 340, 700, 340); c.fillStyle = '#3a2a22'; c.fillRect(760, 380, 528, 300); c.fillStyle = GRAN; for (const x of [700, 880, 1108, 1288]) c.fillRect(x, 340, 60, 340); c.fillRect(700, 340, 648, 44);
      c.fillStyle = BRASS; for (let i = 0; i < 16; i++) { const x = 772 + i * 33.6; c.beginPath(); c.moveTo(x - 12, 430); c.quadraticCurveTo(x, 386, x + 12, 430); c.closePath(); c.fill(); c.fillRect(x - 1, 384, 2, 12); }
      c.fillStyle = '#e9a53a'; c.fillRect(960, 470, 128, 210); c.fillStyle = '#c2261e'; c.beginPath(); c.moveTo(985, 680); c.lineTo(985, 560); c.quadraticCurveTo(1024, 500, 1063, 560); c.lineTo(1063, 680); c.closePath(); c.fill(); c.fillStyle = '#f2762a'; c.beginPath(); c.arc(1024, 566, 22, 0, 7); c.fill();
      for (const x0 of [60, 380, 1410, 1730]) { c.fillStyle = '#7a5a3a'; c.fillRect(x0, 430, 230, 190); c.fillStyle = '#e2c98a'; c.fillRect(x0 - 8, 420, 246, 10); c.fillRect(x0 + 112, 430, 6, 190); }
      c.fillStyle = '#f6e27a'; c.textAlign = 'center'; c.font = 'bold 38px sans-serif'; c.fillText('॥ जय माँ बारा देवी दरबार ॥', 1024, 375);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(um, H / 2, TB[2] - 0.04, su, H, t, OUT, 0.07);
      const sidec = document.createElement('canvas'); sidec.width = 1024; sidec.height = 512; const s2 = sidec.getContext('2d')!; s2.fillStyle = CREAM; s2.fillRect(0, 0, 1024, 512); s2.fillStyle = '#e2c98a'; s2.fillRect(0, 0, 1024, 20); s2.fillRect(0, 240, 1024, 16); for (let i = 0; i < 5; i++) for (const y of [70, 310]) { s2.fillStyle = '#7a5a3a'; s2.fillRect(70 + i * 196, y, 100, 130); s2.fillStyle = '#e2c98a'; s2.fillRect(62 + i * 196, y - 8, 116, 8); }
      const st = new THREE.CanvasTexture(sidec); st.colorSpace = THREE.SRGBColorSpace; plane(TB[1] + 0.04, H / 2, vm, sv, H, st, UP, 0.06); plane(TB[0] - 0.04, H / 2, vm, sv, H, st, UM, 0.06);
      for (let i = 0; i < 5; i++) box(0, 0.09 + (4 - i) * 0.09, TB[2] - 0.35 - i * 0.42, 9.4, 0.18 + (4 - i) * 0.18, 0.42, '#b9b4a8');
      for (const du of [-4.9, 4.9]) { const [x, z] = W(du, TB[2] - 1.2); g.cyl(x, 0, z, 0.03, 1.5, '#c9ccd0', 5); const [x2, z2] = W(du, TB[2] - 2.3); k.rod([x, 1.5, z], [x2, 0.8, z2], '#c9ccd0', 0.03); g.cyl(x2, 0, z2, 0.03, 0.8, '#c9ccd0', 5); }
      for (const du of [-9, 0, 9]) { const [x, z] = W(du, TB[2] + 4); g.cyl(x, H + 0.4, z, 1.9, 0.5, CREAM, 14); g.sphere(x, H + 1.5, z, 1.9, ORANGE, 1, 0.82, 1); g.cyl(x, H + 2.9, z, 0.12, 0.7, BRASS, 6, 0.02); }
      const tu = 0, tv = TB[2] + 10.5; let y = H + 0.4, s = 4.2; for (let i = 0; i < 3; i++) { box(tu, y + 0.12, tv, s, 0.24, s, WHITE); for (const a of [-1, 1]) for (const b of [-1, 1]) { const [x, z] = W(tu + a * (s / 2 - 0.25), tv + b * (s / 2 - 0.25)); g.box(x, y + 1.35, z, 0.3, 2.2, 0.3, WHITE, ry); } box(tu, y + 2.55, tv, s + 0.3, 0.26, s + 0.3, '#e9d9b0'); y += 2.7; s -= 0.9; }
      { const [x, z] = W(tu, tv); g.sphere(x, y + 0.5, z, 1.0, WHITE, 1, 1.1, 1); g.cyl(x, y + 1.5, z, 0.05, 2.4, '#9a9488', 5); const [fx, fz] = W(tu + 0.55, tv); g.box(fx, y + 3.5, fz, 1.1, 0.7, 0.03, '#e2532a', ry); }
      if (NIGHT) { const [x, z] = W(0, TB[2] - 3); k.bulbs.add(x, 4.5, z, '#ffd9a0', -1, 14); } }
    // ---- the great bell on its frame, the stalls hung with red and gold scarves
    { for (const du of [-1.3, 1.3]) { const [x, z] = W(du, 11); g.cyl(x, 0, z, 0.09, 4.4, '#7a2a22', 8); k.solid.push([x, z, 0.3, 4]); } box(0, 4.4, 11, 3.0, 0.18, 0.18, '#7a2a22'); const [bx, bz] = W(0, 11); g.cyl(bx, 3.2, bz, 0.62, 0.95, BRASS, 14, 0.28); g.cyl(bx, 4.15, bz, 0.04, 0.25, '#55504a', 5); g.sphere(bx, 3.15, bz, 0.12, '#55504a');
      const sc = document.createElement('canvas'); sc.width = 512; sc.height = 256; const c = sc.getContext('2d')!; c.clearRect(0, 0, 512, 256); for (let i = 0; i < 12; i++) { const x = 4 + i * 42.5; c.fillStyle = i % 3 === 2 ? '#e2a52a' : i % 2 ? '#c2261e' : '#d93a1e'; c.fillRect(x, 0, 38, 200 + (i % 4) * 14); c.fillStyle = '#f2d24a'; c.fillRect(x, 180 + (i % 4) * 14, 38, 12); for (let d = 0; d < 3; d++) c.fillRect(x + 6 + d * 12, 40 + d * 44, 8, 8); }
      const scarf = new THREE.CanvasTexture(sc); scarf.colorSpace = THREE.SRGBColorSpace;
      for (const [u, s] of [[-18, 1], [-18, -1], [17.5, 1], [17.5, -1]] as P2[]) { const v = s > 0 ? 8 : 14; box(u, 0.45, v, 3.2, 0.9, 1.8, '#8a6a48'); box(u, 2.5, v, 3.8, 0.08, 2.6, ['#c2261e', '#2f6fb5', '#e2a52a', '#2e7d4f'][Math.round(u + s + 20) % 4]); for (const a of [-1.7, 1.7]) for (const b of [-1.1, 1.1]) { const [x, z] = W(u + a, v + b); g.cyl(x, 0, z, 0.04, 2.5, '#6d5a44', 5); }
        plane(u + (u < 0 ? 1.72 : -1.72), 1.7, v, 2.2, 1.5, scarf, u < 0 ? UP : UM, 0.1, true); box(u, 0.98, v, 2.8, 0.14, 1.4, '#f2762a'); const [x, z] = W(u, v); k.solid.push([x, z, 1.6, 2.4]); } }
    // ---- beside it: the salmon eight-sided shrine under a pale dome, the yellow painted wall
    { const [x, z] = W(-17, 24); g.cyl(x, 0, z, 2.9, 0.4, '#b9b4a8', 8); g.cyl(x, 0.4, z, 2.5, 4.6, '#e58f78', 8); g.cyl(x, 5.0, z, 2.75, 0.3, '#f0c9b8', 8); g.sphere(x, 5.3, z, 2.3, '#e3ded2', 1, 0.85, 1); g.cyl(x, 7.1, z, 0.08, 0.9, BRASS, 6, 0.01); const [dx, dz] = W(-17, 21.5); g.box(dx, 1.6, dz, 1.1, 2.3, 0.08, '#3a2a22', ry); k.solid.push([x, z, 2.9, 5]);
      box(19.5, 1.6, 8, 0.25, 3.2, 8, '#e8b52a'); const mc = document.createElement('canvas'); mc.width = 1024; mc.height = 410; const c = mc.getContext('2d')!; const gr = c.createLinearGradient(0, 0, 0, 410); gr.addColorStop(0, '#f2c22a'); gr.addColorStop(1, '#ee8a2a'); c.fillStyle = gr; c.fillRect(0, 0, 1024, 410); c.fillStyle = '#f6e27a'; c.beginPath(); c.arc(790, 130, 70, 0, 7); c.fill();
      c.fillStyle = '#2f7fc4'; c.fillRect(0, 320, 1024, 90); c.fillStyle = '#e9f3f8'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(40 + i * 86, 322, 36, Math.PI, 0); c.fill(); } c.fillStyle = '#8a1f1a'; c.font = 'bold 64px sans-serif'; c.fillText('॥ जय माता दी ॥', 70, 120);
      const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace; plane(19.36, 1.6, 8, 8, 3.2, mt, UM, 0.08); k.rings.push({ ring: [W(19.5, 4), W(19.5, 12)], h: 3, thin: true }); }
    // ---- the name board, lamps, parked motorcycles
    { for (const du of [-2.2, 2.2]) { const [x, z] = W(-9 + du, V0 + 0.8); g.cyl(x, 0, z, 0.06, 3.6, '#55504a', 6); } plane(-9, 2.9, V0 + 0.74, 5, 1.5, banner(1280, 384, '#8a1f1a', '#f2d24a', [{ text: 'माँ बारा देवी मन्दिर', size: 150, color: '#f6e27a', y: 160 }, { text: 'MAA BARA DEVI MANDIR · KANPUR', size: 62, color: '#ffffff', y: 300 }]), OUT, 0.08);
      for (const [u, v] of [[-12, 17], [12, 17], [8, V0 + 1.5], [-20, 20]] as P2[]) { const [x, z] = W(u, v); k.lamp(x, z, 4.2); }
      for (let i = 0; i < 5; i++) { const u = 6 + i * 1.5; box(u, 0.55, V0 + 2.2, 0.35, 0.5, 1.5, ['#1c1c1e', '#8a1f1f', '#2a4a8a', '#5a5a5e'][i % 4]); box(u, 0.95, V0 + 2.0, 0.3, 0.14, 0.7, '#1c1c1e'); for (const dv of [-0.6, 0.6]) { const [x, z] = W(u, V0 + 2.2 + dv); g.sphere(x, 0.3, z, 0.3, '#151517', 0.35, 1, 1); } } }
    k.finish();
  }
}
