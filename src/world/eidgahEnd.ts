import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { grimeMat } from './grime';
import { roughBox } from './rough';
import { makeShrubs, makeTrees, TREE, type ShrubLump, type TreeSpot } from './trees';
import { canvasTex } from './srinivasHome';
import { rnd } from './geo';
import { pointInPoly, type MapData, type P2 } from './types';
import { buildEidgahRow, LANE, laneRings } from './eidgahRow';
import type { CollisionWorld } from '../player/collide';

/*
 Where the inner road (OSM 34886234 south of the metro) comes up to the road under the viaduct, after the user's Street
 View photos (2026-12-10): it does not. It is shut, and has always been: nothing drives through, no bus, it is reached
 only from inside. At the corner a caged transformer (a yellow welded grid round a plinth, the blue transformer, black
 cables up its pole), an old plastered wall with a painter's ad (a made-up number), a maroon pole with a temple poster;
 behind, a dirt yard: old handcarts heaped, rubbish along the walls, a tricycle cart, a tree in an orange ring, a stall,
 a pole with a meter box and a black hose; and across it all a grey cement wall in panels, trees beyond. The road
 itself comes from inside (the south) as a lane and ends at that wall. West of that lane, up to the road under the
 viaduct, the plot is walled all round in the same panels and full of trees (woodEidgahPlot, PLOT).

 blockEidgahEnd(map) changes the map's roads (before anything is built from it): the main road stops at the lane's
 junction, the lane goes on to the wall, the road under the viaduct starts past the yard and a short road along the
 viaduct joins it to Palika Stadium Lane (44135093) as at the corner. buildEidgahEnd() dresses the yard.
*/

const MAIN = 34886234, STADIUM_LANE = 44135093;
/** the lane's end (before the wall) and where the road under the viaduct starts */
const LANE_END: P2 = [561.9, -568];
const NORTH: P2 = [562.2, -597];
/** the grey wall across: its two ends */
const WA: P2 = [549.2, -574.1], WB: P2 = [568.6, -568.8];
/** the yard: the wall, the old wall on its west, the road's edge on its north */
const YARD: P2[] = [WA, WB, [568.6, -593.4], [549.2, -593.4]];

