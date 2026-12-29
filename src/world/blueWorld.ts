import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { clearQuad } from './placeClear';
import { type Building, type MapData, type P2 } from './types';

/*
 Blue World (the forty-fourth of Kanpur's places built from references, 2026-12-29), the amusement and water park
 on the Bithoor road, in a map part added for it (kanpur_grid_n8_w7, "Blue World"). OpenStreetMap has nothing of
 the park, only the main road and a service road that turns off it toward the park's place; the park is set at
 that service road's end on ground of about 195 by 175 m, the houses the map has there taken out, and the whole
 arrangement inside is my own. The look is from frames of four visitors' videos (YouTube ids orlFLdu_Snk,
 DIJzotBrvN4, xsN9ghXZrhw, qC4kkYTF2h0):

   the gate        brick piers carrying flared brown fins in a row, a round green sign with the park's name,
                   steel bollards, the ticket counter with its yellow board (prices made up)
   the avenue      zigzag paving in two reds, a curved colonnade of carved green and gold pillars, two painted
                   elephants, trees, benches, lamps
   the rides       the giant wheel with coloured cabins, the swinging boat on green legs, the rocket with
                   aeroplanes on coloured arms, the bumper cars' shed, the drop tower, a teal-roofed pavilion
   the water park  a wave pool, a play tower with slides in a shallow pool, a slide tower with coloured chutes,
                   white tent roofs, a cream castle front with green windows behind
*/

const AREA = 'kanpur_grid_n8_w7';
const W = (u: number, v: number): P2 => [505 + u, -325 - v];                  // u east, v north into the park from the gate
const U0 = -115, U1 = 80, V1 = 175;
const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
const BLOCKS: [number, number, number, number, number][] = [[-34, -20, 3, 10, 4], [-112, -30, 164, 172, 13]];   // the ticket counter, the castle front
export const BLUE_WORLD: Building[] = [];
let ON = false;

/** before the city is built: the park's ground cleared, its own blocks kept for collision, its trees planted */
export function prepareBlueWorld(map: MapData): void {
  BLUE_WORLD.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  clearQuad(W(U0 - 2, -12), W(U1 + 2, -12), W(U0 - 2, V1 + 2), 8);
  const inZone = (x: number, z: number): boolean => { const u = x - 505, v = -325 - z; return u > U0 - 3 && u < U1 + 3 && v > -12 && v < V1 + 3; };
  map.buildings = map.buildings.filter((b) => !inZone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !inZone(q.p[0], q.p[1]));
  for (const [u0, u1, v0, v1, h] of BLOCKS) BLUE_WORLD.push({ pts: rect(u0, u1, v0, v1), h, name: '', kind: 'yes' } as unknown as Building);
  for (const [u, v] of [[-12, 28], [12, 28], [-12, 96], [12, 96], [-12, 132], [12, 132], [-50, 14], [-95, 14], [70, 14], [72, 150], [-25, 150], [28, 20], [70, 96], [-50, 70], [-100, 70]] as P2[]) map.furniture.push({ t: 'tree', p: W(u, v), src: 'blueworld' });
}

