import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type MapData, type P2 } from './types';

/*
 The Jain Glass Temple (the forty-sixth of Kanpur's places built from references, 2026-12-29), Kanch ka Mandir,
 Shri Dharmanath Swami's temple in Maheshwari Mohal behind Kamla Tower, in the Chowk part. OpenStreetMap has
 nothing of it and I found no coordinates for it, so its place is an estimate: a plot of 24 by 24 m in the old
 city's lanes south-west of Nayaganj, the houses the map has on it taken out. The arrangement is my own; the look
 is from frames of three visitors' videos (YouTube ids Gm7iSgT11NY, tmo1KHcoZvc, Z0ftlKL-uI4):

   the street wall   dark polished granite below, above it white walls worked all over in blue and green glass
                     mosaic with carved window boxes, the doorway in the granite with a round emblem over it
   the court         a small garden: potted palms, a clipped arch, white figures on pedestals, a painted figure
                     of a turbaned flute player
   the hall          open to the court: a marble floor, pillars banded in red, white and mirror, cusped arches,
                     walls and ceiling of coloured glass, the gilded shrine with the seated image, painted panels
                     of elephants either side, brass lamps
 The hall is left open so it can be walked into.
*/

const AREA = 'kidwai_nagar_7';
const W = (u: number, v: number): P2 => [85 + u, 357 - v];                   // u east, v north
const H = 12, DOOR = -6.5;
let ON = false;

