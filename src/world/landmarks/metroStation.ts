import * as THREE from 'three';
import { banner, bannerMat } from '../geo';
import { NIGHT } from '../night';
import { ParkKit } from '../parkKit';
import type { MapData, P2 } from '../types';

/*
 A Kanpur Metro station as it is built (the thirty-third of Kanpur's places built from references, 2026-12-29; the
 station at Moti Jheel first, and the same design at every stop on the line, as the real stations share one design).
 Where it stands, its length and the places of its piers and stair blocks are as before (index.ts keeps their
 collision); the look is from frames of three visitors' videos (YouTube ids NzdFP3kUH1U, 6PG8tUe4gnc, Rpy1bb8qMLo):

   below        round concrete piers in pairs under hammerhead beams, the concourse a long white-clad box with a band
                of dark glazing and an orange line, the station's name in a blue band on both sides
   above        side platforms with a yellow line at their edges and mesh parapets, a vaulted roof of pale sheets on
                orange steel arches, open along the top over the tracks
   the signs    the round orange name sign with its black band, on both sides and at the platforms' ends
   the ways in  at each corner a lift tower in white with a glass strip, a broad grey stair with steel rails under an
                orange-framed roof, a blue board over its foot
*/

const Y = 9.5;                                                    // the viaduct's deck

/** before the city is built: the boxes the map has for the metro's stations (they stand across the line) out */
export function prepareMetroStations(map: MapData): void {
  map.buildings = map.buildings.filter((b) => (b.kind as string) !== 'train_station');
}

