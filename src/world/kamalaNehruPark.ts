import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, lineDist } from './parkKit';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Kamala Nehru Park (the thirty-first of Kanpur's places built from references, 2026-12-29), the neighbourhood park
 beside the Gumti market. OpenStreetMap has the park's outline (four corners, about 1.4 hectares) and the paths inside
 it, a round among them; the outline and the paths are kept, the paths laid as the park's walks. What stands along
 them is my own arrangement; the look is from frames of three visitors' videos (YouTube ids R2oOgJqiVDo, p2gfAhGl5J4,
 AqEsH5dtwsQ):

   the gate       a slanted yellow slab with the gate's and the park's names in red, maroon iron leaves standing open
   the walks      red and grey paving between clipped hedges, red benches, green and blue bins, lamps, flowering shrubs
   the gym        the open-air gym's yellow and red machines under a long steel roof inside a black railing
   the children   a yellow slide, swings and a see-saw on bare ground inside a mesh fence
   and            old trees on round platforms (the one in the round the biggest), a court of bare earth with a net,
                  the gardener's yellow hut, the wall and railing round the park
*/

const AREA = 'kidwai_nagar_4';
let RING: P2[] | null = null;
const GATE: P2 = [289.3, -177.8], EAST: P2 = [374, -126], ROUND: P2 = [317, -125.5], RR = 13.5;
const WALKS: P2[][] = [
  [GATE, [293, -172], [330, -153], EAST],
  [[293, -172], [272, -146], [270, -141], [275, -135], [305, -119]],
  [[320, -139], [330, -153], [350, -183], [355, -187], [360, -190], [369, -192], [378, -190], [382, -186], [386, -179]],
];
const GYM: P2 = [292, -92], PLAY: P2 = [352, -150], COURT: P2 = [336, -196], HUT: P2 = [262, -118];
const free = (x: number, z: number): boolean => WALKS.every((w) => lineDist(x, z, w) > 4.2) && Math.abs(Math.hypot(x - ROUND[0], z - ROUND[1]) - RR) > 4 && Math.hypot(x - ROUND[0], z - ROUND[1]) > 5
  && Math.hypot(x - GYM[0], z - GYM[1]) > 13 && Math.hypot(x - PLAY[0], z - PLAY[1]) > 13 && Math.hypot(x - COURT[0], z - COURT[1]) > 13 && Math.hypot(x - HUT[0], z - HUT[1]) > 5 && Math.hypot(x - GATE[0], z - GATE[1]) > 9;

/** before the city is built: the map's boxes and paths inside the park out, the park's own trees planted off the walks */
export function prepareKamalaNehruPark(map: MapData): void {
  RING = null;
  if (map.area !== AREA) return;
  const park = map.parks.find((p) => p.name === 'Kamala Nehru Park');
  if (!park) return;
  const ring = park.pts as P2[]; RING = ring;
  const edge = (x: number, z: number): number => Math.min(...ring.map((p, i) => lineDist(x, z, [p, ring[(i + 1) % ring.length]])));
  map.buildings = map.buildings.filter((b) => !pointInPoly(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length, ring));
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], ring));
  map.roads = map.roads.filter((r) => !(r.cls === 'service' && r.pts.every((p) => pointInPoly(p[0], p[1], ring) || edge(p[0], p[1]) < 14)));
  park.kind = 'woods';
  let sd = 57; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let x = 228; x < 400; x += 9) for (let z = -230; z < -54; z += 9) {
    const tx = x + rnd() * 6, tz = z + rnd() * 6;
    if (pointInPoly(tx, tz, ring) && edge(tx, tz) > 2.5 && free(tx, tz)) map.furniture.push({ t: 'tree', p: [tx, tz], src: 'kamala_nehru_park' });
  }
}