/**
 The plot west of the lane from inside, up to the road under the viaduct: walled all round in the same grey panels, full
 of trees (the open ground before Srinivas's house, GROUND in eidgahRow.ts, stays open on its west).
 CROSS: the side that is the wall across the lane's end (built once).
*/
const PLOT: P2[] = [
  [482, -444], [490.2, -447.1], [500, -454], [530.8, -478.3], [533.2, -487.4], [538.3, -503.6], [541.2, -511.4], [556.4, -572.0],
  [548.8, -574.3], [521.3, -575.2], [476, -536.2], [476, -512],
];
const CROSS = 7;
/** the plot's sides along the lane from inside: walled by the lane's own walls (eidgahRow.ts, LANE_PLOTS), not panels */
const LANE_SIDE = new Set([3, 4, 5, 6]);
/** the distance from (x, z) to the lane's middle line */
const fromLane = (x: number, z: number) => Math.min(...LANE.slice(1).map((a, i) => {
  const b = LANE[i], dx = a[0] - b[0], dz = a[1] - b[1];
  const t = Math.max(0, Math.min(1, ((x - b[0]) * dx + (z - b[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - b[0] - dx * t, z - b[1] - dz * t);
}));
const onLaneLot = (x: number, z: number, pad = 0) => laneRings().some((r) => pointInPoly(x, z, r) || (pad > 0 && r.some(([px, pz]) => Math.hypot(px - x, pz - z) < pad)));

const near = (p: P2, q: P2, d = 0.6) => Math.hypot(p[0] - q[0], p[1] - q[1]) < d;

export function blockEidgahEnd(map: MapData): void {
  const main = map.roads.find((r) => r.id === MAIN);
  const lane = map.roads.find((r) => r.id === STADIUM_LANE);
  if (!main || !lane) return;
  const j = main.pts.findIndex((p) => near(p, [535, -475], 1.5));
  const k = main.pts.findIndex((p) => near(p, [546, -510], 1.5));
  const c = lane.pts.find((p) => near(p, [529, -595], 1.5));
  if (j < 0 || k < 0 || !c) return;
  const tail = main.pts.slice(k + 1).filter(([, z]) => z < NORTH[1]);
  const inner = { ...main, id: 990000011, pts: [...main.pts.slice(j, k + 1), LANE_END] as P2[], cls: 'residential', w: 5, lanes: 1, name: 'Eidgah Row', divider: false };
  const north = { ...main, id: 990000012, pts: [NORTH, ...tail] as P2[] };
  const along = { ...lane, id: 990000013, pts: [[...c] as P2, NORTH] as P2[], name: '' };
  main.pts = main.pts.slice(0, j + 1);
  map.roads.push(inner, north, along);
  // the map's trees and poles in the yard
  map.furniture = map.furniture.filter((f) => !pointInPoly(f.p[0], f.p[1], YARD));
  map.buildings = map.buildings.filter((b) => !b.pts.some(([x, z]) => pointInPoly(x, z, YARD)));
  // Eidgah Row's houses and walls along the lane (eidgahRow.ts): the map's own off their ground, and off the lane
  const rings = laneRings();
  const hit = (pts: P2[]) => pts.some(([x, z]) => onLaneLot(x, z) || fromLane(x, z) < 3.4) || rings.some((r) => r.some(([x, z]) => pointInPoly(x, z, pts)));
  map.buildings = map.buildings.filter((b) => !hit(b.pts));
  map.furniture = map.furniture.filter((f) => !onLaneLot(f.p[0], f.p[1], 0.8) && fromLane(f.p[0], f.p[1]) > 3.6);
}

/** the plot's woods: its floor, the trees (as the map's own), none under the viaduct; after the area's own dressing */
export function woodEidgahPlot(map: MapData): void {
  const inside = (x: number, z: number) => pointInPoly(x, z, PLOT);
  map.furniture = map.furniture.filter((f) => !inside(f.p[0], f.p[1]));
  map.buildings = map.buildings.filter((b) => !b.pts.some(([x, z]) => inside(x, z)));
  map.parks.push({ pts: PLOT, name: '', kind: 'woods' });
  const rails = map.rails.map((r) => r.pts);
  const nearRail = (x: number, z: number) => rails.some((pts) => pts.some((a, i) => {
    if (!i) return false;
    const b = pts[i - 1], dx = a[0] - b[0], dz = a[1] - b[1], l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - b[0]) * dx + (z - b[1]) * dz) / l2));
    return Math.hypot(x - b[0] - dx * t, z - b[1] - dz * t) < 8;
  }));
  const edge = (x: number, z: number) => PLOT.some((a, i) => {
    const b = PLOT[(i + 1) % PLOT.length], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < 1.8;
  });
  const STEP = 6.2;
  for (let gx = 470; gx < 565; gx += STEP) for (let gz = -580; gz < -440; gz += STEP) {
    const x = gx + (rnd(gx * 1.7 + gz) - 0.5) * STEP * 0.8, z = gz + (rnd(gz * 2.3 - gx) - 0.5) * STEP * 0.8;
    if (!inside(x, z) || edge(x, z) || nearRail(x, z) || fromLane(x, z) < 5 || onLaneLot(x, z, 1.5) || rnd(x * 3.1 + z) < 0.12) continue;
    map.furniture.push({ t: 'tree', p: [x, z], src: 'eidgah_plot' });
  }
}

type Wall = { ring: P2[]; h: number; base: number; camH: number; thin: boolean };

