import * as THREE from 'three';
import { Geo, litMat, rnd } from './geo';
import { gltfLoader } from './gltf';
import { loadPBR } from './vehicleModels';
import { onNightLevel } from './night';
import { QuadBuilder } from './roadsideArt';
import { centroid, hash2, pointInPoly, signedArea, type Building, type MapData, type P2, type Road } from './types';

/*
 Chandra Gupta Road as it is (the user's street photos and their map, 2026-12-07): the stretch from the bend by the paan
 shop north-east to the lights at Mall Road (OSM 34814310's last ~430 m), Harsh Nagar's car-accessories market.
   the road        wider here (11 m): a lane each way between cars parked along both kerbs, paved footpaths
   the frontage    one unbroken row of three- and four-storey houses over shops, cream and white paint (a few in bare
                   brick), balconies and railings, split ACs; shutters below, each shop with its own flex board (car seat
                   covers, car AC, car décor, clinics, a dentist, a toy shop...), big boards across the hospitals' fronts
                   (an ENT hospital in brown cladding, a heart centre in terracotta fins, the eye hospital by the lights);
                   now and then a house behind its white compound wall with grey piers and a steel gate; a corner house
                   with rounded balconies where a lane comes in; a small temple with an orange spire
   the wires       wooden and concrete poles on both footpaths (the city's own on one side, these on the other), crossarms,
                   wires sagging along the road and across it and down to the houses; lamps on some
   parked          cars nose to tail along both kerbs (static, cheap: their far models, instanced) and knots of motorbikes
   the corner      by the lights a building going up in a green net behind a fence of tin sheets; traffic lights; across
                   Mall Road the petrol pump's canopy in its loop (a made-up brand), its pumps and its office
 The map leaves gaps between the footprints (open lots, grass); dressChandraGupta fills them with footprints of its own,
 restyles the map's own houses along the road and pushes their fronts back off the wider footpaths, before the city is
 built (src/world/sites.ts). buildChandraGupta then adds what the city does not draw. All the names are made up.
*/

const CG_ID = 34814310;
/** the widened stretch is its own road (split off at the bend) */
export const CG_WIDE_ID = 3481431001;
const START: P2 = [-30.84, 214.39];
const WIDTH = 11;
const HW = WIDTH / 2;
/** the frontage line: the road's half, the footpath (2.2), a little more */
const BACK = HW + 2.4;
const END_KEEP = 16;        // m kept clear of new buildings before the lights
const PUMP_ROAD = 1365270514;
const HOSP_AT: P2 = [230.32, -50.09];  // the map's hospital by the lights (the eye hospital)

const PALETTE = ['#eee8da', '#f1ede4', '#e8dfca', '#efe6cf', '#e4d9c3', '#f3efe6', '#e9dfc4', '#ddd3bf', '#f0e6d2', '#e6e2d8', '#eadcc0'];

interface Line { pts: P2[]; cum: number[]; L: number }
interface Front { a: P2; b: P2; n: P2; h: number; shop: boolean; seed: number; s: number; fascia: number; side: number }
interface Lot { a: P2; b: P2; n: P2; depth: number; s: number; side: number; seed: number; kind: 'house' | 'temple' }
interface State {
  line: Line;
  fronts: Front[];
  lots: Lot[];
  site: P2[] | null;
  pump: P2[] | null;
  round: { c: P2; a: P2; b: P2; h: number } | null;
  paanS: number; paanSide: number;
  others: Road[];
}
let state: State | null = null;

// ---------------------------------------------------------------- the line

