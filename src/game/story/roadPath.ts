/*
 A way along the map's roads (a story's chase): the shortest run of road from one place to another (Dijkstra over the
 roads' polylines, joined where they share a point), as one polyline that can be walked by distance: where `s` metres
 along it is, which way it goes there, and how far along it a place is.
*/

type P2 = [number, number];
interface RoadLike { pts: P2[] }

export class RoadPath {
  readonly pts: P2[];
  /** distance along the path at each point */
  readonly at: number[];
  readonly length: number;

  constructor(pts: P2[]) {
    this.pts = pts;
    this.at = [0];
    for (let i = 1; i < pts.length; i++) this.at.push(this.at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.length = this.at[this.at.length - 1];
  }

  /** the shortest way along `roads` through `via` (each place: the nearest road point to it), or null if they are not joined */
  static find(roads: RoadLike[], via: P2[]): RoadPath | null {
    const key = (p: P2) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
    const id = new Map<string, number>(), xy: P2[] = [], next: [number, number][][] = [];
    const node = (p: P2) => {
      const k = key(p);
      let i = id.get(k);
      if (i === undefined) { i = xy.length; id.set(k, i); xy.push(p); next.push([]); }
      return i;
    };
    for (const r of roads) {
      for (let i = 1; i < r.pts.length; i++) {
        const a = node(r.pts[i - 1]), b = node(r.pts[i]);
        const w = Math.hypot(xy[a][0] - xy[b][0], xy[a][1] - xy[b][1]);
        next[a].push([b, w]); next[b].push([a, w]);
      }
    }
    // roads that cross without sharing a point: joined where an end comes within 6 m of another road's point
    const cell = new Map<string, number[]>();
    const ck = (x: number, z: number) => `${Math.floor(x / 12)},${Math.floor(z / 12)}`;
    xy.forEach((p, i) => { const k = ck(p[0], p[1]); (cell.get(k) ?? cell.set(k, []).get(k)!).push(i); });
    next.forEach((n, i) => {
      if (n.length !== 1) return;                          // a dead end
      const [x, z] = xy[i], cx = Math.floor(x / 12), cz = Math.floor(z / 12);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const j of cell.get(`${cx + dx},${cz + dz}`) ?? []) {
        if (j === i || j === n[0][0]) continue;
        const w = Math.hypot(xy[j][0] - x, xy[j][1] - z);
        if (w < 6) { next[i].push([j, w]); next[j].push([i, w]); }
      }
    });
    const nearest = (p: P2) => {
      let best = 0, bd = Infinity;
      xy.forEach((q, i) => { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; best = i; } });
      return best;
    };
    const out: P2[] = [];
    for (let v = 1; v < via.length; v++) {
      const from = nearest(via[v - 1]), to = nearest(via[v]);
      const dist = new Float64Array(xy.length).fill(Infinity), prev = new Int32Array(xy.length).fill(-1), done = new Uint8Array(xy.length);
      dist[from] = 0;
      const heap: [number, number][] = [[0, from]];
      while (heap.length) {
        let bi = 0;
        for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[bi][0]) bi = i;
        const [d, u] = heap[bi];
        heap[bi] = heap[heap.length - 1]; heap.pop();
        if (done[u]) continue;
        done[u] = 1;
        if (u === to) break;
        for (const [w, len] of next[u]) if (d + len < dist[w]) { dist[w] = d + len; prev[w] = u; heap.push([dist[w], w]); }
      }
      if (!done[to]) return null;
      const leg: P2[] = [];
      for (let u = to; u !== -1; u = prev[u]) leg.push(xy[u]);
      leg.reverse();
      out.push(...(out.length ? leg.slice(1) : leg));
    }
    return new RoadPath(out);
  }

  /** the point `s` m along (clamped) */
  point(s: number, out: P2 = [0, 0]): P2 {
    const i = this.seg(s), a = this.pts[i], b = this.pts[i + 1] ?? a;
    const L = this.at[i + 1] - this.at[i] || 1, k = Math.max(0, Math.min(1, (s - this.at[i]) / L));
    out[0] = a[0] + (b[0] - a[0]) * k; out[1] = a[1] + (b[1] - a[1]) * k;
    return out;
  }

  /** the way it goes at `s` (the heading: 0 toward +z, as the vehicles' headings) */
  heading(s: number): number {
    const i = this.seg(s), a = this.pts[i], b = this.pts[i + 1] ?? a;
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  }

  /** how far along it (x, z) is: the nearest place on it, from `near` (m along) within `span` m either way if given */
  project(x: number, z: number, near?: number, span = 120): number {
    let best = 0, bd = Infinity;
    const i0 = near === undefined ? 0 : this.seg(near - span), i1 = near === undefined ? this.pts.length - 2 : this.seg(near + span);
    for (let i = i0; i <= i1; i++) {
      const a = this.pts[i], b = this.pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
      const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
      const d = (a[0] + dx * k - x) ** 2 + (a[1] + dz * k - z) ** 2;
      if (d < bd) { bd = d; best = this.at[i] + Math.sqrt(L2) * k; }
    }
    return best;
  }

  /** how far (x, z) is to the side of it at `s`: + its left */
  side(x: number, z: number, s: number): number {
    const [px, pz] = this.point(s), h = this.heading(s);
    return (x - px) * Math.cos(h) - (z - pz) * Math.sin(h);
  }

  private seg(s: number): number {
    let lo = 0, hi = this.pts.length - 2;
    if (hi < 0) return 0;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.at[m] <= s) lo = m; else hi = m - 1; }
    return lo;
  }
}
