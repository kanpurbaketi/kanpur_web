import * as THREE from 'three';
import { Geo, banner, bannerMat, litMat, rnd } from './geo';
import { gltfLoader } from './gltf';
import { halos, onNightLevel, type LightSource } from './night';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Palika Stadium (stage 2, part 3: plans/13-stage2-part3.md), up BS Park Lane from Brijendra Swaroop Park's gate (left
 coming out of it), where the lane meets the road under the metro's curve. The map has no stadium (OpenStreetMap has
 nothing tagged there); it is laid out from the user's street photos and the map's footprints:
   the ground      the walled sand ground along the lane (the photos' left going up it): a quadrilateral between the
                   lane, the road to the north and the old blocks to the west. Inside, a dusty grass oval (36 m), its
                   rope, a centre square of three pitches, two sight screens
   the wall        along the lane a low wall painted with murals (sky, hills, trees, slogans) under black railings; along
                   the road to the north a beige wall and railings; plain plaster at the back
   Gate 1          in the lane wall near the junction, under the viaduct: two leaves of grey bars with yellow V struts
                   between stone-clad planters, the "GATE 1" board, a made-up sunburst sign (the story knocks the leaves
                   down: `gate`)
   the stand       the pavilion on the ground's west side, facing the gate: ten concrete terraces (0.42 m rises, walkable)
                   with seats, a parapet along the front with gaps to walk in, a roof on columns
   the floodlights four lattice masts round the oval, their heads lit at night (four lights for the city's LightPool)
   inside the gate a row of parked motorcycles along the wall, a green diesel generator, the guard's table and chair
   the hall        the indoor hall across the road (the map's 3,100 m2 footprint, 12.8 m): grey concrete below with the gold
                   "कानपुर नगर निगम" board, steel cladding above crossed by yellow V struts, a balcony, a white arc over
                   its front
 The map's own small buildings inside the ground, and the hall's footprint, are taken out of the city's build
 (PalikaStadium.dress, before the city is built). World coordinates throughout (x east, z south).
*/

/** the ground's wall: along the lane (a to b), along the north road (b to c), the back (c to d to a) */
const A: P2 = [215.9, -330.5], B: P2 = [342.0, -436.6], C: P2 = [277.1, -519.1], D: P2 = [225.0, -448.0];
export const STADIUM_RING: P2[] = [A, B, C, D];
/** the hall's footprint in the map (its corners: front, the edge toward the junction, picked below) */
const HALL_AT: P2 = [356, -503];
/** the oval's middle and its radius (the rope a little inside) */
const OVAL: P2 = [284, -442], OVAL_R = 36;
/** Gate 1: metres from b along the lane wall, its width */
const GATE_S = 20, GATE_W = 7.2;
/** the stand: its length along the back wall (c to d), metres in from that wall to its back, its rows */
const STAND_L = 54, STAND_IN = 3, ROWS = 10, ROW_D = 0.9, ROW_H = 0.42;

type Wall = { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean };

const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: P2) => Math.hypot(a[0], a[1]);
const unit = (a: P2): P2 => { const l = len(a); return [a[0] / l, a[1] / l]; };
const lerp = (a: P2, b: P2, k: number): P2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** the plane's y-turn so that its +x runs along (dx, dz) (its normal then (dz, -dx)... turned: see `face`) */
const yaw = (dx: number, dz: number) => Math.atan2(-dz, dx);

let hallPts: P2[] | null = null;

export interface StadiumGate {
  /** the gate's middle (ground), the way in (unit, into the ground), across it (unit, along the wall) */
  mid: THREE.Vector3; inward: THREE.Vector3; along: THREE.Vector3;
  /** the two leaves (each turns about its own hinge post: its parent's origin), for the story to knock down */
  leaves: THREE.Object3D[];
  /** the leaves' walls in the collision world (taken out when they are down) */
  rings: P2[][];
}

export class PalikaStadium {
  readonly group = new THREE.Group();
  readonly walls: Wall[] = [];
  readonly floors: ((x: number, z: number) => number | null)[] = [];
  /** the floodlights, for the city's LightPool (their intensity follows the night like the street lamps) */
  readonly lightSources: LightSource[] = [];
  readonly gate: StadiumGate;
  /** places to fight from: low things that stop a bullet (the parked bikes, the generator, the screens, the parapet) */
  readonly cover: P2[] = [];
  /** the oval's middle (world, ground) */
  readonly middle = new THREE.Vector3(OVAL[0], 0, OVAL[1]);
  private solid = new Geo();
  private glowMats: THREE.MeshStandardMaterial[] = [];
  /** the stand's frame: its back middle (ground), along it (c to d), into the ground */
  private sOrigin: P2; private sAlong: P2; private sIn: P2;

  /** take the map's buildings inside the ground out of the city's build, and the hall (drawn here) */
  static dress(map: MapData): void {
    const hall = map.buildings.find((b) => pointInPoly(HALL_AT[0], HALL_AT[1], b.pts));
    if (hall) hallPts = hall.pts.map((p) => [p[0], p[1]] as P2);
    map.buildings = map.buildings.filter((b) => {
      if (b === hall) return false;
      const cx = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, cz = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
      return !pointInPoly(cx, cz, STADIUM_RING);
    });
  }

  /** inside the ground's wall, or the hall (no city trees there) */
  static ground(): (x: number, z: number) => boolean {
    return (x, z) => pointInPoly(x, z, STADIUM_RING) || (!!hallPts && pointInPoly(x, z, hallPts));
  }

  constructor() {
    // the stand's frame: d to c, its back STAND_IN in from the wall
    const dc = unit(sub(C, D));
    let n: P2 = [-dc[1], dc[0]];
    const mid = lerp(D, C, 0.5);
    if ((OVAL[0] - mid[0]) * n[0] + (OVAL[1] - mid[1]) * n[1] < 0) n = [-n[0], -n[1]];
    this.sAlong = dc; this.sIn = n;
    this.sOrigin = [mid[0] + n[0] * STAND_IN, mid[1] + n[1] * STAND_IN];

    this.ground();
    this.wallRun(A, B, 'murals');
    this.wallRun(B, C, 'railings');
    this.wallRun(C, D, 'plain');
    this.wallRun(D, A, 'plain');
    this.gate = this.buildGate();
    this.stand();
    this.floodlights();
    this.insideGate();
    if (hallPts) this.hall(hallPts);

    const m = new THREE.Mesh(this.solid.build(), litMat({ roughness: 0.85, metalness: 0.1 }));
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    onNightLevel((k) => { for (const g of this.glowMats) g.emissiveIntensity = 0.15 + 2.2 * k; });
  }

  /** a point of the stand: `s` metres along it from its middle (+ toward c), `row` 0 the front .. ROWS-1 the top (on its step) */
  standAt(s: number, row: number): THREE.Vector3 {
    const t = (ROWS - 0.5 - row) * ROW_D;
    const [ox, oz] = this.sOrigin, [ax, az] = this.sAlong, [nx, nz] = this.sIn;
    return new THREE.Vector3(ox + ax * s + nx * t, (row + 1) * ROW_H, oz + az * s + nz * t);
  }
  /** the way the stand faces (its heading: the facing that looks into the ground) */
  get standFacing(): number { return Math.atan2(-this.sIn[0], -this.sIn[1]); }
  /** in front of the stand, on the ground, `out` metres out from its front */
  standFront(s: number, out: number): THREE.Vector3 {
    const [ox, oz] = this.sOrigin, [ax, az] = this.sAlong, [nx, nz] = this.sIn, t = ROWS * ROW_D + out;
    return new THREE.Vector3(ox + ax * s + nx * t, 0, oz + az * s + nz * t);
  }

  // ---------------- the ground

  private ground(): void {
    // the bare earth of the compound (dusty), the oval's grass in rings of colour, the square, the rope
    const shape = new THREE.Shape(STADIUM_RING.map(([x, z]) => new THREE.Vector2(x, -z)));
    this.solid.add(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, 0.03, 0), '#a88f6c');
    const seg = 72;
    for (let i = 0; i < seg; i++) {
      for (let r = 0; r < 4; r++) {
        const r0 = (OVAL_R + 3) * r / 4, r1 = (OVAL_R + 3) * (r + 1) / 4, a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
        const g = new THREE.BufferGeometry();
        const p = (rr: number, a: number) => [OVAL[0] + Math.cos(a) * rr, 0.05, OVAL[1] + Math.sin(a) * rr];
        g.setAttribute('position', new THREE.Float32BufferAttribute([...p(r0, a0), ...p(r1, a1), ...p(r1, a0), ...p(r0, a0), ...p(r0, a1), ...p(r1, a1)], 3));
        g.computeVertexNormals();
        const k = rnd(i * 7.1 + r * 13.3);
        const col = new THREE.Color('#5f7a3a').lerp(new THREE.Color('#8b8a52'), 0.25 + 0.5 * k * (r / 4 + 0.3));
        this.solid.add(g, col);
      }
    }
    // the centre square: three pitches along the stand's line, the middle one marked
    const [ax, az] = unit(sub(C, D)), ry = yaw(ax, az);
    for (const off of [-3.2, 0, 3.2]) {
      const cx = OVAL[0] - az * off, cz = OVAL[1] + ax * off;
      this.solid.box(cx, 0.07, cz, 20.1, 0.04, 3.0, off === 0 ? '#c9b48a' : '#b9a57c', ry);
    }
    for (const e of [-8.8, 8.8]) this.solid.box(OVAL[0] + ax * e, 0.1, OVAL[1] + az * e, 0.08, 0.02, 3.6, '#f2efe6', ry);
    // stumps at both ends
    for (const e of [-10.06, 10.06]) for (const w of [-0.11, 0, 0.11]) this.solid.cyl(OVAL[0] + ax * e - az * w, 0, OVAL[1] + az * e + ax * w, 0.018, 0.71, '#e9dcc0', 5);
    // the rope: a thin white ring
    for (let i = 0; i < 120; i++) {
      const a0 = i / 120 * Math.PI * 2, a1 = (i + 1) / 120 * Math.PI * 2;
      this.solid.rod(new THREE.Vector3(OVAL[0] + Math.cos(a0) * OVAL_R, 0.09, OVAL[1] + Math.sin(a0) * OVAL_R),
        new THREE.Vector3(OVAL[0] + Math.cos(a1) * OVAL_R, 0.09, OVAL[1] + Math.sin(a1) * OVAL_R), 0.05, '#f4f1ea', 4);
    }
    // sight screens at both ends of the pitches' line, beyond the rope: white boards on frames (cover)
    for (const e of [-1, 1]) {
      const r = OVAL_R + 3.5, x = OVAL[0] + ax * e * r, z = OVAL[1] + az * e * r;
      if (!pointInPoly(x, z, STADIUM_RING)) continue;
      this.solid.box(x, 2.2, z, 9, 3.6, 0.25, '#eeeeea', yaw(-az, ax));
      for (const w of [-4, 0, 4]) this.solid.box(x - az * w + ax * e * 0.6, 1.1, z + ax * w + az * e * 0.6, 0.12, 2.2, 1.2, '#4a4d50', yaw(-az, ax));
      this.walls.push({ ring: this.rect(x, z, 9, 0.5, -az, ax), h: 4, base: 0, camH: 0, thin: false, bullet: true });
      for (const w of [-3, 3]) this.cover.push([x - az * w - ax * e * 1.2, z + ax * w - az * e * 1.2]);
    }
  }

  // ---------------- the walls

  /** a ring of four corners: a box `w` along (dx, dz) and `d` across it, about (x, z) */
  private rect(x: number, z: number, w: number, d: number, dx: number, dz: number): P2[] {
    const l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, nx = -uz, nz = ux;
    return [[x - ux * w / 2 - nx * d / 2, z - uz * w / 2 - nz * d / 2], [x + ux * w / 2 - nx * d / 2, z + uz * w / 2 - nz * d / 2],
      [x + ux * w / 2 + nx * d / 2, z + uz * w / 2 + nz * d / 2], [x - ux * w / 2 + nx * d / 2, z - uz * w / 2 + nz * d / 2]];
  }

  private wallRun(a: P2, b: P2, kind: 'murals' | 'railings' | 'plain'): void {
    const d = sub(b, a), L = len(d), [ux, uz] = unit(d);
    // the gate's gap, in the lane wall
    const gaps: [number, number][] = [];
    if (a === A) { const g0 = L - GATE_S - GATE_W / 2 - 1.2, g1 = L - GATE_S + GATE_W / 2 + 1.2; gaps.push([g0, g1]); }
    const pieces: [number, number][] = [];
    let s0 = 0;
    for (const [g0, g1] of gaps) { pieces.push([s0, g0]); s0 = g1; }
    pieces.push([s0, L]);
    const ry = yaw(ux, uz);
    for (const [p0, p1] of pieces) {
      const pl = p1 - p0, cx = a[0] + ux * (p0 + pl / 2), cz = a[1] + uz * (p0 + pl / 2);
      const low = kind === 'plain' ? 2.6 : kind === 'murals' ? 1.6 : 1.3;
      this.solid.box(cx, low / 2, cz, pl, low, 0.3, kind === 'railings' ? '#d8c9a3' : '#e4dccb', ry);
      this.solid.box(cx, low + 0.05, cz, pl, 0.1, 0.36, '#9b9184', ry);
      if (kind === 'murals') this.mural(cx, cz, pl, ry, ux, uz);
      if (kind !== 'plain') {
        // black railings over the wall: bars every 0.14 m (merged: a few long boxes), top rail, spikes
        const top = low + 1.2;
        this.solid.box(cx, low + 0.25, cz, pl, 0.05, 0.05, '#1b1c1e', ry).box(cx, top, cz, pl, 0.05, 0.05, '#1b1c1e', ry);
        for (let s = p0 + 0.07; s < p1; s += 0.14) {
          const x = a[0] + ux * s, z = a[1] + uz * s;
          this.solid.box(x, low + 0.6, z, 0.025, 1.2, 0.025, '#1b1c1e', ry);
        }
        for (let s = p0 + 2.5; s < p1; s += 3) {
          const x = a[0] + ux * s, z = a[1] + uz * s;
          this.solid.box(x, low + 0.65, z, 0.08, 1.3, 0.08, '#1b1c1e', ry);
        }
      }
      const h = kind === 'plain' ? 2.6 : low + 1.2;
      this.walls.push({ ring: this.rect(cx, cz, pl, 0.4, ux, uz), h, base: 0, camH: kind === 'plain' ? h : low, thin: false, bullet: true });
    }
  }

  private muralTex: THREE.CanvasTexture | null = null;
  /** the lane wall's paintings: sky and hills, trees, flowers, a slogan panel now and then (made up) */
  private mural(cx: number, cz: number, L: number, ry: number, ux: number, uz: number): void {
    if (!this.muralTex) {
      const c = document.createElement('canvas'); c.width = 2048; c.height = 160;
      const g = c.getContext('2d')!;
      const sky = g.createLinearGradient(0, 0, 0, 160); sky.addColorStop(0, '#5fa8d8'); sky.addColorStop(1, '#bfe2f2');
      g.fillStyle = sky; g.fillRect(0, 0, 2048, 160);
      g.fillStyle = '#6aa84f';
      for (let x = 0; x < 2048; x += 4) { const h = 50 + 22 * Math.sin(x * 0.006) + 12 * Math.sin(x * 0.021); g.fillRect(x, 160 - h, 4, h); }
      for (let i = 0; i < 14; i++) {
        const x = 70 + i * 145 + rnd(i) * 40;
        g.fillStyle = '#6b4a2b'; g.fillRect(x - 5, 70, 10, 70);
        g.fillStyle = ['#2f7d32', '#3f8f3a', '#2b6e2e'][i % 3];
        g.beginPath(); g.arc(x, 60, 34, 0, Math.PI * 2); g.arc(x - 22, 78, 24, 0, Math.PI * 2); g.arc(x + 22, 78, 24, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 120; i++) { g.fillStyle = ['#e63946', '#ffd166', '#f8f9fa', '#ef476f'][i % 4]; g.beginPath(); g.arc(rnd(i * 3.3) * 2048, 140 + rnd(i * 1.7) * 16, 3.5, 0, Math.PI * 2); g.fill(); }
      const face = "'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',Arial,sans-serif";
      for (const [x, text] of [[520, 'स्वच्छ कानपुर, सुंदर कानपुर'], [1500, 'खेलो कानपुर, बढ़ो कानपुर']] as [number, string][]) {
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(x - 230, 30, 460, 70);
        g.font = `bold 44px ${face}`; g.fillStyle = '#c0392b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, 66);
      }
      this.muralTex = new THREE.CanvasTexture(c);
      this.muralTex.colorSpace = THREE.SRGBColorSpace;
      this.muralTex.wrapS = THREE.RepeatWrapping;
      this.muralTex.anisotropy = 8;
    }
    // both faces: the lane's side shows the painting
    for (const side of [-1, 1]) {
      const t = this.muralTex.clone(); t.needsUpdate = true; t.repeat.set(L / 20, 1);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
      p.position.set(cx - uz * 0.16 * side, 0.82, cz + ux * 0.16 * side);
      p.rotation.y = ry + (side > 0 ? 0 : Math.PI);
      p.receiveShadow = true;
      this.group.add(p);
    }
  }

  // ---------------- Gate 1

  private buildGate(): StadiumGate {
    const d = sub(A, B), [ux, uz] = unit(d);
    const mid: P2 = [B[0] + ux * GATE_S, B[1] + uz * GATE_S];
    let nx = -uz, nz = ux;                                    // into the ground
    if ((OVAL[0] - mid[0]) * nx + (OVAL[1] - mid[1]) * nz < 0) { nx = -nx; nz = -nz; }
    const ry = yaw(ux, uz);
    // the posts, the planters either side (curved stone: stacked boxes), the board, the sunburst sign
    for (const e of [-1, 1]) {
      const px = mid[0] + ux * e * GATE_W / 2, pz = mid[1] + uz * e * GATE_W / 2;
      this.solid.box(px, 1.4, pz, 0.35, 2.8, 0.35, '#5d6166', ry);
      this.solid.box(px, 2.9, pz, 0.45, 0.2, 0.45, '#e0a526', ry);
      for (let k = 0; k < 5; k++) {
        const s = 1.0 + k * 0.7, bx = mid[0] + ux * e * (GATE_W / 2 + s) - nx * (1.2 + k * 0.35), bz = mid[1] + uz * e * (GATE_W / 2 + s) - nz * (1.2 + k * 0.35);
        this.solid.box(bx, 0.35, bz, 0.8, 0.7, 1.0, k % 2 ? '#8d8478' : '#9c9286', ry + e * 0.35);
        for (let j = 0; j < 3; j++) this.solid.sphere(bx + (rnd(k + j * 3 + e) - 0.5) * 0.6, 0.9 + rnd(j + k) * 0.3, bz + (rnd(j * 7 + k) - 0.5) * 0.6, 0.3, '#3f7a35');
      }
    }
    const board = banner(256, 160, '#5b2e1f', '#d8c8a8', [{ text: 'GATE', size: 44, color: '#f2efe8', y: 52 }, { text: '1', size: 70, color: '#f2efe8', y: 112 }]);
    const bp = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), bannerMat(board, 0.3));
    const bx = mid[0] + ux * (GATE_W / 2 + 0.6), bz = mid[1] + uz * (GATE_W / 2 + 0.6);
    bp.position.set(bx - nx * 0.3, 2.6, bz - nz * 0.3); bp.rotation.y = Math.atan2(-nx, -nz);
    this.solid.box(bx, 1.3, bz, 0.1, 2.6, 0.1, '#3d3f42', ry);
    this.group.add(bp);
    const sun = banner(512, 512, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', []);
    {
      const g = (sun.image as HTMLCanvasElement).getContext('2d')!;
      g.clearRect(0, 0, 512, 512);
      g.fillStyle = '#e9762b'; for (let i = 0; i < 16; i++) { g.save(); g.translate(256, 256); g.rotate(i * Math.PI / 8); g.fillRect(-26, -250, 52, 90); g.restore(); }
      g.fillStyle = '#fbf6ee'; g.beginPath(); g.arc(256, 256, 170, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#d9472b'; g.beginPath(); g.arc(256, 300, 90, Math.PI, 0); g.fill();
      g.fillStyle = '#f2c230'; g.fillRect(70, 360, 372, 70);
      g.font = "bold 46px 'Noto Sans Devanagari','Kohinoor Devanagari',Arial"; g.fillStyle = '#7a2a12'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('पालिका स्टेडियम', 256, 396);
      sun.needsUpdate = true;
    }
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshStandardMaterial({ map: sun, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.7 }));
    const sx = mid[0] - ux * (GATE_W / 2 + 4.6) - nx * 2.4, sz = mid[1] - uz * (GATE_W / 2 + 4.6) - nz * 2.4;
    sp.position.set(sx, 1.9, sz); sp.rotation.y = Math.atan2(-nx, -nz) + 0.3;
    this.group.add(sp);
    // the two leaves: grey bars in a frame, a mesh panel low down, yellow V struts; each hinged on its post
    const leaves: THREE.Object3D[] = [], rings: P2[][] = [];
    const leafW = GATE_W / 2 - 0.1;
    for (const e of [-1, 1]) {
      const g = new Geo();
      const span = -e;                                         // from the hinge toward the middle
      const x0 = 0.1 * span, H = 2.5;
      const cx = span * leafW / 2;
      g.box(cx, 0.08, 0, leafW, 0.08, 0.06, '#6f7378').box(cx, H, 0, leafW, 0.07, 0.06, '#6f7378').box(cx, 0.55, 0, leafW, 0.05, 0.05, '#6f7378');
      g.box(x0, H / 2, 0, 0.08, H, 0.08, '#6f7378').box(span * leafW, H / 2, 0, 0.08, H, 0.08, '#6f7378');
      for (let s = 0.15; s < leafW; s += 0.13) {
        g.box(span * s, H / 2 + 0.05, 0, 0.022, H, 0.022, '#7c8085');
        g.add(new THREE.ConeGeometry(0.03, 0.12, 4), '#7c8085', new THREE.Matrix4().makeTranslation(span * s, H + 0.12, 0));
      }
      g.box(cx, 0.32, 0, leafW, 0.45, 0.01, '#8d9196');
      // the V: two struts from the bottom corners to the top middle (yellow)
      const top = new THREE.Vector3(span * leafW / 2, H - 0.1, 0.04);
      g.rod(new THREE.Vector3(span * 0.15, 0.15, 0.04), top, 0.05, '#e3a92b', 6).rod(new THREE.Vector3(span * (leafW - 0.1), 0.15, 0.04), top, 0.05, '#e3a92b', 6);
      const mesh = new THREE.Mesh(g.build(), litMat({ roughness: 0.55, metalness: 0.5 }));
      mesh.castShadow = true;
      const hinge = new THREE.Group();
      hinge.position.set(mid[0] + ux * e * GATE_W / 2, 0, mid[1] + uz * e * GATE_W / 2);
      hinge.rotation.y = ry;
      hinge.add(mesh);
      this.group.add(hinge);
      leaves.push(hinge);
      const lcx = mid[0] + ux * e * (GATE_W / 4), lcz = mid[1] + uz * e * (GATE_W / 4);
      const ring = this.rect(lcx, lcz, GATE_W / 2, 0.3, ux, uz);
      this.walls.push({ ring, h: 2.6, base: 0, camH: 0, thin: true });
      rings.push(ring);
    }
    return {
      mid: new THREE.Vector3(mid[0], 0, mid[1]), inward: new THREE.Vector3(nx, 0, nz), along: new THREE.Vector3(ux, 0, uz), leaves, rings,
    };
  }

  // ---------------- the stand

  private stand(): void {
    const [ox, oz] = this.sOrigin, [ax, az] = this.sAlong, [nx, nz] = this.sIn;
    const ry = yaw(ax, az);
    const P = (s: number, t: number): P2 => [ox + ax * s + nx * t, oz + az * s + nz * t];
    const depth = ROWS * ROW_D;
    // the terraces: each a solid step from the ground up to its top, a row of seats on it (blue and orange in blocks)
    for (let r = 0; r < ROWS; r++) {
      const h = (r + 1) * ROW_H, t = depth - (r + 0.5) * ROW_D;
      const [cx, cz] = P(0, t);
      this.solid.box(cx, h / 2, cz, STAND_L, h, ROW_D, '#b8b2a6', ry);
      this.solid.box(cx, h + 0.01, cz, STAND_L, 0.02, ROW_D, '#cfc9bd', ry);
      for (let s = -STAND_L / 2 + 0.6; s < STAND_L / 2 - 0.4; s += 0.55) {
        if (Math.abs(((s + STAND_L / 2) % 9) - 4.5) > 3.9) continue;           // the aisles
        const [sx, sz] = P(s, t - 0.15);
        const blue = Math.floor((s + STAND_L / 2) / 9) % 2 === 0;
        this.solid.box(sx, h + 0.22, sz, 0.42, 0.06, 0.38, blue ? '#2f5d9e' : '#d9782d', ry);
        const [bx, bz] = P(s, t - 0.36);
        this.solid.box(bx, h + 0.42, bz, 0.42, 0.36, 0.05, blue ? '#2a5390' : '#c96d28', ry);
      }
    }
    // the back wall and the ends, up to the roof's line
    const [bx, bz] = P(0, -0.2);
    this.solid.box(bx, 3.0, bz, STAND_L + 0.4, 6.0, 0.4, '#a9a397', ry);
    this.walls.push({ ring: this.rect(bx, bz, STAND_L + 0.4, 0.5, ax, az), h: 6, base: 0, camH: 6, thin: false, bullet: true });
    for (const e of [-1, 1]) {
      const [ex, ez] = P(e * (STAND_L / 2 + 0.2), depth / 2 - 0.2);
      this.solid.box(ex, 3.0, ez, 0.4, 6.0, depth + 0.4, '#a9a397', ry);
      this.walls.push({ ring: this.rect(ex, ez, 0.5, depth + 0.4, ax, az), h: 6, base: 0, camH: 6, thin: false, bullet: true });
    }
    // the parapet along the front (1 m, painted), with gaps at the aisles to walk in; cover
    for (let s = -STAND_L / 2; s < STAND_L / 2 - 0.1; s += 9) {
      const s0 = s + 1.0, s1 = Math.min(s + 9 - 1.0, STAND_L / 2);
      const [px, pz] = P((s0 + s1) / 2, depth + 0.15);
      this.solid.box(px, 0.5, pz, s1 - s0, 1.0, 0.25, '#e8e2d2', ry);
      this.solid.box(px, 0.75, pz + 0.001, s1 - s0, 0.25, 0.27, '#2f5d9e', ry);
      this.walls.push({ ring: this.rect(px, pz, s1 - s0, 0.35, ax, az), h: 1.0, base: 0, camH: 0, thin: false, bullet: true });
      const [qx, qz] = P((s0 + s1) / 2, depth + 1.0);
      this.cover.push([qx, qz]);
    }
    // the roof: columns along the back and a sloped sheet out over the top rows
    for (let s = -STAND_L / 2 + 1; s <= STAND_L / 2 - 1; s += (STAND_L - 2) / 6) {
      const [cx, cz] = P(s, 0.3);
      this.solid.box(cx, 4.5, cz, 0.35, 9.0, 0.35, '#8c8f93', ry);
      const a = new THREE.Vector3(...((): [number, number, number] => { const [x, z] = P(s, 0.3); return [x, 8.6, z]; })());
      const b = new THREE.Vector3(...((): [number, number, number] => { const [x, z] = P(s, depth * 0.75); return [x, 7.7, z]; })());
      this.solid.rod(a, b, 0.12, '#8c8f93', 6);
    }
    const [rx, rz] = P(0, depth * 0.38);
    const roof = new THREE.BoxGeometry(STAND_L + 1.2, 0.12, depth * 0.85);
    roof.rotateX(-0.11);
    this.solid.add(roof, '#c4c7cb', new THREE.Matrix4().makeRotationY(ry).setPosition(rx, 8.25, rz));
    // "PALIKA STADIUM" on the roof's front edge
    const name = banner(2048, 160, '#1f3f6e', '#e3a92b', [{ text: 'पालिका स्टेडियम  ·  PALIKA STADIUM', size: 96, color: '#ffffff', y: 84 }]);
    const np = new THREE.Mesh(new THREE.PlaneGeometry(26, 2.0), bannerMat(name, 0.5));
    const [fx, fz] = P(0, depth * 0.8 + 0.1);
    np.position.set(fx, 7.5, fz); np.rotation.y = Math.atan2(nx, nz);
    this.group.add(np);
    // the terraces underfoot
    this.floors.push((x, z) => {
      const dx = x - ox, dz = z - oz, s = dx * ax + dz * az, t = dx * nx + dz * nz;
      if (Math.abs(s) > STAND_L / 2 || t < 0 || t > depth) return null;
      const row = ROWS - 1 - Math.min(ROWS - 1, Math.floor(t / ROW_D));
      return (row + 1) * ROW_H;
    });
  }

  // ---------------- floodlights

  private floodlights(): void {
    const [ax, az] = unit(sub(C, D));
    for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      // diagonals of the oval, as far out as the ground allows
      let r = OVAL_R + 9, x = 0, z = 0;
      const dx = (ax * u - az * v) / Math.SQRT2, dz = (az * u + ax * v) / Math.SQRT2;
      for (; r > OVAL_R + 2; r -= 0.5) {
        x = OVAL[0] + dx * r; z = OVAL[1] + dz * r;
        if (pointInPoly(x, z, STADIUM_RING) && pointInPoly(x + dx * 3, z + dz * 3, STADIUM_RING) && !this.inStand(x, z, 3)) break;
      }
      const H = 26;
      // the lattice mast: four legs narrowing to the top, cross-braced
      const legs = (y: number) => 0.9 - 0.65 * (y / H);
      for (const [i, j] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
        this.solid.rod(new THREE.Vector3(x + i * legs(0), 0, z + j * legs(0)), new THREE.Vector3(x + i * legs(H), H, z + j * legs(H)), 0.07, '#9a9da1', 5);
      }
      for (let y = 1.5; y < H; y += 2.2) {
        const w = legs(y);
        for (const [p, q] of [[[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]], [[-1, 1], [1, 1]]]) {
          this.solid.rod(new THREE.Vector3(x + p[0] * w, y, z + p[1] * w), new THREE.Vector3(x + q[0] * legs(y + 2.2), y + 2.2, z + q[1] * legs(y + 2.2)), 0.035, '#9a9da1', 4);
        }
      }
      this.solid.box(x, 0.5, z, 2.4, 1.0, 2.4, '#8f8a80');
      this.walls.push({ ring: this.rect(x, z, 2.4, 2.4, 1, 0), h: 1.0, base: 0, camH: 0, thin: false, bullet: true });
      this.cover.push([x - dx * 2.0, z - dz * 2.0]);
      // the head: a frame of 4 x 3 lamps, tilted down toward the middle
      const toMid = Math.atan2(OVAL[0] - x, OVAL[1] - z);
      const head = new THREE.Group();
      head.position.set(x, H + 1.2, z); head.rotation.y = toMid;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.4, 0.25), new THREE.MeshStandardMaterial({ color: '#5a5d61', roughness: 0.6, metalness: 0.5 }));
      frame.rotation.x = 0.45; head.add(frame);
      const lampMat = new THREE.MeshStandardMaterial({ color: '#f5f2e6', emissive: new THREE.Color('#fff4d6'), emissiveIntensity: 0.15, roughness: 0.3 });
      this.glowMats.push(lampMat);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.12), lampMat);
        l.position.set(-1.65 + i * 1.1, -1.05 + j * 1.05, 0.16);
        frame.add(l);
      }
      this.group.add(head);
      this.group.add(halos([{ x, y: H + 1.2, z, color: new THREE.Color('#fff3d0'), size: 9 }], 0.9));
      // the light it throws: in toward the middle, from well up
      const lx = x + (OVAL[0] - x) * 0.25, lz = z + (OVAL[1] - z) * 0.25;
      this.lightSources.push({ x: lx, y: 18, z: lz, color: new THREE.Color('#fff1d8'), intensity: 2600, range: 80 });
    }
  }

  private inStand(x: number, z: number, margin: number): boolean {
    const dx = x - this.sOrigin[0], dz = z - this.sOrigin[1];
    const s = dx * this.sAlong[0] + dz * this.sAlong[1], t = dx * this.sIn[0] + dz * this.sIn[1];
    return Math.abs(s) < STAND_L / 2 + margin && t > -margin && t < ROWS * ROW_D + margin;
  }

  // ---------------- inside the gate: the bikes, the generator, the guard's table

  private insideGate(): void {
    const g = this.gate, ux = g.along.x, uz = g.along.z, nx = g.inward.x, nz = g.inward.z;
    const at = (s: number, t: number): P2 => [g.mid.x + ux * s + nx * t, g.mid.z + uz * s + nz * t];
    // the generator: a green box on skids, its exhaust (toward a, inside the wall)
    const [gx, gz] = at(-14, 3.2), ry = yaw(ux, uz);
    this.solid.box(gx, 0.95, gz, 3.6, 1.7, 1.5, '#2f8a5a', ry).box(gx, 0.08, gz, 3.8, 0.16, 1.6, '#3a3c3e', ry);
    for (let k = -1; k <= 1; k++) { const [vx, vz] = at(-14 + k * 1.0, 3.2 - 0.76); this.solid.box(vx, 1.1, vz, 0.7, 0.9, 0.02, '#246d47', ry); }
    const [ex, ez] = at(-15.6, 3.2); this.solid.cyl(ex, 1.8, ez, 0.08, 0.8, '#55585b', 8);
    this.walls.push({ ring: this.rect(gx, gz, 3.8, 1.6, ux, uz), h: 1.8, base: 0, camH: 0, thin: false, bullet: true });
    this.cover.push(at(-14, 5.2));
    // the guard's table and chair, by the gate on the other side
    const [tx, tz] = at(6.2, 2.0);
    this.solid.box(tx, 0.74, tz, 1.2, 0.05, 0.7, '#7a5a3a', ry);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [lx, lz] = at(6.2 + i * 0.55, 2.0 + j * 0.3); this.solid.box(lx, 0.37, lz, 0.05, 0.74, 0.05, '#5a4a3a', ry); }
    const [cx, cz] = at(7.4, 2.4); this.solid.box(cx, 0.45, cz, 0.45, 0.05, 0.45, '#2f5d9e', ry).box(cx, 0.7, cz + 0.2, 0.45, 0.5, 0.04, '#2f5d9e', ry);
    // a row of parked motorcycles along the wall, toward a (models loaded after the rest)
    const spots: { x: number; z: number; h: number; kind: string }[] = [];
    for (let k = 0; k < 11; k++) {
      const [bx, bz] = at(-19 - k * 1.05, 1.2);
      spots.push({ x: bx, z: bz, h: Math.atan2(nx, nz) + 0.35 + (rnd(k * 3.7) - 0.5) * 0.2, kind: rnd(k * 1.9) < 0.3 ? 'enfield_lod' : 'pulsar_lod' });
    }
    const [r0x, r0z] = at(-19 - 5 * 1.05, 1.2);
    this.walls.push({ ring: this.rect(r0x, r0z, 11 * 1.05, 1.8, ux, uz), h: 1.1, base: 0, camH: 0, thin: false, bullet: true });
    this.cover.push(at(-21, 3.0), at(-27, 3.0), at(-31, 3.0));
    const loader = gltfLoader();
    const models = new Map<string, Promise<THREE.Object3D>>();
    for (const s of spots) {
      if (!models.has(s.kind)) models.set(s.kind, loader.loadAsync(`models/${s.kind}.glb`).then((x) => x.scene));
      void models.get(s.kind)!.then((m) => {
        const b = m.clone(true);
        b.position.set(s.x, 0, s.z);
        b.rotation.y = s.h;
        b.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
        this.group.add(b);
      }).catch(() => {});
    }
  }

  // ---------------- the hall

  private hall(pts: P2[]): void {
    const H = 12.8, LOW = 4.4;
    // its front: the edge facing the junction (toward the gate)
    const cxh = pts.reduce((s, p) => s + p[0], 0) / pts.length, czh = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    let fi = 0, best = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const ox = mx - cxh, oz = mz - czh, ol = Math.hypot(ox, oz);
      const tx = this.gate.mid.x - mx, tz = this.gate.mid.z - mz, tl = Math.hypot(tx, tz);
      const k = (ox * tx + oz * tz) / ol / tl;
      if (k > best) { best = k; fi = i; }
    }
    // the walls: concrete below, cladding above with dark bands of windows (as faces of a box per edge)
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ry = yaw(ux, uz);
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      let ox = -uz, oz = ux;
      if ((mx - cxh) * ox + (mz - czh) * oz < 0) { ox = -ox; oz = -oz; }
      this.solid.box(mx, LOW / 2, mz, L, LOW, 0.5, '#8e9193', ry);
      this.solid.box(mx, (LOW + H) / 2, mz, L, H - LOW, 0.4, '#c9ccce', ry);
      for (const y of [6.4, 9.6]) this.solid.box(mx + ox * 0.22, y, mz + oz * 0.22, L - 1, 1.1, 0.05, '#3c4450', ry);
      this.solid.box(mx + ox * 0.1, LOW + 0.1, mz + oz * 0.1, L, 0.25, 0.7, '#c23b2b', ry);       // the red line along the slab
      this.walls.push({ ring: this.rect(mx, mz, L, 0.6, ux, uz), h: H, base: 0, camH: H, thin: false });
      if (i !== fi) continue;
      // the front: the balcony, the yellow V struts, the board, the white arc
      this.solid.box(mx + ox * 1.4, LOW + 0.2, mz + oz * 1.4, L - 2, 0.3, 2.6, '#9a9d9f', ry);
      for (let s = -L / 2 + 1; s < L / 2 - 1; s += 0.18) this.solid.box(mx + ux * s + ox * 2.6, LOW + 0.85, mz + uz * s + oz * 2.6, 0.03, 1.0, 0.03, '#b6babd', ry);
      this.solid.box(mx + ox * 2.6, LOW + 1.35, mz + oz * 2.6, L - 2, 0.05, 0.05, '#b6babd', ry);
      for (let s = -L / 2 + 2; s < L / 2 - 4; s += 4) {
        const p0 = new THREE.Vector3(mx + ux * s + ox * 1.0, LOW + 0.4, mz + uz * s + oz * 1.0);
        const p1 = new THREE.Vector3(mx + ux * (s + 2) + ox * 0.5, H - 0.5, mz + uz * (s + 2) + oz * 0.5);
        const p2 = new THREE.Vector3(mx + ux * (s + 4) + ox * 1.0, LOW + 0.4, mz + uz * (s + 4) + oz * 1.0);
        this.solid.rod(p0, p1, 0.13, '#e0a526', 6).rod(p1, p2, 0.13, '#e0a526', 6);
      }
      // the white arc: a half ring of slabs rising from the ground at one side of the entrance, over it, down at the other
      const R = 9.5, ax0 = mx + ux * (L * 0.12) + ox * 3.2, az0 = mz + uz * (L * 0.12) + oz * 3.2;
      for (let k = 0; k < 28; k++) {
        const a0 = Math.PI * k / 28, a1 = Math.PI * (k + 1) / 28;
        const p = new THREE.Vector3(ax0 + ux * Math.cos(a0) * R, Math.sin(a0) * R * 1.25, az0 + uz * Math.cos(a0) * R);
        const q = new THREE.Vector3(ax0 + ux * Math.cos(a1) * R, Math.sin(a1) * R * 1.25, az0 + uz * Math.cos(a1) * R);
        const mid = p.clone().add(q).multiplyScalar(0.5), d = q.clone().sub(p);
        const seg = new THREE.BoxGeometry(d.length() + 0.05, 1.6, 0.6);
        // (the slab: its length along the arc, its width in the facade's plane, its depth out of it)
        const right = d.clone().normalize(), out = new THREE.Vector3(ox, 0, oz), up = out.clone().cross(right).normalize();
        const m = new THREE.Matrix4().makeBasis(right, up, out).setPosition(mid);
        this.solid.add(seg, '#f1f1ee', m);
      }
      // the gold board over the entrance, the corporation's name (and the made-up sunburst)
      const name = banner(1024, 160, '#c9942e', '#8a5a14', [{ text: 'कानपुर नगर निगम', size: 92, color: '#5a1f0e', y: 84 }]);
      const np = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.4), bannerMat(name, 0.6));
      np.position.set(mx - ux * (L * 0.18) + ox * 0.32, 3.2, mz - uz * (L * 0.18) + oz * 0.32);
      np.rotation.y = Math.atan2(ox, oz);
      this.group.add(np);
      // its doors, dark glass
      this.solid.box(mx + ux * (L * 0.12) + ox * 0.27, 1.4, mz + uz * (L * 0.12) + oz * 0.27, 5, 2.8, 0.05, '#20262c', ry);
    }
    // the roof, and solar panels on it
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    this.solid.add(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, H, 0), '#8a8d90');
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    for (let x = Math.min(...xs) + 5; x < Math.max(...xs) - 5; x += 5.5) for (let z = Math.min(...zs) + 5; z < Math.max(...zs) - 5; z += 4.5) {
      if (!pointInPoly(x, z, pts) || rnd(x * 0.37 + z) < 0.3) continue;
      this.solid.add(new THREE.BoxGeometry(4.4, 0.06, 2.2).rotateX(-0.3), '#1d2a44', new THREE.Matrix4().makeTranslation(x, H + 0.5, z));
    }
  }
}
