import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, lineDist } from './parkKit';
import { clearQuad } from './placeClear';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Gautam Buddha Park (the fifty-second of Kanpur's places built from references, 2026-12-29), the big park at
 Indira Nagar, in the Kalyanpur part. OpenStreetMap has the park's outline (about eleven hectares, lying over
 the corner of four map parts), the access road to its north corner, the path in from that road and a long
 oval path inside. It is built in the part that holds the way in; the outline, the path in and the oval are
 kept, and what stands along them is my own arrangement. From the other parts the park is still plain trees.
 The look is from frames of three visitors' videos (YouTube ids czEHwmUCUgM, hV_qmud6sHA, -4XgcmZnhRs):

   the gateway    red sandstone, two tall pillars with three beams across and a small dome on top
   the wall       cream stone railing in panels under a red band, little red domes on its piers
   the walk       red paving between clipped hedges, a cream gate of two posts and two beams over it, black lamps
   the oval       a long hedge round with a pale blue fountain basin in the middle
   the Buddha     seated, in white marble on a carved plinth, under a white dome on four dark red pillars
   the rest       lawns, royal palms, old trees, benches, a red board of the Bodhi tree's history
*/

const AREA = 'armapur_2';
const A: P2 = [0.62, -0.78], PP: P2 = [0.78, 0.62];
const GATE: P2 = [484, -350], OVAL: P2[] = [[504, -375], [510, -373], [515, -375], [542, -413], [541, -417], [532, -424], [528, -424], [499, -385], [500, -380], [504, -375]];
const BUDDHA: P2 = [553, -441];
const WALKS: P2[][] = [[[472, -328], GATE, [492, -360], [504, -375]], OVAL, [[536.5, -420.5], BUDDHA], [BUDDHA, [575, -490], [585, -560], [562, -618], [537, -600], [540, -540], [530, -470], [536.5, -420.5]]];
const EDGE_N: P2[] = [[385, -416], [516, -331], [612, -470]], EDGE_W: P2[] = [[385, -416], [439, -493], [493, -474], [524, -565], [500, -582], [546, -645]];
const GROUND: P2[] = [[516, -331], [612, -470], [612, -645], [546, -645], [500, -582], [524, -565], [493, -474], [439, -493], [385, -416]];
let ON = false;

/** before the city is built: the houses inside the park taken out, the park's own trees planted clear of the walks, the vendors kept off */
export function prepareBuddhaPark(map: MapData): void {
  ON = false;
  if (map.area !== AREA) return;
  const park = map.parks.find((p) => !p.name && pointInPoly(520, -400, p.pts as P2[]));
  if (!park) return;
  ON = true;
  const ring = park.pts as P2[];
  map.buildings = map.buildings.filter((b) => !pointInPoly(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length, ring));
  map.buildings = map.buildings.filter((b) => lineDist(b.pts.reduce((t, p) => t + p[0], 0) / b.pts.length, b.pts.reduce((t, p) => t + p[1], 0) / b.pts.length, WALKS[0]) > 13);   // (a house stood on the way in)
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], ring) && Math.hypot(q.p[0] - GATE[0], q.p[1] - GATE[1]) > 9);
  park.kind = 'woods';
  let sd = 57; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const near = (x: number, z: number): number => Math.min(...WALKS.map((w) => lineDist(x, z, w)), lineDist(x, z, EDGE_N), lineDist(x, z, EDGE_W), Math.hypot(x - BUDDHA[0], z - BUDDHA[1]) - 6, Math.hypot(x - 520.5, z + 399.5) - 4);
  for (let x = 388; x < 680; x += 10.5) for (let z = -690; z < -332; z += 10.5) { const tx = x + rnd() * 7, tz = z + rnd() * 7; if (pointInPoly(tx, tz, ring) && near(tx, tz) > 4.5 && rnd() < 0.8) map.furniture.push({ t: 'tree', p: [tx, tz], src: 'buddha_park' }); }
  clearQuad([470, -400], [560, -400], [470, -330], 8); clearQuad([520, -470], [590, -470], [520, -400], 8);
}

