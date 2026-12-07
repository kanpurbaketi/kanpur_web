import * as THREE from 'three';
import { Geo, banner, bannerMat, litMat, rnd } from './geo';
import { gltfLoader } from './gltf';
import { halos, onNightLevel, type LightSource } from './night';
import { makeTrees, TREE, type TreeSpot } from './trees';
import { pointInPoly, type MapData, type P2 } from './types';

/*
 Palika Stadium (stage 2, part 3: plans/13-stage2-part3.md). Coming out of Brijendra Swaroop Park's gate, left up BS Park
 Lane to the junction under the metro's curve; past it the road is Palika Stadium Lane, under the viaduct. The stadium is
 the block north of the junction (the user's satellite map: "Palika Stadium" on the oval, "The Sportz Hub" at its south
 corner), between BS Park Lane (OSM 44135092), Parasuram Vatika Lane (970310136), the International Centre Lane and
 Palika Stadium Lane (44135093). It looks as in the user's video of it (an old municipal ground, not a modern stadium):
   the ground      patchy grass worn to dirt in places, a dirt track round it, a dusty pitch in the middle, two football
                   goals; big trees all round inside the wall
   the pavilion    the map's 28 m x 8 m building on the ground's north-west side, facing it: an old white two-storey
                   block, rooms and an open verandah on pillars below, "NAGAR NIGAM KANPUR" along its front, stepped
                   concrete seats on its roof behind a parapet, a railing at the back; an outside stair at its west end
   the roller      a yellow pitch roller parked in front of the pavilion
   the hall        the Sportz Hub (the map's 3,100 m2 footprint at the south corner, 12.8 m): its front on the lane with
                   the white arc and the gold board; its side to the ground cream with grey bands, orange lines, yellow
                   V struts across both floors and a row of AC units; a low white railing between it and the ground
   Gate 1          in the wall along Palika Stadium Lane, under the viaduct: two leaves of grey bars with yellow V struts
                   between stone-clad planters, the "GATE 1" board (the story knocks the leaves down: `gate`)
   the side gate   on Parasuram Vatika Lane: two green steel-sheet leaves with yellow football and hockey figures,
                   spiked railings over them, pillars clad in patterned tiles, a ribbed ramp (closed)
   the walls       along Palika Stadium Lane the low wall painted with murals under black railings (the user's photos
                   of the lane); beige walls with railings on BS Park and Parasuram Vatika Lanes; plain at the back
   the floodlights four lattice masts round the ground, lit at night (four lights for the city's LightPool)
   inside the gate a row of parked motorcycles along the wall, a green diesel generator, the guard's table and chair
 The map's own buildings inside the wall (the pavilion's footprint among them) and the hall's are taken out of the
 city's build (PalikaStadium.dress, before the city is built). World coordinates throughout (x east, z south).
*/

/**
 * The wall, set in from the roads' middles (BS Park Lane 5.5 m, Parasuram Vatika and the International Centre Lanes
 * 4.5 m, Palika Stadium Lane 6.5 m): j by the junction, p at Parasuram Vatika Lane, q at the International Centre
 * Lane, r back on Palika Stadium Lane.
 */
const J: P2 = [353.1, -445.6], P: P2 = [272.0, -545.1], Q: P2 = [408.2, -660.3], R: P2 = [513.1, -583.9];
export const STADIUM_RING: P2[] = [J, P, Q, R];
/** the hall's footprint in the map (found by a point in it) */
const HALL_AT: P2 = [356, -503];
/** the pavilion: the map's footprint (28 m along, 8.4 m deep), facing the ground */
const PAV: P2[] = [[354.07, -601.23], [375.44, -619.15], [370.01, -625.61], [348.64, -607.69]];
/** the ground's middle and its radius (the grass) */
const OVAL: P2 = [408, -565], OVAL_R = 50;
/** Gate 1: metres from j along the lane wall, its width */
const GATE_S = 92, GATE_W = 7.2;
/** the side gate: metres from p along the Parasuram Vatika wall, its width */
const SIDE_S = 58, SIDE_W = 4.8;
/** the pavilion's floors: the ground floor's height, the roof terrace's front walkway, its steps (rise, depth), the parapet */
const G_H = 3.3, T_Y = 3.55, STEPS = 5, STEP_H = 0.48, STEP_D = 1.25, PARA_H = 0.6;

type Wall = { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean };

const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: P2) => Math.hypot(a[0], a[1]);
const unit = (a: P2): P2 => { const l = len(a); return [a[0] / l, a[1] / l]; };
const lerp = (a: P2, b: P2, k: number): P2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** the y-turn that makes a box's +x run along (dx, dz) */
const yaw = (dx: number, dz: number) => Math.atan2(-dz, dx);
/** distance from (x, z) to the segment a-b */
const segDist = (x: number, z: number, a: P2, b: P2) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};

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
  /** places to fight from: things that stop a bullet (the trees, the bikes, the generator, the roller, the pillars) */
  readonly cover: P2[] = [];
  /** the ground's middle (world, ground) */
  readonly middle = new THREE.Vector3(OVAL[0], 0, OVAL[1]);
  /** the foot of the pavilion's stair (ground), where it goes up to the roof */
  readonly stairFoot: THREE.Vector3;
  private solid = new Geo();
  private glowMats: THREE.MeshStandardMaterial[] = [];
  /** the pavilion's frame: its middle (ground), along it (+: away from the stair), out of its front into the ground */
  private pO: P2; private pA: P2; private pN: P2; private pL: number; private pD: number;
  private trees: TreeSpot[] = [];

  /** take the map's buildings inside the wall out of the city's build, and the hall (drawn here) */
  static dress(map: MapData): void {
    const hall = map.buildings.find((b) => pointInPoly(HALL_AT[0], HALL_AT[1], b.pts));
    if (hall) hallPts = hall.pts.map((p) => [p[0], p[1]] as P2);
    map.buildings = map.buildings.filter((b) => {
      if (b === hall) return false;
      const cx = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, cz = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
      return !pointInPoly(cx, cz, STADIUM_RING);
    });
  }

  /** inside the wall, or the hall (no city trees there) */
  static ground(): (x: number, z: number) => boolean {
    return (x, z) => pointInPoly(x, z, STADIUM_RING) || (!!hallPts && pointInPoly(x, z, hallPts));
  }

  constructor() {
    // the pavilion's frame from its footprint: the long side along, the front the side toward the ground
    const a = PAV[0], b = PAV[1], c = PAV[2];
    this.pL = len(sub(b, a)); this.pD = len(sub(c, b));
    this.pO = [PAV.reduce((s, p) => s + p[0], 0) / 4, PAV.reduce((s, p) => s + p[1], 0) / 4];
    let along = unit(sub(b, a)), n: P2 = [-along[1], along[0]];
    if ((OVAL[0] - this.pO[0]) * n[0] + (OVAL[1] - this.pO[1]) * n[1] < 0) n = [-n[0], -n[1]];
    // + along: away from its stair, which is at the end on the left as you look at it from the ground
    const left: P2 = [-n[1], n[0]];                         // (looking along -n: its left)
    if (along[0] * left[0] + along[1] * left[1] > 0) along = [-along[0], -along[1]];
    this.pA = along; this.pN = n;
    const sf = this.pAt(-this.pL / 2 - 0.9, this.pD / 2 + 0.6);
    this.stairFoot = new THREE.Vector3(sf[0], 0, sf[1]);

    this.ground();
    this.gate = this.buildGate();
    this.wallRun(J, P, 'railings', []);
    this.wallRun(P, Q, 'railings', [[SIDE_S - SIDE_W / 2 - 0.5, SIDE_S + SIDE_W / 2 + 0.5]]);
    this.wallRun(Q, R, 'plain', []);
    this.wallRun(R, J, 'murals', [this.gateGap()]);
    this.sideGate();
    this.pavilion();
    this.roller();
    this.goals();
    this.floodlights();
    this.insideGate();
    if (hallPts) this.hall(hallPts);
    this.plantTrees();

    const m = new THREE.Mesh(this.solid.build(), litMat({ roughness: 0.85, metalness: 0.1 }));
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    for (const t of makeTrees(this.trees)) this.group.add(t);
    onNightLevel((k) => { for (const g of this.glowMats) g.emissiveIntensity = 0.15 + 2.2 * k; });
  }

  /** a point of the pavilion's frame: `s` along it from its middle, `t` out of its middle toward the ground */
  private pAt(s: number, t: number): P2 {
    return [this.pO[0] + this.pA[0] * s + this.pN[0] * t, this.pO[1] + this.pA[1] * s + this.pN[1] * t];
  }
  /** the depth (t) of the roof terrace's row `row` (0 the front walkway .. STEPS the top), its middle */
  private rowT(row: number): number {
    const front = this.pD / 2 - 0.2 - 0.25;                 // (inside the parapet)
    if (row <= 0) return front - 0.6;
    return front - 1.2 - (row - 0.5) * STEP_D;
  }

  /** a point on the pavilion's roof: `s` metres along it from its middle, `row` 0 the front walkway .. STEPS the top step */
  standAt(s: number, row: number): THREE.Vector3 {
    const r = Math.max(0, Math.min(STEPS, Math.round(row)));
    const [x, z] = this.pAt(s, this.rowT(r));
    return new THREE.Vector3(x, T_Y + r * STEP_H, z);
  }
  /** the way the pavilion faces (its heading: the facing that looks into the ground) */
  get standFacing(): number { return Math.atan2(-this.pN[0], -this.pN[1]); }
  /** in front of the pavilion, on the ground, `out` metres out from its front */
  standFront(s: number, out: number): THREE.Vector3 {
    const [x, z] = this.pAt(s, this.pD / 2 + out);
    return new THREE.Vector3(x, 0, z);
  }

  // ---------------- the ground

  private ground(): void {
    // one canvas over the whole compound: bare earth, the grass worn to dirt in patches, a dirt track round it, paths
    const xs = STADIUM_RING.map((p) => p[0]), zs = STADIUM_RING.map((p) => p[1]);
    const x0 = Math.min(...xs) - 2, x1 = Math.max(...xs) + 2, z0 = Math.min(...zs) - 2, z1 = Math.max(...zs) + 2;
    const S = 2048, kx = S / (x1 - x0), kz = S / (z1 - z0);
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d')!;
    const X = (x: number) => (x - x0) * kx, Z = (z: number) => (z - z0) * kz;
    g.fillStyle = '#7f7556'; g.fillRect(0, 0, S, S);
    // the grass: a green disc, its colour wandering
    g.save();
    g.beginPath(); g.ellipse(X(OVAL[0]), Z(OVAL[1]), (OVAL_R + 16) * kx, (OVAL_R + 16) * kz, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#4f7a34'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      const a = rnd(i * 1.37) * Math.PI * 2, r = Math.sqrt(rnd(i * 2.11)) * (OVAL_R + 16);
      const x = X(OVAL[0] + Math.cos(a) * r), z = Z(OVAL[1] + Math.sin(a) * r), s = (4 + rnd(i * 3.7) * 10) * kx;
      g.fillStyle = ['rgba(98,140,60,0.35)', 'rgba(60,98,38,0.35)', 'rgba(120,130,70,0.3)', 'rgba(80,118,44,0.35)'][i % 4];
      g.beginPath(); g.ellipse(x, z, s, s * (0.5 + rnd(i) * 0.5), rnd(i * 5.3) * 3, 0, Math.PI * 2); g.fill();
    }
    // worn patches of dirt
    for (let i = 0; i < 60; i++) {
      const a = rnd(i * 4.9 + 1) * Math.PI * 2, r = Math.sqrt(rnd(i * 6.3 + 2)) * OVAL_R;
      const x = X(OVAL[0] + Math.cos(a) * r), z = Z(OVAL[1] + Math.sin(a) * r), s = (3 + rnd(i * 7.7) * 9) * kx;
      const grd = g.createRadialGradient(x, z, 0, x, z, s);
      grd.addColorStop(0, 'rgba(160,138,102,0.85)'); grd.addColorStop(0.6, 'rgba(150,130,96,0.5)'); grd.addColorStop(1, 'rgba(150,130,96,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(x, z, s, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // the dirt track round the grass (broken, uneven) and the paths across it
    g.strokeStyle = 'rgba(150,130,96,0.55)'; g.lineCap = 'round';
    for (let i = 0; i < 48; i++) {
      if (rnd(i * 2.9) < 0.18) continue;
      const a0 = i / 48 * Math.PI * 2, a1 = (i + 1) / 48 * Math.PI * 2, r = OVAL_R + 1.5 + (rnd(i) - 0.5) * 2;
      g.lineWidth = (1.4 + rnd(i * 1.3) * 1.2) * kx;
      g.beginPath(); g.moveTo(X(OVAL[0] + Math.cos(a0) * r), Z(OVAL[1] + Math.sin(a0) * r)); g.lineTo(X(OVAL[0] + Math.cos(a1) * r), Z(OVAL[1] + Math.sin(a1) * r)); g.stroke();
    }
    const pf = this.standFront(0, 2), gm = lerp(J, R, GATE_S / len(sub(R, J)));
    for (const [a, b, w] of [[gm, [OVAL[0], OVAL[1]], 2.4], [[pf.x, pf.z], [OVAL[0], OVAL[1]], 1.8], [gm, [pf.x, pf.z], 2.0]] as [P2, P2, number][]) {
      g.lineWidth = w * 0.6 * kx; g.strokeStyle = 'rgba(150,130,96,0.5)';
      g.beginPath(); g.moveTo(X(a[0]), Z(a[1]));
      g.quadraticCurveTo(X((a[0] + b[0]) / 2 + 6), Z((a[1] + b[1]) / 2 - 4), X(b[0]), Z(b[1])); g.stroke();
    }
    // the pitch: a dusty strip, its creases
    const [ax, az] = this.pA, ang = Math.atan2(az * kz, ax * kx);
    g.save(); g.translate(X(OVAL[0]), Z(OVAL[1])); g.rotate(ang);
    g.fillStyle = '#b9a47a'; g.fillRect(-11 * kx, -1.6 * kx, 22 * kx, 3.2 * kx);
    g.fillStyle = 'rgba(240,236,224,0.8)'; for (const e of [-8.8, 8.8]) g.fillRect(e * kx - 1, -1.8 * kx, 3, 3.6 * kx);
    g.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const shape = new THREE.Shape(STADIUM_RING.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, 0.04, 0);
    const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - x0) / (x1 - x0), 1 - (pos.getZ(i) - z0) / (z1 - z0));
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    mesh.receiveShadow = true;
    this.group.add(mesh);
    // stumps at both ends of the pitch
    for (const e of [-10.06, 10.06]) for (const w of [-0.11, 0, 0.11]) this.solid.cyl(OVAL[0] + ax * e - az * w, 0, OVAL[1] + az * e + ax * w, 0.018, 0.71, '#e9dcc0', 5);
  }

  // ---------------- the walls

  /** a ring of four corners: a box `w` along (dx, dz) and `d` across it, about (x, z) */
  private rect(x: number, z: number, w: number, d: number, dx: number, dz: number): P2[] {
    const l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, nx = -uz, nz = ux;
    return [[x - ux * w / 2 - nx * d / 2, z - uz * w / 2 - nz * d / 2], [x + ux * w / 2 - nx * d / 2, z + uz * w / 2 - nz * d / 2],
      [x + ux * w / 2 + nx * d / 2, z + uz * w / 2 + nz * d / 2], [x - ux * w / 2 + nx * d / 2, z - uz * w / 2 + nz * d / 2]];
  }

  /** Gate 1's gap in the lane wall (r to j: metres from r) */
  private gateGap(): [number, number] { const L = len(sub(J, R)); return [L - GATE_S - GATE_W / 2 - 1.2, L - GATE_S + GATE_W / 2 + 1.2]; }

  private wallRun(a: P2, b: P2, kind: 'murals' | 'railings' | 'plain', gaps: [number, number][]): void {
    const d = sub(b, a), L = len(d), [ux, uz] = unit(d);
    const pieces: [number, number][] = [];
    let s0 = 0;
    for (const [g0, g1] of gaps.filter(([g0]) => g0 >= 0).sort((p, q) => p[0] - q[0])) { pieces.push([s0, g0]); s0 = g1; }
    pieces.push([s0, L]);
    const ry = yaw(ux, uz);
    for (const [p0, p1] of pieces) {
      const pl = p1 - p0;
      if (pl < 0.2) continue;
      const cx = a[0] + ux * (p0 + pl / 2), cz = a[1] + uz * (p0 + pl / 2);
      const low = kind === 'plain' ? 2.6 : kind === 'murals' ? 1.6 : 1.3;
      this.solid.box(cx, low / 2, cz, pl, low, 0.3, kind === 'railings' ? '#d8c9a3' : '#e4dccb', ry);
      this.solid.box(cx, low + 0.05, cz, pl, 0.1, 0.36, '#9b9184', ry);
      if (kind === 'murals') this.mural(cx, cz, pl, ry, ux, uz);
      if (kind !== 'plain') {
        // black railings over the wall: bars every 0.14 m, top rail, posts
        const top = low + 1.2;
        this.solid.box(cx, low + 0.25, cz, pl, 0.05, 0.05, '#1b1c1e', ry).box(cx, top, cz, pl, 0.05, 0.05, '#1b1c1e', ry);
        for (let s = p0 + 0.07; s < p1; s += 0.14) this.solid.box(a[0] + ux * s, low + 0.6, a[1] + uz * s, 0.025, 1.2, 0.025, '#1b1c1e', ry);
        for (let s = p0 + 2.5; s < p1; s += 3) this.solid.box(a[0] + ux * s, low + 0.65, a[1] + uz * s, 0.08, 1.3, 0.08, '#1b1c1e', ry);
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
    const [ux, uz] = unit(sub(J, R));                        // along the wall, toward the junction
    const L = len(sub(J, R));
    const mid: P2 = [R[0] + ux * (L - GATE_S), R[1] + uz * (L - GATE_S)];
    let nx = -uz, nz = ux;                                    // into the ground
    if ((OVAL[0] - mid[0]) * nx + (OVAL[1] - mid[1]) * nz < 0) { nx = -nx; nz = -nz; }
    const ry = yaw(ux, uz);
    // the posts, the planters either side (curved stone: stacked boxes), the board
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
    // the name over the gate, on a frame between the posts
    const name = banner(1024, 128, '#f4efe2', '#c9942e', [{ text: 'पालिका स्टेडियम  ·  PALIKA STADIUM', size: 60, color: '#7a2a12', y: 66 }]);
    const np = new THREE.Mesh(new THREE.PlaneGeometry(GATE_W + 0.4, 0.75), bannerMat(name, 0.5));
    np.position.set(mid[0] - nx * 0.2, 3.55, mid[1] - nz * 0.2); np.rotation.y = Math.atan2(-nx, -nz);
    this.group.add(np);
    const back = np.clone(); back.position.set(mid[0] - nx * 0.16, 3.55, mid[1] - nz * 0.16); back.rotation.y = Math.atan2(nx, nz);
    this.group.add(back);
    for (const e of [-1, 1]) this.solid.box(mid[0] + ux * e * GATE_W / 2, 3.4, mid[1] + uz * e * GATE_W / 2, 0.16, 1.2, 0.16, '#5d6166', ry);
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

  // ---------------- the side gate on Parasuram Vatika Lane (the video's: green sheets, sports figures; closed)

  private sideGate(): void {
    const [ux, uz] = unit(sub(Q, P));
    const mid: P2 = [P[0] + ux * SIDE_S, P[1] + uz * SIDE_S];
    let nx = -uz, nz = ux;
    if ((OVAL[0] - mid[0]) * nx + (OVAL[1] - mid[1]) * nz < 0) { nx = -nx; nz = -nz; }
    const ry = yaw(ux, uz);
    // the pillars: clad in patterned tiles (a canvas of small squares), a cap
    const tile = document.createElement('canvas'); tile.width = 128; tile.height = 256;
    const tg = tile.getContext('2d')!;
    tg.fillStyle = '#e6e1d6'; tg.fillRect(0, 0, 128, 256);
    for (let y = 0; y < 256; y += 16) for (let x = 0; x < 128; x += 16) {
      const k = rnd(x * 0.31 + y * 1.7);
      tg.fillStyle = k < 0.35 ? '#5c5a57' : k < 0.6 ? '#8f8a82' : k < 0.8 ? '#bdb6aa' : '#efebe3';
      tg.fillRect(x + 2, y + 2, 12, 12);
      if (k > 0.7) { tg.fillStyle = '#2f2e2c'; tg.fillRect(x + 6, y + 6, 4, 4); }
    }
    const tTex = new THREE.CanvasTexture(tile); tTex.colorSpace = THREE.SRGBColorSpace;
    const tMat = new THREE.MeshStandardMaterial({ map: tTex, roughness: 0.5 });
    for (const e of [-1, 1]) {
      const px = mid[0] + ux * e * (SIDE_W / 2 + 0.3), pz = mid[1] + uz * e * (SIDE_W / 2 + 0.3);
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.0, 0.6), tMat);
      pil.position.set(px, 1.5, pz); pil.rotation.y = ry; pil.castShadow = true;
      this.group.add(pil);
      this.solid.box(px, 3.06, pz, 0.7, 0.12, 0.7, '#d9d3c6', ry);
      this.walls.push({ ring: this.rect(px, pz, 0.6, 0.6, ux, uz), h: 3, base: 0, camH: 3, thin: false, bullet: true });
    }
    // the leaves: green sheet steel in a frame, a rail across, spikes over them; the sports figures (both faces)
    const figs = (kind: 'football' | 'hockey') => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d')!;
      g.fillStyle = '#e8b82a'; g.strokeStyle = '#e8b82a'; g.lineCap = 'round'; g.lineJoin = 'round';
      if (kind === 'football') {
        g.beginPath(); g.arc(150, 40, 20, 0, Math.PI * 2); g.fill();
        g.lineWidth = 30; g.beginPath(); g.moveTo(140, 75); g.lineTo(120, 140); g.stroke();                 // body
        g.lineWidth = 16; g.beginPath(); g.moveTo(60, 90); g.lineTo(140, 78); g.lineTo(190, 120); g.stroke(); // arms
        g.beginPath(); g.moveTo(120, 140); g.lineTo(95, 175); g.lineTo(80, 230); g.stroke();                 // legs
        g.beginPath(); g.moveTo(125, 145); g.lineTo(170, 185); g.stroke();
        g.beginPath(); g.arc(190, 220, 20, 0, Math.PI * 2); g.fill();                                          // ball
      } else {
        g.beginPath(); g.arc(70, 45, 22, 0, Math.PI * 2); g.fill();
        g.lineWidth = 28; g.beginPath(); g.moveTo(85, 85); g.lineTo(180, 95); g.stroke();
        g.lineWidth = 16; g.beginPath(); g.moveTo(180, 95); g.lineTo(130, 160); g.lineTo(220, 165); g.stroke();
        g.beginPath(); g.moveTo(150, 92); g.lineTo(120, 150); g.stroke();
        g.lineWidth = 10; g.beginPath(); g.moveTo(130, 70); g.lineTo(60, 190); g.lineTo(30, 200); g.stroke();
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, roughness: 0.7 });
    };
    const lw = SIDE_W / 2;
    ([[1, 'football'], [-1, 'hockey']] as [number, 'football' | 'hockey'][]).forEach(([e, kind]) => {
      const cx = mid[0] + ux * e * lw / 2, cz = mid[1] + uz * e * lw / 2;
      this.solid.box(cx, 1.25, cz, lw - 0.06, 2.3, 0.06, '#3f6e56', ry);
      this.solid.box(cx, 1.25, cz, lw - 0.06, 0.06, 0.09, '#2f5543', ry);
      this.solid.box(cx, 2.42, cz, lw, 0.06, 0.06, '#2a3f34', ry);
      for (let s = -lw / 2 + 0.08; s < lw / 2; s += 0.15) {
        const x = cx + ux * s, z = cz + uz * s;
        this.solid.box(x, 2.85, z, 0.025, 0.8, 0.025, e > 0 ? '#c9a227' : '#9a9da0', ry);
        this.solid.add(new THREE.ConeGeometry(0.03, 0.1, 4), e > 0 ? '#c9a227' : '#9a9da0', new THREE.Matrix4().makeTranslation(x, 3.3, z));
      }
      this.solid.box(cx, 3.15, cz, lw, 0.04, 0.04, e > 0 ? '#c9a227' : '#9a9da0', ry);
      const mat = figs(kind);
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), mat);
        p.position.set(cx + nx * 0.045 * side, 1.3, cz + nz * 0.045 * side);
        p.rotation.y = Math.atan2(nx * side, nz * side);
        this.group.add(p);
      }
    });
    this.walls.push({ ring: this.rect(mid[0], mid[1], SIDE_W, 0.3, ux, uz), h: 3.2, base: 0, camH: 3.2, thin: true, bullet: true });
    // the ribbed ramp outside
    for (let k = 0; k < 8; k++) {
      const t = 0.5 + k * 0.32, x = mid[0] - nx * t, z = mid[1] - nz * t;
      this.solid.box(x, 0.03, z, SIDE_W + 0.6, 0.05, 0.14, '#a7a29a', ry);
    }
  }

  // ---------------- the pavilion

  private pavilion(): void {
    const L = this.pL, D = this.pD, [ax, az] = this.pA, [nx, nz] = this.pN, ry = yaw(ax, az);
    const at = (s: number, t: number) => this.pAt(s, t);
    const white = '#ece8dd', worn = '#d9d3c4', grey = '#a6a197';
    const box = (s: number, y: number, t: number, w: number, h: number, d: number, col: string) => { const [x, z] = at(s, t); this.solid.box(x, y, z, w, h, d, col, ry); };
    const wall = (s: number, t: number, w: number, d: number, h: number, base = 0, bullet = true) => {
      const [x, z] = at(s, t); this.walls.push({ ring: this.rect(x, z, w, d, ax, az), h, base, camH: h, thin: false, bullet });
    };
    // the ground floor: rooms at the back (their front wall with doors and windows), an open verandah on pillars in front
    const roomT = -0.6;                                       // the rooms' front wall
    box(0, G_H / 2, -D / 2 + 0.15, L, G_H, 0.3, white);       // the back wall
    wall(0, -D / 2 + 0.15, L, 0.4, G_H);
    for (const e of [-1, 1]) { box(e * (L / 2 - 0.15), G_H / 2, 0, 0.3, G_H, D, white); wall(e * (L / 2 - 0.15), 0, 0.4, D, G_H); }
    box(0, G_H / 2, roomT, L - 0.6, G_H, 0.25, worn);
    wall(0, roomT, L - 0.6, 0.35, G_H);
    for (let s = -L / 2 + 2.2; s < L / 2 - 1.5; s += 3.6) {
      const door = Math.round((s + L / 2) / 3.6) % 2 === 0;
      if (door) box(s, 1.05, roomT + 0.14, 1.1, 2.1, 0.04, '#5b4a3a');
      else { box(s, 1.55, roomT + 0.14, 1.3, 1.1, 0.04, '#2b3238'); box(s, 1.55, roomT + 0.16, 1.3, 0.05, 0.05, '#cfc9bb'); }
    }
    box(0, 0.08, D / 4, L, 0.16, D / 2 + 0.6, '#b3ada1');      // the verandah's plinth
    for (let s = -L / 2 + 0.4; s <= L / 2 - 0.4 + 1e-6; s += (L - 0.8) / 7) {
      box(s, G_H / 2, D / 2 - 0.3, 0.4, G_H, 0.4, white);
      wall(s, D / 2 - 0.3, 0.45, 0.45, G_H);
      const [cx, cz] = at(s, D / 2 + 1.2);
      if (Math.abs(s) < L / 2 - 1) this.cover.push([cx, cz]);
    }
    // the slab, and the front band with the name over the verandah (it is the roof's parapet)
    box(0, G_H + 0.125, 0, L, 0.25, D, grey);
    box(0, (G_H + T_Y + 0.2) / 2, D / 2 - 0.12, L + 0.1, T_Y + 0.2 - G_H, 0.24, white);
    for (const y of [T_Y + 0.55, T_Y + PARA_H + 0.35]) box(0, y, D / 2 - 0.12, L, 0.05, 0.05, '#9da2a6');
    for (let s = -L / 2 + 0.2; s < L / 2; s += 1.2) box(s, T_Y + 0.55, D / 2 - 0.12, 0.05, 0.75, 0.05, '#9da2a6');
    wall(0, D / 2 - 0.12, L, 0.3, T_Y + PARA_H + 0.35, T_Y, false);
    const sign = banner(2048, 160, '#f4f2ec', '#f4f2ec', [{ text: 'NAGAR NIGAM KANPUR', size: 112, color: '#2d4a78', y: 86 }]);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.62, 0.62), bannerMat(sign, 0.25));
    const [sx, sz] = at(L * 0.08, D / 2 + 0.01);
    sp.position.set(sx, G_H + 0.5, sz); sp.rotation.y = Math.atan2(nx, nz);
    this.group.add(sp);
    // the roof terrace: the front walkway, then STEPS concrete steps up to the back, a railing at the back
    const front = D / 2 - 0.45;
    const stepT = (k: number) => front - 1.2 - k * STEP_D;     // the front edge of step k (k from 0)
    for (let k = 0; k < STEPS; k++) {
      const t0 = stepT(k + 1), t1 = stepT(k), top = T_Y + (k + 1) * STEP_H;
      const tb = k === STEPS - 1 ? -D / 2 + 0.3 : t0;         // (the top step runs to the back)
      box(0, (top + G_H) / 2, (tb + t1) / 2, L - 0.6, top - G_H, t1 - tb, k % 2 ? '#bdb7aa' : '#c6c0b3');
      box(0, top - 0.02, t1 - 0.03, L - 0.6, 0.05, 0.08, '#a19b8f');
    }
    const railT = -D / 2 + 0.3, topY = T_Y + STEPS * STEP_H;
    box(0, topY + 0.5, railT, L - 0.6, 0.05, 0.05, '#9da2a6');
    box(0, topY + 1.0, railT, L - 0.6, 0.05, 0.05, '#9da2a6');
    for (let s = -L / 2 + 0.3; s < L / 2 - 0.2; s += 1.6) box(s, topY + 0.5, railT, 0.05, 1.0, 0.05, '#9da2a6');
    wall(0, railT, L - 0.6, 0.2, topY + 1.05, topY, false);
    // the terrace's ends: low walls, open at the west end's back for the stair
    for (const e of [-1, 1]) {
      const t0 = e < 0 ? -D / 2 + 2.0 : -D / 2, t1 = D / 2;
      box(e * (L / 2 - 0.15), (T_Y + topY + 0.9) / 2, (t0 + t1) / 2, 0.3, topY + 0.9 - T_Y, t1 - t0, white);
      wall(e * (L / 2 - 0.15), (t0 + t1) / 2, 0.35, t1 - t0, topY + 0.9, T_Y);
    }
    // the outside stair at the west end: from the ground at the front up along the end wall to the top step's level
    const sS = -L / 2 - 0.9, sW = 1.4, s0 = D / 2 + 0.2, s1 = -D / 2 + 1.0, run = s0 - s1;
    const n = Math.ceil(topY / 0.19), rise = topY / n, dt = run / n;
    for (let k = 0; k < n; k++) {
      const tk = s0 - (k + 0.5) * dt, y = (k + 1) * rise;
      box(sS, y / 2, tk, sW, y, dt + 0.01, k % 2 ? '#bab4a7' : '#c3bdb0');
    }
    box(sS, topY / 2, (s1 + (-D / 2)) / 2, sW, topY, s1 + D / 2, '#c3bdb0');   // the landing at the top
    // its railing on the outside, rising with it
    const r0 = at(sS - sW / 2 + 0.05, s0), r1 = at(sS - sW / 2 + 0.05, s1);
    this.solid.rod(new THREE.Vector3(r0[0], 1.0, r0[1]), new THREE.Vector3(r1[0], topY + 1.0, r1[1]), 0.03, '#9da2a6', 5);
    for (let k = 0; k <= 6; k++) {
      const t = s0 - run * k / 6, [x, z] = at(sS - sW / 2 + 0.05, t), y = topY * k / 6;
      this.solid.rod(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 1.0, z), 0.025, '#9da2a6', 4);
    }
    wall(sS - sW / 2 - 0.05, (s0 + s1) / 2, 0.1, run, 1.0, 0, false);
    // underfoot: the roof (front walkway, the steps, the top), the stair and its landing
    const { pO: [ox, oz] } = this;
    const local = (x: number, z: number): [number, number] => { const dx = x - ox, dz = z - oz; return [dx * ax + dz * az, dx * nx + dz * nz]; };
    this.floors.push((x, z) => {
      const [s, t] = local(x, z);
      if (Math.abs(s) <= L / 2 - 0.3 && t >= -D / 2 + 0.2 && t <= front) {
        if (t >= stepT(0)) return T_Y;
        for (let k = 0; k < STEPS; k++) if (t >= stepT(k + 1) || k === STEPS - 1) return T_Y + (k + 1) * STEP_H;
      }
      if (Math.abs(s - sS) <= sW / 2 && t <= s0 && t >= -D / 2) {
        if (t <= s1) return topY;
        const k = Math.min(n - 1, Math.floor((s0 - t) / dt));
        return (k + 1) * rise;
      }
      // the gap between the landing and the top step (through the end wall's opening)
      if (s >= -L / 2 - 0.2 && s <= -L / 2 + 0.4 && t >= -D / 2 + 0.2 && t <= -D / 2 + 2.0) return topY;
      return null;
    });
  }

  // ---------------- the roller and the goals

  private roller(): void {
    const [x, z] = this.pAt(this.pL / 2 - 3, this.pD / 2 + 4.5), [ax, az] = this.pA, ry = yaw(ax, az);
    const P = (s: number, t: number): P2 => [x + ax * s + this.pN[0] * t, z + az * s + this.pN[1] * t];
    // the drum across the front, the body and seat behind it, painted yellow; a canopy on poles
    const drum = new THREE.CylinderGeometry(0.55, 0.55, 1.5, 18).rotateZ(Math.PI / 2);
    const [dx, dz] = P(0, 1.1);
    this.solid.add(drum, '#d8a326', new THREE.Matrix4().makeRotationY(ry).setPosition(dx, 0.55, dz));
    const [bx, bz] = P(0, -0.3);
    this.solid.box(bx, 0.75, bz, 1.3, 0.9, 1.8, '#e0ae2a', ry);
    const [wx, wz] = P(0, -1.0);
    const wheel = new THREE.CylinderGeometry(0.42, 0.42, 1.5, 16).rotateZ(Math.PI / 2);
    this.solid.add(wheel, '#2f3133', new THREE.Matrix4().makeRotationY(ry).setPosition(wx, 0.42, wz));
    const [sx, sz] = P(0, -0.6);
    this.solid.box(sx, 1.45, sz, 0.5, 0.08, 0.45, '#2b2b2b', ry);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 0.6], [1, 0.6]]) { const [px, pz] = P(i * 0.6, j); this.solid.box(px, 1.75, pz, 0.05, 1.3, 0.05, '#3b3d40', ry); }
    const [cx, cz] = P(0, -0.2);
    this.solid.box(cx, 2.42, cz, 1.5, 0.05, 1.9, '#e0ae2a', ry);
    this.walls.push({ ring: this.rect(bx, bz, 1.6, 3.2, ax, az), h: 1.4, base: 0, camH: 0, thin: false, bullet: true });
    const [kx, kz] = P(1.6, 0); this.cover.push([kx, kz]);
  }

  private goals(): void {
    // two football goals at the ends of the ground, along the pavilion's line (white tubes, a net of thin bars)
    const [ax, az] = this.pA;
    for (const e of [-1, 1]) {
      const r = OVAL_R - 6, x = OVAL[0] + ax * e * r, z = OVAL[1] + az * e * r;
      const w = 7.3, h = 2.44, d = 1.6;
      const across: P2 = [-az, ax], back: P2 = [ax * e, az * e];
      const p = (u: number, v: number, y: number) => new THREE.Vector3(x + across[0] * u + back[0] * v, y, z + across[1] * u + back[1] * v);
      for (const u of [-w / 2, w / 2]) {
        this.solid.rod(p(u, 0, 0), p(u, 0, h), 0.06, '#f4f4f0', 6);
        this.solid.rod(p(u, 0, h), p(u, d * 0.5, h), 0.04, '#d8d8d2', 4).rod(p(u, d * 0.5, h), p(u, d, 0), 0.04, '#d8d8d2', 4);
      }
      this.solid.rod(p(-w / 2, 0, h), p(w / 2, 0, h), 0.06, '#f4f4f0', 6);
      this.solid.rod(p(-w / 2, d, 0), p(w / 2, d, 0), 0.04, '#d8d8d2', 4);
      for (let u = -w / 2 + 0.5; u < w / 2; u += 0.5) this.solid.rod(p(u, 0, h), p(u, d, 0), 0.008, '#e8e8e2', 3);
    }
  }

  // ---------------- floodlights

  private floodlights(): void {
    const [ax, az] = this.pA;
    for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      // diagonals of the ground, as far out as the wall allows, clear of the pavilion and the hall
      const dx = (ax * u - az * v) / Math.SQRT2, dz = (az * u + ax * v) / Math.SQRT2;
      let r = OVAL_R + 12, x = 0, z = 0, ok = false;
      for (; r > OVAL_R + 1; r -= 0.5) {
        x = OVAL[0] + dx * r; z = OVAL[1] + dz * r;
        if (this.inside(x, z, 4) && !this.nearPavilion(x, z, 4) && !(hallPts && this.nearPoly(x, z, hallPts, 5))) { ok = true; break; }
      }
      if (!ok) continue;
      const H = 26;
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
      const lx = x + (OVAL[0] - x) * 0.25, lz = z + (OVAL[1] - z) * 0.25;
      this.lightSources.push({ x: lx, y: 18, z: lz, color: new THREE.Color('#fff1d8'), intensity: 2600, range: 90 });
    }
  }

  /** inside the wall, `margin` m clear of it */
  private inside(x: number, z: number, margin: number): boolean {
    if (!pointInPoly(x, z, STADIUM_RING)) return false;
    for (let i = 0; i < 4; i++) if (segDist(x, z, STADIUM_RING[i], STADIUM_RING[(i + 1) % 4]) < margin) return false;
    return true;
  }
  private nearPavilion(x: number, z: number, margin: number): boolean {
    const dx = x - this.pO[0], dz = z - this.pO[1];
    const s = dx * this.pA[0] + dz * this.pA[1], t = dx * this.pN[0] + dz * this.pN[1];
    return s > -this.pL / 2 - 2.5 - margin && s < this.pL / 2 + margin && Math.abs(t) < this.pD / 2 + margin;
  }
  private nearPoly(x: number, z: number, pts: P2[], margin: number): boolean {
    if (pointInPoly(x, z, pts)) return true;
    for (let i = 0; i < pts.length; i++) if (segDist(x, z, pts[i], pts[(i + 1) % pts.length]) < margin) return true;
    return false;
  }

  // ---------------- inside the gate: the bikes, the generator, the guard's table

  private insideGate(): void {
    const g = this.gate, ux = g.along.x, uz = g.along.z, nx = g.inward.x, nz = g.inward.z;
    const at = (s: number, t: number): P2 => [g.mid.x + ux * s + nx * t, g.mid.z + uz * s + nz * t];
    // the generator: a green box on skids, its exhaust
    const [gx, gz] = at(-12, 3.2), ry = yaw(ux, uz);
    this.solid.box(gx, 0.95, gz, 3.6, 1.7, 1.5, '#2f8a5a', ry).box(gx, 0.08, gz, 3.8, 0.16, 1.6, '#3a3c3e', ry);
    for (let k = -1; k <= 1; k++) { const [vx, vz] = at(-12 + k * 1.0, 3.2 - 0.76); this.solid.box(vx, 1.1, vz, 0.7, 0.9, 0.02, '#246d47', ry); }
    const [ex, ez] = at(-13.6, 3.2); this.solid.cyl(ex, 1.8, ez, 0.08, 0.8, '#55585b', 8);
    this.walls.push({ ring: this.rect(gx, gz, 3.8, 1.6, ux, uz), h: 1.8, base: 0, camH: 0, thin: false, bullet: true });
    this.cover.push(at(-12, 5.2));
    // the guard's table and chair, by the gate on the junction's side
    const [tx, tz] = at(6.2, 2.0);
    this.solid.box(tx, 0.74, tz, 1.2, 0.05, 0.7, '#7a5a3a', ry);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [lx, lz] = at(6.2 + i * 0.55, 2.0 + j * 0.3); this.solid.box(lx, 0.37, lz, 0.05, 0.74, 0.05, '#5a4a3a', ry); }
    const [cx, cz] = at(7.4, 2.4); this.solid.box(cx, 0.45, cz, 0.45, 0.05, 0.45, '#2f5d9e', ry).box(cx, 0.7, cz + 0.2, 0.45, 0.5, 0.04, '#2f5d9e', ry);
    // a row of parked motorcycles along the wall, away from the junction (models loaded after the rest)
    const spots: { x: number; z: number; h: number; kind: string }[] = [];
    for (let k = 0; k < 10; k++) {
      const [bx, bz] = at(-17 - k * 1.05, 1.2);
      spots.push({ x: bx, z: bz, h: Math.atan2(nx, nz) + 0.35 + (rnd(k * 3.7) - 0.5) * 0.2, kind: rnd(k * 1.9) < 0.3 ? 'enfield_lod' : 'pulsar_lod' });
    }
    const [r0x, r0z] = at(-17 - 4.5 * 1.05, 1.2);
    this.walls.push({ ring: this.rect(r0x, r0z, 10 * 1.05, 1.8, ux, uz), h: 1.1, base: 0, camH: 0, thin: false, bullet: true });
    this.cover.push(at(-19, 3.0), at(-24, 3.0));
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

  // ---------------- the trees round the inside of the wall

  private plantTrees(): void {
    const g = this.gate;
    let i = 0;
    for (let e = 0; e < 4; e++) {
      const a = STADIUM_RING[e], b = STADIUM_RING[(e + 1) % 4], L = len(sub(b, a)), [ux, uz] = unit(sub(b, a));
      let nx = -uz, nz = ux;
      const m = lerp(a, b, 0.5);
      if ((OVAL[0] - m[0]) * nx + (OVAL[1] - m[1]) * nz < 0) { nx = -nx; nz = -nz; }
      for (let s = 6; s < L - 6; s += 9 + rnd(e * 17 + s) * 4) {
        const t = 3.5 + rnd(s * 1.3 + e) * 2.5, x = a[0] + ux * s + nx * t, z = a[1] + uz * s + nz * t;
        if (!this.inside(x, z, 2.5)) continue;
        if (Math.hypot(x - OVAL[0], z - OVAL[1]) < OVAL_R + 3) continue;
        if (Math.hypot(x - g.mid.x, z - g.mid.z) < 30) continue;          // (the way in, the bikes, the generator)
        if (this.nearPavilion(x, z, 4)) continue;
        if (hallPts && this.nearPoly(x, z, hallPts, 7)) continue;
        if (this.lightSources.some((l) => Math.hypot(l.x - x, l.z - z) < 8)) continue;
        const h = rnd(i * 7.3 + 0.5), kind = h < 0.45 ? TREE.neem : h < 0.7 ? TREE.avenue : h < 0.85 ? TREE.eucalyptus : TREE.small;
        this.trees.push([x, z, rnd(i * 3.1 + 0.2), kind]);
        this.walls.push({ ring: this.rect(x, z, 0.6, 0.6, 1, 0), h: 4, base: 0, camH: 0, thin: false, bullet: true });
        if (i % 2 === 0) this.cover.push([x + nx * 0.2 - (OVAL[0] - x) * 0.02, z + nz * 0.2 - (OVAL[1] - z) * 0.02]);
        i++;
      }
    }
  }

  // ---------------- the hall (the Sportz Hub)

  private hall(pts: P2[]): void {
    const H = 12.8, LOW = 4.4;
    const cxh = pts.reduce((s, p) => s + p[0], 0) / pts.length, czh = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    // its front: the edge facing Palika Stadium Lane (away from the ground, toward the lane's side of the wall);
    // its side to the ground: the edge facing the ground's middle
    const laneN = (() => { const [ux, uz] = unit(sub(J, R)); let nx = -uz, nz = ux; if ((OVAL[0] - J[0]) * nx + (OVAL[1] - J[1]) * nz > 0) { nx = -nx; nz = -nz; } return [nx, nz]; })();
    let fi = 0, gi = 0, bf = -Infinity, bg = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const ox = mx - cxh, oz = mz - czh, ol = Math.hypot(ox, oz);
      const kf = (ox * laneN[0] + oz * laneN[1]) / ol;
      const tx = OVAL[0] - mx, tz = OVAL[1] - mz, kg = (ox * tx + oz * tz) / ol / Math.hypot(tx, tz);
      if (kf > bf) { bf = kf; fi = i; }
      if (kg > bg) { bg = kg; gi = i; }
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ry = yaw(ux, uz);
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      let ox = -uz, oz = ux;
      if ((mx - cxh) * ox + (mz - czh) * oz < 0) { ox = -ox; oz = -oz; }
      // cream walls, grey bands at the floors, orange lines along them (as the video's side of it)
      this.solid.box(mx, LOW / 2, mz, L, LOW, 0.5, '#d7ccb2', ry);
      this.solid.box(mx, (LOW + H) / 2, mz, L, H - LOW, 0.4, '#e2d8c0', ry);
      for (const y of [LOW, 8.6]) {
        this.solid.box(mx + ox * 0.25, y, mz + oz * 0.25, L, 0.9, 0.12, '#626a72', ry);
        this.solid.box(mx + ox * 0.33, y + 0.5, mz + oz * 0.33, L, 0.1, 0.05, '#d9672b', ry);
      }
      this.solid.box(mx + ox * 0.25, H - 0.3, mz + oz * 0.25, L, 0.6, 0.12, '#626a72', ry);
      for (let s = -L / 2 + 3; s < L / 2 - 2; s += 6) {
        this.solid.box(mx + ux * s + ox * 0.22, 2.0, mz + uz * s + oz * 0.22, 1.4, 2.4, 0.05, '#6b5440', ry);
        this.solid.box(mx + ux * s + ox * 0.22, 6.6, mz + uz * s + oz * 0.22, 1.6, 1.4, 0.05, '#3a434c', ry);
      }
      this.walls.push({ ring: this.rect(mx, mz, L, 0.6, ux, uz), h: H, base: 0, camH: H, thin: false });
      if (i === fi || i === gi) {
        // yellow V struts across both floors
        for (let s = -L / 2 + 2; s < L / 2 - 4; s += 5) {
          const p0 = new THREE.Vector3(mx + ux * s + ox * 0.6, 0.6, mz + uz * s + oz * 0.6);
          const p1 = new THREE.Vector3(mx + ux * (s + 2.5) + ox * 0.45, H - 0.6, mz + uz * (s + 2.5) + oz * 0.45);
          const p2 = new THREE.Vector3(mx + ux * (s + 5) + ox * 0.6, 0.6, mz + uz * (s + 5) + oz * 0.6);
          this.solid.rod(p0, p1, 0.12, '#e0a526', 6).rod(p1, p2, 0.12, '#e0a526', 6);
        }
      }
      if (i === gi) {
        // the side to the ground: a walkway with a railing along the first floor, the AC units over it, and a low
        // white railing fence a few metres out
        this.solid.box(mx + ox * 1.0, LOW + 0.05, mz + oz * 1.0, L - 1, 0.2, 1.6, '#8c9296', ry);
        this.solid.box(mx + ox * 1.75, LOW + 1.05, mz + oz * 1.75, L - 1, 0.05, 0.05, '#c9ccce', ry);
        for (let s = -L / 2 + 1; s < L / 2 - 1; s += 1.5) this.solid.box(mx + ux * s + ox * 1.75, LOW + 0.55, mz + uz * s + oz * 1.75, 0.04, 1.0, 0.04, '#c9ccce', ry);
        for (let s = -L / 2 + 2; s < L / 2 - 2; s += 2.2) {
          this.solid.box(mx + ux * s + ox * 0.55, 9.7, mz + uz * s + oz * 0.55, 0.9, 0.6, 0.35, '#eeeeea', ry);
          this.solid.cyl(mx + ux * s + ox * 0.74, 9.7 - 0.22, mz + uz * s + oz * 0.74, 0.2, 0.44, '#5a5d60', 10);
        }
        const fo = 5.5;
        for (let s = -L / 2; s <= L / 2; s += 2.5) this.solid.box(mx + ux * s + ox * fo, 0.5, mz + uz * s + oz * fo, 0.06, 1.0, 0.06, '#e8e8e4', ry);
        for (const y of [0.45, 0.95]) this.solid.box(mx + ox * fo, y, mz + oz * fo, L, 0.05, 0.05, '#e8e8e4', ry);
        this.walls.push({ ring: this.rect(mx + ox * fo, mz + oz * fo, L, 0.12, ux, uz), h: 1.0, base: 0, camH: 0, thin: true });
      }
      if (i !== fi) continue;
      // the front: the white arc over the entrance, the gold board, the doors
      const R = 9.5, ax0 = mx + ux * (L * 0.12) + ox * 3.2, az0 = mz + uz * (L * 0.12) + oz * 3.2;
      for (let k = 0; k < 28; k++) {
        const a0 = Math.PI * k / 28, a1 = Math.PI * (k + 1) / 28;
        const p = new THREE.Vector3(ax0 + ux * Math.cos(a0) * R, Math.sin(a0) * R * 1.25, az0 + uz * Math.cos(a0) * R);
        const q = new THREE.Vector3(ax0 + ux * Math.cos(a1) * R, Math.sin(a1) * R * 1.25, az0 + uz * Math.cos(a1) * R);
        const mid = p.clone().add(q).multiplyScalar(0.5), d = q.clone().sub(p);
        const seg = new THREE.BoxGeometry(d.length() + 0.05, 1.6, 0.6);
        const right = d.clone().normalize(), out = new THREE.Vector3(ox, 0, oz), up = out.clone().cross(right).normalize();
        const m = new THREE.Matrix4().makeBasis(right, up, out).setPosition(mid);
        this.solid.add(seg, '#f1f1ee', m);
      }
      const name = banner(1024, 160, '#c9942e', '#8a5a14', [{ text: 'कानपुर नगर निगम', size: 92, color: '#5a1f0e', y: 84 }]);
      const np = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.4), bannerMat(name, 0.6));
      np.position.set(mx - ux * (L * 0.18) + ox * 0.32, 3.2, mz - uz * (L * 0.18) + oz * 0.32);
      np.rotation.y = Math.atan2(ox, oz);
      this.group.add(np);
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
