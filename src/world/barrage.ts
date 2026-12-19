import * as THREE from 'three';
import { Geo } from './geo';
import { LEVEL } from './ganga';
import type { MapData, P2 } from './types';

/*
 The Ganga Barrage (stage 3, plans/14-stage3-srinivas.md), from the user's videos: a long, low gated barrage with the road
 on it, from the south bank by Atal Ghat to the north bank, where the Ring Road goes on to Sitapur.
   - the road: two carriageways (the map's two one-way ways) with a narrow median, yellow-and-black kerbs, double-armed
     lamps along the median; footpaths on both sides;
   - the fences: a low parapet striped yellow and black, blue posts, a teal-and-blue mesh and coils of razor wire on top;
   - under the deck, a pier every BAY m with a rounded nose upstream and a long sloped tail downstream; between them, the
     steel gates on the upstream face (some lifted a little: white water under them, and foam spreading downstream);
   - the gantry: the gates' hoist bridge, a long blue steel truss over the upstream footway on columns from the piers,
     a hoist house over each gate, and a blue stair tower at each end.
 Local frame: s along the barrage from its south end (the map's landmark barrage_south) to its north end, t across it
 (+ downstream, toward Atal Ghat). The map leaves a strip of land between the river's two polygons (t from T_UP to
 T_DOWN): the barrage stands on it, its faces where the water starts.
*/
export const T_UP = -12.3, T_DOWN = 15.3;
const S0 = 18, S1 = 641, BAY = 18.3;
const DECK_B = -1.9;                // the deck's underside
const BED = -10.5;
const FENCE_UP = -6.2, FENCE_DOWN = 14.6;
const BLUE = '#2f6db3', TEAL = '#3fa7a8', CONC = '#b9b2a4', CONC_D = '#8e877a', STEEL = '#55636e';

export class Barrage {
  readonly group = new THREE.Group();
  readonly walls: { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean }[] = [];
  readonly a: P2; readonly b: P2;
  /** along (south to north) and across (+ downstream) */
  readonly d: P2; readonly p: P2;
  readonly length: number;
  private ry: number;
  private foam: THREE.Mesh | null = null;

  static fromMap(map: MapData): Barrage | null {
    const a = map.landmarks.barrage_south, b = map.landmarks.barrage_north;
    return a && b ? new Barrage(a, b) : null;
  }

  constructor(a: P2, b: P2) {
    this.a = a; this.b = b;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    this.length = Math.hypot(dx, dz);
    this.d = [dx / this.length, dz / this.length];
    this.p = [-this.d[1], this.d[0]];
    this.ry = Math.atan2(-this.d[1], this.d[0]);
    this.build();
  }

  /** world (x, z) of a point in the barrage's frame */
  at(s: number, t: number): P2 { return [this.a[0] + this.d[0] * s + this.p[0] * t, this.a[1] + this.d[1] * s + this.p[1] * t]; }
  /** the barrage's frame of a world point: [s, t] */
  local(x: number, z: number): P2 {
    const rx = x - this.a[0], rz = z - this.a[1];
    return [rx * this.d[0] + rz * this.d[1], rx * this.p[0] + rz * this.p[1]];
  }
  /** whether a point is on the barrage's strip or right by its faces (the river is deep there: no mud bank) */
  steep(x: number, z: number): boolean {
    const [s, t] = this.local(x, z);
    return s > S0 - 6 && s < S1 + 4 && t > T_UP - 3 && t < T_DOWN + 3;
  }

  /** a box in the frame: centre (s, t), y from y0 to y1, sizes along and across */
  private box(g: Geo, s: number, t: number, y0: number, y1: number, ls: number, lt: number, c: string): void {
    const [x, z] = this.at(s, t);
    g.box(x, (y0 + y1) / 2, z, ls, y1 - y0, lt, c, this.ry);
  }

  private v3(s: number, t: number, y: number): THREE.Vector3 { const [x, z] = this.at(s, t); return new THREE.Vector3(x, y, z); }

