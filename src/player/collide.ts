import { clearedForMela } from '../world/melaSite';
import { MapData, P2 } from '../world/types';

interface Seg {
  ax: number; az: number; bx: number; bz: number; h: number; cam: boolean;
  camH: number;   // the camera is stopped below this height (a railing is low for a walker, but the camera must not cross it)
  base: number;   // its foot (0 = the ground; a person standing on a gallery is in the way only of somebody up there)
  thin: boolean;  // a railing (bars, mesh): it stops a walker and the camera, not a bullet or a look through it
  post: boolean;  // a post (a pole, a trunk): too slight to stop the camera, but a bullet hits it
  water: boolean; // a pond's edge: it keeps people and vehicles out, not him (he wades in: ponds.ts)
}

/** how tall a walker is: something whose foot is above his head does not stop him */
const HEAD = 1.6;

const CELL = 8;
/** a thin wall this tall or taller (a sheet, a post) blocks a look: lower ones (railings, a crowd barrier) do not */
const SIGHT_H = 1.9;

/** 2D collision world: building walls and water edges as segments on a spatial hash. */
export class CollisionWorld {
  private cells = new Map<number, Seg[]>();
  /** walkable surfaces above the ground (stairs, galleries): height at (x, z), or null when not over this surface */
  private floors: ((x: number, z: number) => number | null)[] = [];
  /** low obstacles (counters, platforms, carts): you can jump up on them and stand on top */
  private tops = new Map<number, { x0: number; x1: number; z0: number; z1: number; h: number }[]>();

  constructor(map: MapData) {
    for (const b of map.buildings) if (!clearedForMela(map.area, b.pts)) this.addRing(b.pts, b.base + b.h);
    for (const w of map.water) this.addRing(w.pts, 0.6, false, 0.6, 0, false, false, undefined, true);   // the lakes: nobody walks or drives in but him
  }

  /** Square post (pillar, pole, tree trunk, a person who never moves) of half-size r, from `base` up to h. */
  addPost(x: number, z: number, r: number, h = 10, base = 0): void {
    this.addRing([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], h, r > 0.5, h, base, false, true);
    // low enough to jump up on (from the ground, or from whatever it stands on: a table on the stage): it has a top
    if (h - base <= 1.7) {
      const t = { x0: x - r, x1: x + r, z0: z - r, z1: z + r, h };
      for (let cx = Math.floor(t.x0 / CELL); cx <= Math.floor(t.x1 / CELL); cx++) for (let cz = Math.floor(t.z0 / CELL); cz <= Math.floor(t.z1 / CELL); cz++) {
        const k = this.key(cx, cz);
        let l = this.tops.get(k);
        if (!l) this.tops.set(k, (l = []));
        l.push(t);
      }
    }
  }

  /** `base`: where it starts (a railing up on a gallery: walkers below pass under it) */
  addWall(ring: P2[], h: number, cam = true, camH = h, thin = false, base = 0): void {
    this.addRing(ring, h, cam, camH, base, thin);
  }

  /**
   * An outline fitted round a solid thing (autoSolid.ts), from `base` up to h; low enough (≤ 1.7 m) and he can get up on
   * it (its top: the outline's bounds). Returns a switch: off while the thing is hidden or has moved.
   */
  addHull(ring: P2[], h: number, base: number): (on: boolean) => void {
    const segs: Seg[] = [];
    const wide = Math.max(...ring.map((p) => p[0])) - Math.min(...ring.map((p) => p[0])) > 1 || Math.max(...ring.map((p) => p[1])) - Math.min(...ring.map((p) => p[1])) > 1;
    this.addRing(ring, h, wide, h, base, false, true, segs);
    let top: { x0: number; x1: number; z0: number; z1: number; h: number } | null = null;
    if (h - base <= 1.7) {
      top = { x0: Math.min(...ring.map((p) => p[0])), x1: Math.max(...ring.map((p) => p[0])), z0: Math.min(...ring.map((p) => p[1])), z1: Math.max(...ring.map((p) => p[1])), h };
      for (let cx = Math.floor(top.x0 / CELL); cx <= Math.floor(top.x1 / CELL); cx++) for (let cz = Math.floor(top.z0 / CELL); cz <= Math.floor(top.z1 / CELL); cz++) {
        const k = this.key(cx, cz);
        let l = this.tops.get(k);
        if (!l) this.tops.set(k, (l = []));
        l.push(top);
      }
    }
    let was = true;
    return (on) => {
      if (on === was) return;
      was = on;
      for (const sg of segs) { sg.h = on ? h : -1e9; sg.camH = on ? h : -1e9; }
      if (top) top.h = on ? h : -1e9;
    };
  }

