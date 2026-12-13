import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapData } from './types';
import { buildVenue, GEN_F, GEN_X, type Venue } from './bsVenue';

/*
 Brijendra Swaroop Park dressed for tonight's programme (stage 2, beat 12; plans/11-stage2-lallan.md): Sharma ji's
 (a made-up neta, no real party, no symbols) "rangarang sanskritik sandhya". Laid out along the line from the park's gate
 (the bs_park_gate pin) into the park (toward the middle of its outline):
   the gate      an arch of marigold strings and pink and white cloth, two hoardings either side facing the road
   the seating   a shamiana (red, white and yellow panels) over rows of red plastic chairs, an aisle down the middle,
                 a row of white sofas in front for the VIPs
   the stage     1.2 m up, its skirt, a carpet, the backdrop; a lighting truss over it with its par cans (not lit yet:
                 that is Lallan's job), speaker stacks either side
   the power     a diesel generator on its trolley behind the stage, its cables snaking across the grass to it
   the rest      bunting strung from the arch to the shamiana and along it, flags on poles along the way in
 Static, merged by material (and the chairs and the marigolds instanced): a few dozen draw calls. Its walls (the stage,
 the speakers, the generator) for the player to bump into; the stage's top to stand on.
*/

type P2 = [number, number];

export class BsPark {
  readonly group = new THREE.Group();
  /** `bullet`: stops a bullet (and so is cover), though the camera passes over it (a row of chairs) */
  readonly walls: { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean }[] = [];
  readonly floors: ((x: number, z: number) => number | null)[] = [];
  /** the gate (world, ground), and the way in (unit, world) */
  readonly gate: THREE.Vector3;
  readonly inward: THREE.Vector3;
  /** a point `f` metres in from the gate along the way in and `s` to its right, at height y (world) */
  at: (f: number, s: number, y?: number) => THREE.Vector3;
  /** for the story: the stage's front middle (world, on its top), where workers stand about */
  readonly stageFront: THREE.Vector3;
  readonly generator: THREE.Vector3;
  /** the kanats, the barrier, the generator room and the lights (built with the rest) */
  venue!: Venue;

  constructor(gx: number, gz: number, cx: number, cz: number) {
    this.gate = new THREE.Vector3(gx, 0, gz);
    this.inward = new THREE.Vector3(cx - gx, 0, cz - gz).normalize();
    const right = new THREE.Vector3(this.inward.z, 0, -this.inward.x); // the group's local +x
    this.at = (f, s, y = 0) => this.gate.clone().addScaledVector(this.inward, f).addScaledVector(right, s).setY(y);
    // everything is built in the park's own frame: +z in from the gate, +x to the right, then the group turned
    this.group.position.copy(this.gate);
    this.group.rotation.y = Math.atan2(this.inward.x, this.inward.z);
    this.stageFront = this.at(STAGE_F0, 0, STAGE_H);
    this.generator = this.at(GEN_F, GEN_X);           // in its room, on the stage's right between the two kanats (bsVenue.ts)
    this.build();
  }

  /** at the map's bs_park_gate pin, facing into the park's outline */
  static fromMap(map: MapData): BsPark | null {
    const l = BsPark.line(map);
    return l && new BsPark(...l);
  }

  /** the gate and the park's middle (the way in), from the map */
  private static line(map: MapData): [number, number, number, number] | null {
    const g = map.landmarks.bs_park_gate;
    const park = map.parks.find((p) => /Brijendra/i.test(p.name));
    if (!g || !park) return null;
    const cx = park.pts.reduce((a, p) => a + p[0], 0) / park.pts.length, cz = park.pts.reduce((a, p) => a + p[1], 0) / park.pts.length;
    return [g[0], g[1], cx, cz];
  }

  /** the ground the programme takes up (from just outside the gate to behind the generator, the hoardings' width):
   no trees there (the city's trees in the park would grow through the shamiana) */
  static ground(map: MapData): ((x: number, z: number) => boolean) | null {
    const l = BsPark.line(map);
    if (!l) return null;
    const [gx, gz, cx, cz] = l, n = Math.hypot(cx - gx, cz - gz), fx = (cx - gx) / n, fz = (cz - gz) / n;
    return (x, z) => {
      const f = (x - gx) * fx + (z - gz) * fz, s = -(x - gx) * fz + (z - gz) * fx;
      return f > -3 && f < 57 && s > -27 && s < 32;     // (s: to the right going in, the park's -x: the generator room's side, bsVenue.ts)
    };
  }

