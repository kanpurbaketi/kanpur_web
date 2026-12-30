import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Central Park, Shastri Nagar (the sixty-first of Kanpur's places built from references, 2026-12-30), the big
 open ground of that colony where the Ramlila is played and the Dussehra fair is held. OpenStreetMap has the
 ground's outline, about four hectares with the main road along its south side, and inside it only a dozen
 generic footprints, which are taken out; the gate's place on the south side and everything on the ground are
 my own arrangement. The look is from frames of three visitors' videos of the fair (YouTube ids QIqKnYn5K58,
 M_0RXR2cNCY, DH4H66lgFjQ), and the ground is built as it stands in the fair's days:

   the ground     bare trodden earth with a round of dry grass, an orange wall round it, trees along the wall
   the gate       two red-orange pillars with a banner across, loudspeakers on a pole
   the Ramlila    the tall effigy of Ravan in silver and orange with his row of heads, a sword and a shield,
                  propped with bamboo in a chalk ring; a red stage under a canopy
   the fair       a children's train on a loop of track, a small hand-turned wheel of four seats, a round
                  ride under a canopy, a row of stalls and carts under coloured sheets, a flower seller,
                  poles strung with lamps, football goals on the far half
*/

const AREA = 'armapur_16';
let RING: P2[] = [], O: P2 = [0, 0], U: P2 = [1, 0], N: P2 = [0, -1];
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const GW = 5.5;

/** before the city is built: the ground kept bare (no scattered trees, no generic houses), trees planted along the wall */
export function prepareCentralPark(map: MapData): void {
  RING = [];
  if (map.area !== AREA) return;
  const park = map.parks.find((p) => (p.name ?? '') === 'Central Park' && p.pts.length > 8);
  if (!park) return;
  park.kind = 'woods';
  const cx = park.pts.reduce((s, p) => s + p[0], 0) / park.pts.length, cz = park.pts.reduce((s, p) => s + p[1], 0) / park.pts.length;
  const sc = (f: number): P2[] => park.pts.map((p) => [cx + (p[0] - cx) * f, cz + (p[1] - cz) * f] as P2);
  RING = sc(0.96);
  const a = RING[6], b = RING[7], el = Math.hypot(b[0] - a[0], b[1] - a[1]);
  U = [(b[0] - a[0]) / el, (b[1] - a[1]) / el]; N = [U[1], -U[0]]; O = [(a[0] + b[0]) / 2 + U[0] * 8, (a[1] + b[1]) / 2 + U[1] * 8];        // the gate 8 m east of the side's middle, clear of a street lamp
  const zone = sc(0.985);
  map.buildings = map.buildings.filter((q) => !q.pts.some((p) => pointInPoly(p[0], p[1], zone)));
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], zone));
  const tr = sc(0.9); let acc = 0;
  for (let i = 0; i < tr.length; i++) { const p = tr[i], q = tr[(i + 1) % tr.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); let d = 12 - acc; for (; d < l; d += 24) { const x = p[0] + ((q[0] - p[0]) * d) / l, z = p[1] + ((q[1] - p[1]) * d) / l; if (Math.hypot(x - O[0], z - O[1]) > 22) map.furniture.push({ t: 'tree', p: [x, z], src: 'central_park' }); } acc = (acc + l) % 24; }
  clearQuad(W(-120, 4), W(80, 4), W(-120, 120), 8); clearQuad(W(-90, 120), W(10, 120), W(-90, 200), 8);
}

