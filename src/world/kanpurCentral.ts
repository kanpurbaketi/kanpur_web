import * as THREE from 'three';
import { walkAlong } from './city';
import { Geo, banner, bannerMat, litMat } from './geo';
import { makeGroundMaterial } from './ground';
import { MeshBuilder } from './meshBuilder';
import { NIGHT } from './night';
import { signedArea, type Building, type MapData, type P2 } from './types';

/*
 Kanpur Central (the sixth of Kanpur's places built from references, 2026-12-28), in the Ghantaghar part. From frames of
 two videos of the station (YouTube: "Information about kanpur central railway station", "Kanpur Central | kanpur ki
 galiyan") and OpenStreetMap: the station building's footprint on the cantonment side, kept exactly, and the platforms.

   the building    two floors of red brick with cream dressings: cusped arches along both floors (one drawn bay repeated),
                   a cream parapet; white ribbed domes all along its roof, a great one on a tall drum over the middle with
                   a smaller pair beside it, more on eight-sided turrets down the wings; its name over the porch
   the platforms   a long shallow roof down each on posts banded blue, white and red; the yellow name boards
                   (कानपुर सेंट्रल / KANPUR CENTRAL); a steel footbridge over the tracks from the building
   the forecourt   paving before the porch, lamp standards, the flag

 Trains and people are not drawn here; the Ghanta Ghar tower in the same part is still the stand-in (no clear frame of it).
*/

const AREA = 'kidwai_nagar_13';
export const KANPUR_CENTRAL: Building[] = [];
const BRICK = '#a8493a', CREAM = '#efe6cf', WHITE = '#f4f1e8';
const C = (h: string): THREE.Color => new THREE.Color(h);
const centre = (pts: P2[]): P2 => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
const isStation = (b: Building): boolean => { const [x, z] = centre(b.pts); return Math.hypot(x + 259, z - 367) < 12 && b.pts.length >= 10; };

export function clearKanpurCentral(map: MapData): void {
  if (map.area !== AREA) return;
  KANPUR_CENTRAL.splice(0, KANPUR_CENTRAL.length, ...map.buildings.filter(isStation));
  map.buildings = map.buildings.filter((b) => !isStation(b));
}

