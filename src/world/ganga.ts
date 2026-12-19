import * as THREE from 'three';
import { grimeMat } from './grime';
import { makeWater } from './water';
import { pointInPoly, signedArea, type MapData, type P2 } from './types';

/*
 The Ganga at Atal Ghat (stage 3: plans/14-stage3-srinivas.md). The city draws water flat at the ground; the river here has
 to be deep enough to swim in, dive under and fall into from the barrage, so it is its own:
   - the big water polygons of the map (the river, not the ponds) are taken out of map.water (the city leaves a hole in
     its ground there: CityOpts.holes);
   - the bed: a height field on a grid (GRID m) over the river, 0 at the edge, the bank sloping to the water's level about
     BANK m in, then on down to the bed (mud banks, as at the ghat);
   - the surface: the polygons at LEVEL, seen from below too (under water);
   - heightAt(x, z) is the ground there (collide.ts World.ground): walkers go down the bank, swimmers float over it.
*/
export const LEVEL = -6;          // the water's surface, below the road (the barrage stands over it, the ghat's steps go down to it)
const BED = -10.5;                // the bed out in the river
const BANK = 14;                  // m in from the edge where the slope reaches the water
const GRID = 8;
const BIG = 60000;                // m²: a water polygon at least this big is the river

export class Ganga {
  readonly group = new THREE.Group();
  /** the river's outlines (the city's ground has holes there) */
  readonly rings: P2[][];
  private x0 = 0; private z0 = 0; private nx = 0; private nz = 0;
  private h: Float32Array = new Float32Array(0);
  readonly water: THREE.Mesh;

  /** takes the river out of map.water (before the city is built) */
  static take(map: MapData): P2[][] {
    const rings: P2[][] = [];
    // OSM's river runs on for kilometres: cut to the city's ground (the map's bounds and the margin the city lays)
    const [x0, z0, x1, z1] = map.bounds, M = 280;
    map.water = map.water.filter((w) => {
      if (Math.abs(signedArea(w.pts)) < BIG) return true;
      const r = clipRect(w.pts, x0 - M, z0 - M, x1 + M, z1 + M);
      if (r.length > 2) rings.push(r);
      return false;
    });
    return rings;
  }

  /** `steep`: where the river is deep right to its edge (the barrage's faces, the ghat's steps): no mud bank there */
  /** `flow`: the current (m/s in x and z): which way the ripples drift */
  constructor(rings: P2[][], private steep: (x: number, z: number) => boolean = () => false, private flow: P2 = [0.5, 0.38]) {
    this.rings = rings;
    this.buildField();
    this.group.add(this.bedMesh());
    this.water = this.surface();
    this.group.add(this.water);
  }

  /** the depth profile: d m in from the edge */
  private static profile(d: number): number {
    if (d <= 0) return 0;
    if (d < BANK) { const k = d / BANK; return LEVEL * Math.pow(k, 0.85) - 0.4 * k; }
    return Math.max(BED, LEVEL - 0.4 - (d - BANK) * 0.3);      // out of your depth a few metres on
  }

  private inside(x: number, z: number): boolean {
    for (const r of this.rings) if (pointInPoly(x, z, r)) return true;
    return false;
  }

  /** the shore in short pieces (≤ 4 m), less the steep ones: what the banks slope away from (x0, z0, x1, z1 each) */
  readonly shore: number[] = [];

