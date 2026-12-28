import * as THREE from 'three';
import { walkAlong } from './city';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, lineDist } from './parkKit';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Kanpur Zoological Park's entrance (the fifteenth of Kanpur's places built from references, 2026-12-28), in the Azad
 Nagar part (kanpur_grid_n2_w1). OpenStreetMap, as the game's map holds it, has nothing of the zoo but its lake and the
 road that passes it, so the zoo's front is set on the open ground between that road and the lake, and every size and
 the whole arrangement are my own. The look of each thing is from frames of four visitors' videos (YouTube ids
 7ieE3v1tlGU, -dhcU5wDr-c, ZFLzzR9PUv4, 3_w0eFnu4X8):

   the front      a green railing on a kerb painted yellow and black under old trees, the black slatted gate between
                  cream piers, three tall grey pipes standing by it, the zoo's name over the way in
   the court      brick paving, the long steel shed on green posts with painted walls behind, the ticket window under a
                  red roof, yellow benches, blue bins, green notice boards
   the walks      tarred, between hedges, to the lake's rail
   the animals    the hippos' round walled pool, the deer's paddock behind a low wall, the big cat's barred house with
                  its white den, the birds' round cage
*/

const AREA = 'kanpur_grid_n2_w1';
const ZONE: P2[] = [[-165, 95], [-171, 65], [-185, 1], [-210, -80], [-330, -80], [-330, 95]];
const GATE: P2 = [-178, 33];
const WALKS: P2[][] = [[[-178, 33], [-325, 33]], [[-265, 33], [-265, -70]], [[-290, 33], [-290, 40]], [[-265, -22], [-312, -22], [-312, -66]], [[-265, -58], [-230, -58]]];
const HIPPO: P2 = [-290, 5], CAT: P2 = [-242, -48], BIRDS: P2 = [-296, -52];
const DEER: [number, number, number, number] = [-324, -272, 44, 90];          // x0, x1, z0, z1
const COURT: [number, number, number, number] = [-252, -214, 18, 58];
let ON = false;

function free(x: number, z: number): boolean {
  if (x > COURT[0] - 3 && x < COURT[1] + 3 && z > COURT[2] - 3 && z < COURT[3] + 3) return false;
  if (x > DEER[0] - 2 && x < DEER[1] + 2 && z > DEER[2] - 2 && z < DEER[3] + 2) return false;
  if (Math.hypot(x - HIPPO[0], z - HIPPO[1]) < 16 || Math.hypot(x - BIRDS[0], z - BIRDS[1]) < 9) return false;
  if (Math.abs(x - CAT[0]) < 12 && Math.abs(z - CAT[1]) < 10) return false;
  if (Math.hypot(x - GATE[0], z - GATE[1]) < 9) return false;
  return WALKS.every((w) => lineDist(x, z, w) > 4.4);
}

/** before the city is built: the ground cleared of houses, the zoo's trees, the hippos' water */
export function prepareZooGate(map: MapData): void {
  ON = map.area === AREA;
  if (!ON) return;
  map.buildings = map.buildings.filter((b) => {           // the houses on the ground, and those on the verge before the railing
    const x = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, z = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
    return !pointInPoly(x, z, ZONE) && lineDist(x, z, ZONE.slice(0, 4)) > 9;
  });
  map.furniture = map.furniture.filter((q) => !pointInPoly(q.p[0], q.p[1], ZONE));
  let sd = 71; const rnd = (): number => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let x = -328; x < -160; x += 8.5) for (let z = -78; z < 95; z += 8.5) {
    const tx = x + rnd() * 6, tz = z + rnd() * 6;
    if (pointInPoly(tx, tz, ZONE) && free(tx, tz) && lineDist(tx, tz, [...ZONE, ZONE[0]]) > 2.5) map.furniture.push({ t: 'tree', p: [tx, tz], src: 'zoo_gate' });
  }
  for (let i = 0; i < 9; i++) map.furniture.push({ t: 'tree', p: [-169 - i * 0.2 - (i > 4 ? (i - 4) * 5.5 : 0) + 6, 88 - i * 19], src: 'zoo_gate' });   // the old trees on the verge
  for (const p of [[-314, 52], [-296, 66], [-282, 84], [-306, 84]] as P2[]) map.furniture.push({ t: 'tree', p, src: 'zoo_gate' });   // shade in the deer's paddock
  map.water.push({ pts: Array.from({ length: 20 }, (_, i): P2 => [HIPPO[0] - 2.5 + Math.cos((i / 20) * Math.PI * 2) * 6.5, HIPPO[1] + Math.sin((i / 20) * Math.PI * 2) * 6.5]), name: 'Kanpur Zoo' });
}