const trashTex = (): THREE.CanvasTexture => {
  const t = canvasTex(256, 256, (x) => {
    x.fillStyle = '#4b4136'; x.fillRect(0, 0, 256, 256);
    const cols = ['#e8e6e0', '#f2f2ee', '#d84a7a', '#3a62c0', '#3f9a4a', '#e6c63a', '#9a3a8a', '#c0c4c8', '#1e1e20', '#d8743a'];
    for (let i = 0; i < 420; i++) {
      x.fillStyle = cols[Math.floor(rnd(i * 1.7) * cols.length)];
      x.globalAlpha = 0.65 + rnd(i * 2.9) * 0.35;
      x.beginPath(); x.ellipse(rnd(i * 3.1) * 256, rnd(i * 5.3) * 256, 2 + rnd(i * 7.7) * 9, 1.5 + rnd(i * 4.4) * 6, rnd(i) * 3, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

const dirtTex = (): THREE.CanvasTexture => {
  const t = canvasTex(512, 512, (x) => {
    x.fillStyle = '#a39582'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 300; i++) {
      x.fillStyle = rnd(i * 1.9) < 0.55 ? `rgba(80,68,55,${0.06 + rnd(i) * 0.1})` : `rgba(205,198,182,${0.06 + rnd(i) * 0.1})`;
      x.beginPath(); x.ellipse(rnd(i * 2.3) * 512, rnd(i * 3.9) * 512, 6 + rnd(i * 5.1) * 44, 5 + rnd(i * 4.3) * 26, rnd(i) * 3, 0, 7); x.fill();
    }
    for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${rnd(i) < 0.5 ? '70,62,55' : '215,210,200'},0.6)`; x.fillRect(rnd(i * 7.1) * 512, rnd(i * 9.7) * 512, 2 + rnd(i * 3) * 3, 2 + rnd(i * 5) * 2); }
    const lit = ['#eeeeee', '#3a6fd0', '#d23a3a', '#f1d24a', '#d84a7a'];
    for (let i = 0; i < 90; i++) { x.fillStyle = lit[i % lit.length]; x.fillRect(rnd(i * 13.1) * 512, rnd(i * 17.3) * 512, 3 + rnd(i) * 7, 2 + rnd(i * 2) * 4); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** the temple's poster on the pole: saffron, a temple's spire, the words */
const posterTex = (): THREE.CanvasTexture => canvasTex(128, 320, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, '#f6c04a'); g.addColorStop(1, '#e2702a');
  x.fillStyle = g; x.fillRect(0, 0, 128, 320);
  x.fillStyle = '#7a2a8a'; x.beginPath(); x.ellipse(64, 70, 30, 40, 0, 0, 7); x.fill();
  x.fillStyle = '#f4d9a0'; x.beginPath(); x.ellipse(64, 60, 13, 16, 0, 0, 7); x.fill();
  x.fillStyle = '#e8b830'; x.beginPath(); x.moveTo(50, 46); x.lineTo(64, 26); x.lineTo(78, 46); x.fill();
  x.fillStyle = '#f0ece0'; x.fillRect(30, 170, 68, 46); x.beginPath(); x.moveTo(40, 170); x.lineTo(64, 130); x.lineTo(88, 170); x.fill();
  x.fillStyle = '#c8281e'; x.fillRect(0, 236, 128, 84);
  x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center';
  x.fillText('जय श्री राम', 64, 268); x.font = 'bold 15px sans-serif'; x.fillText('धाम मंदिर', 64, 298);
});

/** a painter's ad on the old wall, faded */
const adTex = (): THREE.CanvasTexture => canvasTex(256, 192, (x) => {
  x.fillStyle = '#d6b25a'; x.fillRect(0, 0, 256, 192);
  x.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 40; i++) x.fillRect(rnd(i * 3.3) * 256, rnd(i * 5.1) * 192, 10 + rnd(i) * 30, 3);
  x.fillStyle = '#9a2418'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center';
  x.fillText('पेंटिंग एवं कार्टून', 128, 50); x.font = 'bold 20px sans-serif'; x.fillText('के लिये सम्पर्क करें', 128, 88);
  x.fillStyle = '#1a1a1a'; x.font = 'bold 30px sans-serif'; x.fillText('90000 67890', 128, 150);
});

/** the tricycle cart's side: a made-up shop */
const cartTex = (): THREE.CanvasTexture => canvasTex(256, 64, (x) => {
  x.fillStyle = '#b89a62'; x.fillRect(0, 0, 256, 64);
  x.fillStyle = 'rgba(70,50,30,0.25)'; for (let i = 0; i < 30; i++) x.fillRect(rnd(i * 2.2) * 256, rnd(i * 4.4) * 64, 20 + rnd(i) * 40, 2);
  x.fillStyle = '#5a3a1e'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.fillText('राजू सीमेंट स्टोर', 128, 44);
});

/**
 * The shut end's yard (see the top): meshes, merged by material, and its walls.
 */
export function buildEidgahEnd(): { group: THREE.Group; walls: Wall[] } {
  const g = new THREE.Group();
  g.name = 'eidgah_end';
  const walls: Wall[] = [];
  const solid = (ring: P2[], h: number, thin = false) => walls.push({ ring, h, base: 0, camH: h > 1.6 ? h : 0, thin });
  const post = (x: number, z: number, r: number, h: number) => solid([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], h);
  const rect = (x: number, z: number, w: number, d: number, ry: number): P2[] => {
    const c = Math.cos(ry), s = Math.sin(ry);
    return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c] as P2);
  };
  let seed = 51;
  // ---- every plain piece goes in its material's list, merged at the end
  const lots = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, M: THREE.Matrix4) => {
    const ge = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(M);
    if (!ge.getAttribute('normal')) ge.computeVertexNormals();
    for (const n of Object.keys(ge.attributes)) if (n !== 'position' && n !== 'normal') ge.deleteAttribute(n);
    let l = lots.get(m); if (!l) lots.set(m, (l = []));
    l.push(ge);
  };
  const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const at = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), ONE);
  const blk = (w: number, h: number, d: number) => {
    const thin = Math.min(w, h, d);
    return thin < 0.07 ? new THREE.BoxGeometry(w, h, d) : roughBox(w, h, d, seed++, { edge: Math.min(0.03, thin * 0.12), jitter: Math.min(0.025, thin * 0.05), chip: 0.25 });
  };
  /** a block, its foot's middle at (x, y, z), in M's frame if given */
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ry = 0, M?: THREE.Matrix4, rx = 0, rz = 0) => {
    const L = at(x, y + h / 2, z, ry, rx, rz);
    put(blk(w, h, d), m, M ? M.clone().multiply(L) : L);
  };
  const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 9, M?: THREE.Matrix4, rx = 0, rz = 0) => {
    const L = at(x, y, z, 0, rx, rz).multiply(new THREE.Matrix4().makeTranslation(0, h / 2, 0));
    put(new THREE.CylinderGeometry(r0, r1, h, seg), m, M ? M.clone().multiply(L) : L);
  };
  const tube = (pts: [number, number, number][], r: number, m: THREE.Material) =>
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), pts.length * 6, r, 5), m, new THREE.Matrix4());
  const sheet = (w: number, h: number, map: THREE.Texture, x: number, y: number, z: number, ry: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
    p.position.set(x, y, z); p.rotation.y = ry; p.receiveShadow = true; g.add(p);
  };
  const std = (color: string, rough = 0.9, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  const plaster = grimeMat({ color: '#b9ab90', roughness: 1 }, { streak: 1, dirt: 0.9, crack: 0.8, grain: 0.8, bump: 1.6, edge: 0.7 });
  const grey = grimeMat({ color: '#aaa69c', roughness: 1 }, { streak: 0.8, dirt: 0.8, crack: 0.5, grain: 0.9, bump: 1.4, edge: 0.6 });
  const cement = grimeMat({ color: '#9a968e', roughness: 1 }, { dirt: 1, crack: 0.7, bump: 1.2, edge: 0.6 });
  const bare = grimeMat({ color: '#a0563e', roughness: 1 }, { brick: true, dirt: 0.8, crack: 0.5, bump: 2, streak: 0.6 });
  const maroon = grimeMat({ color: '#7a2a26', roughness: 0.9 }, { dirt: 0.7, streak: 0.6, edge: 0.8 });
  const orange = grimeMat({ color: '#d4713a', roughness: 1 }, { dirt: 0.8, crack: 0.8, edge: 0.6 });
  const cage = std('#a48a3e', 0.65, { metalness: 0.35 });
  const blue = std('#2b4f8a', 0.55, { metalness: 0.3 });
  const dark = std('#141416', 0.55);
  const rust = std('#4e3a2c', 0.85, { metalness: 0.35 });
  const wood = std('#6a5440', 0.95);
  const white = std('#d9dcd8', 0.5);
  const soil = std('#3e342a', 1);
  const trees: TreeSpot[] = [];
  const shrubs: ShrubLump[] = [];

  // ---- the yard's ground: bare dirt, trodden
  {
    const shape = new THREE.Shape(YARD.map(([x, z]) => new THREE.Vector2(x, -z)));
    const t = dirtTex(); t.repeat.set(1 / 14, 1 / 14);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.receiveShadow = true; g.add(m);
  }

  // ---- the grey wall in panels: across the lane's end, and round the wooded plot (all but the stretch across)
  const panelWall = (A: P2, B: P2, H = 2.3) => {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, ry = Math.atan2(-uz, ux);
    const nx = uz, nz = -ux, bays = Math.max(1, Math.round(L / 3.6)), bw = L / bays;
    box(L, H, 0.26, grey, A[0] + ux * L / 2, 0, A[1] + uz * L / 2, ry);
    box(L + 0.1, 0.08, 0.34, grey, A[0] + ux * L / 2, H, A[1] + uz * L / 2, ry);
    for (let i = 0; i <= bays; i++) {
      const s = i * bw, x = A[0] + ux * s, z = A[1] + uz * s;
      box(0.42, H + 0.12, 0.42, grey, x, 0, z, ry);
      if (i === bays) continue;
      for (const e of [1, -1]) {
        const c = s + bw / 2, cx = A[0] + ux * c + nx * 0.15 * e, cz = A[1] + uz * c + nz * 0.15 * e, pw = bw - 1.0, ph = H - 1.05;
        box(pw, 0.07, 0.05, grey, cx, 0.55, cz, ry); box(pw, 0.07, 0.05, grey, cx, 0.55 + ph, cz, ry);
        box(0.07, ph, 0.05, grey, cx - ux * pw / 2, 0.55, cz - uz * pw / 2, ry); box(0.07, ph, 0.05, grey, cx + ux * pw / 2, 0.55, cz + uz * pw / 2, ry);
      }
    }
    solid([[A[0] + nx * 0.2, A[1] + nz * 0.2], [B[0] + nx * 0.2, B[1] + nz * 0.2], [B[0] - nx * 0.2, B[1] - nz * 0.2], [A[0] - nx * 0.2, A[1] - nz * 0.2]], H, true);
  };
  panelWall(WA, WB);
  for (let i = 0; i < PLOT.length; i++) {
    if (i === CROSS || LANE_SIDE.has(i)) continue;
    // (the side along the lane home stops short of the corner, where the kiosk stands)
    const B = PLOT[(i + 1) % PLOT.length], A = PLOT[i];
    if (LANE_SIDE.has(i + 1)) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), k = (L - 2.4) / L; panelWall(A, [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k]); }
    else panelWall(A, B);
  }
  // trees beyond the wall across
  trees.push([553.5, -566.5, 0.31, TREE.neem], [551.5, -561.0, 0.77, TREE.neem], [550.5, -570.2, 0.12, TREE.small]);
  // in the plot: a solar lamp, old concrete pipes lying in the grass, posts of a fence long gone
  {
    const [x, z] = [492, -528];
    cyl(0.05, 0.06, 5.2, white, x, 0, z, 7);
    box(1.3, 0.05, 0.8, std('#24324a', 0.3, { metalness: 0.5 }), x, 5.2, z, 0.4, undefined, 0.5);
    box(0.25, 0.35, 0.18, white, x, 3.4, z + 0.1);
    for (let i = 0; i < 3; i++) put(new THREE.CylinderGeometry(0.45, 0.45, 2.4, 14, 1, true), cement, at(486 + i * 2.8, 0.45, -521 - i * 1.2, 0.6 + i * 0.2, 0, Math.PI / 2));
    for (let i = 0; i < 5; i++) box(0.08, 1.4 + rnd(i) * 0.5, 0.08, rust, 500 + i * 3.1, 0, -540.5 - i * 2.4, 0, undefined, (rnd(i * 3) - 0.5) * 0.2);
    for (let i = 0; i < 40; i++) {
      const sx = 480 + rnd(i * 2.3) * 70, sz = -560 + rnd(i * 4.1) * 110;
      if (pointInPoly(sx, sz, PLOT) && fromLane(sx, sz) > 4.5 && !onLaneLot(sx, sz, 1)) shrubs.push([sx, 0.5, sz, 0.6 + rnd(i) * 0.7, rnd(i * 5)]);
    }
  }

  // ---- the old wall on the west: plaster gone in patches, the painter's ad facing the road; brick rooms behind under a tarp
  {
    const x = 549.0, z0 = -592.8, z1 = -574.0, H = 2.2;
    box(0.3, H, z1 - z0, plaster, x, 0, (z0 + z1) / 2);
    box(0.4, 0.3, z1 - z0 + 0.1, cement, x, 0, (z0 + z1) / 2);
    for (let i = 0; i < 6; i++) box(0.04, 0.4 + rnd(i * 3) * 0.6, 0.6 + rnd(i * 5) * 1.2, bare, x + 0.15, 0.4 + rnd(i * 7) * 1.1, z0 + 1.5 + i * 3.0);
    // its end along the road, the ad on it
    box(5.0, H, 0.3, plaster, x - 2.35, 0, z0);
    sheet(1.6, 1.15, adTex(), x - 1.6, 1.15, z0 - 0.17, Math.PI);
    box(0.04, 0.5, 0.9, bare, x - 4.0, 1.3, z0 - 0.16, Math.PI / 2);
    solid([[x - 0.2, z0 - 0.2], [x + 0.2, z0 - 0.2], [x + 0.2, z1], [x - 0.2, z1]], H, true);
    solid([[x - 4.85, z0 - 0.2], [x, z0 - 0.2], [x, z0 + 0.2], [x - 4.85, z0 + 0.2]], H, true);
    box(4.2, 2.6, 3.4, bare, 546.6, 0, -582.5); box(3.2, 3.0, 3.0, bare, 546.3, 0, -578.0);
    const tarp = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.8, 6, 6), std('#2d5aa8', 0.8, { side: THREE.DoubleSide }));
    const tp = tarp.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < tp.count; i++) tp.setZ(i, (rnd(i * 1.3) - 0.5) * 0.25 - Math.abs(tp.getX(i)) * 0.06);
    tarp.geometry.computeVertexNormals();
    tarp.rotation.x = -Math.PI / 2; tarp.position.set(546.6, 2.65, -582.5); tarp.castShadow = true; g.add(tarp);
    tank(546.0, 3.0, -578.5);
  }

  // ---- the corner pole, maroon, the poster on it, bills pasted lower down
  {
    const [x, z] = [550.4, -593.6];
    cyl(0.11, 0.13, 7.2, maroon, x, 0, z, 10);
    box(0.24, 0.45, 0.24, cement, x, 0, z);
    sheet(0.55, 1.35, posterTex(), x, 2.6, z - 0.14, Math.PI);
    box(1.4, 0.08, 0.08, maroon, x, 6.7, z);
    post(x, z, 0.16, 7);
  }

  // ---- the transformer in its cage: a welded grid, a door hanging open; on a plinth inside, cables up its pole
  {
    const cx = 554.2, cz = -589.0, W = 3.4, D = 2.8, H = 2.5, b = 0.035;
    const side = (x0: number, z0: number, x1: number, z1: number, M?: THREE.Matrix4) => {
      const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, ry = Math.atan2(-uz, ux);
      for (let s = 0; s <= L + 0.01; s += L / Math.round(L / 0.3)) box(b, H, b, cage, x0 + ux * s, 0.05, z0 + uz * s, ry, M);
      for (let y = 0.15; y <= H; y += 0.33) box(L, b, b, cage, x0 + ux * L / 2, y, z0 + uz * L / 2, ry, M);
      box(0.07, H + 0.08, 0.07, cage, x0, 0, z0, ry, M); box(0.07, H + 0.08, 0.07, cage, x1, 0, z1, ry, M);
    };
    const x0 = cx - W / 2, x1 = cx + W / 2, z0 = cz - D / 2, z1 = cz + D / 2;
    side(x0, z0, x1 - 1.1, z0);                         // the road's side: the door's gap at its east end
    side(x0, z1, x1, z1); side(x0, z0, x0, z1); side(x1, z0, x1, z1);
    // the door, swung out and sagging
    const door = new THREE.Matrix4().compose(V.set(x1, 0, z0), Q.setFromEuler(E.set(0, -2.2, 0.05, 'YXZ')), ONE);
    side(0, 0, 1.05, 0, door);
    solid([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], H, true);
    // inside
    box(2.4, 0.75, 1.8, cement, cx, 0, cz + 0.2);
    box(1.15, 1.05, 0.8, blue, cx - 0.2, 0.75, cz + 0.25);
    for (let i = 0; i < 7; i++) box(0.03, 0.8, 0.22, blue, cx - 0.7 + i * 0.17, 0.85, cz - 0.27);
    cyl(0.18, 0.18, 0.9, blue, cx - 0.65, 1.95, cz + 0.25, 12, undefined, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) cyl(0.04, 0.06, 0.35, white, cx - 0.5 + i * 0.3, 1.8, cz + 0.4, 7);
    box(0.5, 0.8, 0.35, std('#8fa39a', 0.6, { metalness: 0.4 }), cx + 1.0, 0.75, cz + 0.55);    // a panel box
    const px = cx + 0.75, pz = cz - 0.35;
    cyl(0.12, 0.17, 9, cement, px, 0, pz, 8);
    box(1.8, 0.1, 0.1, rust, px, 8.4, pz); box(1.2, 0.1, 0.1, rust, px, 6.6, pz);
    for (const e of [-0.7, 0, 0.7]) cyl(0.04, 0.06, 0.28, white, px + e, 8.5, pz, 7);
    for (let i = 0; i < 4; i++) tube([[cx - 0.4 + i * 0.2, 1.8, cz + 0.4], [px - 0.15 + i * 0.06, 2.6, pz + 0.1], [px - 0.12 + i * 0.06, 6.5, pz - 0.05], [px + (i - 1.5) * 0.4, 8.45, pz]], 0.035, dark);
    tube([[cx + 0.2, 1.0, cz - 0.15], [cx + 0.6, 0.3, cz - 1.0], [cx + 1.5, 0.08, cz - 1.6], [cx + 3.5, 0.08, cz - 2.5]], 0.04, dark);   // a cable out under the grid
    post(px, pz, 0.2, 9);
  }

  // ---- the pole by the road with a meter box, a black hose off it across the yard
  {
    const [x, z] = [559.3, -593.0];
    cyl(0.1, 0.15, 8.5, cement, x, 0, z, 8);
    box(1.6, 0.1, 0.1, rust, x, 7.9, z);
    box(0.5, 0.65, 0.28, white, x + 0.05, 1.4, z + 0.2);
    tube([[x + 0.1, 1.5, z + 0.35], [x + 0.6, 0.4, z + 0.9], [x + 1.6, 0.06, z + 2.4], [x + 0.3, 0.06, z + 5.2], [x - 2.5, 0.06, z + 6.1], [x - 3.8, 0.06, z + 8.0]], 0.045, dark);
    tube([[x, 7.95, z], [556.0, 7.7, -589.0], [554.95, 8.45, -589.35]], 0.012, dark);
    tube([[x, 7.95, z], [563.0, 7.2, -600.0], [568.0, 7.6, -609.0]], 0.012, dark);
    post(x, z, 0.16, 8.5);
  }

  // ---- old handcarts heaped against the wall, wheels off; rubbish round them
  const wheel = (r: number, M: THREE.Matrix4) => {
    put(new THREE.TorusGeometry(r, 0.022, 5, 18), rust, M);
    for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.018, r * 2, 0.018), rust, M.clone().multiply(new THREE.Matrix4().makeRotationZ((i * Math.PI) / 5)));
    put(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 7), rust, M.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
  };
  /** a handcart in M's frame: its bed's middle at the origin's foot, along x */
  const handcart = (M: THREE.Matrix4) => {
    box(1.7, 0.05, 0.95, wood, 0, 0.68, 0, 0, M);
    for (const e of [-1, 1]) { box(1.7, 0.16, 0.04, wood, 0, 0.73, e * 0.46, 0, M); box(1.0, 0.05, 0.05, rust, -1.3, 0.66, e * 0.32, 0, M); box(0.05, 0.6, 0.05, rust, 0.6, 0.08, e * 0.4, 0, M); }
    for (const e of [-1, 1]) wheel(0.34, M.clone().multiply(at(0.2, 0.35, e * 0.56)));
  };
  {
    const heap: [number, number, number, number, number, number][] = [
      [556.4, 0.0, -574.9, 0.25, 0, 0.0], [558.6, 0.5, -575.6, -0.3, 0.55, 0.25], [557.0, 0.9, -575.4, 0.1, -0.15, -0.6],
      [560.6, 0.2, -574.6, 2.9, 0.7, 0.1], [559.4, 1.3, -575.0, -0.8, -0.9, 0.35],
    ];
    for (const [x, y, z, ry, rx, rz] of heap) handcart(at(x, y, z, ry, rx, rz));
    wheel(0.34, at(562.4, 0.33, -575.2, 0.3)); wheel(0.34, at(555.0, 0.1, -576.6, 0, Math.PI / 2 - 0.1));
    wheel(0.3, at(563.0, 0.3, -574.0, -0.4, 0, 0.25));
    solid(rect(558.5, -575.3, 7.4, 2.6, -0.267), 1.6);
  }

  // ---- the tricycle cart (the shop's), parked in the yard
  {
    const M = at(561.6, 0, -590.4, 0.15);
    box(1.4, 0.5, 0.95, wood, 0.3, 0.62, 0, 0, M);
    const t = cartTex();
    for (const e of [-1, 1]) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.34), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
      s.applyMatrix4(M.clone().multiply(at(0.3, 0.87, e * 0.48, e > 0 ? 0 : Math.PI))); g.add(s);
      wheel(0.33, M.clone().multiply(at(0.35, 0.34, e * 0.55)));
    }
    wheel(0.33, M.clone().multiply(at(-1.35, 0.34, 0)));
    box(1.2, 0.04, 0.04, dark, -0.8, 0.75, 0, 0, M, 0, 0.25);
    box(0.04, 0.7, 0.04, dark, -1.3, 0.35, 0, 0, M, 0, -0.2);
    box(0.25, 0.06, 0.12, dark, -0.95, 1.05, 0, 0, M);
    box(0.04, 0.04, 0.55, dark, -1.4, 1.1, 0, 0, M);
    solid(rect(561.2, -590.4, 2.4, 1.2, 0.15), 1.1);
  }

  // ---- a tree in an orange ring, a green post in it; a heap of dug earth, a bucket, a shovel
  {
    const [x, z] = [562.0, -583.6];
    put(new THREE.CylinderGeometry(1.05, 1.08, 0.45, 18, 1, true), orange, at(x, 0.225, z));
    put(new THREE.CylinderGeometry(0.97, 0.97, 0.45, 18, 1, true), orange, at(x, 0.225, z));
    put(new THREE.TorusGeometry(1.01, 0.045, 4, 18), orange, at(x, 0.45, z, 0, Math.PI / 2));
    cyl(0.97, 0.97, 0.38, soil, x, 0, z, 16);
    box(0.24, 2.3, 0.24, std('#4f9a3e', 0.8), x + 0.55, 0.38, z - 0.4);
    trees.push([x - 0.1, z + 0.1, 0.55, TREE.neem]);
    post(x, z, 1.0, 0.45); post(x, z, 0.4, 8);
    const heap = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    put(heap, soil, new THREE.Matrix4().compose(V.set(557.8, 0, -585.4), Q.identity(), new THREE.Vector3(1.1, 0.38, 0.8)));
    cyl(0.17, 0.14, 0.3, white, 556.4, 0, -586.6, 10);
    box(0.04, 1.3, 0.04, wood, 557.0, 0.3, -584.4, 0, undefined, 0.6, 0.2);
    box(0.24, 0.02, 0.3, rust, 557.1, 0.05, -584.0, 0.3);
  }

  // ---- a stall by the road: a counter, four posts, a sheet over them; a low cement block with an ad on it
  {
    const M = at(566.0, 0, -590.6, 0);
    box(1.7, 0.85, 0.75, wood, 0, 0, 0.2, 0, M);
    for (const [a, b] of [[-0.85, -0.3], [0.85, -0.3], [-0.85, 0.6], [0.85, 0.6]]) box(0.05, 2.25, 0.05, wood, a, 0, b, 0, M);
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.6, 4, 3), std('#b83a32', 0.9, { side: THREE.DoubleSide }));
    roof.applyMatrix4(M.clone().multiply(at(0, 2.3, 0.15, 0, -Math.PI / 2 + 0.18))); roof.castShadow = true; g.add(roof);
    for (let i = 0; i < 8; i++) box(0.12, 0.16, 0.03, std(['#e2c04a', '#d24a3a', '#3a8ad2', '#e8e8e8'][i % 4], 0.6), -0.75 + i * 0.21, 1.75, -0.32, 0, M);
    for (let i = 0; i < 3; i++) cyl(0.1, 0.1, 0.25, std(['#c9b08a', '#d8d4c8', '#6a8a4a'][i], 0.4), -0.5 + i * 0.45, 0.85, 0.25, 10, M);
    solid(rect(566.0, -590.4, 1.9, 1.1, 0), 1.0);
    box(0.7, 0.62, 3.6, cement, 567.4, 0, -580.6);
    sheet(1.3, 0.4, adTex(), 567.04, 0.33, -580.6, -Math.PI / 2);
    solid(rect(567.4, -580.6, 0.8, 3.7, 0), 0.62);
  }

  // ---- rubbish along the walls' feet and round the carts
  {
    const t = trashTex(); t.repeat.set(1.5, 1.5);
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 1 });
    const lumps: [number, number, number, number, number, number][] = [
      [550.6, -580.5, 1.3, 4.6, 0.35, 0], [552.2, -591.6, 1.4, 1.0, 0.3, 0.3], [558.6, -573.4, 4.2, 1.3, 0.4, -0.27],
      [565.0, -572.6, 2.4, 1.0, 0.3, -0.27], [557.8, -592.4, 1.2, 0.7, 0.2, 0.6],
    ];
    for (const [x, z, rx, rz, h, ry] of lumps) {
      const geo = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
      const p = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const k = 1 + (rnd(i * 2.7 + x) - 0.5) * 0.35; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, p.getY(i) * (0.6 + rnd(i * 4.1 + z) * 0.8)); }
      geo.computeVertexNormals();
      const me = new THREE.Mesh(geo, m);
      me.scale.set(rx, h, rz); me.position.set(x, 0.02, z); me.rotation.y = ry; me.receiveShadow = true; g.add(me);
    }
    // bottles, bags, a sack
    for (let i = 0; i < 26; i++) {
      const x = 550 + rnd(i * 3.3) * 17.5, z = -592.5 + rnd(i * 5.9) * 17;
      if (!pointInPoly(x, z, YARD)) continue;
      const c = ['#e8e8e4', '#3a62c0', '#d84a7a', '#3f9a4a', '#c0c4c8'][i % 5];
      if (i % 3) box(0.22 + rnd(i) * 0.2, 0.03, 0.16 + rnd(i * 2) * 0.15, std(c, 0.7), x, 0.04, z, rnd(i * 7) * 3);
      else cyl(0.035, 0.035, 0.24, std(c, 0.3, { transparent: false }), x, 0.08, z, 6, undefined, Math.PI / 2, 0);
    }
    for (const [x, z] of [[551.0, -576.0], [563.5, -579.2], [552.0, -585.0]] as P2[]) shrubs.push([x, 0.35, z, 0.55, rnd(x)]);
  }

  // ---- one mesh for each material
  for (const [m, geos] of lots) {
    const all = mergeGeometries(geos);
    if (!all) continue;
    const me = new THREE.Mesh(all, m); me.castShadow = me.receiveShadow = true; g.add(me);
  }
  for (const t of makeTrees(trees)) g.add(t);
  const sh = makeShrubs(shrubs);
  if (sh) g.add(sh);
  // Eidgah Row along the lane from inside: its houses, walls, kerbs and poles; their walls into this site's
  const keep: CollisionWorld = {
    addWall: (ring: P2[], h: number, cam = true, camH = h, thin = false, base = 0) => { walls.push({ ring, h, base, camH: cam ? camH : 0, thin }); },
    addPost: (x: number, z: number, r: number, h = 10, base = 0) => { walls.push({ ring: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], h, base, camH: r > 0.5 ? h : 0, thin: false }); },
  } as unknown as CollisionWorld;
  g.add(buildEidgahRow(keep, 'lane'));
  return { group: g, walls };

  function tank(x: number, y: number, z: number) {
    cyl(0.5, 0.52, 1.05, std('#16181c', 0.5), x, y, z, 14);
    cyl(0.22, 0.3, 0.12, std('#16181c', 0.5), x, y + 1.05, z, 10);
  }
}
