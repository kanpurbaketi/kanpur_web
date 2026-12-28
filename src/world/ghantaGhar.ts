import * as THREE from 'three';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import type { MapData, P2 } from './types';

/*
 Ghanta Ghar, the clock tower by Kanpur Central (the fourteenth of Kanpur's places built from references, 2026-12-28), in
 the Ghantaghar part. OpenStreetMap has no footprint for it: it stands at the point the place list gives. From frames of
 four videos of the crossing (YouTube ids ASUNBwJKkNM, YNjHPPnHC1c, fpC_bzF4mKA, sh0Rvv5INnM):

   the tower   square and slender, white with red dressings, in stages: a twin-arched window in a red frame below; a
               cornice; a door and a little red balcony; a heavy red cornice with a small balcony at each corner; a
               shuttered window; the clock, a cream face in a dark ring on each side, red brackets under it; a railed red
               gallery; a narrower top stage of twin arches; a white dome on a red neck, a red finial
   round it    a low paved island in a kerb, a yellow railing, flowering bushes, four lamps

 Its height (about 34 m to the finial) and the island are my estimate; the great bowl and the lion that stand at the
 crossing itself are not built.
*/

const AREA = 'kidwai_nagar_13';
const AT: P2 = [-446.6, -13];
const WHITE = '#f3f1ea', RED = '#c2504a', RED_D = '#a23c38';

/** before the city is built: nothing of the street's on the tower's island */
export function prepareGhantaGhar(map: MapData): void {
  if (map.area !== AREA) return;
  map.furniture = map.furniture.filter((f) => Math.hypot(f.p[0] - AT[0], f.p[1] - AT[1]) > 9);
  map.buildings = map.buildings.filter((b) => Math.hypot(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length - AT[0], b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length - AT[1]) > 8);
}

