import * as THREE from 'three';
import { walkAlong } from './city';
import { cut, lengthOf, stretches } from './dualRoads';
import { Geo, rnd } from './geo';
import { grimeMat } from './grime';
import { MeshBuilder } from './meshBuilder';
import { makeOccupancy } from './streetDetail';
import { makeShrubs, makeTrees, TREE, type ShrubLump, type TreeSpot } from './trees';
import { DRIVABLE, type MapData, type P2, type Road } from './types';

/*
 The road out of Atal Ghat to the city (Kanpur Road, from the ghat's parking to the crossing with the V.I.P. Road), from
 the user's Street View shots, going out from the ghat:
   - on the right a dusty footpath, then a low parapet painted in yellow and black stripes, tall black lamps with a sail
     of grey sheet under the arm and the pole curling over at its top; casuarinas and thick bushes behind;
   - on the left the same striped kerb with a steel crash barrier on it, old concrete poles carrying the wires, a wall
     painted for a newspaper, neem trees and bushes; a high mast with floodlights at the ghat's end;
   - halfway, big rusty water pipes stacked on heaps of dug earth (the right);
   - toward the crossing tin-sheet fences painted by the city (the Ganga, its dolphins, "Where Ganga Flows", "नमामि
     गंगे", "हर हर गंगे"), the black "WELCOME SMART CITY KANPUR" board, a coaching institute's hoarding; a saffron
     banner on poles across the road; stalls under rainbow umbrellas; at the crossing a green gantry (V.I.P. Road,
     Rawatpur, C.S.A.) and the board to Trans Ganga City.
 All the names on the hoardings are made up.
*/

const C = (h: string) => new THREE.Color(h);
const YEL = [C('#d2aa3c'), C('#c79e38'), C('#dcb44a')], BLK = [C('#2f2e2c'), C('#45433f'), C('#3a3835')];
const FOOT = 2.4;               // the footpath on the right
const STRIPE = 0.7;
const DEVA = "'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',sans-serif";

export interface GhatRoadBuild {
  group: THREE.Group;
  walls: { ring: P2[]; h: number; base: number; camH: number; thin: boolean }[];
  /** lamp heads (x, z), for the evening's lights */
  lamps: P2[];
}

/**
 * The road's line from the ghat's end to the crossing: the secondary road ending nearest `from` (the ghat's parking),
 * followed on through its plain joins (two roads meeting) to the first real crossing. Its width, the crossing's roads.
 */
export function approachLine(map: MapData, from: P2): { pts: P2[]; w: number; next: Road[]; own: Road[] } | null {
  const roads = map.roads.filter((r) => DRIVABLE.has(r.cls) && !r.bridge);
  const key = (p: P2) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
  const at = new Map<string, Road[]>();
  for (const r of roads) for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) { const k = key(p); at.set(k, [...(at.get(k) ?? []), r]); }
  // (a road's middle points also join others: count those as crossings too)
  const touching = (p: P2) => roads.filter((r) => r.pts.some((q) => Math.abs(q[0] - p[0]) < 0.6 && Math.abs(q[1] - p[1]) < 0.6));
  let best: { r: Road; flip: boolean; d: number } | null = null;
  for (const r of roads) {
    if (r.cls !== 'secondary' && r.cls !== 'tertiary') continue;
    for (const flip of [false, true]) {
      const p = flip ? r.pts[r.pts.length - 1] : r.pts[0];
      const d = Math.hypot(p[0] - from[0], p[1] - from[1]);
      if (d < 60 && (!best || d < best.d)) best = { r, flip, d };
    }
  }
  if (!best) return null;
  // from the ghat: the way into the city (the end farther from the river: away from `from`)
  const pts: P2[] = [...(best.flip ? [...best.r.pts].reverse() : best.r.pts)];
  let cur = best.r;
  const used = new Set([cur]);
  for (let guard = 0; guard < 6; guard++) {
    const end = pts[pts.length - 1];
    const others = touching(end).filter((r) => !used.has(r));
    if (others.length !== 1) return { pts, w: best.r.w, next: others, own: [...used] };
    const n = others[0];
    const fwd = key(n.pts[0]) === key(end);
    if (!fwd && key(n.pts[n.pts.length - 1]) !== key(end)) return { pts, w: best.r.w, next: others, own: [...used] };
    pts.push(...(fwd ? n.pts.slice(1) : [...n.pts].reverse().slice(1)));
    used.add(n); cur = n;
  }
  void cur;
  return { pts, w: best.r.w, next: [], own: [...used] };
}

