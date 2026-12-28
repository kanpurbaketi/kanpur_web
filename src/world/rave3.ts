import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 Rave 3 (the nineteenth of Kanpur's places built from references, 2026-12-28), the mall and cinema off the VIP Road in
 the Parmat East part (kanpur_grid_n1_e1). OpenStreetMap has only a point for it and the service road that passes it,
 so the mall is set beside that road at the point, on a footprint of my own (about 62 by 46 m), and the houses the map
 has on that ground are taken out. The look is from frames of two visitors' videos (YouTube ids CbsV1oYiIrc,
 w6-EJrb1XTY), after its rebuilding:

   the box        grey-green glass in a grid behind a screen of thin dark upright fins (one drawn bay repeated, the
                  fins themselves standing off the front), the name high at one end
   the corner     a rounded glass tower, beside it a tall grey slab carrying two bright screens
   the way in     a broad flight of steps up to the doors between rails edged in yellow, gold posts at the doors, a
                  canopy; a wall of plants below at one side
   and            the forecourt's paving, royal palms, bollards, lamps, the guard's cabin, the way down to the parking
*/

const AREA = 'kanpur_grid_n1_e1';
export const RAVE3: Building[] = [];
const O: P2 = [-230, -180], U: P2 = [-0.8, -0.6], V: P2 = [0.6, -0.8];              // along the service road; away from it, to the mall
const W = (u: number, v: number): P2 => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
const H = 22, U0 = -28, U1 = 22, V0 = 17, V1 = 62;
let ON = false;

/** before the city is built: the ground cleared, the mall's own footprint kept for collision */
export function prepareRave3(map: MapData): void {
  RAVE3.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const loc = (x: number, z: number): P2 => [(x - O[0]) * U[0] + (z - O[1]) * U[1], (x - O[0]) * V[0] + (z - O[1]) * V[1]];
  const inSite = (x: number, z: number): boolean => { const [u, v] = loc(x, z); return u > -38 && u < 44 && v > 2.5 && v < 66; };
  map.buildings = map.buildings.filter((b) => !inSite(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !inSite(q.p[0], q.p[1]));
  RAVE3.push({ pts: [W(U0, V0), W(U1 + 12, V0), W(U1 + 12, V1), W(U0, V1)], h: H, name: 'Rave 3', kind: 'yes' } as unknown as Building);
  map.pois = map.pois.filter((p) => p.name !== 'Rave 3');
}

/** one bay of the glass wall: grey-green panes in a grid, two thin dark fins down it, a grey band at the foot */
function glassTexture(): THREE.CanvasTexture {
  const Wd = 256, HH = 1024, cv = document.createElement('canvas'); cv.width = Wd; cv.height = HH;
  const g = cv.getContext('2d')!;
  let s = 7; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let row = 0; row < 10; row++) for (let col = 0; col < 2; col++) {
    const v = Math.round((r() - 0.5) * 22), lit = NIGHT && r() < 0.3;
    g.fillStyle = lit ? `rgb(${190 + v},${176 + v},${120 + v})` : `rgb(${88 + v},${122 + v},${126 + v})`;
    g.fillRect(col * 128, row * 82, 128, 82);
    g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(col * 128 + 8, row * 82 + 6, 50, 70);
  }
  g.strokeStyle = '#2c3438'; g.lineWidth = 4;
  for (let row = 0; row <= 10; row++) { g.beginPath(); g.moveTo(0, row * 82); g.lineTo(Wd, row * 82); g.stroke(); }
  for (const x of [0, 128, 256]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 820); g.stroke(); }
  g.fillStyle = '#22282b'; for (const x of [60, 188]) g.fillRect(x, 0, 9, 820);
  g.fillStyle = '#8f9499'; g.fillRect(0, 820, Wd, 204);
  g.fillStyle = '#7d8287'; g.fillRect(0, 820, Wd, 8); g.fillRect(0, 920, Wd, 4);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** a bright screen: a made-up advertisement */