export class BuddhaPark {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): BuddhaPark | null { return map.area === AREA && ON ? new BuddhaPark() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(PP[1], PP[0]), RED = '#b5533f', REDD = '#8f3f30', CREAM = '#efe6cc', WHITE = '#f3f1ec';
    this.group = k.group;
    const at = (o: P2, a: number, p: number): P2 => [o[0] + A[0] * a + PP[0] * p, o[1] + A[1] * a + PP[1] * p];
    mb.polygon(GROUND, 0.045, C('#6a8f52'));
    // ---- the walks: red paving, hedges either side of the way in, black lamps, benches, palms
    for (const w of WALKS) k.walk(w, w === OVAL ? 3.2 : 4.0, '#b5674f');
    for (const s of [-1, 1]) k.hedge([at(GATE, 4, s * 3.2), at(GATE, 26, s * 3.2)], 0.9, 0.9);
    const along = (w: P2[], step: number, off: number, f: (x: number, z: number, i: number) => void): void => { let acc = step / 2, i = 0; for (let j = 0; j < w.length - 1; j++) { const [ax, az] = w[j], [bx, bz] = w[j + 1], d = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / d, uz = (bz - az) / d; while (acc < d) { f(ax + ux * acc - uz * off, az + uz * acc + ux * off, i++); acc += step; } acc -= d; } };
    const lamp = (x: number, z: number): void => { g.cyl(x, 0, z, 0.07, 3.6, '#1c1c1e', 6).cyl(x, 3.6, z, 0.2, 0.5, NIGHT ? '#fff2d0' : '#e8e4d8', 6, 0.12).cyl(x, 4.1, z, 0.22, 0.12, '#1c1c1e', 6, 0.02); k.solid.push([x, z, 0.15, 4]); if (NIGHT) k.bulbs.add(x, 3.8, z, '#ffe2a8', -1, 7); };
    along(WALKS[0], 12, 3.0, lamp); along(WALKS[3], 24, 3.0, lamp); along(WALKS[3], 24, -3.0, (x, z, i) => { if (i % 2) k.bench(x, z, 0); else k.palm(x, z); });
    along(OVAL, 14, -3.2, (x, z) => k.palm(x, z));
    // ---- the wall: cream railing in panels under a red band, little red domes on its piers
    const wall = (run: P2[], gap?: P2): void => { for (let j = 0; j < run.length - 1; j++) { const [ax, az] = run[j], [bx, bz] = run[j + 1], d = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / d, uz = (bz - az) / d, r = -Math.atan2(uz, ux); let from = 0;
          const seg = (s0: number, s1: number): void => { if (s1 - s0 < 1) return; const mx = ax + ux * (s0 + s1) / 2, mz = az + uz * (s0 + s1) / 2; g.box(mx, 0.2, mz, s1 - s0, 0.4, 0.5, REDD, r); g.box(mx, 0.85, mz, s1 - s0, 0.9, 0.3, CREAM, r); g.box(mx, 1.4, mz, s1 - s0, 0.2, 0.5, RED, r); k.rings.push({ ring: [[ax + ux * s0, az + uz * s0], [ax + ux * s1, az + uz * s1]], h: 1.6, thin: true });
            for (let s = s0; s <= s1 + 0.01; s += 6) { const px = ax + ux * s, pz = az + uz * s; g.box(px, 0.8, pz, 0.6, 1.6, 0.6, RED, r); g.cyl(px, 1.6, pz, 0.42, 0.2, REDD, 8).cyl(px, 1.8, pz, 0.38, 0.42, RED, 8, 0.1); } for (let s = s0 + 0.5; s < s1; s += 0.5) g.box(ax + ux * s, 0.85, az + uz * s, 0.08, 0.9, 0.34, '#d9cfb2', r); };
          if (gap) { const t = (gap[0] - ax) * ux + (gap[1] - az) * uz, off = Math.abs((gap[0] - ax) * -uz + (gap[1] - az) * ux); if (t > 0 && t < d && off < 4) { seg(0, t - 4.4); from = t + 4.4; } } seg(from, d); } };
    wall(EDGE_N, GATE); wall(EDGE_W);
    // ---- the gateways: the red one at the way in with its dome, the cream one over the walk
    const torana = (o: P2, col: string, dark: string, h: number, half: number, dome: boolean): void => { for (const s of [-1, 1]) { const [x, z] = at(o, 0, s * half); g.box(x, h / 2, z, 0.9, h, 0.9, col, ry); g.box(x, 0.3, z, 1.3, 0.6, 1.3, dark, ry); k.solid.push([x, z, 0.7, h]); }
      const [x, z] = o; [0.62, 0.78, 0.94].forEach((f, i) => { g.box(x, h * f, z, half * 2 + 2.4 + i * 0.5, h * 0.06, 0.8, i % 2 ? dark : col, ry); }); for (const s of [-0.5, 0, 0.5]) { const [bx, bz] = at(o, 0, s * half); g.box(bx, h * 0.7, bz, 0.4, h * 0.12, 0.5, col, ry); g.box(bx, h * 0.86, bz, 0.4, h * 0.12, 0.5, col, ry); }
      if (dome) { g.box(x, h + 0.5, z, 2.6, 0.5, 2.0, col, ry); g.cyl(x, h + 0.75, z, 1.2, 0.3, dark, 12).cyl(x, h + 1.05, z, 1.1, 1.3, col, 12, 0.35).cyl(x, h + 2.35, z, 0.07, 0.9, dark, 5); for (const s of [-1, 1]) { const [kx, kz] = at(o, 0, s * (half + 2.6)); g.box(kx, 1.3, kz, 1.6, 2.6, 1.6, col, ry); g.cyl(kx, 2.6, kz, 1.0, 0.2, dark, 8).cyl(kx, 2.8, kz, 0.9, 0.9, col, 8, 0.2); k.solid.push([kx, kz, 1.1, 3.5]); } } };
    torana(at(GATE, 1.5, 0), RED, REDD, 8.4, 3.3, true); torana(at(GATE, 20, 0), CREAM, '#d9cfb2', 5.6, 2.9, false);
    { const [x, z] = at(GATE, 1.5, 0), t = banner(1024, 200, RED, '#f6e8c0', [{ text: 'गौतम बुद्ध पार्क · GAUTAM BUDDHA PARK', size: 62, color: '#fff6d8', y: 122 }]); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.0), bannerMat(t, NIGHT ? 0.5 : 0.1)); m.position.set(x - A[0] * 0.43 * s, 8.4 * 0.78, z - A[1] * 0.43 * s); m.rotation.y = Math.atan2(-A[0] * s, -A[1] * s); this.group.add(m); } if (NIGHT) k.bulbs.add(x - A[0] * 3, 5, z - A[1] * 3, '#ffd9a0', -1, 12); }
    // ---- the oval: the pale blue fountain basin in the middle, a hedge round it
    { const o: P2 = [520.5, -399.5], q = (a: number, p: number): P2 => at(o, a, p); mb.polygon([q(-17, -2.6), q(17, -2.6), q(17, 2.6), q(-17, 2.6)], 0.07, C('#d9d4c6')); mb.polygon([q(-12, -1.8), q(12, -1.8), q(12, 1.8), q(-12, 1.8)], 0.3, C(NIGHT ? '#3f7f9a' : '#9fd3e0'));
      const rim: P2[] = [q(-12.2, -2), q(12.2, -2), q(12.2, 2), q(-12.2, 2), q(-12.2, -2)]; mb.slab(rim, 0.4, 0, 0.5, C('#bfe3ea')); k.rings.push({ ring: rim, h: 0.6, thin: true });
      for (let a = -9; a <= 9; a += 3) { const [x, z] = q(a, 0); g.cyl(x, 0.3, z, 0.04, 0.5, '#9aa1a8', 5); } { const a0 = q(-10, 0), a1 = q(10, 0); k.rod([a0[0], 0.55, a0[1]], [a1[0], 0.55, a1[1]], '#9aa1a8', 0.03); }
      k.hedge([q(-19, -3.4), q(19, -3.4)], 0.8, 0.8); k.hedge([q(-19, 3.4), q(19, 3.4)], 0.8, 0.8); }
    // ---- the Buddha: white marble, seated on a carved plinth, under a white dome on four dark red pillars
    { const [x, z] = BUDDHA; mb.disc(x, z, 8.5, 0.07, C('#c9c2b2'), 24); g.box(x, 0.3, z, 8.4, 0.6, 8.4, '#7a2f26', ry); g.box(x, 0.7, z, 7.0, 0.2, 7.0, '#8f3f30', ry);
      for (const s of [-1, 1]) for (const t of [-1, 1]) { const [px, pz] = at(BUDDHA, s * 3.0, t * 3.0); g.box(px, 3.1, pz, 0.5, 4.6, 0.5, '#6f2a22', ry); k.solid.push([px, pz, 0.4, 5.5]); }
      g.box(x, 5.55, z, 7.6, 0.3, 7.6, WHITE, ry); g.cyl(x, 5.7, z, 3.6, 0.4, WHITE, 20).cyl(x, 6.1, z, 3.4, 1.0, WHITE, 20, 2.6).cyl(x, 7.1, z, 2.6, 0.9, WHITE, 20, 1.2).cyl(x, 8.0, z, 0.5, 0.3, WHITE, 10).cyl(x, 8.3, z, 0.08, 0.9, '#c9a23a', 5);
      g.box(x, 1.5, z, 2.6, 1.4, 2.2, WHITE, ry); g.box(x, 2.25, z, 2.9, 0.14, 2.5, '#e2ded4', ry); g.sphere(x, 2.6, z, 1.0, WHITE, 1.15, 0.45, 0.9); g.sphere(x, 3.25, z, 0.62, WHITE, 1.0, 1.15, 0.75); g.sphere(x, 4.15, z, 0.36, WHITE); g.sphere(x, 4.5, z, 0.14, WHITE); k.solid.push([x, z, 1.9, 4.5]);
      if (NIGHT) k.bulbs.add(x, 5.2, z, '#fff2d0', -1, 12);
      const [bx, bz] = at(BUDDHA, -7, 7.5), t = banner(1024, 640, '#8f2a22', '#f6e8c0', [{ text: 'बोधिवृक्ष का संक्षिप्त इतिहास', size: 70, color: '#f6e8c0', y: 100 }, { text: 'बोधगया में पीपल के वृक्ष के नीचे', size: 50, color: '#f6e8c0', y: 220 }, { text: 'सिद्धार्थ को ज्ञान प्राप्त हुआ और', size: 50, color: '#f6e8c0', y: 300 }, { text: 'वे गौतम बुद्ध कहलाये। इस पार्क में', size: 50, color: '#f6e8c0', y: 380 }, { text: 'उसी वृक्ष की शाखा रोपी गयी है।', size: 50, color: '#f6e8c0', y: 460 }]);
      for (const s of [-1.3, 1.3]) { const [px, pz] = [bx + PP[0] * s, bz + PP[1] * s]; g.cyl(px, 0, pz, 0.06, 2.6, WHITE, 6); } const m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.75), bannerMat(t, NIGHT ? 0.4 : 0.08)); m.position.set(bx, 1.75, bz); m.rotation.y = Math.atan2(-A[0], -A[1]); this.group.add(m); k.solid.push([bx, bz, 1.4, 2.6]);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.4; k.shrub(x + Math.cos(a) * 10, z + Math.sin(a) * 10, i % 2 ? '#e8c21c' : '#d8437a', 1.0); } }
    k.finish();
  }
}