function mkLine(pts: P2[]): Line {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, L: cum[cum.length - 1] };
}
/** the point s m along, its unit direction */
function at(l: Line, s: number): { x: number; z: number; dx: number; dz: number } {
  s = Math.max(0, Math.min(l.L, s));
  let i = 1;
  while (i < l.pts.length - 1 && l.cum[i] < s) i++;
  const [ax, az] = l.pts[i - 1], [bx, bz] = l.pts[i];
  const L = l.cum[i] - l.cum[i - 1] || 1, t = (s - l.cum[i - 1]) / L;
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / L, dz: (bz - az) / L };
}
/** along (s) and across (d: + to the left of the way north-east, which is (dz, -dx)) */
function proj(l: Line, x: number, z: number): { s: number; d: number } {
  let best = { s: 0, d: 0, a: Infinity };
  for (let i = 1; i < l.pts.length; i++) {
    const [ax, az] = l.pts[i - 1], [bx, bz] = l.pts[i];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2);
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const px = ax + dx * t, pz = az + dz * t, a = Math.hypot(x - px, z - pz);
    if (a < best.a) best = { s: l.cum[i - 1] + t * L, d: ((x - ax) * dz - (z - az) * dx) / L, a };
  }
  return { s: best.s, d: best.d };
}
/** the point s along, d across (+ left) */
function off(l: Line, s: number, d: number): P2 {
  const p = at(l, s);
  return [p.x + p.dz * d, p.z - p.dx * d];
}
function distToLine(pts: P2[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

// ---------------------------------------------------------------- dressing the map

export function dressChandraGupta(map: MapData): void {
  const r = map.roads.find((x) => x.id === CG_ID);
  if (!r) return;
  const i0 = r.pts.findIndex((p) => Math.hypot(p[0] - START[0], p[1] - START[1]) < 3);
  if (i0 < 0) return;
  const pts = r.pts.slice(i0);
  r.pts = r.pts.slice(0, i0 + 1);
  map.roads.push({ ...r, id: CG_WIDE_ID, pts, w: WIDTH, sidewalk: 'both' });
  const line = mkLine(pts);
  const others = map.roads.filter((x) => x.id !== CG_ID && x.id !== CG_WIDE_ID && x.w >= 3);
  const lm = map.landmarks.paan_shop;
  const pp = lm ? proj(line, lm[0], lm[1]) : { s: -100, d: 1 };
  const st: State = { line, fronts: [], lots: [], site: null, pump: null, round: null, paanS: pp.s, paanSide: Math.sign(pp.d) || 1, others };
  state = st;
  const fh = map.floor_h;

  // the petrol pump's loop: what the map has inside it goes (the canopy is built here)
  const loop = map.roads.find((x) => x.id === PUMP_ROAD);
  if (loop) {
    st.pump = loop.pts;
    map.buildings = map.buildings.filter((b) => { const [cx, cz] = centroid(b.pts); return !pointInPoly(cx, cz, loop.pts); });
  }

  // ---- the map's own houses along the road: fronts back off the footpath, painted, shops below, taller
  const near = (b: Building) => {
    const [cx, cz] = centroid(b.pts);
    const c = proj(line, cx, cz);
    return c.s > 2 && c.s < line.L - 6 && Math.abs(c.d) < 40 ? c : null;
  };
  const keep: Building[] = [];
  for (const b of map.buildings) {
    const c = near(b);
    if (!c) { keep.push(b); continue; }
    const side = Math.sign(c.d) || 1;
    b.pts = b.pts.map(([x, z]) => {
      const q = proj(line, x, z);
      // (behind the paan shop's gumti, which stands at the back of the footpath: farther)
      const back = side === st.paanSide && Math.abs(q.s - st.paanS) < 7 ? BACK + 2.2 : BACK;
      if (q.s <= 0.5 || q.s >= line.L - 0.5 || q.d * side >= back) return [x, z] as P2;
      return off(line, q.s, side * back);
    });
    if (Math.abs(signedArea(b.pts)) < 10) continue;                  // all of it was in the road
    keep.push(b);
    const dmin = Math.min(...b.pts.map(([x, z]) => Math.abs(proj(line, x, z).d)));
    if (dmin > BACK + 7) continue;
    restyle(b, line, side, fh, st);
  }
  map.buildings = keep;

  // ---- the gaps: new footprints, one lot at a time
  const blds = map.buildings.map((b) => ({ pts: b.pts, box: bbox(b.pts) }));
  const inBld = (x: number, z: number) => blds.some((b) => x > b.box[0] && x < b.box[2] && z > b.box[1] && z < b.box[3] && pointInPoly(x, z, b.pts));
  const onRoad = (x: number, z: number, m: number) => others.some((o) => distToLine(o.pts, x, z) < o.w / 2 + m);
  const inSite = (x: number, z: number) => !!st.site && pointInPoly(x, z, st.site);
  const blocked = (x: number, z: number, m = 1.2) => inBld(x, z) || onRoad(x, z, m) || inSite(x, z);
  const lane = (s: number, side: number) => [BACK + 0.5, BACK + 3, BACK + 6].some((d) => { const [x, z] = off(line, s, side * d); return onRoad(x, z, 1.5); });
  for (const side of [1, -1]) {
    let run0 = -1, k = 0;
    const flush = (s1: number, laneAfter: boolean) => {
      if (run0 < 0) return;
      let s = run0;
      while (s1 - s >= 4.5) {
        const left = s1 - s;
        let w = 6 + rnd(s * 0.37 + side * 11) * 6.5;
        if (left - w < 4.5) w = left;
        if (w > 14) w = left / 2;
        const lot = makeLot(line, s, s + w, side, blocked, k++);
        if (lot) {
          const last = s + w >= s1 - 0.01;
          placeLot(map, st, lot, fh, last && laneAfter);
        }
        s += w;
      }
      run0 = -1;
    };
    for (let s = 4; s < line.L - END_KEEP; s += 1) {
      const paan = side === st.paanSide && Math.abs(s - st.paanS) < 9;
      const free = !paan && [BACK + 0.6, BACK + 3, BACK + 6].every((d) => { const [x, z] = off(line, s, side * d); return !blocked(x, z); });
      if (free && run0 < 0) run0 = s;
      if (!free && run0 >= 0) flush(s - 0.6, lane(s, side));
    }
    flush(line.L - END_KEEP, false);
  }
  console.log('chandra gupta road ' + JSON.stringify({ fronts: st.fronts.length, lots: st.lots.length, round: st.round?.c, temple: st.lots.find((l) => l.kind === 'temple')?.a, L: line.L }));
}

function bbox(pts: P2[]): [number, number, number, number] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return [x0, z0, x1, z1];
}

/** a map house on the road: its paint, its floors, its shops, its fronts (for the boards) */
function restyle(b: Building, line: Line, side: number, fh: number, st: State): void {
  const h = (k: number) => hash2(b.seed * 613 + k, k * 1.7);
  const hosp = pointInPoly(HOSP_AT[0], HOSP_AT[1], b.pts);
  b.style = 'main_road';
  b.color = PALETTE[Math.floor(h(1) * PALETTE.length)];
  b.brick = !hosp && h(2) < 0.1;
  b.kept = !b.brick && h(6) < 0.85;
  const floors = Math.max(Math.round(b.h / fh), 2 + (h(3) < 0.75 ? 1 : 0) + (h(4) < 0.3 ? 1 : 0));
  if (Math.abs(signedArea(b.pts)) > 25) b.h = floors * fh;
  // the fronts: the edges nearest the road, running along it
  const n = b.pts.length;
  const edges: { i: number; d: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = b.pts[i], c = b.pts[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (L < 2.5) continue;
    const qa = proj(line, a[0], a[1]), qc = proj(line, c[0], c[1]);
    if (Math.abs(qc.s - qa.s) < 0.75 * L) continue;                 // not along the road
    edges.push({ i, d: Math.max(Math.abs(qa.d), Math.abs(qc.d)) });
  }
  if (!edges.length) return;
  const dmin = Math.min(...edges.map((e) => e.d));
  const front = edges.filter((e) => e.d < dmin + 2.5 && e.d < BACK + 7);
  b.front = front.map((e) => e.i);
  b.shop = hosp || h(5) < 0.82;
  for (const e of front) {
    const a = b.pts[e.i], c = b.pts[(e.i + 1) % n];
    const qa = proj(line, a[0], a[1]), qc = proj(line, c[0], c[1]);
    const [p, q] = qa.s < qc.s ? [a, c] : [c, a];
    const m = at(line, (qa.s + qc.s) / 2);
    st.fronts.push({ a: p, b: q, n: [-m.dz * side, m.dx * side], h: b.h, shop: b.shop, seed: b.seed + e.i * 0.13,
      s: (qa.s + qc.s) / 2, fascia: hosp ? 2 : -1, side });
  }
}

/** a lot between s0 and s1 on one side: as deep as it can go (6-15 m) without touching a house or a road */
function makeLot(line: Line, s0: number, s1: number, side: number, blocked: (x: number, z: number, m?: number) => boolean, k: number): Lot | null {
  const sm = (s0 + s1) / 2, m = at(line, sm);
  const nOut: P2 = [m.dz * side, -m.dx * side];          // away from the road
  const a = off(line, s0 + 0.15, side * BACK), b = off(line, s1 - 0.15, side * BACK);
  const want = 10 + rnd(sm * 0.71 + side) * 5;
  for (let D = want; D >= 6; D -= 1) {
    let ok = true;
    for (let t = 0; t <= 1 && ok; t += 0.1) {
      for (const u of [0.25, 0.5, 0.75, 1]) {
        const x = a[0] + (b[0] - a[0]) * t + nOut[0] * D * u, z = a[1] + (b[1] - a[1]) * t + nOut[1] * D * u;
        if (blocked(x, z, 0.8)) { ok = false; break; }
      }
    }
    if (ok) return { a, b, n: [-nOut[0], -nOut[1]], depth: D, s: sm, side, seed: rnd(sm * 3.3 + side * 7 + k), kind: 'house' };
  }
  return null;
}

function placeLot(map: MapData, st: State, lot: Lot, fh: number, cornerLane: boolean): void {
  const { a, b, n } = lot;
  const out: P2 = [-n[0], -n[1]];
  const D = lot.depth, w = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const h = (k: number) => rnd(lot.seed * 977 + k);
  // the house going up: on the right, the last lot wide enough before the lights
  if (!st.site && lot.side < 0 && lot.s > st.line.L - 70 && w >= 8) {
    st.site = [a, b, [b[0] + out[0] * D, b[1] + out[1] * D], [a[0] + out[0] * D, a[1] + out[1] * D]];
    return;
  }
  // the temple: one, on the right going north-east, halfway along
  if (!st.lots.some((l) => l.kind === 'temple') && lot.side < 0 && lot.s > st.line.L * 0.52 && lot.s < st.line.L * 0.8 && w >= 5.5) {
    st.lots.push({ ...lot, kind: 'temple' });
    return;
  }
  const floors = 2 + (h(1) < 0.8 ? 1 : 0) + (h(2) < 0.35 ? 1 : 0);
  const set = h(3) < 0.16 && D >= 11 && w >= 6.5;                 // a house behind its compound wall
  const back = (k: number): P2 => [a[0] + out[0] * k, a[1] + out[1] * k];
  const f0 = set ? 4.2 : 0;
  const fa: P2 = [a[0] + out[0] * f0, a[1] + out[1] * f0], fb: P2 = [b[0] + out[0] * f0, b[1] + out[1] * f0];
  const ba: P2 = back(D), bb: P2 = [b[0] + out[0] * D, b[1] + out[1] * D];
  let pts: P2[] = [fa, fb, bb, ba];
  // the corner house with its rounded balconies, where a lane comes in on the left (once)
  const ux0 = (b[0] - a[0]) / w, uz0 = (b[1] - a[1]) / w;
  cornerLane = cornerLane || [2.5, 4, 6].some((e) => st.others.some((o) => distToLine(o.pts, b[0] + ux0 * e + out[0] * 3, b[1] + uz0 * e + out[1] * 3) < o.w / 2 + 0.5));
  const round = !set && cornerLane && !st.round && lot.s > 40 && lot.s < 345 && w >= 7;
  if (round) {
    const R = Math.min(4.5, w * 0.45, D * 0.45);
    const ux = (fb[0] - fa[0]) / w, uz = (fb[1] - fa[1]) / w;
    const cc: P2 = [fb[0] - ux * R + out[0] * R, fb[1] - uz * R + out[1] * R];
    const arc: P2[] = [];
    for (let k = 0; k <= 6; k++) {
      const t = (k / 6) * Math.PI / 2;
      // from the front (toward -out) round to the lane's side (toward +u)
      arc.push([cc[0] - out[0] * R * Math.cos(t) + ux * R * Math.sin(t), cc[1] - out[1] * R * Math.cos(t) + uz * R * Math.sin(t)]);
    }
    pts = [fa, ...arc, bb, ba];
    st.round = { c: cc, a: [-out[0], -out[1]], b: [ux, uz], h: 3 * fh };
  }
  const seed = rnd(lot.seed * 31 + 0.5);
  const shop = !set && !round && h(4) < 0.86;
  const bld: Building = {
    pts, h: (round ? 3 : floors) * fh, base: 0, name: '', src: 'cg', hsrc: '', kind: '', roof: 'flat', style: 'main_road',
    color: round ? '#f2f0ea' : PALETTE[Math.floor(h(5) * PALETTE.length)], front: [0], shop, seed, brick: !round && !set && h(6) < 0.12,
  };
  bld.kept = !bld.brick && h(7) < 0.85;
  map.buildings.push(bld);
  st.lots.push(set ? { ...lot, kind: 'house' } : { ...lot, depth: -1 });
  st.fronts.push({ a: fa, b: fb, n, h: bld.h, shop, seed, s: lot.s, fascia: -1, side: lot.side });
}

// ---------------------------------------------------------------- what the city does not draw

/** the shops' boards, by row of the atlas (Hindi, English); 2 columns x 12 rows */
const BOARDS: [string, string, number][] = [
  ['कार सीट कवर', 'CAR SEAT COVER • ALL CARS', 0], ['कार ए.सी. वर्क्स', 'CAR A.C. • DENTING • PAINTING', 1],
  ['शुभ कार डेकोर', 'SHUBH CAR DECOR', 2], ['हिन्द कार केयर', 'HIND CAR CARE • ACCESSORIES', 3],
  ['गुरुकृपा कार एक्सेसरीज़', 'STEREO • SPEAKER • MATS', 4], ['कार हेवन', 'CAR ACCESSORIES • A.C. WORKS', 0],
  ['नारायण कार सीट कवर', 'ALL TYPES OF CAR SEAT COVERS', 1], ['सत्यम मोटर्स', 'SATYAM MOTORS', 2],
  ['न्यू कार बॉय', 'CAR ACCESSORIES', 3], ['कार महल', 'ACCESSORIES & MODIFICATIONS', 5],
  ['रायश्री आयुर्वेद', 'पंचकर्म • क्षार सूत्र', 6], ['डॉ. मनीष क्लिनिक', 'DR. MANISH • OPD 10-2', 6],
  ['स्माइल डेंटल क्लिनिक', 'DENTAL & IMPLANT CENTRE', 6], ['लिटिल किंगडम', 'TOYS • GAMES • BABY CARE', 7],
  ['प्रखर डायग्नोस्टिक्स', 'ULTRASOUND • X-RAY • PATHOLOGY', 6], ['विनायक मोटर्स', 'AUTO LIGHTING • HORNS', 2],
  ['एस. गुलाटी एंड संस', 'CAR SEAT COVER', 3], ['क्लासिक कार ज़ोन', 'CLASSIC CAR ZONE', 5],
  ['मीरा पेंट्स', 'PAINTS • PUTTY • COLOURS', 4], ['ग्रेस फर्नीचर', 'TOYS • SPORTS • FURNITURE', 7],
  ['श्री श्याम मेडिकल', 'MEDICAL STORE • 24x7', 6], ['ऑटो हब', 'TYRES • BATTERIES • OIL', 1],
  ['ज्ञान पी.जी.', 'BOYS & GIRLS P.G.', 4], ['शांति कुटीर', 'SHANTI KUTIR', 4],
];
/** colours by the board's kind: background, text, stripe */
const SCHEMES = [['#c62828', '#ffe45c', '#ffffff'], ['#f2c21b', '#b3201b', '#1c1c1c'], ['#1c1c1c', '#ffffff', '#f2c21b'],
  ['#0f5aa8', '#ffffff', '#f2c21b'], ['#f4efe3', '#b3261e', '#1c4f9c'], ['#2b2b2e', '#eeeeee', '#c62828'],
  ['#ffffff', '#1c4f9c', '#c62828'], ['#5b2a86', '#ffffff', '#ffcf3a']];
/** the hospitals' long boards (16:1) */
const FASCIAS: [string, string, string, string][] = [
  ['संजीवनी ई.एन.टी. हॉस्पिटल', 'SANJEEVANI E.N.T. HOSPITAL', '#e8742a', '#fff6c8'],
  ['आरोग्यम हॉस्पिटल एंड हार्ट सेंटर', 'AAROGYAM HOSPITAL & HEART CENTRE', '#ffffff', '#7a1a14'],
  ['नयनदीप हॉस्पिटल प्रा. लि.', 'NAYANDEEP HOSPITAL PVT. LTD. • EYE CARE', '#1a47a8', '#ffffff'],
];
/** the doctors' boards on posts (2:1) */
const POSTS: [string, string, string][] = [
  ['डॉ. शरद बाजपेयी', 'EYE SURGEON', '#1a47a8'], ['आरोग्यम हॉस्पिटल', '24x7 EMERGENCY', '#ffffff'],
  ['स्माइल डेंटल', 'DR. ANKITA • BDS', '#1a47a8'], ['डॉ. नीरज वर्मा', 'CARDIOLOGIST', '#ffffff'],
  ['मंदिर →', 'श्री हनुमान मंदिर', '#e8742a'], ['पैथोलॉजी', 'सुबह 7 बजे से', '#1f7a45'],
  ['कार सीट कवर', '→ 50 मीटर', '#c62828'], ['संजीवनी', 'E.N.T. • OPD', '#e8742a'],
];
const FONT = "'Noto Sans Devanagari','Kohinoor Devanagari','Mangal','Devanagari Sangam MN','Nirmala UI',Arial,sans-serif";

let atlasMat: THREE.MeshStandardMaterial | null = null;
function atlas(): THREE.MeshStandardMaterial {
  if (atlasMat) return atlasMat;
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 2048;
  const g = c.getContext('2d')!;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (s: string, px: number, maxW: number, weight = 'bold') => {
    g.font = `${weight} ${px}px ${FONT}`;
    const w = g.measureText(s).width;
    if (w > maxW) g.font = `${weight} ${Math.floor(px * maxW / w)}px ${FONT}`;
  };
  const grime = (x: number, y: number, w: number, h: number, seed: number) => {
    for (let k = 0; k < 40; k++) {
      g.fillStyle = `rgba(60,50,40,${0.03 + rnd(seed + k) * 0.05})`;
      g.fillRect(x + rnd(seed + k * 2.1) * w, y, 2 + rnd(seed + k * 3.3) * 20, h * (0.3 + rnd(seed + k * 4.4) * 0.7));
    }
  };
  // shop boards: 1024 x 128
  BOARDS.forEach(([hi, en, k], i) => {
    const x = (i % 2) * 1024, y = Math.floor(i / 2) * 128;
    const [bg, fg, ac] = SCHEMES[k];
    g.fillStyle = bg; g.fillRect(x, y, 1024, 128);
    g.fillStyle = ac; g.fillRect(x, y, 1024, 7); g.fillRect(x, y + 121, 1024, 7);
    // a car's outline or a cross, at the left
    g.strokeStyle = ac; g.lineWidth = 6;
    if (k <= 5) { g.beginPath(); g.moveTo(x + 30, y + 80); g.lineTo(x + 50, y + 52); g.lineTo(x + 110, y + 48); g.lineTo(x + 135, y + 70); g.lineTo(x + 150, y + 80); g.closePath(); g.stroke(); }
    else { g.fillStyle = ac; g.fillRect(x + 72, y + 34, 22, 60); g.fillRect(x + 53, y + 53, 60, 22); }
    g.fillStyle = fg;
    fit(hi, 58, 800); g.fillText(hi, x + 590, y + 46);
    fit(en, 30, 800); g.fillText(en, x + 590, y + 98);
    grime(x, y, 1024, 128, i * 17);
  });
  // the hospitals' boards: 2048 x 128, from y 1536
  FASCIAS.forEach(([hi, en, bg, fg], i) => {
    const y = 1536 + i * 128;
    g.fillStyle = bg; g.fillRect(0, y, 2048, 128);
    g.fillStyle = fg;
    g.fillRect(40, y + 24, 80, 80); g.fillStyle = bg; g.fillRect(70, y + 34, 20, 60); g.fillRect(50, y + 54, 60, 20);
    g.fillStyle = fg;
    fit(hi, 64, 900); g.fillText(hi, 640, y + 66);
    fit(en, 58, 860); g.fillText(en, 1560, y + 66);
    grime(0, y, 2048, 128, 300 + i * 7);
  });
  // the doctors' boards: 256 x 128, the bottom row
  POSTS.forEach(([a, b, bg], i) => {
    const x = i * 256, y = 1920;
    g.fillStyle = bg; g.fillRect(x, y, 256, 128);
    const fg = bg === '#ffffff' ? '#1a47a8' : '#ffffff';
    g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(x + 6, y + 6, 244, 116);
    g.fillStyle = fg;
    fit(a, 36, 230); g.fillText(a, x + 128, y + 44);
    fit(b, 24, 230, 'normal'); g.fillText(b, x + 128, y + 88);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  atlasMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0, roughness: 0.75 });
  const m = atlasMat;
  onNightLevel((k) => { m.emissiveIntensity = 0.42 * k; });
  return atlasMat;
}
const uvBoard = (i: number) => { const r = Math.floor(i / 2), c = i % 2; return [c / 2, 1 - (r + 1) / 16, (c + 1) / 2, 1 - r / 16] as const; };
const uvFascia = (i: number) => [0, 1 - (13 + i) / 16, 1, 1 - (12 + i) / 16] as const;
const uvPost = (i: number) => [i / 8, 0, (i + 1) / 8, 1 / 16] as const;

/** corrugated tin sheets, tiled by the metre */
function tinMaterial(): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  for (let x = 0; x < 256; x++) {
    const v = 0.5 + 0.5 * Math.sin((x / 256) * Math.PI * 2 * 12);
    const l = 105 + v * 60;
    g.fillStyle = `rgb(${l},${l + 4},${l + 8})`; g.fillRect(x, 0, 1, 256);
  }
  for (let k = 0; k < 70; k++) {                       // rust and grime
    g.fillStyle = `rgba(${120 + rnd(k) * 40},${60 + rnd(k + 1) * 20},20,${0.15 + rnd(k + 2) * 0.35})`;
    const x = rnd(k + 3) * 256, y = 150 + rnd(k + 4) * 106;
    g.fillRect(x, y, 6 + rnd(k + 5) * 30, 256 - y);
  }
  g.fillStyle = 'rgba(30,30,30,0.5)'; g.fillRect(0, 0, 3, 256);   // the overlap between sheets
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
}

/** the green shade net over the building going up */
function netMaterial(): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(40,140,80,0.9)'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(0,0,0,0)';
  g.globalCompositeOperation = 'destination-out';
  for (let y = 0; y < 128; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < 128; x += 4) g.fillRect(x, y, 2, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.05, roughness: 0.9, side: THREE.DoubleSide, opacity: 0.92 });
}

