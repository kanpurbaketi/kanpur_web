import * as THREE from 'three';
import { walkAlong } from './city';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Jhakarkati Bus Station (the sixteenth of Kanpur's places built from references, 2026-12-28), the inter-state bus stand
 in the Jhakarkati part (kidwai_nagar_17). OpenStreetMap has its ground, a four-sided plot of about 2.5 hectares, with a
 lane crossing its far end; the arrangement on it is my own. The look of each thing is from frames of two visitors'
 videos (YouTube ids siPw2Q6bUTo, pUpPeWajN4s):

   the yard       a great open yard of worn brick paving and bare earth, puddles, a heap of rubble
   the buses      the state's buses in their two paints, saffron with white and a green stripe, and the older cream
                  and maroon, nosed in at the platforms and parked in rows
   the platforms  a long tin roof on steel lattice posts, a red board over each bay with its number and where its
                  buses go
   the terminal   the new white hall with a band of dark windows, a canopy, steel chairs, the enquiry window, the
                  station's name in red on the wall
   and            snack stalls under awnings, a yellow cabin, the diesel pump, a water tank on legs, high-mast lights,
                  the metro works' green boards along one side, the wall
*/

const AREA = 'kidwai_nagar_17';
interface Frame { ox: number; oz: number; ux: number; uz: number; vx: number; vz: number; pts: P2[] }
let FR: Frame | null = null;
const W = (f: Frame, u: number, v: number): P2 => [f.ox + f.ux * u + f.vx * v, f.oz + f.uz * u + f.vz * v];
const DEST = ['लखनऊ', 'प्रयागराज', 'बांदा · हमीरपुर', 'झाँसी · उरई', 'आगरा · इटावा', 'दिल्ली', 'फतेहपुर', 'उन्नाव · हरदोई', 'राठ · महोबा', 'वाराणसी'];

/** before the city is built: the plot cleared of the map's houses, a few trees along its sides */
export function prepareJhakarkati(map: MapData): void {
  FR = null;
  if (map.area !== AREA) return;
  const lot = map.landuse.find((l) => l.name === 'Jhakarkati Bus Stand' && l.pts.length === 4);
  if (!lot) return;
  const [a, , , d] = lot.pts, l = Math.hypot(a[0] - d[0], a[1] - d[1]), ux = (a[0] - d[0]) / l, uz = (a[1] - d[1]) / l;
  let vx = -uz, vz = ux;
  const cx = lot.pts.reduce((s, p) => s + p[0], 0) / 4, cz = lot.pts.reduce((s, p) => s + p[1], 0) / 4;
  if ((cx - d[0]) * vx + (cz - d[1]) * vz < 0) { vx = -vx; vz = -vz; }
  const f: Frame = { ox: d[0], oz: d[1], ux, uz, vx, vz, pts: lot.pts };
  FR = f;
  const inLot = (x: number, z: number): boolean => pointInPoly(x, z, f.pts);
  map.buildings = map.buildings.filter((b) => {           // the houses on the plot, and those before the hall's outer door
    const x = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, z = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
    const u = (x - f.ox) * ux + (z - f.oz) * uz, v = (x - f.ox) * vx + (z - f.oz) * vz;
    return !inLot(x, z) && !(u > 40 && u < 100 && v > -20 && v <= 0);
  });
  map.furniture = map.furniture.filter((q) => !inLot(q.p[0], q.p[1]));
  for (const [u, v] of [[-8, 30], [-22, 52], [-36, 76], [-50, 98], [150, 22], [134, 46], [118, 70], [104, 92], [8, 2.5], [130, 2.5], [150, 2.5]] as P2[]) {
    const [x, z] = W(f, u, v);
    if (inLot(x, z)) map.furniture.push({ t: 'tree', p: [x, z], src: 'jhakarkati' });
  }
}

export class Jhakarkati {
  readonly group: THREE.Group;
  private k = new ParkKit();
  private f: Frame;
  private sideMats: THREE.Material[][] = [];

  static make(map: MapData): Jhakarkati | null { return map.area === AREA && FR ? new Jhakarkati(FR) : null; }

  private constructor(f: Frame) {
    const k = this.k, g = k.geo, mb = k.mb;
    this.group = k.group; this.f = f;
    const ryU = -Math.atan2(f.uz, f.ux), ryV = -Math.atan2(f.vz, f.vx);
    const P = (u: number, v: number): P2 => W(f, u, v);
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = P(u, v); g.box(x, y, z, su, sy, sv, col, ryU); };
    const line = (w: P2[]): P2[] => w.map(([u, v]) => P(u, v));
    const inLot = (u: number, v: number, m = 0): boolean => v > m && v < 112 && u > -0.593 * v + m && u < 177 - 0.671 * v - m;
    /** a plane that faces along (du, dv) of the frame */
    const face = (u: number, y: number, v: number, w: number, h: number, mat: THREE.Material, du: number, dv: number): void => {
      const nx = f.ux * du + f.vx * dv, nz = f.uz * du + f.vz * dv, [x, z] = P(u, v), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    // ---- the yard: brick paving, earth where it has worn through, puddles, a heap of rubble
    mb.polygon(f.pts, 0.05, C('#9b6a57'));
    let sd = 97; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 46; i++) {
      const u = -60 + rnd() * 220, v = 28 + rnd() * 84;
      if (!inLot(u, v, 7)) continue;
      const [x, z] = P(u, v), r = 2.5 + rnd() * 5;
      mb.disc(x, z, r, 0.058, C(i % 3 ? '#a08a72' : '#8f7f6c'), 9);
      if (i % 5 === 0) mb.disc(x + 1, z + 0.6, r * 0.55, 0.066, C('#4f5a5e'), 9);
    }
    for (let i = 0; i < 22; i++) { const [x, z] = P(122 + rnd() * 9 - i * 0.2, 34 + rnd() * 7); g.box(x, 0.2 + rnd() * 0.5, z, 0.6 + rnd() * 1.4, 0.4 + rnd() * 0.5, 0.5 + rnd() * 1.1, i % 3 ? '#a9a59c' : '#a8644e', rnd() * 3); }
    { const [x, z] = P(126, 37); k.solid.push([x, z, 4.5, 1.2]); }
    // ---- the terminal hall along the plot's first side
    {
      const u0 = 28, u1 = 112, v0 = 3, v1 = 17, H = 8.2, um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
      box(um, H / 2, vm, u1 - u0, H, v1 - v0, '#eeece6');
      box(um, H + 0.25, vm, u1 - u0 + 1.2, 0.5, v1 - v0 + 1.2, '#c9cdd2');
      box(um, 0.3, vm, u1 - u0 + 0.3, 0.6, v1 - v0 + 0.3, '#8d9399');
      for (const [vv, dv] of [[v1 + 0.02, 1], [v0 - 0.02, -1]] as [number, number][]) {
        box(um, 5.6, vv, u1 - u0 - 6, 1.5, 0.08, '#27343d');           // the upper band of windows
        for (let u = u0 + 6; u < u1 - 5; u += 9) if (Math.abs(u - um) > 7) box(u, 2.3, vv, 5.6, 1.7, 0.08, '#2c3a44');
        box(um, 2.0, vv, 9, 3.4, 0.1, '#3a5360');                      // the glass way in
        for (const s of [-1, 0, 1]) box(um + s * 3, 2.0, vv + dv * 0.04, 0.1, 3.4, 0.08, '#c9cdd2');
      }
      // the canopy over the yard side, steel chairs under it
      box(um, 4.3, v1 + 3.2, u1 - u0, 0.22, 6.4, '#d4d8dc');
      box(um, 4.0, v1 + 6.3, u1 - u0, 0.6, 0.12, '#3a8fc8');
      for (let u = u0 + 3; u <= u1 - 3 + 0.1; u += 9) { const [x, z] = P(u, v1 + 6); g.cyl(x, 0, z, 0.14, 4.2, '#c9cdd2', 8); k.solid.push([x, z, 0.2, 4.2]); }
      mb.polygon(line([[u0 - 2, v1], [u1 + 2, v1], [u1 + 2, v1 + 7.5], [u0 - 2, v1 + 7.5]]), 0.12, C('#c9c5ba'));
      for (let u = u0 + 7; u < u1 - 6; u += 9) if (Math.abs(u - um) > 8) {
        box(u, 0.46, v1 + 1.3, 2.6, 0.06, 0.5, '#b9bfc4'); box(u, 0.78, v1 + 1.06, 2.6, 0.4, 0.05, '#b9bfc4');
        for (const s of [-1.1, 1.1]) box(u + s, 0.23, v1 + 1.3, 0.06, 0.46, 0.5, '#6f7479');
      }
      // the name in red, on both long walls
      const name = banner(2048, 256, '#eeece6', '#eeece6', [{ text: 'झकरकटी बस स्टेशन  ·  JHAKARKATI BUS STATION', size: 108, color: '#c2262d', y: 160 }]);
      face(um, 7.1, v1 + 0.09, 44, 1.5, bannerMat(name, NIGHT ? 0.45 : 0.04), 0, 1);
      face(um, 7.1, v0 - 0.09, 44, 1.5, bannerMat(name, NIGHT ? 0.45 : 0.04), 0, -1);
      // the enquiry window
      const enq = banner(512, 96, '#2a2f7a', '#ffffff', [{ text: 'पूछताछ · ENQUIRY', size: 56, color: '#ffffff', y: 68 }]);
      face(u0 + 10.5, 3.5, v1 + 0.12, 3.6, 0.7, bannerMat(enq, NIGHT ? 0.4 : 0.04), 0, 1);
      const fares = banner(1024, 512, '#f4f2ec', '#b0261e', [{ text: 'किराया सूची · बस समय', size: 64, color: '#b0261e', y: 80 }, ...DEST.slice(0, 6).map((t, i) => ({ text: `${t}   —   हर ${[20, 30, 45, 60, 40, 90][i]} मिनट`, size: 44, color: '#22262a', y: 160 + i * 58 }))]);
      face(u1 - 10.5, 2.4, v1 + 0.12, 4.4, 2.2, bannerMat(fares, NIGHT ? 0.3 : 0.04), 0, 1);
      k.rings.push({ ring: line([[u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0]]), h: H, thin: false });
      if (NIGHT) for (let u = u0 + 6; u < u1; u += 12) { const [x, z] = P(u, v1 + 3.2); k.bulbs.add(x, 4.1, z, '#f4f6ff', -1, 8); }
    }
    // ---- the platforms: a tin roof on lattice posts, a red board over each bay, the buses nosed in
    {
      const u0 = 22, v0 = 31, v1 = 37, H = 4.6, n = DEST.length, step = 8.4;
      mb.polygon(line([[u0 - 2, v0 - 1], [u0 + n * step + 2, v0 - 1], [u0 + n * step + 2, v1 + 0.6], [u0 - 2, v1 + 0.6]]), 0.2, C('#b9b5ab'));
      for (let i = 0; i <= n; i++) for (const v of [v0, v1]) {
        const u = u0 + i * step, [x, z] = P(u, v);
        for (const [a, b] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) g.cyl(x + a, 0.2, z + b, 0.025, H - 0.2 + (v === v0 ? 0.9 : 0), '#aeb4b9', 4);
        for (let y = 0.6; y < H; y += 0.7) g.box(x, y, z, 0.36, 0.03, 0.36, '#aeb4b9', ryU);
        k.solid.push([x, z, 0.3, H]);
      }
      { const [x, z] = P(u0 + (n * step) / 2, (v0 + v1) / 2); g.add(new THREE.BoxGeometry(n * step + 2.4, 0.07, v1 - v0 + 3.2), '#b3b0a6', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ryU, 0)).multiply(new THREE.Matrix4().makeRotationX(0.145)).setPosition(x, H + 0.5, z)); }
      for (let i = 0; i < n; i++) {
        const u = u0 + (i + 0.5) * step;
        const no = banner(512, 150, '#c2262d', '#ffffff', [{ text: `प्लेटफार्म नं. - ${i + 1}`, size: 70, color: '#ffffff', y: 100 }]);
        const to = banner(512, 120, '#c2262d', '#ffffff', [{ text: DEST[i], size: 62, color: '#ffffff', y: 82 }]);
        for (const dv of [1, -1]) { face(u, H - 0.5, v1 + 0.3 + dv * 0.02, 3.2, 0.9, bannerMat(no, NIGHT ? 0.35 : 0.04), 0, dv); face(u, H - 1.5, v1 + 0.3 + dv * 0.02, 2.8, 0.66, bannerMat(to, NIGHT ? 0.35 : 0.04), 0, dv); }
        if (i !== 3 && i !== 7) this.bus(u, v1 + 8.2, 'v', i % 3 === 1 ? 1 : 0, -1);
        if (NIGHT && i % 2 === 0) { const [x, z] = P(u, (v0 + v1) / 2); k.bulbs.add(x, H - 0.3, z, '#fff0cc', -1, 7); }
      }
      for (let u = u0 + 4; u < u0 + n * step; u += 16.8) { const [x, z] = P(u, v0 + 1.2); k.bench(x, z, ryV + Math.PI / 2); }
    }
    // ---- the buses parked in rows out in the yard, two driving lanes left clear
    for (let i = 0; i < 9; i++) { const u = 0 + i * 4.3; if (inLot(u - 2, 78, 4)) this.bus(u, 72 + (i % 2) * 0.8, 'v', i % 4 === 2 ? 1 : 0, 1); }
    for (let i = 0; i < 7; i++) { const u = 52 + i * 4.3; this.bus(u, 99, 'v', i % 3 === 0 ? 1 : 0, -1); }
    for (let i = 0; i < 10; i++) this.bus(-42 + i * 4.3, 124 + (i % 2) * 0.6, 'v', i % 3 === 1 ? 1 : 0, 1);
    this.bus(-18, 50, 'u', 1, 1); this.bus(66, 62, 'u', 0, -1); this.bus(96, 76, 'u', 0, 1);
    // ---- the stalls along the left side, the yellow cabin, the pump, the tank
    const names = ['गुप्ता टी स्टॉल', 'बाबा नमकीन', 'श्री पान भंडार', 'राजू फल जूस', 'कमल जनरल स्टोर'];
    names.forEach((nm, i) => {
      const v = 30 + i * 9, u = -0.593 * v + 5.5;
      const [x, z] = P(u, v), a = Math.atan2(135, -80), ry = ryU - (a - Math.PI / 2) + Math.PI / 2;
      g.box(x, 1.3, z, 3.4, 2.6, 2.6, ['#d9c9a0', '#c9d6c2', '#e2c4b0', '#cfd2dc', '#e6dcae'][i], ry).box(x, 2.7, z, 3.8, 0.12, 3.0, '#8a8f94', ry);
      const [ax, az] = P(u + 2.2, v + 1.3);
      g.add(new THREE.BoxGeometry(3.6, 0.05, 1.9), ['#c2262d', '#2a62b8', '#2f9a4e', '#e8862a', '#c2262d'][i], new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, 0)).multiply(new THREE.Matrix4().makeRotationZ(-0.3)).setPosition(ax, 2.35, az));
      for (let j = 0; j < 5; j++) { const [sx, sz] = P(u + 1.75, v + 1.0 - 0.5 + j * 0.3); g.box(sx, 1.05 + (j % 2) * 0.3, sz, 0.2, 0.3, 0.2, ['#e8c41c', '#d9432f', '#2a62b8', '#2f9a4e', '#e8862a'][j], ry); }
      const tex = banner(512, 110, ['#f2c41c', '#ffffff', '#f6e7b0', '#ffffff', '#f2c41c'][i], '#b0261e', [{ text: nm, size: 62, color: '#b0261e', y: 78 }]);
      const nlen = Math.hypot(135, -80), du = 135 / nlen, dv = 80 / nlen;
      face(u + du * 1.36, 2.3, v + dv * 1.36, 3.2, 0.55, bannerMat(tex, NIGHT ? 0.3 : 0.04), du, dv);
      k.solid.push([x, z, 2.0, 2.6]);
      if (NIGHT) k.bulbs.add(ax, 2.1, az, '#ffe2a8', -1, 5);
    });
    { const [x, z] = P(128, 21); g.box(x, 1.4, z, 3, 2.8, 3, '#e8b81c', ryU).box(x, 2.95, z, 3.4, 0.14, 3.4, '#b98f12', ryU).box(x + f.vx * 1.52, 1.6, z + f.vz * 1.52, 1.4, 1.0, 0.05, '#27343d', ryU); k.solid.push([x, z, 1.9, 2.8]); }
    {                                                        // the diesel pump under its own roof
      const u = 146, v = 12, [x, z] = P(u, v);
      box(u, 4.4, v, 9, 0.3, 6, '#e6e3da'); box(u, 4.2, v + 3, 9, 0.5, 0.1, '#c2262d');
      for (const [a, b] of [[-3.6, -2.4], [3.6, -2.4], [-3.6, 2.4], [3.6, 2.4]]) { const [px, pz] = P(u + a, v + b); g.cyl(px, 0, pz, 0.12, 4.3, '#c9cdd2', 6); }
      g.box(x, 0.12, z, 3.4, 0.24, 1.4, '#a9a59c', ryU).box(x - f.ux * 0.8, 1.0, z - f.uz * 0.8, 0.8, 1.6, 0.55, '#d9432f', ryU).box(x + f.ux * 0.8, 1.0, z + f.uz * 0.8, 0.8, 1.6, 0.55, '#2f9a4e', ryU);
      k.solid.push([x, z, 1.6, 1.8]);
    }
    {                                                        // a water tank on legs
      const [x, z] = P(12, 8);
      for (const [a, b] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) g.cyl(x + a, 0, z + b, 0.14, 7.5, '#b8b3a6', 5);
      g.cyl(x, 7.5, z, 2.5, 2.6, '#cfcabd', 14).cyl(x, 10.1, z, 2.6, 0.2, '#b8b3a6', 14);
      k.solid.push([x, z, 2, 10]);
    }
    // ---- the high-mast lights
    for (const [u, v] of [[10, 56], [84, 56], [40, 104], [108, 28]] as P2[]) {
      const [x, z] = P(u, v);
      g.cyl(x, 0, z, 0.26, 1.2, '#8d9399', 8).cyl(x, 1.2, z, 0.18, 20.8, '#9aa0a6', 8, 0.1).cyl(x, 21.6, z, 1.1, 0.14, '#6f7479', 10);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.box(x + Math.cos(a) * 1.05, 21.45, z + Math.sin(a) * 1.05, 0.5, 0.2, 0.3, NIGHT ? '#fff6dc' : '#e9e6da', -a); }
      if (NIGHT) k.bulbs.add(x, 21.2, z, '#fff2d0', -1, 30);
      k.solid.push([x, z, 0.3, 21]);
    }
    // ---- the sides: the metro works' green boards along the right, a wall along the left and beside the hall
    {
      const run = line([[172, 7], [102, 111]]);
      const tex = banner(1024, 256, '#1f8a4c', '#f2c41c', [{ text: 'KANPUR METRO PROJECT', size: 92, color: '#ffffff', y: 110 }, { text: 'कार्य प्रगति पर है · असुविधा के लिए खेद है', size: 48, color: '#f6e27a', y: 200 }]);
      const L = Math.hypot(70, 104), du = -104 / L, dv = -70 / L;
      mb.slab(run, 0.08, 0, 2.2, C('#1f8a4c'));
      walkAlong(run, 2.4, (x, z) => { g.cyl(x, 0, z, 0.04, 2.3, '#5a5f66', 4); }, 0.1);
      for (let t = 0.1; t < 0.95; t += 0.2) face(172 - 70 * t + du * 0.06, 1.2, 7 + 104 * t + dv * 0.06, 7.5, 1.9, bannerMat(tex, 0.04), du, dv);
      k.rings.push({ ring: run, h: 2.2, thin: true });
      k.wall(line([[-3, 5], [-66, 111]]), '#d9d2bf');
      k.wall(line([[2, 0.6], [26, 0.6]]), '#d9d2bf');
      k.wall(line([[114, 0.6], [174, 0.6]]), '#d9d2bf');
    }
    k.finish();
  }

  /** the two paints, drawn once: the body's long side, its front, its back */
  private paint(kind: number): THREE.Material[] {
    if (this.sideMats[kind]) return this.sideMats[kind];
    const draw = (w: number, h: number, fn: (x: CanvasRenderingContext2D) => void): THREE.MeshStandardMaterial => {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; fn(x);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.1 });
    };
    const base = kind ? '#e9e2cc' : '#f0f0ec', main = kind ? '#8f2030' : '#e8791c';
    const side = (door: boolean): THREE.MeshStandardMaterial => draw(1024, 256, (x) => {
      x.fillStyle = base; x.fillRect(0, 0, 1024, 256);
      x.fillStyle = main; x.fillRect(0, 150, 1024, 106);
      if (kind) { x.fillRect(0, 0, 1024, 26); x.fillStyle = '#2f8a4a'; x.fillRect(0, 150, 1024, 10); }
      else { x.fillStyle = main; x.beginPath(); x.moveTo(0, 0); x.lineTo(300, 0); x.lineTo(380, 256); x.lineTo(0, 256); x.fill(); x.strokeStyle = '#2f9a4e'; x.lineWidth = 16; x.beginPath(); x.moveTo(318, 0); x.quadraticCurveTo(420, 130, 404, 256); x.stroke(); x.strokeStyle = '#ffffff'; x.lineWidth = 8; x.beginPath(); x.moveTo(300, 0); x.quadraticCurveTo(402, 130, 386, 256); x.stroke(); }
      x.fillStyle = '#1e262c';
      for (let i = 0; i < 9; i++) x.fillRect(96 + i * 100, 40, 88, 82);
      if (door) { x.fillStyle = '#2a343b'; x.fillRect(20, 44, 58, 190); }   // the door, on the bus's left side only, by its front
      x.fillStyle = kind ? '#f6f0dc' : '#2a2f33'; x.font = 'bold 30px sans-serif'; x.fillText('उत्तर प्रदेश परिवहन', 470, 196);
      x.fillStyle = '#17191b'; for (const wx of [170, 800]) { x.beginPath(); x.arc(wx, 256, 50, 0, 7); x.fill(); }
    });
    const end = (front: boolean): THREE.MeshStandardMaterial => draw(256, 320, (x) => {
      x.fillStyle = main; x.fillRect(0, 0, 256, 320);
      x.fillStyle = base; x.fillRect(0, 0, 256, 46);
      x.fillStyle = '#1e262c'; x.fillRect(14, 54, 228, front ? 116 : 80);
      if (front) { x.fillStyle = '#f2c41c'; x.fillRect(40, 8, 176, 32); x.fillStyle = '#b0261e'; x.font = 'bold 24px sans-serif'; x.fillText('कानपुर', 92, 33); x.fillStyle = '#2a2f33'; x.fillRect(60, 196, 136, 56); }
      x.fillStyle = '#2f9a4e'; x.fillRect(0, 262, 256, 8); x.fillStyle = '#ffffff'; x.fillRect(0, 272, 256, 6);
      x.fillStyle = front ? '#fff6d0' : '#d9432f'; x.fillRect(16, 282, 40, 22); x.fillRect(200, 282, 40, 22);
    });
    const roof = new THREE.MeshStandardMaterial({ color: base, roughness: 0.7 }), under = new THREE.MeshStandardMaterial({ color: '#2a2c2e' });
    return (this.sideMats[kind] = [end(true), end(false), roof, under, side(false), side(true)]);
  }

  /** a bus at (u, v), lying along the frame's u or v, its front toward dir */
  private bus(u: number, v: number, along: 'u' | 'v', kind: number, dir: 1 | -1): void {
    const f = this.f, k = this.k, [x, z] = W(f, u, v), L = 11.2, Wd = 2.5, H = 2.9;
    const ax = (along === 'u' ? f.ux : f.vx) * dir, az = (along === 'u' ? f.uz : f.vz) * dir, ry = -Math.atan2(az, ax);
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, H, Wd), this.paint(kind));
    m.position.set(x, 0.55 + H / 2, z); m.rotation.y = ry; m.castShadow = true;
    this.group.add(m);
    const px = -az, pz = ax;
    for (const a of [-3.4, 3.6]) for (const s of [-1, 1]) k.geo.add(new THREE.CylinderGeometry(0.5, 0.5, 0.32, 10), '#17191b', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, 0)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition(x + ax * a + px * s * 1.1, 0.5, z + az * a + pz * s * 1.1));
    const c = (a: number, s: number): P2 => [x + ax * a + px * s, z + az * a + pz * s];
    k.rings.push({ ring: [c(-L / 2, -Wd / 2), c(L / 2, -Wd / 2), c(L / 2, Wd / 2), c(-L / 2, Wd / 2), c(-L / 2, -Wd / 2)], h: 3.4, thin: false });
  }
}
