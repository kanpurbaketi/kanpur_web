import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 Panki Panchmukhi Hanuman Mandir (the twenty-third of Kanpur's places built from references, 2026-12-28), in Panki.
 OpenStreetMap has only a point for it, in the bend of the road that passes; the temple is set between the road and
 that point on ground of about 48 by 44 m, the houses the map has there taken out, and its arrangement and every size
 are mine. The look is from frames of three visitors' videos (YouTube ids 4t76bNrhxlg, _z3drnf82ag, OQOH5PrvknA):

   the gate       on the road: pink piers and a flat arch under a stepped pyramid gable, the temple's name on it
   the lane       brick paving from the gate to the court between two tin roofs on red posts, stalls under them
                  heaped with laddoos, sweets and marigolds (their names made up)
   the court      paved, red two-floor ranges with white arches round it (one drawn bay repeated), the temple's name
                  on a board, a steel queue rail to the door
   the temple     over the range at the back two white ribbed spires side by side, red and white flags on them; a
                  white dome on a drum at one side; an old tree in the court
*/

const AREA = 'panki_10';
const O: P2 = [396.7, -133.8], U: P2 = [0.952, -0.307], V: P2 = [0.304, 0.95];     // on the road; along it; in to the temple
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
const GU = -14;                                                  // the gate and lane's line
export const PANKI: Building[] = [];
let ON = false;

/** before the city is built: the houses on the temple's ground out, own footprints and the court's tree in */
export function preparePankiTemple(map: MapData): void {
  PANKI.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * V[0] + (z - O[1]) * V[1]];
  const gone = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return u > -41 && u < 12 && v > 3.5 && v < 50; };
  map.buildings = map.buildings.filter((b) => !gone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !gone(q.p[0], q.p[1]));
  const mk = (u0: number, u1: number, v0: number, v1: number, h: number): void => { PANKI.push({ pts: [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], h, name: '', kind: 'yes' } as unknown as Building); };
  mk(-30, 2, 34, 46, 7); mk(-38, -30, 22, 46, 7); mk(2, 9, 26, 46, 7);
  map.furniture.push({ t: 'tree', p: W(-3, 27), src: 'panki' }, { t: 'tree', p: W(-34, 12), src: 'panki' }, { t: 'tree', p: W(6, 12), src: 'panki' });
}

