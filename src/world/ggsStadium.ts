import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { pointInPoly, type Building, type MapData, type P2 } from './types';

/*
 Guru Govind Singh Cricket Stadium (the fifty-sixth of Kanpur's places built from references, 2026-12-29), the
 cricket ground and academy in the Rawatpur part. OpenStreetMap has the ground's outline, a block of about
 130 by 135 m with a lane along each side, and nothing inside it but a few generic footprints, which are taken
 out; the gate's place on the east side and everything inside are my own arrangement. The look is from frames
 of three short videos of practice there (YouTube ids Gonvgmn5nwA, M7rkuize-Q0, FqsZwfNtaCc):

   the wall       old dark brick under a white band, blue sheet gates between white pillars, trees along it
   the field      rough bright grass, the mown round with its rope, the square and one pitch with stumps,
                  a white sight screen at each end
   the nets       three practice lanes on bare earth behind net walls on poles
   the rest       a low pavilion in white and blue with stepped seats under a tin roof, a score board,
                  four floodlight masts, covers, cones and benches
*/

const AREA = 'armapur_12';
const O: P2 = [-245.7, 256.8], U: P2 = [0.721, 0.693], N: P2 = [-0.693, 0.721];      // u along the pitch, v across it
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + N[0] * v, O[1] + U[1] * u + N[1] * v];
const FR = 42, PAV: [number, number, number, number] = [-20, 12, -56, -45], PH = 6.4;
export const GGS_STADIUM: Building[] = [];
let RING: P2[] = [], MASTS: P2[] = [];

/** before the city is built: the footprints inside the ground taken out, its own trees planted along the wall, the pavilion kept for collision */
export function prepareGgsStadium(map: MapData): void {
  GGS_STADIUM.length = 0; RING = []; MASTS = [];
  if (map.area !== AREA) return;
  const park = map.parks.find((p) => (p.name ?? '').startsWith('Guru Govind'));
  if (!park || park.pts.length < 4) return;
  park.kind = 'woods';
  const cx = park.pts.reduce((s, p) => s + p[0], 0) / park.pts.length, cz = park.pts.reduce((s, p) => s + p[1], 0) / park.pts.length;
  const sc = (f: number): P2[] => park.pts.map((p) => [cx + (p[0] - cx) * f, cz + (p[1] - cz) * f] as P2);
  RING = sc(0.9); MASTS = sc(0.8);
  const zone = sc(0.95);
  map.buildings = map.buildings.filter((b) => !b.pts.some((p) => pointInPoly(p[0], p[1], zone)));
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], zone));
  const tr = sc(0.845), gate: P2 = [(RING[1][0] + RING[2][0]) / 2, (RING[1][1] + RING[2][1]) / 2];
  for (let i = 0; i < tr.length; i++) { const a = tr[i], b = tr[(i + 1) % tr.length], n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9.5);
    for (let j = 1; j < n; j++) { const x = a[0] + ((b[0] - a[0]) * j) / n, z = a[1] + ((b[1] - a[1]) * j) / n, dx = x - O[0], dz = z - O[1], u = dx * U[0] + dz * U[1], v = dx * N[0] + dz * N[1];
      if (Math.hypot(x - gate[0], z - gate[1]) < 12 || (v > 42 && Math.abs(u) < 18) || (v < -42 && u > -25 && u < 33)) continue;
      map.furniture.push({ t: 'tree', p: [x, z], src: 'ggs_stadium' }); } }
  GGS_STADIUM.push({ pts: [W(PAV[0], PAV[2]), W(PAV[1], PAV[2]), W(PAV[1], PAV[3]), W(PAV[0], PAV[3])], h: PH, name: '', kind: 'yes' } as unknown as Building);
  clearQuad(RING[0], RING[1], RING[3], 7);
}