/** one face of the shaft, from 1 m to 26.5 m up: the windows, the door, the panels, drawn */
function faceTexture(): THREE.CanvasTexture {
  const W = 256, H = 1160, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!, Y = (m: number): number => (26.5 - m) * 45.5;
  g.fillStyle = WHITE; g.fillRect(0, 0, W, H);
  let s = 7; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(90,80,70,${0.02 + r() * 0.05})`; g.fillRect(r() * W, r() * H, 4 + r() * 22, 20 + r() * 120); }
  g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(18, 0, 3, H); g.fillRect(235, 0, 3, H);
  const frame = (x0: number, x1: number, m0: number, m1: number, col: string): void => { g.fillStyle = col; g.fillRect(x0, Y(m1), x1 - x0, Y(m0) - Y(m1)); };
  const archPane = (x0: number, x1: number, m0: number, m1: number, col: string): void => { const top = Y(m1), base = Y(m0), rr = (x1 - x0) / 2; g.fillStyle = col; g.beginPath(); g.moveTo(x0, base); g.lineTo(x0, top + rr); g.arc(x0 + rr, top + rr, rr, Math.PI, 0); g.lineTo(x1, base); g.closePath(); g.fill(); };
  // the lowest stage: a twin-arched window in a red frame
  frame(76, 180, 3.5, 6.7, RED); frame(82, 174, 3.65, 6.55, '#f0e6dc');
  archPane(88, 124, 3.8, 6.3, '#c9908a'); archPane(132, 168, 3.8, 6.3, '#c9908a');
  g.strokeStyle = 'rgba(90,40,36,0.5)'; g.lineWidth = 1.5; for (let y = Y(6); y < Y(3.8); y += 9) { g.beginPath(); g.moveTo(88, y); g.lineTo(168, y); g.stroke(); }
  // the second: a red panel, a door, a little red screen over it
  frame(78, 178, 9.9, 15.2, RED); frame(84, 172, 10.05, 15.05, WHITE);
  frame(100, 156, 10.6, 13.2, '#8a5a3a'); frame(126, 130, 10.6, 13.2, '#5a3a24'); frame(96, 160, 13.2, 13.45, RED_D);
  frame(96, 160, 13.8, 14.7, RED); g.fillStyle = WHITE; for (let x = 102; x < 158; x += 10) g.fillRect(x, Y(14.55), 5, Y(13.95) - Y(14.55));
  // the third: a shuttered window in a red frame
  frame(92, 164, 17.4, 20, RED); frame(98, 158, 17.55, 19.85, '#8a5a3a'); frame(126, 130, 17.55, 19.85, '#5a3a24');
  frame(86, 170, 20, 20.25, RED_D);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function clockTexture(): THREE.CanvasTexture {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#2b2622'; g.beginPath(); g.arc(128, 128, 127, 0, 7); g.fill();
  g.fillStyle = NIGHT ? '#fff3d0' : '#f1e8d2'; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.fill();
  g.fillStyle = '#1c1a18';
  for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate((i / 12) * Math.PI * 2); g.fillRect(-4, -100, 8, i % 3 ? 16 : 28); g.restore(); }
  for (const [a, l, w] of [[1.05, 58, 10], [4.2, 86, 6]]) { g.save(); g.translate(128, 128); g.rotate(a); g.fillRect(-w / 2, -l, w, l + 10); g.restore(); }
  g.beginPath(); g.arc(128, 128, 9, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class GhantaGhar {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): GhantaGhar | null { return map.area === AREA ? new GhantaGhar() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, [x, z] = AT, HW = 2.8;
    this.group = k.group;
    // ---- the island: paving in a kerb, a yellow railing, bushes, lamps
    mb.disc(x, z, 7.4, 0.2, C('#c4beb1'), 28);
    const ring = (r: number, n = 28): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => [x + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * r]);
    mb.slab(ring(7.4), 0.35, 0, 0.3, C('#8f8f8f'));
    k.rail(ring(7.1), 1.0, '#f2c41c');
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; k.shrub(x + Math.cos(a) * 5.6, z + Math.sin(a) * 5.6, i % 2 ? '#d8437a' : '#f2a020', 0.7); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; k.lamp(x + Math.cos(a) * 6.3, z + Math.sin(a) * 6.3, 4); }
    // ---- the tower: red steps, the shaft with its drawn faces, cornices, balconies, the clock, the gallery, the top stage, the dome
    for (let i = 0; i < 3; i++) g.box(x, 0.2 + i * 0.27 + 0.135, z, 8.2 - i * 1.1, 0.27, 8.2 - i * 1.1, i % 2 ? RED_D : '#b5604c');
    g.box(x, 13.75, z, HW * 2 - 0.04, 25.5, HW * 2 - 0.04, WHITE);
    const face = new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: 0.8, emissive: new THREE.Color(NIGHT ? '#2a2824' : '#000000') });
    const clock = new THREE.MeshStandardMaterial({ map: clockTexture(), roughness: 0.5, emissive: new THREE.Color(NIGHT ? '#8a7a4a' : '#000000') });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2, nx = Math.sin(a), nz = Math.cos(a), tx = Math.cos(a), tz = -Math.sin(a);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 25.5), face); m.position.set(x + nx * HW, 13.75, z + nz * HW); m.rotation.y = a; m.castShadow = true; this.group.add(m);
      const c = new THREE.Mesh(new THREE.CircleGeometry(1.3, 32), clock); c.position.set(x + nx * (HW + 0.07), 23.9, z + nz * (HW + 0.07)); c.rotation.y = a; this.group.add(c);
      g.box(x + nx * (HW + 0.03), 23.9, z + nz * (HW + 0.03), 3, 3, 0.06, '#e9e2cf', a);                 // the clock's panel
      // the little balconies on the door and the shuttered window; the brackets under the clock
      for (const [y, w] of [[10.45, 2.1], [17.3, 1.8]]) g.box(x + nx * (HW + 0.4), y, z + nz * (HW + 0.4), w, 0.2, 0.8, RED_D, a).box(x + nx * (HW + 0.76), y + 0.45, z + nz * (HW + 0.76), w, 0.75, 0.08, RED, a);
      for (const d of [-1.7, 1.7]) g.box(x + nx * (HW + 0.25) + tx * d, 22.1, z + nz * (HW + 0.25) + tz * d, 0.7, 0.7, 0.5, RED, a);
      // a small balcony at each corner on the heavy cornice
      const cx = x + (nx + tx) * (HW + 0.35), cz = z + (nz + tz) * (HW + 0.35);
      g.box(cx, 16.75, cz, 1.3, 0.9, 1.3, RED, a).box(cx, 17.25, cz, 1.45, 0.12, 1.45, RED_D, a);
      // the gallery's rail
      g.box(x + nx * 3.25, 27.25, z + nz * 3.25, 6.6, 0.12, 0.1, RED, a);
      for (let j = -3; j <= 3; j++) g.box(x + nx * 3.25 + tx * j, 26.9, z + nz * 3.25 + tz * j, 0.1, 0.7, 0.1, RED, a);
      // the top stage: twin arches in a red frame on each face
      g.box(x + nx * 2.31, 28.7, z + nz * 2.31, 2.6, 2.5, 0.06, RED, a);
      for (const d of [-0.6, 0.6]) g.box(x + nx * 2.35 + tx * d, 28.6, z + nz * 2.35 + tz * d, 0.85, 1.9, 0.06, '#2a2420', a).cyl(x + nx * 2.33 + tx * d, 29.3, z + nz * 2.33 + tz * d, 0.43, 0.5, '#2a2420', 8, 0.2);
      // the corner knobs on the top cornice
      g.sphere(x + (nx + tx) * 2.6, 31.2, z + (nz + tz) * 2.6, 0.26, RED_D);
    }
    for (const [y, w, h, col] of [[1.5, 6.1, 0.5, RED_D], [9, 6.4, 0.5, RED], [9.4, 6.0, 0.25, WHITE], [16, 7.1, 0.6, RED], [16.5, 6.5, 0.3, RED_D], [21.4, 6.0, 0.25, RED], [26.3, 7.0, 0.5, RED], [26.6, 6.3, 0.2, WHITE]] as [number, number, number, string][]) g.box(x, y, z, w, h, w, col);
    g.box(x, 28.6, z, 4.6, 4, 4.6, WHITE).box(x, 30.75, z, 5.5, 0.4, 5.5, RED).box(x, 31.05, z, 5.0, 0.2, 5.0, WHITE);
    g.cyl(x, 31.15, z, 2.0, 0.6, RED, 16).sphere(x, 31.75, z, 2.15, WHITE, 1, 0.95, 1).cyl(x, 33.6, z, 0.3, 0.4, RED, 8).sphere(x, 34.15, z, 0.24, RED).cyl(x, 34.3, z, 0.05, 0.9, RED_D, 4, 0.01);
    if (NIGHT) { k.bulbs.add(x, 28.6, z, '#ffe2a8', -1, 10); k.bulbs.add(x, 34.6, z, '#ff6a5a', 0.5, 5); }
    k.solid.push([x, z, 4.4, 30]);
    k.finish();
  }
}