  private build(): void {
    const B = new Batch();
    const M = mats();
    const lx = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, ry = 0) =>
      B.add(new THREE.BoxGeometry(w, h, d), m, new THREE.Matrix4().makeRotationY(ry).premultiply(lx(x, y, z)));
    const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, sides = 6) => {
      const len = a.distanceTo(b);
      const g = new THREE.CylinderGeometry(r, r, len, sides, 1, true).translate(0, len / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      B.add(g, m, new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, 1, 1)));
    };
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

    // ---------------- the gate: two pillars, the arch, marigolds, cloth; the hoardings
    for (const s of [-1, 1]) box(0.5, 4.2, 0.5, s * 2.8, 2.1, 0, M.whiteCloth);
    const arch = new THREE.CatmullRomCurve3([V(-2.8, 4.2, 0), V(-1.6, 5.3, 0), V(0, 5.7, 0), V(1.6, 5.3, 0), V(2.8, 4.2, 0)]);
    B.add(new THREE.TubeGeometry(arch, 30, 0.28, 8), M.pinkCloth, new THREE.Matrix4());
    const marigold: THREE.Matrix4[] = [];
    const garland = (c: THREE.Curve<THREE.Vector3>, n: number) => {
      for (let i = 0; i <= n; i++) marigold.push(new THREE.Matrix4().makeTranslation(...c.getPoint(i / n).toArray() as [number, number, number]));
    };
    // strings hanging down the pillars and swags under the arch
    for (const s of [-1, 1]) for (const k of [-0.22, 0.22]) garland(new THREE.LineCurve3(V(s * 2.8 + k, 4.1, 0.28), V(s * 2.8 + k, 0.4, 0.28)), 34);
    for (let k = 0; k < 4; k++) {
      const x0 = -2.6 + k * 1.3, x1 = x0 + 1.3;
      garland(new THREE.QuadraticBezierCurve3(V(x0, 4.6 + (k === 1 || k === 2 ? 0.6 : 0), 0.3), V((x0 + x1) / 2, 3.9, 0.3), V(x1, 4.6 + (k === 0 || k === 3 ? 0.6 : 0), 0.3)), 14);
    }
    // the hoardings, on scaffold legs, facing out to the road
    for (const s of [-1, 1]) {
      const x = s * 7.5;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardMaterial({ map: hoardingTexture(s < 0), roughness: 0.7 }));
      sign.position.set(x, 3.4, 0.6);
      sign.rotation.y = Math.PI;
      this.group.add(sign);
      box(6.1, 3.1, 0.05, x, 3.4, 0.64, M.steel);
      for (const lx2 of [-2.6, 0, 2.6]) rod(V(x + lx2, 0, 0.75), V(x + lx2, 4.9, 0.75), 0.04, M.steel);
      for (const lx2 of [-2.6, 2.6]) rod(V(x + lx2, 0, 1.8), V(x + lx2, 3.4, 0.78), 0.035, M.steel);
    }

    // ---------------- the shamiana over the seating
    const SF0 = 14, SF1 = 34, SW = 10;
    const top = shamianaGeometry(SW * 2, SF1 - SF0, 4.2, 5.4);
    B.add(top, M.shamiana, lx(0, 0, (SF0 + SF1) / 2));
    for (const f of [SF0, (SF0 + SF1) / 2, SF1]) for (const s of [-SW, -SW / 2, 0, SW / 2, SW]) {
      if (s === 0 && f !== SF0 && f !== SF1) continue;
      rod(V(s, 0, f), V(s, s === 0 ? 5.4 : 4.2 + 0.6 * (1 - Math.abs(s) / SW), f), 0.05, M.bamboo);
      this.walls.push({ ring: this.ring(s, f, 0.12, 0.12), h: 4.2, base: 0, camH: 0, thin: true });     // (walked round; a bullet passes)
    }
    // its valance: a frilled strip round the edge
    for (const [a, b] of [[V(-SW, 4.2, SF0), V(SW, 4.2, SF0)], [V(SW, 4.2, SF0), V(SW, 4.2, SF1)], [V(SW, 4.2, SF1), V(-SW, 4.2, SF1)], [V(-SW, 4.2, SF1), V(-SW, 4.2, SF0)]] as const) {
      const len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
      const g = new THREE.PlaneGeometry(len, 0.55).translate(0, -0.27, 0);
      const ry = Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2;
      B.add(g, M.valance, new THREE.Matrix4().makeRotationY(ry).premultiply(lx(mid.x, mid.y, mid.z)));
    }

    // ---------------- the chairs (instanced), the VIP sofas, the aisle's carpet
    const chairs: THREE.Matrix4[] = [];
    for (let f = SF0 + 1.2; f < SF1 - 2.8; f += 1.05) for (let s = -SW + 0.8; s <= SW - 0.8 + 1e-3; s += 0.62) {
      if (Math.abs(s) < 1.1) continue;
      const jitter = (Math.sin(f * 12.9 + s * 78.2) * 43758.5) % 1;
      chairs.push(new THREE.Matrix4().makeRotationY(jitter * 0.12).premultiply(lx(s + jitter * 0.04, 0, f)));
    }
    // each row of chairs, either side of the aisle, is solid (nobody walks through the chairs, or the people in them) and
    // low cover: a bullet below its backs stops (the chairs: seat 0.44 x 0.42, the back 0.89 up on the stage's side away)
    for (let f = SF0 + 1.2; f < SF1 - 2.8; f += 1.05) for (const side of [-1, 1]) {
      const x0 = 0.92, x1 = SW - 0.8 + 0.23;
      this.walls.push({ ring: this.ring(side * (x0 + x1) / 2, f - 0.02, x1 - x0, 0.42), h: 0.9, base: 0, camH: 0, thin: false, bullet: true });
    }
    const chairMesh = new THREE.InstancedMesh(chairGeometry(), M.redPlastic, chairs.length);
    chairs.forEach((m, i) => chairMesh.setMatrixAt(i, m));
    chairMesh.castShadow = chairMesh.receiveShadow = true;
    this.group.add(chairMesh);
    for (let i = 0; i < 6; i++) {
      const s = (i < 3 ? -1 : 1) * (1.9 + (i % 3) * 2.1);
      const sofa = sofaGeometry();
      B.add(sofa, M.whiteSofa, lx(s, 0, SF1 - 1.6));
      this.walls.push({ ring: this.ring(s, SF1 - 1.6, 1.8, 0.8), h: 0.92, base: 0, camH: 0, thin: false, bullet: true });
    }
    B.add(new THREE.PlaneGeometry(2, STAGE_F0 - 1).rotateX(-Math.PI / 2), M.redCarpet, lx(0, 0.015, (STAGE_F0 + 1) / 2));

    // ---------------- the stage, its backdrop, the truss and its lights, the speakers
    const SW2 = 7, F0 = STAGE_F0, F1 = STAGE_F1, H = STAGE_H;
    box(SW2 * 2, H, F1 - F0, 0, H / 2, (F0 + F1) / 2, M.stageSkirt);
    box(SW2 * 2 + 0.05, 0.03, F1 - F0 + 0.05, 0, H + 0.015, (F0 + F1) / 2, M.stageCarpet);
    for (let k = 0; k < 4; k++) box(0.35, 0.3 * (k + 1), 1.6, -SW2 - 0.175 - (3 - k) * 0.35, 0.15 * (k + 1), STEPS_F, M.steel);   // the steps at the side, up toward the stage
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(SW2 * 2, 4.6), new THREE.MeshStandardMaterial({ map: backdropTexture(), roughness: 0.75 }));
    backdrop.position.set(0, H + 2.3, F1 - 0.15);
    backdrop.rotation.y = Math.PI;
    this.group.add(backdrop);
    box(SW2 * 2 + 0.1, 4.7, 0.06, 0, H + 2.3, F1 - 0.1, M.steel);
    // the truss: four towers, the top rectangle, the par cans hanging off the front beam
    const TH = 7.2;
    const towers: [number, number][] = [[-SW2 - 0.4, F0 + 0.3], [SW2 + 0.4, F0 + 0.3], [-SW2 - 0.4, F1 - 0.4], [SW2 + 0.4, F1 - 0.4]];
    for (const [x, z] of towers) truss(rod, V(x, 0, z), V(x, TH, z), 0.15, M.truss);
    truss(rod, V(-SW2 - 0.4, TH, F0 + 0.3), V(SW2 + 0.4, TH, F0 + 0.3), 0.15, M.truss);
    truss(rod, V(-SW2 - 0.4, TH, F1 - 0.4), V(SW2 + 0.4, TH, F1 - 0.4), 0.15, M.truss);
    truss(rod, V(-SW2 - 0.4, TH, F0 + 0.3), V(-SW2 - 0.4, TH, F1 - 0.4), 0.15, M.truss);
    truss(rod, V(SW2 + 0.4, TH, F0 + 0.3), V(SW2 + 0.4, TH, F1 - 0.4), 0.15, M.truss);
    for (let i = 0; i < 10; i++) {
      const x = -SW2 + 0.7 + i * ((SW2 * 2 - 1.4) / 9);
      const can = new THREE.CylinderGeometry(0.11, 0.09, 0.3, 10).rotateX(Math.PI / 2 - 0.6);
      B.add(can, M.blackMetal, lx(x, TH - 0.35, F0 + 0.2));
      B.add(new THREE.CircleGeometry(0.095, 10).rotateX(Math.PI - 0.6), M.lens, lx(x, TH - 0.44, F0 + 0.07));
    }
    // the speaker stacks, either side of the stage's front
    for (const s of [1]) {
      for (let k = 0; k < 3; k++) {
        box(1.0, 0.75, 0.8, s * (SW2 + 1.6), 0.375 + k * 0.76, F0 + 0.6, M.speaker);
        for (const dy of [-0.15, 0.15]) B.add(new THREE.CircleGeometry(0.16, 16).rotateY(Math.PI), M.cone, lx(s * (SW2 + 1.6), 0.375 + k * 0.76 + dy, F0 + 0.19));
      }
      this.walls.push({ ring: this.ring(s * (SW2 + 1.6), F0 + 0.6, 1.1, 0.9), h: 2.3, base: 0, camH: 0, thin: false });
    }

    // ---------------- the kanat rings, the barrier, the tents, the generator room, the night's lights (bsVenue.ts)
    this.venue = buildVenue(this, { B, M, box, rod, V });

    // ---------------- bunting: from the arch to the shamiana, and along its sides; flags on poles on the way in
    const flags: THREE.Matrix4[] = [];
    const bunt = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
      const c = new THREE.QuadraticBezierCurve3(a, a.clone().add(b).multiplyScalar(0.5).setY((a.y + b.y) / 2 - sag), b);
      B.add(new THREE.TubeGeometry(c, 16, 0.006, 3), M.cable, new THREE.Matrix4());
      const n = Math.floor(a.distanceTo(b) / 0.32);
      for (let i = 1; i < n; i++) {
        const p = c.getPoint(i / n), t = c.getTangent(i / n);
        flags.push(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(t.x, t.z) - Math.PI / 2), new THREE.Vector3(1, 1, 1)));
      }
    };
    for (const s of [-1, 1]) for (const k of [0, 1]) bunt(V(s * 2.8, 4.0 - k * 0.5, 0.1), V(s * (SW - k * 5), 4.15 - k * 0.3, SF0), 0.8);
    for (const s of [-1, 1]) bunt(V(s * SW, 4.15, SF0), V(s * SW, 4.15, SF1), 0.6);
    bunt(V(-SW, 4.15, SF1), V(-SW2 - 0.4, 6.5, F0 + 0.3), 0.6);
    bunt(V(SW, 4.15, SF1), V(SW2 + 0.4, 6.5, F0 + 0.3), 0.6);
    const flagGeo = new THREE.BufferGeometry().setFromPoints([V(-0.12, 0, 0), V(0.12, 0, 0), V(0, -0.22, 0)]);
    flagGeo.computeVertexNormals();
    const flagMesh = new THREE.InstancedMesh(flagGeo, M.bunting, flags.length);
    const palette = ['#e91e63', '#ffc107', '#ffffff', '#ff5722', '#9c27b0', '#4caf50'].map((c) => new THREE.Color(c));
    flags.forEach((m, i) => { flagMesh.setMatrixAt(i, m); flagMesh.setColorAt(i, palette[i % palette.length]); });
    this.group.add(flagMesh);
    // the marigolds
    const mg = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), M.marigold, marigold.length);
    const orange = new THREE.Color('#ff8f00'), yellow = new THREE.Color('#ffc400');
    marigold.forEach((m, i) => { mg.setMatrixAt(i, m); mg.setColorAt(i, i % 3 ? orange : yellow); });
    mg.castShadow = true;
    this.group.add(mg);

    this.group.add(...B.meshes());
    // the stage: a wall all round, its top a floor
    const st = this.ring(0, (F0 + F1) / 2, SW2 * 2, F1 - F0);
    this.walls.push({ ring: st, h: H, base: 0, camH: 0, thin: false });
    const inv = new THREE.Matrix4().copy(this.matrix()).invert(), p = new THREE.Vector3();
    this.floors.push((x, z) => {
      p.set(x, 0, z).applyMatrix4(inv);
      return Math.abs(p.x) <= SW2 && p.z >= F0 && p.z <= F1 ? H : null;
    });
  }

  private matrix(): THREE.Matrix4 {
    this.group.updateMatrix();
    return this.group.matrix;
  }

  /** a rectangle in the park's frame (middle x, z; wide, deep) as a world ring */
  ring(x: number, z: number, w: number, d: number): P2[] {
    const m = this.matrix();
    return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => {
      const v = new THREE.Vector3(x + a, 0, z + b).applyMatrix4(m);
      return [v.x, v.z] as P2;
    });
  }
}