type Wall = { ring: [number, number][]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean };

export interface ChandraGuptaBuild { group: THREE.Group; walls: Wall[]; lamps: [number, number][] }

const PARKED = [
  { name: 'swift', len: 3.9, hw: 0.9, p: 0.34 }, { name: 'bolero', len: 4.0, hw: 0.95, p: 0.2 }, { name: 'maruti', len: 3.4, hw: 0.75, p: 0.14 },
  { name: 'ambassador', len: 4.3, hw: 0.95, p: 0.06 },
];

export function buildChandraGupta(map: MapData): ChandraGuptaBuild | null {
  const st = state;
  if (!st) return null;
  const { line } = st;
  const group = new THREE.Group();
  const walls: Wall[] = [];
  const lamps: [number, number][] = [];
  const solid = new Geo(), glow = new Geo();
  const signs = new QuadBuilder(), tin = new QuadBuilder(), net = new QuadBuilder();
  const yawOf = (dx: number, dz: number) => Math.atan2(-dz, dx);       // Geo.box's +x along (dx, dz)
  const rect = (cx: number, cz: number, hl: number, hw: number, ux: number, uz: number): [number, number][] =>
    [[cx + ux * hl - uz * hw, cz + uz * hl + ux * hw], [cx - ux * hl - uz * hw, cz - uz * hl + ux * hw],
      [cx - ux * hl + uz * hw, cz - uz * hl - ux * hw], [cx + ux * hl + uz * hw, cz + uz * hl - ux * hw]];
  /** a board facing n (its left of a->b), on a thin backing */
  const board = (cx: number, cz: number, n: P2, w: number, y0: number, y1: number, uv: readonly [number, number, number, number], back = '#3a3a3a') => {
    const dx = -n[1], dz = n[0];
    // (seen from in front, a is on the right: the u's run from b's end)
    signs.wall(cx - dx * w / 2 + n[0] * 0.05, cz - dz * w / 2 + n[1] * 0.05, cx + dx * w / 2 + n[0] * 0.05, cz + dz * w / 2 + n[1] * 0.05, y0, y1, [uv[2], uv[1], uv[0], uv[3]]);
    solid.box(cx, (y0 + y1) / 2, cz, w + 0.06, y1 - y0 + 0.06, 0.08, back, yawOf(dx, dz));
  };
  const occupied: [number, number, number][] = [];          // x, z, r: kept clear for the parked cars
  const busy = (x: number, z: number, r: number) => occupied.some(([ox, oz, or]) => Math.hypot(ox - x, oz - z) < or + r);
  const nearLane = (x: number, z: number, m: number) => st.others.some((o) => distToLine(o.pts, x, z) < o.w / 2 + m);

  // ---- the shops' boards and the hospitals'
  const fasciaUsed = new Set<number>();
  for (const f of st.fronts) {
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
    if (L < 2.5) continue;
    const ux = (f.b[0] - f.a[0]) / L, uz = (f.b[1] - f.a[1]) / L;
    // a hospital's long board across the first floor: the ENT hospital early on the left, the heart centre on the right
    let fascia = f.fascia;
    if (fascia < 0 && f.h >= 9 && L >= 9) {
      if (!fasciaUsed.has(0) && f.side > 0 && f.s > 40 && f.s < 140) fascia = 0;
      else if (!fasciaUsed.has(1) && f.side < 0 && f.s > 110 && f.s < 220) fascia = 1;
    }
    if (fascia >= 0 && !fasciaUsed.has(fascia)) {
      fasciaUsed.add(fascia);
      const w = Math.min(L - 0.6, 16), cx = (f.a[0] + f.b[0]) / 2, cz = (f.a[1] + f.b[1]) / 2;
      board(cx + f.n[0] * 0.12, cz + f.n[1] * 0.12, f.n, w, 3.55, 3.55 + Math.max(0.9, w / 12), uvFascia(fascia), '#d8d8d8');
      // and its doctors' boards on posts at the footpath's edge
      for (const k of [0, 1]) {
        const s = f.s + (k ? 3 : -3), [px, pz] = off(line, s, f.side * (HW + 0.45));
        const m = at(line, s), t: P2 = [-m.dz * f.side, m.dx * f.side];
        const i = (fascia * 2 + k) % POSTS.length;
        for (const e of [-0.55, 0.55]) solid.cyl(px - t[1] * e, 0, pz + t[0] * e, 0.035, 2.6, '#55585b', 6);
        // facing along the road, so both ways see it
        board(px, pz, [m.dx, m.dz], 1.2, 1.9, 2.5, uvPost(i), '#9a9a9a');
        board(px, pz, [-m.dx, -m.dz], 1.2, 1.9, 2.5, uvPost(i), '#9a9a9a');
        occupied.push([px, pz, 1.2]);
      }
    }
    if (!f.shop) continue;
    const k = Math.max(1, Math.round(L / 6.5));
    for (let j = 0; j < k; j++) {
      const s0 = (L / k) * j + 0.25, s1 = (L / k) * (j + 1) - 0.25;
      if (s1 - s0 < 2) continue;
      const cx = f.a[0] + ux * (s0 + s1) / 2 + f.n[0] * 0.14, cz = f.a[1] + uz * (s0 + s1) / 2 + f.n[1] * 0.14;
      const i = Math.floor(rnd(f.seed * 71 + j * 3.1) * (BOARDS.length - 1));   // (the last: the corner house's name)
      board(cx, cz, f.n, s1 - s0, 2.36, 3.2, uvBoard(i));
    }
  }

  // ---- compound walls and gates in front of the houses set back
  for (const lot of st.lots.filter((l) => l.kind === 'house' && l.depth > 0)) {
    const { a, b, n } = lot, out: P2 = [-n[0], -n[1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    const g0 = 1 + rnd(lot.seed * 5) * (L - 5), g1 = g0 + 3;               // the gate
    const yaw = yawOf(ux, uz);
    const seg = (s0: number, s1: number) => {
      if (s1 - s0 < 0.2) return;
      const cx = a[0] + ux * (s0 + s1) / 2, cz = a[1] + uz * (s0 + s1) / 2;
      solid.box(cx, 0.8, cz, s1 - s0, 1.6, 0.22, '#ecebe4', yaw);
      solid.box(cx, 1.63, cz, s1 - s0, 0.06, 0.28, '#d9d7cf', yaw);
      walls.push({ ring: [[a[0] + ux * s0, a[1] + uz * s0], [a[0] + ux * s1, a[1] + uz * s1]], h: 1.6, base: 0, camH: 0, thin: true, bullet: true });
    };
    seg(0, g0); seg(g1, L);
    for (let s = 0; s <= L + 0.01; s += L / Math.max(1, Math.round(L / 2.6))) {
      if (s > g0 + 0.1 && s < g1 - 0.1) continue;
      solid.box(a[0] + ux * s, 0.95, a[1] + uz * s, 0.4, 1.9, 0.36, '#6f777c', yaw);
    }
    for (const [s, w] of [[g0 + 0.75, 1.5], [g1 - 0.75, 1.5]] as const) {           // two steel leaves
      solid.box(a[0] + ux * s, 0.95, a[1] + uz * s, w - 0.05, 1.7, 0.05, '#2e4a3a', yaw);
    }
    // the side walls back to the house
    for (const [p, q] of [[a, [a[0] + out[0] * 4.2, a[1] + out[1] * 4.2]], [b, [b[0] + out[0] * 4.2, b[1] + out[1] * 4.2]]] as [P2, P2][]) {
      solid.box((p[0] + q[0]) / 2, 0.8, (p[1] + q[1]) / 2, 4.2, 1.6, 0.2, '#e4e2da', yawOf(out[0], out[1]));
      walls.push({ ring: [p, q], h: 1.6, base: 0, camH: 0, thin: true, bullet: true });
    }
  }

  // ---- the temple
  const temple = st.lots.find((l) => l.kind === 'temple');
  if (temple) {
    const L = Math.hypot(temple.b[0] - temple.a[0], temple.b[1] - temple.a[1]);
    const ux = (temple.b[0] - temple.a[0]) / L, uz = (temple.b[1] - temple.a[1]) / L;
    const out: P2 = [-temple.n[0], -temple.n[1]];
    const cx = (temple.a[0] + temple.b[0]) / 2 + out[0] * 3.2, cz = (temple.a[1] + temple.b[1]) / 2 + out[1] * 3.2;
    const yaw = yawOf(ux, uz);
    const W = Math.min(4.6, L - 0.8);
    solid.box(cx, 0.3, cz, W, 0.6, 4.6, '#d9cdb7', yaw);                                         // the plinth
    for (let k = 0; k < 3; k++) solid.box(cx - out[0] * (2.5 + k * 0.3), 0.1 + k * 0.1 - 0.05, cz - out[1] * (2.5 + k * 0.3), 1.8, 0.6 - k * 0.2, 0.3, '#cfc3ad', yaw);
    solid.box(cx + out[0] * 0.3, 0.6 + 1.4, cz + out[1] * 0.3, 2.8, 2.8, 2.8, '#f1ece0', yaw);   // the sanctum
    solid.box(cx - out[0] * 1.12, 0.6 + 1.0, cz - out[1] * 1.12, 1.1, 2.0, 0.06, '#b33a1a', yaw); // its door frame
    solid.box(cx - out[0] * 1.14, 0.6 + 0.95, cz - out[1] * 1.14, 0.8, 1.8, 0.06, '#3a1a10', yaw);
    // the porch: four thin pillars and a flat roof
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const px = cx - out[0] * (1.6 + (j + 1) * 0.45) + ux * i * 1.1, pz = cz - out[1] * (1.6 + (j + 1) * 0.45) + uz * i * 1.1;
      solid.cyl(px, 0.6, pz, 0.08, 2.3, '#e9dcc0', 8);
    }
    solid.box(cx - out[0] * 2.05, 2.95, cz - out[1] * 2.05, 2.8, 0.15, 1.4, '#e57a2e', yaw);
    // the spire: tiers narrowing up, orange, a ribbed disc and a gold kalash on top
    let y = 3.4, r = 1.5;
    for (let k = 0; k < 7; k++) {
      const h = 0.55 - k * 0.03;
      solid.add(new THREE.CylinderGeometry(r * 0.86, r, h, 8), k % 2 ? '#e8742a' : '#f08a3a', new THREE.Matrix4().makeRotationY(yaw + Math.PI / 8).setPosition(cx + out[0] * 0.3, y + h / 2, cz + out[1] * 0.3));
      y += h; r *= 0.82;
    }
    solid.add(new THREE.CylinderGeometry(r * 1.6, r * 1.6, 0.18, 12), '#f3c36b', new THREE.Matrix4().makeTranslation(cx + out[0] * 0.3, y + 0.09, cz + out[1] * 0.3));
    solid.sphere(cx + out[0] * 0.3, y + 0.4, cz + out[1] * 0.3, 0.16, '#d7a531', 1, 1.3, 1);
    solid.cyl(cx + out[0] * 0.3, y + 0.5, cz + out[1] * 0.3, 0.025, 1.6, '#6b5a40', 5);
    const fx = cx + out[0] * 0.3, fz = cz + out[1] * 0.3, ft = y + 1.7;
    const flag = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(fx, ft, fz), new THREE.Vector3(fx, ft - 0.5, fz), new THREE.Vector3(fx + ux * 0.9, ft - 0.2, fz + uz * 0.9)]);
    flag.computeVertexNormals();
    solid.add(flag, '#ff6a13');
    const back = flag.clone();
    const ix = back.getAttribute('position'); const t1 = [ix.getX(1), ix.getY(1), ix.getZ(1)];
    ix.setXYZ(1, ix.getX(2), ix.getY(2), ix.getZ(2)); ix.setXYZ(2, t1[0], t1[1], t1[2]);
    back.computeVertexNormals();
    solid.add(back, '#ff6a13');
    // a bell
    solid.sphere(cx - out[0] * 2.05, 2.6, cz - out[1] * 2.05, 0.14, '#b8892e', 1, 1.2, 1);
    walls.push({ ring: rect(cx, cz, W / 2, 2.3, ux, uz), h: 2.4, base: 0, camH: 0, thin: false, bullet: true });
    occupied.push([cx - out[0] * 3.5, cz - out[1] * 3.5, 3.5]);
    // its two neighbours' walls (a bit of garden either side): low, whitewashed
    board(cx - out[0] * 2.4 + ux * (W / 2 + 0.6), cz - out[1] * 2.4 + uz * (W / 2 + 0.6), temple.n, 1.2, 1.6, 2.2, uvPost(4), '#e8742a');
  }

  // ---- the corner house's rounded balconies, round the curve on each floor, its name along the parapet
  if (st.round) {
    const { c, a: fa, b: fb, h: H } = st.round, fh = map.floor_h, R = 4.5;
    const N = 10;
    for (let f = 1; f <= Math.round(H / fh); f++) {
      const y = f * fh;
      const top = f * fh >= H - 0.01;
      for (let k = 0; k < N; k++) {
        const t = ((k + 0.5) / N) * Math.PI / 2, dx = fa[0] * Math.cos(t) + fb[0] * Math.sin(t), dz = fa[1] * Math.cos(t) + fb[1] * Math.sin(t);
        const r0 = top ? R : R + 0.55, x = c[0] + dx * r0, z = c[1] + dz * r0, seg = (R + 1.1) * (Math.PI / 2) / N + 0.05;
        const yaw = yawOf(-dz, dx);
        if (!top) solid.box(x, y - 0.08, z, seg, 0.16, 1.1, '#eeece6', yaw);
        // its railing: a rail on short posts (a parapet's on the roof)
        const rr = top ? R - 0.1 : R + 1.05, rx = c[0] + dx * rr, rz = c[1] + dz * rr;
        solid.box(rx, y + 0.95, rz, seg, 0.05, 0.06, '#2a2a2a', yaw);
        solid.box(rx, y + 0.5, rz, 0.04, 0.9, 0.04, '#2a2a2a', yaw);
        if (!top) solid.box(rx, y + 0.12, rz, seg, 0.24, 0.08, '#eeece6', yaw);
      }
    }
    const mx = (fa[0] + fb[0]) * Math.SQRT1_2, mz = (fa[1] + fb[1]) * Math.SQRT1_2;
    board(c[0] + mx * (R + 0.02), c[1] + mz * (R + 0.02), [mx, mz], 2.4, H + 0.2, H + 0.75, uvBoard(BOARDS.length - 1), '#eeece6');
  }

  // ---- the house going up, by the lights: a concrete frame in a green net, tin sheets along the road
  let siteS: [number, number] | null = null;
  if (st.site) {
    const p = st.site, n = p.length;
    let bi = 0, bl = 0;
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > bl) { bl = L; bi = i; } }
    const ux = (p[(bi + 1) % n][0] - p[bi][0]) / bl, uz = (p[(bi + 1) % n][1] - p[bi][1]) / bl;
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const [x, z] of p) { const s = x * ux + z * uz, t = -x * uz + z * ux; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    const pt = (s: number, t: number): P2 => [s * ux - t * uz, s * uz + t * ux];
    const [cx, cz] = pt((s0 + s1) / 2, (t0 + t1) / 2), Ls = s1 - s0, Lt = t1 - t0;
    const yaw = yawOf(ux, uz), FL = 4, H = 3.2;
    const ns = Math.max(2, Math.round(Ls / 4.2)), nt = Math.max(2, Math.round(Lt / 4.2));
    for (let i = 0; i <= ns; i++) for (let j = 0; j <= nt; j++) {
      const [x, z] = pt(s0 + (Ls * i) / ns, t0 + (Lt * j) / nt);
      solid.box(x, (FL * H) / 2, z, 0.35, FL * H, 0.35, '#9d9a93', yaw);
      for (let r = 0; r < 4; r++) solid.box(x + (r % 2 - 0.5) * 0.18, FL * H + 0.5, z + ((r >> 1) - 0.5) * 0.18, 0.025, 1.0, 0.025, '#5b3a24', 0);   // rebar
    }
    for (let f = 1; f <= FL; f++) solid.box(cx, f * H - 0.1, cz, Ls + 0.3, 0.22, Lt + 0.3, '#a8a49b', yaw);
    // brick infill on the ground floor at the back, a stack of bricks and sand in front
    const [bx, bz] = pt((s0 + s1) / 2, t1 - 0.15);
    solid.box(bx, 1.4, bz, Ls * 0.9, 2.8, 0.23, '#9a4f35', yaw);
    // the net: down the two faces that show from the road (the one nearest it and the one toward the lights)
    const faces: [P2, P2][] = [[pt(s0, t0), pt(s1, t0)], [pt(s1, t0), pt(s1, t1)], [pt(s1, t1), pt(s0, t1)], [pt(s0, t1), pt(s0, t0)]];
    const score = (f: [P2, P2]) => Math.abs(proj(line, (f[0][0] + f[1][0]) / 2, (f[0][1] + f[1][1]) / 2).d);
    const sorted = [...faces].sort((A, B) => score(A) - score(B));
    for (const [a, b] of sorted.slice(0, 2)) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const nx = mx - cx, nz = mz - cz, nl = Math.hypot(nx, nz) || 1;
      const o = 0.35;
      // in strips that hang a little loose, some torn short
      const strips = Math.ceil(L / 1.8);
      for (let k = 0; k < strips; k++) {
        const t0s = k / strips, t1s = (k + 1) / strips;
        const sag = 0.15 + rnd(k * 3.1 + L) * 0.35, bottom = rnd(k * 1.7 + L) < 0.25 ? H * 2.2 : H * 1.0;
        const ax = a[0] + (b[0] - a[0]) * t0s + (nx / nl) * (o + sag), az = a[1] + (b[1] - a[1]) * t0s + (nz / nl) * (o + sag);
        const bx2 = a[0] + (b[0] - a[0]) * t1s + (nx / nl) * o, bz2 = a[1] + (b[1] - a[1]) * t1s + (nz / nl) * o;
        net.wall(ax, az, bx2, bz2, bottom, FL * H + 0.6, [0, 0, (L / strips) * 2, (FL * H - bottom) * 2]);
      }
    }
    walls.push({ ring: [pt(s0, t0), pt(s1, t0), pt(s1, t1), pt(s0, t1)], h: FL * H, base: 0, camH: 0, thin: false, bullet: true });
    const ss = p.map(([x, z]) => proj(line, x, z).s);
    siteS = [Math.min(...ss), Math.max(...ss)];
  }
  // the tin fence along the right-hand footpath's back, from the site to the corner
  if (siteS) {
    const sA = siteS[0] - 1, sB = Math.min(siteS[1] + 1, line.L - 7);
    let prev: P2 | null = null;
    for (let s = sA; s <= sB + 0.01; s += 1.0) {
      const [x, z] = off(line, s, -(BACK - 0.1)), [hx, hz] = off(line, s, -(BACK + 1.5));
      if (blockedTin(x, z) || blockedTin(hx, hz)) { prev = null; continue; }   // (a shop's front behind it: no fence)
      if (prev) {
        const lean = (rnd(s * 2.3) - 0.5) * 0.12;
        tin.wall(prev[0], prev[1], x, z, 0, 2.4 + lean, [0, 0, 1.0, 2.4]);
        tin.wall(x, z, prev[0], prev[1], 0, 2.4 + lean, [0, 0, 1.0, 2.4]);
        walls.push({ ring: [prev, [x, z]], h: 2.4, base: 0, camH: 0, thin: true, bullet: true });
        if (Math.round(s) % 3 === 0) solid.cyl(x, 0, z, 0.05, 2.5, '#5a4a3a', 5);
      }
      prev = [x, z];
    }
  }
  function blockedTin(x: number, z: number): boolean {
    return nearLane(x, z, 1.0) || map.buildings.some((b) => pointInPoly(x, z, b.pts));
  }

  // ---- the poles and the wires: on the side the city leaves bare, every 30 m or so; lamps on every other one
  const wires: number[] = [];
  const sag = (a: THREE.Vector3, b: THREE.Vector3, droop: number) => {
    const N = 10;
    let px = a.x, py = a.y, pz = a.z;
    for (let k = 1; k <= N; k++) {
      const t = k / N, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t - droop * 4 * t * (1 - t);
      wires.push(px, py, pz, x, y, z);
      px = x; py = y; pz = z;
    }
  };
  const cityPoleSide = hash2(CG_WIDE_ID, 7) >= 0.5 ? 1 : -1;          // StreetDetail: offsetLines()[1] is the left
  const poleSides = [-cityPoleSide, cityPoleSide];
  const polesBySide: THREE.Vector3[][] = [[], []];
  poleSides.forEach((side, si) => {
    let k = 0;
    for (let s = si ? 21 : 6; s < line.L - 4; s += 30 + rnd(s + si) * 8) {
      // (the city's own poles stand on its side every 38 m: these go between them, carrying more wires)
      const [x, z] = off(line, s, side * (HW + 0.45));
      if (nearLane(x, z, 2) || busy(x, z, 0.6) || (side === st.paanSide && Math.abs(s - st.paanS) < 6)) continue;
      const m = at(line, s), yaw = yawOf(-m.dz * side, m.dx * side);   // crossarm across the road
      const wood = rnd(s * 1.9) < 0.45, H = 8.6;
      if (wood) solid.cyl(x, 0, z, 0.13, H, '#4a3a2c', 7, 0.09);
      else { solid.box(x, H / 2, z, 0.24, H, 0.18, '#a9a59c', yawOf(m.dx, m.dz)); solid.box(x, H / 2, z, 0.12, H, 0.26, '#a29e95', yawOf(m.dx, m.dz)); }
      for (const [y, w] of [[H - 0.4, 1.5], [H - 1.1, 1.1]] as const) {
        solid.box(x, y, z, w, 0.09, 0.09, '#3c3c3c', yaw);
        for (const e of [-w / 2 + 0.1, -0.15, 0.15, w / 2 - 0.1]) solid.cyl(x + Math.cos(yaw) * e, y + 0.05, z - Math.sin(yaw) * e, 0.035, 0.14, '#e8e4da', 6);
      }
      if (rnd(s * 4.1 + si) < 0.22) solid.box(x + m.dx * 0.45, 5.6, z + m.dz * 0.45, 0.6, 0.8, 0.5, '#6b6f71', yawOf(m.dx, m.dz));   // a junction box / transformer
      if (k++ % 2 === 0) {
        const ax = x - (-m.dz * side) * 1.6, az = z - (m.dx * side) * 1.6;   // the lamp's arm out over the road
        solid.rod(new THREE.Vector3(x, 7.0, z), new THREE.Vector3(ax, 7.6, az), 0.035, '#5c5f61');
        solid.box(ax, 7.55, az, 0.5, 0.12, 0.22, '#5c5f61', yaw);
        glow.box(ax, 7.47, az, 0.42, 0.04, 0.16, '#fff2cf', yaw);
        lamps.push([ax, az]);
      }
      walls.push({ ring: rect(x, z, 0.16, 0.16, m.dx, m.dz), h: 8, base: 0, camH: 0, thin: false, bullet: true });
      occupied.push([x, z, 0.7]);
      polesBySide[si].push(new THREE.Vector3(x, H - 0.4, z));
      // service wires down to the houses behind
      for (const e of [-1, 1]) {
        if (rnd(s * 7.7 + e) < 0.35) continue;
        const [hx, hz] = off(line, s + e * (3 + rnd(s + e) * 5), side * (BACK + 0.1));
        sag(new THREE.Vector3(x, H - 1.1, z), new THREE.Vector3(hx, 5.4 + rnd(s * e) * 2.5, hz), 0.35);
      }
    }
  });
  polesBySide.forEach((ps) => {
    for (let i = 1; i < ps.length; i++) {
      const a = ps[i - 1], b = ps[i];
      for (let w = 0; w < 4; w++) {
        const e = [-0.65, -0.15, 0.15, 0.65][w], dy = w % 2 ? -0.7 : 0;
        const sx = (b.z - a.z), sz = -(b.x - a.x), sl = Math.hypot(sx, sz) || 1;
        sag(new THREE.Vector3(a.x + (sx / sl) * e * 0.3, a.y + dy, a.z + (sz / sl) * e * 0.3), new THREE.Vector3(b.x + (sx / sl) * e * 0.3, b.y + dy, b.z + (sz / sl) * e * 0.3), 0.5 + w * 0.12);
      }
    }
  });
  // and across the road, here and there (and the cable bundles that loop between)
  const [A, B] = polesBySide;
  for (const a of A) {
    const b = B.reduce<THREE.Vector3 | null>((best, q) => (!best || q.distanceTo(a) < best.distanceTo(a) ? q : best), null);
    if (b && b.distanceTo(a) < 24 && rnd(a.x * 1.3) < 0.6) { sag(a, b, 0.6); sag(a.clone().setY(a.y - 0.7), b.clone().setY(b.y - 0.7), 0.9); }
  }

  // ---- traffic lights at the corner: one each side, facing the traffic coming up to Mall Road
  {
    const m = at(line, line.L - 9);
    for (const side of [1, -1]) {
      const [x, z] = off(line, line.L - 9, side * (HW + 0.5));
      solid.cyl(x, 0, z, 0.08, 4.2, '#d9d6cf', 8);
      solid.box(x, 0.45, z, 0.32, 0.9, 0.32, '#e3c33a', 0);                            // the striped foot
      const head = (hx: number, hz: number, y: number) => {
        solid.box(hx, y, hz, 0.36, 1.05, 0.3, '#1c1c1c', yawOf(-m.dz, m.dx));
        for (let k = 0; k < 3; k++) {
          const c = ['#ff2a1a', '#ffb31a', '#21d36a'][k], lit = k === 0;
          (lit ? glow : solid).cyl(hx - m.dx * 0.16, y + 0.32 - k * 0.32, hz - m.dz * 0.16, 0.11, 0.04, lit ? c : '#2b2b2b', 10);
        }
      };
      head(x, z, 3.5);
      if (side > 0) {                                     // an arm out over the left lane with a second head
        const ax = x - (-m.dz * side) * 3.2, az = z - (m.dx * side) * 3.2;
        solid.rod(new THREE.Vector3(x, 4.15, z), new THREE.Vector3(ax, 4.15, az), 0.05, '#d9d6cf');
        head(ax, az, 3.55);
      }
      walls.push({ ring: rect(x, z, 0.2, 0.2, m.dx, m.dz), h: 4, base: 0, camH: 0, thin: false, bullet: true });
      occupied.push([x, z, 1]);
    }
  }

  // ---- the petrol pump in its loop across Mall Road
  if (st.pump) buildPump(st.pump, solid, glow, walls, lamps);

  // ---- the meshes
  const sm = new THREE.Mesh(solid.build(), litMat({ metalness: 0.05, roughness: 0.8 }));
  sm.castShadow = sm.receiveShadow = true;
  group.add(sm);
  if (!glow.empty) {
    const gm = litMat({ metalness: 0, roughness: 0.5, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0 });
    onNightLevel((k) => { gm.emissiveIntensity = 0.15 + 0.75 * k; });
    group.add(new THREE.Mesh(glow.build(), gm));
  }
  if (signs.pos.length) {
    const m = new THREE.Mesh(signs.build(), atlas());
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }
  if (tin.pos.length) { const m = new THREE.Mesh(tin.build(), tinMaterial()); m.castShadow = m.receiveShadow = true; group.add(m); }
  if (net.pos.length) { const m = new THREE.Mesh(net.build(), netMaterial()); m.castShadow = true; group.add(m); }
  if (wires.length) {
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#161616' })));
  }

  // ---- parked: cars nose to tail along both kerbs, knots of motorbikes
  const cars = new Map<string, THREE.Matrix4[]>();
  const put = (kind: string, x: number, z: number, heading: number) => {
    let l = cars.get(kind);
    if (!l) cars.set(kind, (l = []));
    l.push(new THREE.Matrix4().makeRotationY(heading).setPosition(x, 0, z));
  };
  for (const side of [1, -1]) {
    let s = 10 + rnd(side) * 4, seed = side > 0 ? 3 : 7;
    while (s < line.L - 22) {
      seed++;
      const h = rnd(seed * 3.3);
      const m = at(line, s);
      const [x, z] = off(line, s, side * (HW - 1.05));
      const clear = (len: number) => {
        for (let u = -len / 2; u <= len / 2; u += 1) {
          const [qx, qz] = off(line, s + u, side * (HW - 1.05));
          if (nearLane(qx, qz, 3) || busy(qx, qz, 1.1)) return false;
        }
        return !(side === st.paanSide && Math.abs(s - st.paanS) < 12);
      };
      if (h < 0.2) { s += 3 + rnd(seed) * 9; continue; }                       // a gap
      if (h < 0.42) {                                                          // a knot of bikes, angled in
        const nB = 3 + Math.floor(rnd(seed * 1.7) * 5), len = nB * 0.95;
        if (!clear(len)) { s += 2; continue; }
        for (let k = 0; k < nB; k++) {
          const [bx, bz] = off(line, s - len / 2 + k * 0.95 + 0.45, side * (HW - 0.95));
          const head = Math.atan2(m.dx, m.dz) + (side > 0 ? 0 : Math.PI) + side * 1.05 + (rnd(seed + k) - 0.5) * 0.2;
          const r = rnd(seed * 5 + k);
          put(r < 0.3 ? 'enfield_black' : r < 0.55 ? 'enfield' : r < 0.65 ? 'cycle' : 'pulsar', bx, bz, head);
        }
        const [cx, cz] = off(line, s, side * (HW - 0.95));
        walls.push({ ring: rect(cx, cz, len / 2, 0.8, m.dx, m.dz), h: 1.1, base: 0, camH: 0, thin: false, bullet: true });
        s += len + 0.8;
        continue;
      }
      let r = rnd(seed * 9.1), K = PARKED[0];
      for (const k of PARKED) { if (r < k.p / 0.74) { K = k; break; } r -= k.p / 0.74; }
      if (!clear(K.len)) { s += 2; continue; }
      put(K.name, x, z, Math.atan2(m.dx, m.dz) + (side > 0 ? 0 : Math.PI) + (rnd(seed * 2.2) - 0.5) * 0.05);
      walls.push({ ring: rect(x, z, K.len / 2 - 0.1, K.hw, m.dx, m.dz), h: 1.5, base: 0, camH: 0, thin: false, bullet: true });
      s += K.len + 0.6 + rnd(seed * 4.4) * 1.4;
    }
  }
  for (const [kind, mats] of cars) void parkedKind(group, kind, mats);
  console.log('chandra gupta road built', { walls: walls.length, lamps: lamps.length, parked: [...cars].map(([k, v]) => `${k} ${v.length}`).join(', ') });
  return { group, walls, lamps };
}

