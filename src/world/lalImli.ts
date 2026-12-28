import * as THREE from 'three';
import { Geo, banner, bannerMat, litMat } from './geo';
import { makeGroundMaterial } from './ground';
import { MeshBuilder } from './meshBuilder';
import { NIGHT } from './night';
import { pointInPoly, signedArea, type Building, type MapData, type P2 } from './types';

/*
 Lal Imli (the fourth of Kanpur's places built from references, 2026-12-28): the woollen mill at the head of the Mall Road,
 shut for years, its clock tower the city's best known. From frames of a news report on the tower's clocks and a walk
 round the mill (YouTube: "Kanpur Lal Imli Mill Mystery ...", "Hindustan Me Europe Jaisi Building Lal Imli Kanpur ...") and
 OpenStreetMap's footprints of the complex (23 blocks, all named "Lal Imli Complex"), which are kept exactly:

   the blocks     three storeys of red-brown brick in regular bays between brick piers: a window under a shallow arch in
                  each, many small panes, some broken; pale stone sills and bands; a toothed cornice; a sloping stone foot
   the tower      at the corner on the Mall Road's roundabout: a square brick shaft with slit windows, a white clock
                  face in a stone ring on each side, a tiled pyramid cap, a pinnacle at each corner
   the name       LALIMLI in red letters on a white board, on a gable over that corner
   the chimney    a tall round brick stack in the yard (my own placing: none shows in the frames)

 The footprints go back into the map once the city is built (main.ts), for the minimap and for collision.
*/

export const LAL_IMLI: Building[] = [];
const AREA = 'kidwai_nagar_2';
const BRICK = '#96503c', BRICK_D = '#7c3f2f', STONE = '#cdbfa3', ROOF = '#6f6a62';
const C = (h: string): THREE.Color => new THREE.Color(h);

/** before the city is built: the complex's blocks out of the city's build (drawn here) */
export function clearLalImli(map: MapData): void {
  if (map.area !== AREA) return;
  LAL_IMLI.splice(0, LAL_IMLI.length, ...map.buildings.filter((b) => b.name === 'Lal Imli Complex'));
  map.buildings = map.buildings.filter((b) => b.name !== 'Lal Imli Complex');
}