/** the steps up to the stage, at its right-hand side (-x): their middle, along f; they climb from x -8.4 to -7 */
export const STEPS_F = 38.9;
export const STAGE_F0 = 36, STAGE_F1 = 42, STAGE_H = 1.2;

/** geometries gathered by material, merged into one mesh each */
export class Batch {
  private by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(g: THREE.BufferGeometry, m: THREE.Material, at: THREE.Matrix4): void {
    const ng = (g.index ? g.toNonIndexed() : g).applyMatrix4(at);
    for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv'].includes(k)) ng.deleteAttribute(k);
    if (!ng.attributes.uv) ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
    if (!ng.attributes.normal) ng.computeVertexNormals();
    let l = this.by.get(m);
    if (!l) this.by.set(m, (l = []));
    l.push(ng);
  }
  meshes(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [m, l] of this.by) {
      const g = mergeGeometries(l, false);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = mesh.receiveShadow = true;
      out.push(mesh);
    }
    return out;
  }
}

/** a square truss from a to b: four chords, zigzag lacing */
export function truss(rod: (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, sides?: number) => void, a: THREE.Vector3, b: THREE.Vector3, half: number, m: THREE.Material): void {
  const dir = b.clone().sub(a), len = dir.length();
  dir.normalize();
  const u = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const s1 = new THREE.Vector3().crossVectors(dir, u).normalize().multiplyScalar(half);
  const s2 = new THREE.Vector3().crossVectors(dir, s1).normalize().multiplyScalar(half);
  const corners = [s1.clone().add(s2), s1.clone().sub(s2), s1.clone().negate().sub(s2), s1.clone().negate().add(s2)];
  for (const c of corners) rod(a.clone().add(c), b.clone().add(c), 0.022, m, 5);
  const n = Math.max(1, Math.round(len / 0.5));
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
    const p0 = a.clone().addScaledVector(dir, (i * len) / n).add(corners[k]);
    const p1 = a.clone().addScaledVector(dir, ((i + 1) * len) / n).add(corners[(k + 1) % 4]);
    rod(p0, p1, 0.01, m, 3);
  }
}