const CAR_PAINT = ['#ecebe6', '#ecebe6', '#e9e8e2', '#b9bcc0', '#1d1f22', '#8d9196', '#2b3f6b', '#7c1e1e', '#ecebe6', '#5a5d60'];
const NEAR = 42;

/**
 * One kind's parked vehicles, instanced twice: the full model (vehicleModels.loadPBR, as the traffic's) for those within
 * NEAR m of the camera, its far model for the rest; sorted between the two before each frame's main render.
 */
export async function parkedKind(group: THREE.Group, kind: string, mats: THREE.Matrix4[]): Promise<void> {
  let near: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [], far: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
  try {
    near = (await loadPBR(kind)).map((p) => ({ geo: p.geo, mat: p.mat }));
    const g = await gltfLoader().loadAsync(`models/${kind}_lod.glb`);
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) far.push({ geo: m.geometry.clone().applyMatrix4(m.matrixWorld), mat: m.material as THREE.Material });
    });
  } catch {
    if (!near.length) return;
    far = near;
  }
  const n = mats.length;
  const tint = PARKED.some((k) => k.name === kind);          // (the bikes keep their own paint)
  const paint = mats.map((_, i) => new THREE.Color(CAR_PAINT[Math.floor(rnd(i * 7.3 + kind.length) * CAR_PAINT.length)]));
  const make = (parts: typeof near) => parts.map(({ geo, mat }) => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.count = 0;
    if (tint && mat.name === 'paint') for (let i = 0; i < n; i++) im.setColorAt(i, paint[i]);
    group.add(im);
    return im;
  });
  const A = make(near), B = make(far);
  const pos = mats.map((m) => new THREE.Vector3().setFromMatrixPosition(m));
  let last = new THREE.Vector3(1e9, 0, 0);
  const sort = (cam: THREE.Vector3) => {
    if (cam.distanceToSquared(last) < 4) return;
    last = cam.clone();
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const close = pos[i].distanceToSquared(cam) < NEAR * NEAR;
      for (const im of close ? A : B) {
        const k = close ? a : b;
        im.setMatrixAt(k, mats[i]);
        if (im.instanceColor) im.setColorAt(k, paint[i]);
      }
      if (close) a++; else b++;
    }
    for (const im of A) { im.count = a; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    for (const im of B) { im.count = b; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  };
  sort(new THREE.Vector3(1e9, 0, 0));
  // a carrier drawn every frame (never culled, nothing to draw): its onBeforeRender sorts for the main camera
  const carrier = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  carrier.frustumCulled = false;
  carrier.onBeforeRender = (_r, _s, cam) => { if ((cam as THREE.PerspectiveCamera).isPerspectiveCamera) sort(cam.position); };
  group.add(carrier);
}