  private build(): void {
    const g = new Geo(), steel = new Geo();
    const L = this.length;
    // the deck and its fascia (its top under the map's ground strip, which is the road's bed)
    this.box(g, L / 2, (T_UP + T_DOWN) / 2, DECK_B, -0.01, L, T_DOWN - T_UP, CONC);
    this.box(g, L / 2, T_UP + 0.2, DECK_B - 0.3, 0.12, L, 0.4, CONC_D);
    this.box(g, L / 2, T_DOWN - 0.2, DECK_B - 0.3, 0.12, L, 0.4, CONC_D);
    // the stilling floor under it all, and a dark band of water under the deck
    this.box(g, L / 2, (T_UP + T_DOWN) / 2, BED - 0.5, BED + 0.4, L, T_DOWN - T_UP + 30, '#4c4a42');
    // footpaths and the median, kerbed in yellow and black
    for (const [t0, t1] of [[FENCE_UP, -4.05], [12.45, FENCE_DOWN], [3.95, 4.45]] as [number, number][]) {
      this.box(g, L / 2, (t0 + t1) / 2, 0, t0 > 3 && t1 < 5 ? 0.28 : 0.2, L, t1 - t0, t0 > 3 && t1 < 5 ? '#9d978a' : '#a9a294');
      for (const tk of t0 > 3 && t1 < 5 ? [t0, t1] : [t0 < 0 ? t1 : t0]) {
        for (let s = 0; s < L; s += 2) this.box(g, s + 0.5, tk, 0, 0.3, 1, 0.12, (s / 2) % 2 === 0 ? '#e2b62c' : '#1e1e1e');
      }
    }
    // the upstream footway under the gantry
    this.box(g, L / 2, (T_UP + FENCE_UP) / 2, 0, 0.18, L, FENCE_UP - T_UP, '#a39c8e');
    // parapets with the fences on them
    for (const tf of [FENCE_UP, FENCE_DOWN]) {
      this.box(g, L / 2, tf, 0, 0.62, L, 0.3, CONC);
      for (let s = 0; s < L; s += 2) this.box(g, s + 0.5, tf + (tf < 0 ? 0.16 : -0.16), 0.05, 0.6, 1, 0.02, (s / 2) % 2 === 0 ? '#e2b62c' : '#1e1e1e');
      for (let s = 0; s <= L; s += 3) {
        this.box(steel, s, tf, 0.6, 2.85, 0.09, 0.09, BLUE);
        // the post's top bent outward (the wire's arm)
        steel.rod(this.v3(s, tf, 2.85), this.v3(s, tf + (tf < 0 ? -0.35 : 0.35), 3.2), 0.03, BLUE, 4);
      }
      this.box(steel, L / 2, tf, 2.75, 2.85, L, 0.06, BLUE);
      this.box(steel, L / 2, tf, 1.65, 1.72, L, 0.05, TEAL);
      this.box(steel, L / 2, tf, 0.62, 0.7, L, 0.06, BLUE);
      this.walls.push(this.ringAlong(0, L, tf - 0.15, tf + 0.15, 3.0));
    }
    // the lamps along the median: a pole every 30 m, two arms
    for (let s = 15; s < L; s += 30) {
      const [lx, lz] = this.at(s, 4.2);
      steel.cyl(lx, 0.28, lz, 0.1, 10, '#8d9399', 8, 0.07);
      for (const sg of [-1, 1]) {
        steel.rod(this.v3(s, 4.2, 9.6), this.v3(s, 4.2 + sg * 1.8, 10.2), 0.04, '#8d9399', 4);
        this.box(steel, s, 4.2 + sg * 1.9, 10.05, 10.25, 0.7, 0.35, '#cfd3d6');
      }
    }
    // piers and gates
    const gates: number[] = [];
    for (let s = S0; s <= S1 + 0.1; s += BAY) {
      this.box(g, s, (T_UP + T_DOWN) / 2 + 1.5, BED, DECK_B, 2.6, T_DOWN - T_UP + 3, CONC);
      const [nx, nz] = this.at(s, T_UP - 1.5);
      g.cyl(nx, BED, nz, 1.3, DECK_B - BED, CONC, 12);
      // the tail downstream, sloping down to the water
      g.add(new THREE.BoxGeometry(2.4, 2.6, 9), CONC_D, new THREE.Matrix4().compose(
        new THREE.Vector3(...this.v3(s, T_DOWN + 5.5, LEVEL + 0.3).toArray()),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.ry, 0, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.32))
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)),
        new THREE.Vector3(1, 1, 1)));
      if (s + BAY <= S1 + 0.1) gates.push(s + BAY / 2);
      // in the water it is a wall to a swimmer: the pier's tail out into the river on the ghat's side
      this.walls.push({ ring: [this.at(s - 1.2, T_DOWN), this.at(s + 1.2, T_DOWN), this.at(s + 1.2, T_DOWN + 9.6), this.at(s - 1.2, T_DOWN + 9.6)], h: LEVEL + 0.2, base: BED, camH: 0, thin: false, bullet: false });
    }
    // and the barrage's face under the deck (the current would take a swimmer in between the piers to the gates)
    this.walls.push({ ring: [this.at(0, T_DOWN - 1.2), this.at(L, T_DOWN - 1.2), this.at(L, T_DOWN - 0.2), this.at(0, T_DOWN - 0.2)], h: DECK_B, base: BED, camH: 0, thin: false, bullet: false });
    gates.forEach((s, i) => {
      const lift = i % 5 === 2 ? 0.9 : i % 7 === 4 ? 0.5 : 0;      // a few gates a little up: water under them
      const w = BAY - 2.7;
      this.box(steel, s, T_UP - 0.6, BED + lift, DECK_B - 0.6 + lift, w, 0.35, STEEL);
      for (let k = 1; k < 4; k++) this.box(steel, s, T_UP - 0.85, BED + lift + k * 2.1, BED + lift + k * 2.1 + 0.2, w, 0.25, '#46525b');
      if (lift) this.foamAt.push(s);
    });
    this.foamAt.length && this.makeFoam(this.foamAt);
    // the gantry: two rows of columns at every pier, a truss on top, a hoist house per gate
    const TG0 = T_UP + 0.6, TG1 = FENCE_UP - 0.7, GY = 6.4, GH = 2.2;
    for (let s = S0; s <= S1 + 0.1; s += BAY) {
      for (const t of [TG0, TG1]) this.box(steel, s, t, 0.18, GY, 0.45, 0.45, BLUE);
      steel.rod(this.v3(s, TG0, 1.2), this.v3(s, TG1, GY - 0.4), 0.06, BLUE, 4);
    }
    for (const t of [TG0, TG1]) {
      this.box(steel, L / 2, t, GY, GY + 0.35, L, 0.4, BLUE);
      this.box(steel, L / 2, t, GY + GH, GY + GH + 0.3, L, 0.35, BLUE);
      for (let s = 0; s < L; s += 4.5) steel.rod(this.v3(s, t, GY + 0.3), this.v3(s + 4.5, t, GY + GH), 0.05, BLUE, 4);
      for (let s = 0; s < L; s += 4.5) this.box(steel, s, t, GY + 0.3, GY + GH, 0.12, 0.12, BLUE);
    }
    this.box(steel, L / 2, (TG0 + TG1) / 2, GY + 0.2, GY + 0.35, L, TG1 - TG0, '#4d7fb8');
    gates.forEach((s) => this.box(steel, s, (TG0 + TG1) / 2, GY + 0.35, GY + 1.9, 2.4, 2.6, '#3b78bf'));
    // stair towers at the ends: a steel cage with flights zigzagging up
    for (const s of [6, L - 6]) {
      const ts = (TG0 + TG1) / 2;
      for (const [ds, dt] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) this.box(steel, s + ds, ts + dt, 0, GY + GH + 1.2, 0.25, 0.25, BLUE);
      for (let k = 0; k < 6; k++) {
        const y = k * (GY + GH) / 6;
        this.box(steel, s, ts, y, y + 0.12, 4.6, 4.6, '#3a6fae');
        const sg = k % 2 ? 1 : -1;
        steel.rod(this.v3(s - 2 * sg, ts - 1.2, y), this.v3(s + 2 * sg, ts - 1.2, y + (GY + GH) / 6), 0.5, '#4b7cb6', 4);
        steel.rod(this.v3(s - 2 * sg, ts + 1.2, y + 1.1), this.v3(s + 2 * sg, ts + 1.2, y + 1.1 + (GY + GH) / 6), 0.03, BLUE, 4);
      }
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const m = new THREE.Mesh(g.build(), mat);
    m.castShadow = m.receiveShadow = true;
    const sm = new THREE.Mesh(steel.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.45 }));
    sm.castShadow = true;
    sm.receiveShadow = true;
    this.group.add(m, sm, this.mesh(), this.wire());
  }

  private foamAt: number[] = [];

  /** a wall along the barrage from s0 to s1 between t0 and t1 */
  private ringAlong(s0: number, s1: number, t0: number, t1: number, h: number) {
    return { ring: [this.at(s0, t0), this.at(s1, t0), this.at(s1, t1), this.at(s0, t1)], h, base: 0, camH: 0, thin: true, bullet: false };
  }

  /** the fences' mesh: diamond wire, teal and blue, see-through */
  private mesh(): THREE.Mesh {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d')!;
    x.strokeStyle = '#3c9ea6';
    x.lineWidth = 3;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(64, 64); x.moveTo(64, 0); x.lineTo(0, 64); x.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pos: number[] = [], uv: number[] = [];
    for (const tf of [FENCE_UP, FENCE_DOWN]) {
      const a = this.v3(0, tf, 0.7), b = this.v3(this.length, tf, 0.7);
      const H = 2.05, rep = this.length / 0.12;
      pos.push(a.x, 0.7, a.z, b.x, 0.7, b.z, b.x, 0.7 + H, b.z, a.x, 0.7, a.z, b.x, 0.7 + H, b.z, a.x, 0.7 + H, a.z);
      uv.push(0, 0, rep, 0, rep, H / 0.12, 0, 0, rep, H / 0.12, 0, H / 0.12);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.35, transparent: false, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4, alphaMap: tex }));
  }

  /** razor wire: a loose coil along each fence's top (one tube round a helix) */
  private wire(): THREE.Mesh {
    const geos: THREE.BufferGeometry[] = [];
    for (const tf of [FENCE_UP, FENCE_DOWN]) {
      const out = tf < 0 ? -0.3 : 0.3, R = 0.28, step = 0.55, pts: THREE.Vector3[] = [];
      for (let s = 0; s < this.length; s += step / 8) {
        const k = (s / step) * Math.PI * 2;
        pts.push(this.v3(s, tf + out + Math.sin(k) * R, 3.05 + Math.cos(k) * R));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      geos.push(new THREE.TubeGeometry(curve, pts.length, 0.012, 3, false));
    }
    const g = new THREE.BufferGeometry();
    const merged = geos.map((x) => x.toNonIndexed());
    const pos = new Float32Array(merged.reduce((n, x) => n + x.getAttribute('position').array.length, 0));
    let o = 0;
    for (const x of merged) { pos.set(x.getAttribute('position').array as Float32Array, o); o += x.getAttribute('position').array.length; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#9aa3a8', metalness: 0.8, roughness: 0.35 }));
  }

  /** white water spreading away from under the lifted gates (on the side away from the ghat), drifting */
  private makeFoam(at: number[]): void {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const x = c.getContext('2d')!;
    x.clearRect(0, 0, 128, 256);
    for (let i = 0; i < 900; i++) {
      const v = Math.random(), u = 64 + (Math.random() - 0.5) * 128 * (0.25 + v * 0.9);
      x.fillStyle = `rgba(255,255,255,${(1 - v) * 0.5 * Math.random()})`;
      x.beginPath(); x.ellipse(u, v * 256, 3 + Math.random() * 6, 2 + Math.random() * 4, 0, 0, Math.PI * 2); x.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapT = THREE.RepeatWrapping;
    const pos: number[] = [], uv: number[] = [];
    for (const s of at) {
      const w0 = BAY * 0.5, len = 38;
      // (the river runs from the ghat's side through the gates: the white water is beyond them, on the far side)
      const q = [this.v3(s - w0 / 2, T_UP - 1.1, LEVEL + 0.05), this.v3(s + w0 / 2, T_UP - 1.1, LEVEL + 0.05),
        this.v3(s + w0 * 1.1, T_UP - len, LEVEL + 0.04), this.v3(s - w0 * 1.1, T_UP - len, LEVEL + 0.04)];
      for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i].x, q[i].y, q[i].z);
      uv.push(0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    this.foam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: '#e8ece6' }));
    this.foam.renderOrder = 2;
    this.group.add(this.foam);
  }

  update(dt: number): void {
    if (this.foam) (this.foam.material as THREE.MeshBasicMaterial).map!.offset.y += dt * 0.25;
  }
}
