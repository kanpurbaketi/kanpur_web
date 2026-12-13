import * as THREE from 'three';
import type { CollisionWorld } from '../player/collide';

/*
 The rule that nothing passes through anything solid, for whatever the world's pieces did not give a collider of their
 own (solid.ts, the sites' walls and posts): after the world is built, every solid-looking thing in a walker's way (from
 a knee up to his head) that no wall keeps him out of gets an outline fitted round it: the convex outline, at that
 height, of each piece of it (its triangles joined at their corners), in 2 m squares, so a long railing or a counter
 with a gap keeps its shape.

 Not solid, left alone: leaves and grass (alpha-cut cards), glass and light (see-through, no depth), water and the
 river's bed (water.ts, ganga.ts), whatever a module marks `userData.passable`, people (rigged), and anything that
 moves (a ride, a car, a prop in a hand: its place changes while the pass runs). An outline is switched off while its
 thing is hidden, or once it has moved.

 It runs a few milliseconds a frame (`step`), so the first seconds of play do not stutter.
*/

const BAND_LO = 0.25;   // m over the floor under it: lower than this he steps over (or onto) it
const BAND_HI = 1.55;   // ... higher than this it is over his head
const CELL = 2;         // m: a piece's squares
const MAX = 25;         // m: a single thing larger than this is ground, a road, a building (they have their own walls)

interface Pending { ring: [number, number][]; h: number; base: number; o?: THREE.Object3D }
interface Src { o: THREE.Object3D; m: Float32Array; ver: number; posVer: number; hulls: Pending[]; on: ((on: boolean) => void)[]; moved: boolean }

export class AutoSolid {
  private todo: THREE.Mesh[] = [];
  /** the thing being worked on: a step at a time (it pauses every so often: a big merged mesh takes a while) */
  private cur: Generator<void, void> | null = null;
  private tick = 0;
  private srcs: Src[] = [];
  private started = 0;
  done = false;
  private checkT = 0;
  /** how many outlines it added, and they (test scripts) */
  count = 0;
  readonly added: Pending[] = [];
  /** time spent (ms): all of it, and the longest single thing (test scripts) */
  ms = 0;
  worst = 0;