export class ZooGate {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): ZooGate | null { return map.area === AREA && ON ? new ZooGate() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb, GR = '#2f8a4a', TAR = '#4a4c50';
    this.group = k.group;
    mb.polygon(ZONE, 0.035, C('#5c7444'));
    // ---- the front: the kerb, the railing, the gate
    const [e0, e1, e2, e3] = ZONE;
    const gl = Math.hypot(e2[0] - e1[0], e2[1] - e1[1]), ux = (e2[0] - e1[0]) / gl, uz = (e2[1] - e1[1]) / gl, gry = -Math.atan2(uz, ux);
    const ga: P2 = [GATE[0] - ux * 5, GATE[1] - uz * 5], gb: P2 = [GATE[0] + ux * 5, GATE[1] + uz * 5];
    const runs: P2[][] = [[e0, e1, ga], [gb, e2, e3]];
    for (const run of runs) {
      let n = 0;
      walkAlong(run, 1.0, (x, z, dx, dz) => { g.box(x, 0.17, z, 1.0, 0.34, 0.36, n++ % 2 ? '#f2c41c' : '#1e2022', -Math.atan2(dz, dx)); }, 0.5);
      walkAlong(run, 0.2, (x, z) => { g.cyl(x, 0.34, z, 0.016, 1.5, GR, 3); }, 0.1);
      walkAlong(run, 2.6, (x, z) => { g.cyl(x, 0.34, z, 0.05, 1.7, GR, 5); }, 0.1);
      for (const y of [0.6, 1.7]) for (let i = 0; i < run.length - 1; i++) k.rod([run[i][0], y, run[i][1]], [run[i + 1][0], y, run[i + 1][1]], GR, 0.03);
      k.rings.push({ ring: run, h: 1.9, thin: true });
    }
    for (const p of [ga, gb]) { g.box(p[0], 1.6, p[1], 0.9, 3.2, 0.9, '#e9e2c8', gry).box(p[0], 3.3, p[1], 1.1, 0.2, 1.1, GR, gry).sphere(p[0], 3.65, p[1], 0.3, '#e9e2c8'); k.solid.push([p[0], p[1], 0.6, 3.4]); }
    // the black slatted leaves, swung in
    const nx = -uz, nz = ux;                                  // into the zoo (west)
    const inward = nx < 0 ? 1 : -1, wx = nx * inward, wz = nz * inward;
    for (const [p, s] of [[ga, 1], [gb, -1]] as [P2, number][]) {
      const dx = wx * 0.94 + ux * s * 0.34, dz = wz * 0.94 + uz * s * 0.34, ry = -Math.atan2(dz, dx), cx = p[0] + dx * 2.5 + ux * s * 0.5, cz = p[1] + dz * 2.5 + uz * s * 0.5;
      for (let y = 0.3; y < 2.7; y += 0.24) g.box(cx, y, cz, 4.4, 0.12, 0.05, '#17191b', ry);
      for (const t of [-2.2, 0, 2.2]) g.box(cx + dx * t, 1.4, cz + dz * t, 0.08, 2.7, 0.08, '#17191b', ry);
    }
    // the three tall grey pipes by the gate
    for (let i = 0; i < 3; i++) { const x = gb[0] + ux * (1.8 + i * 1.3) - wx * 1.4, z = gb[1] + uz * (1.8 + i * 1.3) - wz * 1.4; g.cyl(x, 0, z, 0.45, 5.2 + i * 0.9, '#8f959b', 12); k.solid.push([x, z, 0.5, 5]); }
    // the name over the way in
    {
      const tex = banner(1024, 256, '#1f6a3a', '#f2c41c', [{ text: 'कानपुर प्राणी उद्यान', size: 104, color: '#ffffff', y: 112 }, { text: 'KANPUR ZOOLOGICAL PARK', size: 62, color: '#f6e27a', y: 208 }]);
      for (const p of [ga, gb]) g.cyl(p[0] + ux * (p === ga ? 0.2 : -0.2), 3.2, p[1] + uz * (p === ga ? 0.2 : -0.2), 0.09, 2.6, GR, 6);
      for (const f of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 2.2), bannerMat(tex, NIGHT ? 0.5 : 0.05)); m.position.set(GATE[0] + nx * f * 0.06, 5.0, GATE[1] + nz * f * 0.06); m.rotation.y = Math.atan2(nx * f, nz * f); this.group.add(m); }
      g.box(GATE[0], 5.0, GATE[1], 9.5, 2.3, 0.06, '#174f2b', gry);
    }
    // the verge before the gate
    mb.polygon([[GATE[0] - ux * 9, GATE[1] - uz * 9], [GATE[0] + ux * 9, GATE[1] + uz * 9], [GATE[0] + ux * 9 - wx * 11, GATE[1] + uz * 9 - wz * 11], [GATE[0] - ux * 9 - wx * 11, GATE[1] - uz * 9 - wz * 11]], 0.06, C('#8d877b'));
    // ---- the walks
    WALKS.forEach((w, i) => {
      k.walk(w, i === 0 ? 6.5 : 4, TAR, 0.07);
      if (i === 0) for (const s of [-1, 1]) k.hedge([[-256, 33 + s * 4.2], [-262, 33 + s * 4.2]].map((p) => p as P2), 0.8, 0.8);
    });
    for (const s of [-1, 1]) { k.hedge([[-270, 33 + s * 4.1], [-286, 33 + s * 4.1]], 0.8, 0.8); k.hedge([[-294, 33 + s * 4.1], [-322, 33 + s * 4.1]], 0.8, 0.8); k.hedge([[-186, 33 + s * 4.3], [-212, 33 + s * 4.3]], 0.8, 0.8); }
    for (let x = -190; x > -324; x -= 22) k.lamp(x, 33 + (Math.round(x / 22) % 2 ? 3.7 : -3.7));
    for (let z = 10; z > -66; z -= 20) k.lamp(-267.6, z);
    // ---- the court: brick paving, the shed, the ticket window, benches, bins, boards
    const [cx0, cx1, cz0, cz1] = COURT;
    mb.polygon([[cx0, cz0], [cx1, cz0], [cx1, cz1], [cx0, cz1]], 0.075, C('#a5604a'));
    mb.slab([[cx0, cz0], [cx1, cz0], [cx1, cz1], [cx0, cz1], [cx0, cz0]], 0.3, 0, 0.16, C('#b9b3a6'));
    {
      const sx0 = -250, sx1 = -224, sz0 = 40, sz1 = 56, H = 4.4;
      for (let x = sx0; x <= sx1 + 0.1; x += 6.5) for (const z of [sz0, sz1]) { g.cyl(x, 0, z, 0.09, H, GR, 6); k.solid.push([x, z, 0.14, H]); }
      const ridge = (sz0 + sz1) / 2;
      for (const s of [-1, 1]) {                             // two slopes of dark green sheet
        const m = new THREE.Matrix4().makeRotationX(s * 0.2).setPosition((sx0 + sx1) / 2, H + 0.85, ridge + s * 4.3);
        g.add(new THREE.BoxGeometry(sx1 - sx0 + 2, 0.06, 9.2), '#27573a', m);
      }
      for (let x = sx0; x <= sx1 + 0.1; x += 6.5) { k.rod([x, H, sz0], [x, H, sz1], '#3f7f58', 0.04); k.rod([x, H, sz0], [x, H + 1.7, ridge], '#3f7f58', 0.035); k.rod([x, H, sz1], [x, H + 1.7, ridge], '#3f7f58', 0.035); }
      // the painted wall behind
      g.box((sx0 + sx1) / 2, 1.5, sz1 + 0.6, sx1 - sx0, 3, 0.25, '#dcd6c6');
      k.rings.push({ ring: [[sx0, sz1 + 0.6], [sx1, sz1 + 0.6]], h: 3, thin: true });
      const mural = this.mural();
      const mm = new THREE.Mesh(new THREE.PlaneGeometry(sx1 - sx0 - 0.6, 2.6), bannerMat(mural, 0.04)); mm.position.set((sx0 + sx1) / 2, 1.55, sz1 + 0.46); mm.rotation.y = Math.PI; this.group.add(mm);
      // yellow benches under the shed
      for (let x = sx0 + 3; x < sx1; x += 5.2) for (const z of [44, 51]) this.bench(x, z);
      if (NIGHT) for (let x = sx0 + 4; x < sx1; x += 9) k.bulbs.add(x, H - 0.2, ridge, '#fff0cc', -1, 7);
    }
    {                                                        // the ticket window under a red roof
      const x = -219.5, z = 49;
      g.box(x, 1.5, z, 5, 3, 7, '#e7e0cc').box(x, 3.15, z, 6.4, 0.3, 8.4, '#a8322a').box(x - 2.52, 1.7, z, 0.06, 1.0, 4.4, '#1c2a30');
      g.box(x - 2.8, 1.12, z, 0.5, 0.08, 4.8, '#8d877b');
      k.rings.push({ ring: [[x - 2.5, z - 3.5], [x + 2.5, z - 3.5], [x + 2.5, z + 3.5], [x - 2.5, z + 3.5], [x - 2.5, z - 3.5]], h: 3, thin: false });
      const tex = banner(512, 200, '#f6f4ee', '#1f6a3a', [{ text: 'टिकट घर · TICKETS', size: 62, color: '#1f6a3a', y: 84 }, { text: 'वयस्क ₹70 · बच्चे ₹35', size: 46, color: '#7a2a1c', y: 160 }]);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.0), bannerMat(tex, NIGHT ? 0.4 : 0.04)); m.position.set(x - 2.56, 2.72, z); m.rotation.y = -Math.PI / 2; this.group.add(m);
      for (const zz of [z - 2.4, z + 2.4]) k.rail([[x - 3.3, zz], [x - 6.8, zz]], 1.0, GR, true);
    }
    for (const [x, z] of [[-216, 24], [-232, 22], [-248, 22], [-250, 36]] as P2[]) { g.cyl(x, 0, z, 0.3, 0.85, '#2a62b8', 10, 0.34).cyl(x, 0.85, z, 0.35, 0.05, '#1e4a8f', 10); k.solid.push([x, z, 0.35, 0.9]); }
    {
      const b1 = banner(512, 512, '#1f6a3a', '#f2c41c', [{ text: 'प्राणी उद्यान के नियम', size: 44, color: '#ffffff', y: 80 }, { text: 'जानवरों को न छेड़ें', size: 38, color: '#f6e27a', y: 170 }, { text: 'खाना न खिलाएँ', size: 38, color: '#f6e27a', y: 240 }, { text: 'प्लास्टिक न लाएँ', size: 38, color: '#f6e27a', y: 310 }, { text: 'Do not tease or feed', size: 34, color: '#ffffff', y: 400 }, { text: 'the animals', size: 34, color: '#ffffff', y: 450 }]);
      k.board(-234, 20.5, 0, 2.2, 2.2, 1.9, bannerMat(b1, 0.04));
      const b2 = banner(512, 256, '#f6f4ee', '#1f6a3a', [{ text: '← हिप्पो · बाघ · पक्षी', size: 46, color: '#1f6a3a', y: 100 }, { text: 'हिरण · झील →', size: 46, color: '#1f6a3a', y: 190 }]);
      k.board(-258, 28.6, 0, 2.4, 1.2, 1.7, bannerMat(b2, 0.04));
    }
    // ---- the hippos' round walled pool
    {
      const [hx, hz] = HIPPO, R = 11, ring: P2[] = Array.from({ length: 33 }, (_, i): P2 => [hx + Math.cos((i / 32) * Math.PI * 2) * R, hz + Math.sin((i / 32) * Math.PI * 2) * R]);
      mb.disc(hx, hz, R, 0.07, C('#8a7b62'), 32);
      mb.slab(ring, 0.45, 0, 1.15, C('#a7a299'));
      k.rings.push({ ring, h: 1.2, thin: true });
      k.rail(Array.from({ length: 25 }, (_, i): P2 => [hx + Math.cos((i / 24) * Math.PI * 2) * (R + 1.4), hz + Math.sin((i / 24) * Math.PI * 2) * (R + 1.4)]), 1.0, GR, false);
      this.hippo(hx - 3.2, hz + 1.0, 1, true); this.hippo(hx + 4.5, hz - 3.5, 0.72, false); this.hippo(hx + 5.5, hz + 3.2, 1, false, true);
      const tex = banner(512, 200, '#1f6a3a', '#f2c41c', [{ text: 'दरियाई घोड़ा', size: 70, color: '#ffffff', y: 90 }, { text: 'HIPPOPOTAMUS', size: 46, color: '#f6e27a', y: 160 }]);
      k.board(hx + 9.5, hz + 10.8, 0.6, 1.8, 0.75, 1.5, bannerMat(tex, 0.04));
    }
    // ---- the deer's paddock
    {
      const [x0, x1, z0, z1] = DEER, ring: P2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
      mb.polygon(ring.slice(0, 4), 0.06, C('#7f9a52'));
      mb.slab(ring, 0.35, 0, 1.0, C('#9a8f7c'));
      walkAlong(ring, 3, (x, z) => { g.cyl(x, 1.0, z, 0.04, 1.5, GR, 5); }, 0.1);
      for (const y of [1.6, 2.5]) for (let i = 0; i < 4; i++) k.rod([ring[i][0], y, ring[i][1]], [ring[i + 1][0], y, ring[i + 1][1]], GR, 0.02);
      k.rings.push({ ring, h: 2.5, thin: true });
      const spots: [number, number, boolean, boolean][] = [[-310, 58, true, true], [-300, 70, false, false], [-286, 62, true, false], [-292, 80, false, true], [-314, 78, true, false], [-280, 76, false, false]];
      for (const [x, z, alongX, stag] of spots) this.deer(x, z, alongX, stag);
      g.box(-316, 1.3, 86, 8, 0.12, 5, '#8a6238').cyl(-319.5, 0, 84, 0.08, 1.3, '#6b4a2a', 5).cyl(-312.5, 0, 84, 0.08, 1.3, '#6b4a2a', 5).cyl(-319.5, 0, 88, 0.08, 1.3, '#6b4a2a', 5).cyl(-312.5, 0, 88, 0.08, 1.3, '#6b4a2a', 5);
      const tex = banner(512, 200, '#1f6a3a', '#f2c41c', [{ text: 'चीतल', size: 80, color: '#ffffff', y: 92 }, { text: 'SPOTTED DEER', size: 46, color: '#f6e27a', y: 162 }]);
      k.board(-290, 42.4, 0, 1.8, 0.75, 1.5, bannerMat(tex, 0.04));
    }
    // ---- the big cat's house: a white den, bars before it, a net over
    {
      const [x, z] = CAT, W = 18, D = 12, H = 4.2, x0 = x - W / 2, x1 = x + W / 2, zf = z - D / 2 + 0, zb = z + D / 2;
      mb.polygon([[x0, zf], [x1, zf], [x1, zb], [x0, zb]], 0.07, C('#b8a988'));
      g.box(x, H / 2, zb, W, H, 0.4, '#e4e0d6').box(x - 4, 1.2, zb - 1.6, 5, 2.4, 3, '#d9d4c8').box(x - 4, 1.0, zb - 3.12, 1.4, 1.6, 0.06, '#1b1d1f');
      const ring: P2[] = [[x0, zb], [x0, zf], [x1, zf], [x1, zb]];
      walkAlong(ring, 0.22, (px, pz) => { g.cyl(px, 0, pz, 0.018, H, GR, 3); }, 0.1);
      walkAlong(ring, 3, (px, pz) => { g.cyl(px, 0, pz, 0.06, H, GR, 5); }, 0.1);
      for (const y of [0.1, H / 2, H]) for (let i = 0; i < 3; i++) k.rod([ring[i][0], y, ring[i][1]], [ring[i + 1][0], y, ring[i + 1][1]], GR, 0.03);
      for (let u = x0; u <= x1 + 0.1; u += 1.5) k.rod([u, H, zf], [u, H, zb], GR, 0.012);
      for (let v = zf; v <= zb + 0.1; v += 1.5) k.rod([x0, H, v], [x1, H, v], GR, 0.012);
      k.rings.push({ ring: [...ring, ring[0]], h: H, thin: true });
      k.rail([[x0 - 1.5, zf - 1.6], [x1 + 1.5, zf - 1.6]], 1.0, GR, true);
      g.cyl(x + 4, 0, z + 1, 0.3, 1.9, '#6b4a2a', 7, 0.2).rod(new THREE.Vector3(x + 4, 1.5, z + 1), new THREE.Vector3(x + 5.6, 2.5, z + 0.4), 0.09, '#6b4a2a', 5).rod(new THREE.Vector3(x + 4, 1.2, z + 1), new THREE.Vector3(x + 2.9, 2.2, z + 1.7), 0.08, '#6b4a2a', 5);
      this.tiger(x - 0.5, z - 2.2);
      const tex = banner(512, 200, '#1f6a3a', '#f2c41c', [{ text: 'बाघ', size: 84, color: '#ffffff', y: 94 }, { text: 'BENGAL TIGER', size: 46, color: '#f6e27a', y: 164 }]);
      k.board(x1 + 0.6, zf - 2.6, 0, 1.8, 0.75, 1.5, bannerMat(tex, 0.04));
    }
    // ---- the birds' round cage
    {
      const [x, z] = BIRDS, R = 6, H = 4.6;
      mb.disc(x, z, R, 0.07, C('#a59a80'), 20);
      const ring: P2[] = Array.from({ length: 21 }, (_, i): P2 => [x + Math.cos((i / 20) * Math.PI * 2) * R, z + Math.sin((i / 20) * Math.PI * 2) * R]);
      mb.slab(ring, 0.25, 0, 0.5, C('#a7a299'));
      walkAlong(ring, 0.3, (px, pz) => { g.cyl(px, 0.5, pz, 0.014, H - 0.5, GR, 3); }, 0.1);
      for (let i = 0; i < 20; i++) { const [a, b] = [ring[i], ring[i + 1]]; k.rod([a[0], H, a[1]], [b[0], H, b[1]], GR, 0.03); k.rod([a[0], 2.5, a[1]], [b[0], 2.5, b[1]], GR, 0.02); if (i % 2 === 0) k.rod([a[0], H, a[1]], [x, H + 2.2, z], GR, 0.02); }
      g.cyl(x, H + 2.2, z, 0.12, 0.5, GR, 6);
      k.rings.push({ ring, h: H, thin: true });
      g.cyl(x, 0, z, 0.16, 3.2, '#6b4a2a', 6, 0.1);
      for (let i = 0; i < 5; i++) { const a = i * 1.26, y = 1.5 + (i % 3) * 0.7, bx = x + Math.cos(a) * 2.2, bz = z + Math.sin(a) * 2.2; g.rod(new THREE.Vector3(x, y, z), new THREE.Vector3(bx, y + 0.2, bz), 0.04, '#6b4a2a', 4); g.sphere(bx, y + 0.36, bz, 0.13, ['#2f9a4e', '#d9432f', '#2a62b8', '#f2c41c', '#2f9a4e'][i], 1, 1.2, 1).sphere(bx, y + 0.56, bz, 0.08, ['#d9432f', '#f2c41c', '#f2c41c', '#2f9a4e', '#d9432f'][i]); }
      const tex = banner(512, 200, '#1f6a3a', '#f2c41c', [{ text: 'पक्षी विहार', size: 76, color: '#ffffff', y: 92 }, { text: 'AVIARY', size: 46, color: '#f6e27a', y: 162 }]);
      k.board(x + 7.6, z + 4.5, 1.2, 1.8, 0.75, 1.5, bannerMat(tex, 0.04));
    }
    // ---- the lake's rail at the walk's end, a deck to look from; the other sides' wall
    mb.polygon([[-331, 25], [-323, 25], [-323, 41], [-331, 41]], 0.075, C('#b9b3a6'));
    k.rail([[-330, -80], [-330, 95]], 1.1, GR, true);
    k.bench(-326, 29, Math.PI); k.bench(-326, 37, Math.PI);
    k.wall([[-210, -80], [-330, -80]], '#dfe3d6');
    k.wall([[-330, 95], [-165, 95]], '#dfe3d6');
    k.finish();
  }

  /** the painted wall: sky, hills, a sun, a few beasts in flat colour */
  private mural(): THREE.CanvasTexture {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 256;
    const x = c.getContext('2d')!;
    x.fillStyle = '#7fc4e8'; x.fillRect(0, 0, 2048, 256);
    x.fillStyle = '#f6d13a'; x.beginPath(); x.arc(240, 70, 42, 0, 7); x.fill();
    for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#3f9a4e' : '#2f7d43'; x.beginPath(); x.ellipse(i * 260 + 90, 250, 220, 90 + (i % 3) * 22, 0, 0, 7); x.fill(); }
    const beast = (bx: number, col: string, big: number): void => {
      x.fillStyle = col; x.beginPath(); x.ellipse(bx, 190, 46 * big, 26 * big, 0, 0, 7); x.fill(); x.beginPath(); x.arc(bx + 50 * big, 168, 18 * big, 0, 7); x.fill();
      for (const l of [-28, -10, 14, 30]) x.fillRect(bx + l * big, 200, 9 * big, 40 * big);
    };
    beast(420, '#e8862a', 1); beast(800, '#8a8f94', 1.5); beast(1210, '#c79a5c', 0.9); beast(1560, '#f2c41c', 1.1); beast(1880, '#6b4a2a', 1);
    for (let i = 0; i < 7; i++) { x.strokeStyle = '#ffffff'; x.lineWidth = 5; x.beginPath(); const bx = 560 + i * 210, by = 50 + (i % 3) * 22; x.moveTo(bx - 22, by); x.quadraticCurveTo(bx - 10, by - 16, bx, by); x.quadraticCurveTo(bx + 10, by - 16, bx + 22, by); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  /** a yellow bench with blue ends */
  private bench(x: number, z: number): void {
    const g = this.k.geo;
    for (const u of [-0.8, 0.8]) g.box(x + u, 0.26, z, 0.08, 0.52, 0.5, '#2a62b8');
    g.box(x, 0.5, z, 1.8, 0.06, 0.5, '#f2c41c').box(x, 0.84, z + 0.24, 1.8, 0.3, 0.05, '#f2c41c');
    this.k.solid.push([x, z, 0.6, 0.9]);
  }

  /** a hippo, along x: standing, lying low in the water, or small */
  private hippo(x: number, z: number, s: number, wet: boolean, alongZ = false): void {
    const g = this.k.geo, col = '#6f6468', y = wet ? 0.25 : 0.95 * s, [lx, lz] = alongZ ? [0, 1] : [1, 0];
    g.sphere(x, y, z, 1, col, (alongZ ? 0.75 : 1.5) * s, 0.8 * s, (alongZ ? 1.5 : 0.75) * s);
    g.sphere(x + lx * 1.6 * s, y + 0.1 * s, z + lz * 1.6 * s, 1, '#7a6c70', (alongZ ? 0.5 : 0.75) * s, 0.5 * s, (alongZ ? 0.75 : 0.5) * s);
    g.sphere(x + lx * 2.15 * s, y - 0.02 * s, z + lz * 2.15 * s, 1, '#8a7376', (alongZ ? 0.46 : 0.4) * s, 0.36 * s, (alongZ ? 0.4 : 0.46) * s);
    for (const e of [-1, 1]) g.sphere(x + lx * 1.3 * s + lz * e * 0.3 * s, y + 0.58 * s, z + lz * 1.3 * s + lx * e * 0.3 * s, 0.1 * s, '#5a5054');
    if (!wet) for (const a of [-0.85, 0.85]) for (const b of [-0.42, 0.42]) g.cyl(x + lx * a * s + lz * b * s, 0, z + lz * a * s + lx * b * s, 0.22 * s, 0.5 * s, '#62585c', 7);
    this.k.solid.push([x, z, 1.4 * s, 1.5]);
  }

  /** a spotted deer; a stag carries antlers */
  private deer(x: number, z: number, alongX: boolean, stag: boolean): void {
    const g = this.k.geo, col = '#b98850', [lx, lz] = alongX ? [1, 0] : [0, 1];
    g.sphere(x, 0.95, z, 1, col, alongX ? 0.62 : 0.24, 0.27, alongX ? 0.24 : 0.62);
    for (const a of [-0.42, 0.42]) for (const b of [-0.12, 0.12]) g.cyl(x + lx * a + lz * b, 0, z + lz * a + lx * b, 0.035, 0.8, '#a67844', 4);
    g.rod(new THREE.Vector3(x + lx * 0.5, 1.05, z + lz * 0.5), new THREE.Vector3(x + lx * 0.72, 1.5, z + lz * 0.72), 0.08, col, 5);
    g.sphere(x + lx * 0.8, 1.56, z + lz * 0.8, 1, col, alongX ? 0.17 : 0.09, 0.1, alongX ? 0.09 : 0.17);
    g.sphere(x - lx * 0.62, 1.02, z - lz * 0.62, 0.07, '#f1ead8');
    for (let i = 0; i < 6; i++) g.sphere(x + lx * (-0.4 + i * 0.16) + lz * (i % 2 ? 0.2 : -0.2), 1.08 + (i % 3) * 0.04, z + lz * (-0.4 + i * 0.16) + lx * (i % 2 ? 0.2 : -0.2), 0.035, '#f1ead8');
    if (stag) for (const e of [-1, 1]) {
      const b = new THREE.Vector3(x + lx * 0.74 + lz * e * 0.05, 1.64, z + lz * 0.74 + lx * e * 0.05), t = new THREE.Vector3(x + lx * 0.62 + lz * e * 0.26, 2.15, z + lz * 0.62 + lx * e * 0.26);
      g.rod(b, t, 0.018, '#d9cdb0', 4).rod(b.clone().lerp(t, 0.5), new THREE.Vector3(t.x + lx * 0.2, 1.95, t.z + lz * 0.2), 0.014, '#d9cdb0', 4);
    }
    this.k.solid.push([x, z, 0.45, 1.5]);
  }

  /** the tiger, lying along x with its head up */
  private tiger(x: number, z: number): void {
    const g = this.k.geo, col = '#e08a2c';
    g.sphere(x, 0.42, z, 1, col, 1.05, 0.36, 0.42).sphere(x + 1.1, 0.72, z, 1, col, 0.3, 0.28, 0.27).sphere(x + 1.34, 0.66, z, 1, '#f1ead8', 0.14, 0.12, 0.16);
    for (const e of [-1, 1]) g.sphere(x + 1.05, 0.98, z + e * 0.17, 0.07, '#1b1d1f').box(x + 1.3, 0.12, z + e * 0.22, 0.7, 0.16, 0.16, col);
    for (let i = 0; i < 7; i++) g.box(x - 0.75 + i * 0.25, 0.5, z, 0.05, 0.56, 0.86, '#1b1d1f');
    g.rod(new THREE.Vector3(x - 1.0, 0.36, z), new THREE.Vector3(x - 1.7, 0.18, z + 0.5), 0.05, col, 5);
    this.k.solid.push([x, z, 0.9, 0.9]);
  }
}