/** a red plastic chair (the stacking kind): seat, back, four legs; standing on its origin, facing -z (the stage is +z: it faces +z) */
function chairGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const seat = new THREE.BoxGeometry(0.44, 0.04, 0.42).translate(0, 0.44, 0);
  const back = new THREE.BoxGeometry(0.42, 0.42, 0.03).rotateX(-0.15).translate(0, 0.68, -0.2);
  parts.push(seat, back);
  for (const x of [-0.19, 0.19]) for (const z of [-0.18, 0.18]) parts.push(new THREE.CylinderGeometry(0.02, 0.016, 0.44, 5).translate(x, 0.22, z + (z > 0 ? 0.02 : -0.02)));
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  return g;
}

/** a white sofa for the front row: seat, back, arms */
function sofaGeometry(): THREE.BufferGeometry {
  const parts = [
    new THREE.BoxGeometry(1.8, 0.42, 0.8).translate(0, 0.21, 0),
    new THREE.BoxGeometry(1.8, 0.55, 0.18).translate(0, 0.65, -0.33),
    new THREE.BoxGeometry(0.18, 0.3, 0.8).translate(-0.83, 0.55, 0),
    new THREE.BoxGeometry(0.18, 0.3, 0.8).translate(0.83, 0.55, 0),
  ];
  return mergeGeometries(parts.map((p) => p.toNonIndexed()), false)!;
}