/** the canopy over the pumps, in the map's loop off Mall Road, its office, its sign by the road (a made-up brand) */
function buildPump(loop: P2[], solid: Geo, glow: Geo, walls: Wall[], lamps: [number, number][]): void {
  const a = loop[0], b = loop[loop.length - 1];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;            // along Mall Road
  const [lx, lz] = centroid(loop);
  const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  let nx = lx - mx, nz = lz - mz;                                    // from the road into the loop
  const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
  const yaw = Math.atan2(-uz, ux);
  const cx = mx + nx * 9, cz = mz + nz * 9;
  // the forecourt: paved, the loop closed along the road
  const shape = new THREE.Shape(loop.map(([x, z]) => new THREE.Vector2(x, -z)));
  const fc = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, 0.045, 0);
  solid.add(fc, '#9b938a');
  // the canopy: white below, an orange band over a blue one round its edge
  const CW = 17, CD = 9.5, CY = 5.4;
  solid.box(cx, CY + 0.45, cz, CW, 0.9, CD, '#f4f2ec', yaw);
  solid.box(cx, CY + 0.62, cz, CW + 0.12, 0.5, CD + 0.12, '#f2c21b', yaw);
  solid.box(cx, CY + 0.2, cz, CW + 0.1, 0.3, CD + 0.1, '#1d7a45', yaw);
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = cx + ux * i * 4.5 + nx * j * 2.2, pz = cz + uz * i * 4.5 + nz * j * 2.2;
    solid.box(px, CY / 2, pz, 0.6, CY, 0.6, '#f0eee8', yaw);
    solid.box(px, 0.8, pz, 0.64, 1.6, 0.64, '#f2c21b', yaw);
    walls.push({ ring: [[px - 0.32, pz - 0.32], [px + 0.32, pz - 0.32], [px + 0.32, pz + 0.32], [px - 0.32, pz + 0.32]], h: CY, base: 0, camH: 0, thin: false, bullet: true });
  }
  // the lights under it
  for (let i = -2; i <= 2; i++) for (const j of [-1, 1]) glow.box(cx + ux * i * 3.2 + nx * j * 2.4, CY - 0.02, cz + uz * i * 3.2 + nz * j * 2.4, 1.2, 0.04, 0.5, '#fffaf0', yaw);
  lamps.push([cx, cz]);
  // two islands of pumps
  for (const i of [-1, 1]) {
    const px = cx + ux * i * 4.5, pz = cz + uz * i * 4.5;
    solid.box(px, 0.12, pz, 1.0, 0.24, 3.4, '#d8d3c8', yaw);
    for (const j of [-0.8, 0.8]) {
      const dx = px + nx * j, dz = pz + nz * j;
      solid.box(dx, 0.95, dz, 0.7, 1.6, 0.45, '#f4f2ec', yaw + Math.PI / 2);
      solid.box(dx, 1.45, dz, 0.72, 0.35, 0.47, '#f2c21b', yaw + Math.PI / 2);
      solid.box(dx, 1.05, dz, 0.5, 0.3, 0.48, '#1d7a45', yaw + Math.PI / 2);
    }
    walls.push({ ring: [[px - ux * 0.55 - nx * 1.7, pz - uz * 0.55 - nz * 1.7], [px + ux * 0.55 - nx * 1.7, pz + uz * 0.55 - nz * 1.7], [px + ux * 0.55 + nx * 1.7, pz + uz * 0.55 + nz * 1.7], [px - ux * 0.55 + nx * 1.7, pz - uz * 0.55 + nz * 1.7]], h: 1.8, base: 0, camH: 0, thin: false, bullet: true });
  }
  // the office behind, and the air tower
  const ox = cx + nx * 8.5, oz = cz + nz * 8.5;
  solid.box(ox, 1.6, oz, 8, 3.2, 3.6, '#f1eee6', yaw);
  solid.box(ox - nx * 1.82, 2.9, oz - nz * 1.82, 8.1, 0.6, 0.06, '#f2c21b', yaw);
  solid.box(ox - nx * 1.82, 1.2, oz - nz * 1.82, 2.4, 2.2, 0.05, '#3e4b57', yaw);
  walls.push({ ring: [[ox - ux * 4 - nx * 1.8, oz - uz * 4 - nz * 1.8], [ox + ux * 4 - nx * 1.8, oz + uz * 4 - nz * 1.8], [ox + ux * 4 + nx * 1.8, oz + uz * 4 + nz * 1.8], [ox - ux * 4 + nx * 1.8, oz - uz * 4 + nz * 1.8]], h: 3.2, base: 0, camH: 0, thin: false, bullet: true });
  // the brand's sign: a tall post by the road, the board on top (in the atlas: the last fascia row, drawn here instead)
  const sx = a[0] + nx * 2.5 - ux * 1.5, sz = a[1] + nz * 2.5 - uz * 1.5;
  solid.box(sx, 2.6, sz, 0.3, 5.2, 0.3, '#dcd9d2', yaw);
  solid.box(sx, 5.6, sz, 2.6, 1.6, 0.35, '#1d7a45', yaw);
  glow.box(sx, 5.6, sz, 2.4, 0.5, 0.37, '#ffd23a', yaw);
}