export class GgsStadium {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): GgsStadium | null { return map.area === AREA && RING.length ? new GgsStadium() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]), WHITE = '#f1efe8', BLUE = '#2f6fb5', BRICK = '#7d5546';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const face = (x: number, y: number, z: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const [x, z] = W(u, v); face(x, y, z, w, h, t, n, glow, cut); };
    const NP: P2 = [N[0], N[1]], UP: P2 = [U[0], U[1]];
    // ---- the wall: old dark brick under a white band, the blue sheet gates between white pillars on the east side
    const a1 = RING[1], a2 = RING[2], el = Math.hypot(a2[0] - a1[0], a2[1] - a1[1]), E: P2 = [(a2[0] - a1[0]) / el, (a2[1] - a1[1]) / el], G: P2 = [(a1[0] + a2[0]) / 2, (a1[1] + a2[1]) / 2];
    let OUT: P2 = [E[1], -E[0]]; if ((G[0] - O[0]) * OUT[0] + (G[1] - O[1]) * OUT[1] < 0) OUT = [-OUT[0], -OUT[1]];
    const at = (e: number, o: number): P2 => [G[0] + E[0] * e + OUT[0] * o, G[1] + E[1] * e + OUT[1] * o], rye = -Math.atan2(E[1], E[0]), GW = 3.6;
    const wall = (run: P2[]): void => { mb.slab(run, 0.34, 0, 2.3, C(BRICK)); mb.slab(run, 0.42, 2.3, 2.5, C('#e6e2d6')); k.rings.push({ ring: run, h: 2.5, thin: true }); };
    wall([RING[0], RING[1]]); wall([RING[1], at(-GW, 0)]); wall([at(GW, 0), RING[2]]); wall([RING[2], RING[3]]); wall([RING[3], RING[0]]);
    mb.polygon(RING, 0.04, C('#6f9a48'));
    mb.polygon([at(-GW, -6), at(GW, -6), at(GW, 7.5), at(-GW, 7.5)], 0.06, C('#a39c8e'));
    for (const s of [-1, 1]) { const [x, z] = at(s * GW, 0); g.box(x, 1.7, z, 0.75, 3.4, 0.75, WHITE, rye); g.box(x, 0.4, z, 0.8, 0.8, 0.8, BLUE, rye); g.box(x, 3.5, z, 0.95, 0.2, 0.95, BLUE, rye); k.solid.push([x, z, 0.6, 3.4]);
      const [lx, lz] = at(s * (GW - 0.3), -1.75); g.box(lx, 1.3, lz, 0.07, 2.4, 3.3, BLUE, rye); for (const o of [-0.4, -1.75, -3.1]) { const [bx, bz] = at(s * (GW - 0.36), o); g.box(bx, 1.3, bz, 0.06, 2.4, 0.1, '#e9eef2', rye); } }
    { const [x, z] = at(0, 0); g.box(x, 4.15, z, GW * 2 + 0.9, 1.1, 0.22, WHITE, rye);
      const t = banner(1536, 220, '#f6f4ee', BLUE, [{ text: 'गुरु गोविन्द सिंह क्रिकेट स्टेडियम', size: 92, color: '#1c3f7a', y: 92 }, { text: 'GURU GOVIND SINGH CRICKET STADIUM', size: 56, color: '#b3261e', y: 172 }]);
      const [ox, oz] = at(0, 0.13), [ix, iz] = at(0, -0.13); face(ox, 4.15, oz, GW * 2 + 0.7, 1.0, t, OUT, 0.08); face(ix, 4.15, iz, GW * 2 + 0.7, 1.0, t, [-OUT[0], -OUT[1]], 0.08);
      for (const e of [-6.5, 6.5]) { const [px, pz] = at(e, -4.5); k.lamp(px, pz, 4.6); } }
    // ---- the field: the mown round with its rope, the square, the pitch with stumps, a sight screen at each end
    { mb.disc(O[0], O[1], FR, 0.06, C('#5f9a3e'), 56); mb.disc(O[0], O[1], 11, 0.07, C('#72a84a'), 28); mb.polygon([W(-10, -1.5), W(10, -1.5), W(10, 1.5), W(-10, 1.5)], 0.085, C('#cbb98a'));
      for (const s of [-1, 1]) { box(s * 8.8, 0.095, 0, 0.06, 0.01, 2.6, '#ffffff'); for (const d of [-0.11, 0, 0.11]) { const [sx, sz] = W(s * 10, d); g.cyl(sx, 0.08, sz, 0.018, 0.7, '#e9dcae', 5); } }
      g.add(new THREE.TorusGeometry(FR - 0.6, 0.05, 4, 72), '#f4f1ea', new THREE.Matrix4().makeTranslation(O[0], 0.12, O[1]).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
      for (const s of [-1, 1]) { box(s * (FR + 3), 3.0, 0, 0.14, 4.8, 9, '#f6f6f2'); for (const v of [-4.3, 0, 4.3]) { const [px, pz] = W(s * (FR + 3.2), v); g.cyl(px, 0, pz, 0.06, 5.5, '#8f979c', 5); } const [sx, sz] = W(s * (FR + 3), 0); k.rings.push({ ring: [W(s * (FR + 3), -4.5), W(s * (FR + 3), 4.5)], h: 5, thin: true }); void sx; void sz; }
      for (const [u, v, c] of [[-22, 14, '#f2762a'], [-20, 16, '#f6d23a'], [-18, 18, '#f2762a'], [-16, 20, '#f6d23a'], [-14, 22, '#f2762a'], [24, -18, '#f6d23a'], [26, -16, '#f2762a']] as [number, number, string][]) { const [x, z] = W(u, v); g.cyl(x, 0.07, z, 0.12, 0.2, c, 8, 0.03); } }
    // ---- the nets: three practice lanes on bare earth behind net walls on poles
    { mb.polygon([W(-14, 44.4), W(14, 44.4), W(14, 58.4), W(-14, 58.4)], 0.07, C('#b5a283'));
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d')!; c.clearRect(0, 0, 128, 128); c.strokeStyle = '#4f7a60'; c.lineWidth = 5; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 128); c.moveTo(0, i * 32); c.lineTo(128, i * 32); c.stroke(); }
      const net = (w: number, h: number): THREE.Texture => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 1.2, h / 1.2); return t; };
      for (let i = 0; i < 4; i++) { const v = 45.4 + i * 4; plane(0, 1.75, v, 24, 3.5, net(24, 3.5), NP, 0.05, true); for (const u of [-12, -4, 4, 12]) { const [px, pz] = W(u, v); g.cyl(px, 0, pz, 0.05, 3.7, '#9a8a6c', 5); } k.rings.push({ ring: [W(-12, v), W(12, v)], h: 3.4, thin: true });
        if (i < 3) { mb.polygon([W(-10.5, v + 0.7), W(10.5, v + 0.7), W(10.5, v + 3.3), W(-10.5, v + 3.3)], 0.085, C('#c9b78c')); for (const d of [-0.11, 0, 0.11]) { const [sx, sz] = W(-9.4, v + 2 + d); g.cyl(sx, 0.08, sz, 0.018, 0.7, '#e9dcae', 5); } box(-8.2, 0.095, v + 2, 0.06, 0.01, 2.4, '#ffffff'); } }
      plane(-12, 1.75, 51.4, 12, 3.5, net(12, 3.5), UP, 0.05, true); k.rings.push({ ring: [W(-12, 45.4), W(-12, 57.4)], h: 3.4, thin: true });
      box(21, 0.22, 51, 6, 0.44, 3.2, '#2b5fae'); }
    // ---- the pavilion: low, white and blue, stepped seats under a tin roof, the score board beside it
    { const um = (PAV[0] + PAV[1]) / 2, pw = PAV[1] - PAV[0], vb = -52.5;
      box(um, PH / 2, vb, pw, PH, 7, WHITE); box(um, PH + 0.15, vb, pw + 0.5, 0.3, 7.5, BLUE);
      const fc = document.createElement('canvas'); fc.width = 2048; fc.height = 420; const c = fc.getContext('2d')!; c.fillStyle = WHITE; c.fillRect(0, 0, 2048, 420); c.fillStyle = BLUE; c.fillRect(0, 330, 2048, 90); c.fillRect(0, 0, 2048, 22);
      for (let i = 0; i < 12; i++) { const x = 50 + i * 166; c.fillStyle = '#33414b'; if (i === 3 || i === 8) c.fillRect(x, 150, 86, 270); else c.fillRect(x, 120, 110, 120); c.strokeStyle = '#dfe6ea'; c.lineWidth = 5; if (i !== 3 && i !== 8) { c.strokeRect(x, 120, 110, 120); c.beginPath(); c.moveTo(x + 55, 120); c.lineTo(x + 55, 240); c.stroke(); } }
      c.fillStyle = '#1c3f7a'; c.textAlign = 'center'; c.font = 'bold 54px sans-serif'; c.fillText('PAVILION', 1024, 86);
      const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8; plane(um, PH / 2, vb + 3.54, pw, PH, ft, NP, 0.07);
      for (let i = 0; i < 3; i++) box(um, 0.15 + (2 - i) * 0.15, -48.4 + i * 0.95, pw, 0.3 + (2 - i) * 0.3, 0.95, '#b9b4a8');
      box(um, 4.5, -47.3, pw + 0.6, 0.1, 4.2, '#8fa3b3'); for (let u = PAV[0] + 0.3; u <= PAV[1]; u += 6.28) { const [px, pz] = W(u, -45.4); g.cyl(px, 0, pz, 0.06, 4.5, '#6d7b86', 6); }
      for (const du of [-1.4, 1.4]) { const [px, pz] = W(24 + du, -50); g.cyl(px, 0, pz, 0.08, 2.2, '#55504a', 6); } box(24, 3.5, -50, 6, 3.0, 0.2, '#17181a');
      plane(24, 3.5, -49.88, 5.8, 2.8, banner(1024, 494, '#17181a', '#f4f1ea', [{ text: 'TOTAL   118 / 3', size: 116, color: '#f6d23a', y: 150 }, { text: 'OVERS   14.4', size: 96, color: '#ffffff', y: 290 }, { text: 'LAST WKT   87', size: 72, color: '#9fd0ff', y: 410 }]), NP, 0.08);
      k.solid.push([...W(24, -50), 3, 5] as [number, number, number, number]);
      for (const u of [-27, 34]) { const [x, z] = W(u, -47); k.bench(x, z, ry); } }
    // ---- four floodlight masts
    for (const [x, z] of MASTS) { const dx = O[0] - x, dz = O[1] - z, d = Math.hypot(dx, dz), rh = -Math.atan2(dx / d, -dz / d);
      g.cyl(x, 0, z, 0.3, 24, '#9aa3a8', 8, 0.16); g.box(x, 24.6, z, 3.4, 2.0, 0.3, '#5d666c', rh); g.box(x + (dx / d) * 0.18, 24.6, z + (dz / d) * 0.18, 3.1, 1.7, 0.08, NIGHT ? '#fffbe6' : '#e4e8ea', rh); k.solid.push([x, z, 0.5, 24]);
      if (NIGHT) k.bulbs.add(x + (dx / d) * 6, 20, z + (dz / d) * 6, '#fff6dc', -1, 34); }
    k.finish();
  }
}
