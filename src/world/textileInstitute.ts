import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { pointInPoly, type Building, type MapData, type P2 } from './types';

/*
 Government Central Textile Institute, now the Uttar Pradesh Textile Technology Institute (the sixty-fourth of
 Kanpur's places built from references, 2026-12-30), the old textile college of 1914 at Souterganj, in the
 Parmat East part. OpenStreetMap has the campus's outline, about 4.9 hectares, its drives and the footprints of
 its blocks; the twenty-one larger blocks are kept on their own footprints and given the campus's three looks by
 size, the small sheds are taken out. The real gate is on the road along the north-east side, which lies past
 this part's edge, so the gate is set back along its own drive where the player can reach it. The field's place
 and what stands along the drives are my own arrangement. The look is from frames of two visitors' videos
 (YouTube ids 6Pv2f9HMHcg, -viFPF1u7l4):

   the gate       orange walls with red pillars, a green board of the institute's name, a dark arched board
                  over the way in, iron gates standing open
   the drives     grey drives under old trees, green lamp posts, a red sign on a lawn
   the blocks     old blocks of two floors in yellow with red bands and brown windows; the main one with a red
                  canopy on thin white columns and parked cars; low white offices with red trim, the director's
                  with a gabled porch on red columns and potted plants; tall cream blocks with blue piers
   the field      a games field of worn grass with goals
*/

const AREA = 'kanpur_grid_n1_e1';
const OUTLINE: P2[] = [[492.4, 182.9], [398.9, 347.5], [519.1, 431.3], [514.3, 458.4], [577.4, 492.9], [701.4, 299.7]];
const GATE: P2 = [593.8, 297.1], GD: P2 = [0.544, -0.839], GP: P2 = [0.839, 0.544];      // the gate on its drive: GD out toward the road, GP along the wall
const DRIVES: P2[][] = [[[590, 303], [577, 323], [559, 314], [462, 262], [456, 261], [449, 271], [449, 284], [445, 294], [417, 339]], [[445, 294], [467, 310], [477, 309], [487, 305], [542, 340], [559, 314]], [[577, 323], [579, 330], [544, 387], [523, 420]]];
export const TEXTILE: Building[] = [];
let ON = false;
const cen = (p: P2[]): P2 => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
const sarea = (p: P2[]): number => p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0) / 2;
const along = (line: P2[], step: number, off: number, out: P2[]): void => { for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; for (let s = step / 2; s < l; s += step) out.push([a[0] + dx * s - dz * off, a[1] + dz * s + dx * off]); } };