function screenTexture(n: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512;
  const g = cv.getContext('2d')!;
  g.fillStyle = n ? '#f4f2ec' : '#c2262d'; g.fillRect(0, 0, 256, 512);
  g.fillStyle = n ? '#c2262d' : '#f4f2ec'; g.beginPath(); g.arc(128, 170, 78, 0, 7); g.fill();
  g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.fillText(n ? 'FILM' : 'SALE', 128, 340); g.font = 'bold 40px sans-serif'; g.fillText(n ? 'अब चल रही है' : '50% तक छूट', 128, 410);
  g.fillStyle = n ? '#f4f2ec' : '#c2262d'; g.font = 'bold 64px sans-serif'; g.fillText(n ? '4K' : '%', 128, 192);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class Rave3 {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): Rave3 | null { return map.area === AREA && ON ? new Rave3() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, ry = -Math.atan2(U[1], U[0]);
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
    const line = (w: P2[]): P2[] => w.map(([u, v]) => W(u, v));
    const face = (u: number, y: number, v: number, w: number, h: number, mat: THREE.Material, du: number, dv: number): void => {
      const nx = U[0] * du + V[0] * dv, nz = U[1] * du + V[1] * dv, [x, z] = W(u, v), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    const glass = new THREE.MeshStandardMaterial({ map: glassTexture(), roughness: 0.25, metalness: 0.35, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#20261f' : '#000000') });
    // ---- the forecourt
    mb.polygon(line([[-38, 3], [44, 3], [44, 66], [-38, 66]]), 0.06, C('#aaa69c'));
    mb.polygon(line([[-38, 3], [44, 3], [44, 16.6], [-38, 16.6]]), 0.07, C('#c4bfb2'));
    // ---- the glass box
    {
      const pts = line([[U0, V0], [U1, V0], [U1, V1], [U0, V1]]), pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < 4; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4], nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3.2)); pos.push(ax, 0, az, bx, 0, bz, bx, H, bz, ax, 0, az, bx, H, bz, ax, H, az); uv.push(0, 0, nb, 0, nb, 1, 0, 0, nb, 1, 0, 1); }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, glass); m.castShadow = m.receiveShadow = true; this.group.add(m);
      mb.polygon(pts, H - 0.1, C('#8f9499'));
      mb.slab([...pts, pts[0]], 0.5, H, H + 0.5, C('#3a4044'));
      for (const [du, dv, w, d, h] of [[-12, 28, 12, 8, 2.6], [8, 44, 9, 9, 3.4], [-18, 50, 7, 6, 2.2]]) box(du, H + h / 2, dv, w, h, d, '#a9adb0');
    }
    // the screen of upright fins standing off the front and the two side walls' fronts
    for (let u = U0 + 0.4; u <= U1 - 0.2; u += 1.05) box(u, 5.4 + (H - 5.4) / 2, V0 - 0.55, 0.09, H - 5.4, 0.5, '#2a3034');
    box((U0 + U1) / 2, 5.3, V0 - 0.55, U1 - U0, 0.22, 0.6, '#2a3034'); box((U0 + U1) / 2, H + 0.1, V0 - 0.55, U1 - U0, 0.22, 0.6, '#2a3034');
    for (let v = V0; v < V0 + 16; v += 1.05) box(U0 - 0.55, 5.4 + (H - 5.4) / 2, v, 0.5, H - 5.4, 0.09, '#2a3034');
    {
      const tex = banner(512, 160, '#2a3034', '#2a3034', [{ text: 'RAVE', size: 130, color: '#f4f2ec', y: 124 }]);
      face(U0 + 7.5, H - 2.6, V0 - 0.86, 9, 2.8, bannerMat(tex, NIGHT ? 0.8 : 0.12), 0, -1);
    }
    // ---- the corner: the rounded glass tower, the grey slab with its two screens
    {
      const [x, z] = W(U1 + 5, V0 + 5.5), R = 7;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H + 2, 28, 1, true), glass.clone());
      (cyl.material as THREE.MeshStandardMaterial).map = glass.map!.clone(); (cyl.material as THREE.MeshStandardMaterial).map!.repeat.set(14, 1); (cyl.material as THREE.MeshStandardMaterial).map!.needsUpdate = true;
      cyl.position.set(x, (H + 2) / 2, z); cyl.castShadow = true; this.group.add(cyl);
      g.cyl(x, H + 2, z, R + 0.15, 0.4, '#3a4044', 28);
      box(U1 + 6, H / 2, V0 + 26, 12, H, 34, '#8f9499');                              // the plain block behind the tower
      mb.polygon(line([[U1, V0 + 9], [U1 + 12, V0 + 9], [U1 + 12, V1], [U1, V1]]), H + 0.02, C('#7f8489'));
      box(U1 + 12.6, 12.5, V0 + 4, 1.2, 25, 7.5, '#9a9fa4');                           // the slab
      const [sx, sz] = W(U1 + 12.6, V0 + 4); k.solid.push([sx, sz, 3.6, 25]);
      for (let i = 0; i < 2; i++) {
        const mat = new THREE.MeshStandardMaterial({ map: screenTexture(i), emissive: new THREE.Color('#ffffff'), emissiveMap: screenTexture(i), emissiveIntensity: NIGHT ? 0.9 : 0.25 });
        face(U1 + 12.6, 17.8 - i * 9.2, V0 + 0.22, 4.6, 8.2, mat, 0, -1);
      }
      const tex = banner(256, 256, '#9a9fa4', '#9a9fa4', [{ text: 'RAVE', size: 76, color: '#f4f2ec', y: 110 }, { text: '3', size: 120, color: '#c2262d', y: 226 }]);
      face(U1 + 12.6, 23.4, V0 + 0.22, 3.2, 3.0, bannerMat(tex, NIGHT ? 0.7 : 0.08), 0, -1);
    }
    // ---- the way in: the broad steps between yellow-edged rails, the landing, the doors, gold posts, the canopy
    {
      const su0 = -16, su1 = 6, n = 22, rise = 4.4 / n, run = 9.4 / n;
      for (let i = 0; i < n; i++) box((su0 + su1) / 2, ((i + 1) * rise) / 2, 6 + (i + 0.5) * run, su1 - su0, (i + 1) * rise, run + 0.02, i % 2 ? '#b9b5aa' : '#aeaaa0');
      box((su0 + su1) / 2, 2.2, 16.2, su1 - su0 + 8, 4.4, 1.6, '#aeaaa0');           // the landing
      for (const u of [su0 - 0.5, su1 + 0.5]) {
        const [ax, az] = W(u, 6), [bx, bz] = W(u, 15.4);
        g.add(new THREE.BoxGeometry(0.5, 1.2, Math.hypot(9.4, 4.4)), '#9a9fa4', new THREE.Matrix4().lookAt(new THREE.Vector3(ax, 0.6, az), new THREE.Vector3(bx, 5.0, bz), new THREE.Vector3(0, 1, 0)).setPosition((ax + bx) / 2, 2.8, (az + bz) / 2));
        g.add(new THREE.BoxGeometry(0.62, 0.14, Math.hypot(9.4, 4.4)), '#e8b81c', new THREE.Matrix4().lookAt(new THREE.Vector3(ax, 0.6, az), new THREE.Vector3(bx, 5.0, bz), new THREE.Vector3(0, 1, 0)).setPosition((ax + bx) / 2, 3.46, (az + bz) / 2));
        k.rings.push({ ring: [[ax, az], [bx, bz]], h: 5, thin: true });
      }
      box((su0 + su1) / 2, 6.6, V0 + 0.06, 13, 4.4, 0.12, '#1c2226');                 // the doors' dark glass
      for (const u of [-12, -8, -2, 2]) { const [x, z] = W(u, 16.2); g.cyl(x, 4.4, z, 0.22, 4.2, '#c9a23c', 10); }
      box((su0 + su1) / 2, 8.9, 15.6, 17, 0.3, 3.6, '#2a3034'); box((su0 + su1) / 2, 8.6, 13.9, 17, 0.5, 0.12, '#e8b81c');
      const tex = banner(1024, 128, '#2a3034', '#2a3034', [{ text: 'CINEMAS  ·  3D  ·  4K  ·  FOOD COURT', size: 70, color: '#f4f2ec', y: 88 }]);
      face((su0 + su1) / 2, 9.6, V0 - 0.9, 14, 1.2, bannerMat(tex, NIGHT ? 0.7 : 0.1), 0, -1);
      if (NIGHT) for (const u of [-10, 0]) { const [x, z] = W(u, 15); k.bulbs.add(x, 8.4, z, '#fff0cc', -1, 9); }
      k.rings.push({ ring: line([[su0 - 4, 15.4], [su0 - 4, 17], [su1 + 4, 17], [su1 + 4, 15.4]]), h: 4.4, thin: true });
    }
    // the grey podium wall either side of the steps, the wall of plants at one side
    box(-23.2, 2.6, 16.6, 9.2, 5.2, 0.8, '#9a9fa4'); box(15.6, 2.6, 16.6, 12.4, 5.2, 0.8, '#9a9fa4');
    for (let i = 0; i < 60; i++) { const [x, z] = W(-27.4 + (i % 12) * 0.72, 16.1); g.sphere(x, 0.6 + Math.floor(i / 12) * 0.95, z, 0.52, ['#3f7a3d', '#4a8f40', '#356b35'][i % 3], 1, 1, 0.5); }
    // ---- the forecourt's things: palms, bollards, lamps, the guard's cabin, the way down to the parking
    for (const u of [-34, -24, 12, 20, 30, 40]) { const [x, z] = W(u, 9.5); k.palm(x, z); }
    for (let u = -36; u <= 42; u += 3) { const [x, z] = W(u, 3.6); g.cyl(x, 0, z, 0.11, 0.8, '#e8b81c', 6); k.solid.push([x, z, 0.14, 0.8]); }
    for (const u of [-30, -6, 16, 38]) { const [x, z] = W(u, 5.6); k.lamp(x, z, 4.4); }
    { const [x, z] = W(36, 12); g.box(x, 1.3, z, 2.4, 2.6, 2.4, '#e9e6dc', ry).box(x, 2.7, z, 2.9, 0.14, 2.9, '#2a3034', ry).box(x + V[0] * -1.22, 1.6, z + V[1] * -1.22, 1.4, 0.9, 0.05, '#27343d', ry); k.solid.push([x, z, 1.6, 2.6]); }
    {
      box(U0 - 5, 0.09, 30, 6.5, 0.04, 22, '#3a3d42');                               // the ramp down, a dark way in at its end
      box(U0 - 5, 1.6, 41.2, 6.5, 3.2, 0.3, '#17191b'); box(U0 - 5, 3.5, 41.0, 7.2, 0.6, 0.5, '#9a9fa4');
      const tex = banner(512, 128, '#2a62b8', '#ffffff', [{ text: 'P  पार्किंग · PARKING', size: 64, color: '#ffffff', y: 86 }]);
      face(U0 - 5, 4.4, 40.7, 5.4, 1.2, bannerMat(tex, NIGHT ? 0.5 : 0.06), 0, -1);
      k.rings.push({ ring: line([[U0 - 8.4, 41], [U0 - 1.6, 41]]), h: 3.4, thin: true });
    }
    k.finish();
  }
}