/** the round name sign: an orange ring, a black band across it with the name in Hindi over English */
function roundel(name: string, nameHi: string): THREE.CanvasTexture {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#e8641c'; g.beginPath(); g.arc(S / 2, S / 2, 236, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(S / 2, S / 2, 168, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#17181a'; g.fillRect(6, S / 2 - 92, S - 12, 184); g.strokeStyle = '#f4f1ea'; g.lineWidth = 6; g.strokeRect(6, S / 2 - 92, S - 12, 184);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (t: string, size: number, y: number): void => { let s = size; g.font = `bold ${s}px sans-serif`; while (g.measureText(t).width > S - 50 && s > 20) { s -= 3; g.font = `bold ${s}px sans-serif`; } g.fillText(t, S / 2, y); };
  if (nameHi) { fit(nameHi, 82, S / 2 - 36); fit(name, 62, S / 2 + 46); } else fit(name, 92, S / 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** the station at `at` on the line running along `dir`; half its length `half` */
export function buildMetroStation(at: P2, dir: P2, name: string, nameHi: string, half = 70): THREE.Group {
  const k = new ParkKit(), g = k.geo, n: P2 = [-dir[1], dir[0]], ry = -Math.atan2(dir[1], dir[0]);
  const W = (u: number, v: number): P2 => [at[0] + dir[0] * u + n[0] * v, at[1] + dir[1] * u + n[1] * v];
  const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, ry); };
  const M = (u: number, y: number, v: number): THREE.Matrix4 => { const [x, z] = W(u, v); return new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(ry)); };
  const WHITE = '#e9e8e3', GREY = '#b9bbb8', CONC = '#aeaaa0', ORANGE = '#e8641c', GLASS = NIGHT ? '#d9c98a' : '#2f3d47', L = half * 2, HW = 11;
  // ---- the piers in pairs under hammerhead beams (their places as before: every 24 m, 7 m either side)
  for (let u = -half + 10; u <= half - 10 + 0.1; u += (L - 20) / Math.max(1, Math.round((L - 20) / 24))) {
    for (const s of [-1, 1]) { const [x, z] = W(u, s * 7); g.cyl(x, 0, z, 0.9, Y - 6.2, CONC, 14).cyl(x, 0, z, 1.15, 0.5, '#8f8b82', 14); for (let i = 0; i < 6; i++) g.cyl(x, 0.5 + i * 0.25, z, 0.92, 0.12, i % 2 ? '#f2c41c' : '#1c1c1e', 14); }
    box(u, Y - 5.5, 0, 2.2, 1.4, 20.5, CONC);
  }
  // ---- the concourse: a white-clad box, a band of dark glazing, an orange line, the name in a blue band
  box(0, Y - 2.9, 0, L - 16, 3.0, HW * 2, WHITE); box(0, Y - 4.5, 0, L - 14, 0.3, HW * 2 + 0.6, GREY);
  for (const s of [-1, 1]) { box(0, Y - 2.7, s * (HW + 0.03), L - 22, 1.3, 0.08, GLASS); box(0, Y - 3.75, s * (HW + 0.04), L - 16, 0.22, 0.1, ORANGE);
    for (let u = -half + 14; u < half - 13; u += 4) box(u, Y - 2.7, s * (HW + 0.06), 0.12, 1.3, 0.06, '#d9d8d3'); }
  // ---- the platforms either side of the tracks, their yellow edge lines and mesh parapets, the deck's ends closed
  for (const s of [-1, 1]) { box(0, Y + 0.55, s * 7.6, L, 1.1, 6.8, '#c9c7c0'); box(0, Y + 1.11, s * 4.6, L, 0.02, 0.35, '#f2c41c'); box(0, Y + 1.11, s * 7.4, L, 0.02, 0.4, '#e9e2a8');
    box(0, Y + 0.3, s * (HW + 0.05), L, 3.0, 0.3, WHITE); box(0, Y + 2.45, s * (HW + 0.05), L, 1.3, 0.1, '#8f979c'); box(0, Y + 1.72, s * (HW + 0.22), L, 0.22, 0.06, ORANGE);
    for (let u = -half + 6; u < half; u += 12) { box(u, Y + 1.5, s * 9.6, 2.0, 0.08, 0.5, '#8f979c'); box(u - 0.8, Y + 1.3, s * 9.6, 0.08, 0.4, 0.4, '#6f757a'); box(u + 0.8, Y + 1.3, s * 9.6, 0.08, 0.4, 0.4, '#6f757a'); } }
  // ---- the vaulted roof: orange steel arches on orange posts, pale sheets either side, open over the tracks
  const RISE = 5.2, R = (HW * HW + RISE * RISE) / (2 * RISE), HA = Math.asin(HW / R), SPR = Y + 4.9, CY = SPR + RISE - R;
  for (let u = -half + 3; u <= half - 3 + 0.1; u += (L - 6) / 14) {
    g.add(new THREE.TorusGeometry(R, 0.16, 6, 22, HA * 2), ORANGE, M(u, CY, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2 - HA)));
    for (const s of [-1, 1]) { const [x, z] = W(u, s * (HW - 0.25)); g.cyl(x, Y + 1.1, z, 0.14, SPR - Y - 1.1, ORANGE, 8); }
    box(u, SPR - 0.1, 0, 0.14, 0.14, HW * 2, ORANGE);
  }
  { const shell = new THREE.MeshStandardMaterial({ color: NIGHT ? '#8d949a' : '#dfe3e6', roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#3a3528' : '#000000') });
    for (const s of [-1, 1]) { const a0 = 0.14, len = HA - a0, geo = new THREE.CylinderGeometry(R + 0.2, R + 0.2, L - 4, 14, 1, true, s > 0 ? a0 : -HA, len);
      const m = new THREE.Mesh(geo, shell); m.applyMatrix4(M(0, CY, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))); m.castShadow = true; k.group.add(m); } }
  for (const s of [-1, 1]) for (const v of [-1, 1]) box(s * (half - 1.8), SPR - 1.3, v * 6, 0.12, 2.6, 9.6, '#c9ced2');
  if (NIGHT) for (let u = -half + 10; u < half; u += 20) for (const s of [-1, 1]) { const [x, z] = W(u, s * 7.5); k.bulbs.add(x, SPR - 0.4, z, '#fff2d0', -1, 14); }
  // ---- the signs: the name in a blue band on the concourse, the round orange signs
  { const tex = banner(1536, 256, '#1f4f9a', '#ffffff', nameHi ? [{ text: `${nameHi}  ·  ${name.toUpperCase()}`, size: 118, color: '#ffffff', y: 128 }] : [{ text: name.toUpperCase(), size: 130, color: '#ffffff', y: 128 }]), rt = roundel(name, nameHi);
    const rmat = new THREE.MeshStandardMaterial({ map: rt, transparent: true, alphaTest: 0.5, emissive: new THREE.Color('#ffffff'), emissiveMap: rt, emissiveIntensity: NIGHT ? 0.7 : 0.08 });
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.6), bannerMat(tex, NIGHT ? 0.7 : 0.05)), [x, z] = W(0, s * (HW + 0.3)); m.position.set(x, Y + 0.2, z); m.rotation.y = Math.atan2(n[0] * s, n[1] * s); k.group.add(m);
      for (const u of [-28, 28]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), rmat), [rx, rz] = W(u, s * (HW + 0.32)); r.position.set(rx, Y + 0.2, rz); r.rotation.y = Math.atan2(n[0] * s, n[1] * s); k.group.add(r); }
      for (const v of [-7.6, 7.6]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), rmat), [rx, rz] = W(s * (half - 6), v); r.position.set(rx, Y + 3.4, rz); r.rotation.y = Math.atan2(-dir[0] * s, -dir[1] * s); k.group.add(r); const [px, pz] = W(s * (half - 6), v); g.cyl(px, Y + 1.1, pz, 0.05, 1.5, '#8f979c', 5); }
    } }
  // ---- the ways in at the four corners (their places as before): a lift tower, a broad stair under an orange-framed roof, a link to the concourse
  for (const end of [-1, 1]) for (const s of [-1, 1]) {
    const cu = end * (half - 12), cv = s * (HW + 6), top = Y - 4.2;
    box(cu + end * 6.5, top / 2 + 1.2, cv, 4.6, top + 2.4, 3.8, WHITE); box(cu + end * 6.5, top / 2 + 0.6, cv + s * 1.93, 1.5, top - 0.6, 0.06, GLASS); box(cu + end * 6.5, top + 2.5, cv, 5.0, 0.2, 4.2, GREY);
    for (let i = 0; i < 16; i++) { const t = (i + 0.5) / 16; box(cu - end * 9 + end * 13 * t, (top * t) / 2, cv, 13 / 16 + 0.02, top * t + 0.01, 3.6, '#9d9f9c'); }
    box(cu + end * 2, top - 0.15, s * (HW + 2.2), 5.4, 0.3, 4.4 + 0.8, GREY);
    for (const o of [-1.85, 1.85]) { const a = W(cu - end * 9, cv + o), b = W(cu + end * 4, cv + o); k.rod([a[0], 1.0, a[1]], [b[0], top + 1.0, b[1]], '#c9ced2', 0.04); for (let i = 0; i <= 6; i++) { const t = i / 6, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; g.cyl(x, top * t, z, 0.03, 1.0, '#c9ced2', 4); }
      k.rod([a[0], 3.4, a[1]], [b[0], top + 3.4, b[1]], ORANGE, 0.07); for (const t of [0, 0.5, 1]) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; g.cyl(x, top * t, z, 0.07, 3.4, ORANGE, 6); } }
    { const a = W(cu - end * 9, cv), b = W(cu + end * 4, cv), len = Math.hypot(13, top), [mx, mz] = W(cu - end * 2.5, cv); void a; void b;
      g.add(new THREE.BoxGeometry(len + 0.6, 0.08, 4.3), '#dfe3e6', new THREE.Matrix4().makeTranslation(mx, top / 2 + 3.5, mz).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationZ(end * Math.atan2(top, 13)))); }
    { const t2 = banner(512, 128, '#1f4f9a', '#ffffff', [{ text: 'प्रवेश · ENTRY', size: 64, color: '#ffffff', y: 64 }]), m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), bannerMat(t2, NIGHT ? 0.7 : 0.05)), [x, z] = W(cu - end * 9.1, cv); m.position.set(x, 3.6, z); m.rotation.y = Math.atan2(-dir[0] * end, -dir[1] * end); k.group.add(m); if (NIGHT) k.bulbs.add(x, 3.0, z, '#fff2d0', -1, 7); }
  }
  k.finish();
  return k.group;
}