export class BlueWorld {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): BlueWorld | null { return map.area === AREA && ON ? new BlueWorld() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, BRICK = '#a8553f', BROWN = '#6b4630', STEEL = '#c8ccd0';
    this.group = k.group;
    const box = (u: number, y: number, v: number, su: number, sy: number, sv: number, col: string): void => { const [x, z] = W(u, v); g.box(x, y, z, su, sy, sv, col, 0); };
    const sign = (u: number, y: number, v: number, w: number, h: number, t: THREE.Texture, face: 's' | 'n' | 'e', glow = 0.08): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bannerMat(t, NIGHT ? 0.6 : glow)), [x, z] = W(u, v); m.position.set(x, y, z); m.rotation.y = face === 's' ? 0 : face === 'n' ? Math.PI : Math.PI / 2; this.group.add(m); };
    const rod = (a: [number, number, number], b: [number, number, number], col: string, r: number): void => { const [ax, az] = W(a[0], a[2]), [bx, bz] = W(b[0], b[2]); k.rod([ax, a[1], az], [bx, b[1], bz], col, r); };
    const solid = (u: number, v: number, r: number, h: number): void => { const [x, z] = W(u, v); k.solid.push([x, z, r, h]); };
    const COLS = ['#d83a3a', '#f2c41c', '#2f7fd0', '#3fa34d', '#e8792b', '#8a4fc0'];
    // ---- the ground: the forecourt to the service road, zigzag paving on the avenue, plain paving round the rides, lawns
    mb.polygon(rect(U0, U1, 0, V1), 0.05, C('#6f9a4a')); mb.polygon(rect(-30, 40, -10, 0), 0.05, C('#b9b4a8'));
    mb.polygon(rect(-9, 9, 0, 160), 0.07, C('#b5533f')); for (let v = 2; v < 160; v += 4) mb.polygon(rect(-9, 9, v, v + 2), 0.08, C('#d99a7a'));
    for (const [u0, u1, v0, v1] of [[9, 72, 34, 66], [9, 72, 100, 140], [-52, -9, 30, 60], [-100, -56, 18, 44], [-9, 30, 140, 170], [-40, -9, 100, 124]]) mb.polygon(rect(u0, u1, v0, v1), 0.07, C('#c9c4b8'));
    // ---- the wall and the gate: brick piers carrying flared brown fins, the round green sign, bollards, the ticket counter
    for (const run of [[W(-21, 0), W(U0, 0), W(U0, V1), W(U1, V1), W(U1, 0), W(21, 0)]] as P2[][]) { mb.slab(run, 0.3, 0, 2.4, C('#d8cdb8')); mb.slab(run, 0.4, 2.4, 2.55, C(BRICK)); }
    for (let i = 0; i < 7; i++) { const u = -21 + i * 7; box(u, 3.5, 0, 1.4, 7, 1.4, BRICK); box(u, 7.2, 0, 1.8, 0.4, 1.8, BROWN); solid(u, 0, 1.0, 8);
      const [x, z] = W(u, 0); for (const s of [-1, 1]) g.add(new THREE.BoxGeometry(3.4, 0.25, 4.2), i % 2 ? '#8a5a3c' : BROWN, new THREE.Matrix4().makeTranslation(x, 9.0, z - s * 2.4).multiply(new THREE.Matrix4().makeRotationX(s * 0.5)));
      if (i < 6) { box(u + 3.5, 6.6, 0, 5.6, 0.3, 0.3, STEEL); if (i !== 2 && i !== 3) for (let j = 0; j < 9; j++) box(u + 1.2 + j * 0.58, 1.3, 0, 0.08, 2.6, 0.08, '#3a3d40'); } }
    { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const c = cv.getContext('2d')!; c.fillStyle = '#1f7a43'; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill(); c.strokeStyle = '#f2c41c'; c.lineWidth = 18; c.beginPath(); c.arc(256, 256, 232, 0, 7); c.stroke(); c.fillStyle = '#2f7fd0'; c.beginPath(); c.arc(256, 200, 90, 0, 7); c.fill(); c.fillStyle = '#3fa34d'; c.beginPath(); c.arc(230, 180, 40, 0, 7); c.arc(290, 225, 34, 0, 7); c.fill();
      c.fillStyle = '#fff3c4'; c.font = 'bold 76px sans-serif'; c.textAlign = 'center'; c.fillText('BLUE WORLD', 256, 370); c.font = 'bold 40px sans-serif'; c.fillText('ब्लू वर्ल्ड', 256, 430);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const mat = bannerMat(t, NIGHT ? 0.7 : 0.1); mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), mat), [x, z] = W(0, -0.9); m.position.set(x, 8.4, z); this.group.add(m); if (NIGHT) k.bulbs.add(x, 6, z + 2, '#ffe2a8', -1, 14); }
    for (let u = -18; u <= 18; u += 3) if (Math.abs(u) > 2) { const [x, z] = W(u, -6); g.cyl(x, 0, z, 0.12, 0.9, STEEL, 8); solid(u, -6, 0.2, 1); }
    { const [u0, u1, v0, v1, h] = BLOCKS[0]; box((u0 + u1) / 2, h / 2, (v0 + v1) / 2, u1 - u0, h, v1 - v0, '#d8cdb8'); box((u0 + u1) / 2, h + 0.15, (v0 + v1) / 2 - 0.6, u1 - u0 + 0.6, 0.3, v1 - v0 + 1.8, BROWN); for (const u of [-31, -27, -23]) box(u, 1.6, v0 - 0.03, 1.6, 1.2, 0.06, '#27323a');
      sign((u0 + u1) / 2, 3.2, v0 - 0.06, 9, 1.3, banner(1024, 150, '#f2c41c', '#1c1c1c', [{ text: 'टिकट घर · TICKET COUNTER', size: 84, color: '#1c1c1c', y: 105 }]), 'n');
      sign(-17.5, 1.9, 2.9, 2.6, 2.2, banner(640, 540, '#1f7a43', '#f2c41c', [{ text: 'टिकट दर', size: 70, color: '#f2c41c', y: 90 }, { text: 'Amusement Park  ₹ 450', size: 44, color: '#ffffff', y: 200 }, { text: 'Water Park  ₹ 550', size: 44, color: '#ffffff', y: 290 }, { text: 'Full Park  ₹ 800', size: 44, color: '#ffffff', y: 380 }, { text: 'सोमवार – रविवार · 11 से 7', size: 36, color: '#fff3c4', y: 480 }]), 'n'); box(-17.5, 0.4, 2.95, 0.1, 0.8, 0.1, '#3a3d40'); }
    // ---- the avenue: a curved colonnade of carved green and gold pillars, two painted elephants, benches, lamps
    for (let i = 0; i < 7; i++) { const a = Math.PI * (0.12 + (i / 6) * 0.76), u = Math.cos(a) * 15, v = 70 + Math.sin(a) * 9 - 4; if (Math.abs(u) < 5) continue; const [x, z] = W(u, v); g.cyl(x, 0, z, 0.75, 0.8, '#c9a23a', 8).cyl(x, 0.8, z, 0.55, 6.4, '#2f8a6a', 10).cyl(x, 7.2, z, 0.8, 0.6, '#c9a23a', 8); for (const y of [2.2, 4.0, 5.8]) g.cyl(x, y, z, 0.62, 0.3, '#c9a23a', 10); solid(u, v, 0.8, 8); }
    for (let i = 0; i < 12; i++) { const a0 = Math.PI * (0.12 + (i / 12) * 0.76), a1 = Math.PI * (0.12 + ((i + 1) / 12) * 0.76); rod([Math.cos(a0) * 15, 8.2, 66 + Math.sin(a0) * 9], [Math.cos(a1) * 15, 8.2, 66 + Math.sin(a1) * 9], '#2f8a6a', 0.45); }
    for (const s of [-1, 1]) { const [x, z] = W(s * 13, 58); g.box(x, 0.3, z, 4.6, 0.6, 2.6, '#8a857a', 0); g.sphere(x, 2.6, z, 1.5, '#4a4f58', 1.35, 1, 0.9).sphere(x - s * 2.0, 3.2, z, 0.95, '#4a4f58'); for (const dx of [-1.1, 1.1]) for (const dz of [-0.6, 0.6]) g.cyl(x + dx, 0.6, z + dz, 0.38, 1.4, '#4a4f58', 8);
      k.rod([x - s * 2.6, 3.0, z], [x - s * 3.2, 1.2, z], '#4a4f58', 0.22); for (const dz of [-0.35, 0.35]) k.rod([x - s * 2.6, 2.7, z + dz], [x - s * 3.4, 2.4, z + dz], '#f1ede4', 0.07); g.box(x, 3.7, z, 2.2, 0.12, 2.0, '#c2262d', 0); g.box(x, 3.78, z, 1.6, 0.06, 1.4, '#f2c41c', 0); for (const dz of [-0.95, 0.95]) g.box(x - s * 2.3, 3.5, z + dz, 0.1, 1.0, 0.9, '#5a606a', 0); k.solid.push([x, z, 2.4, 4]); }
    for (const v of [16, 44, 84, 112, 146]) for (const s of [-1, 1]) { const [x, z] = W(s * 10.5, v); k.lamp(x, z, 4.2); const [bx, bz] = W(s * 10.5, v + 6); k.bench(bx, bz, Math.PI / 2); }
    // ---- the giant wheel: two rims, spokes, coloured cabins, on steel legs
    { const cu = 46, cv = 120, R = 17, cy = 20; for (const d of [-1.3, 1.3]) { const [x, z] = W(cu, cv + d); g.add(new THREE.TorusGeometry(R, 0.22, 6, 48), '#e8ecef', new THREE.Matrix4().makeTranslation(x, cy, z)); g.add(new THREE.TorusGeometry(R * 0.55, 0.14, 6, 36), '#e8ecef', new THREE.Matrix4().makeTranslation(x, cy, z)); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; rod([cu, cy, cv + d], [cu + Math.cos(a) * R, cy + Math.sin(a) * R, cv + d], '#d0d4d8', 0.07); }
        for (const s of [-1, 1]) rod([cu + s * 9, 0, cv + d * 3.2], [cu, cy, cv + d], '#2f7fd0', 0.3); }
      rod([cu, cy, cv - 2], [cu, cy, cv + 2], '#3a3d40', 0.5); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, u = cu + Math.cos(a) * R, y = cy + Math.sin(a) * R; rod([u, y, cv - 1.3], [u, y, cv + 1.3], '#8f969c', 0.06); box(u, y - 1.5, cv, 1.9, 1.9, 1.9, COLS[i % 6]); box(u, y - 1.2, cv, 1.95, 0.7, 1.95, '#dfe8ee'); box(u, y - 0.45, cv, 2.2, 0.15, 2.2, '#f1ede4'); }
      for (const s of [-1, 1]) for (const d of [-4.2, 4.2]) solid(cu + s * 9, cv + d, 0.5, 6); box(cu, 0.4, cv, 12, 0.8, 5, '#8a857a'); solid(cu, cv, 3.2, 1); if (NIGHT) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, [x, z] = W(cu + Math.cos(a) * R, cv); k.bulbs.add(x, cy + Math.sin(a) * R, z, COLS[i % 6], -1, 6); } }
    // ---- the swinging boat on green legs
    { const cu = 44, cv = 50, top = 13; for (const d of [-2.6, 2.6]) { for (const s of [-1, 1]) { rod([cu + s * 7, 0, cv + d], [cu, top, cv + d], '#2f8a5a', 0.3); solid(cu + s * 7, cv + d, 0.5, 4); } }
      rod([cu, top, cv - 3], [cu, top, cv + 3], '#3a3d40', 0.35); const [x, z] = W(cu, cv), M = new THREE.Matrix4().makeTranslation(x, 0, z).multiply(new THREE.Matrix4().makeTranslation(0, top, 0)).multiply(new THREE.Matrix4().makeRotationZ(0.35)).multiply(new THREE.Matrix4().makeTranslation(0, -top, 0)), put = (geo: THREE.BufferGeometry, col: string, dx: number, y: number): void => { g.add(geo, col, M.clone().multiply(new THREE.Matrix4().makeTranslation(dx, y, 0))); };
      put(new THREE.BoxGeometry(11, 1.5, 2.6), '#c2262d', 0, 2.6); put(new THREE.BoxGeometry(11.2, 0.3, 2.8), '#f2c41c', 0, 3.4); for (const s of [-1, 1]) { put(new THREE.BoxGeometry(1.6, 2.6, 2.2), '#c2262d', s * 5.8, 3.6); put(new THREE.CylinderGeometry(0.1, 0.1, 10.4, 6), '#2f8a5a', s * 2.6, 8.0); } put(new THREE.SphereGeometry(0.7, 8, 6), '#3fa34d', 6.4, 5.3);
      box(cu, 0.5, cv - 7, 8, 1.0, 3, '#8a857a'); k.rail([W(cu - 9, cv - 5.4), W(cu + 9, cv - 5.4)], 1.0, STEEL); }
    // ---- the rocket with aeroplanes on coloured arms
    { const cu = -30, cv = 45, [x, z] = W(cu, cv); g.cyl(x, 0, z, 3.0, 0.6, '#8a857a', 16).cyl(x, 0.6, z, 1.0, 7.0, '#c8ccd0', 14).cyl(x, 7.6, z, 1.0, 2.4, '#e8ecef', 14, 0.05); for (const a of [0, 2.09, 4.19]) g.cyl(x + Math.cos(a) * 1.3, 0.6, z + Math.sin(a) * 1.3, 0.4, 3.2, '#c2262d', 8, 0.1); g.cyl(x, 4.0, z, 1.05, 0.5, '#c2262d', 14); solid(cu, cv, 3, 9);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, R = 9, pu = cu + Math.cos(a) * R, pv = cv + Math.sin(a) * R, y = 3.4 + (i % 2) * 1.8; rod([cu, 2.6, cv], [pu, y, pv], COLS[i % 6], 0.16); const [px, pz] = W(pu, pv), M = new THREE.Matrix4().makeTranslation(px, y, pz).multiply(new THREE.Matrix4().makeRotationY(-a + Math.PI / 2));
        g.add(new THREE.SphereGeometry(0.75, 10, 8), '#f4f4f1', M.clone().multiply(new THREE.Matrix4().makeScale(2.2, 0.8, 0.9))); g.add(new THREE.BoxGeometry(0.7, 0.08, 3.4), COLS[(i + 2) % 6], M); g.add(new THREE.BoxGeometry(0.5, 0.9, 0.08), COLS[(i + 2) % 6], M.clone().multiply(new THREE.Matrix4().makeTranslation(-1.4, 0.5, 0))); }
      k.rail(Array.from({ length: 21 }, (_, i): P2 => W(cu + Math.cos((i / 20) * Math.PI * 2) * 12, cv + Math.sin((i / 20) * Math.PI * 2) * 12)), 1.0, '#2f7fd0', false); }
    // ---- the bumper cars' shed: a green roof on yellow posts, a dark floor, cars
    { const u0 = -98, u1 = -58, v0 = 20, v1 = 42; mb.polygon(rect(u0, u1, v0, v1), 0.1, C('#2a2c30')); for (const u of [u0, (u0 + u1) / 2, u1]) for (const v of [v0, v1]) { box(u, 2.4, v, 0.35, 4.8, 0.35, '#f2c41c'); solid(u, v, 0.3, 5); }
      for (const s of [-1, 1]) { const [x, z] = W((u0 + u1) / 2, (v0 + v1) / 2 + s * 5.6); g.add(new THREE.BoxGeometry(u1 - u0 + 2, 0.15, 12), '#3fa34d', new THREE.Matrix4().makeTranslation(x, 5.6, z).multiply(new THREE.Matrix4().makeRotationX(s * 0.18))); } box((u0 + u1) / 2, 1.4, v1, u1 - u0, 2.8, 0.15, '#e9e2d0'); k.rail([W(u0, v0), W(-70, v0)], 1.0, '#f2c41c');
      for (let i = 0; i < 8; i++) { const u = u0 + 5 + (i % 4) * 9 + (i > 3 ? 3 : 0), v = v0 + 6 + Math.floor(i / 4) * 9, [x, z] = W(u, v); g.sphere(x, 0.5, z, 1.0, COLS[i % 6], 1.25, 0.45, 0.9).sphere(x, 0.3, z, 1.1, '#18181a', 1.3, 0.25, 0.95).cyl(x - 0.7, 0.5, z, 0.03, 3.6, '#8f969c', 4); g.box(x - 0.3, 0.95, z, 0.7, 0.5, 0.9, '#27323a', 0); } }
    // ---- the drop tower, the teal-roofed pavilion
    { const [x, z] = W(10, 155); for (const dx of [-1.1, 1.1]) for (const dz of [-1.1, 1.1]) g.cyl(x + dx, 0, z + dz, 0.12, 32, '#8f969c', 6); for (let y = 2; y < 32; y += 3) { g.box(x, y, z, 2.3, 0.1, 2.3, '#8f969c', 0); k.rod([x - 1.1, y, z - 1.1], [x + 1.1, y + 3, z - 1.1], '#8f969c', 0.05); k.rod([x - 1.1, y, z + 1.1], [x + 1.1, y + 3, z + 1.1], '#8f969c', 0.05); } g.box(x, 22, z, 4.6, 1.4, 4.6, '#c2262d', 0); g.box(x, 32.4, z, 3.2, 0.8, 3.2, '#2f7fd0', 0); g.cyl(x, 0, z, 3.4, 0.6, '#8a857a', 12); k.solid.push([x, z, 3.2, 30]); if (NIGHT) k.bulbs.add(x, 33, z, '#ff5a4a', -1, 8); }
    { const [x, z] = W(-24, 112); g.box(x, 0.3, z, 11, 0.6, 9, '#8a857a', 0); for (const dx of [-4.5, 4.5]) for (const dz of [-3.5, 3.5]) { g.cyl(x + dx, 0.6, z + dz, 0.25, 3.6, '#c2262d', 8); k.solid.push([x + dx, z + dz, 0.3, 4]); } g.cyl(x, 4.2, z, 8.2, 1.6, '#2f9a8a', 4, 3.4).cyl(x, 5.8, z, 2.6, 1.2, '#c2262d', 4).cyl(x, 7.0, z, 4.2, 1.4, '#2f9a8a', 4, 0.2); }
    // ---- the water park: the wave pool, the play tower with slides, the slide tower with coloured chutes, tents, the castle front
    k.rail([W(-52, 64), W(-52, 162)], 1.1, '#2f7fd0'); k.rail([W(-112, 64), W(-52, 64)], 1.1, '#2f7fd0', false);
    { const pool = rect(-108, -62, 118, 158); mb.polygon(pool, 0.14, C('#5fd0e0')); mb.slab([...pool, pool[0]], 1.2, 0, 0.22, C('#e9e2d0')); for (let i = 0; i < 5; i++) mb.polygon(rect(-108, -62, 150 - i * 6, 150.5 - i * 6), 0.16, C('#c8f2f6'));
      const p2 = rect(-108, -66, 72, 108); mb.polygon(p2, 0.14, C('#6fd8e4')); mb.slab([...p2, p2[0]], 1.0, 0, 0.22, C('#e9e2d0'));
      const [x, z] = W(-88, 90); for (const dx of [-3, 3]) for (const dz of [-3, 3]) g.cyl(x + dx, 0, z + dz, 0.18, 7, '#2f7fd0', 6); g.box(x, 3.2, z, 7, 0.25, 7, '#f2c41c', 0); g.box(x, 5.6, z, 7, 0.25, 7, '#e8792b', 0); g.cyl(x, 7, z, 4.6, 2.6, '#f2c41c', 12, 0.2); for (let i = 0; i < 12; i += 2) g.add(new THREE.CylinderGeometry(0.22, 4.62, 2.62, 12, 1, true, (i / 12) * Math.PI * 2, Math.PI / 6), '#2f7fd0', new THREE.Matrix4().makeTranslation(x, 8.31, z)); g.sphere(x, 10.2, z, 0.7, '#c2262d');
      rod([-85, 3.3, 90], [-76, 0.4, 96], '#3fa34d', 0.7); rod([-91, 3.3, 90], [-100, 0.4, 84], '#d83a3a', 0.7); rod([-88, 5.7, 93], [-88, 3.0, 100], '#e8792b', 0.6); rod([-88, 3.0, 100], [-80, 0.4, 104], '#e8792b', 0.6); k.solid.push([x, z, 4.5, 8]);
      const [tx, tz] = W(-70, 140); for (const dx of [-2.5, 2.5]) for (const dz of [-2.5, 2.5]) g.cyl(tx + dx, 0, tz + dz, 0.22, 15, '#8f969c', 6); for (const y of [5, 10, 14.6]) g.box(tx, y, tz, 6, 0.25, 6, '#c8ccd0', 0); g.cyl(tx, 15, tz, 5, 2.2, '#e8792b', 8, 0.3); k.solid.push([tx, tz, 3.6, 15]);
      const chute = (pts: [number, number, number][], col: string): void => { for (let i = 0; i + 1 < pts.length; i++) rod(pts[i], pts[i + 1], col, 0.75); };
      chute([[-73, 14.4, 140], [-84, 11, 148], [-96, 8, 146], [-102, 5, 136], [-96, 2.4, 126], [-88, 0.6, 124]], '#e8792b'); chute([[-70, 9.8, 137], [-74, 7, 128], [-84, 4.4, 122], [-94, 2, 124], [-98, 0.6, 130]], '#3fa34d'); chute([[-72, 4.8, 138], [-80, 2.6, 134], [-84, 0.6, 134]], '#f2c41c');
      for (let i = 0; i < 5; i++) { const [cx, cz] = W(-60, 74 + i * 9); for (const dx of [-3, 3]) for (const dz of [-3, 3]) g.cyl(cx + dx, 0, cz + dz, 0.08, 2.8, STEEL, 5); g.cyl(cx, 2.8, cz, 4.6, 2.6, '#f4f4f1', 4, 0.1); }
      const [u0, u1, v0, v1, h] = BLOCKS[1]; box((u0 + u1) / 2, h / 2, (v0 + v1) / 2, u1 - u0, h, v1 - v0, '#e3c88a'); for (let u = u0; u <= u1; u += 2.2) box(u + 0.6, h + 0.5, v0 + 0.4, 1.1, 1.0, 0.8, '#e3c88a'); for (const u of [u0 + 4, (u0 + u1) / 2, u1 - 4]) { box(u, h / 2 + 2.5, v0, 7, h + 5, 1.6, '#d8b877'); box(u, h + 5.4, v0, 7.6, 0.8, 2.2, '#c9a23a'); }
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const c = cv.getContext('2d')!; c.fillStyle = '#e3c88a'; c.fillRect(0, 0, 1024, 256); for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) { const x = 16 + i * 64, y = 20 + r * 80; c.fillStyle = '#f1ede4'; c.fillRect(x - 4, y - 4, 40, 60); c.fillStyle = NIGHT ? '#e8c874' : '#2f8a5a'; c.beginPath(); c.moveTo(x, y + 52); c.lineTo(x, y + 16); c.arc(x + 16, y + 16, 16, Math.PI, 0); c.lineTo(x + 32, y + 52); c.fill(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; sign((u0 + u1) / 2, h / 2, v0 - 0.86, u1 - u0, h, t, 'n'); }
    // ---- flags along the wall, shrubs along the avenue
    for (let u = U0 + 8; u < U1; u += 16) if (Math.abs(u) > 24) { const [x, z] = W(u, 0.6); g.cyl(x, 0, z, 0.05, 6.5, STEEL, 5); g.box(x + 0.55, 6.1, z, 1.0, 0.6, 0.03, COLS[Math.abs(Math.round(u)) % 6], 0); }
    for (let v = 6; v < 158; v += 5) for (const s of [-1, 1]) { const [x, z] = W(s * 9.8, v + 2.5); k.shrub(x, z, ['#c2262d', '#f2c41c', '#e86aa0'][Math.round(v / 5) % 3], 0.45); }
    k.finish();
  }
}
