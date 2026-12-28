import * as THREE from 'three';
import { walkAlong } from './city';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, lineDist } from './parkKit';
import { pointInPoly, type Building, type MapData, type P2 } from './types';

/*
 Harcourt Butler Technical University (the twentieth of Kanpur's places built from references, 2026-12-28), in the
 Nawabganj part (kanpur_grid_n1_w1). OpenStreetMap has the main building's footprint (ten corners, about 1,700 m2, its
 porch stepping out to the south), the oval drive before it and the avenue from the road; all three are kept exactly.
 The look is from frames of two visitors' videos (YouTube ids lr8z3mN8ckM, QRmhnbFs7kg):

   the building   two floors in cream with white dressings, round-headed openings below and windows above (one drawn
                  bay repeated), a band of red tiles at the eaves, a porch on white columns under a pediment
   the avenue     royal palms either side, their trunks banded red and white at the foot, kerbs in red and white
   the oval       lawn, flower beds, the red memorial pillar on steps in its middle
   the front      the arched gate of cream piers and pink columns with the university's name over the way in, black
                  iron leaves, the peach wall with red piers along the road
*/

const AREA = 'kanpur_grid_n1_w1';
export const HBTU: Building[] = [];
const H = 8.6, CREAM = '#efe2a8', WHITE = '#f6f3ea', TILE = '#b3402e';
const OVAL: P2[] = [[151, -301], [140, -319], [136, -332], [136, -340], [137, -345], [142, -350], [148, -351], [152, -351], [167, -351], [173, -348], [176, -344], [174, -326], [164, -307], [163, -302], [155, -301]];
const OC: P2 = [157, -330];
const INNER: P2[] = OVAL.map(([x, z]) => [OC[0] + (x - OC[0]) * 0.78, OC[1] + (z - OC[1]) * 0.8]);
const AVENUE: P2[] = [[155.6, -299], [156, -249]];
const LAWNS: P2[][] = [[[62, -252], [149.5, -252], [149.5, -296], [62, -296]], [[162.5, -252], [226, -252], [226, -294], [162.5, -294]]];
const GATE: P2 = [156, -247.6];

/** before the city is built: the main building out of the city's build, the campus's trees */
export function prepareHbtu(map: MapData): void {
  HBTU.length = 0;
  if (map.area !== AREA) return;
  const main = map.buildings.find((b) => b.pts.length === 10 && Math.abs(b.pts[0][0] - 128) < 3 && Math.abs(b.pts[0][1] + 363.1) < 3);
  if (!main) return;
  HBTU.push(main);
  map.buildings = map.buildings.filter((b) => b !== main);
  let sd = 61; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let x = 50; x < 262; x += 12) for (let z = -400; z < -250; z += 12) {
    const tx = x + rnd() * 8, tz = z + rnd() * 8;
    if (pointInPoly(tx, tz, main.pts) || lineDist(tx, tz, [...main.pts, main.pts[0]]) < 6) continue;
    if (pointInPoly(tx, tz, OVAL) || lineDist(tx, tz, [...OVAL, OVAL[0]]) < 5 || lineDist(tx, tz, AVENUE) < 8.5 || Math.abs(tz + 247.6) < 4) continue;
    if (map.buildings.some((b) => Math.abs(b.pts[0][0] - tx) < 70 && Math.abs(b.pts[0][1] - tz) < 70 && (pointInPoly(tx, tz, b.pts) || lineDist(tx, tz, [...b.pts, b.pts[0]]) < 3))) continue;
    if (map.roads.some((r) => r.pts.some((p) => Math.abs(p[0] - tx) < 150 && Math.abs(p[1] - tz) < 150) && lineDist(tx, tz, r.pts) < r.w / 2 + 2.5)) continue;
    if (LAWNS.some((l) => pointInPoly(tx, tz, l)) && rnd() < 0.5) continue;
    map.furniture.push({ t: 'tree', p: [tx, tz], src: 'hbtu' });
  }
}