  /**
   * Whether something standing in the box (x0..x1, z0..z1, from y0 up to y1) is already kept out by a wall: one runs
   * through or close by it (within 0.15 m), or it is inside a closed outline (a building, a stall, a platform's sides).
   */
  covered(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): boolean {
    x0 -= 0.15; z0 -= 0.15; x1 += 0.15; z1 += 0.15;
    const inside = (x: number, z: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
    const cross = (ax: number, az: number, rx: number, rz: number, s: Seg, open: boolean) => {
      const sx = s.bx - s.ax, sz = s.bz - s.az, den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) return false;
      const t = ((s.ax - ax) * sz - (s.az - az) * sx) / den, u = ((s.ax - ax) * rz - (s.az - az) * rx) / den;
      return t >= 0 && t <= 1 && u >= 0 && (open ? u < 1 : u <= 1);
    };
    for (const s of this.near(x0, z0, x1, z1)) {
      if (s.h <= y0 + 0.05 || s.base >= y1) continue;
      if (inside(s.ax, s.az) || inside(s.bx, s.bz)) return true;
      if (cross(x0, z0, x1 - x0, 0, s, false) || cross(x1, z0, 0, z1 - z0, s, false) || cross(x1, z1, x0 - x1, 0, s, false) || cross(x0, z1, 0, z0 - z1, s, false)) return true;
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    let odd = 0;
    for (const [dx, dz] of [[40, 0.37], [-0.41, 40], [-40, -0.29]]) {
      let c = 0;
      for (const s of this.near(Math.min(cx, cx + dx), Math.min(cz, cz + dz), Math.max(cx, cx + dx), Math.max(cz, cz + dz))) {
        if (s.h <= y0 + 0.05 || s.base >= y1) continue;
        if (cross(cx, cz, dx, dz, s, true)) c++;
      }
      if (c % 2) odd++;
    }
    return odd >= 2;
  }

  /**
   * Whether (x, z) at foot height y is inside a small solid thing's outline (a planter, a cart, a stall, a hut: up to 8 m
   * across): walls too tall to step over on all four sides of it within 4 m, an odd number of them each way. (In there no
   * wall pushes anybody out any more: resolve only keeps a body off a wall's line.) A lane between two walls, a yard
   * with a way out, a thin wall with two faces: not inside.
   */
  enclosed(x: number, z: number, y: number): boolean {
    for (const [dx, dz] of [[4, 0.037], [-4, -0.029], [0.041, 4], [-0.033, -4]]) {
      let c = 0;
      for (const s of this.near(Math.min(x, x + dx), Math.min(z, z + dz), Math.max(x, x + dx), Math.max(z, z + dz))) {
        if (y >= s.h - 0.5 || y + HEAD <= s.base) continue;
        const sx = s.bx - s.ax, sz = s.bz - s.az, den = dx * sz - dz * sx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((s.ax - x) * sz - (s.az - z) * sx) / den, u = ((s.ax - x) * dz - (s.az - z) * dx) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u < 1) c++;
      }
      if (c % 2 === 0) return false;
    }
    return true;
  }

  /** ways through that a piece of the world leaves on purpose (a door in a curtain): autoSolid.ts fits no outline over them */
  readonly openings: { x0: number; x1: number; z0: number; z1: number }[] = [];
  keepOpen(r: { x0: number; x1: number; z0: number; z1: number }, pad = 0.5): void {
    this.openings.push({ x0: r.x0 - pad, x1: r.x1 + pad, z0: r.z0 - pad, z1: r.z1 + pad });
  }

  /** a wall taken away (as given to addWall: a sheet torn open) */
  removeWall(ring: P2[]): void {
    const same = (s: Seg, a: P2, b: P2) => s.ax === a[0] && s.az === a[1] && s.bx === b[0] && s.bz === b[1];
    for (const [k, l] of this.cells) {
      const keep = l.filter((s) => !ring.some((a, i) => same(s, a, ring[(i + 1) % ring.length])));
      if (keep.length !== l.length) this.cells.set(k, keep);
    }
  }

  addFloor(f: (x: number, z: number) => number | null): void {
    this.floors.push(f);
  }

  /**
   * Whether a walker at foot height y is kept off (x, z) by a raised floor there (a stair, a platform: they have no walls
   * of their own) that is too high to step up onto and not high enough to walk under.
   */
  tooHigh(x: number, z: number, y: number): boolean {
    for (const f of this.floors) {
      const h = f(x, z);
      if (h !== null && h > y + 0.5 && h < y + HEAD) return true;
    }
    return false;
  }

  /** Height of the highest surface under (x, z) that a walker at foot height y can step onto (0 = the ground). */
  /** the ground's own height where it is not 0 (stage 3: the Ganga's banks and bed, src/world/ganga.ts) */
  ground: ((x: number, z: number) => number) | null = null;

  floorAt(x: number, z: number, y: number): number {
    let best = this.ground ? this.ground(x, z) : 0;
    const cell = this.tops.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (cell) for (const t of cell) if (x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1 && t.h > best && t.h <= y + 0.5) best = t.h;
    for (const f of this.floors) {
      const h = f(x, z);
      if (h !== null && h > best && h <= y + 0.5) best = h;
    }
    return best;
  }

  private key(cx: number, cz: number): number {
    return (cx + 4096) * 8192 + (cz + 4096);
  }