export class KamalaNehruPark {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): KamalaNehruPark | null { return map.area === AREA && RING ? new KamalaNehruPark(RING) : null; }

  private constructor(ring: P2[]) {
    const k = this.k, g = k.geo, mb = k.mb;
    this.group = k.group;
    const rot = (cx: number, cz: number, a: number) => (u: number, v: number): P2 => [cx + Math.cos(a) * u - Math.sin(a) * v, cz + Math.sin(a) * u + Math.cos(a) * v];
    const along = (w: P2[], step: number, off: number, fn: (x: number, z: number, a: number) => void): void => {
      let carry = step / 2;
      for (let i = 0; i + 1 < w.length; i++) { const [a, b] = [w[i], w[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (; carry < l; carry += step) fn(a[0] + ux * carry + uz * off, a[1] + uz * carry - ux * off, Math.atan2(uz, ux)); carry -= l; }
    };
    const side = (w: P2[], d: number): P2[] => w.map((p, i) => { const a = w[Math.max(0, i - 1)], b = w[Math.min(w.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + ((b[1] - a[1]) / l) * d, p[1] - ((b[0] - a[0]) / l) * d]; });
    // ---- the walks: red on the main way, grey on the others, hedges either side, benches, lamps, bins
    WALKS.forEach((w, i) => {
      k.walk(w, i === 0 ? 4.4 : 3.2, i === 0 ? '#b0574a' : '#a9a69d', 0.06);
      for (const d of [-1, 1]) { const off = (i === 0 ? 2.2 : 1.6) + 0.7, s = side(w, d * off); for (let j = 0; j + 1 < s.length; j++) { const a = s[j], b = s[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 6) { const t = 2.4 / l; k.hedge([[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [b[0] - (b[0] - a[0]) * t, b[1] - (b[1] - a[1]) * t]], 0.6, 0.5); } } }
      along(w, 19, 4.2, (x, z) => { if (pointInPoly(x, z, ring)) k.lamp(x, z); });
      along(w, 26, -4.4, (x, z, a) => { if (!pointInPoly(x, z, ring) || Math.hypot(x - GATE[0], z - GATE[1]) < 10) return; this.bench(x, z, -a + Math.PI);
        const bx = x + Math.cos(a) * 1.6, bz = z + Math.sin(a) * 1.6; g.cyl(bx, 0, bz, 0.22, 0.75, '#2f9a4e', 8, 0.26).cyl(bx + Math.cos(a) * 0.6, 0, bz + Math.sin(a) * 0.6, 0.22, 0.75, '#2a62b8', 8, 0.26); });
      along(w, 13, -6.2, (x, z) => { if (pointInPoly(x, z, ring) && free(x, z)) k.shrub(x, z, ['#d8437a', '#f4f1e6', '#e8862a', '#c2262d'][Math.round(Math.abs(x + z)) % 4], 0.9); });
    });
    // ---- the round: a grey ring walk, a lawn, the biggest tree on its platform
    { const R = Array.from({ length: 33 }, (_, i): P2 => [ROUND[0] + Math.cos((i / 32) * Math.PI * 2) * RR, ROUND[1] + Math.sin((i / 32) * Math.PI * 2) * RR]); k.walk(R, 3.2, '#a9a69d', 0.06);
      mb.disc(ROUND[0], ROUND[1], RR - 1.8, 0.05, C('#6fa04a'), 32); this.platformTree(ROUND[0], ROUND[1], 2.6, 1.0);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.6; this.bench(ROUND[0] + Math.cos(a) * 5.4, ROUND[1] + Math.sin(a) * 5.4, -a + Math.PI / 2); }
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.shrub(ROUND[0] + Math.cos(a) * 9.6, ROUND[1] + Math.sin(a) * 9.6, i % 2 ? '#f2c41c' : '#d8437a', 0.8); } }
    this.platformTree(307.5, -157.2, 1.6, 0.7); this.platformTree(356, -116, 1.6, 0.7); this.platformTree(280, -128, 1.5, 0.7);
    // ---- the open-air gym under its long steel roof, inside a black railing
    { const P = rot(GYM[0], GYM[1], Math.atan2(0.526, 0.85)), ry = -Math.atan2(0.526, 0.85), L = 20, D = 9;
      mb.polygon([P(-L / 2, -D / 2), P(L / 2, -D / 2), P(L / 2, D / 2), P(-L / 2, D / 2)], 0.07, C('#b9a58c'));
      for (let i = 0; i <= 5; i++) for (const v of [-D / 2, D / 2]) { const [x, z] = P(-L / 2 + (i * L) / 5, v); g.cyl(x, 0, z, 0.07, 3.4, '#3a3d40', 6); k.solid.push([x, z, 0.12, 3.4]); }
      { const [x, z] = P(0, 0); g.box(x, 3.75, z, L + 1.2, 0.08, D / 2 + 0.7, '#7d8388', ry); g.add(new THREE.BoxGeometry(L + 1.2, 0.07, D / 2 + 0.8), '#8a9096', new THREE.Matrix4().makeTranslation(...this.at(P(0, -D / 4 - 0.1), 3.62)).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(-0.16)));
        g.add(new THREE.BoxGeometry(L + 1.2, 0.07, D / 2 + 0.8), '#8a9096', new THREE.Matrix4().makeTranslation(...this.at(P(0, D / 4 + 0.1), 3.62)).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(0.16))); }
      k.rail([P(-L / 2, -1.5), P(-L / 2, -D / 2), P(L / 2, -D / 2), P(L / 2, D / 2), P(-L / 2, D / 2), P(-L / 2, 1.5)], 1.1, '#1c1c1e');
      for (let i = 0; i < 6; i++) { const [x, z] = P(-L / 2 + 2.6 + i * 3, i % 2 ? 1.6 : -1.6), Y = '#f2c41c', R = '#c8281e';
        g.cyl(x, 0, z, 0.07, 1.9, i % 2 ? Y : R, 6); k.solid.push([x, z, 0.5, 1.6]);
        if (i % 3 === 0) { g.add(new THREE.TorusGeometry(0.42, 0.05, 5, 12), Y, new THREE.Matrix4().makeTranslation(x, 1.3, z).multiply(new THREE.Matrix4().makeRotationY(ry))); g.add(new THREE.TorusGeometry(0.42, 0.05, 5, 12), R, new THREE.Matrix4().makeTranslation(x, 1.3, z).multiply(new THREE.Matrix4().makeRotationY(ry + Math.PI / 2))); }
        else if (i % 3 === 1) { g.box(x, 1.9, z, 1.6, 0.07, 0.07, R, ry).box(x, 0.5, z, 0.5, 0.08, 0.9, Y, ry); for (const d of [-0.75, 0.75]) { const [hx, hz] = [x + Math.cos(-ry) * d, z + Math.sin(-ry) * d]; g.cyl(hx, 0.9, hz, 0.03, 1.0, '#8a8f94', 5); } }
        else { g.box(x, 0.45, z, 1.5, 0.08, 0.4, R, ry).box(x, 0.9, z, 0.07, 0.07, 1.0, Y, ry); g.cyl(x, 0.2, z, 0.3, 0.06, Y, 10); } }
      if (NIGHT) for (const u of [-6, 6]) { const [x, z] = P(u, 0); k.bulbs.add(x, 3.3, z, '#fff0d0', -1, 9); } }
    // ---- the children's ground: bare earth inside a mesh fence, a yellow slide, swings, a see-saw
    { const P = rot(PLAY[0], PLAY[1], 0.55), ry = -0.55, L = 18, D = 13;
      const R: P2[] = [P(-L / 2, -D / 2), P(L / 2, -D / 2), P(L / 2, D / 2), P(-L / 2, D / 2)]; mb.polygon(R, 0.06, C('#b59f7c'));
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d')!; cx.strokeStyle = '#6f757a'; cx.lineWidth = 9; cx.strokeRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      R.forEach((a, i) => { const b = R[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), gap = i === 3 ? 0.35 : 0;
        const t = tex.clone(); t.needsUpdate = true; t.repeat.set(l * (1 - gap) * 5, 9);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(l * (1 - gap), 1.8), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.03, side: THREE.DoubleSide }));
        m.position.set(a[0] + (b[0] - a[0]) * (1 - gap) / 2, 1.0, a[1] + (b[1] - a[1]) * (1 - gap) / 2); m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); this.group.add(m);
        for (let j = 0; j <= 4; j++) { const f = (j / 4) * (1 - gap); g.cyl(a[0] + (b[0] - a[0]) * f, 0, a[1] + (b[1] - a[1]) * f, 0.05, 1.95, '#d9b21c', 5); }
        k.rings.push({ ring: [a, [a[0] + (b[0] - a[0]) * (1 - gap), a[1] + (b[1] - a[1]) * (1 - gap)]], h: 1.9, thin: true }); });
      { const [x, z] = P(-5, -2); const [x2, z2] = P(-5, -3.2); g.cyl(x, 0, z, 0.06, 2.3, '#c8281e', 6).cyl(x2, 0, z2, 0.06, 2.3, '#c8281e', 6);
        g.box(x, 2.3, z, 1.2, 0.08, 1.3, '#2a62b8', ry); const [sx, sz] = P(-2.9, -2.6); g.add(new THREE.BoxGeometry(4.6, 0.08, 0.9), '#f2c41c', new THREE.Matrix4().makeTranslation(sx, 1.2, sz).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationZ(-0.52)));
        const [lx, lz] = P(-6, -2.6); g.add(new THREE.BoxGeometry(2.6, 0.06, 0.6), '#c8281e', new THREE.Matrix4().makeTranslation(lx, 1.15, lz).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationZ(1.1))); k.solid.push([x, z, 1.2, 2.2]); }
      { const a = P(2, 2.5), b = P(7, 2.5); for (const q of [a, b]) for (const d of [-0.7, 0.7]) { const e: P2 = [q[0] + Math.cos(0.55 + Math.PI / 2) * d, q[1] + Math.sin(0.55 + Math.PI / 2) * d]; k.rod([e[0], 0, e[1]], [q[0], 2.5, q[1]], '#c8281e', 0.05); }
        k.rod([a[0], 2.5, a[1]], [b[0], 2.5, b[1]], '#f2c41c', 0.05);
        for (const u of [3.2, 5.8]) { const [x, z] = P(u, 2.5); for (const d of [-0.25, 0.25]) { const [cx2, cz2] = P(u + d, 2.5); g.cyl(cx2, 0.55, cz2, 0.012, 1.95, '#55595c', 4); } g.box(x, 0.55, z, 0.6, 0.05, 0.3, '#2a62b8', ry); } k.solid.push([a[0], a[1], 0.5, 2], [b[0], b[1], 0.5, 2]); }
      { const [x, z] = P(3, -3.5); g.cyl(x, 0, z, 0.08, 0.6, '#2a62b8', 6); g.add(new THREE.BoxGeometry(3.4, 0.08, 0.3), '#f2c41c', new THREE.Matrix4().makeTranslation(x, 0.68, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationZ(0.2))); k.solid.push([x, z, 0.5, 0.8]); } }
    // ---- the court of bare earth with a net, the gardener's yellow hut
    { const P = rot(COURT[0], COURT[1], Math.atan2(0.504, 0.864)), L = 16, D = 9; mb.polygon([P(-L / 2, -D / 2), P(L / 2, -D / 2), P(L / 2, D / 2), P(-L / 2, D / 2)], 0.06, C('#b9a688'));
      mb.slab([P(-L / 2, -D / 2), P(L / 2, -D / 2), P(L / 2, D / 2), P(-L / 2, D / 2), P(-L / 2, -D / 2)], 0.08, 0.07, 0.075, C('#efece4'));
      const a = P(0, -D / 2 - 0.4), b = P(0, D / 2 + 0.4); g.cyl(a[0], 0, a[1], 0.05, 2.3, '#55595c', 6).cyl(b[0], 0, b[1], 0.05, 2.3, '#55595c', 6); k.rod([a[0], 2.25, a[1]], [b[0], 2.25, b[1]], '#efece4', 0.02); k.rod([a[0], 1.5, a[1]], [b[0], 1.5, b[1]], '#efece4', 0.02); for (let i = 1; i < 12; i++) { const t = i / 12; k.rod([a[0] + (b[0] - a[0]) * t, 1.5, a[1] + (b[1] - a[1]) * t], [a[0] + (b[0] - a[0]) * t, 2.25, a[1] + (b[1] - a[1]) * t], '#d9d6cf', 0.01); }
      k.solid.push([a[0], a[1], 0.1, 2.3], [b[0], b[1], 0.1, 2.3]); }
    { const [x, z] = HUT, ry = -0.7; g.box(x, 1.2, z, 3.4, 2.4, 2.6, '#e3c35a', ry).box(x, 2.55, z, 3.9, 0.14, 3.1, '#8d5a44', ry); const [dx, dz] = [x + Math.sin(0.7) * -1.31, z + Math.cos(0.7) * 1.31]; g.box(dx, 0.95, dz, 0.9, 1.9, 0.05, '#5b4636', ry); k.solid.push([x, z, 2.1, 2.6]); }
    // ---- the gate: the slanted yellow slab with the names in red, maroon iron leaves standing open; the wall and railing
    { const din: P2 = [0.753, 0.658], dal: P2 = [0.658, -0.753], ga = Math.atan2(dal[1], dal[0]);
      const G = (a: number, i: number): P2 => [GATE[0] + dal[0] * a + din[0] * i, GATE[1] + dal[1] * a + din[1] * i];
      mb.polygon([G(-2.4, -9.5), G(2.4, -9.5), G(2.4, 1), G(-2.4, 1)], 0.05, C('#a9a69d'));
      for (const s of [-1, 1]) { const [px, pz] = G(s * 2.6, 0); g.box(px, 1.5, pz, 0.5, 3.0, 0.5, '#e3c35a', -ga).box(px, 3.1, pz, 0.7, 0.2, 0.7, '#b0574a', -ga); k.solid.push([px, pz, 0.4, 3]);
        const [lx, lz] = G(s * 2.5, 1.2); for (let j = 0; j < 7; j++) { const [bx, bz] = G(s * 2.5, 0.3 + j * 0.3); g.cyl(bx, 0.15, bz, 0.025, 2.2, '#7a2e2a', 4); } k.rod([lx - din[0] * 0.9, 2.3, lz - din[1] * 0.9], [lx + din[0] * 0.9, 2.3, lz + din[1] * 0.9], '#7a2e2a', 0.035); k.rod([lx - din[0] * 0.9, 0.3, lz - din[1] * 0.9], [lx + din[0] * 0.9, 0.3, lz + din[1] * 0.9], '#7a2e2a', 0.035); }
      const tex = banner(1024, 640, '#ecc94a', '#b0574a', [{ text: 'स्वामी विवेकानन्द द्वार', size: 120, color: '#c2181c', y: 190 }, { text: 'कमला नेहरू पार्क', size: 100, color: '#c2181c', y: 380 }, { text: 'कानपुर नगर निगम', size: 78, color: '#c2181c', y: 540 }]);
      const shape = new THREE.Shape(); shape.moveTo(-2.6, 0); shape.lineTo(2.6, 0); shape.lineTo(2.6, 3.4); shape.lineTo(-2.6, 2.2); shape.closePath();
      const [sx, sz] = G(5.6, -0.2);
      g.add(new THREE.ExtrudeGeometry(shape, { depth: 0.4, bevelEnabled: false }), '#ecc94a', new THREE.Matrix4().makeTranslation(sx - din[0] * 0.2, 0, sz - din[1] * 0.2).multiply(new THREE.Matrix4().makeRotationY(-ga)));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.1), bannerMat(tex, NIGHT ? 0.5 : 0.04)), [fx, fz] = G(5.6, -0.66); m.position.set(fx, 1.25, fz); m.rotation.y = Math.atan2(-din[0], -din[1]); this.group.add(m);
      { const m2 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.1), bannerMat(tex, NIGHT ? 0.5 : 0.04)), [ix, iz] = G(5.6, 0.06); m2.position.set(ix, 1.25, iz); m2.rotation.y = m.rotation.y + Math.PI; this.group.add(m2); }
      k.solid.push([sx, sz, 2.6, 3]); if (NIGHT) { const [bx, bz] = G(0, -2); k.bulbs.add(bx, 3.4, bz, '#ffe9b0', -1, 9); }
      const runs: P2[][] = [];
      ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
        const cuts = [GATE, EAST].map((q) => ({ t: (q[0] - a[0]) * ux + (q[1] - a[1]) * uz, d: Math.abs((q[0] - a[0]) * uz - (q[1] - a[1]) * ux) })).filter((c) => c.d < 6 && c.t > 4 && c.t < l - 4).sort((p, q) => p.t - q.t);
        let t0 = 0; for (const c of cuts) { runs.push([[a[0] + ux * t0, a[1] + uz * t0], [a[0] + ux * (c.t - 3), a[1] + uz * (c.t - 3)]]); t0 = c.t + (i === 0 ? 8.6 : 3); }
        runs.push([[a[0] + ux * t0, a[1] + uz * t0], b]); });
      for (const r of runs) { k.wall(r, '#d9cdb4'); k.rail(r.map((p): P2 => [p[0], p[1]]), 1.9, '#3a3d40', false); } }
    { const dn: P2 = [-0.868, -0.496]; for (const s of [-1, 1]) { const px = EAST[0] + dn[1] * s * 2.3 + dn[0] * 1.5, pz = EAST[1] - dn[0] * s * 2.3 + dn[1] * 1.5; g.box(px, 1.3, pz, 0.5, 2.6, 0.5, '#e3c35a', 0.52); k.solid.push([px, pz, 0.4, 2.6]); } }
    k.finish();
  }

  private at(p: P2, y: number): [number, number, number] { return [p[0], y, p[1]]; }
  /** a red bench with a back */
  private bench(x: number, z: number, ry: number): void {
    const g = this.k.geo, c = Math.cos(-ry), s = Math.sin(-ry);
    g.box(x, 0.45, z, 1.9, 0.1, 0.55, '#c8281e', ry).box(x - s * -0.27, 0.8, z + c * -0.27, 1.9, 0.5, 0.08, '#c8281e', ry);
    for (const d of [-0.8, 0.8]) g.box(x + c * d, 0.22, z + s * d, 0.1, 0.44, 0.5, '#8d2a22', ry);
    this.k.solid.push([x, z, 0.9, 0.9]);
  }
  /** an old tree on a round platform painted red and white */
  private platformTree(x: number, z: number, r: number, tr: number): void {
    const g = this.k.geo;
    g.cyl(x, 0, z, r, 0.55, '#d9d2c2', 16).cyl(x, 0.55, z, r + 0.08, 0.1, '#b0574a', 16).cyl(x, 0.6, z, tr * 0.55, 5.5 * tr + 2, '#6b5a48', 8, tr * 0.38);
    const top = 0.6 + 5.5 * tr + 2;
    for (const [dx, dy, dz, s] of [[0, 0.6, 0, 3.4], [2.2, 0, 1, 2.6], [-2, 0.3, -1.4, 2.8], [0.6, 1.8, -1.8, 2.4], [-1, 1.4, 2, 2.5]]) g.sphere(x + dx * tr, top + dy * tr, z + dz * tr, s * tr, ['#3f7a3d', '#4a8a45', '#356b36'][Math.abs(Math.round(dx + dz)) % 3], 1, 0.75, 1);
    this.k.solid.push([x, z, r, 1.2]);
  }
}