/** one bay, two floors: cream wall, a round-headed opening below, a window above, white bands, red tiles at the eaves */
function bayTexture(): THREE.CanvasTexture {
  const W = 256, HH = 640, cv = document.createElement('canvas'); cv.width = W; cv.height = HH;
  const g = cv.getContext('2d')!;
  g.fillStyle = CREAM; g.fillRect(0, 0, W, HH);
  g.fillStyle = TILE; g.fillRect(0, 0, W, 44); g.fillStyle = '#8f3022'; for (let x = 0; x < W; x += 16) g.fillRect(x, 0, 2, 44);
  g.fillStyle = '#e8862a'; g.fillRect(0, 44, W, 10);
  g.fillStyle = WHITE; g.fillRect(0, 54, W, 12); g.fillRect(0, 316, W, 14); g.fillRect(0, 0 + 600, W, 40);
  g.fillStyle = WHITE; g.fillRect(0, 66, 22, 534); g.fillRect(234, 66, 22, 534);          // the pilasters
  // the upper window
  g.fillStyle = WHITE; g.fillRect(66, 104, 124, 182);
  g.fillStyle = NIGHT ? '#c9b676' : '#3a4a52'; g.fillRect(76, 114, 104, 162);
  g.fillStyle = WHITE; g.fillRect(126, 114, 4, 162); g.fillRect(76, 190, 104, 4);
  // the round-headed opening below
  g.fillStyle = WHITE; g.beginPath(); g.moveTo(54, 600); g.lineTo(54, 440); g.arc(128, 440, 74, Math.PI, 0); g.lineTo(202, 600); g.fill();
  g.fillStyle = '#5b4a3a'; g.beginPath(); g.moveTo(66, 600); g.lineTo(66, 440); g.arc(128, 440, 62, Math.PI, 0); g.lineTo(190, 600); g.fill();
  g.fillStyle = NIGHT ? '#8f7f52' : '#2c3a42'; g.fillRect(84, 450, 88, 150);
  g.fillStyle = '#7a5a3a'; g.fillRect(126, 450, 4, 150);
  g.fillStyle = 'rgba(80,60,30,0.12)'; for (let i = 0; i < 8; i++) g.fillRect(24 + i * 27, 66 + (i % 3) * 14, 3, 40 + i * 9);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class Hbtu {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): Hbtu | null { return map.area === AREA && HBTU.length ? new Hbtu(HBTU[0].pts) : null; }

  private constructor(pts: P2[]) {
    const k = this.k, g = k.geo, mb = k.mb, n = pts.length, ring = [...pts, pts[0]];
    this.group = k.group;
    // ---- the building on its footprint
    {
      const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < n; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], L = Math.hypot(bx - ax, bz - az);
        if (L < 0.6) continue;
        const nb = Math.max(1, Math.round(L / 3.5));
        pos.push(ax, 0, az, bx, 0, bz, bx, H, bz, ax, 0, az, bx, H, bz, ax, H, az); uv.push(0, 0, nb, 0, nb, 1, 0, 0, nb, 1, 0, 1);
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: bayTexture(), roughness: 0.85, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#1f1c14' : '#000000') }));
      m.castShadow = m.receiveShadow = true; this.group.add(m);
    }
    mb.polygon(pts, H - 0.2, C('#a8a08a'));
    mb.slab(ring, 1.5, H - 0.1, H + 0.12, C(TILE));                                   // the tiled eaves, standing out
    mb.slab(ring, 0.4, H + 0.12, H + 0.6, C(WHITE));
    // the porch: white columns, a pediment, the name, steps (the footprint's step to the south is the porch)
    {
      const px = 157.1, z0 = -355.5, zf = z0 + 4.4;
      mb.polygon([[px - 8, z0], [px + 8, z0], [px + 8, zf + 2], [px - 8, zf + 2]], 0.07, C('#c9c3b1'));
      for (let i = 0; i < 3; i++) g.box(px, 0.08 + i * 0.15, zf + 0.9 - i * 0.45, 12 - i * 0.6, 0.15 + i * 0.3, 1.0, '#b9b3a6');
      for (const dx of [-5.4, -1.9, 1.9, 5.4]) { g.cyl(px + dx, 0.5, zf - 0.4, 0.3, 5.9, WHITE, 12).box(px + dx, 0.6, zf - 0.4, 0.8, 0.3, 0.8, WHITE).box(px + dx, 6.3, zf - 0.4, 0.8, 0.25, 0.8, WHITE); k.solid.push([px + dx, zf - 0.4, 0.35, 6]); }
      g.box(px, 6.9, z0 + 2.0, 12.4, 0.9, 4.6, WHITE).box(px, 7.42, z0 + 2.0, 13, 0.16, 5.2, TILE);
      const sh = new THREE.Shape(); sh.moveTo(-6.4, 0); sh.lineTo(6.4, 0); sh.lineTo(0, 2.3); sh.lineTo(-6.4, 0);
      const ped = new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false });
      g.add(ped, CREAM, new THREE.Matrix4().makeTranslation(px, 7.5, zf - 0.6));
      g.add(new THREE.BoxGeometry(7.4, 0.14, 0.7), TILE, new THREE.Matrix4().makeRotationZ(0.345).setPosition(px - 3.3, 8.75, zf - 0.4));
      g.add(new THREE.BoxGeometry(7.4, 0.14, 0.7), TILE, new THREE.Matrix4().makeRotationZ(-0.345).setPosition(px + 3.3, 8.75, zf - 0.4));
      const tex = banner(1024, 128, WHITE, WHITE, [{ text: 'HARCOURT BUTLER TECHNICAL UNIVERSITY', size: 50, color: '#7a2e2a', y: 82 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 0.8), bannerMat(tex, NIGHT ? 0.35 : 0.04)); m.position.set(px, 6.9, z0 + 4.32); this.group.add(m);
      const est = banner(256, 128, CREAM, CREAM, [{ text: '1921', size: 84, color: '#7a2e2a', y: 96 }]);
      const e = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), bannerMat(est, 0.04)); e.position.set(px, 8.15, zf - 0.18); this.group.add(e);
      if (NIGHT) for (const dx of [-3.6, 3.6]) k.bulbs.add(px + dx, 6.2, z0 + 2.4, '#fff0cc', -1, 8);
    }
    // pots of flowers along the front, a hedge
    for (let x = 130; x < 186; x += 3.2) if (Math.abs(x - 157.1) > 8) { g.cyl(x, 0, -360.3, 0.28, 0.42, '#a8543c', 8, 0.2).sphere(x, 0.72, -360.3, 0.36, ['#d8437a', '#f2c41c', '#e8552f'][Math.round(x) % 3], 1, 0.8, 1); }
    // ---- the oval: its lawn, a ring of flowers, the red pillar on steps in the middle
    mb.polygon(INNER, 0.07, C('#6f9a4c'));
    { let i = 0; walkAlong([...INNER, INNER[0]], 1.0, (x, z, dx, dz) => { g.box(x, 0.16, z, 1.0, 0.32, 0.34, i++ % 2 ? WHITE : '#c2262d', -Math.atan2(dz, dx)); }, 0.5); }
    k.rings.push({ ring: [...INNER, INNER[0]], h: 0.4, thin: true });
    walkAlong([...INNER.map(([x, z]): P2 => [OC[0] + (x - OC[0]) * 0.82, OC[1] + (z - OC[1]) * 0.82]), [OC[0] + (INNER[0][0] - OC[0]) * 0.82, OC[1] + (INNER[0][1] - OC[1]) * 0.82]], 2.4, (x, z) => { k.shrub(x, z, ['#d8437a', '#f2c41c', '#e8552f'][Math.abs(Math.round(x + z)) % 3], 0.55); }, 1);
    {
      const [x, z] = OC, RD = '#a8322a';
      for (let i = 0; i < 3; i++) g.box(x, 0.15 + i * 0.3, z, 7 - i * 1.2, 0.3, 7 - i * 1.2, '#5a5f66');
      g.box(x, 4.6, z, 3.0, 7.4, 3.0, RD).box(x, 8.4, z, 3.5, 0.3, 3.5, WHITE).box(x, 9.5, z, 2.5, 1.9, 2.5, RD).box(x, 10.55, z, 3.0, 0.24, 3.0, WHITE);
      g.add(new THREE.ConeGeometry(2.2, 2.2, 4), RD, new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(x, 11.75, z));
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(x + a * 1.5, 4.6, z + b * 1.5, 0.28, 7.4, 0.28, WHITE);
      const tex = banner(512, 512, '#a8322a', WHITE, [{ text: 'एच.बी.टी.यू.', size: 76, color: WHITE, y: 150 }, { text: 'शताब्दी स्तंभ', size: 66, color: WHITE, y: 280 }, { text: '1921 – 2021', size: 60, color: WHITE, y: 400 }]);
      for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), bannerMat(tex, NIGHT ? 0.3 : 0.04)); m.position.set(x + nx * 1.52, 5.2, z + nz * 1.52); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
        g.box(x + nx * 1.52, 2.2, z + nz * 1.52, nx ? 0.05 : 1.1, 1.9, nx ? 1.1 : 0.05, '#3a2420');
      }
      k.solid.push([x, z, 3.4, 11]);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; this.palm(x + Math.cos(a) * 8.2, z + Math.sin(a) * 10.5); }
    }
    // ---- the avenue: banded royal palms, red and white kerbs, lamps
    for (const s of [-1, 1]) {
      const run: P2[] = AVENUE.map(([x, z]) => [x + s * 3.3, z]);
      let i = 0; walkAlong(run, 1.0, (x, z, dx, dz) => { g.box(x, 0.16, z, 1.0, 0.32, 0.34, i++ % 2 ? WHITE : '#c2262d', -Math.atan2(dz, dx)); }, 0.5);
      for (let z = -296; z < -254; z += 7) this.palm(155.8 + s * 5.6, z);
      for (let z = -292.5; z < -254; z += 14) k.lamp(155.8 + s * 4.4, z);
    }
    for (const l of LAWNS) { mb.polygon(l, 0.055, C('#6f9a4c')); }
    k.hedge([[64, -253.5], [148, -253.5]], 0.9, 0.9); k.hedge([[164, -253.5], [224, -253.5]], 0.9, 0.9);
    for (const [x, z] of [[120, -270], [96, -284], [190, -268], [210, -284]] as P2[]) k.bench(x, z, 0);
    // ---- the front: the arched gate with the name, black leaves, the peach wall with red piers
    {
      const [gx, gz] = GATE, PINK = '#e2a08c';
      for (const s of [-1, 1]) {
        const x = gx + s * 6.6;
        g.box(x, 3.3, gz, 2.6, 6.6, 1.6, '#f1e4c4').cyl(x - 0.7, 0.3, gz + 0.86, 0.26, 5.4, PINK, 10).cyl(x + 0.7, 0.3, gz + 0.86, 0.26, 5.4, PINK, 10).box(x, 0.15, gz + 0.86, 2.4, 0.3, 0.7, '#d9cdb4').box(x, 5.85, gz + 0.86, 2.4, 0.3, 0.7, '#d9cdb4');
        k.solid.push([x, gz, 1.5, 6.6]);
        const cx = x - s * 1.3, cz = gz - 2.6;
        for (let j = 0; j < 14; j++) g.cyl(cx, 0.1, cz + 2.1 - j * 0.33, 0.022, 2.6, '#17191b', 3);
        g.box(cx, 0.35, cz, 0.05, 0.08, 4.6, '#17191b').box(cx, 2.6, cz, 0.05, 0.08, 4.6, '#17191b');
      }
      const sh = new THREE.Shape(); sh.moveTo(-8, 0); sh.lineTo(8, 0); sh.lineTo(8, 2.5); sh.lineTo(-8, 2.5); sh.lineTo(-8, 0);
      const hole = new THREE.Path(); hole.moveTo(-5.3, -0.01); hole.quadraticCurveTo(0, 2.6, 5.3, -0.01); hole.lineTo(-5.3, -0.01); sh.holes.push(hole);
      g.add(new THREE.ExtrudeGeometry(sh, { depth: 1.2, bevelEnabled: false }), '#f1e4c4', new THREE.Matrix4().makeTranslation(gx, 6.6, gz - 0.6));
      g.box(gx, 9.25, gz, 16.6, 0.3, 1.6, PINK);
      const tex = banner(2048, 200, '#f1e4c4', '#f1e4c4', [{ text: 'हरकोर्ट बटलर प्राविधिक विश्वविद्यालय, कानपुर', size: 112, color: '#2a3a7a', y: 136 }]);
      for (const f of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.3), bannerMat(tex, NIGHT ? 0.4 : 0.04)); m.position.set(gx, 8.35, gz + f * 0.62); m.rotation.y = f > 0 ? 0 : Math.PI; this.group.add(m); }
      const no = banner(256, 128, WHITE, '#22262a', [{ text: 'GATE', size: 44, color: '#22262a', y: 52 }, { text: 'No-1', size: 44, color: '#22262a', y: 104 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), bannerMat(no, 0.04)); m.position.set(gx - 6.6, 2.6, gz + 0.82); this.group.add(m);
      for (const run of [[[50, gz], [gx - 8, gz]], [[gx + 8, gz], [256, gz]]] as P2[][]) {
        mb.slab(run, 0.3, 0, 1.7, C('#eec9a8'));
        mb.slab(run, 0.36, 1.7, 1.8, C('#c2262d'));
        walkAlong(run, 5, (x, z) => { g.box(x, 1.05, z, 0.5, 2.1, 0.5, '#c2262d'); }, 0.2);
        k.rings.push({ ring: run, h: 1.9, thin: true });
      }
    }
    k.finish();
  }

  /** a royal palm with its foot banded red and white */
  private palm(x: number, z: number): void {
    this.k.palm(x, z);
    this.k.geo.cyl(x, 0.02, z, 0.33, 0.6, '#c2262d', 10).cyl(x, 0.62, z, 0.325, 0.6, '#f6f3ea', 10).cyl(x, 1.22, z, 0.32, 0.5, '#c2262d', 10);
  }
}