  constructor(scene: THREE.Object3D, private world: CollisionWorld, skip: (THREE.Object3D | null | undefined)[]) {
    const off = new Set<THREE.Object3D>(skip.filter((o): o is THREE.Object3D => !!o));
    // people: the model a rigged mesh belongs to (the lowest group holding both it and its bones), and all in it
    scene.traverse((o) => {
      const sm = o as THREE.SkinnedMesh;
      if (!sm.isSkinnedMesh || !sm.skeleton?.bones.length) return;
      const up = new Set<THREE.Object3D>();
      for (let r: THREE.Object3D | null = sm; r; r = r.parent) up.add(r);
      let r: THREE.Object3D | null = sm.skeleton.bones[0];
      while (r && !up.has(r)) r = r.parent;
      if (r && r !== scene) off.add(r);
    });
    const walk = (o: THREE.Object3D): void => {
      if (off.has(o) || !o.visible || o.userData.passable || o.userData.solid || o.userData.solidRings) return;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry?.attributes.position && solidLooking(mesh)) this.todo.push(mesh);
      for (const c of o.children) walk(c);
    };
    walk(scene);
    scene.updateMatrixWorld(true);
    for (const mesh of this.todo) mesh.userData.autoSrc = this.snap(mesh);
  }

  /** do some of the work (up to `ms` milliseconds); then, a second on, put the outlines in */
  step(ms: number, now: number): void {
    if (this.done) { if ((this.checkT += 1) % 30 === 0) this.check(); return; }
    if (!this.started) this.started = now;
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      if (!this.cur) { const m = this.todo.pop(); if (!m) break; this.cur = this.fit(m); }
      const t1 = performance.now();
      if (this.cur.next().done) this.cur = null;
      this.worst = Math.max(this.worst, performance.now() - t1);
    }
    this.ms += performance.now() - t0;
    if (this.cur || this.todo.length || now - this.started < 1.2) return;
    this.done = true;
    for (const s of this.srcs) {
      if (this.changed(s)) continue;                    // it moved while we looked: not a fixed thing
      for (const p of s.hulls) { s.on.push(this.world.addHull(p.ring, p.h, p.base)); this.count++; this.added.push(p); }
      s.hulls.length = 0;
    }
  }

  private snap(o: THREE.Object3D): Src {
    const mesh = o as THREE.Mesh & { instanceMatrix?: THREE.BufferAttribute };
    const s: Src = { o, m: new Float32Array(o.matrixWorld.elements), ver: mesh.instanceMatrix?.version ?? 0, posVer: (mesh.geometry.attributes.position as THREE.BufferAttribute).version, hulls: [], on: [], moved: false };
    this.srcs.push(s);
    return s;
  }

  private changed(s: Src): boolean {
    const mesh = s.o as THREE.Mesh & { instanceMatrix?: THREE.BufferAttribute };
    const e = s.o.matrixWorld.elements;
    for (let i = 0; i < 16; i++) if (Math.abs(e[i] - s.m[i]) > 1e-4) return true;
    return (mesh.instanceMatrix?.version ?? 0) !== s.ver || (mesh.geometry.attributes.position as THREE.BufferAttribute).version !== s.posVer;
  }

  /** (test scripts) the outlines drawn in red, at their tops */
  lines(): THREE.LineSegments {
    const v: number[] = [];
    for (const p of this.added) for (let i = 0; i < p.ring.length; i++) {
      const a = p.ring[i], b = p.ring[(i + 1) % p.ring.length];
      for (const y of [p.base + 0.02, p.h]) v.push(a[0], y, a[1], b[0], y, b[1]);
      v.push(a[0], p.base + 0.02, a[1], a[0], p.h, a[1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xff2020, depthTest: false }));
    l.renderOrder = 999;
    return l;
  }

  /** (test scripts) every outline on or off, to see the world without them */
  setAll(on: boolean): void {
    for (const s of this.srcs) for (const f of s.on) f(on);
  }

  /** each outline on only while its thing is shown and where it was */
  private check(): void {
    for (const s of this.srcs) {
      if (!s.on.length || s.moved) continue;
      if (this.changed(s)) { s.moved = true; for (const f of s.on) f(false); continue; }
      let shown = true;
      for (let r: THREE.Object3D | null = s.o; r; r = r.parent) if (!r.visible) { shown = false; break; }
      for (const f of s.on) f(shown);
    }
  }

  /** the floor under (x, z) for something whose foot is at y */
  private floor(x: number, z: number, y: number): number {
    return this.world.floorAt(x, z, y + 0.3);
  }

  private *fit(mesh: THREE.Mesh): Generator<void, void> {
    const src = mesh.userData.autoSrc as Src;
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const inst = mesh as THREE.InstancedMesh;
    if (inst.isInstancedMesh) {
      // each copy: its outline at a walker's height (worked out once per geometry and height, in its own frame, for copies
      // standing upright; a tipped one: all of it)
      const m = new THREE.Matrix4(), b = new THREE.Box3(), v = new THREE.Vector3();
      for (let i = 0; i < inst.count; i++) {
        if ((++this.tick & 511) === 0) yield;
        inst.getMatrixAt(i, m);
        m.premultiply(mesh.matrixWorld);
        b.copy(g.boundingBox!).applyMatrix4(m);
        if (b.isEmpty() || b.max.x - b.min.x > MAX || b.max.z - b.min.z > MAX) continue;
        const e = m.elements, sy = Math.hypot(e[4], e[5], e[6]);
        const upright = Math.abs(e[1]) < 1e-3 && Math.abs(e[9]) < 1e-3 && sy > 1e-6;
        const gf = this.floor((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, b.min.y);
        const cuts = upright ? bandOf(g, (gf + BAND_LO - e[13]) / sy, (gf + BAND_HI - e[13]) / sy) : [{ pts: footprint(g), lo: g.boundingBox!.min.y, hi: g.boundingBox!.max.y }];
        for (const cut of cuts) {
          if (!cut.pts.length) continue;
          const pts = cut.pts.map(([x, y, z]) => { v.set(x, y, z).applyMatrix4(m); return [v.x, v.z] as [number, number]; });
          this.consider(src, pts, e[13] + cut.lo * sy, e[13] + cut.hi * sy, gf);
        }
      }
      return;
    }
    // a mesh: its pieces, each in squares, each square cut to the walker's height
    const P = g.attributes.position as THREE.BufferAttribute, I = g.index, nv = P.count, nt = I ? I.count / 3 : nv / 3;
    if (!nt) return;
    const W = new Float32Array(nv * 3), v = new THREE.Vector3();
    for (let i = 0; i < nv; i++) { if ((++this.tick & 511) === 0) yield; v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
    const vi = (t: number, c: number) => (I ? I.getX(t * 3 + c) : t * 3 + c);
    // pieces: triangles joined at shared corners (the same place, to a millimetre)
    const par = new Int32Array(nv);
    for (let i = 0; i < nv; i++) par[i] = i;
    const find = (i: number) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    const uni = (a: number, b: number) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
    const at = new Map<string, number>(), canon = new Int32Array(nv);
    for (let i = 0; i < nv; i++) {
      if ((++this.tick & 511) === 0) yield;
      const k = `${Math.round(W[i * 3] * 1000)},${Math.round(W[i * 3 + 1] * 1000)},${Math.round(W[i * 3 + 2] * 1000)}`;
      const j = at.get(k);
      if (j === undefined) { at.set(k, i); canon[i] = i; } else { uni(i, j); canon[i] = j; }
    }
    // within a square, what is joined at a walker's height only (a frame's two sides, joined over his head by its top,
    // are two things with the way through between them: a door frame, an arch, a metal detector)
    const par2 = new Int32Array(nv);
    const find2 = (i: number) => { while (par2[i] !== i) { par2[i] = par2[par2[i]]; i = par2[i]; } return i; };
    for (let t = 0; t < nt; t++) { uni(vi(t, 0), vi(t, 1)); uni(vi(t, 0), vi(t, 2)); if ((++this.tick & 511) === 0) yield; }
    // a piece too big to be one thing (the ground, a road, a whole terrace of houses) is cut into squares regardless
    const bins = new Map<string, number[]>();
    for (let t = 0; t < nt; t++) {
      if ((++this.tick & 511) === 0) yield;
      const a = vi(t, 0), b = vi(t, 1), c = vi(t, 2);
      const ylo = Math.min(W[a * 3 + 1], W[b * 3 + 1], W[c * 3 + 1]), yhi = Math.max(W[a * 3 + 1], W[b * 3 + 1], W[c * 3 + 1]);
      if (yhi - ylo < 1e-3 && Math.abs(ylo) < 0.3) continue;   // flat on the ground
      const cx = (W[a * 3] + W[b * 3] + W[c * 3]) / 3, cz = (W[a * 3 + 2] + W[b * 3 + 2] + W[c * 3 + 2]) / 3;
      const k = `${find(a)}:${Math.floor(cx / CELL)}:${Math.floor(cz / CELL)}`;
      let l = bins.get(k);
      if (!l) bins.set(k, (l = []));
      l.push(t);
    }
    for (const tris of bins.values()) {
      this.tick += tris.length;
      if (this.tick > 400) { this.tick = 0; yield; }
      let ylo = Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const t of tris) for (let c = 0; c < 3; c++) {
        const i = vi(t, c);
        ylo = Math.min(ylo, W[i * 3 + 1]); x0 = Math.min(x0, W[i * 3]); x1 = Math.max(x1, W[i * 3]); z0 = Math.min(z0, W[i * 3 + 2]); z1 = Math.max(z1, W[i * 3 + 2]);
      }
      const gf = this.floor((x0 + x1) / 2, (z0 + z1) / 2, ylo);
      const lo = gf + BAND_LO, hi = gf + BAND_HI;
      const raised = this.world.floorAt((x0 + x1) / 2, (z0 + z1) / 2, hi + 2) > gf + 0.2;   // a stair, a stage near: some of this may be floor
      const parts = new Map<number, { pts: [number, number][]; top: number; foot: number }>();
      const tri: number[] = [], kept: number[] = [];
      for (const t of tris) {
        tri.length = 0;
        for (let c = 0; c < 3; c++) { const i = vi(t, c); tri.push(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); }
        if (Math.max(tri[1], tri[4], tri[7]) < lo || Math.min(tri[1], tri[4], tri[7]) > hi) continue;
        if (raised) {   // the floor's own surface (a step's tread or riser): not in the way
          const cx = (tri[0] + tri[3] + tri[6]) / 3, cz = (tri[2] + tri[5] + tri[8]) / 3, my = Math.max(tri[1], tri[4], tri[7]);
          if (my <= this.world.floorAt(cx, cz, my + 0.1) + 0.35) continue;
        }
        kept.push(t);
        for (let c = 0; c < 3; c++) { const i = canon[vi(t, c)]; par2[i] = i; }
      }
      for (const t of kept) {
        const a = find2(canon[vi(t, 0)]);
        for (const c of [1, 2]) { const b = find2(canon[vi(t, c)]); if (a !== b) par2[b] = a; }
      }
      for (const t of kept) {
        tri.length = 0;
        for (let c = 0; c < 3; c++) { const i = vi(t, c); tri.push(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); }
        const r = find2(canon[vi(t, 0)]);
        let part = parts.get(r);
        if (!part) parts.set(r, (part = { pts: [], top: -Infinity, foot: Infinity }));
        const n0 = part.pts.length;
        clipBand(tri, lo, hi, part.pts);
        if (part.pts.length > n0) { part.top = Math.max(part.top, tri[1], tri[4], tri[7]); part.foot = Math.min(part.foot, tri[1], tri[4], tri[7]); }
      }
      for (const part of parts.values()) if (part.pts.length) this.consider(src, part.pts, Math.max(part.foot, gf), Math.min(part.top, gf + 12), gf);
    }
  }

  /** one thing (its points at a walker's height, xz): an outline round it unless a wall already keeps him out */
  private consider(src: Src, pts: [number, number][], foot: number, top: number, gf?: number): void {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    if (x1 - x0 > MAX || z1 - z0 > MAX || Math.max(x1 - x0, z1 - z0) < 0.04) return;   // too big to be one thing; a wire
    const g = gf ?? this.floor((x0 + x1) / 2, (z0 + z1) / 2, foot);
    if (top < g + BAND_LO || foot > g + BAND_HI) return;       // under foot, or over his head
    if (this.world.floorAt((x0 + x1) / 2, (z0 + z1) / 2, top) >= top - 0.4) return;   // the floor he walks on there
    if (this.world.openings.some((r) => x1 > r.x0 && x0 < r.x1 && z1 > r.z0 && z0 < r.z1)) return;   // a way through, kept open
    if (this.world.covered(x0, z0, x1, z1, Math.max(foot, g), top)) return;
    const ring = hull(pts);
    if (ring.length < 3) return;
    src.hulls.push({ ring, h: top, base: Math.max(foot, g) <= g + 0.05 ? 0 : Math.max(foot, g), o: src.o });
  }
}