export function buildGhatRoad(map: MapData, line: { pts: P2[]; w: number; next: Road[]; own: Road[] }, keep: (x: number, z: number) => boolean): GhatRoadBuild {
  const group = new THREE.Group();
  const walls: GhatRoadBuild['walls'] = [];
  const lamps: P2[] = [];
  const occupied = makeOccupancy(map);
  const pts = line.pts, L = lengthOf(pts), hw = line.w / 2;
  // the point s m along, the way on, and the right (x, z) u m across
  const along = (s: number) => {
    const piece = cut(pts, Math.max(0, s - 0.5), Math.min(L, s + 0.5));
    const a = piece[0], b = piece[piece.length - 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    return { x: mx, z: mz, dx: dx / l, dz: dz / l, rx: -dz / l, rz: dx / l };
  };
  const P = (s: number, u: number): P2 => { const f = along(s); return [f.x + f.rx * u, f.z + f.rz * u]; };
  const others = map.roads.filter((o) => DRIVABLE.has(o.cls) && !o.bridge && !line.next.includes(o) && !line.own.includes(o));
  const nearOther = (x: number, z: number, pad: number) => others.some((o) => {
    for (let i = 1; i < o.pts.length; i++) {
      const [ax, az] = o.pts[i - 1], [bx, bz] = o.pts[i];
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < o.w / 2 + pad) return true;
    }
    return false;
  }) || line.next.some((o) => o.pts.some(([px, pz]) => Math.hypot(px - x, pz - z) < 16));
  const free = (x: number, z: number) => !occupied(x, z) && !keep(x, z) && !nearOther(x, z, 1.5);
  const mb = new MeshBuilder();
  const iron = new Geo(), conc = new Geo();
  const shrubs: ShrubLump[] = [], trees: TreeSpot[] = [];

  // ---- the stretches each thing runs along (s from the ghat's end)
  const FENCE_R: [number, number] = [L - 78, L - 8], FENCE_L: [number, number] = [L - 42, L - 9];
  const PIPES: [number, number] = [L * 0.36, L * 0.36 + 38];
  const runs = (u: number, a: number, b: number) =>
    stretches(cut(pts, a, b), 1, 4, (x, z, dx, dz) => free(x + -dz * u, z + dx * u)).map(([p, q]) => [p + a, q + a] as [number, number]);

  // ---- the right: the footpath, the striped parapet (not where the fence is)
  const striped = (a: number, b: number, prof: [number, number][], seed: number) => {
    let n = Math.floor(rnd(seed) * 2);
    for (let s = a; s < b - 0.05; s += STRIPE, n++) {
      const pal = n % 2 ? BLK : YEL;
      mb.extrude(cut(pts, s, Math.min(b, s + STRIPE)), prof, pal[Math.floor(rnd(s * 3.1 + seed) * pal.length)], false, true);
    }
  };
  const ru = hw + FOOT;
  for (const [a, b] of runs(ru + 0.2, 4, L - 4)) {
    mb.extrude(cut(pts, a, b), [[hw, 0], [ru, 0], [ru, 0.12], [hw, 0.12]], C('#a39b8c'), false, true);
    for (const [c, d] of [[a, Math.min(b, FENCE_R[0])], [Math.max(a, FENCE_R[1]), b]] as [number, number][]) {
      if (d - c < 1) continue;
      striped(c, d, [[ru, 0], [ru + 0.42, 0], [ru + 0.42, 0.68], [ru + 0.38, 0.74], [ru + 0.04, 0.74], [ru, 0.68]], 3);
      walls.push(...wallAlong(cut(pts, c, d), ru, ru + 0.42, 0.74));
    }
  }
  // ---- the left: a lower striped kerb, the crash barrier on its posts (not where the fence is)
  for (const [a, b] of runs(-hw - 0.6, 4, L - 4)) {
    for (const [c, d] of [[a, Math.min(b, FENCE_L[0])], [Math.max(a, FENCE_L[1]), b]] as [number, number][]) {
      if (d - c < 1) continue;
      striped(c, d, [[-hw - 0.45, 0], [-hw, 0], [-hw, 0.5], [-hw - 0.04, 0.55], [-hw - 0.41, 0.55], [-hw - 0.45, 0.5]], 7);
      // the W-beam: a pressed steel sheet, two ridges, on I-section posts every 2 m
      mb.extrude(cut(pts, c, d), [[-hw - 0.62, 0.45], [-hw - 0.55, 0.52], [-hw - 0.62, 0.6], [-hw - 0.55, 0.68], [-hw - 0.62, 0.76], [-hw - 0.64, 0.76], [-hw - 0.57, 0.68], [-hw - 0.64, 0.6], [-hw - 0.57, 0.52], [-hw - 0.64, 0.45]], C('#9ea3a4'), true, true);
      walkAlong(cut(pts, c, d), 2, (x, z, dx, dz) => { const u = -hw - 0.7; iron.box(x - dz * u, 0.4, z + dx * u, 0.1, 0.8, 0.1, '#5b5f60', Math.atan2(-dz, dx)); }, 0.5);
      walls.push(...wallAlong(cut(pts, c, d), -hw - 0.7, -hw, 0.78));
    }
  }
  const road = new THREE.Mesh(mb.build(), grimeMat({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }, { dirt: 0.8, streak: 0.4, crack: 0.5, grain: 0.4, bump: 0.6 }));
  road.castShadow = road.receiveShadow = true;
  group.add(road);

  // ---- the lamps: tall black poles on the footpath, their arms over the road, a sail under each arm, the top curled
  for (let s = 16; s < L - 40; s += 31) {
    const [x, z] = P(s, ru - 0.35);
    if (!free(x, z) && occupied(x, z)) continue;
    const f = along(s);
    sailLamp(iron, x, z, -f.rx, -f.rz);
    lamps.push([x - f.rx * 2.3, z - f.rz * 2.3]);
    walls.push(post(x, z, 0.15, 9));
  }
  // a high mast at the ghat's end, four floodlights
  {
    const [x, z] = P(14, -hw - 4.5);
    if (free(x, z)) {
      iron.cyl(x, 0, z, 0.25, 18, '#8d9294', 10, 0.13);
      iron.cyl(x, 18, z, 0.9, 0.12, '#6e7376', 12);
      for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + 0.4; iron.box(x + Math.cos(t) * 0.7, 18.3, z + Math.sin(t) * 0.7, 0.5, 0.35, 0.25, '#2d3032', -t); }
      lamps.push([x, z]);
      walls.push(post(x, z, 0.3, 18));
    }
  }
  // the old concrete poles on the left, the wires between them sagging
  const poleTops: THREE.Vector3[] = [];
  for (let s = 10; s < L - 20; s += 37) {
    const [x, z] = P(s + (rnd(s) - 0.5) * 4, -hw - 1.6);
    if (!free(x, z)) continue;
    const lean = (rnd(s * 3) - 0.5) * 0.15;
    conc.add(new THREE.CylinderGeometry(0.09, 0.16, 9, 6), '#8f8a80', new THREE.Matrix4().makeRotationZ(lean).setPosition(x, 4.5, z));
    const top = new THREE.Vector3(x - Math.sin(lean) * 4.5, 8.8, z);
    const f = along(s);
    iron.box(top.x, 8.4, top.z, 1.4, 0.08, 0.08, '#3e3f40', Math.atan2(-f.rz, f.rx));
    poleTops.push(top);
    walls.push(post(x, z, 0.18, 9));
  }
  const wire: number[] = [];
  for (let i = 1; i < poleTops.length; i++) {
    const a = poleTops[i - 1], b = poleTops[i];
    for (const off of [-0.6, 0, 0.6]) for (let k = 0; k < 10; k++) for (const t of [k / 10, (k + 1) / 10]) {
      wire.push(a.x + (b.x - a.x) * t + off * 0.3, 8.4 + off * 0.1 - 0.9 * 4 * t * (1 - t), a.z + (b.z - a.z) * t + off * 0.3);
    }
  }
  if (wire.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#232323' })));
  }

  // ---- the green beyond: casuarinas and neems, thick bushes, both sides
  for (const side of [-1, 1]) {
    const base = side > 0 ? ru + 0.6 : hw + 1.0;
    walkAlong(pts, 1.1, (x, z, dx, dz) => {
      for (let k = 0; k < 2; k++) {
        const u = side * (base + 0.5 + rnd(x * 1.3 + z + k) * 6.5);
        const px = x - dz * u, pz = z + dx * u;
        if (!free(px, pz) || rnd(px * 2.1 + pz) < 0.25) continue;
        const r = 0.45 + rnd(pz * 1.7 + px) * 0.75;
        shrubs.push([px, r * 0.55, pz, r, rnd(px + pz * 0.3)]);
      }
    }, 0.5);
    let next = 3;
    walkAlong(pts, 1, (x, z, dx, dz) => {
      if ((next -= 1) > 0) return;
      const u = side * (base + 3 + rnd(x + z * 2) * 6);
      const px = x - dz * u, pz = z + dx * u;
      if (!free(px, pz)) { next = 2; return; }
      const h = rnd(px * 0.7 + pz * 1.3);
      trees.push([px, pz, rnd(pz + px), side > 0 ? (h < 0.6 ? TREE.eucalyptus : TREE.avenue) : (h < 0.5 ? TREE.neem : h < 0.8 ? TREE.avenue : TREE.small)]);
      walls.push(post(px, pz, 0.35, 4));
      next = 6 + rnd(px * 3.1) * 6;
    }, 0);
  }

  // ---- the pipes: big rusty mains stacked on the right, heaps of dug earth round them
  {
    const s0 = PIPES[0], s1 = PIPES[1];
    const pipe = new Geo(), earth = new Geo();
    for (let s = s0; s < s1; s += 6.6) {
      const f = along(s + 3.3);
      const ry = Math.atan2(-f.dz, f.dx);
      const rows = [6, 5, 4, 2];
      rows.forEach((n, row) => {
        for (let k = 0; k < n; k++) {
          const u = ru + 3.4 + (k + row * 0.5) * 1.34 + (rnd(s + k + row * 9) - 0.5) * 0.1;
          const [x, z] = P(s + 3.3 + (rnd(s * 2 + k + row) - 0.5) * 0.6, u);
          if (!free(x, z)) continue;
          const m = new THREE.Matrix4().makeRotationY(ry).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).setPosition(x, 0.65 + row * 1.16, z);
          pipe.add(new THREE.CylinderGeometry(0.66, 0.66, 6.2, 18, 1, true), k % 3 ? '#7a4535' : '#6a3e31', m);
          pipe.add(new THREE.CylinderGeometry(0.6, 0.6, 6.15, 18, 1, true), '#2a1d18', m);
        }
      });
      for (let k = 0; k < 3; k++) {
        const [x, z] = P(s + rnd(s + k) * 6, ru + 2.0 + k * 4 + rnd(s * k) * 2);
        if (free(x, z)) earth.sphere(x, 0, z, 1, '#b49b78', 2.5 + rnd(s + k * 3) * 1.5, 0.9 + rnd(k + s) * 0.6, 2 + rnd(s * 3 + k) * 1.5);
      }
    }
    const [ax, az] = P(s0, ru + 2.8), [bx, bz] = P(s1, ru + 2.8), [cx, cz] = P(s1, ru + 12), [dx, dz] = P(s0, ru + 12);
    walls.push({ ring: [[ax, az], [bx, bz], [cx, cz], [dx, dz]], h: 4, base: 0, camH: 4, thin: false });
    if (!pipe.empty) {
      const m = new THREE.Mesh(pipe.build(), grimeMat({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }, { dirt: 0.8, streak: 0.6, crack: 0, grain: 0.6, bump: 0.8 }));
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    if (!earth.empty) {
      const m = new THREE.Mesh(earth.build(), grimeMat({ vertexColors: true, roughness: 1 }, { dirt: 0.6, streak: 0, crack: 0.3, grain: 0.8, bump: 1.5 }));
      m.receiveShadow = true;
      group.add(m);
    }
  }

  // ---- the painted tin fences: the right toward the crossing (three murals), the left just before it ("हर हर गंगे")
  const art = fenceArt();
  for (const [[a, b], u, panels, off] of [[FENCE_R, ru + 0.4, 3, 0], [FENCE_L, -hw - 1.2, 1, 3]] as [[number, number], number, number, number][]) {
    for (const [c, d] of runs(u, a, b)) {
      group.add(tinFence(cut(pts, c, d), u, 2.4, art, panels, off, c));
      walls.push(...wallAlong(cut(pts, c, d), u - 0.06, u + 0.06, 2.4));
    }
  }
  // a sheet blown down and left leaning on the fence, by the crossing
  {
    const f = along(FENCE_R[1] - 6), [x, z] = P(FENCE_R[1] - 6, ru + 0.1);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.0), new THREE.MeshStandardMaterial({ map: art, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }));
    sheet.geometry.attributes.uv.array.set([0.6, 1, 0.66, 1, 0.6, 0, 0.66, 0]);
    sheet.position.set(x, 0.42, z);
    sheet.rotation.set(0, Math.atan2(f.rx, f.rz), 0);
    sheet.rotateX(-1.15);
    group.add(sheet);
  }

  // ---- boards: WELCOME SMART CITY KANPUR; the hoarding; the banner over the road; the gantry and the board at the crossing
  {
    const s = FENCE_R[0] + 6, [x, z] = P(s, ru + 1.2), f = along(s);
    const tex = canvasTex(512, 160, (g) => {
      g.fillStyle = '#121212'; g.fillRect(0, 0, 512, 160);
      g.strokeStyle = '#d23a1e'; g.lineWidth = 8; g.beginPath(); g.arc(70, 80, 50, 0, 7); g.stroke();
      g.fillStyle = '#2c4f9e'; g.beginPath(); g.arc(70, 80, 38, 0, 7); g.fill();
      g.fillStyle = '#f2f2f2'; g.font = 'bold 54px sans-serif'; g.fillText('WELCOME', 140, 62);
      g.fillStyle = '#f0582a'; g.font = 'bold 44px sans-serif'; g.fillText('SMART CITY KANPUR', 140, 126);
    });
    board(group, iron, x, z, f, 3.0, 0.95, 2.3, tex, -0.35);
    walls.push(post(x, z, 0.3, 3));
  }
  {
    const s = L - 52, [x, z] = P(s, -hw - 4.5), f = along(s);
    if (free(x, z)) {
      const tex = canvasTex(1024, 512, hoardingArt);
      iron.cyl(x, 0, z, 0.3, 8.5, '#1c1d1e', 10);
      board(group, iron, x, z, f, 9, 4.5, 8.2, tex, 0.25);
      walls.push(post(x, z, 0.35, 8));
    }
  }
  {
    const s = L - 13, f = along(s);
    const tex = canvasTex(1536, 176, (g) => {
      g.fillStyle = '#ef6a1e'; g.fillRect(0, 0, 1536, 176);
      g.fillStyle = '#f7f1e4'; g.font = `bold 92px ${DEVA}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('वीर एकलव्य स्मृति प्रेरणा द्वार', 768, 74);
      g.font = `bold 34px ${DEVA}`; g.fillText('नगर निगम कानपुर', 768, 146);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, 1536, 8); g.fillRect(0, 168, 1536, 8);
    });
    const W = line.w + 4;
    for (const side of [-1, 1]) { const [x, z] = P(s, side * (W / 2)); iron.cyl(x, 0, z, 0.16, 7.6, '#3b3027', 10); walls.push(post(x, z, 0.2, 7)); }
    const [x, z] = P(s, 0);
    for (const turn of [0, Math.PI]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, W * 0.115), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }));
      m.position.set(x - f.dx * (turn ? -0.03 : 0.03), 6.8, z - f.dz * (turn ? -0.03 : 0.03));
      m.rotation.y = Math.atan2(-f.dx, -f.dz) + turn;
      group.add(m);
    }
    iron.box(x, 6.8, z, W, W * 0.12, 0.05, '#3b3027', Math.atan2(-f.rz, f.rx));
  }
  // the gantry: over the road ahead at the crossing (the one running on most nearly straight)
  {
    const end = pts[pts.length - 1], f = along(L - 0.5);
    let best: { pts: P2[]; w: number; dot: number } | null = null;
    for (const r of line.next) {
      const fw = Math.hypot(r.pts[0][0] - end[0], r.pts[0][1] - end[1]) < Math.hypot(r.pts[r.pts.length - 1][0] - end[0], r.pts[r.pts.length - 1][1] - end[1]);
      const rp = fw ? r.pts : [...r.pts].reverse();
      if (rp.length < 2) continue;
      const q = cut(rp, 0, 30), a = q[0], b = q[q.length - 1];
      const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dot = ((b[0] - a[0]) * f.dx + (b[1] - a[1]) * f.dz) / dl;
      if (!best || dot > best.dot) best = { pts: rp, w: r.w, dot };
    }
    if (best && lengthOf(best.pts) > 40) {
      const q = cut(best.pts, 24, 26), [a, b] = [q[0], q[q.length - 1]];
      const dx = (b[0] - a[0]) / 2, dz = (b[1] - a[1]) / 2, l = Math.hypot(dx, dz) || 1;
      const g = { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, dx: dx / l, dz: dz / l, rx: -dz / l, rz: dx / l };
      const W = best.w + 3;
      for (const side of [-1, 1]) { const x = g.x + g.rx * side * W / 2, z = g.z + g.rz * side * W / 2; iron.cyl(x, 0, z, 0.15, 7.4, '#8c9193', 10); walls.push(post(x, z, 0.2, 7)); }
      iron.box(g.x, 7.1, g.z, W, 0.12, 0.12, '#8c9193', Math.atan2(-g.rz, g.rx));
      iron.box(g.x, 5.5, g.z, W, 0.1, 0.1, '#8c9193', Math.atan2(-g.rz, g.rx));
      const signs: [string, string, string][] = [['वी.आई.पी. रोड', 'V.I.P ROAD', '↑2'], ['रावतपुर', 'RAWATPUR', '↑4'], ['चन्द्र शेखर आजाद कृ. वि.', 'C.S.A.', '↑2']];
      signs.forEach(([hi, en, km], k) => {
        const tex = canvasTex(320, 160, (c) => {
          c.fillStyle = '#1f7a45'; c.fillRect(0, 0, 320, 160); c.strokeStyle = '#f1f1ea'; c.lineWidth = 6; c.strokeRect(6, 6, 308, 148);
          c.fillStyle = '#f6f6ef'; c.textAlign = 'center'; c.font = `bold 34px ${DEVA}`; c.fillText(hi, 160, 50);
          c.font = 'bold 32px sans-serif'; c.fillText(en, 160, 96); c.font = 'bold 30px sans-serif'; c.fillText(km, 160, 138);
        });
        const off = (k - 1) * 3.3;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
        m.position.set(g.x + g.rx * off - g.dx * 0.08, 6.3, g.z + g.rz * off - g.dz * 0.08);
        m.rotation.y = Math.atan2(-g.dx, -g.dz);
        group.add(m);
      });
    }
    // the board to Trans Ganga City, at the corner on the right
    const [x, z] = P(L - 4, ru + 2.2);
    if (!occupied(x, z)) {
      const tex = canvasTex(512, 300, (c) => {
        c.fillStyle = '#1d7444'; c.fillRect(0, 0, 512, 300); c.strokeStyle = '#eef0e8'; c.lineWidth = 8; c.strokeRect(8, 8, 496, 284);
        c.fillStyle = '#f2f2ea'; c.textAlign = 'center'; c.font = `bold 66px ${DEVA}`; c.fillText('ट्रांस गंगा सिटी', 256, 120);
        c.font = `bold 70px ${DEVA}`; c.fillText('←  4 कि.मी.', 256, 230);
      });
      board(group, iron, x, z, f, 2.6, 1.5, 2.9, tex, 0.4);
      walls.push(post(x, z, 0.25, 3));
    }
  }

  // ---- the newspaper's wall on the left at the ghat's end, behind the barrier; stalls under umbrellas by the crossing
  {
    const a = 8, b = 34, u = -hw - 2.2;
    const tex = canvasTex(2048, 150, (g) => {
      g.fillStyle = '#efc53a'; g.fillRect(0, 0, 2048, 150);
      g.fillStyle = '#1d1d1b'; g.fillRect(0, 128, 2048, 22);
      for (let k = 0; k < 4; k++) {
        const x0 = k * 512 + 40;
        g.fillStyle = '#c8322a'; g.beginPath(); g.arc(x0 + 40, 64, 40, 0, 7); g.fill();
        g.fillStyle = '#f7e6a8'; g.beginPath(); g.arc(x0 + 40, 64, 22, 0, 7); g.fill();
        g.fillStyle = '#c8322a'; g.font = `bold 72px ${DEVA}`; g.textBaseline = 'middle'; g.fillText('दैनिक जनवाणी', x0 + 100, 66);
      }
      weathered(g, 2048, 150);
    });
    tex.wrapS = THREE.RepeatWrapping;
    const ok = runs(u, a, b);
    for (const [c, d] of ok) {
      const piece = cut(pts, c, d), wl = lengthOf(piece);
      tex.repeat.set(wl / 26, 1);
      const m = new THREE.Mesh(ribbonWall(piece, u, 0, 1.6), grimeMat({ map: tex, roughness: 0.85 }, { dirt: 0.5, streak: 0.6, crack: 0.3, grain: 0.3 }));
      m.castShadow = m.receiveShadow = true;
      group.add(m);
      walls.push(...wallAlong(piece, u - 0.1, u + 0.1, 1.6));
    }
  }
  const stalls: [number, number][] = [[18, -hw - 4.0], [L - 20, -hw - 3.2], [L - 15, -hw - 3.4], [L - 8, -hw - 3.0]];
  stalls.forEach(([s, u], k) => {
    const [x, z] = P(s, u);
    if (!free(x, z)) return;
    stall(iron, x, z, k);
    walls.push(post(x, z, 0.8, 1.2));
  });

  if (!iron.empty) {
    const m = new THREE.Mesh(iron.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide }));
    m.castShadow = true;
    group.add(m);
  }
  if (!conc.empty) {
    const m = new THREE.Mesh(conc.build(), grimeMat({ vertexColors: true, roughness: 0.95 }, { dirt: 0.7, streak: 0.7, crack: 0.6, grain: 0.5 }));
    m.castShadow = true;
    group.add(m);
  }
  const sh = makeShrubs(shrubs);
  if (sh) group.add(sh);
  for (const t of makeTrees(trees)) group.add(t);
  return { group, walls, lamps };
}

/** a square post's collision */
function post(x: number, z: number, r: number, h: number): GhatRoadBuild['walls'][number] {
  return { ring: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], h, base: 0, camH: 0, thin: true };
}

/** collision along a line, between u0 and u1 across it, in 6 m pieces */
function wallAlong(line: P2[], u0: number, u1: number, h: number): GhatRoadBuild['walls'] {
  const out: GhatRoadBuild['walls'] = [];
  const L = lengthOf(line);
  for (let s = 0; s < L - 0.01; s += 6) {
    const piece = cut(line, s, Math.min(L, s + 6));
    const a = piece[0], b = piece[piece.length - 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, rx = -dz / l, rz = dx / l;
    out.push({ ring: [[a[0] + rx * u0, a[1] + rz * u0], [b[0] + rx * u0, b[1] + rz * u0], [b[0] + rx * u1, b[1] + rz * u1], [a[0] + rx * u1, a[1] + rz * u1]], h, base: 0, camH: 0, thin: true });
  }
  return out;
}

/** an upright strip along a line, u across it, y0 to y1, uv in metres along (u) and 0..1 up (v); both faces */
function ribbonWall(line: P2[], u: number, y0: number, y1: number, wave = 0, s0 = 0, panel = 1e9): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const dense: P2[] = [];
  const L = lengthOf(line), step = wave ? 0.025 : 1;
  for (let s = 0; s <= L + 1e-6; s += step) { const q = cut(line, Math.max(0, s - 0.01), Math.min(L, s + 0.01)); dense.push(q[q.length - 1]); }
  for (let i = 0; i < dense.length; i++) {
    const a = dense[Math.max(0, i - 1)], b = dense[Math.min(dense.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const s = i * step;
    const w = u + (wave ? Math.sin((s / 0.15) * Math.PI * 2) * wave : 0);
    const x = dense[i][0] - (dz / l) * w, z = dense[i][1] + (dx / l) * w;
    pos.push(x, y0, z, x, y1, z);
    const t = ((s0 + s) % panel) / Math.min(panel, 1e8);
    uv.push(panel < 1e8 ? t : s, 0, panel < 1e8 ? t : s, 1);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a tin-sheet fence, 2.4 m, corrugated, the murals (`panels` of the art's four, from `off`) running along it */
function tinFence(line: P2[], u: number, h: number, art: THREE.Texture, panels: number, off: number, s0: number): THREE.Mesh {
  const geo = ribbonWall(line, u, 0, h, 0.022, s0, 12);
  // the art has four panels side by side: this fence shows `panels` of them from `off`, 12 m each
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const k = Math.floor(i / 2), panel = Math.floor((s0 + k * 0.025) / 12) % panels;
    uv.setX(i, (off + panel + uv.getX(i)) / 4);
    // the sheets not all of a height, a few sagging
    if (i % 2) pos.setY(i, h - Math.max(0, Math.sin((s0 + k * 0.025) * 0.37) - 0.85) * 1.2);
  }
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: art, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** the fences' murals: four panels of 12 m (1024 px each): the Ganga flowing, its dolphin, नमामि गंगे, हर हर गंगे */
function fenceArt(): THREE.CanvasTexture {
  return canvasTex(4096, 256, (g) => {
    const P = 1024;
    for (let p = 0; p < 4; p++) {
      const x0 = p * P;
      const sky = g.createLinearGradient(0, 0, 0, 256);
      sky.addColorStop(0, '#9cc8e6'); sky.addColorStop(0.55, '#d8e9ef'); sky.addColorStop(0.56, '#6aa6c6'); sky.addColorStop(1, '#3f7fa6');
      g.fillStyle = sky; g.fillRect(x0, 0, P, 256);
      g.textBaseline = 'middle';
      if (p === 0) {
        // a red kite of cloth flying over the river, children watching, the words
        g.fillStyle = '#d8442e'; g.beginPath(); g.moveTo(x0 + 420, 60); g.quadraticCurveTo(x0 + 700, 20, x0 + 980, 170); g.quadraticCurveTo(x0 + 700, 110, x0 + 430, 120); g.fill();
        g.fillStyle = '#f4d7c8'; for (let k = 0; k < 40; k++) g.fillRect(x0 + 450 + k * 13, 80 + (k % 5) * 6, 4, 4);
        g.fillStyle = '#1e2b3a'; g.font = 'italic bold 54px serif'; g.fillText('Where Ganga Flows', x0 + 560, 40);
        for (const cx of [300, 360]) { g.fillStyle = '#2a3e5a'; g.fillRect(x0 + cx, 150, 16, 40); g.fillStyle = '#e9b98d'; g.beginPath(); g.arc(x0 + cx + 8, 142, 9, 0, 7); g.fill(); }
      } else if (p === 1) {
        g.fillStyle = '#7d8f9d';
        for (const [cx, cy, sc] of [[380, 120, 1], [700, 90, 0.8]] as [number, number, number][]) {
          g.save(); g.translate(x0 + cx, cy); g.scale(sc, sc);
          g.beginPath(); g.moveTo(-150, 0); g.bezierCurveTo(-90, -38, 80, -40, 150, -6); g.lineTo(240, -10); g.lineTo(150, 8); g.bezierCurveTo(60, 30, -80, 30, -150, 0); g.fill();
          g.beginPath(); g.moveTo(-150, 0); g.lineTo(-200, -26); g.lineTo(-185, 0); g.lineTo(-200, 26); g.fill();
          g.restore();
        }
        g.fillStyle = '#4a7d3e'; g.fillRect(x0, 0, 160, 256);
        g.fillStyle = '#1d2a36'; g.font = 'bold 44px serif'; g.fillText('The Blind Tiger of the Ganges', x0 + 220, 214);
      } else if (p === 2) {
        g.fillStyle = '#f2c94c'; g.beginPath(); g.arc(x0 + 820, 70, 40, 0, 7); g.fill();
        g.fillStyle = '#1c3e7a'; g.font = `bold 90px ${DEVA}`; g.fillText('नमामि गंगे', x0 + 120, 100);
        g.fillStyle = '#f5f5ee'; for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(x0 + 60 + k * 70, 200); g.lineTo(x0 + 90 + k * 70, 188); g.lineTo(x0 + 120 + k * 70, 200); g.stroke(); }
      } else {
        g.fillStyle = '#e9c16a'; g.fillRect(x0, 0, P, 256);
        g.fillStyle = '#b8541e'; g.beginPath(); g.moveTo(x0 + 120, 210); g.lineTo(x0 + 160, 70); g.lineTo(x0 + 200, 210); g.fill();
        g.fillRect(x0 + 152, 40, 16, 34);
        g.fillStyle = '#5a6f8f'; for (let k = 0; k < 5; k++) g.fillRect(x0 + 560 + k * 70, 120 - (k % 2) * 30, 50, 100 + (k % 2) * 30);
        g.fillStyle = '#9c2d1e'; g.font = `bold 76px ${DEVA}`; g.fillText('हर हर गंगे', x0 + 240, 110);
      }
      // the sheets' seams every 90 cm, rust at their feet, the paint faded
      g.fillStyle = 'rgba(40,40,40,0.25)'; for (let k = 0; k < 14; k++) g.fillRect(x0 + k * 77, 0, 3, 256);
    }
    weathered(g, 4096, 256);
    const rust = g.createLinearGradient(0, 256, 0, 190);
    rust.addColorStop(0, 'rgba(120,70,40,0.65)'); rust.addColorStop(1, 'rgba(120,70,40,0)');
    g.fillStyle = rust; g.fillRect(0, 190, 4096, 66);
  });
}

/** the coaching institute's hoarding (made up): its slogan, the students in green, the courses, a number */
function hoardingArt(g: CanvasRenderingContext2D): void {
  g.fillStyle = '#ecd57a'; g.fillRect(0, 0, 620, 512);
  g.fillStyle = '#1f3f9a'; g.fillRect(620, 0, 404, 512);
  g.fillStyle = '#1b2f70'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold 52px ${DEVA}`; g.fillText('तैयारी से सफलता तक', 310, 60);
  g.font = `bold 60px ${DEVA}`; g.fillText('PRAGYA आपके साथ', 310, 130);
  for (let k = 0; k < 6; k++) {
    const x = 70 + k * 95, y = 300 + (k % 2) * 14;
    g.fillStyle = '#8fc66a'; g.beginPath(); g.ellipse(x, y + 120, 46, 90, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#e0ae86'; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill();
    g.fillStyle = '#2a2220'; g.beginPath(); g.arc(x, y - 14, 34, Math.PI, 0); g.fill();
  }
  g.fillStyle = '#ffd23d'; g.fillRect(650, 40, 344, 56);
  g.fillStyle = '#1f3f9a'; g.font = 'bold 38px sans-serif'; g.fillText('ADMISSIONS OPEN', 822, 70);
  g.fillStyle = '#f2f2f2'; g.font = 'bold 30px sans-serif';
  ['KANPUR CENTRE', 'JEE (MAIN+ADV.)', 'NEET (UG) | OLYMPIADS', 'CLASS 9 TO 12', '☎ 90000 12345'].forEach((t, k) => g.fillText(t, 822, 150 + k * 66));
  weathered(g, 1024, 512, 0.4);
}

function weathered(g: CanvasRenderingContext2D, W: number, H: number, k = 1): void {
  for (let i = 0; i < 300 * k * (W / 1024); i++) {
    const x = rnd(i * 4.1) * W, y = rnd(i * 5.7) * H, r = 8 + rnd(i * 6.3) * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(235,228,214,${0.06 + rnd(i) * 0.14})`); gr.addColorStop(1, 'rgba(235,228,214,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 90 * k * (W / 1024); i++) {
    const x = rnd(i * 3.3) * W, len = H * (0.15 + rnd(i * 1.3) * 0.6);
    const gr = g.createLinearGradient(0, 0, 0, len);
    gr.addColorStop(0, 'rgba(40,36,30,0.2)'); gr.addColorStop(1, 'rgba(40,36,30,0)');
    g.fillStyle = gr; g.fillRect(x, 0, 2 + rnd(i) * 5, len);
  }
}

function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** a board w by h, its middle at y, on the post(s) at (x, z), facing back down the road (toward the ghat); turned a little by `turn` */
function board(group: THREE.Group, iron: Geo, x: number, z: number, f: { dx: number; dz: number }, w: number, h: number, y: number, tex: THREE.Texture, turn: number): void {
  const face = Math.atan2(-f.dx, -f.dz) + turn;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
  m.position.set(x, y, z);
  m.rotation.y = face;
  group.add(m);
  // the frame behind, the posts
  const bx = x - Math.sin(face) * 0.06, bz = z - Math.cos(face) * 0.06;
  iron.box(bx, y, bz, w + 0.1, h + 0.1, 0.06, '#26292b', face);
  if (y - h / 2 < 4) for (const s of [-1, 1]) iron.box(bx + Math.cos(face) * s * w * 0.35, (y - h / 2) / 2, bz - Math.sin(face) * s * w * 0.35, 0.08, y - h / 2, 0.08, '#26292b', face);
}

/** the sail lamp: a black pole, the arm out over the road (dx, dz), a grey sail under it, the pole curled over at its top */
function sailLamp(g: Geo, x: number, z: number, dx: number, dz: number): void {
  const B = '#1b1c1d';
  g.cyl(x, 0, z, 0.1, 9.2, B, 8, 0.065);
  const P = (out: number, y: number) => new THREE.Vector3(x + dx * out, y, z + dz * out);
  g.rod(P(0, 8.75), P(2.3, 9.0), 0.04, B, 5);
  g.box(x + dx * 2.35, 8.95, z + dz * 2.35, 0.6, 0.1, 0.24, '#2d2f30', Math.atan2(-dz, dx));
  // the curl: the pole's top bent back over, away from the road
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 1.4, a1 = ((k + 1) / 8) * Math.PI * 1.4;
    g.rod(P(-0.28 + Math.cos(a0) * 0.28, 9.2 + Math.sin(a0) * 0.28), P(-0.28 + Math.cos(a1) * 0.28, 9.2 + Math.sin(a1) * 0.28), 0.035, B, 4);
  }
  // the sail: a triangle of grey sheet from the pole to the arm
  const tri = new THREE.BufferGeometry();
  const a = P(0, 9.15), b = P(0, 8.1), c = P(1.7, 8.94);
  tri.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z], 3));
  tri.computeVertexNormals();
  g.add(tri, '#8e918f');
}

/** a stall: a table of planks on trestles, goods heaped, a rainbow umbrella over it, plastic chairs */
function stall(g: Geo, x: number, z: number, k: number): void {
  const ry = rnd(k * 3.1) * 3;
  g.box(x, 0.75, z, 1.6, 0.06, 0.8, '#7c5a3a', ry);
  for (const [dx, dz] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) g.box(x + Math.cos(ry) * dx + Math.sin(ry) * dz, 0.37, z - Math.sin(ry) * dx + Math.cos(ry) * dz, 0.05, 0.74, 0.05, '#4a3a2c');
  for (let j = 0; j < 6; j++) g.box(x + (rnd(k * 7 + j) - 0.5) * 1.2, 0.85, z + (rnd(k * 9 + j) - 0.5) * 0.5, 0.25, 0.18, 0.2, ['#d9a03a', '#c2452f', '#e6e1cf', '#3f7f4a'][j % 4], ry);
  g.cyl(x, 0, z, 0.025, 2.4, '#d8d8d8', 5);
  const COL = ['#d83a2c', '#f2a51e', '#f4e04d', '#3e9a4a', '#2f62b8', '#7a3fa0', '#d83a2c', '#2f62b8'];
  for (let s = 0; s < 8; s++) g.add(new THREE.ConeGeometry(1.25, 0.5, 2, 1, true, (s / 8) * Math.PI * 2, Math.PI / 4), COL[s], new THREE.Matrix4().makeTranslation(x, 2.3, z));
  for (let c = 0; c < 2; c++) {
    const cx = x + (c ? 1.1 : -1.1), cz = z + 0.6;
    g.box(cx, 0.42, cz, 0.42, 0.05, 0.42, '#c43b2e'); g.box(cx, 0.7, cz + 0.2, 0.42, 0.5, 0.04, '#c43b2e');
    for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) g.box(cx + dx, 0.2, cz + dz, 0.03, 0.4, 0.03, '#c43b2e');
  }
}