/** before the city is built: the larger blocks kept on their own footprints, the sheds out, the avenues planted */
export function prepareTextileInstitute(map: MapData): void {
  TEXTILE.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const mine = map.buildings.filter((b) => { const c = cen(b.pts as P2[]); return pointInPoly(c[0], c[1], OUTLINE); });
  map.buildings = map.buildings.filter((b) => !mine.includes(b));
  for (const b of mine) { const a = Math.abs(sarea(b.pts as P2[])); if (a > 150) TEXTILE.push({ pts: b.pts, h: a > 700 ? 11.4 : a > 230 ? 7.8 : 4.6, name: '', kind: 'yes' } as unknown as Building); }
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], OUTLINE));
  const spots: P2[] = [];
  for (const d of DRIVES) { along(d, 13, 6.5, spots); along(d, 13, -6.5, spots); }
  for (let x = 404; x < 598; x += 15) for (let z = 190; z < 490; z += 15) spots.push([x + ((x * 7 + z * 3) % 9) - 4, z + ((x * 5 + z * 11) % 9) - 4]);   // old trees over the whole campus
  const kept: P2[] = [];
  for (const p of spots) { if (p[0] > 640 || !pointInPoly(p[0], p[1], OUTLINE)) continue; if (Math.hypot(p[0] - GATE[0], p[1] - GATE[1]) < 17 || Math.hypot(p[0] - 477, p[1] - 285) < 16 || Math.hypot(p[0] - 493, p[1] - 302) < 11 || Math.hypot(p[0] - 568, p[1] - 331) < 7) continue; if (kept.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 7)) continue;
    if (TEXTILE.some((b) => { const c = cen(b.pts as P2[]); return pointInPoly(p[0], p[1], b.pts as P2[]) || Math.hypot(c[0] - p[0], c[1] - p[1]) < 9 || (b.pts as P2[]).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 5); })) continue;
    if (DRIVES.some((d) => d.some((q, i) => { if (i + 1 >= d.length) return false; const b = d[i + 1], l2 = (b[0] - q[0]) ** 2 + (b[1] - q[1]) ** 2, t = Math.max(0, Math.min(1, ((p[0] - q[0]) * (b[0] - q[0]) + (p[1] - q[1]) * (b[1] - q[1])) / l2)); return Math.hypot(q[0] + (b[0] - q[0]) * t - p[0], q[1] + (b[1] - q[1]) * t - p[1]) < 4.5; }))) continue;
    if (p[0] > 478 && p[0] < 546 && p[1] > 204 && p[1] < 258) continue;                    // the field stays open
    kept.push(p); map.furniture.push({ t: 'tree', p, src: 'textile' }); }
  clearQuad([478, 206], [546, 206], [478, 258], 6);
  clearQuad([GATE[0] - GP[0] * 14 + GD[0] * 12, GATE[1] - GP[1] * 14 + GD[1] * 12], [GATE[0] + GP[0] * 8 + GD[0] * 12, GATE[1] + GP[1] * 8 + GD[1] * 12], [GATE[0] - GP[0] * 14 - GD[0] * 8, GATE[1] - GP[1] * 14 - GD[1] * 8], 6);
}