/** not see-through, not alpha-cut leaves, not water nor light */
function solidLooking(mesh: THREE.Mesh): boolean {
  if (/ganga_|water|sky|glow|beam|halo|shadow|decal/i.test(mesh.name)) return false;
  const ms = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return ms.some((m) => m && m.visible && !m.userData.passable && !(m.alphaTest > 0) && !(m.transparent && m.opacity < 0.95) && m.depthWrite !== false
    && !(m as THREE.MeshBasicMaterial).map?.name?.includes('leaf') && !(m as THREE.ShaderMaterial).isShaderMaterial);
}

/**
 * A geometry cut to lo ≤ y ≤ hi (its own frame), in the things it makes there (joined at that height): each one's
 * outline points (x, mid, z), and how low and high it reaches (the top: of the triangles that cross the band, so a
 * pole's top is the pole's)
 */
type Cut = { pts: [number, number, number][]; lo: number; hi: number };
function bandOf(g: THREE.BufferGeometry, lo: number, hi: number): Cut[] {
  const cache = (g.userData.autoBand ??= new Map()) as Map<string, Cut[]>;
  const k = `${lo.toFixed(2)},${hi.toFixed(2)}`;
  const had = cache.get(k);
  if (had) return had;
  const P = g.attributes.position as THREE.BufferAttribute, I = g.index, nt = I ? I.count / 3 : P.count / 3;
  const at = new Map<string, number>(), id = (j: number) => {
    const key = `${Math.round(P.getX(j) * 1000)},${Math.round(P.getY(j) * 1000)},${Math.round(P.getZ(j) * 1000)}`;
    let v = at.get(key);
    if (v === undefined) at.set(key, (v = at.size));
    return v;
  };
  const par: number[] = [], find = (i: number) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  const kept: { t: number[]; ids: number[] }[] = [];
  for (let i = 0; i < nt; i++) {
    const t: number[] = [], ids: number[] = [];
    for (let c = 0; c < 3; c++) { const j = I ? I.getX(i * 3 + c) : i * 3 + c; t.push(P.getX(j), P.getY(j), P.getZ(j)); ids.push(id(j)); }
    if (Math.max(t[1], t[4], t[7]) < lo || Math.min(t[1], t[4], t[7]) > hi) continue;
    for (const v of ids) if (par[v] === undefined) par[v] = v;
    const a = find(ids[0]);
    for (const v of [ids[1], ids[2]]) { const b = find(v); if (a !== b) par[b] = a; }
    kept.push({ t, ids });
  }
  const parts = new Map<number, { xz: [number, number][]; foot: number; top: number }>();
  for (const { t, ids } of kept) {
    const r = find(ids[0]);
    let p = parts.get(r);
    if (!p) parts.set(r, (p = { xz: [], foot: Infinity, top: -Infinity }));
    const n0 = p.xz.length;
    clipBand(t, lo, hi, p.xz);
    if (p.xz.length > n0) { p.foot = Math.min(p.foot, t[1], t[4], t[7]); p.top = Math.max(p.top, t[1], t[4], t[7]); }
  }
  const mid = (lo + hi) / 2, out: Cut[] = [];
  for (const p of parts.values()) if (p.xz.length) out.push({ pts: hull(p.xz).map(([x, z]) => [x, mid, z] as [number, number, number]), lo: Math.max(p.foot, lo - 1), hi: p.top });
  cache.set(k, out);
  return out;
}