/** one bay of one floor: brick, a pier at each side, a window under a shallow arch, stone sill and band */
function bayTexture(): THREE.CanvasTexture {
  const W = 256, H = 320, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = BRICK; g.fillRect(0, 0, W, H);
  let s = 7;
  const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let y = 0; y < H; y += 8) for (let x = (y / 8) % 2 ? -12 : 0; x < W; x += 24) {      // the courses
    const v = r();
    g.fillStyle = v < 0.2 ? '#84432f' : v < 0.4 ? '#a35a44' : v < 0.48 ? '#6f3a2a' : BRICK;
    g.fillRect(x + 1, y + 1, 22, 6);
  }
  g.fillStyle = 'rgba(40,24,16,0.28)'; for (let i = 0; i < 40; i++) g.fillRect(r() * W, r() * H, 3 + r() * 20, 20 + r() * 80);   // streaks of grime
  // the piers, standing forward: lighter face, a shadow line
  for (const x of [0, W - 26]) { g.fillStyle = 'rgba(255,220,190,0.10)'; g.fillRect(x, 0, 26, H); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x ? x - 3 : 26, 0, 3, H); }
  // the stone band at the floor, the sill
  g.fillStyle = STONE; g.fillRect(0, H - 14, W, 14); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, H - 16, W, 2);
  const wx = 74, ww = 108, wy = 86, wh = 150;
  g.fillStyle = STONE; g.fillRect(wx - 8, wy + wh, ww + 16, 10);
  // the window: a shallow arch of brick on end over it, a dark opening, panes
  g.fillStyle = '#6f3a2a'; g.beginPath(); g.moveTo(wx - 10, wy + 14); g.quadraticCurveTo(wx + ww / 2, wy - 26, wx + ww + 10, wy + 14); g.lineTo(wx + ww + 10, wy + 26); g.quadraticCurveTo(wx + ww / 2, wy - 12, wx - 10, wy + 26); g.fill();
  g.fillStyle = '#1d2226'; g.beginPath(); g.moveTo(wx, wy + 22); g.quadraticCurveTo(wx + ww / 2, wy - 8, wx + ww, wy + 22); g.lineTo(wx + ww, wy + wh); g.lineTo(wx, wy + wh); g.fill();
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
    const v = r();
    g.fillStyle = v < 0.16 ? '#0e1114' : v < 0.5 ? '#5d6a6e' : '#7f8b8c';                    // a broken pane, a dusty one, one catching the sky
    g.fillRect(wx + 3 + i * 26, wy + 26 + j * 20.5, 23, 17.5);
  }
  g.fillStyle = STONE; g.fillRect(wx + ww / 2 - 7, wy - 4, 14, 20);                          // the keystone
  // a toothed course under the band above
  g.fillStyle = BRICK_D; for (let x = 0; x < W; x += 16) g.fillRect(x, 0, 9, 10);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function clockTexture(): THREE.CanvasTexture {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = BRICK; g.fillRect(0, 0, S, S);
  g.fillStyle = STONE; g.beginPath(); g.arc(S / 2, S / 2, 118, 0, 7); g.fill();
  g.fillStyle = '#f3efe2'; g.beginPath(); g.arc(S / 2, S / 2, 100, 0, 7); g.fill();
  g.strokeStyle = '#1b1b1b'; g.lineWidth = 3; g.beginPath(); g.arc(S / 2, S / 2, 96, 0, 7); g.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = i % 3 ? 4 : 8; g.beginPath(); g.moveTo(S / 2 + Math.sin(a) * 76, S / 2 - Math.cos(a) * 76); g.lineTo(S / 2 + Math.sin(a) * 92, S / 2 - Math.cos(a) * 92); g.stroke(); }
  g.lineCap = 'round';
  g.lineWidth = 9; g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(S / 2 + Math.sin(5.3) * 50, S / 2 - Math.cos(5.3) * 50); g.stroke();     // ten past ten
  g.lineWidth = 6; g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(S / 2 + Math.sin(1.05) * 78, S / 2 - Math.cos(1.05) * 78); g.stroke();
  g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(S / 2, S / 2, 7, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class LalImli {
  readonly group = new THREE.Group();

  static make(map: MapData): LalImli | null { return map.area === AREA && LAL_IMLI.length ? new LalImli(map) : null; }

  private constructor(map: MapData) {
    const mb = new MeshBuilder(), geo = new Geo();
    // ---- the blocks' walls: one textured quad a side, the bay repeated along it and up its three floors
    const pos: number[] = [], uv: number[] = [], nor: number[] = [];
    for (const b of LAL_IMLI) {
      const pts = signedArea(b.pts) > 0 ? b.pts : [...b.pts].reverse(), n = pts.length, H = b.h, FOOT = 1.0;
      for (let i = 0; i < n; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], L = Math.hypot(bx - ax, bz - az);
        if (L < 0.5) continue;
        const bays = Math.max(1, Math.round(L / 4.2)), nx = (bz - az) / L, nz = -(bx - ax) / L;
        pos.push(ax, FOOT, az, bx, FOOT, bz, bx, H, bz, ax, FOOT, az, bx, H, bz, ax, H, az);
        uv.push(0, 0, bays, 0, bays, 3, 0, 0, bays, 3, 0, 3);
        for (let k = 0; k < 6; k++) nor.push(nx, 0, nz);
      }
      const ring = [...pts, pts[0]];
      mb.slab(ring, 0.5, 0, 1.0, C(STONE));                       // the stone foot
      mb.slab(ring, 0.7, H - 0.15, H + 0.25, C(BRICK_D));         // the cornice
      mb.slab(ring, 0.36, H + 0.25, H + 1.0, C(BRICK));           // the parapet
      mb.slab(ring, 0.5, H + 1.0, H + 1.12, C(STONE));
      mb.polygon(pts, H + 0.3, C(ROOF));
      // the roof's lights: ridges of glass and tin across the bigger sheds
      const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      const [ax, az] = pts[0], [bx, bz] = pts[1], ry = Math.atan2(bx - ax, bz - az);
      for (let k = -3; k <= 3; k++) {
        const x = cx + Math.cos(ry) * k * 6, z = cz - Math.sin(ry) * k * 6;
        if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([u, v]) => pointInPoly(x + Math.sin(ry) * u * 6 + Math.cos(ry) * v * 1.6, z + Math.cos(ry) * u * 6 - Math.sin(ry) * v * 1.6, pts))) geo.box(x, H + 1.0, z, 3.0, 1.4, 12, k % 2 ? '#59626a' : '#6d6f6c', ry);
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    wg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const walls = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: bayTexture(), roughness: 0.93, metalness: 0, side: THREE.DoubleSide }));
    walls.castShadow = walls.receiveShadow = true;

    // ---- the clock tower: at the complex's corner nearest the Mall Road's roundabout
    const rb = map.roads.filter((r) => r.name === 'The Mall Road').flatMap((r) => r.pts);
    const target: P2 = rb.length ? [rb.reduce((s2, p) => s2 + p[0], 0) / rb.length, rb.reduce((s2, p) => s2 + p[1], 0) / rb.length] : [-224, 338];
    let corner: P2 = LAL_IMLI[0].pts[0], home = LAL_IMLI[0], best = Infinity;
    for (const b of LAL_IMLI) for (const p of b.pts) { const d = Math.hypot(p[0] - target[0], p[1] - target[1]); if (d < best) { best = d; corner = p; home = b; } }
    const hc: P2 = [home.pts.reduce((s2, p) => s2 + p[0], 0) / home.pts.length, home.pts.reduce((s2, p) => s2 + p[1], 0) / home.pts.length];
    const dl = Math.hypot(hc[0] - corner[0], hc[1] - corner[1]), tx = corner[0] + (hc[0] - corner[0]) / dl * 5.5, tz = corner[1] + (hc[1] - corner[1]) / dl * 5.5;
    const i0 = home.pts.indexOf(corner), nxt = home.pts[(i0 + 1) % home.pts.length], ry = Math.atan2(nxt[0] - corner[0], nxt[1] - corner[1]);
    const T = 8, SH = 31;
    geo.box(tx, SH / 2, tz, T, SH, T, BRICK, ry);
    const c = Math.cos(ry), s = Math.sin(ry), at = (u: number, v: number): [number, number] => [tx + c * u + s * v, tz - s * u + c * v];
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, z] = at(u * T / 2, v * T / 2); geo.box(x, SH / 2 + 3.5, z, 1.2, SH + 7, 1.2, BRICK_D, ry); }   // the corner piers, up past the clock
    for (const y of [15.8, 21, 26, SH]) geo.box(tx, y, tz, T + 0.5, 0.45, T + 0.5, STONE, ry);
    for (let f = 0; f < 4; f++) {                         // slit windows up each face
      const a = ry + f * Math.PI / 2, fx = Math.sin(a), fz = Math.cos(a);
      for (const y of [18.4, 23.5, 28.5]) for (const u of [-1.3, 1.3]) geo.box(tx + fx * (T / 2 + 0.02) + Math.cos(a) * u, y, tz + fz * (T / 2 + 0.02) - Math.sin(a) * u, 0.9, 2.6, 0.08, '#1d2226', a);
    }
    geo.box(tx, SH + 3.5, tz, T - 0.2, 7, T - 0.2, BRICK, ry);                     // the clock stage
    geo.box(tx, SH + 7.1, tz, T + 1.0, 0.6, T + 1.0, STONE, ry);
    const clock = bannerMat(clockTexture(), NIGHT ? 0.5 : 0.05);
    for (let f = 0; f < 4; f++) {
      const a = ry + f * Math.PI / 2, m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), clock);
      m.position.set(tx + Math.sin(a) * (T / 2 - 0.05), SH + 3.5, tz + Math.cos(a) * (T / 2 - 0.05)); m.rotation.y = a;
      this.group.add(m);
    }
    geo.add(new THREE.ConeGeometry((T + 0.6) * 0.72, 6.5, 4).rotateY(Math.PI / 4), '#5d4a40', new THREE.Matrix4().makeRotationY(ry).setPosition(tx, SH + 7.4 + 3.25, tz));
    geo.cyl(tx, SH + 13.8, tz, 0.08, 2.4, '#3a3a3a', 5).sphere(tx, SH + 14.1, tz, 0.3, '#b08a3a');
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, z] = at(u * T / 2, v * T / 2); geo.add(new THREE.ConeGeometry(0.85, 2.6, 4).rotateY(Math.PI / 4), STONE, new THREE.Matrix4().makeRotationY(ry).setPosition(x, SH + 8.7, z)); }

    // ---- the name: on a gable over the wall that faces the roundabout, beside the tower
    const prv = home.pts[(i0 - 1 + home.pts.length) % home.pts.length];
    const edge = [nxt, prv].map((p) => ({ p, mid: [(p[0] + corner[0]) / 2, (p[1] + corner[1]) / 2] as P2 })).sort((a, b) => Math.hypot(a.mid[0] - target[0], a.mid[1] - target[1]) - Math.hypot(b.mid[0] - target[0], b.mid[1] - target[1]))[0];
    const eL = Math.hypot(edge.p[0] - corner[0], edge.p[1] - corner[1]), ex = (edge.p[0] - corner[0]) / eL, ez = (edge.p[1] - corner[1]) / eL;
    let onx = ez, onz = -ex; if ((edge.mid[0] + onx - hc[0]) ** 2 + (edge.mid[1] + onz - hc[1]) ** 2 < (edge.mid[0] - onx - hc[0]) ** 2 + (edge.mid[1] - onz - hc[1]) ** 2) { onx = -onx; onz = -onz; }
    const gx = corner[0] + ex * Math.min(eL * 0.55, 19), gz = corner[1] + ez * Math.min(eL * 0.55, 19), gry = Math.atan2(onx, onz), H = home.h;
    geo.box(gx, H + 2.2, gz, 11, 2.6, 0.5, BRICK, gry).box(gx, H + 3.9, gz, 7.5, 0.9, 0.5, BRICK, gry).box(gx, H + 4.5, gz, 8.2, 0.3, 0.7, STONE, gry);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 2.0), bannerMat(banner(1024, 210, '#efe9dc', '#8c1d18', [{ text: 'LALIMLI', size: 150, color: '#b3261e', y: 112 }]), NIGHT ? 0.35 : 0.05));
    sign.position.set(gx + onx * 0.27, H + 2.25, gz + onz * 0.27); sign.rotation.y = gry;
    this.group.add(sign);

    // ---- the chimney: a round brick stack in the yard, banded, on a square foot (the first clear spot found)
    for (const [x, z] of [[-206, 232], [-262, 222], [-300, 215], [-190, 150], [-330, 200]] as P2[]) {
      if (LAL_IMLI.some((b) => pointInPoly(x, z, b.pts) || b.pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 5))) continue;
      geo.box(x, 2.5, z, 4.6, 5, 4.6, BRICK_D).cyl(x, 5, z, 1.9, 39, BRICK, 14, 1.15).cyl(x, 44, z, 1.35, 1.2, BRICK_D, 14, 1.3);
      for (const y of [12, 22, 32, 40]) geo.cyl(x, y, z, 1.9 - (y - 5) / 39 * 0.75 + 0.06, 0.35, '#3d3530', 14);
      break;
    }

    const blocks = new THREE.Mesh(mb.build(), makeGroundMaterial());
    blocks.castShadow = blocks.receiveShadow = true;
    const things = new THREE.Mesh(geo.build(), litMat({ roughness: 0.9, metalness: 0.02 }));
    things.castShadow = things.receiveShadow = true;
    things.userData.solid = [[tx, tz, T * 0.6, SH + 14]];
    this.group.add(walls, blocks, things);
  }
}