/** the shamiana's top: a sheet `w` x `d`, its edges at `edge`, its middle ridge (along d) at `ridge`, sagging between poles */
function shamianaGeometry(w: number, d: number, edge: number, ridge: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, d, 40, 30).rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const k = 1 - Math.abs(x) / (w / 2);
    const sag = 0.25 * Math.abs(Math.sin((z / d) * Math.PI * 2)) + 0.18 * Math.abs(Math.sin((x / w) * Math.PI * 4));
    p.setY(i, edge + (ridge - edge) * k - sag * (0.3 + 0.7 * k));
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- materials, painted here

export function mats() {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
  return {
    whiteCloth: std({ color: '#f3efe6' }),
    pinkCloth: std({ color: '#e0447a', roughness: 0.6 }),
    steel: std({ color: '#7c8186', metalness: 0.7, roughness: 0.45 }),
    bamboo: std({ color: '#a8875a' }),
    shamiana: std({ map: shamianaTexture(), side: THREE.DoubleSide }),
    valance: std({ map: valanceTexture(), side: THREE.DoubleSide }),
    redPlastic: std({ color: '#c62828', roughness: 0.45 }),
    whiteSofa: std({ color: '#f5f2ea', roughness: 0.6 }),
    redCarpet: std({ color: '#8e1b22', roughness: 0.95 }),
    stageSkirt: std({ map: skirtTexture() }),
    stageCarpet: std({ color: '#2a2f5a', roughness: 0.95 }),
    truss: std({ color: '#cfd3d6', metalness: 0.85, roughness: 0.35 }),
    blackMetal: std({ color: '#1a1a1a', metalness: 0.6, roughness: 0.5 }),
    lens: std({ color: '#55606a', metalness: 0.2, roughness: 0.1 }),
    speaker: std({ color: '#151515', roughness: 0.7 }),
    cone: std({ color: '#2b2b2b', roughness: 0.5 }),
    genset: std({ map: gensetTexture(), metalness: 0.4, roughness: 0.55 }),
    tyre: std({ color: '#141414', roughness: 0.9 }),
    cable: std({ color: '#121212', roughness: 0.6 }),
    flag: std({ map: flagTexture(), side: THREE.DoubleSide }),
    bunting: std({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.7 }),
    marigold: std({ color: '#ffffff', roughness: 0.9 }),
  };
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}
function tex(c: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  return t;
}