/** a geometry's points (local), thinned: for copies, the outline of all of it */
function footprint(g: THREE.BufferGeometry): [number, number, number][] {
  const cached = g.userData.autoFoot as [number, number, number][] | undefined;
  if (cached) return cached;
  const P = g.attributes.position as THREE.BufferAttribute, xz: [number, number][] = [];
  let ymin = Infinity, ymax = -Infinity;
  for (let i = 0; i < P.count; i++) { xz.push([P.getX(i), P.getZ(i)]); ymin = Math.min(ymin, P.getY(i)); ymax = Math.max(ymax, P.getY(i)); }
  const h = hull(xz);
  const out: [number, number, number][] = h.map(([x, z]) => [x, (ymin + ymax) / 2, z]);
  g.userData.autoFoot = out;
  return out;
}

/** a triangle (9 numbers) cut to lo ≤ y ≤ hi: the corners of what is left, xz, onto `out` */
function clipBand(t: number[], lo: number, hi: number, out: [number, number][]): void {
  let poly: number[][] = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]];
  for (const [y, keepAbove] of [[lo, true], [hi, false]] as const) {
    const next: number[][] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ina = keepAbove ? a[1] >= y : a[1] <= y, inb = keepAbove ? b[1] >= y : b[1] <= y;
      if (ina) next.push(a);
      if (ina !== inb) { const k = (y - a[1]) / (b[1] - a[1]); next.push([a[0] + (b[0] - a[0]) * k, y, a[2] + (b[2] - a[2]) * k]); }
    }
    poly = next;
    if (!poly.length) return;
  }
  for (const p of poly) out.push([p[0], p[2]]);
}

/** convex outline (counter-clockwise), at least 2 cm thick (a sheet seen edge on); no fatter than the thing (a 78 cm door frame lets a 70 cm man through) */
function hull(src: [number, number][]): [number, number][] {
  const pts: [number, number][] = [];
  const d = 0.01;
  for (const [x, z] of src) pts.push([x - d, z - d], [x + d, z - d], [x + d, z + d], [x - d, z + d]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [], upper: [number, number][] = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