/** one bay of the red ranges: two floors, a white arch with shade behind on each, white bands */
function bayTexture(): THREE.CanvasTexture {
  const Wd = 256, H = 512, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#b8473c'; g.fillRect(0, 0, Wd, H);
  const arch = (top: number, spring: number, base: number, dark: string): void => {
    const p = (x0: number, x1: number, t: number): void => { g.beginPath(); g.moveTo(x0, base); g.lineTo(x0, spring); g.bezierCurveTo(x0, t + 14, 128 - 30, t, 128, t); g.bezierCurveTo(128 + 30, t, x1, t + 14, x1, spring); g.lineTo(x1, base); g.closePath(); g.fill(); };
    g.fillStyle = '#f3ece0'; p(36, 220, top); g.fillStyle = dark; p(50, 206, top + 14);
  };
  arch(40, 110, 236, '#2a1c1a'); arch(290, 366, 512, '#1f1614');
  g.fillStyle = '#f3ece0'; g.fillRect(0, 0, Wd, 18); g.fillRect(0, 240, Wd, 16);
  g.fillStyle = '#8a2f28'; for (let x = 54; x < 204; x += 12) g.fillRect(x, 190, 4, 46);
  g.fillRect(50, 186, 156, 6);
  g.fillStyle = '#e8862a'; g.fillRect(0, 256, Wd, 8);
  let s = 9; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(40,20,15,${0.03 + r() * 0.07})`; g.fillRect(r() * Wd, r() * H, 6 + r() * 36, 4 + r() * 44); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class PankiTemple {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): PankiTemple | null { return map.area === AREA && ON ? new PankiTemple() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]);
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
    const face = (u: number, y: number, v: number, w: number, h: number, mat: THREE.Material, du: number, dv: number): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), [x, z] = W(u, v), nx = U[0] * du + V[0] * dv, nz = U[1] * du + V[1] * dv;
      m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    const tex = bayTexture();
    const walls = (r: P2[], y1: number): void => {
      const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < r.length; i++) { const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3.6)); pos.push(ax, 0, az, bx, 0, bz, bx, y1, bz, ax, 0, az, bx, y1, bz, ax, y1, az); uv.push(0, 0, nb, 0, nb, 1, 0, 0, nb, 1, 0, 1); }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#2a1612' : '#000000') }));
      m.castShadow = m.receiveShadow = true; this.group.add(m);
      mb.polygon(r, y1 - 0.02, C('#a8a096')); mb.slab([...r, r[0]], 0.4, y1, y1 + 0.3, C('#f3ece0')); mb.slab([...r, r[0]], 0.2, y1 + 0.3, y1 + 0.9, C('#b8473c'));
    };
    const WHITE = '#f4f1ea', GOLD = '#d8b24a', RED = '#b8473c', PINK = '#e2a79c';
    // ---- the ground: brick paving over the whole of it, a kerb along the road
    mb.polygon(rect(-39, 10, 3.6, 48), 0.04, C('#b58a78'));
    mb.polygon(rect(GU - 4.2, GU + 4.2, 3.6, 22), 0.05, C('#a8806e'));
    mb.polygon(rect(-30, 2, 22, 34), 0.05, C('#c2a08e'));
    // ---- the gate on the road
    for (const d of [-1, 1]) { box(GU + d * 4.4, 3.2, 4.4, 1.3, 6.4, 1.3, PINK); box(GU + d * 4.4, 0.4, 4.4, 1.6, 0.8, 1.6, RED); box(GU + d * 4.4, 6.55, 4.4, 1.7, 0.3, 1.7, WHITE); const [x, z] = W(GU + d * 4.4, 4.4); k.solid.push([x, z, 0.8, 6]); }
    box(GU, 7.3, 4.4, 10.8, 1.5, 1.1, PINK); box(GU, 8.15, 4.4, 11.4, 0.25, 1.5, WHITE);
    for (let i = 0; i < 6; i++) box(GU, 8.5 + i * 0.5, 4.4, 7.2 - i * 1.2, 0.5, 1.1 - i * 0.08, i % 2 ? '#d99a8e' : PINK);
    { const [x, z] = W(GU, 4.4); g.cyl(x, 11.5, z, 0.05, 1.2, GOLD, 4, 0.01); g.box(x + 0.45, 12.3, z, 0.9, 0.55, 0.02, '#c8281e', ry); }
    { const t = banner(1024, 150, '#f6d23a', '#b8281e', [{ text: 'पनकी पंचमुखी हनुमान मंदिर', size: 86, color: '#b8201a', y: 100 }]);
      face(GU, 7.3, 3.83, 9.6, 1.3, bannerMat(t, NIGHT ? 0.6 : 0.05), 0, -1); face(GU, 7.3, 4.97, 9.6, 1.3, bannerMat(t, NIGHT ? 0.6 : 0.05), 0, 1); }
    // ---- the lane's two tin roofs on red posts, the stalls under them
    const NAMES = ['बजरंग प्रसाद भंडार', 'श्री लड्डू वाले', 'संकटमोचन मिष्ठान', 'पवनपुत्र फूल माला', 'अंजनी स्वीट्स', 'रामदूत पूजा सामग्री'];
    let ni = 0;
    for (const d of [-1, 1]) {
      const uc = GU + d * 8.2;
      for (let v = 7; v <= 21; v += 3.5) for (const du of [-3.4, 3.4]) { const [x, z] = W(uc + du, v); g.cyl(x, 0, z, 0.07, 3.3, '#b8281e', 6); }
      box(uc, 3.4, 14, 7.6, 0.08, 15.6, '#8f979d'); box(uc - d * 3.6, 3.15, 14, 0.5, 0.45, 15.6, d < 0 ? '#f2c41c' : '#e8862a');
      for (const v of [8.6, 13.4, 18.2]) {
        box(uc - d * 1.2, 0.5, v, 2.6, 1, 3.6, '#d9d2c2'); box(uc - d * 1.2, 1.02, v, 2.8, 0.05, 3.8, '#6b4a30');
        const kind = (ni + (d > 0 ? 1 : 0)) % 3;
        for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const [x, z] = W(uc - d * 1.2 - 0.8 + i * 0.8, v - 1.3 + j * 0.85); if (kind === 2) g.sphere(x, 1.2, z, 0.34, j % 2 ? '#f2a81c' : '#e8862a', 1, 0.6, 1); else g.sphere(x, 1.16, z, 0.3, kind ? '#e9d9a8' : '#e6a92a', 1, 0.55, 1); }
        const t = banner(512, 128, kind === 2 ? '#1f6a3a' : '#b8201a', '#f6d23a', [{ text: NAMES[ni % NAMES.length], size: 50, color: '#fff3c0', y: 82 }]);
        face(uc + d * 3.1, 2.5, v, 3.3, 0.8, bannerMat(t, NIGHT ? 0.5 : 0.05), -d, 0);
        box(uc + d * 3.3, 1.6, v, 0.1, 3.2, 3.6, '#c9b89a');
        const [x, z] = W(uc - d * 1.2, v); k.solid.push([x, z, 1.7, 1.2]); if (NIGHT) k.bulbs.add(x, 2.9, z, '#ffe9b0', -1, 5);
        ni++;
      }
    }
    // ---- the ranges round the court, the name's board, the queue rail
    walls(rect(-30, 2, 34, 46), 7); walls(rect(-38, -30, 22, 46), 7); walls(rect(2, 9, 26, 46), 7);
    { const t = banner(1024, 170, '#f4f1ea', '#b8281e', [{ text: 'पनकी हनुमान मंदिर', size: 110, color: '#c0201a', y: 112 }]);
      face(GU, 3.75, 33.9, 9, 1.5, bannerMat(t, NIGHT ? 0.7 : 0.06), 0, -1); }
    face(GU, 1.5, 33.94, 2.4, 3, new THREE.MeshStandardMaterial({ color: '#1a1210', roughness: 0.6 }), 0, -1);
    k.rail([W(GU - 2, 24), W(GU - 2, 33.5)], 1, '#c9cdd0', false); k.rail([W(GU + 2, 24), W(GU + 2, 33.5)], 1, '#c9cdd0', false);
    for (const u of [-27, 0]) { const [x, z] = W(u, 33); g.cyl(x, 0, z, 0.06, 4.6, '#8d9399', 6).sphere(x, 4.7, z, 0.24, NIGHT ? '#fff4d0' : '#eeeeea'); if (NIGHT) k.bulbs.add(x, 4.6, z, '#ffe9b0', -1, 7); }
    // ---- the two white spires over the back range, flags; the white dome at the side
    const spire = (u: number, v: number, y0: number, r0: number, h: number): void => {
      const [x, z] = W(u, v), n = 9;
      g.box(x, y0 + 0.6, z, r0 * 2.3, 1.2, r0 * 2.3, WHITE, ry);
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, ra = r0 * (1 - Math.pow(t0, 1.6) * 0.84), rb = r0 * (1 - Math.pow(t1, 1.6) * 0.84); g.cyl(x, y0 + 1.2 + t0 * h, z, ra, h / n, i % 2 ? '#faf8f3' : '#e9e5dc', 8, rb); }
      g.sphere(x, y0 + 1.3 + h, z, r0 * 0.32, '#e8862a', 1, 0.5, 1).cyl(x, y0 + 1.4 + h, z, 0.05, 2.2, GOLD, 4, 0.02).box(x + 0.5, y0 + 3.2 + h, z, 1, 0.6, 0.02, '#c8281e', ry).box(x + 0.5, y0 + 2.7 + h, z, 1, 0.3, 0.02, '#ffffff', ry);
    };
    spire(GU - 2.6, 40, 7.9, 2.5, 9.5); spire(GU + 2.8, 40.4, 7.9, 2.1, 8);
    { const [x, z] = W(-34, 34); g.cyl(x, 7.9, z, 2.9, 1.4, WHITE, 12).sphere(x, 9.3, z, 2.8, WHITE, 1, 0.95, 1).cyl(x, 11.9, z, 0.3, 0.3, '#e8862a', 8, 0.2).cyl(x, 12.2, z, 0.05, 0.9, GOLD, 4, 0.01); }
    // ---- about the court: a hand pump, a bell post, marigold sellers' baskets, a low platform round the tree
    { const [x, z] = W(-3, 27); g.cyl(x, 0, z, 2.2, 0.5, '#c9b89a', 12).cyl(x, 0.5, z, 2.3, 0.06, RED, 12); }
    for (const [u, v] of [[-24, 26], [-21, 28.4], [-6, 31]]) { const [x, z] = W(u, v); g.cyl(x, 0, z, 0.55, 0.3, '#a8854e', 10, 0.7).sphere(x, 0.36, z, 0.62, '#f2a81c', 1, 0.4, 1); }
    { const [x, z] = W(-26, 31); g.cyl(x, 0, z, 0.05, 1.1, '#3f6a8a', 6).box(x, 1.1, z, 0.5, 0.08, 0.08, '#3f6a8a', ry).cyl(x, 0, z, 0.5, 0.08, '#9a958a', 10); }
    k.finish();
  }
}