/** the shamiana's cloth: panels of red, white and yellow with a printed border */
function shamianaTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  const cols = ['#c62828', '#f5f0e1', '#f9a825', '#f5f0e1'];
  for (let i = 0; i < 4; i++) { x.fillStyle = cols[i]; x.fillRect(i * 64, 0, 64, 256); }
  x.fillStyle = 'rgba(120,20,20,0.5)';
  for (let y = 8; y < 256; y += 32) for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(i * 64 + 32, y, 6, 0, 7); x.fill(); }
  return tex(c, 6, 4);
}
function valanceTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 64);
  x.fillStyle = '#c62828'; x.fillRect(0, 0, 256, 64);
  x.fillStyle = '#f9a825';
  for (let i = 0; i < 256; i += 32) { x.beginPath(); x.moveTo(i, 30); x.quadraticCurveTo(i + 16, 64, i + 32, 30); x.fill(); }
  x.fillStyle = '#ffffff'; x.fillRect(0, 10, 256, 5);
  return tex(c, 10, 1);
}
function skirtTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 64);
  for (let i = 0; i < 256; i += 16) { x.fillStyle = (i / 16) % 2 ? '#f9a825' : '#ad1457'; x.fillRect(i, 0, 16, 64); }
  return tex(c, 6, 1);
}
function gensetTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 128);
  x.fillStyle = '#2e7d32'; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#1b1b1b'; for (let i = 0; i < 8; i++) x.fillRect(150 + i * 12, 30, 6, 60);
  x.fillStyle = '#ffeb3b'; x.font = 'bold 20px sans-serif'; x.fillText('SILENT DG', 14, 50);
  x.font = '14px sans-serif'; x.fillText('62.5 kVA', 14, 74); x.fillText('गुप्ता टेंट हाउस', 14, 98);
  return tex(c);
}
function flagTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(128, 86);
  x.fillStyle = '#e91e63'; x.fillRect(0, 0, 128, 43);
  x.fillStyle = '#ffc107'; x.fillRect(0, 43, 128, 43);
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(64, 43, 14, 0, 7); x.fill();
  return tex(c);
}

