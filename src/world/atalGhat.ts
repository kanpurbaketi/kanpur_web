import * as THREE from 'three';
import { banner, Geo, rnd } from './geo';
import { LEVEL } from './ganga';
import type { MapData, P2 } from './types';

/*
 Atal Ghat, on the Ganga's west bank below the barrage (stage 3, plans/14-stage3-srinivas.md), from the user's video:
   - the gate: an orange arch on two pillars, "अटल घाट" across it, a trident on each pillar and dolphins in the arch's
     corners, set in a low railed wall; the police chowki beside it, the parking in front;
   - inside, a paved promenade along the river with raised planters painted red, yellow, blue and green, young trees,
     benches, a steel railing at the river's edge;
   - the ghat's steps: a broad flight down to the water, each riser painted a colour (red, yellow, blue, green), steel
     railings on the sides; beside it the red-and-yellow aarti building with a railed roof;
   - a round blue viewing platform out over the water; boats tied at the foot of the steps (the wooden ones under orange
     canopies, two white speedboats);
   - the tea stall (the story starts there): a tin-roofed stall, a kettle on the stove, kulhads, two benches facing the river.
 Local frame: u along the bank (southward, downstream), v out toward the river; (0, 0) on the water's edge in front of the
 steps. The ground is at 0 back to v = 0; the river's bank falls away past it (src/world/ganga.ts), except under the
 steps, which go down to the water as one solid flight (steep: the river is deep in front of them).
*/
const RISE = 0.3, TREAD = 0.55, STEPS = 21;           // down to LEVEL - 0.3
const U0 = -12, U1 = 22;                               // the steps' sides
const GATE_V = -40, PARK_V = -64;
const ORANGE = '#e0602a', CREAM = '#ece4d2';

export class AtalGhat {
  readonly group = new THREE.Group();
  readonly walls: { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean }[] = [];
  readonly floors: ((x: number, z: number) => number | null)[] = [];
  /** along the bank (u) and out to the river (v), and the frame's origin on the edge */
  readonly a: P2; readonly n: P2; readonly o: P2;
  private ry: number;
  private boats: { m: THREE.Object3D; ph: number; y: number }[] = [];
  private t = 0;

  /** the story's places, in world (x, z) */
  readonly spots: {
    /** the tea stall's counter front, and the benches where the friends sit (each [x, z, facing]) */
    tea: P2; benches: [number, number, number][];
    /** the top of the steps (mid), and where they go into the water */
    stepsTop: P2; stepsFoot: P2;
    /** the gate (on the parking side), the parking's middle, where the scooter stands */
    gate: P2; parking: P2; scooter: [number, number, number];
  };