export class TextileInstitute {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): TextileInstitute | null { return map.area === AREA && ON ? new TextileInstitute() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, YEL = '#e3b23a', RED = '#c2352b', CREAM = '#ece3c6', BLUE = '#5b7fc4', WHITE = '#f1efe6', ORANGE = '#e8922e';
    this.group = k.group;
    const tex = (cv: HTMLCanvasElement): THREE.CanvasTexture => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const can = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return [cv, cv.getContext('2d')!]; };
    const face = (x: number, y: number, z: number, w: number, h: number, t: THREE.Texture, n: P2, glow = 0.06, cut = false): void => { const mat = bannerMat(t, NIGHT ? 0.5 : glow); if (cut) { mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; } else mat.side = THREE.FrontSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x + n[0] * 0.05, y, z + n[1] * 0.05); m.rotation.y = Math.atan2(n[0], n[1]); this.group.add(m); };
    // ---- the three looks: yellow with red bands, cream with blue piers, white with red trim
    const win = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fr: string): void => { c.fillStyle = fr; c.fillRect(x, y, w, h); c.fillStyle = '#3c4a52'; c.fillRect(x + 6, y + 6, w - 12, h - 12); c.fillStyle = fr; c.fillRect(x + w / 2 - 3, y, 6, h); c.fillRect(x, y + h / 2 - 3, w, 6); };
    const [yc, y2] = can(256, 520); y2.fillStyle = YEL; y2.fillRect(0, 0, 256, 520); y2.fillStyle = RED; y2.fillRect(0, 0, 256, 22); y2.fillRect(0, 246, 256, 14); y2.fillStyle = '#d6a030'; y2.fillRect(0, 22, 256, 10); y2.fillStyle = '#8f8a80'; y2.fillRect(0, 478, 256, 42); win(y2, 76, 70, 104, 130, '#7a4526'); win(y2, 76, 300, 104, 140, '#7a4526'); y2.fillStyle = 'rgba(90,60,20,0.18)'; y2.fillRect(0, 32, 256, 30); y2.fillRect(0, 260, 256, 20);
    const [cc, c2] = can(256, 760); c2.fillStyle = CREAM; c2.fillRect(0, 0, 256, 760); c2.fillStyle = BLUE; c2.fillRect(0, 0, 26, 760); c2.fillRect(230, 0, 26, 760); c2.fillRect(0, 0, 256, 18); c2.fillStyle = '#d8cfae'; for (const y of [250, 495]) c2.fillRect(26, y, 204, 12); for (const y of [60, 305, 550]) win(c2, 70, y, 116, 140, '#f4f1e8'); c2.fillStyle = '#8f8a80'; c2.fillRect(0, 730, 256, 30);
    const [wc, w2] = can(256, 300); w2.fillStyle = WHITE; w2.fillRect(0, 0, 256, 300); w2.fillStyle = RED; w2.fillRect(0, 0, 256, 16); w2.fillRect(0, 40, 256, 8); win(w2, 70, 90, 116, 130, '#8a4a22'); w2.fillStyle = '#8f8a80'; w2.fillRect(0, 276, 256, 24);
    const looks: [number, THREE.CanvasTexture, number, string, string][] = [[11.4, tex(cc), 4.2, '#9a968c', BLUE], [7.8, tex(yc), 3.9, '#8f8a80', RED], [4.6, tex(wc), 3.8, '#a8a49a', RED]];
    const mats = new Map<string, THREE.Material>();
    for (const b of TEXTILE) { const p = b.pts as P2[], sgn = Math.sign(sarea(p)) || 1, li = looks.findIndex((l) => l[0] === b.h), [H, base, bay, roof, trim] = looks[Math.max(0, li)];
      for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.5) continue; const nx = ((q[1] - a[1]) / l) * sgn, nz = (-(q[0] - a[0]) / l) * sgn, n = Math.max(1, Math.round(l / bay)), key = li + ':' + n; let mat = mats.get(key);
        if (!mat) { const t = base.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); t.needsUpdate = true; mat = bannerMat(t, NIGHT ? 0.25 : 0.06); mats.set(key, mat); }
        const m = new THREE.Mesh(new THREE.PlaneGeometry(l, H), mat); m.position.set((a[0] + q[0]) / 2 + nx * 0.03, H / 2, (a[1] + q[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); this.group.add(m); }
      mb.polygon(p, H, C(roof)); mb.slab([...p, p[0]], 0.3, H, H + 0.55, C(trim)); }
    // a block's chosen wall: its middle, its run and the way it faces
    const front = (at: P2, edge: number): { m: P2; d: P2; n: P2; l: number; ry: number } | null => { let best: Building | null = null, bd = 30; for (const b of TEXTILE) { const c = cen(b.pts as P2[]), dd = Math.hypot(c[0] - at[0], c[1] - at[1]); if (dd < bd) { bd = dd; best = b; } } if (!best) return null; const p = best.pts as P2[], sgn = Math.sign(sarea(p)) || 1, a = p[edge % p.length], q = p[(edge + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]), d: P2 = [(q[0] - a[0]) / l, (q[1] - a[1]) / l]; return { m: [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2], d, n: [d[1] * sgn, -d[0] * sgn], l, ry: -Math.atan2(d[1], d[0]) }; };
    // ---- the main block: a red canopy on thin white columns, a notice board, parked cars and motorcycles
    { const f = front([469, 298], 4); if (f) { const at = (s: number, t: number): P2 => [f.m[0] + f.d[0] * s + f.n[0] * t, f.m[1] + f.d[1] * s + f.n[1] * t];
        { const [x, z] = at(0, 3.2); g.box(x, 3.5, z, 9, 0.3, 6.4, RED, f.ry); g.box(x, 3.72, z, 8.6, 0.14, 6, '#b9b4a8', f.ry); } for (let i = 0; i < 7; i++) { const [x, z] = at(-3.9 + i * 1.3, 6.1); g.cyl(x, 0, z, 0.07, 3.4, '#f4f1e8', 6); } for (const s of [-4.2, 4.2]) { const [x, z] = at(s, 6.1); g.cyl(x, 0, z, 0.1, 3.4, '#f4f1e8', 6); k.solid.push([x, z, 0.3, 3.4]); }
        { const [x, z] = at(0, 0.06); face(x, 1.5, z, 2.4, 2.9, banner(240, 290, '#3a2a20', '#5a3a26', []), f.n, 0.03); const [bx, bz] = at(5.2, 0.08); face(bx, 1.9, bz, 2.6, 1.5, banner(520, 300, '#1f5a3a', '#7a4526', [{ text: 'सूचना पट', size: 58, color: '#f4f1e8', y: 70 }, { text: '— — — — —', size: 40, color: '#d7e6d0', y: 150 }, { text: '— — — —', size: 40, color: '#d7e6d0', y: 220 }]), f.n, 0.05); const [nx2, nz2] = at(0, 6.5); face(nx2, 3.5, nz2, 5.2, 0.5, banner(1040, 100, RED, RED, [{ text: 'MAIN BUILDING · मुख्य भवन', size: 60, color: '#ffffff', y: 52 }]), f.n, 0.08); }
        const cols = ['#f4f1e8', '#b9bcc2', '#8a1f1f'];
        for (let i = 0; i < 3; i++) { const [x, z] = at(-12 + i * 3.4 + (i > 1 ? 14 : 0), 8.5); g.box(x, 0.75, z, 1.8, 0.8, 4.1, cols[i], f.ry); g.box(x, 1.4, z, 1.6, 0.6, 2.2, '#2c3a44', f.ry); k.solid.push([x, z, 1.6, 1.6]); }
        for (let i = 0; i < 5; i++) { const [x, z] = at(-5 + i * 1.1, 8.6); g.box(x, 0.55, z, 0.35, 0.5, 1.5, ['#1c1c1e', '#8a1f1f', '#2a4a8a'][i % 3], f.ry); g.box(x, 0.95, z, 0.3, 0.14, 0.7, '#1c1c1e', f.ry); }
        mb.polygon([at(-15, 0.2), at(15, 0.2), at(15, 12), at(-15, 12)], 0.05, C('#a8a094')); } }
    // ---- the director's office: a white gabled porch on red columns, potted plants
    { const f = front([499, 293], 0); if (f) { const at = (s: number, t: number): P2 => [f.m[0] + f.d[0] * s + f.n[0] * t, f.m[1] + f.d[1] * s + f.n[1] * t];
        const [gc, c] = can(640, 300); c.clearRect(0, 0, 640, 300); c.fillStyle = WHITE; c.beginPath(); c.moveTo(0, 300); c.lineTo(0, 150); c.lineTo(320, 12); c.lineTo(640, 150); c.lineTo(640, 300); c.closePath(); c.fill(); c.strokeStyle = RED; c.lineWidth = 16; c.beginPath(); c.moveTo(0, 150); c.lineTo(320, 12); c.lineTo(640, 150); c.stroke(); c.fillStyle = '#2a4a9a'; c.textAlign = 'center'; c.font = 'bold 54px sans-serif'; c.fillText('निदेशक कक्ष', 320, 170); c.font = 'bold 40px sans-serif'; c.fillText("DIRECTOR'S OFFICE", 320, 240);
        { const [x, z] = at(0, 3.04); face(x, 4.36, z, 6.4, 3.0, tex(gc), f.n, 0.08, true); const [rx, rz] = at(0, 1.45); g.box(rx, 3.0, rz, 6.4, 0.2, 2.9, WHITE, f.ry); g.box(rx, 2.84, rz, 6.5, 0.12, 3.0, RED, f.ry); }
        for (const s of [-3, -1, 1, 3]) { const [x, z] = at(s, 2.8); g.cyl(x, 0, z, 0.16, 2.9, RED, 8); k.solid.push([x, z, 0.3, 2.9]); } { const [x, z] = at(0, 0.06); face(x, 1.2, z, 1.8, 2.4, banner(180, 240, '#5a3420', '#3a2216', []), f.n, 0.03); }
        for (let i = 0; i < 9; i++) { const [x, z] = at(-4.4 + i * 1.1, i > 2 && i < 6 ? 4.2 : 3.5); g.cyl(x, 0, z, 0.2, 0.3, '#a8552e', 8, 0.26); k.shrub(x, z, ['#d63a8a', '#f2c22a', '#e2532a'][i % 3], 0.34); } } }
    // ---- the weaving workshop's blue board on its block
    { const f = front([549, 412], 2); if (f) { const [x, z] = [f.m[0] + f.n[0] * 0.08, f.m[1] + f.n[1] * 0.08]; face(x, 4.6, z, 3.4, 1.9, banner(680, 380, '#2a4ac0', '#f4f1e8', [{ text: 'बुनाई', size: 120, color: '#ffffff', y: 130 }, { text: 'कार्यशाला', size: 120, color: '#ffffff', y: 280 }]), f.n, 0.08); } }
    // ---- the gate on its drive: orange walls, red pillars, the green board, the arched board, open iron gates
    { const G = (s: number, t: number): P2 => [GATE[0] + GP[0] * s + GD[0] * t, GATE[1] + GP[1] * s + GD[1] * t], ry = -Math.atan2(GP[1], GP[0]);
      for (const [s0, s1] of [[-17, -3.6], [3.6, 9]] as P2[]) { const run: P2[] = [G(s0, 0), G(s1, 0)]; mb.slab(run, 0.4, 0, 2.5, C(ORANGE)); mb.slab(run, 0.5, 2.5, 2.66, C(RED)); k.rings.push({ ring: run, h: 2.6, thin: true }); }
      for (const s of [-3.6, 3.6]) { const [x, z] = G(s, 0); g.box(x, 1.7, z, 0.9, 3.4, 0.9, RED, ry); g.box(x, 3.5, z, 1.1, 0.2, 1.1, '#f4f1e8', ry); k.solid.push([x, z, 0.65, 3.4]); const [hx, hz] = G(s * 0.86, -1.9); const [ic, c] = can(256, 200); c.clearRect(0, 0, 256, 200); c.strokeStyle = '#1c1c1e'; c.lineWidth = 7; c.strokeRect(4, 4, 248, 192); for (let i = 1; i < 9; i++) { c.beginPath(); c.moveTo(i * 28, 4); c.lineTo(i * 28, 196); c.stroke(); } c.beginPath(); c.moveTo(4, 100); c.lineTo(252, 100); c.stroke(); const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), bannerMat(tex(ic), 0.04)); m.material.alphaTest = 0.5; m.material.side = THREE.DoubleSide; m.position.set(hx, 1.35, hz); m.rotation.y = Math.atan2(GP[0], GP[1]) * 1 + Math.sign(s) * 0.15; this.group.add(m); }
      for (const s of [-3.6, 3.6]) { const [x, z] = G(s, 0); g.cyl(x, 3.6, z, 0.06, 1.5, '#1c1c1e', 6); }
      { const [x, z] = G(0, 0); g.box(x, 5.0, z, 7.5, 1.4, 0.06, '#1c1c1e', ry); face(x, 5.0, z, 7.4, 1.3, banner(1480, 260, '#1c1c1e', '#5a5a5e', [{ text: 'उत्तर प्रदेश वस्त्र प्रौद्योगिकी संस्थान', size: 92, color: '#f4f1e8', y: 100 }, { text: '(जी॰सी॰टी॰आई॰) कानपुर', size: 70, color: '#f4f1e8', y: 200 }]), GD, 0.1); face(x, 5.0, z, 7.4, 1.3, banner(1480, 260, '#1c1c1e', '#5a5a5e', [{ text: 'धन्यवाद · THANK YOU', size: 100, color: '#f4f1e8', y: 140 }]), [-GD[0], -GD[1]], 0.1); }
      { const [x, z] = G(-10.4, 0.26); face(x, 3.7, z, 10.5, 2.3, banner(2100, 460, '#1f8a4a', '#f4f1e8', [{ text: 'UTTAR PRADESH TEXTILE TECHNOLOGY INSTITUTE, KANPUR', size: 64, color: '#ffffff', y: 110 }, { text: '(Formerly Government Central Textile Institute)', size: 56, color: '#e6f2d8', y: 210 }, { text: 'ESTD. 1914 · Souterganj, Kanpur', size: 56, color: '#f2e24a', y: 320 }]), GD, 0.1); const [bx, bz] = G(-10.4, 0); g.box(bx, 3.7, bz, 10.7, 2.5, 0.3, '#16603a', ry); for (const ds of [-4.6, 4.6]) { const [px, pz] = G(-10.4 + ds, 0); g.cyl(px, 2.4, pz, 0.08, 0.3, '#5a5a5e', 6); } }
      mb.polygon([G(-3.2, -6), G(3.2, -6), G(3.2, 8), G(-3.2, 8)], 0.05, C('#8f8a84')); { const [x, z] = G(5.4, -2.6); g.box(x, 1.3, z, 2.2, 2.6, 2.2, WHITE, ry); g.box(x, 2.7, z, 2.7, 0.16, 2.7, RED, ry); k.solid.push([x, z, 1.5, 2.6]); } }
    // ---- the red sign on its lawn by the first turn of the drive
    { const p: P2 = [568, 331], n: P2 = [0.3, -0.954]; mb.disc(p[0], p[1], 4.2, 0.06, C('#5c8244'), 20); const [sc, c] = can(900, 240); c.clearRect(0, 0, 900, 240); c.fillStyle = RED; c.textAlign = 'center'; c.font = 'bold 170px sans-serif'; c.fillText('I ♥ UPTTI', 450, 180); face(p[0], 1.3, p[1], 5.2, 1.4, tex(sc), n, 0.12, true); g.box(p[0], 0.3, p[1], 5.2, 0.6, 0.5, '#f4f1e8', Math.atan2(n[0], n[1])); k.solid.push([p[0], p[1], 2, 1.2]); for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; k.shrub(p[0] + Math.cos(an) * 3.4, p[1] + Math.sin(an) * 3.4, ['#e2532a', '#f2c22a'][i % 2], 0.4); } }
    // ---- the games field: worn grass, goals, a bench or two
    { const F0: P2 = [512, 232], a: P2 = [0.873, 0.488], b: P2 = [-0.488, 0.873], Q = (s: number, t: number): P2 => [F0[0] + a[0] * s + b[0] * t, F0[1] + a[1] * s + b[1] * t], fry = -Math.atan2(a[1], a[0]);
      mb.polygon([Q(-30, -15), Q(30, -15), Q(30, 15), Q(-30, 15)], 0.05, C('#6a8648')); mb.polygon([Q(-12, -7), Q(12, -7), Q(12, 7), Q(-12, 7)], 0.06, C('#8a8a58'));
      for (const s of [-29, 29]) { for (const t of [-3.6, 3.6]) { const [x, z] = Q(s, t); g.cyl(x, 0, z, 0.06, 2.4, '#f4f1e8', 6); } const p0 = Q(s, -3.6), p1 = Q(s, 3.6); k.rod([p0[0], 2.4, p0[1]], [p1[0], 2.4, p1[1]], '#f4f1e8', 0.06); }
      for (const s of [-10, 10]) { const [x, z] = Q(s, 17.5); k.bench(x, z, fry); } }
    // ---- green lamp posts along the drives, benches under the trees
    { const spots: P2[] = []; for (const d of DRIVES) along(d, 34, 3.4, spots); for (const p of spots) { if (!pointInPoly(p[0], p[1], OUTLINE) || p[0] > 600 || Math.hypot(p[0] - GATE[0], p[1] - GATE[1]) < 8) continue; if (TEXTILE.some((b) => pointInPoly(p[0], p[1], b.pts as P2[]) || (b.pts as P2[]).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 2.5))) continue; k.lamp(p[0], p[1], 4.2); }
      for (const [x, z] of [[520, 300], [470, 280], [556, 352]] as P2[]) k.bench(x, z, 0.5); }
    k.finish();
  }
}