  private addRing(pts: P2[], h: number, cam = true, camH = h, base = 0, thin = false, post = false, keep?: Seg[], water = false): void {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const s: Seg = { ax: a[0], az: a[1], bx: b[0], bz: b[1], h, cam, camH, base, thin, post, water };
      keep?.push(s);
      const x0 = Math.floor(Math.min(a[0], b[0]) / CELL), x1 = Math.floor(Math.max(a[0], b[0]) / CELL);
      const z0 = Math.floor(Math.min(a[1], b[1]) / CELL), z1 = Math.floor(Math.max(a[1], b[1]) / CELL);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const k = this.key(cx, cz);
        let l = this.cells.get(k);
        if (!l) this.cells.set(k, (l = []));
        l.push(s);
      }
    }
  }

  private near(x0: number, z0: number, x1: number, z1: number): Set<Seg> {
    const out = new Set<Seg>();
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++)
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) {
        const l = this.cells.get(this.key(cx, cz));
        if (l) for (const s of l) out.add(s);
      }
    return out;
  }

  /** Push a circle (x, z, r) at foot height y out of walls. Returns corrected position. `wader`: the lakes' edges let him in */
  resolve(x: number, z: number, r: number, y: number, wader = false): [number, number] {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const s of this.near(x - r, z - r, x + r, z + r)) {
        if (wader && s.water) continue;
        if (y >= s.h - 0.5) continue; // standing on it, or high enough to clamber up (a jump onto a counter, a platform)
        if (y + HEAD <= s.base) continue; // it is up above (on a gallery)
        const dx = s.bx - s.ax, dz = s.bz - s.az;
        const l2 = dx * dx + dz * dz || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2));
        const px = s.ax + dx * t, pz = s.az + dz * t;
        const ox = x - px, oz = z - pz;
        const d = Math.hypot(ox, oz);
        if (d < r && d > 1e-6) {
          x = px + (ox / d) * r;
          z = pz + (oz / d) * r;
          moved = true;
        }
      }
      if (!moved) break;
    }
    return [x, z];
  }

  /** Whether walking straight from (x0, z0) to (x1, z1) at foot height y crosses a wall too tall to step over. */
  crosses(x0: number, z0: number, x1: number, z1: number, y = 0, wader = false): boolean {
    const rx = x1 - x0, rz = z1 - z0;
    for (const s of this.near(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1))) {
      if (y >= s.h - 0.5 || y + HEAD <= s.base || (wader && s.water)) continue;
      const sx = s.bx - s.ax, sz = s.bz - s.az;
      const den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((s.ax - x0) * sz - (s.az - z0) * sx) / den;
      const u = ((s.ax - x0) * rz - (s.az - z0) * rx) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
    }
    return false;
  }

  /**
   * Fraction (0..1) along the segment from (x0,y0,z0) to (x1,y1,z1) where it first hits a wall,
   * or 1 if clear. Used to pull the camera in front of buildings.
   */
  /**
   * A bullet's line (or a look) from one point to another: how far along it (0..1) the first wall it meets, at that
   * wall's own height (not the camera's). Railings and thin posts let it through.
   */
  fireLine(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
    let best = 1;
    const rx = x1 - x0, rz = z1 - z0;
    for (const s of this.near(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1))) {
      if (s.thin || (!s.cam && !s.post)) continue;     // (railings' gaps, cloth, ropes, the map's invisible edge: through)
      const sx = s.bx - s.ax, sz = s.bz - s.az;
      const den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((s.ax - x0) * sz - (s.az - z0) * sx) / den;
      const u = ((s.ax - x0) * rz - (s.az - z0) * rx) / den;
      if (t < 0 || t > best || u < 0 || u > 1) continue;
      const y = y0 + (y1 - y0) * t;
      if (y < s.h && y > s.base) best = t;
    }
    return best;
  }

  /**
   * A look from one point to another: like fireLine, but a tall sheet (a kanat: thin to a bullet) or a post blocks it
   * too. Whether the far point can be seen at all (1: nothing in the way).
   */
  sightLine(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
    let best = 1;
    const rx = x1 - x0, rz = z1 - z0;
    for (const s of this.near(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1))) {
      if ((!s.cam || s.thin) && s.h - s.base < SIGHT_H) continue;     // (railings, low barriers: seen over and through)
      const sx = s.bx - s.ax, sz = s.bz - s.az;
      const den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((s.ax - x0) * sz - (s.az - z0) * sx) / den;
      const u = ((s.ax - x0) * rz - (s.az - z0) * rx) / den;
      if (t < 0 || t > best || u < 0 || u > 1) continue;
      const y = y0 + (y1 - y0) * t;
      if (y < s.h && y > s.base) best = t;
    }
    return best;
  }

  raycast(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
    let best = 1;
    const rx = x1 - x0, rz = z1 - z0;
    for (const s of this.near(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1))) {
      if (!s.cam) continue; // thin posts don't block the camera
      const sx = s.bx - s.ax, sz = s.bz - s.az;
      const den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((s.ax - x0) * sz - (s.az - z0) * sx) / den;
      const u = ((s.ax - x0) * rz - (s.az - z0) * rx) / den;
      if (t < 0 || t > best || u < 0 || u > 1) continue;
      if (y0 + (y1 - y0) * t < s.camH) best = t;
    }
    return best;
  }
}