  /** from the map: the river's edge near the landmark atal_ghat, fitted to a line */
  static fromMap(map: MapData, rings: P2[][]): AtalGhat | null {
    const g = map.landmarks.atal_ghat;
    if (!g || !rings.length) return null;
    const near: P2[] = [];
    for (const r of rings) for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      for (let k = 0; k <= 10; k++) {
        const x = a[0] + (b[0] - a[0]) * k / 10, z = a[1] + (b[1] - a[1]) * k / 10;
        if (Math.hypot(x - g[0], z - g[1]) < 85) near.push([x, z]);
      }
    }
    if (near.length < 4) return null;
    let mx = 0, mz = 0;
    for (const [x, z] of near) { mx += x; mz += z; }
    mx /= near.length; mz /= near.length;
    let sxx = 0, sxz = 0, szz = 0;
    for (const [x, z] of near) { sxx += (x - mx) ** 2; sxz += (x - mx) * (z - mz); szz += (z - mz) ** 2; }
    const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz);
    let a: P2 = [Math.cos(ang), Math.sin(ang)];
    if (a[1] < 0) a = [-a[0], -a[1]];                 // u runs south (downstream)
    let n: P2 = [-a[1], a[0]];
    // n points at the water: the side the landmark is not on
    if ((g[0] - mx) * n[0] + (g[1] - mz) * n[1] > 0) n = [-n[0], -n[1]];
    // the origin: the landmark's foot on the line, 20 m on downstream (the steps stand south of the gate)
    const k = (g[0] - mx) * a[0] + (g[1] - mz) * a[1] + 20;
    return new AtalGhat([mx + a[0] * k, mz + a[1] * k], a, n);
  }

  constructor(o: P2, a: P2, n: P2) {
    this.o = o; this.a = a; this.n = n;
    this.ry = Math.atan2(-a[1], a[0]);
    const P = (u: number, v: number): P2 => this.at(u, v);
    this.spots = {
      tea: P(-24, -18), benches: [[...P(-28, -12), this.face(0, 1)], [...P(-21, -12), this.face(0, 1)]],
      stepsTop: P((U0 + U1) / 2, -1), stepsFoot: P((U0 + U1) / 2, STEPS * TREAD),
      gate: P(2, GATE_V - 3), parking: P(4, (GATE_V + PARK_V) / 2), scooter: [...P(-8, GATE_V - 5), this.face(-1, 0)],
    };
    this.build();
  }

  at(u: number, v: number): P2 { return [this.o[0] + this.a[0] * u + this.n[0] * v, this.o[1] + this.a[1] * u + this.n[1] * v]; }
  local(x: number, z: number): P2 {
    const rx = x - this.o[0], rz = z - this.o[1];
    return [rx * this.a[0] + rz * this.a[1], rx * this.n[0] + rz * this.n[1]];
  }
  /** a facing (rotation.y, the game's: 0 looks down +z) along frame direction (du, dv) */
  face(du: number, dv: number): number {
    const x = this.a[0] * du + this.n[0] * dv, z = this.a[1] * du + this.n[1] * dv;
    return Math.atan2(x, z);
  }
  /** the river is deep right at the steps (no mud bank in front of them) */
  steep(x: number, z: number): boolean {
    const [u, v] = this.local(x, z);
    return u > U0 - 1 && u < U1 + 1 && v > -12 && v < STEPS * TREAD + 10;      // (inland too: the river's depth grid is 8 m)
  }
  /** the promenade, inland of the edge: solid ground (the river's outline wanders in under it) */
  land(x: number, z: number): boolean {
    const [u, v] = this.local(x, z);
    return u > -62 && u < 70 && v > PARK_V - 8 && v < 0;
  }
  /** the ghat's grounds (the city keeps its houses and trees off them) */
  grounds(x: number, z: number): boolean {
    const [u, v] = this.local(x, z);
    return u > -62 && u < 70 && v > PARK_V - 8 && v < 30;
  }

  private box(g: Geo, u: number, v: number, y0: number, y1: number, lu: number, lv: number, c: string): void {
    const [x, z] = this.at(u, v);
    g.box(x, (y0 + y1) / 2, z, lu, y1 - y0, lv, c, this.ry);
  }
  private v3(u: number, v: number, y: number): THREE.Vector3 { const [x, z] = this.at(u, v); return new THREE.Vector3(x, y, z); }
  private ring(u0: number, u1: number, v0: number, v1: number) { return [this.at(u0, v0), this.at(u1, v0), this.at(u1, v1), this.at(u0, v1)] as P2[]; }

  private build(): void {
    const g = new Geo(), steel = new Geo(), paint = new Geo();
    // ---- the grounds: the parking (concrete), the promenade (red and grey tiles in a big check), a path to the gate
    this.box(g, 4, (GATE_V + PARK_V) / 2, 0, 0.04, 70, -PARK_V + GATE_V, '#a7a194');
    this.group.add(this.paving(-50, 60, GATE_V + 0.2, -0.5));
    // the promenade's river edge: a solid coping from the paving to the top step, down to the bed (no gap to fall in)
    this.box(g, 5, -0.25, -10.6, 0.06, 110, 0.5, CREAM);
    // ---- the riverside railing (stainless, three rails), open over the steps; a low kerb under it
    for (const [u0, u1] of [[-50, U0], [U1, 60]] as [number, number][]) {
      this.box(g, (u0 + u1) / 2, -0.3, 0, 0.3, u1 - u0, 0.35, CREAM);
      for (let u = u0; u <= u1; u += 2) this.box(steel, u, -0.3, 0.3, 1.25, 0.06, 0.06, '#d9dde0');
      for (const y of [0.65, 0.95, 1.22]) this.box(steel, (u0 + u1) / 2, -0.3, y, y + 0.05, u1 - u0, 0.05, '#d9dde0');
      this.walls.push({ ring: this.ring(u0, u1, -0.5, -0.1), h: 1.25, base: 0, camH: 0, thin: true });
    }
    // ---- the steps: each a solid block down to the bed, its riser painted
    const RISERS = ['#c8352c', '#e7b52c', '#2f6db3', '#3d9a4a', '#efe9dc'];
    for (let k = 0; k < STEPS; k++) {
      const top = -(k + 1) * RISE, v0 = k * TREAD;
      this.box(g, (U0 + U1) / 2, v0 + TREAD / 2, -10.6, top, U1 - U0, TREAD, k % 2 ? '#cfc8b8' : '#c4bcab');
      this.box(paint, (U0 + U1) / 2, v0 + 0.01, top, top + RISE, U1 - U0, 0.03, RISERS[k % RISERS.length]);
    }
    // the side walls of the flight, stepped down with it, and their railings
    for (const u of [U0 - 0.4, U1 + 0.4]) {
      for (let k = 0; k < STEPS; k += 1) this.box(g, u, k * TREAD + TREAD / 2, -10.6, -(k + 1) * RISE + 0.6, 0.8, TREAD, CREAM);
      for (let k = 0; k <= STEPS; k += 3) this.box(steel, u, k * TREAD, -k * RISE + 0.6 - RISE, -k * RISE + 1.5 - RISE, 0.06, 0.06, '#d9dde0');
      steel.rod(this.v3(u, 0, 1.5), this.v3(u, STEPS * TREAD, 1.5 - STEPS * RISE), 0.03, '#d9dde0', 5);
      this.walls.push({ ring: this.ring(u - 0.4, u + 0.4, 0, STEPS * TREAD), h: 2, base: -7, camH: 0, thin: true });
    }
    // a middle handrail down the flight
    for (const u of [(U0 + U1) / 2 - 6, (U0 + U1) / 2 + 6]) {
      for (let k = 1; k < STEPS; k += 4) this.box(steel, u, k * TREAD, -(k + 1) * RISE, -(k + 1) * RISE + 0.95, 0.05, 0.05, '#d9dde0');
      steel.rod(this.v3(u, TREAD, 0.6), this.v3(u, (STEPS - 1) * TREAD, 0.65 - STEPS * RISE), 0.025, '#d9dde0', 5);
    }
    // walkable: the flight
    this.floors.push((x, z) => {
      const [u, v] = this.local(x, z);
      if (u < U0 || u > U1 || v < 0 || v > STEPS * TREAD) return null;
      return -(Math.floor(v / TREAD) + 1) * RISE;
    });
    // ---- the aarti building (downstream of the steps): two floors, yellow with red bands, a railed roof
    {
      const u0 = U1 + 4, u1 = U1 + 24, v0 = -22, v1 = -6;
      this.box(g, (u0 + u1) / 2, (v0 + v1) / 2, 0, 3.3, u1 - u0, v1 - v0, '#e9c33f');
      this.box(g, (u0 + u1) / 2, (v0 + v1) / 2, 3.3, 3.6, u1 - u0 + 0.4, v1 - v0 + 0.4, '#c8352c');
      this.box(g, (u0 + u1) / 2, (v0 + v1) / 2 - 1, 3.6, 6.6, u1 - u0, v1 - v0 - 2, '#e9c33f');
      this.box(g, (u0 + u1) / 2, (v0 + v1) / 2 - 1, 6.6, 6.9, u1 - u0 + 0.4, v1 - v0 - 1.6, '#c8352c');
      this.box(g, (u0 + u1) / 2, v1 + 0.02, 0, 0.7, u1 - u0, 0.05, '#2f6db3');
      for (let u = u0 + 2; u < u1 - 1; u += 3) {
        this.box(paint, u, v1 + 0.04, 1.0, 2.6, 1.4, 0.04, u % 2 ? '#7b3fa0' : '#3d9a4a');      // painted panels (murals)
        this.box(paint, u, v1 - 1.96, 4.2, 5.8, 1.2, 0.04, '#5a3a2a');                          // upstairs doors
      }
      for (let u = u0; u <= u1; u += 1.5) this.box(steel, u, v1 - 0.1, 3.6, 4.6, 0.05, 0.05, '#d9dde0');
      this.box(steel, (u0 + u1) / 2, v1 - 0.1, 4.55, 4.62, u1 - u0, 0.06, '#d9dde0');
      for (let u = u0; u <= u1; u += 1.5) this.box(steel, u, v1 - 2.1, 6.9, 7.9, 0.05, 0.05, '#d9dde0');
      this.box(steel, (u0 + u1) / 2, v1 - 2.1, 7.85, 7.92, u1 - u0, 0.06, '#d9dde0');
      // the striped plinth steps in front, down to the promenade
      for (let k = 0; k < 4; k++) this.box(paint, (u0 + u1) / 2, v1 + 0.4 + k * 0.4, 0, 0.6 - k * 0.15, u1 - u0, 0.4, RISERS[k]);
      this.walls.push({ ring: this.ring(u0, u1, v0, v1), h: 7, base: 0, camH: 7, thin: false, bullet: true });
    }
    // ---- the viewing platform: round, blue, out over the water on columns
    {
      const pu = -32, pv = 4, R = 4.2;
      const [cx, cz] = this.at(pu, pv);
      g.cyl(cx, -0.45, cz, R, 0.45, '#d8d2c2', 24);
      paint.cyl(cx, 0, cz, R - 0.3, 0.07, '#e3a33a', 24);
      for (let k = 0; k < 24; k++) {
        const t = ((k + 0.5) / 24) * Math.PI * 2;
        if (Math.cos(t) * this.n[0] + Math.sin(t) * this.n[1] < -0.6) continue;       // open on the land side
        const x = cx + Math.cos(t) * (R - 0.1), z = cz + Math.sin(t) * (R - 0.1);
        paint.box(x, 0.5, z, 1.15, 1.0, 0.22, '#3b8fd0', -t + Math.PI / 2);
      }
      for (const [du, dv] of [[-2.4, -1], [2.4, -1], [-2.4, 2.4], [2.4, 2.4], [0, 3.4]]) {
        const [x, z] = this.at(pu + du, pv + dv);
        g.cyl(x, -10.6, z, 0.35, 10.2, CREAM, 10);
      }
      this.floors.push((x, z) => (Math.hypot(x - cx, z - cz) < R - 0.2 ? 0 : null));
      for (let k = 0; k < 24; k++) {
        const t0 = (k / 24) * Math.PI * 2, t1 = ((k + 1) / 24) * Math.PI * 2;
        const back = Math.cos((t0 + t1) / 2) * this.n[0] + Math.sin((t0 + t1) / 2) * this.n[1] < -0.6;   // open on the land side
        if (back) continue;
        const r0 = R - 0.25, r1 = R + 0.05;
        this.walls.push({ ring: [[cx + Math.cos(t0) * r0, cz + Math.sin(t0) * r0], [cx + Math.cos(t1) * r0, cz + Math.sin(t1) * r0], [cx + Math.cos(t1) * r1, cz + Math.sin(t1) * r1], [cx + Math.cos(t0) * r1, cz + Math.sin(t0) * r1]], h: 1, base: 0, camH: 0, thin: true });
      }
    }
    // ---- planters: raised beds in bright paint, hedges on top; a few young trees
    const PL = ['#c8352c', '#e7b52c', '#2f6db3', '#3d9a4a'];
    let i = 0;
    for (let u = -46; u < 56; u += 9) for (const v of [-30, -19]) {
      if (u > -30 && u < -14 && v === -19) continue;            // the tea stall's corner
      if (u > U1 + 2 && u < U1 + 26) continue;                 // the aarti building
      const c = PL[i++ % 4], w = 3.6, d = 1.4;
      this.box(paint, u, v, 0, 0.45, w, d, c);
      this.box(paint, u, v, 0.45, 0.5, w + 0.12, d + 0.12, '#efe9dc');
      this.box(g, u, v, 0.5, 0.85, w - 0.3, d - 0.3, '#3f6b2c');
      if (i % 3 === 0) {
        const [x, z] = this.at(u, v);
        g.cyl(x, 0.5, z, 0.08, 2.4, '#6b5440', 6);
        g.sphere(x, 3.3, z, 1.2, '#4e7a34', 1, 0.85, 1);
      }
    }
    // lamp posts along the promenade
    for (let u = -46; u < 60; u += 14) {
      const [x, z] = this.at(u, -3);
      steel.cyl(x, 0.06, z, 0.07, 4.2, '#2d3135', 8);
      steel.sphere(x, 4.4, z, 0.25, '#f1efe6');
    }
    // ---- the boundary: a low wall with a railing along the parking, the gate in it
    for (const [u0, u1] of [[-55, -3], [7, 64]] as [number, number][]) {
      this.box(g, (u0 + u1) / 2, GATE_V, 0, 0.7, u1 - u0, 0.35, CREAM);
      for (let u = u0; u < u1; u += 0.5) this.box(steel, u, GATE_V, 0.7, 1.6, 0.04, 0.04, '#2f6db3');
      this.box(steel, (u0 + u1) / 2, GATE_V, 1.58, 1.64, u1 - u0, 0.06, '#2f6db3');
      this.walls.push({ ring: this.ring(u0, u1, GATE_V - 0.2, GATE_V + 0.2), h: 1.6, base: 0, camH: 0, thin: true });
    }
    for (const u of [-55, 64]) this.walls.push({ ring: this.ring(u - 0.2, u + 0.2, GATE_V, -0.3), h: 1.6, base: 0, camH: 0, thin: true });
    for (const u of [-55, 64]) {
      this.box(g, u, GATE_V / 2, 0, 0.7, 0.35, -GATE_V, CREAM);
      this.box(steel, u, GATE_V / 2, 1.58, 1.64, 0.06, -GATE_V, '#2f6db3');
    }
    this.gateArch();
    this.chowki(steel);
    this.teaStall(g, steel);
    // benches facing the river (by the stall: the story's)
    for (const [bu, bv] of [[-28, -12], [-21, -12], [6, -8], [38, -27]]) {
      this.box(g, bu, bv, 0.38, 0.46, 2.2, 0.5, '#7a5236');
      this.box(g, bu, bv - 0.25, 0.46, 0.9, 2.2, 0.08, '#7a5236');
      for (const du of [-0.9, 0.9]) this.box(g, bu + du, bv, 0, 0.38, 0.08, 0.45, '#3a3a3a');
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const m = new THREE.Mesh(g.build(), mat);
    m.castShadow = m.receiveShadow = true;
    const pm = new THREE.Mesh(paint.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    pm.receiveShadow = true;
    const sm = new THREE.Mesh(steel.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.7 }));
    sm.castShadow = true;
    this.group.add(m, pm, sm);
    this.addBoats();
  }

  /** the promenade's paving: small grey tiles in a dull red border pattern, worn */
  private paving(u0: number, u1: number, v0: number, v1: number): THREE.Mesh {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d')!;
    const T = 32;                                  // a 0.5 m tile, the texture 4 m across
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const border = i === 0 || j === 0;
      const k = 0.92 + rnd(i * 13 + j * 7) * 0.12;
      const [r, g, b] = border ? [150, 92, 76] : [176, 171, 160];
      x.fillStyle = `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`;
      x.fillRect(i * T, j * T, T, T);
      x.strokeStyle = 'rgba(70,60,50,0.35)';
      x.lineWidth = 1.5;
      x.strokeRect(i * T + 0.5, j * T + 0.5, T - 1, T - 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const W = u1 - u0, D = v1 - v0;
    tex.repeat.set(W / 4, D / 4);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    const [x0, z0] = this.at((u0 + u1) / 2, (v0 + v1) / 2);
    m.position.set(x0, 0.06, z0);
    m.rotation.set(-Math.PI / 2, this.ry, 0, 'YXZ');
    m.receiveShadow = true;
    return m;
  }

  /** the gate: two orange pillars and an arch, the name across it, a trident on each pillar, dolphins in the corners */
  private gateArch(): void {
    const W = 10, H = 6.6, c = document.createElement('canvas');
    c.width = 640; c.height = 420;
    const x = c.getContext('2d')!;
    const sx = 64;           // px per m
    x.clearRect(0, 0, 640, 420);
    // the frame: pillars and the head, the arch's underside cut in scallops
    x.fillStyle = ORANGE;
    x.fillRect(0, 0, 640, 140);
    x.fillRect(0, 0, 1.25 * sx, 420);
    x.fillRect(640 - 1.25 * sx, 0, 1.25 * sx, 420);
    x.globalCompositeOperation = 'destination-out';
    x.beginPath();
    x.moveTo(1.25 * sx, 420); x.lineTo(1.25 * sx, 170);
    x.quadraticCurveTo(1.6 * sx, 150, 2.1 * sx, 150);
    for (let k = 0; k < 5; k++) { const a = 2.1 * sx + k * 1.16 * sx; x.quadraticCurveTo(a + 0.58 * sx, 105, a + 1.16 * sx, 150); }
    x.quadraticCurveTo(640 - 1.6 * sx, 150, 640 - 1.25 * sx, 170); x.lineTo(640 - 1.25 * sx, 420);
    x.closePath(); x.fill();
    x.globalCompositeOperation = 'source-over';
    // the roof's red rim and a darker band
    x.fillStyle = '#b8401c'; x.fillRect(0, 0, 640, 14);
    x.fillStyle = '#f2ece0'; x.fillRect(0, 14, 640, 4);
    // the name
    x.fillStyle = '#ffffff';
    x.font = "bold 92px 'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',sans-serif";
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('अटल', 200, 78);
    x.fillText('घाट', 440, 78);
    x.font = "bold 26px 'Noto Sans Devanagari','Kohinoor Devanagari',sans-serif";
    x.fillText('कानपुर', 580, 118);
    // tridents on the pillars
    x.strokeStyle = '#ffffff'; x.lineWidth = 6;
    for (const px of [40, 600]) {
      x.beginPath(); x.moveTo(px, 380); x.lineTo(px, 190);
      x.moveTo(px - 22, 205); x.quadraticCurveTo(px - 22, 240, px, 245); x.quadraticCurveTo(px + 22, 240, px + 22, 205);
      x.stroke();
      x.fillStyle = '#ffffff';
      x.beginPath(); x.arc(px, 300, 8, 0, Math.PI * 2); x.fill();
    }
    // dolphins in the arch's top corners
    x.fillStyle = '#7fb6de';
    for (const [px, flip] of [[120, 1], [520, -1]] as [number, number][]) {
      x.save(); x.translate(px, 128); x.scale(flip, 1);
      x.beginPath(); x.moveTo(-34, 10); x.quadraticCurveTo(-10, -26, 30, -6); x.quadraticCurveTo(40, 2, 28, 4);
      x.quadraticCurveTo(0, -4, -26, 16); x.lineTo(-38, 22); x.closePath(); x.fill();
      x.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 });
    const [gx, gz] = this.at(2, GATE_V);
    for (const dv of [-0.36, 0.36]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
      const [px, pz] = this.at(2, GATE_V + dv);
      plane.position.set(px, H / 2, pz);
      plane.rotation.y = this.face(0, dv < 0 ? -1 : 1);
      plane.castShadow = true;
      this.group.add(plane);
    }
    // the pillars' and the head's bulk between the two faces
    const g = new Geo();
    this.box(g, 2 - W / 2 + 0.62, GATE_V, 0, H, 1.25, 0.7, ORANGE);
    this.box(g, 2 + W / 2 - 0.62, GATE_V, 0, H, 1.25, 0.7, ORANGE);
    this.box(g, 2, GATE_V, H - 2.15, H, W, 0.7, ORANGE);
    this.box(g, 2, GATE_V, H, H + 0.2, W + 0.6, 1.2, '#b8401c');
    const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    m.castShadow = true;
    this.group.add(m);
    for (const du of [-W / 2 + 0.62, W / 2 - 0.62]) this.walls.push({ ring: this.ring(2 + du - 0.62, 2 + du + 0.62, GATE_V - 0.35, GATE_V + 0.35), h: H, base: 0, camH: H, thin: false, bullet: true });
    void gx; void gz;
  }

  /** the police chowki by the gate: a small cabin, blue and white, its board */
  private chowki(steel: Geo): void {
    const g = new Geo();
    const u = 12, v = GATE_V - 4;
    this.box(g, u, v, 0, 2.7, 3.2, 2.6, '#f1eee6');
    this.box(g, u, v, 0, 0.6, 3.25, 2.65, '#2f6db3');
    this.box(g, u, v, 2.7, 2.95, 3.6, 3.0, '#c8352c');
    this.box(g, u - 0.6, v - 1.31, 0, 2.1, 0.9, 0.04, '#6b4a30');
    this.box(steel, u + 0.8, v - 1.32, 1.1, 1.9, 0.9, 0.03, '#9fc2d8');
    const tex = banner(512, 128, '#c8352c', '#ffffff', [{ text: 'पुलिस चौकी  अटल घाट', size: 54, color: '#ffffff', y: 66 }]);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.75), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    const [sx, sz] = this.at(u, v - 1.34);
    sign.position.set(sx, 3.4, sz);
    sign.rotation.y = this.face(0, -1);
    this.box(g, u, v - 1.3, 2.95, 3.85, 3.1, 0.06, '#ffffff');
    this.group.add(new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })), sign);
    this.walls.push({ ring: this.ring(u - 1.6, u + 1.6, v - 1.3, v + 1.3), h: 3, base: 0, camH: 3, thin: false, bullet: true });
  }

  /** the tea stall: a tin-roofed counter, the stove and kettle, kulhads stacked, a board */
  private teaStall(g: Geo, steel: Geo): void {
    const u = -24, v = -20;
    this.box(g, u, v - 1.2, 0, 1.0, 3.0, 1.2, '#6f4a2e');                // the counter (facing the river)
    this.box(g, u, v - 1.2, 1.0, 1.05, 3.1, 1.3, '#cfc7b4');
    this.box(g, u, v - 2.6, 0, 2.3, 3.0, 0.1, '#7d6a52');                // the back
    for (const du of [-1.45, 1.45]) for (const dv of [-0.6, -2.6]) this.box(steel, u + du, v + dv, 0, 2.5, 0.07, 0.07, '#5a5f63');
    // the tin roof, sloped down toward the river
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.04, 3.0), new THREE.MeshStandardMaterial({ color: '#8b9396', metalness: 0.6, roughness: 0.5 }));
    const [rx, rz] = this.at(u, v - 1.3);
    roof.position.set(rx, 2.5, rz);
    roof.rotation.set(0, this.ry, 0);
    roof.rotateX(-0.12);
    roof.castShadow = true;
    this.group.add(roof);
    // the stove, the kettle, kulhads
    const [sx, sz] = this.at(u + 0.8, v - 1.2);
    steel.cyl(sx, 1.05, sz, 0.18, 0.18, '#2a2a2a', 10);
    steel.cyl(sx, 1.23, sz, 0.13, 0.2, '#b7b9b6', 10, 0.1);
    steel.rod(new THREE.Vector3(sx + 0.12, 1.35, sz), new THREE.Vector3(sx + 0.24, 1.42, sz), 0.015, '#b7b9b6', 4);
    for (let k = 0; k < 9; k++) {
      const [kx, kz] = this.at(u - 1.0 + (k % 3) * 0.12, v - 1.0 + Math.floor(k / 3) * 0.12);
      g.cyl(kx, 1.05, kz, 0.035, 0.08, '#a8552e', 7, 0.045);
    }
    const tex = banner(512, 160, '#f2c230', '#c8352c', [{ text: 'चाय  ☕', size: 70, color: '#8a1d12', y: 60 }, { text: 'गंगा किनारे वाली', size: 34, color: '#3a2a1a', y: 122 }]);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    const [bx, bz] = this.at(u, v - 0.55);
    sign.position.set(bx, 2.15, bz);
    sign.rotation.y = this.face(0, 1);
    this.group.add(sign);
    this.walls.push({ ring: this.ring(u - 1.5, u + 1.5, v - 2.65, v - 0.55), h: 2.5, base: 0, camH: 2.5, thin: false, bullet: true });
  }

  /** boats tied at the foot of the steps: wooden ones with orange canopies, two white speedboats */
  private addBoats(): void {
    const wood = (canopy: string) => {
      const g = new Geo();
      g.box(0, 0.25, 0, 1.7, 0.5, 6.2, '#2f8a4e');
      g.box(0, 0.52, 0, 1.75, 0.08, 6.3, '#e7b52c');
      g.box(0, 0.35, 3.3, 0.9, 0.5, 0.6, '#2f8a4e');
      g.box(0, 0.35, -3.3, 0.9, 0.5, 0.6, '#2f8a4e');
      for (const z of [-2, 0, 2]) g.box(0, 0.55, z, 1.6, 0.06, 0.35, '#7a5236');
      for (const [x, z] of [[-0.75, -2.2], [0.75, -2.2], [-0.75, 2.2], [0.75, 2.2]]) g.cyl(x, 0.55, z, 0.03, 1.5, '#e8e2d2', 5);
      g.box(0, 2.08, 0, 1.8, 0.06, 4.8, canopy);
      g.box(0, 1.95, 0, 1.82, 0.22, 4.82, '#e7b52c');
      return g;
    };
    const speed = () => {
      const g = new Geo();
      g.box(0, 0.3, 0, 1.6, 0.6, 4.6, '#f2f2ee');
      g.add(new THREE.ConeGeometry(0.8, 1.4, 4), '#f2f2ee', new THREE.Matrix4().makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationZ(Math.PI / 4)).setPosition(0, 0.3, 2.95));
      g.box(0, 0.62, -1.9, 0.5, 0.5, 0.4, '#222426');
      g.box(0, 0.7, 0.6, 1.0, 0.35, 0.08, '#9fc2d8');
      return g;
    };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    const put = (geo: Geo, u: number, v: number, turn: number, ph: number) => {
      const m = new THREE.Mesh(geo.build(), mat);
      const [x, z] = this.at(u, v);
      m.position.set(x, LEVEL - 0.25, z);
      m.rotation.y = this.face(Math.cos(turn), Math.sin(turn));
      m.castShadow = true;
      this.group.add(m);
      this.boats.push({ m, ph, y: LEVEL - 0.25 });
    };
    put(wood('#e46a24'), U0 - 3, STEPS * TREAD + 3, 0.15, 0);
    put(wood('#e15a1e'), U0 - 5.5, STEPS * TREAD + 4, 0.3, 1.3);
    put(speed(), U1 + 2, STEPS * TREAD + 3, -0.1, 2.1);
    put(speed(), U1 + 4.5, STEPS * TREAD + 4.5, -0.25, 0.7);
    void rnd;
  }

  update(dt: number): void {
    this.t += dt;
    for (const b of this.boats) {
      b.m.position.y = b.y + Math.sin(this.t * 1.3 + b.ph) * 0.05;
      b.m.rotation.z = Math.sin(this.t * 0.9 + b.ph) * 0.025;
    }
  }
}
