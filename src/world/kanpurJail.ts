import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { pointInPoly, type Building, type MapData, type P2 } from './types';

/*
 Kanpur's district jail (the fifty-third of Kanpur's places built from references, 2026-12-29), the jail on
 the P.B. Road side of the old city, in the Coolie Bazar part; the map calls it "Central Jail, Kanpur".
 OpenStreetMap has its outline (six corners, about 2.9 hectares) and the roads round it; inside it had only the
 generic footprints of a neighbourhood, which are taken out, so the gate's place on the wall and everything
 inside are my own arrangement. The look is from frames of two news videos (YouTube ids BTT-I3rO9V0, C5NbSlWgfhU):

   the wall       high and grey, streaked, with a coil of wire along its top and a watch post at each corner;
                  along the road side its foot is painted with a long mural of the city's buildings and palms
   the gate       a cream gatehouse with a tall gate painted in a red and a blue triangle, a small door in it,
                  a white toothed trim, the jail's name over it; a yellow name board on posts beside
   outside        a waiting shed under a tin roof inside a white picket fence, parked motorcycles, two carts
   inside         long barracks in white and blue with a raised blue strip along the roof, a round watch tower,
                  a water tank on legs, an office block, a kitchen with a chimney, a court with a net
*/

const AREA = 'kidwai_nagar_3';
const O: P2 = [319.5, 96.5], U: P2 = [0.570, -0.821], N: P2 = [-0.821, -0.570];           // u along the gate's wall, v into the jail
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const WH = 6.7;
const BLOCKS: [number, number, number, number, number][] = [[-7, 7, -1, 7, 7.6], [-68, -22, 33.5, 42.5, 6.6], [22, 68, 33.5, 42.5, 6.6], [-68, -22, 57.5, 66.5, 6.6], [22, 68, 57.5, 66.5, 6.6], [-68, -22, 81.5, 90.5, 6.6], [22, 68, 81.5, 90.5, 6.6], [-16, 16, 98, 110, 7.2], [-122, -100, 72, 86, 5.2]];
export const KANPUR_JAIL: Building[] = [];
let RING: P2[] | null = null;

/** before the city is built: the footprints inside the outline taken out, the jail's own blocks kept for collision, the vendors kept off the gate */
export function prepareKanpurJail(map: MapData): void {
  KANPUR_JAIL.length = 0; RING = null;
  if (map.area !== AREA) return;
  const land = map.landuse.find((p) => /Central Jail/.test(p.name ?? ''));
  if (!land) return;
  const ring = land.pts as P2[]; RING = ring;
  const cen = (b: { pts: number[][] }): P2 => [b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length];
  const front = (x: number, z: number): boolean => { const dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1]; return Math.abs(u) < 46 && v > -10.5 && v < 1; };
  map.buildings = map.buildings.filter((b) => { const [x, z] = cen(b); return !pointInPoly(x, z, ring) && !front(x, z); });
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], ring) && !front(q.p[0], q.p[1]));
  for (const [u0, u1, v0, v1, h] of BLOCKS) KANPUR_JAIL.push({ pts: [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], h, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-84, 20], [84, 20], [0, 122], [-110, 40], [-90, 104], [82, 108], [-10, 76], [10, 48]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'kanpur_jail' });
  clearQuad(W(-46, -10), W(46, -10), W(-46, 2), 5);
}