export class CentralPark {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): CentralPark | null { return map.area === AREA && RING.length ? new CentralPark() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), ORANGE = '#e07a2a', RED = '#c2261e', SILVER = '#c9ccd0', WOOD = '#9a8a6a';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const IN: P2 = [N[0], N[1]], OUT: P2 = [-N[0], -N[1]], UP: P2 = [U[0], U[1]];
    const post = (u: number, v: number, h: number, col = WOOD, r = 0.05): void => { const [x, z] = W(u, v); g.cyl(x, 0, z, r, h, col, 6); };
    // ---- the ground: trodden earth, a round of dry grass, chalk lines
    { mb.polygon(RING, 0.04, C('#c7a56c')); const [x, z] = W(-45, 120); mb.disc(x, z, 46, 0.05, C('#b5ab68'), 40); const [x2, z2] = W(-20, 50); mb.disc(x2, z2, 26, 0.048, C('#bfa867'), 30); }
    // ---- the orange wall round the ground, the gap for the gate
    { const run = (a: P2, b: P2): void => { mb.slab([a, b], 0.3, 0, 1.9, C(ORANGE)); mb.slab([a, b], 0.38, 1.9, 2.0, C('#f4e3c2')); k.rings.push({ ring: [a, b], h: 2, thin: true }); };
      for (let i = 0; i < RING.length; i++) { const a = RING[i], b = RING[(i + 1) % RING.length]; if (i === 6) { run(a, W(-GW, 0)); run(W(GW, 0), b); } else run(a, b); } }
    // ---- the gate: two red-orange pillars, the banner across, loudspeakers
    { for (const s of [-1, 1]) { box(s * GW, 3.6, 0, 1.2, 7.2, 1.2, '#d9532a'); box(s * GW, 7.3, 0, 1.5, 0.25, 1.5, '#f2c22a'); const [x, z] = W(s * GW, 0); k.solid.push([x, z, 0.9, 7]);
        const pc = document.createElement('canvas'); pc.width = 128; pc.height = 640; const c = pc.getContext('2d')!; c.fillStyle = '#d9532a'; c.fillRect(0, 0, 128, 640); c.strokeStyle = '#f2c22a'; c.lineWidth = 6; c.strokeRect(10, 10, 108, 620); c.fillStyle = '#f6e27a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(64, 70 + i * 100, 26, 0, 7); c.fill(); c.fillStyle = i % 2 ? '#f6e27a' : '#ffffff'; }
        const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; plane(s * GW, 3.6, -0.62, 1.1, 6.6, pt, OUT, 0.08); plane(s * GW, 3.6, 0.62, 1.1, 6.6, pt, IN, 0.08); }
      const bt = banner(2048, 420, '#b3201a', '#f2d24a', [{ text: 'श्री रामलीला मैदान · सेन्ट्रल पार्क', size: 150, color: '#f6e27a', y: 170 }, { text: 'CENTRAL PARK · SHASTRI NAGAR · KANPUR', size: 70, color: '#ffffff', y: 320 }]);
      box(0, 6.5, 0, GW * 2 + 1.2, 0.2, 0.3, '#8a1f1a'); plane(0, 6.5, -0.2, GW * 2 - 0.2, 2.2, bt, OUT, 0.1); plane(0, 6.5, 0.2, GW * 2 - 0.2, 2.2, bt, IN, 0.1);
      post(9.5, 1.5, 7.5, '#6a6a6e', 0.07); for (const s of [-1, 1]) { const [x, z] = W(9.5 + s * 0.45, 1.5); g.cyl(x, 7.0, z, 0.32, 0.5, '#8a8f98', 10, 0.1); }
      mb.polygon([W(-GW, -6), W(GW, -6), W(GW, 3), W(-GW, 3)], 0.06, C('#9a958a')); if (NIGHT) { const [x, z] = W(0, 1); k.bulbs.add(x, 5, z, '#ffd9a0', -1, 14); } }
    // ---- Ravan: silver and orange, the row of heads, sword and shield, bamboo props, the chalk ring
    { const ru = -35, rv = 95, [x, z] = W(ru, rv); mb.disc(x, z, 9.5, 0.055, C('#efe9da'), 40); mb.disc(x, z, 9.2, 0.06, C('#c7a56c'), 40);
      for (const s of [-1, 1]) { const [lx, lz] = W(ru + s * 0.9, rv); g.cyl(lx, 0.5, lz, 0.55, 6.0, SILVER, 10, 0.7); g.sphere(lx, 0.45, lz, 0.75, '#3a3ab0', 1, 0.6, 1.3); }
      g.cyl(x, 6.4, z, 1.7, 0.6, RED, 12); g.cyl(x, 7.0, z, 1.5, 4.6, SILVER, 12, 2.0); g.cyl(x, 11.6, z, 2.0, 0.5, ORANGE, 12, 1.2); g.cyl(x, 12.1, z, 0.5, 0.7, '#e9b78c', 8); g.sphere(x, 13.6, z, 1.0, '#f1e3d0', 1, 1.2, 1); g.cyl(x, 14.6, z, 0.95, 0.5, '#d9a92e', 10, 0.7); g.cyl(x, 15.1, z, 0.7, 1.3, RED, 10, 0.1);
      for (let i = 1; i <= 4; i++) for (const s of [-1, 1]) { const [hx, hz] = W(ru + s * (0.75 + i * 0.86), rv); g.sphere(hx, 13.45, hz, 0.42, '#f1e3d0', 1, 1.15, 1); g.cyl(hx, 13.85, hz, 0.34, 0.4, RED, 8, 0.08); }
      { const [fx, fz] = W(ru, rv - 0.95); g.box(fx, 13.35, fz, 0.9, 0.16, 0.06, '#1c1c1e', ry); g.box(fx, 13.85, fz, 0.9, 0.12, 0.06, '#1c1c1e', ry); }
      for (const s of [-1, 1]) { const a = W(ru + s * 1.6, rv), b = W(ru + s * 6.2, rv); k.rod([a[0], 11.2, a[1]], [b[0], 11.0, b[1]], ORANGE, 0.5); }
      { const [sx, sz] = W(ru - 6.4, rv); g.box(sx, 12.3, sz, 0.5, 3.4, 0.08, '#e8eaee', ry); g.box(sx, 10.75, sz, 1.1, 0.14, 0.14, '#d9a92e', ry); const d = new THREE.Mesh(new THREE.CircleGeometry(1.25, 20), new THREE.MeshLambertMaterial({ color: RED, side: THREE.DoubleSide })), [dx, dz] = W(ru + 6.4, rv - 0.3); d.position.set(dx, 11, dz); d.rotation.y = Math.atan2(OUT[0], OUT[1]); this.group.add(d); const d2 = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), new THREE.MeshLambertMaterial({ color: '#f4f1e8', side: THREE.DoubleSide })), [ex, ez] = W(ru + 6.4, rv - 0.36); d2.position.set(ex, 11, ez); d2.rotation.y = d.rotation.y; this.group.add(d2); }
      for (const [du, dv] of [[-5, 4], [5, 4], [-4.5, -4.5], [4.5, -4.5]] as P2[]) { const a = W(ru + du, rv + dv), b = W(ru + du * 0.2, rv + dv * 0.2); k.rod([a[0], 0, a[1]], [b[0], 9.5, b[1]], WOOD, 0.06); }
      k.solid.push([x, z, 1.8, 14]); if (NIGHT) k.bulbs.add(x, 9, z + 3, '#ffe2b0', -1, 22); }
    // ---- the red stage under its canopy
    { const su = -104, sv = 62; box(su, 0.6, sv, 8, 1.2, 15, '#8a5a3a'); box(su + 4.05, 0.6, sv, 0.1, 1.2, 15, RED); for (const dv of [-7.3, 7.3]) for (const du of [-3.8, 3.8]) { post(su + du, sv + dv, 6.2, '#a3322a', 0.1); } box(su, 6.3, sv, 8.4, 0.2, 15.4, RED); box(su + 4.1, 5.7, sv, 0.08, 1.1, 15.4, '#f2c22a');
      plane(su - 3.7, 3.7, sv, 14.6, 5, banner(1460, 500, '#7a1f6a', '#f2d24a', [{ text: 'श्री रामलीला', size: 190, color: '#f6e27a', y: 230 }, { text: 'शास्त्री नगर · कानपुर', size: 90, color: '#ffffff', y: 390 }]), UP, 0.1);
      for (let i = 0; i < 3; i++) box(su + 4.4 + i * 0.4, 0.45 - i * 0.15, sv, 0.4, 0.9 - i * 0.3, 4, '#8a5a3a'); const [x, z] = W(su, sv); k.rings.push({ ring: [W(su - 4, sv - 7.5), W(su + 4, sv - 7.5), W(su + 4, sv + 7.5), W(su - 4, sv + 7.5), W(su - 4, sv - 7.5)], h: 1.2, thin: true }); if (NIGHT) k.bulbs.add(x, 5, z, '#ffd0e0', -1, 16); }
    // ---- the fair: the children's train on its loop of track
    { const tu = 50, tv = 32, ra = 15, rb = 8.5; const loop: P2[] = []; for (let i = 0; i <= 40; i++) { const an = (i / 40) * Math.PI * 2; loop.push(W(tu + Math.cos(an) * ra, tv + Math.sin(an) * rb)); } mb.ribbon(loop, 1.1, 0.07, C('#6b5a4a')); for (const d of [-0.4, 0.4]) { const rl: P2[] = []; for (let i = 0; i <= 40; i++) { const an = (i / 40) * Math.PI * 2; rl.push(W(tu + Math.cos(an) * (ra + d), tv + Math.sin(an) * (rb + d))); } mb.ribbon(rl, 0.08, 0.1, C('#7a3a2a')); }
      for (let i = 0; i < 4; i++) { const an = 4.2 + i * 0.21, cu = tu + Math.cos(an) * ra, cv = tv + Math.sin(an) * rb, [x, z] = W(cu, cv), yaw = ry - Math.atan2(Math.cos(an) * rb, -Math.sin(an) * ra);
        if (i === 0) { g.box(x, 0.75, z, 2.3, 1.1, 1.2, '#2e9d5f', yaw); g.box(x, 1.55, z, 1.2, 0.6, 1.1, '#f2c22a', yaw); g.cyl(x, 1.3, z, 0.18, 0.9, RED, 8); g.sphere(x, 0.35, z, 0.36, '#1c1c1e', 1, 1, 1); }
        else { const col = ['#f2c22a', '#2f7fc4', '#d6287a'][i - 1]; g.box(x, 0.65, z, 2.4, 0.8, 1.2, col, yaw); g.box(x, 2.0, z, 2.6, 0.1, 1.4, '#7a3fa0', yaw); for (const a of [-1.1, 1.1]) for (const b of [-0.55, 0.55]) g.cyl(x + Math.cos(-yaw) * a - Math.sin(-yaw) * b, 1.05, z + Math.sin(-yaw) * a + Math.cos(-yaw) * b, 0.03, 0.95, SILVER, 4); g.sphere(x, 0.3, z, 0.3, '#1c1c1e', 1, 1, 1); } }
      for (let i = 0; i < 5; i++) { box(tu - 6 + i * 0.75, 0.4, tv + 12.5, 0.55, 0.8, 0.55, '#c2261e'); } box(tu + 2, 0.4, tv + 12.5, 1.6, 0.8, 0.9, '#d9d9de'); }
    // ---- the hand-turned wheel of four seats, the round ride under its canopy
    { const wu = 22, wv = 50, [x, z] = W(wu, wv); for (const s of [-1, 1]) { const top = W(wu, wv + s * 1.1); for (const d of [-1.6, 1.6]) { const ft = W(wu + d, wv + s * 1.1); k.rod([ft[0], 0, ft[1]], [top[0], 3.4, top[1]], '#c2261e', 0.07); } } const a = W(wu, wv - 1.1), b = W(wu, wv + 1.1); k.rod([a[0], 3.4, a[1]], [b[0], 3.4, b[1]], '#55504a', 0.08);
      for (let i = 0; i < 4; i++) { const an = i * (Math.PI / 2) + 0.5, du = Math.cos(an) * 2.3, dy = Math.sin(an) * 2.3; for (const s of [-1, 1]) { const c0 = W(wu, wv + s * 0.8), c1 = W(wu + du, wv + s * 0.8); k.rod([c0[0], 3.4, c0[1]], [c1[0], 3.4 + dy, c1[1]], '#2f7fc4', 0.05); } const [sx, sz] = W(wu + du, wv); g.box(sx, 3.4 + dy - 0.55, sz, 1.0, 0.7, 1.4, ['#c2261e', '#f2c22a', '#2e9d5f', '#d6287a'][i], ry); }
      k.solid.push([x, z, 2.2, 5]);
      const cu = 44, cv = 62, [cx, cz] = W(cu, cv); g.cyl(cx, 0, cz, 4.6, 0.25, '#7a5a3a', 20); g.cyl(cx, 0, cz, 0.16, 4.4, SILVER, 8); g.cyl(cx, 3.9, cz, 5.0, 0.12, '#d6287a', 16); g.cyl(cx, 4.02, cz, 5.0, 1.3, '#f2c22a', 16, 0.2); for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2, px = cx + Math.cos(an) * 3.3, pz = cz + Math.sin(an) * 3.3; g.cyl(px, 0.25, pz, 0.03, 3.65, SILVER, 4); g.box(px, 0.85, pz, 1.7, 0.75, 0.9, ['#c2261e', '#2f7fc4', '#f2c22a', '#2e9d5f', '#d6287a', '#f4f1e8'][i], -an + Math.PI / 2); g.sphere(px, 1.35, pz, 0.32, '#bfe0f0', 1, 0.8, 1); }
      k.solid.push([cx, cz, 4.6, 4]); if (NIGHT) { k.bulbs.add(cx, 3.4, cz, '#ffb0e0', -1, 12); k.bulbs.add(x, 4, z, '#b0e0ff', -1, 10); } }
    // ---- the row of stalls and carts under coloured sheets, the flower seller
    { const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128; const c = sc.getContext('2d')!; c.fillStyle = '#7a5a3a'; c.fillRect(0, 0, 512, 128); const cols = ['#e2532a', '#f2c22a', '#d6287a', '#2e9d5f', '#f4f1e8', '#7a3fa0', '#2f7fc4']; for (let i = 0; i < 60; i++) { c.fillStyle = cols[(i * 3) % 7]; c.fillRect(6 + (i % 15) * 34, 6 + Math.floor(i / 15) * 31, 26, 24); }
      const goods = new THREE.CanvasTexture(sc); goods.colorSpace = THREE.SRGBColorSpace;
      for (let i = 0; i < 9; i++) { const u = -92 + i * 8.6, v = 14 + (i % 2) * 1.2, col = ['#2e9d5f', '#f2c22a', '#2f7fc4', '#c2261e', '#f4f1e8'][i % 5]; box(u, 0.45, v, 4, 0.9, 1.8, '#8a6a48'); const top = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.6), bannerMat(goods, NIGHT ? 0.5 : 0.1)), [x, z] = W(u, v); top.rotation.set(-Math.PI / 2, 0, ry); top.position.set(x, 0.92, z); this.group.add(top);
        for (const a of [-2.1, 2.1]) for (const b of [-1.3, 1.3]) post(u + a, v + b, 2.7); box(u, 2.72, v, 4.6, 0.06, 3, col); k.solid.push([x, z, 1.9, 2.4]); if (NIGHT && i % 2 === 0) k.bulbs.add(x, 2.3, z, '#ffd9a0', -1, 8); }
      for (let i = 0; i < 40; i++) { const u = 14 + (i % 8) * 0.75, v = 11 + Math.floor(i / 8) * 0.75, [x, z] = W(u, v); g.sphere(x, 0.3, z, 0.3, ['#d6281e', '#f2c22a', '#e2532a', '#d6287a', '#f4f1e8'][(i * 7) % 5], 1, 0.7, 1); g.cyl(x, 0, z, 0.2, 0.22, '#1c1c1e', 6); } box(17, 1.3, 16.6, 6.5, 2.6, 0.2, RED);
      for (const [u, v] of [[-8, 30], [6, 26], [30, 20]] as P2[]) { const [x, z] = W(u, v); g.box(x, 0.8, z, 1.8, 0.5, 1.1, '#3a6ab0', ry + u); for (const s of [-0.6, 0.6]) g.cyl(x + s, 0.05, z + 0.5, 0.36, 0.08, '#1c1c1e', 10); box(u, 1.9, v, 2, 0.05, 1.5, '#c2261e'); post(u - 0.9, v, 1.9, WOOD, 0.03); post(u + 0.9, v, 1.9, WOOD, 0.03); k.solid.push([x, z, 1.1, 1.6]); } }
    // ---- poles strung with lamps, football goals on the far half, parked motorcycles by the gate
    { const poles: P2[] = [[-60, 26], [-25, 30], [12, 36], [34, 46], [60, 50], [-80, 40], [-60, 80], [-5, 80]]; for (const [u, v] of poles) { post(u, v, 7, '#7a6a4a', 0.09); if (NIGHT) { const [x, z] = W(u, v); k.bulbs.add(x, 6.6, z, '#fff0c0', -1, 14); } else { const [x, z] = W(u, v); g.sphere(x, 6.8, z, 0.16, '#fff6d0', 1, 1, 1); } }
      for (let i = 0; i + 1 < 5; i++) { const a = W(...poles[i]), b = W(...poles[i + 1]); k.rod([a[0], 6.9, a[1]], [b[0], 6.9, b[1]], '#2a2a2c', 0.015); for (let s = 1; s < 8; s++) { const x = a[0] + ((b[0] - a[0]) * s) / 8, z = a[1] + ((b[1] - a[1]) * s) / 8; g.sphere(x, 6.75, z, 0.09, ['#ff5a4a', '#ffe24a', '#4ad0ff', '#6aff6a'][s % 4], 1, 1, 1); } }
      for (const [u, s] of [[-82, 1], [-14, -1]] as P2[]) { const v = 150; for (const dv of [-3.6, 3.6]) post(u, v + dv, 2.4, '#f4f1e8', 0.06); const a = W(u, v - 3.6), b = W(u, v + 3.6); k.rod([a[0], 2.4, a[1]], [b[0], 2.4, b[1]], '#f4f1e8', 0.06); void s; }
      for (let i = 0; i < 7; i++) { const u = -22 + i * 1.5; box(u, 0.55, 6, 0.35, 0.5, 1.5, ['#1c1c1e', '#8a1f1f', '#2a4a8a', '#5a5a5e'][i % 4]); box(u, 0.95, 5.8, 0.3, 0.14, 0.7, '#1c1c1e'); for (const dv of [-0.6, 0.6]) { const [x, z] = W(u, 6 + dv); g.sphere(x, 0.3, z, 0.3, '#151517', 0.35, 1, 1); } } }
    k.finish();
  }
}
