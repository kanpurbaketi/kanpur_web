import * as THREE from 'three';
import type { P2 } from './types';
import { pondMask } from './ground';

/*
 The lakes and ponds (the map's water: the Moti Jheel's two lakes, Harsh Nagar's tanks) are water, not walls: he wades
 in and, once it is deep, swims (ramu.ts swimFrame, as in the Ganga). Under each one a bed shelves down from the edge
 to a couple of metres; the ground is cut away over it (ground.ts: the pond mask), the surface stays where it was.
 People and vehicles still keep out (collide.ts: the water's edge stops them, not him).
*/

/** the water's face (city.ts draws it 8 cm up) */
export const POND_LEVEL = 0.08;
const DMAX = 2.6;        // m: the deepest
const SHELF = 0.42;      // m down per m out from the edge
const MIN_RES = 0.5;     // m: the depth's grid (coarser for a big water)

interface Grid { x0: number; z0: number; nx: number; nz: number; res: number; d: Float32Array }   // depth (m) inside, -1 outside

export class Ponds {
  readonly group = new THREE.Group();
  private grids: Grid[] = [];

  /** `bounds`: the map's own [x0, z0, x1, z1]: water that runs on past it (a river, a canal) is only made that far */
  constructor(polys: P2[][], bounds?: [number, number, number, number]) {
    let mx0 = Infinity, mz0 = Infinity, mx1 = -Infinity, mz1 = -Infinity;
    for (const pts of polys) {
      if (pts.length < 3) continue;
      const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
      let x0 = Math.min(...xs) - 2, z0 = Math.min(...zs) - 2, x1 = Math.max(...xs) + 2, z1 = Math.max(...zs) + 2;
      if (bounds) { x0 = Math.max(x0, bounds[0] - 90); z0 = Math.max(z0, bounds[1] - 90); x1 = Math.min(x1, bounds[2] + 90); z1 = Math.min(z1, bounds[3] + 90); }
      if (x1 - x0 < 1 || z1 - z0 < 1) continue;
      // (a big water is kept on a coarser grid: half a metre over a kilometre of river is millions of cells)
      const RES = Math.max(MIN_RES, Math.sqrt(((x1 - x0) * (z1 - z0)) / 400_000));
      mx0 = Math.min(mx0, x0); mz0 = Math.min(mz0, z0); mx1 = Math.max(mx1, x1); mz1 = Math.max(mz1, z1);
      const nx = Math.ceil((x1 - x0) / RES) + 1, nz = Math.ceil((z1 - z0) / RES) + 1, d = new Float32Array(nx * nz);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const x = x0 + i * RES, z = z0 + j * RES;
        d[j * nx + i] = inside(pts, x, z) ? 0.05 + Math.min(DMAX, edgeDist(pts, x, z) * SHELF) : -1;
      }
      const g: Grid = { x0, z0, nx, nz, res: RES, d };
      this.grids.push(g);
      this.group.add(bedMesh(g));
    }
    if (!this.grids.length) return;
    // the mask: where the ground is cut away (a little inside the edge: the bank's mud shows at the waterline)
    const RES = Math.max(MIN_RES, Math.max(mx1 - mx0, mz1 - mz0) / 2048);
    const W = Math.ceil((mx1 - mx0) / RES), H = Math.ceil((mz1 - mz0) / RES), px = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) px[j * W + i] = this.depth(mx0 + (i + 0.5) * RES, mz0 + (j + 0.5) * RES) > 0.06 ? 255 : 0;
    const tex = new THREE.DataTexture(px, W, H, THREE.RedFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    pondMask.tex.value = tex;
    pondMask.rect.value.set(mx0, mz0, mx0 + W * RES, mz0 + H * RES);
    pondMask.on.value = 1;
  }

  /** depth of water at (x, z) (bilinear), -1 outside every pond */
  private depth(x: number, z: number): number {
    for (const g of this.grids) {
      const fx = (x - g.x0) / g.res, fz = (z - g.z0) / g.res;
      if (fx < 0 || fz < 0 || fx >= g.nx - 1 || fz >= g.nz - 1) continue;
      const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, d = g.d, n = g.nx;
      const a = d[j * n + i], b = d[j * n + i + 1], c = d[(j + 1) * n + i], e = d[(j + 1) * n + i + 1];
      if (a < 0 && b < 0 && c < 0 && e < 0) continue;
      const k = (q: number) => Math.max(q, 0);
      const dd = (k(a) * (1 - u) + k(b) * u) * (1 - v) + (k(c) * (1 - u) + k(e) * u) * v;
      if (Math.max(a, b, c, e) < 0 || (a < 0 || b < 0 || c < 0 || e < 0) && dd < 0.05) continue;
      return dd;
    }
    return -1;
  }

  /** in a pond at (x, z) */
  on(x: number, z: number): boolean {
    return this.depth(x, z) > 0;
  }

  /** the bed's height at (x, z), or null where there is no pond */
  bedAt(x: number, z: number): number | null {
    const d = this.depth(x, z);
    return d > 0 ? POND_LEVEL - 0.08 - d : null;
  }
}

function inside(pts: P2[], x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

function edgeDist(pts: P2[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/** the bed: mud, darker and greener as it goes down, a metre's grid over the pond (outside it, just under the ground) */
function bedMesh(g: Grid): THREE.Mesh {
  const RES = g.res, step = 2, sx = Math.ceil((g.nx - 1) / step), sz = Math.ceil((g.nz - 1) / step);
  const geo = new THREE.PlaneGeometry(sx * step * RES, sz * step * RES, sx, sz).rotateX(-Math.PI / 2);
  geo.translate(g.x0 + (sx * step * RES) / 2, 0, g.z0 + (sz * step * RES) / 2);
  const P = geo.attributes.position as THREE.BufferAttribute, col = new Float32Array(P.count * 3);
  const shore = new THREE.Color('#6b5a40'), deep = new THREE.Color('#2c3122'), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i);
    const gi = Math.min(g.nx - 1, Math.round((x - g.x0) / RES)), gj = Math.min(g.nz - 1, Math.round((z - g.z0) / RES));
    const d = g.d[gj * g.nx + gi];
    P.setY(i, d > 0 ? POND_LEVEL - 0.08 - d : -0.06);
    c.copy(shore).lerp(deep, Math.min(1, Math.max(0, d) / 1.6));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.receiveShadow = true;
  m.name = 'pond_bed';
  m.userData.passable = true;   // the bed is ground (autoSolid.ts)
  return m;
}