export class KanpurJail {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): KanpurJail | null { return map.area === AREA && RING ? new KanpurJail(RING) : null; }

  private constructor(ring: P2[]) {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), GREY = '#a9a79d', BLUE = '#5f86c2', WHITE = '#e9e9e4', CREAM = '#ead9a0';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.05): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.4 : glow)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const OUT: P2 = [-N[0], -N[1]], IN: P2 = [N[0], N[1]];
    mb.polygon(ring, 0.045, C('#b3a98f')); mb.polygon([W(-46, -9.5), W(46, -9.5), W(46, 0), W(-46, 0)], 0.05, C('#a8a39a'));
    // ---- the wall: high, grey and streaked, a coil of wire along its top, a watch post at each corner
    { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = GREY; c.fillRect(0, 0, 1024, 256); for (let i = 0; i < 70; i++) { const x = (i * 131) % 1024, w = 6 + (i * 17) % 30, h = 40 + (i * 59) % 200; const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(50,50,44,0.4)'); gr.addColorStop(1, 'rgba(50,50,44,0)'); c.fillStyle = gr; c.fillRect(x, 0, w, h); } c.fillStyle = 'rgba(70,80,50,0.25)'; c.fillRect(0, 226, 1024, 30); c.fillStyle = '#8f8d84'; c.fillRect(0, 0, 1024, 10);
      const stain = new THREE.CanvasTexture(cv); stain.colorSpace = THREE.SRGBColorSpace; stain.wrapS = THREE.RepeatWrapping;
      ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz), r = -Math.atan2(dz, dx), nx = -dz / d, nz = dx / d;
        const gateEdge = Math.abs((a[0] - O[0]) * N[0] + (a[1] - O[1]) * N[1]) < 2 && Math.abs((b[0] - O[0]) * N[0] + (b[1] - O[1]) * N[1]) < 2;
        const seg = (p: P2, q: P2): void => { const sx = (p[0] + q[0]) / 2, sz = (p[1] + q[1]) / 2, l = Math.hypot(q[0] - p[0], q[1] - p[1]); g.box(sx, WH / 2, sz, l, WH, 0.6, GREY, r); k.rings.push({ ring: [p, q], h: WH, thin: true }); for (const s of [-1, 1]) { const t = stain.clone(); t.needsUpdate = true; t.repeat.set(l / 26, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(l, WH), bannerMat(t, 0.02)); m.position.set(sx + nx * 0.31 * s, WH / 2, sz + nz * 0.31 * s); m.rotation.y = Math.atan2(nx * s, nz * s); this.group.add(m); }
          for (let j = 0; j < 3; j++) k.rod([p[0], WH + 0.15 + j * 0.16, p[1]], [q[0], WH + 0.15 + j * 0.16, q[1]], '#5a5a5c', 0.015); };
        if (gateEdge) { seg(a, W(-7, 0)); seg(W(7, 0), b); } else seg(a, b);
        g.box(a[0], WH + 1.3, a[1], 2.4, 2.2, 2.4, WHITE, r); g.box(a[0], WH + 2.5, a[1], 3.0, 0.2, 3.0, BLUE, r); g.box(a[0], WH + 0.15, a[1], 2.8, 0.3, 2.8, '#8f8d84', r); if (NIGHT) k.bulbs.add(a[0], WH + 2.2, a[1], '#fff2d0', -1, 14); }); }
    // ---- the mural along the road side of the wall: the city's buildings and palms in bright paint
    { const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 192; const c = cv.getContext('2d')!; c.fillStyle = '#8fc6e8'; c.fillRect(0, 0, 2048, 192); c.fillStyle = '#5f9a4a'; c.fillRect(0, 150, 2048, 42);
      const COL = ['#b5533f', '#e3c35a', '#efe6cc', '#c2382c', '#d9a48e', '#7a2a22', '#e8e4da'];
      for (let i = 0; i < 12; i++) { const x = 20 + i * 170, w = 110 + (i * 37) % 40, h = 70 + (i * 53) % 60; c.fillStyle = COL[i % 7]; c.fillRect(x, 150 - h, w, h); if (i % 3 === 0) { c.beginPath(); c.arc(x + w / 2, 150 - h, w * 0.22, Math.PI, 0); c.fill(); } if (i % 3 === 1) { c.fillRect(x + w / 2 - 10, 150 - h - 40, 20, 40); } c.fillStyle = 'rgba(40,40,60,0.55)'; for (let j = 0; j < 4; j++) c.fillRect(x + 12 + j * (w - 24) / 4, 150 - h + 18, 12, 20);
        c.strokeStyle = '#6a4a2a'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + w + 24, 150); c.lineTo(x + w + 28, 70); c.stroke(); c.strokeStyle = '#2e7d4f'; c.lineWidth = 6; for (let j = 0; j < 6; j++) { const a = -Math.PI * (0.1 + j * 0.16); c.beginPath(); c.moveTo(x + w + 28, 70); c.lineTo(x + w + 28 + Math.cos(a) * 26, 70 + Math.sin(a) * 22 + 10); c.stroke(); } }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; for (const s of [-1, 1]) { const tt = t.clone(); tt.needsUpdate = true; plane(s * 49, 1.55, -0.34, 80, 2.7, tt, OUT, 0.1); } }
    // ---- the gatehouse: cream, the tall gate in a red and a blue triangle with a small door, the toothed white trim, the name
    { box(0, 3.8, 3, 14, 7.6, 8, CREAM); box(0, 7.75, 3, 14.5, 0.3, 8.5, '#c9b37a');
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 560; const c = cv.getContext('2d')!; c.fillStyle = CREAM; c.fillRect(0, 0, 1024, 560); c.fillStyle = '#c9b37a'; c.fillRect(0, 520, 1024, 40);
      c.fillStyle = '#c21f1f'; c.fillRect(330, 190, 364, 370); c.fillStyle = '#1f3f9f'; c.beginPath(); c.moveTo(694, 190); c.lineTo(694, 560); c.lineTo(330, 560); c.fill(); c.strokeStyle = '#f1f1ee'; c.lineWidth = 6; c.strokeRect(330, 190, 364, 370); c.beginPath(); c.moveTo(512, 190); c.lineTo(512, 560); c.stroke(); c.strokeRect(540, 400, 90, 160);
      c.fillStyle = '#f1f1ee'; for (let i = 0; i < 18; i++) { c.beginPath(); c.moveTo(330 + i * 20.2, 190); c.lineTo(340 + i * 20.2, 214); c.lineTo(350 + i * 20.2, 190); c.fill(); }
      for (const x of [90, 800]) { c.fillStyle = '#5f7482'; c.fillRect(x, 250, 130, 110); c.strokeStyle = '#3a3a3c'; c.lineWidth = 4; for (let j = 0; j <= 6; j++) { c.beginPath(); c.moveTo(x + j * 21.6, 250); c.lineTo(x + j * 21.6, 360); c.stroke(); } }
      c.fillStyle = '#f6f1e0'; c.fillRect(250, 50, 524, 110); c.strokeStyle = '#1f3f9f'; c.lineWidth = 8; c.strokeRect(250, 50, 524, 110); c.fillStyle = '#1f3f9f'; c.textAlign = 'center'; c.font = 'bold 60px sans-serif'; c.fillText('जिला कारागार', 512, 106); c.font = 'bold 38px sans-serif'; c.fillText('कानपुर नगर', 512, 148);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; plane(0, 3.8, -1.04, 14, 7.6, t, OUT, 0.1);
      const back = banner(512, 280, CREAM, '#c9b37a', [{ text: '', size: 10, color: CREAM, y: 10 }]); plane(0, 3.8, 7.04, 14, 7.6, back, IN); if (NIGHT) { const [x, z] = W(0, -4); k.bulbs.add(x, 5, z, '#ffe2a8', -1, 12); } }
    // ---- outside: the yellow name board, the waiting shed in its white picket fence, motorcycles, two carts, lamps
    { for (const du of [-1.7, 1.7]) { const [x, z] = W(-14 + du, -3); g.cyl(x, 0, z, 0.07, 4.6, '#55504a', 6); k.solid.push([x, z, 0.15, 4]); } plane(-14, 3.8, -3.06, 4.2, 1.5, banner(1024, 366, '#f2c41c', '#1f3f9f', [{ text: 'जिला कारागार', size: 130, color: '#1f3f9f', y: 160 }, { text: 'कानपुर नगर', size: 100, color: '#1f3f9f', y: 300 }]), OUT, 0.12);
      for (const du of [-4, 4]) for (const dv of [-7.2, -2.2]) { const [x, z] = W(22 + du, dv); g.cyl(x, 0, z, 0.06, 3.0, '#6a6f74', 6); k.solid.push([x, z, 0.15, 3]); } { const [x, z] = W(22, -4.7); g.add(new THREE.BoxGeometry(9.4, 0.06, 6.2), '#7f8a94', new THREE.Matrix4().makeTranslation(x, 3.15, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(-0.1))); }
      for (const u of [19.5, 22, 24.5]) { const [x, z] = W(u, -3.4); k.bench(x, z, ry); }
      for (let u = 15.6; u <= 28.5; u += 0.42) box(u, 0.55, -8.4, 0.12, 1.1, 0.04, '#f1f1ee'); box(22, 0.8, -8.4, 13, 0.08, 0.05, '#f1f1ee'); box(22, 0.35, -8.4, 13, 0.08, 0.05, '#f1f1ee'); k.rings.push({ ring: [W(15.6, -8.4), W(28.4, -8.4)], h: 1.1, thin: true });
      for (let i = 0; i < 10; i++) { const u = -40 + i * 1.3; box(u, 0.6, -2.6, 0.5, 0.6, 1.7, ['#1c1c1e', '#b3261e', '#2a4a8a', '#5a5a5c'][i % 4]); box(u, 1.0, -3.0, 0.45, 0.2, 0.7, '#2a2a2c'); } k.rings.push({ ring: [W(-40.5, -2.6), W(-28, -2.6)], h: 1.2, thin: true });
      for (const [u, col] of [[36, '#e8c21c'], [41, '#2a6fc2']] as [number, string][]) { box(u, 0.75, -3.2, 2.2, 0.2, 1.3, '#6f5540'); box(u, 0.95, -3.2, 2.0, 0.25, 1.1, ['#e8a21c', '#c2382c'][u % 2]); const [x, z] = W(u, -3.2); for (const s of [-0.9, 0.9]) g.add(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 12), '#3a2a1c', new THREE.Matrix4().makeTranslation(x + U[0] * s, 0.4, z + U[1] * s).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2))); g.cyl(x, 0.9, z, 0.03, 1.7, '#55504a', 5).cyl(x, 2.5, z, 1.5, 0.35, col, 10, 0.05); k.solid.push([x, z, 1.2, 2]); }
      for (const u of [-30, 34]) { const [x, z] = W(u, -7.5); k.lamp(x, z, 5); } }
    // ---- inside: the barracks in white and blue with a raised blue strip on the roof, the office, the kitchen and its chimney
    { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192; const c = cv.getContext('2d')!; c.fillStyle = WHITE; c.fillRect(0, 0, 1024, 192); c.fillStyle = BLUE; c.fillRect(0, 0, 1024, 46); c.fillRect(0, 164, 1024, 28); for (let i = 0; i < 10; i++) { const x = 30 + i * 100; c.fillStyle = '#2a2a2c'; c.fillRect(x, 70, 44, 50); c.strokeStyle = '#8f8d84'; c.lineWidth = 3; for (let j = 0; j <= 4; j++) { c.beginPath(); c.moveTo(x + j * 11, 70); c.lineTo(x + j * 11, 120); c.stroke(); } if (i % 5 === 2) { c.fillStyle = '#3a4a6a'; c.fillRect(x + 54, 80, 34, 84); } }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      BLOCKS.slice(1).forEach(([u0, u1, v0, v1, h], i) => { const um = (u0 + u1) / 2, vm = (v0 + v1) / 2, su = u1 - u0, sv = v1 - v0, long = su >= sv; box(um, h / 2, vm, su, h, sv, WHITE); box(um, h + 0.1, vm, su + 0.4, 0.2, sv + 0.4, '#c8ccd0'); if (i < 6) box(um, h + 0.9, vm, su - 4, 1.4, sv * 0.4, BLUE);
        for (const s of [-1, 1]) { const a = t.clone(); a.needsUpdate = true; if (long) plane(um, h / 2, vm + s * (sv / 2 + 0.03), su, h, a, s > 0 ? IN : OUT); else plane(um + s * (su / 2 + 0.03), h / 2, vm, sv, h, a, s > 0 ? [U[0], U[1]] : [-U[0], -U[1]]); } });
      const [cx, cz] = W(-111, 79); g.cyl(cx + 6, 5.2, cz, 0.5, 6, '#8f8d84', 8, 0.4); }
    // ---- the round watch tower, the water tank on legs, the court with a net
    { const [x, z] = W(0, 62); g.cyl(x, 0, z, 2.4, 11, GREY, 14, 2.0).cyl(x, 11, z, 3.2, 0.3, '#8f8d84', 14).cyl(x, 11.3, z, 2.6, 2.2, WHITE, 14).cyl(x, 13.5, z, 3.3, 0.9, BLUE, 14, 0.3); k.solid.push([x, z, 2.5, 13]); if (NIGHT) k.bulbs.add(x, 12.4, z, '#fff2d0', -1, 22);
      const [tx, tz] = W(-108, 54); for (const du of [-2, 2]) for (const dv of [-2, 2]) g.cyl(tx + du, 0, tz + dv, 0.22, 10, '#b9b6ae', 6); g.cyl(tx, 10, tz, 3.6, 0.3, '#b9b6ae', 14).cyl(tx, 10.3, tz, 3.3, 3.0, '#d6d2c8', 14).cyl(tx, 13.3, tz, 3.3, 0.7, '#b9b6ae', 14, 0.6); k.solid.push([tx, tz, 3, 12]);
      mb.polygon([W(-9, 14), W(9, 14), W(9, 26), W(-9, 26)], 0.06, C('#b86a4a')); for (const du of [-9.5, 9.5]) { const [px, pz] = W(du, 20); g.cyl(px, 0, pz, 0.06, 2.5, '#55504a', 6); } { const a = W(-9.5, 20), b = W(9.5, 20); k.rod([a[0], 2.4, a[1]], [b[0], 2.4, b[1]], '#f1f1ee', 0.03); k.rod([a[0], 1.6, a[1]], [b[0], 1.6, b[1]], '#f1f1ee', 0.03); box(0, 2.0, 20, 19, 0.8, 0.02, '#d8d8d4'); } }
    k.finish();
  }
}