/** before the city is built: the houses on the temple's plot and on the way in taken out */
export function prepareJainGlassTemple(map: MapData): void {
  ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const inZone = (x: number, z: number): boolean => { const u = x - 85, v = 357 - z; return (Math.abs(u) < H + 3 && Math.abs(v) < H + 3) || (Math.abs(u - DOOR) < 6 && v < -H && v > -H - 9); };
  map.buildings = map.buildings.filter((b) => !inZone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  clearQuad(W(-H - 2, -H - 9), W(H + 2, -H - 9), W(-H - 2, H + 2));
}

function mosaic(w: number, h: number, seed: number, panels = true): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!; let sd = seed; const r = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  c.fillStyle = '#eef0ec'; c.fillRect(0, 0, w, h); const T = ['#2a62b8', '#1f8a6a', '#3fb0c8', '#c2262d', '#f2c41c', '#ffffff', '#8fd0e0'];
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) if (r() < 0.55) { c.fillStyle = T[Math.floor(r() * (r() < 0.8 ? 3 : 7))]; c.fillRect(x + 1, y + 1, 6, 6); }
  if (panels) for (let x = 64; x < w; x += 128) for (let y = 64; y < h; y += 128) { c.fillStyle = '#f4f6f2'; c.beginPath(); c.arc(x, y, 40, 0, 7); c.fill(); c.strokeStyle = '#1f8a6a'; c.lineWidth = 6; c.stroke(); c.fillStyle = '#2a62b8'; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; c.beginPath(); c.ellipse(x + Math.cos(a) * 20, y + Math.sin(a) * 20, 12, 5, a, 0, 7); c.fill(); } c.fillStyle = '#f2c41c'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export class JainGlassTemple {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): JainGlassTemple | null { return map.area === AREA && ON ? new JainGlassTemple() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, GRAN = '#3f4246', MARB = '#e9e6de';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, 0); };
    const plane = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, face: 's' | 'n' | 'e' | 'w', glow = 0.12): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.55 : glow)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face]; this.group.add(m); };
    const thin = (a: P2, b: P2, h: number): void => { k.rings.push({ ring: [W(a[0], a[1]), W(b[0], b[1])], h, thin: true }); };
    const tex = (rx: number, ry: number, seed: number): THREE.CanvasTexture => { const t = mosaic(512, 512, seed); t.repeat.set(rx, ry); return t; };
    // ---- the ground: the way in from the lane, the court's paving, the hall's marble floor
    mb.polygon([W(DOOR - 3, -H - 8), W(DOOR + 3, -H - 8), W(DOOR + 3, -H), W(DOOR - 3, -H)], 0.05, C('#a9a297')); mb.polygon([W(-H, -H), W(H, -H), W(H, H), W(-H, H)], 0.06, C('#d8d2c4'));
    mb.polygon([W(-0.5, -H + 0.4), W(H - 0.4, -H + 0.4), W(H - 0.4, H - 0.4), W(-0.5, H - 0.4)], 0.3, C(MARB)); box(5.5, 0.15, 0, 11.6, 0.3, 23.2, '#d8d4ca'); for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2) mb.polygon([W(-0.5 + i * 1.9, -11.4 + j * 1.9), W(1.4 + i * 1.9, -11.4 + j * 1.9), W(1.4 + i * 1.9, -9.5 + j * 1.9), W(-0.5 + i * 1.9, -9.5 + j * 1.9)], 0.31, C('#cfd6da'));
    // ---- the street wall on the south: granite below, glass mosaic above with window boxes, the doorway and its emblem; the other three walls
    for (const [u0, u1] of [[-H, DOOR - 1.3], [DOOR + 1.3, H]]) { box((u0 + u1) / 2, 1.7, -H, u1 - u0, 3.4, 0.5, GRAN); thin([u0, -H], [u1, -H], 9.6); } box(DOOR, 3.0, -H, 2.6, 0.8, 0.5, GRAN);
    box(0, 6.5, -H, H * 2, 6.2, 0.5, '#eef0ec'); plane(0, 6.5, -H - 0.27, H * 2, 6.2, tex(4, 1, 5), 's'); plane(0, 6.5, -H + 0.27, H * 2, 6.2, tex(4, 1, 6), 'n'); box(0, 9.75, -H, H * 2 + 0.6, 0.3, 0.9, '#1f8a6a'); box(0, 3.45, -H - 0.1, H * 2 + 0.3, 0.2, 0.8, '#d8d4ca');
    for (const u of [-9, -1.5, 4, 9.5]) { box(u, 6.6, -H - 0.55, 2.2, 2.6, 0.7, '#f4f6f2'); box(u, 6.7, -H - 0.92, 1.4, 1.6, 0.06, NIGHT ? '#e8c874' : '#27323a'); box(u, 8.05, -H - 0.55, 2.6, 0.25, 1.0, '#2a62b8'); box(u, 5.2, -H - 0.55, 2.6, 0.25, 1.0, '#1f8a6a'); }
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = '#3fb0c8'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.strokeStyle = '#f2c41c'; c.lineWidth = 12; c.stroke(); c.fillStyle = '#ffffff'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('काँच का', 128, 110); c.fillText('जैन मन्दिर', 128, 160); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const mat = bannerMat(t, NIGHT ? 0.6 : 0.12); mat.alphaTest = 0.5; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), mat), [x, z] = W(DOOR, -H - 0.3); m.position.set(x, 4.4, z); this.group.add(m); }
    plane(DOOR + 4.4, 1.9, -H - 0.27, 2.6, 1.3, banner(768, 384, '#f4f1e8', '#8a1f2a', [{ text: 'श्री धर्मनाथ स्वामी', size: 64, color: '#8a1f2a', y: 90 }, { text: 'जैन श्वेताम्बर मन्दिर', size: 64, color: '#8a1f2a', y: 175 }, { text: 'JAIN GLASS TEMPLE', size: 50, color: '#1f3a5f', y: 260 }, { text: 'कृपया जूते बाहर उतारें', size: 40, color: '#3a3d40', y: 340 }]), 's');
    for (const [a, b] of [[[-H, -H], [-H, H]], [[-H, H], [H, H]], [[H, H], [H, -H]]] as [P2, P2][]) { const um = (a[0] + b[0]) / 2, vm = (a[1] + b[1]) / 2, alongU = a[1] === b[1]; box(um, 4.8, vm, alongU ? H * 2 : 0.5, 9.6, alongU ? 0.5 : H * 2, '#e9e4d6'); thin(a, b, 9.6); }
    plane(-H + 0.27, 4.8, 0, H * 2, 9.6, tex(4, 2, 9), 'e'); 
    // ---- the hall: pillars banded in red, white and mirror, cusped arches, glass walls and ceiling, the roof
    { const PU = [0.4, 5.6, 10.6], PV = [-10.6, -3.6, 3.6, 10.6], top = 5.6;
      for (const u of PU.slice(0, 2)) for (const v of PV) { const [x, z] = W(u, v); g.cyl(x, 0.3, z, 0.42, 0.5, '#c9a23a', 8); for (let i = 0; i < 9; i++) g.cyl(x, 0.8 + i * 0.5, z, 0.3, 0.5, ['#c2262d', '#f4f6f2', '#9fd8e8'][i % 3], 10); g.cyl(x, 5.3, z, 0.46, 0.3, '#c9a23a', 8); k.solid.push([x, z, 0.4, 6]); }
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d')!; c.fillStyle = '#eef0ec'; c.fillRect(0, 0, 256, 128); for (let y = 0; y < 128; y += 8) for (let x = 0; x < 256; x += 8) if ((x * 7 + y * 13) % 5 < 2) { c.fillStyle = ['#c2262d', '#2a62b8', '#1f8a6a', '#f2c41c'][(x + y) / 8 % 4 | 0]; c.fillRect(x + 1, y + 1, 6, 6); }
      c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(16, 128); c.lineTo(16, 84); for (let j = 0; j < 5; j++) c.arc(16 + 22.4 * (2 * j + 1), 84 - Math.sin(((j + 0.5) / 5) * Math.PI) * 44, 22.4, Math.PI, 0); c.lineTo(240, 128); c.fill();
      const at = new THREE.CanvasTexture(cv); at.colorSpace = THREE.SRGBColorSpace; const arch = (u: number, v: number, w: number, face: 'e' | 's'): void => { const mat = bannerMat(at, NIGHT ? 0.5 : 0.1); mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.4), mat), [x, z] = W(u, v); m.position.set(x, top - 1.2, z); m.rotation.y = face === 'e' ? Math.PI / 2 : 0; this.group.add(m); };
      for (const u of PU.slice(0, 2)) for (let i = 0; i < 3; i++) arch(u, (PV[i] + PV[i + 1]) / 2, PV[i + 1] - PV[i], 'e'); for (const v of PV.slice(1, 3)) arch(3.0, v, 5.2, 's');
      box(5.5, top + 0.3, 0, 12, 0.6, 23.6, '#e9e4d6'); box(5.5, top + 0.75, 0, 12.6, 0.3, 24.2, '#1f8a6a'); { const t = tex(3, 6, 21); const m = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 23.2), bannerMat(t, NIGHT ? 0.5 : 0.18)), [x, z] = W(5.5, 0); m.position.set(x, top - 0.02, z); m.rotation.x = Math.PI / 2; this.group.add(m); }
      plane(H - 0.27, 2.95, 0, 23.2, 5.3, tex(5, 1, 31), 'w', 0.18); plane(5.5, 2.95, H - 0.27, 11.6, 5.3, tex(3, 1, 33), 's', 0.18); plane(5.5, 2.95, -H + 0.3, 11.6, 5.3, tex(3, 1, 35), 'n', 0.18);
      // the shrine on the east wall: a gilded doorway, the seated image, painted elephants either side, brass lamps
      box(H - 0.9, 2.5, 0, 1.2, 4.4, 3.4, '#c9a23a'); box(H - 1.2, 2.3, 0, 0.7, 3.4, 2.2, '#f2d98a'); box(H - 0.9, 4.95, 0, 1.6, 0.5, 4.0, '#c2262d'); { const [x, z] = W(H - 1.5, 0); g.box(x, 0.9, z, 1.2, 1.2, 1.8, '#e9e6de', 0); g.sphere(x, 1.9, z, 0.5, '#f4f1e8', 1, 0.6, 1.5).sphere(x, 2.4, z, 0.42, '#f4f1e8', 0.9, 1.2, 1.1).sphere(x, 3.05, z, 0.26, '#f4f1e8'); g.cyl(x, 3.3, z, 0.3, 0.08, '#c9a23a', 10); k.solid.push([x, z, 1.4, 4]); if (NIGHT) k.bulbs.add(x - 0.6, 5.2, z, '#ffd890', -1, 8); }
      for (const s of [-1, 1]) { const cv2 = document.createElement('canvas'); cv2.width = 256; cv2.height = 256; const d = cv2.getContext('2d')!; d.fillStyle = '#3fb0c8'; d.fillRect(0, 0, 256, 256); d.strokeStyle = '#f2c41c'; d.lineWidth = 12; d.strokeRect(6, 6, 244, 244); d.fillStyle = '#e9e6de'; d.beginPath(); d.ellipse(128, 140, 70, 46, 0, 0, 7); d.fill(); d.beginPath(); d.arc(128 + s * 66, 110, 30, 0, 7); d.fill(); d.fillRect(80, 160, 18, 60); d.fillRect(150, 160, 18, 60); d.fillRect(128 + s * 84, 110, 10, 70); d.fillStyle = '#c2262d'; d.fillRect(96, 96, 64, 44); d.fillStyle = '#f2c41c'; d.fillRect(104, 104, 48, 28);
        const t = new THREE.CanvasTexture(cv2); t.colorSpace = THREE.SRGBColorSpace; plane(H - 0.3, 1.8, s * 4.4, 2.6, 2.6, t, 'w', 0.2); const [x, z] = W(H - 3.2, s * 2.4); g.cyl(x, 0.3, z, 0.25, 0.1, '#c9a23a', 8).cyl(x, 0.4, z, 0.04, 1.5, '#c9a23a', 6).cyl(x, 1.9, z, 0.2, 0.06, '#c9a23a', 8); if (NIGHT) k.bulbs.add(x, 2.1, z, '#ffb060', -1, 4); }
      { const [x, z] = W(4, 0); g.box(x, 0.5, z, 1.6, 0.4, 0.9, '#c9a23a', 0); } }
    // ---- the court: potted palms, a clipped arch, white figures on pedestals, the painted flute player
    for (const [u, v] of [[-10, -9], [-10, 9], [-3, 9], [-10, 0], [-2.5, -9.5]] as P2[]) { const [x, z] = W(u, v); g.cyl(x, 0.06, z, 0.5, 0.7, '#a8553f', 8, 0.65); k.palm(x, z); }
    for (const [u, v] of [[-7, 6], [-5, -4]] as P2[]) { const [x, z] = W(u, v); g.box(x, 0.6, z, 0.9, 1.1, 0.9, '#e9e6de', 0); g.cyl(x, 1.15, z, 0.2, 1.1, '#f4f6f2', 8, 0.16).sphere(x, 2.45, z, 0.2, '#f4f6f2'); k.solid.push([x, z, 0.6, 2.6]); }
    { const [x, z] = W(-7, 0); g.box(x, 0.3, z, 1.4, 0.5, 1.4, '#d8d4ca', 0); g.cyl(x, 0.55, z, 0.34, 1.0, '#c2262d', 8, 0.3).cyl(x, 1.55, z, 0.34, 0.8, '#f2c41c', 8, 0.28).sphere(x, 2.6, z, 0.26, '#f4f1e8').sphere(x, 2.92, z, 0.34, '#f2a81c', 1, 0.7, 1); k.rod([x - 0.3, 2.45, z + 0.3], [x + 0.35, 2.55, z + 0.3], '#6b4630', 0.03); k.solid.push([x, z, 0.8, 3]); }
    { const [x, z] = W(-6.5, -8.5); g.add(new THREE.TorusGeometry(1.5, 0.35, 6, 12, Math.PI), '#3f7a34', new THREE.Matrix4().makeTranslation(x, 1.2, z)); for (const d of [-1.5, 1.5]) g.box(x + d, 0.6, z, 0.7, 1.2, 0.7, '#3f7a34', 0); }
    for (const [u, v] of [[-4, 3], [-9, -5], [-4, 7]] as P2[]) { const [x, z] = W(u, v); k.shrub(x, z, ['#c2262d', '#f2c41c', '#e86aa0'][Math.abs(u) % 3], 0.5); }
    if (NIGHT) for (const [u, v] of [[-6, 0], [3, -6], [3, 6]] as P2[]) { const [x, z] = W(u, v); k.bulbs.add(x, 4.6, z, '#fff2d0', -1, 10); }
    k.finish();
  }
}