  /** distance to the nearest piece of shore */
  private edge(x: number, z: number): number {
    let best = Infinity;
    const e = this.shore;
    for (let i = 0; i < e.length; i += 4) {
      const ax = e[i], az = e[i + 1], dx = e[i + 2] - ax, dz = e[i + 3] - az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
      const ex = ax + dx * t - x, ez = az + dz * t - z;
      const d = ex * ex + ez * ez;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  private buildField(): void {
    for (const r of this.rings) for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
      for (let k = 0; k < n; k++) {
        const x0 = a[0] + (b[0] - a[0]) * k / n, z0 = a[1] + (b[1] - a[1]) * k / n;
        const x1 = a[0] + (b[0] - a[0]) * (k + 1) / n, z1 = a[1] + (b[1] - a[1]) * (k + 1) / n;
        if (!this.steep((x0 + x1) / 2, (z0 + z1) / 2)) this.shore.push(x0, z0, x1, z1);
      }
    }
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const r of this.rings) for (const [x, z] of r) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    this.x0 = Math.floor(x0 / GRID) * GRID - GRID; this.z0 = Math.floor(z0 / GRID) * GRID - GRID;
    this.nx = Math.ceil((x1 - this.x0) / GRID) + 2; this.nz = Math.ceil((z1 - this.z0) / GRID) + 2;
    this.h = new Float32Array(this.nx * this.nz);
    // far from the edge the distance is not needed exactly: a coarse pass first, the exact one near the edge
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const x = this.x0 + i * GRID, z = this.z0 + j * GRID;
      this.h[j * this.nx + i] = this.inside(x, z) ? NaN : 0;
    }
    // inside: the distance in, by a chamfer sweep from the edge cells (exact distance where it matters, near the edge)
    const d = new Float32Array(this.nx * this.nz).fill(Infinity);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const k = j * this.nx + i;
      if (!Number.isNaN(this.h[k])) { d[k] = this.steep(this.x0 + i * GRID, this.z0 + j * GRID) ? BANK + 30 : 0; continue; }
      const nearOut = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [-3, 0], [0, 3], [0, -3]]
        .some(([a, b]) => { const ii = i + a, jj = j + b; return ii < 0 || jj < 0 || ii >= this.nx || jj >= this.nz || !Number.isNaN(this.h[jj * this.nx + ii]); });
      if (nearOut) d[k] = this.edge(this.x0 + i * GRID, this.z0 + j * GRID);
    }
    const D1 = GRID, D2 = GRID * Math.SQRT2;
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const k = j * this.nx + i;
      if (i > 0) d[k] = Math.min(d[k], d[k - 1] + D1);
      if (j > 0) d[k] = Math.min(d[k], d[k - this.nx] + D1);
      if (i > 0 && j > 0) d[k] = Math.min(d[k], d[k - this.nx - 1] + D2);
      if (i < this.nx - 1 && j > 0) d[k] = Math.min(d[k], d[k - this.nx + 1] + D2);
    }
    for (let j = this.nz - 1; j >= 0; j--) for (let i = this.nx - 1; i >= 0; i--) {
      const k = j * this.nx + i;
      if (i < this.nx - 1) d[k] = Math.min(d[k], d[k + 1] + D1);
      if (j < this.nz - 1) d[k] = Math.min(d[k], d[k + this.nx] + D1);
      if (i < this.nx - 1 && j < this.nz - 1) d[k] = Math.min(d[k], d[k + this.nx + 1] + D2);
      if (i > 0 && j < this.nz - 1) d[k] = Math.min(d[k], d[k + this.nx - 1] + D2);
    }
    for (let k = 0; k < d.length; k++) {
      if (!Number.isNaN(this.h[k])) { this.h[k] = 0; continue; }
      const x = this.x0 + (k % this.nx) * GRID, z = this.z0 + Math.floor(k / this.nx) * GRID;
      // steep: deep right there (the barrage's faces, the ghat's steps go down into it)
      this.h[k] = this.steep(x, z) ? Math.min(Ganga.profile(d[k]), LEVEL - 3) : Ganga.profile(d[k]);
    }
  }

  /** the ground at (x, z): the bank or the bed in the river, 0 elsewhere */
  heightAt(x: number, z: number): number {
    const fx = (x - this.x0) / GRID, fz = (z - this.z0) / GRID;
    const i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= this.nx - 1 || j >= this.nz - 1) return 0;
    const u = fx - i, v = fz - j, n = this.nx, H = this.h;
    const a = H[j * n + i], b = H[j * n + i + 1], c = H[(j + 1) * n + i], e = H[(j + 1) * n + i + 1];
    if (a === 0 && b === 0 && c === 0 && e === 0) return 0;
    if (!this.inside(x, z)) return 0;
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
  }

  /** whether (x, z) is on the river (its outline) */
  onRiver(x: number, z: number): boolean { return this.inside(x, z); }

  /** the bank and bed: the grid's cells with any corner in the river; corners outside sit just under the ground */
  private bedMesh(): THREE.Mesh {
    const n = this.nx, pos: number[] = [], col: number[] = [], idx: number[] = [];
    const vid = new Int32Array(this.nx * this.nz).fill(-1);
    const mud = new THREE.Color('#857a66'), wet = new THREE.Color('#5d5545'), deep = new THREE.Color('#3a3a30'), c = new THREE.Color();
    const vert = (i: number, j: number) => {
      const k = j * n + i;
      if (vid[k] >= 0) return vid[k];
      const h = this.h[k];
      const y = h === 0 ? -0.03 : h;
      pos.push(this.x0 + i * GRID, y, this.z0 + j * GRID);
      const t = Math.min(1, -h / -LEVEL);
      c.copy(mud).lerp(wet, t);
      if (h < LEVEL) c.lerp(deep, Math.min(1, (LEVEL - h) / 3));
      col.push(c.r, c.g, c.b);
      vid[k] = pos.length / 3 - 1;
      return vid[k];
    };
    for (let j = 0; j < this.nz - 1; j++) for (let i = 0; i < n - 1; i++) {
      const H = this.h;
      if (H[j * n + i] === 0 && H[j * n + i + 1] === 0 && H[(j + 1) * n + i] === 0 && H[(j + 1) * n + i + 1] === 0) continue;
      const a = vert(i, j), b = vert(i + 1, j), cc = vert(i, j + 1), d = vert(i + 1, j + 1);
      idx.push(a, cc, b, b, cc, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // silt: patchy, cracked where it has dried, the river's line on it
    const m = new THREE.Mesh(g, grimeMat({ vertexColors: true, roughness: 0.97 }, { dirt: 0.8, streak: 0, crack: 0.8, grain: 0.7, water: LEVEL }));
    m.receiveShadow = true;
    m.name = 'ganga_bed';
    return m;
  }

  /** the river's face at LEVEL: grey-green, the sky in it; both sides (seen from under water) */
  private surface(): THREE.Mesh {
    const shapes = this.rings.map((r) => new THREE.Shape(r.map(([x, z]) => new THREE.Vector2(x, -z))));
    const g = new THREE.ShapeGeometry(shapes);
    g.rotateX(-Math.PI / 2);
    g.translate(0, LEVEL, 0);
    // the bed's depth as a map (a cell to a texel), for the water's colour and the froth at its edge
    const MAX = 6, data = new Uint8Array(this.nx * this.nz);
    for (let k = 0; k < data.length; k++) data[k] = Math.round(Math.max(0, Math.min(1, (LEVEL - this.h[k]) / MAX)) * 255);
    const tex = new THREE.DataTexture(data, this.nx, this.nz, THREE.RedFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    // (a texel's centre is its grid point: the rectangle is half a cell wider all round)
    const rect: [number, number, number, number] = [this.x0 - GRID / 2, this.z0 - GRID / 2, this.x0 + (this.nx - 0.5) * GRID, this.z0 + (this.nz - 0.5) * GRID];
    const mat = makeWater({ depth: { tex, rect, max: MAX }, flow: this.flow, both: true });
    const m = new THREE.Mesh(g, mat);
    m.name = 'ganga_water';
    m.renderOrder = 1;
    return m;
  }

  /** the current: the ripples drift with it */
  update(_dt: number): void { /* (the water runs by its own clock: water.ts waterTime) */ }
}

/** a polygon cut to a rectangle (Sutherland-Hodgman) */
function clipRect(poly: P2[], x0: number, z0: number, x1: number, z1: number): P2[] {
  const edge = (pts: P2[], inside: (p: P2) => boolean, cut: (a: P2, b: P2) => P2): P2[] => {
    const out: P2[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[i];
      if (inside(b)) { if (!inside(a)) out.push(cut(a, b)); out.push(b); } else if (inside(a)) out.push(cut(a, b));
    }
    return out;
  };
  const atX = (x: number) => (a: P2, b: P2): P2 => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])];
  const atZ = (z: number) => (a: P2, b: P2): P2 => [a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]), z];
  let r = edge(poly, (p) => p[0] >= x0, atX(x0));
  r = edge(r, (p) => p[0] <= x1, atX(x1));
  r = edge(r, (p) => p[1] >= z0, atZ(z0));
  return edge(r, (p) => p[1] <= z1, atZ(z1));
}