/** a flex hoarding (made-up neta, made-up wording) */
function hoardingTexture(left: boolean): THREE.CanvasTexture {
  const [c, x] = canvas(1024, 512);
  const g = x.createLinearGradient(0, 0, 1024, 512);
  g.addColorStop(0, '#880e4f'); g.addColorStop(0.55, '#d81b60'); g.addColorStop(1, '#ffb300');
  x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${0.04 + Math.random() * 0.06})`; x.beginPath(); x.arc(Math.random() * 1024, Math.random() * 512, 10 + Math.random() * 60, 0, 7); x.fill(); }
  x.textAlign = 'center';
  x.fillStyle = '#fff59d'; x.font = 'bold 44px sans-serif';
  x.fillText(left ? 'भव्य सांस्कृतिक संध्या' : 'आप सभी सादर आमंत्रित हैं', 512, 80);
  x.fillStyle = '#ffffff'; x.font = 'bold 150px sans-serif';
  x.strokeStyle = '#4a0a2a'; x.lineWidth = 10;
  x.strokeText('शर्मा जी', 512, 270); x.fillText('शर्मा जी', 512, 270);
  x.font = 'bold 48px sans-serif'; x.fillStyle = '#fff3e0';
  x.fillText(left ? 'आपका अपना, आपके बीच' : 'रंगारंग नृत्य · गीत · संगीत', 512, 350);
  x.fillStyle = '#ffeb3b'; x.font = 'bold 40px sans-serif';
  x.fillText('आज शाम 7 बजे · बृजेन्द्र स्वरूप पार्क', 512, 440);
  return tex(c);
}
function backdropTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(1024, 340);
  const g = x.createRadialGradient(512, 170, 20, 512, 170, 600);
  g.addColorStop(0, '#311b92'); g.addColorStop(1, '#0d0221');
  x.fillStyle = g; x.fillRect(0, 0, 1024, 340);
  for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(255,${200 + Math.random() * 55},120,${0.3 + Math.random() * 0.6})`; x.beginPath(); x.arc(Math.random() * 1024, Math.random() * 340, 1 + Math.random() * 3, 0, 7); x.fill(); }
  x.textAlign = 'center';
  x.fillStyle = '#ffd54f'; x.font = 'bold 36px sans-serif'; x.fillText('शर्मा जी द्वारा आयोजित', 512, 70);
  x.fillStyle = '#ffffff'; x.font = 'bold 96px sans-serif'; x.fillText('रंगारंग सांस्कृतिक कार्यक्रम', 512, 190);
  x.fillStyle = '#f48fb1'; x.font = 'bold 40px sans-serif'; x.fillText('हर्ष नगर, कानपुर', 512, 270);
  return tex(c);
}