/** one bay, both floors: red brick, a cusped arch below (the arcade in shade), a cusped window above, cream bands */
function bayTexture(): THREE.CanvasTexture {
  const W = 256, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = BRICK; g.fillRect(0, 0, W, H);
  let s = 5; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let y = 0; y < H; y += 9) for (let x = (y / 9) % 2 ? -13 : 0; x < W; x += 26) { const v = r(); g.fillStyle = v < 0.25 ? '#9a4033' : v < 0.5 ? '#b55444' : BRICK; g.fillRect(x + 1, y + 1, 24, 7); }
  const cusped = (cx: number, top: number, w: number, bottom: number, fill: string, rim: number): void => {
    for (const [grow, col] of [[rim, CREAM], [0, fill]] as const) {
      const hw = w / 2 + grow;
      g.fillStyle = col; g.beginPath(); g.moveTo(cx - hw, bottom); g.lineTo(cx - hw, top + hw * 0.7);
      for (let i = 0; i < 5; i++) { const a0 = Math.PI - (i / 5) * Math.PI, a1 = Math.PI - ((i + 1) / 5) * Math.PI, am = (a0 + a1) / 2; g.quadraticCurveTo(cx + Math.cos(am) * hw * 1.12, top + hw * 0.7 - Math.sin(am) * hw * 1.02, cx + Math.cos(a1) * hw, top + hw * 0.7 - Math.sin(a1) * hw * 0.82); }
      g.lineTo(cx + hw, bottom); g.fill();
    }
  };
  cusped(128, 300, 150, 498, '#2b2622', 12);                        // the arcade's arch
  g.fillStyle = '#4a3a30'; g.fillRect(96, 400, 64, 98);
  cusped(128, 70, 96, 214, '#3a3a3c', 10);                          // the upper window
  g.strokeStyle = CREAM; g.lineWidth = 3; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(80 + i * 24, 96); g.lineTo(80 + i * 24, 214); g.stroke(); } g.beginPath(); g.moveTo(80, 150); g.lineTo(176, 150); g.stroke();
  g.fillStyle = CREAM; g.fillRect(0, 236, W, 22); g.fillRect(0, 0, W, 26); g.fillRect(0, 498, W, 14);       // the floor band, the cornice, the foot
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, 258, W, 5); g.fillRect(0, 26, W, 5);
  for (const x of [0, 236]) { g.fillStyle = CREAM; g.fillRect(x, 26, 20, 472); g.fillStyle = BRICK; g.fillRect(x + 4, 40, 12, 190); g.fillRect(x + 4, 270, 12, 220); }     // the piers, a red panel in each
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class KanpurCentral {
  readonly group = new THREE.Group();

  static make(map: MapData): KanpurCentral | null { return map.area === AREA && KANPUR_CENTRAL.length ? new KanpurCentral(map) : null; }

  private constructor(map: MapData) {
    const mb = new MeshBuilder(), g = new Geo(), solid: [number, number, number, number][] = [];
    const b = KANPUR_CENTRAL[0], pts = signedArea(b.pts) > 0 ? b.pts : [...b.pts].reverse(), n = pts.length, H = 11.5;
    // ---- the walls
    const pos: number[] = [], uv: number[] = [], nor: number[] = [];
    for (let i = 0; i < n; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), bays = Math.max(1, Math.round(L / 4.6));
      pos.push(ax, 0.4, az, bx, 0.4, bz, bx, H, bz, ax, 0.4, az, bx, H, bz, ax, H, az);
      uv.push(0, 0, bays, 0, bays, 1, 0, 0, bays, 1, 0, 1);
      for (let q = 0; q < 6; q++) nor.push((bz - az) / L, 0, -(bx - ax) / L);
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const walls = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: bayTexture(), roughness: 0.88, side: THREE.DoubleSide }));
    walls.castShadow = walls.receiveShadow = true;
    const ring = [...pts, pts[0]];
    mb.slab(ring, 0.6, 0, 0.4, C('#cfc6b0'));
    mb.slab(ring, 0.8, H, H + 0.35, C(CREAM));
    mb.slab(ring, 0.3, H + 0.35, H + 1.2, C(BRICK));
    mb.slab(ring, 0.42, H + 1.2, H + 1.34, C(CREAM));
    mb.polygon(pts, H + 0.2, C('#8d877b'));
    walkAlong(ring, 4.6, (x, z) => g.box(x, H + 1.7, z, 0.5, 0.7, 0.5, CREAM).sphere(x, H + 2.2, z, 0.3, WHITE), 0.1);       // little finials along the parapet

    // ---- the building's long line (its two far ends), the side that faces the forecourt
    let a0 = pts[0], a1 = pts[1], far = 0;
    for (const p of pts) for (const q of pts) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > far) { far = d; a0 = p; a1 = q; } }
    if (a0[0] > a1[0]) [a0, a1] = [a1, a0];
    const ux = (a1[0] - a0[0]) / far, uz = (a1[1] - a0[1]) / far, [cx, cz] = centre(pts);
    let fx = -uz, fz = ux; if (fz < 0) { fx = -fx; fz = -fz; }                    // the front: towards the south (the cantonment side)
    const porch = pts.reduce((best, p) => ((p[0] - cx) * fx + (p[1] - cz) * fz > (best[0] - cx) * fx + (best[1] - cz) * fz ? p : best), pts[0]);
    const along = (porch[0] - cx) * ux + (porch[1] - cz) * uz + 11 * (Math.abs((porch[0] - cx) * ux + (porch[1] - cz) * uz) > 0 ? 0 : 1);
    const mx = cx + ux * along, mz = cz + uz * along;                             // the middle, behind the porch
    const dome = (x: number, z: number, base: number, r: number, drum: number): void => {
      g.cyl(x, base, z, r * 1.05, 0.5, CREAM, 8).cyl(x, base + 0.5, z, r * 0.92, drum, BRICK, 8);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; g.box(x + Math.sin(a) * r * 0.86, base + 0.5 + drum * 0.5, z + Math.cos(a) * r * 0.86, r * 0.34, drum * 0.7, 0.1, '#2b2622', a); }
      g.cyl(x, base + 0.5 + drum, z, r * 1.12, 0.3, CREAM, 12).sphere(x, base + 0.8 + drum + r * 0.72, z, r, WHITE, 1, 1.08, 1);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.sphere(x + Math.sin(a) * r * 0.5, base + 0.8 + drum + r * 0.72, z + Math.cos(a) * r * 0.5, r * 0.56, '#e9e5da', 0.22, 1.86, 0.22); }     // the ribs
      g.cyl(x, base + 0.8 + drum + r * 1.75, z, 0.12, r * 0.5, '#b08a3a', 5, 0.02).sphere(x, base + 0.8 + drum + r * 1.8, z, r * 0.13, '#b08a3a');
    };
    dome(mx, mz, H + 1.2, 5.4, 4.2);                                                                   // the great dome
    for (const s of [-1, 1]) dome(mx + ux * s * 12, mz + uz * s * 12, H + 1.2, 3.0, 2.6);
    for (const d of [-88, -62, -38, 38, 62, 88]) { const x = mx + ux * d + fx * 4.5, z = mz + uz * d + fz * 4.5; if (Math.hypot(x - a0[0], z - a0[1]) > 6 && Math.hypot(x - a1[0], z - a1[1]) > 6 && d > -(along + far / 2) + 8 && d < far / 2 - along - 8) dome(x, z, H + 1.2, 2.1, 1.9); }
    // the name over the porch, facing the forecourt
    const px = mx + fx * 13.5, pz = mz + fz * 13.5, fry = Math.atan2(fx, fz);
    const name = new THREE.Mesh(new THREE.PlaneGeometry(20, 2.6), bannerMat(banner(1024, 140, '#f4e9c8', '#7f2a22', [{ text: 'कानपुर सेंट्रल  ·  KANPUR CENTRAL', size: 84, color: '#7f2a22', y: 74 }]), NIGHT ? 0.6 : 0.06));
    name.position.set(px, H + 2.6, pz); name.rotation.y = fry;
    g.box(px - fx * 0.2, H + 2.6, pz - fz * 0.2, 21, 3.2, 0.3, BRICK, fry);
    this.group.add(name);

    // ---- the forecourt: paving before the porch, lamp standards, the flag
    const q = (du: number, df: number): P2 => [mx + ux * du + fx * df, mz + uz * du + fz * df];
    mb.polygon([q(-70, 9), q(70, 9), q(70, 34), q(-70, 34)], 0.062, C('#b7b0a2'));
    for (const du of [-60, -36, -12, 12, 36, 60]) { const [x, z] = q(du, 30); g.cyl(x, 0, z, 0.1, 7.5, '#5a5f66', 6).box(x, 7.5, z, 1.6, 0.12, 0.5, NIGHT ? '#fff4d0' : '#d9d9d6', fry); solid.push([x, z, 0.15, 7.5]); }
    { const [x, z] = q(0, 26); g.cyl(x, 0, z, 1.6, 0.5, '#cfc6b0', 14).cyl(x, 0.5, z, 0.16, 24, '#d9dcdf', 8, 0.08); solid.push([x, z, 1.6, 3]);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshStandardMaterial({ map: tricolour(), side: THREE.DoubleSide })); flag.position.set(x + 3, 22, z); this.group.add(flag); }

    // ---- the platforms: a roof down each, name boards; the footbridge
    const board = bannerMat(banner(1024, 420, '#f2c230', '#1b1b1b', [{ text: 'कानपुर सेंट्रल', size: 150, color: '#1b1b1b', y: 130 }, { text: 'KANPUR CENTRAL', size: 104, color: '#1b1b1b', y: 290 }, { text: 'समुद्र तल से ऊँचाई 126 मी.', size: 44, color: '#1b1b1b', y: 384 }]), NIGHT ? 0.5 : 0.08);
    for (const p of map.platforms) {
      if (!p.name) continue;
      mb.polygon(p.pts, 0.3, C('#aeb2b0'));                                  // the platform: grey stone, a low kerb, a yellow strip along each edge
      mb.slab([...p.pts, p.pts[0]], 0.3, 0, 0.3, C('#8f9391'));
      mb.slab([...p.pts, p.pts[0]], 0.5, 0.3, 0.315, C('#e2b93a'));
      let e0 = p.pts[0], e1 = p.pts[1], len = 0;
      for (const s of p.pts) for (const t of p.pts) { const d = Math.hypot(s[0] - t[0], s[1] - t[1]); if (d > len) { len = d; e0 = s; e1 = t; } }
      const [pcx, pcz] = centre(p.pts), dx = (e1[0] - e0[0]) / len, dz = (e1[1] - e0[1]) / len, ry = Math.atan2(dx, dz), L = Math.min(len * 0.55, 240);
      for (let d = -L / 2; d <= L / 2; d += 10) {
        const x = pcx + dx * d, z = pcz + dz * d;
        g.cyl(x, 0.3, z, 0.13, 1.2, '#2a5ea8', 8).cyl(x, 1.5, z, 0.13, 0.5, '#c0392b', 8).cyl(x, 2.0, z, 0.13, 2.8, WHITE, 8).box(x, 4.85, z, 6.4, 0.14, 0.2, '#6b7076', ry);
        solid.push([x, z, 0.2, 5]);
      }
      for (const s of [-1, 1]) g.add(new THREE.BoxGeometry(3.5, 0.07, L + 6), '#8f979c', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, s * 0.16, 'YXZ')).setPosition(pcx + Math.cos(ry) * s * 1.72, 5.2, pcz - Math.sin(ry) * s * 1.72));
      for (const d of [-L * 0.3, L * 0.3]) {
        const x = pcx + dx * d + dz * 0.0, z = pcz + dz * d;
        for (const f of [0, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.5), board); m.position.set(x + dz * (f ? 0.04 : -0.04), 3.3, z - dx * (f ? 0.04 : -0.04)); m.rotation.y = ry + Math.PI / 2 + f * Math.PI; this.group.add(m); }
        for (const s of [-1, 1]) g.cyl(x + dx * s * 1.9, 0.3, z + dz * s * 1.9, 0.07, 3.9, WHITE, 6);
      }
    }
    // the footbridge: a covered steel walk across the tracks from the building's west wing, on trestles
    const fb0 = q(-34, -9), FBL = 128, bx = -fx, bz = -fz, bry = Math.atan2(bx, bz);
    g.box(fb0[0] + bx * FBL / 2, 7.0, fb0[1] + bz * FBL / 2, 4.2, 0.3, FBL, '#7d858c', bry).box(fb0[0] + bx * FBL / 2, 10.2, fb0[1] + bz * FBL / 2, 4.8, 0.14, FBL, '#8f979c', bry);
    for (let d = 0; d <= FBL; d += 4) for (const s of [-1, 1]) g.cyl(fb0[0] + bx * d + Math.cos(bry) * s * 2.05, 7.1, fb0[1] + bz * d - Math.sin(bry) * s * 2.05, 0.05, 3.1, '#5d666d', 4);
    for (const s of [-1, 1]) g.box(fb0[0] + bx * FBL / 2 + Math.cos(bry) * s * 2.05, 8.2, fb0[1] + bz * FBL / 2 - Math.sin(bry) * s * 2.05, 0.06, 0.1, FBL, '#5d666d', bry);
    for (let d = 6; d <= FBL; d += 20) for (const s of [-1, 1]) { const x = fb0[0] + bx * d + Math.cos(bry) * s * 1.6, z = fb0[1] + bz * d - Math.sin(bry) * s * 1.6; g.cyl(x, 0, z, 0.16, 7, '#5d666d', 6); solid.push([x, z, 0.2, 7]); }

    const blocks = new THREE.Mesh(mb.build(), makeGroundMaterial());
    blocks.castShadow = blocks.receiveShadow = true;
    const things = new THREE.Mesh(g.build(), litMat({ roughness: 0.82, metalness: 0.04 }));
    things.castShadow = things.receiveShadow = true;
    things.userData.solid = solid;
    this.group.add(walls, blocks, things);
  }
}

function tricolour(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 192; cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#ff9933'; g.fillRect(0, 0, 192, 43); g.fillStyle = '#ffffff'; g.fillRect(0, 43, 192, 43); g.fillStyle = '#138808'; g.fillRect(0, 85, 192, 43);
  g.strokeStyle = '#000080'; g.lineWidth = 2; g.beginPath(); g.arc(96, 64, 18, 0, 7); g.stroke();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.beginPath(); g.moveTo(96, 64); g.lineTo(96 + Math.cos(a) * 18, 64 + Math.sin(a) * 18); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
