import * as THREE from 'three';
import { makeFacadeMaterial } from './facade';
import { makeGroundMaterial, SURF } from './ground';
import { MeshBuilder, offsetLines } from './meshBuilder';
import { makeWater } from './water';
import { makeTrees, TreeSpot } from './trees';
import { clearedForMela, inMela } from './melaSite';
import { treeClear } from './stage1Site';
import { centroid, DRIVABLE, hash2, MapData, MARKED, P2, pointInPoly, signedArea } from './types';

const TILE = 250;
const VIADUCT_Y = 9.5;

const C = (hex: string) => new THREE.Color(hex);
/** a site's colour for the bare ground at (x, z): sets `c`, which comes in as the plain dusty ground's */
export type GroundTint = (x: number, z: number, c: THREE.Color) => void;
const GROUND_STEP = 8;   // m between the tinted ground's vertices

/** what a site changes in how the city is drawn (src/world/sites.ts) */
export interface CityOpts {
  /** the metro as it is built: both tracks under one box-girder deck, one round pier per span under a hammerhead,
   * posters on some (otherwise: a slab per track, square piers) */
  twinViaduct?: boolean;
  /** the share of low shop rows built as an old bazaar arcade: lime-washed brick, round arches, a tin sheet over them */
  arcades?: number;
  /** ground left open (stage 3: the Ganga, deeper than the ground: src/world/ganga.ts draws its banks and bed) */
  holes?: P2[][];
}

const COL = {
  ground: C('#a89a7c'),
  asphalt: C('#575551'),       // sun-bleached and dusty, as Kanpur's roads are (not fresh black)
  asphaltLane: C('#4a4b4d'),
  verge: C('#958670'),
  footpath: C('#a39d92'),
  kerb: C('#c9c4b8'),
  mark: C('#e9e6dc'),
  park: C('#5d6d3a'),
  rail: C('#6e665c'),
  concrete: C('#b9b5ac'),
  tank: C('#151515'),
};

export interface CityStats {
  drawCalls: number;
  triangles: number;
  buildings: number;
}

/** Builds the whole area. Geometry is merged per material per 250 m tile. */
export class City {
  readonly group = new THREE.Group();
  readonly buildingMeshes: THREE.Mesh[] = [];
  /** drivable road vertices (for spawn / snapping) */
  readonly roadPoints: P2[] = [];
  /** metro viaduct pier positions (for collision) */
  readonly pillars: P2[] = [];
  readonly stats: CityStats = { drawCalls: 0, triangles: 0, buildings: 0 };

  private mats = {
    flat: makeGroundMaterial(),
    water: makeWaterMaterial(),
    facade: null as unknown as THREE.MeshStandardMaterial,
  };

  /** `clear`: ground the site keeps clear of trees (its own things stand there); `tint`: the bare ground's colour at a
   * point (a site's: Harsh Nagar greens its open lots), else one dusty colour all over */
  constructor(readonly map: MapData, clear: ((x: number, z: number) => boolean) | null = null, private tint: GroundTint | null = null,
              opts: CityOpts = {}) {
    this.mats.facade = makeFacadeMaterial(map.floor_h);
    this.buildGround(opts.holes);
    const tiles = new Map<string, { flat: MeshBuilder; water: MeshBuilder; bld: MeshBuilder }>();
    const tileOf = (x: number, z: number) => {
      const k = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
      let t = tiles.get(k);
      if (!t) {
        t = { flat: new MeshBuilder(), water: new MeshBuilder(), bld: new MeshBuilder(true) };
        tiles.set(k, t);
      }
      return t;
    };

    // Roads: split polylines per tile by segment midpoint.
    for (const r of map.roads) {
      const drivable = DRIVABLE.has(r.cls);
      const y = 0; // TODO W4: raise bridges / flyovers by layer
      forEachTilePiece(r.pts, (pts, x, z) => {
        const t = tileOf(x, z).flat;
        if (drivable) {
          const sw = r.sidewalk && r.sidewalk !== 'no' && r.sidewalk !== 'none' ? 2.2 : 1.0;
          t.surf = sw > 1 ? SURF.paving : SURF.dirt;
          t.ribbon(pts, r.w + sw * 2, y + 0.02, sw > 1 ? COL.footpath : COL.verge);
          t.surf = SURF.asphalt;
          t.ribbon(pts, r.w, y + 0.05, COL.asphalt);
          t.surf = SURF.concrete;
          if (MARKED.has(r.cls)) dashes(t, pts, y + 0.065);
        } else {
          t.surf = SURF.paving;
          t.ribbon(pts, r.w, y + 0.035, COL.footpath);
          t.surf = SURF.concrete;
        }
      });
      if (drivable) {
        for (const end of [r.pts[0], r.pts[r.pts.length - 1]]) {
          const t = tileOf(end[0], end[1]).flat;
          t.surf = SURF.dirt;
          t.disc(end[0], end[1], r.w / 2 + 1.0, 0.021, COL.verge, 12);
          t.surf = SURF.asphalt;
          t.disc(end[0], end[1], r.w / 2, 0.051, COL.asphalt, 12);
          t.surf = SURF.concrete;
        }
        for (const p of r.pts) this.roadPoints.push(p);
      }
    }

    // Rails: at-grade tracks and the elevated metro viaduct.
    if (opts.twinViaduct) this.viaduct(tileOf);
    for (const r of map.rails) {
      if (opts.twinViaduct && (r.bridge || r.layer > 0 || r.kind === 'subway')) continue;
      const elevated = r.bridge || r.layer > 0 || r.kind === 'subway';
      forEachTilePiece(r.pts, (pts, x, z) => {
        const t = tileOf(x, z).flat;
        if (elevated) {
          t.slab(pts, 9.0, VIADUCT_Y - 1.4, VIADUCT_Y, COL.concrete);
          t.slab(offsetLines(pts, 4.3)[0], 0.3, VIADUCT_Y, VIADUCT_Y + 1.1, COL.concrete);
          t.slab(offsetLines(pts, 4.3)[1], 0.3, VIADUCT_Y, VIADUCT_Y + 1.1, COL.concrete);
        } else {
          t.ribbon(pts, 4.0, 0.03, COL.rail);
        }
      });
      if (elevated) {
        walkAlong(r.pts, 28, (x, z, dx, dz) => {
          const t = tileOf(x, z).flat;
          this.pillars.push([x, z]);
          t.box(x, 0, z, 1.8, VIADUCT_Y - 1.4, 1.8, COL.concrete);
          // pier cap, rotated roughly by picking the dominant axis
          if (Math.abs(dx) > Math.abs(dz)) t.box(x, VIADUCT_Y - 2.4, z, 2.2, 1.0, 6.5, COL.concrete);
          else t.box(x, VIADUCT_Y - 2.4, z, 6.5, 1.0, 2.2, COL.concrete);
        });
      }
    }

    for (const wb of map.water) {
      const [x, z] = centroid(wb.pts);
      tileOf(x, z).water.polygon(wb.pts, 0.08);
    }

    const trees: TreeSpot[] = [];
    for (const pk of map.parks) {
      const [x, z] = centroid(pk.pts);
      const f = tileOf(x, z).flat;
      f.surf = SURF.grass;
      f.polygon(pk.pts, 0.03, COL.park);
      f.surf = SURF.concrete;
      if (pk.kind !== 'woods') scatter(pk.pts, 110, trees, map.water.map((w) => w.pts));   // (woods: the site plants its own, src/world/harshNagar.ts)
    }
    for (const f of map.furniture) if (f.t === 'tree') trees.push([f.p[0], f.p[1], hash2(f.p[0], f.p[1])]);

    // Buildings.
    const tanks: [number, number, number][] = [];
    const tmp = new THREE.Color();
    for (const b of map.buildings) {
      if (clearedForMela(map.area, b.pts)) continue;
      const [cx, cz] = centroid(b.pts);
      const t = tileOf(cx, cz).bld;
      const style = map.styles[b.style];
      const signs = style?.signs ?? ['#c8261a'];
      const sign = tmp.set(signs[Math.floor(b.seed * 7919) % signs.length]).clone();
      // an old bazaar row: low, shops on the road, lime wash over brick (its own colours, not the style's paint)
      const arcade = !b.kept && b.shop && b.style === 'main_road' && b.h <= map.floor_h * 2.3 && hash2(b.seed * 331, 7.7) < (opts.arcades ?? 0);
      const col = arcade ? new THREE.Color(LIME[Math.floor(b.seed * 4999) % LIME.length]) : new THREE.Color(b.color);
      addBuilding(t, b.pts, b.base, b.h, col, b.shop, new Set(b.front), b.seed,
        [sign.r, sign.g, sign.b], map.floor_h, style?.balcony_share ?? 0.3, arcade, !!b.brick && !arcade, !!b.kept && !b.brick);
      // Black Sintex-style rooftop water tanks on most houses.
      if (b.h < 20 && b.seed > 0.3 && Math.abs(signedArea(b.pts)) > 35) tanks.push([cx, b.base + b.h, cz]);
      this.stats.buildings++;
    }

    for (const [, t] of tiles) {
      this.add(t.flat, this.mats.flat, false, true);
      this.add(t.water, this.mats.water, false, true);
      const m = this.add(t.bld, this.mats.facade, true, true);
      if (m) this.buildingMeshes.push(m);
    }
    this.addTrees(trees.filter(([x, z]) => (map.area !== 'moti_jheel' || (!inMela(x, z, 12) && treeClear(x, z))) && !clear?.(x, z)));   // the mela occupies a clearing; the statue stands clear
    this.addTanks(tanks);
  }

  /**
   * The metro (CityOpts.twinViaduct): the two tracks' lines, wherever they run side by side, become one deck along the
   * middle between them; a box girder (wings over a narrow box, so it has a real underside over the street), parapets;
   * a round pier every span (one, not one per track) under a flared hammerhead cap, and hospital and coaching posters on
   * some of them, facing the traffic.
   */
  private viaduct(tileOf: (x: number, z: number) => { flat: MeshBuilder }): void {
    const lines = this.map.rails.filter((r) => r.bridge || r.layer > 0 || r.kind === 'subway').map((r) => densify(r.pts, 8));
    const partner = (x: number, z: number, j: number) => {
      let best: { x: number; z: number; k: number; d: number } | null = null;
      lines.forEach((l, k) => {
        if (k === j) return;
        const q = nearestOnLine(l, x, z);
        if (q.d < 6 && (!best || q.d < best.d)) best = { ...q, k };
      });
      return best as { x: number; z: number; k: number; d: number } | null;
    };
    const runs: P2[][] = [];
    lines.forEach((pts, j) => {
      let run: P2[] = [];
      const flush = () => { if (run.length >= 2) runs.push(run); run = []; };
      let prevMid: P2 | null = null;
      for (const [x, z] of pts) {
        const h = partner(x, z, j);
        const mid: P2 = h ? [(x + h.x) / 2, (z + h.z) / 2] : [x, z];
        if (h && h.k < j) {                 // drawn already, by the line it runs beside: join this one's end to it
          if (run.length) { run.push(mid); flush(); }
          prevMid = mid;
          continue;
        }
        if (!run.length && prevMid) run.push(prevMid);
        prevMid = null;
        run.push(mid);
      }
      flush();
    });
    const Y = VIADUCT_Y, cap0 = Y - 3.5, cap1 = Y - 2.0;
    const DECK: P2[] = [[-1.7, Y - 2.0], [1.7, Y - 2.0], [2.3, Y - 0.75], [4.8, Y - 0.42], [4.8, Y], [-4.8, Y], [-4.8, Y - 0.42], [-2.3, Y - 0.75]];
    const PARA: P2[][] = [[[4.45, Y], [4.8, Y], [4.8, Y + 1.1], [4.45, Y + 1.1]], [[-4.8, Y], [-4.45, Y], [-4.45, Y + 1.1], [-4.8, Y + 1.1]]];
    const CAP: P2[] = [[-1.2, cap0], [1.2, cap0], [3.5, cap1 - 0.55], [3.5, cap1], [-3.5, cap1], [-3.5, cap1 - 0.55]];
    const pier = C('#a9a59c'), deck = C('#b4b0a7');
    const posters = new MeshBuilder();
    // a pier that would stand on a narrow road's carriageway (no median: a lane under the viaduct) moves aside to its
    // edge, still under its cap (the cap and the deck stay over the line)
    const narrow = this.map.roads.filter((r) => DRIVABLE.has(r.cls) && !r.bridge && !r.median && !r.oneway);
    const aside = (x: number, z: number, dx: number, dz: number): P2 => {
      const nx = -dz, nz = dx;
      const onRoad = (px: number, pz: number) => narrow.some((r) => {
        for (let i = 1; i < r.pts.length; i++) {
          const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
          const t = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / l2));
          if (Math.hypot(px - ax - ex * t, pz - az - ez * t) < r.w / 2 + 1.25) return true;
        }
        return false;
      });
      if (!onRoad(x, z)) return [x, z];
      for (let k = 0.25; k <= 3.2; k += 0.25) for (const e of [1, -1]) if (!onRoad(x + nx * k * e, z + nz * k * e)) return [x + nx * k * e, z + nz * k * e];
      return [x, z];
    };
    for (const run of runs) {
      forEachTilePiece(run, (pts, x, z) => {
        const t = tileOf(x, z).flat;
        t.extrude(pts, DECK, deck, true);
        for (const p of PARA) t.extrude(pts, p, deck, true);
      });
      walkAlong(run, 30, (x, z, dx, dz) => {
        if (this.pillars.some(([px, pz]) => Math.abs(px - x) < 15 && Math.abs(pz - z) < 15)) return;
        const [px, pz] = aside(x, z, dx, dz);
        this.pillars.push([px, pz]);
        const t = tileOf(x, z).flat;
        t.column(px, pz, 1.05, 0, cap0 + 0.1, pier, 14);
        t.extrude([[x - dx * 1.1, z - dz * 1.1], [x + dx * 1.1, z + dz * 1.1]], CAP, pier, true, true);
        if (hash2(x * 0.7, z) < 0.45) addPosters(posters, px, pz, dx, dz, hash2(z, x * 1.3));
      }, 14);
    }
    if (!posters.empty) {
      const m = new THREE.Mesh(posters.build(), posterMaterial());
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
      this.stats.drawCalls++;
    }
  }

  private add(mb: MeshBuilder, mat: THREE.Material, cast: boolean, receive: boolean): THREE.Mesh | null {
    if (mb.empty) return null;
    const mesh = new THREE.Mesh(mb.build(), mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    this.stats.drawCalls++;
    this.stats.triangles += mb.pos.length / 9;
    return mesh;
  }

  private buildGround(holes?: P2[][]): void {
    const [x0, z0, x1, z1] = this.map.bounds;
    const W = x1 - x0 + 600, D = z1 - z0 + 600, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // tinted: a vertex every GROUND_STEP m so the colour can change across the ground; plain: one quad
    // with holes: one shape round them (a shape's y is -z once laid flat), centred like the plane
    let g: THREE.BufferGeometry;
    if (holes?.length) {
      const sh = new THREE.Shape([new THREE.Vector2(-W / 2, -D / 2), new THREE.Vector2(W / 2, -D / 2), new THREE.Vector2(W / 2, D / 2), new THREE.Vector2(-W / 2, D / 2)]);
      for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x - cx, -(z - cz)))));
      g = new THREE.ShapeGeometry(sh);
    } else g = this.tint ? new THREE.PlaneGeometry(W, D, Math.ceil(W / GROUND_STEP), Math.ceil(D / GROUND_STEP)) : new THREE.PlaneGeometry(W, D);
    g.rotateX(-Math.PI / 2);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, SURF.dirt, 0);
    const pos = g.getAttribute('position'), n = pos.count;
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      c.copy(COL.ground);
      if (this.tint) this.tint(pos.getX(i) + cx, pos.getZ(i) + cz, c);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, this.mats.flat);
    m.position.set(cx, 0, cz);
    m.receiveShadow = true;
    this.group.add(m);
    this.stats.drawCalls++;
  }

  private addTrees(trees: TreeSpot[]): void {
    for (const im of makeTrees(trees)) {
      this.group.add(im);
      this.stats.drawCalls++;
    }
  }

  private addTanks(tanks: [number, number, number][]): void {
    if (!tanks.length) return;
    const g = new THREE.CylinderGeometry(0.6, 0.6, 1.1, 10);
    g.translate(0, 0.55, 0);
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: COL.tank, roughness: 0.6 }), tanks.length);
    const m = new THREE.Matrix4();
    tanks.forEach(([x, y, z], i) => {
      const h = hash2(x, z);
      im.setMatrixAt(i, m.makeTranslation(x + (h - 0.5) * 3, y, z + (hash2(z, x) - 0.5) * 3));
    });
    im.castShadow = true;
    this.group.add(im);
    this.stats.drawCalls++;
  }
}

/**
 * Walls (with facade attributes), flat roof, roof parapet and chajja sunshades for one footprint.
 * facade.y: 1 = wall with windows, 2 = plain trim (parapet, ledges), 0 = roof.
 */
function addBuilding(m: MeshBuilder, poly: P2[], base: number, h: number, col: THREE.Color, shop: boolean,
                     front: Set<number>, seed: number, sign: number[], floorH: number, balconyShare: number, arcade = false, brick = false, kept = false): void {
  const top = base + h;
  const n = poly.length;
  const area = Math.abs(signedArea(poly));
  const floors = Math.max(1, Math.round(h / floorH));
  const parapet = area > 20 ? 0.9 + (seed > 0.7 ? 0.3 : 0) : 0;
  const trimCol = col.clone().lerp(WHITE_C, 0.12);
  const bay = arcade ? 3.3 : 3.0 + (Math.floor(seed * 1000) % 2) * 0.6;   // window bay width (an arcade's: one arch), read by the facade shader
  const H = (k: number) => hash2(seed * 977 + k, k * 3.7 + seed);
  let u = 0;
  for (let i = 0; i < n; i++) {
    const a = poly[i], c = poly[(i + 1) % n];
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len < 1e-3) continue;
    let nx = (c[1] - a[1]) / len, nz = -(c[0] - a[0]) / len;
    const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    if (pointInPoly(mx + nx * 0.05, mz + nz * 0.05, poly)) {
      nx = -nx;
      nz = -nz;
    }
    const isFront = front.has(i);
    const isShop = shop && isFront;
    const ex = [isShop ? 1 : 0, 1, seed, isFront ? 1 : 0];
    const trim = [0, 2, seed, 0];
    const nn: [number, number, number] = [nx, 0, nz];
    const dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len;

    // --- balcony run (stacked over the floors) decided first: the shader opens door-windows for it
    const cells0 = Math.ceil((u + 0.3) / bay), cells1 = Math.floor((u + len - 0.3) / bay); // whole bays on this wall
    const nCells = cells1 - cells0;
    let bk0 = -1, bk = 0;
    if (floors >= 2 && nCells >= 2 && (isFront || H(i + 40) > 0.7) && H(i + 11) < balconyShare) {
      bk = Math.min(nCells, 1 + Math.floor(H(i + 21) * 3));
      bk0 = cells0 + Math.floor(H(i + 31) * (nCells - bk + 1));
    }
    m.fx = [bay, bk0 >= 0 ? bk0 + 1 : 0, bk, arcade ? 1 : brick ? 2 : kept ? 3 : 0];   // fx.w: 1 an arcade, 2 bare brick, 3 kept up
    const quad = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, nrm: V3, e: number[],
                  cc: THREE.Color, uOff = 0) => {
      const L = Math.hypot(x1 - x0, z1 - z0);
      const p0: V3 = [x0, y0, z0], p1: V3 = [x1, y0, z1], p2: V3 = [x1, y1, z1], p3: V3 = [x0, y1, z0];
      const v0 = y0 - base, v1 = y1 - base;
      m.tri(p0, p1, p2, nrm, cc, [u + uOff, v0], [u + uOff + L, v0], [u + uOff + L, v1], e, sign);
      m.tri(p0, p2, p3, nrm, cc, [u + uOff, v0], [u + uOff + L, v1], [u + uOff, v1], e, sign);
    };
    quad(a[0], a[1], c[0], c[1], base, top, nn, ex, col);

    // --- attached details: edge-aligned boxes and panels (s along the wall, d out from it)
    const at = (s: number, d: number, y: number): V3 => [a[0] + dx * s + nx * d, y, a[1] + dz * s + nz * d];
    const panel = (p0: V3, p1: V3, p2: V3, p3: V3, nrm: V3, e: number[], cc: THREE.Color,
                   uv: [number, number][]) => {
      m.tri(p0, p1, p2, nrm, cc, uv[0], uv[1], uv[2], e, sign);
      m.tri(p0, p2, p3, nrm, cc, uv[0], uv[2], uv[3], e, sign);
    };
    const abox = (s0: number, s1: number, y0: number, y1: number, d0: number, d1: number, e: number[], cc: THREE.Color) => {
      const v0 = y0 - base, v1 = y1 - base;
      panel(at(s0, d1, y0), at(s1, d1, y0), at(s1, d1, y1), at(s0, d1, y1), nn, e, cc,
        [[u + s0, v0], [u + s1, v0], [u + s1, v1], [u + s0, v1]]);                              // front
      panel(at(s0, d0, y1), at(s1, d0, y1), at(s1, d1, y1), at(s0, d1, y1), [0, 1, 0], e, cc,
        [[u + s0, v1], [u + s1, v1], [u + s1, v1], [u + s0, v1]]);                              // top
      panel(at(s0, d0, y0), at(s1, d0, y0), at(s1, d1, y0), at(s0, d1, y0), [0, -1, 0], e, cc,
        [[u + s0, v0], [u + s1, v0], [u + s1, v0], [u + s0, v0]]);                              // bottom
      panel(at(s0, d0, y0), at(s0, d1, y0), at(s0, d1, y1), at(s0, d0, y1), [-dx, 0, -dz], e, cc,
        [[u + s0 + d0, v0], [u + s0 + d1, v0], [u + s0 + d1, v1], [u + s0 + d0, v1]]);          // ends
      panel(at(s1, d0, y0), at(s1, d1, y0), at(s1, d1, y1), at(s1, d0, y1), [dx, 0, dz], e, cc,
        [[u + s1 + d0, v0], [u + s1 + d1, v0], [u + s1 + d1, v1], [u + s1 + d0, v1]]);
    };
    // open railing panel visible from both sides (the shader discards the gaps)
    const rail = (p0: V3, p1: V3, p2: V3, p3: V3, nrm: V3, uv: [number, number][]) => {
      const e = [0, 3, seed, 0];
      panel(p0, p1, p2, p3, nrm, e, trimCol, uv);
      panel(p0, p1, p2, p3, [-nrm[0], -nrm[1], -nrm[2]], e, trimCol, uv);
    };
    if (bk0 >= 0) {
      const s0 = bk0 * bay - u, s1 = (bk0 + bk) * bay - u, D = 1.15;
      for (let f = 1; f < floors; f++) {
        const y = base + f * floorH, v0 = y - base, v1 = v0 + 1.05;
        abox(s0, s1, y - 0.14, y, 0, D, trim, trimCol);
        rail(at(s0, D, y), at(s1, D, y), at(s1, D, y + 1.05), at(s0, D, y + 1.05), nn,
          [[u + s0, v0], [u + s1, v0], [u + s1, v1], [u + s0, v1]]);
        for (const [ss, sg] of [[s0, -1], [s1, 1]] as [number, number][]) {
          rail(at(ss, 0, y), at(ss, D, y), at(ss, D, y + 1.05), at(ss, 0, y + 1.05), [sg * dx, 0, sg * dz],
            [[u + ss, v0], [u + ss + D, v0], [u + ss + D, v1], [u + ss, v1]]);
        }
      }
    }
    // split-AC outdoor units hung under the windows
    if (floors >= 2 && len >= bay) {
      for (let k = cells0; k < cells1; k++) {
        if (bk0 >= 0 && k >= bk0 && k < bk0 + bk) continue;
        for (let f = 1; f < floors; f++) {
          if (H(k * 13 + f * 7 + i) > (isFront ? 0.2 : 0.1)) continue;
          const sc = (k + 0.5) * bay - u, y = base + f * floorH + 0.32;
          abox(sc - 0.42, sc + 0.42, y, y + 0.52, 0.02, 0.36, [0, 5, seed, 0], WHITE_C);
        }
      }
    }
    // shop frontage: striped awnings and hanging blade signs, one decision per 7 m of shutters
    // an arcade: one long sheet of corrugated tin over the arches, on most
    if (isShop && arcade && len > 3 && H(i + 61) < 0.65) {
      const yT = base + 3.0, yB = base + 2.62, D = 1.7, e = [0, 7, seed, 0], tin = WHITE_C;
      const slope: V3 = [nx * 0.22, 0.97, nz * 0.22];
      const pts = [at(0.15, 0, yT), at(len - 0.15, 0, yT), at(len - 0.15, D, yB), at(0.15, D, yB)];
      const uvs: [number, number][] = [[u, 0], [u + len, 0], [u + len, D], [u, D]];
      panel(pts[0], pts[1], pts[2], pts[3], slope, e, tin, uvs);
      panel(pts[0], pts[1], pts[2], pts[3], [-slope[0], -slope[1], -slope[2]], e, tin, uvs);
      // its bamboo props down to the footpath, at the ends and every 3 m or so
      const props = Math.max(2, Math.round(len / 3.2));
      for (let k = 0; k <= props; k++) {
        const sp = 0.35 + (len - 0.7) * (k / props);
        abox(sp - 0.04, sp + 0.04, base, yB, D - 0.12, D - 0.04, [0, 2, seed, 0], BAMBOO);
      }
    } else if (isShop) {
      for (let seg = Math.floor(u / 7); seg <= Math.floor((u + len) / 7); seg++) {
        const s0 = Math.max(0.3, seg * 7 - u + 0.3), s1 = Math.min(len - 0.3, (seg + 1) * 7 - u - 0.3);
        if (s1 - s0 < 2.5) continue;
        const e = [0, 4, seed, 0], aw = new THREE.Color(sign[0], sign[1], sign[2]);
        if (H(seg * 5 + 3) < 0.45) {
          const yT = base + 2.3, yB = base + 1.95, D = 1.25;
          const slope: V3 = [nx * 0.3, 0.95, nz * 0.3];
          const pts = [at(s0, 0, yT), at(s1, 0, yT), at(s1, D, yB), at(s0, D, yB)];
          const uvs: [number, number][] = [[u + s0, 0], [u + s1, 0], [u + s1, 0], [u + s0, 0]];
          panel(pts[0], pts[1], pts[2], pts[3], slope, e, aw, uvs);
          panel(pts[0], pts[1], pts[2], pts[3], [-slope[0], -slope[1], -slope[2]], e, aw, uvs);
          panel(at(s0, D, yB - 0.22), at(s1, D, yB - 0.22), at(s1, D, yB), at(s0, D, yB), nn, e, aw,
            [[u + s0, 0], [u + s1, 0], [u + s1, 0], [u + s0, 0]]);
        }
        if (H(seg * 5 + 4) < 0.35) {
          const sb = s1 - 0.3;
          abox(sb - 0.05, sb + 0.05, base + 3.4, base + 4.7, 0.12, 1.0, [0, 6, seed, 0], aw);
        }
      }
    }

    if (parapet) {
      const ix = -nx * 0.2, iz = -nz * 0.2, py = top + parapet;
      quad(a[0], a[1], c[0], c[1], top, py, nn, trim, col);                                   // outside
      quad(a[0] + ix, a[1] + iz, c[0] + ix, c[1] + iz, top, py, [-nx, 0, -nz], trim, trimCol); // inside
      m.tri([a[0], py, a[1]], [c[0], py, c[1]], [c[0] + ix, py, c[1] + iz], [0, 1, 0], trimCol,
        [u, h + parapet], [u + len, h + parapet], [u + len, h + parapet], trim, sign);
      m.tri([a[0], py, a[1]], [c[0] + ix, py, c[1] + iz], [a[0] + ix, py, a[1] + iz], [0, 1, 0], trimCol,
        [u, h + parapet], [u + len, h + parapet], [u, h + parapet], trim, sign);
    }

    // Chajja: concrete sunshade over each floor's windows; a deep awning slab over shop shutters.
    if (len >= 2.0) {
      for (let f = 0; f < floors; f++) {
        const shopRow = isShop && f === 0;
        const y = base + f * floorH + (shopRow ? 0.98 : 0.8) * floorH;
        if (y > top - 0.15) continue;
        const d = shopRow ? 0.9 : 0.45, th = shopRow ? 0.14 : 0.1;
        const ox = nx * d, oz = nz * d;
        const A: P2 = [a[0] + ox, a[1] + oz], B: P2 = [c[0] + ox, c[1] + oz];
        quad(A[0], A[1], B[0], B[1], y - th, y, nn, trim, trimCol);                       // front lip
        m.tri([a[0], y, a[1]], [c[0], y, c[1]], [B[0], y, B[1]], [0, 1, 0], trimCol,
          [u, y - base], [u + len, y - base], [u + len, y - base], trim, sign);           // top
        m.tri([a[0], y, a[1]], [B[0], y, B[1]], [A[0], y, A[1]], [0, 1, 0], trimCol,
          [u, y - base], [u + len, y - base], [u, y - base], trim, sign);
        m.tri([a[0], y - th, a[1]], [c[0], y - th, c[1]], [B[0], y - th, B[1]], [0, -1, 0], trimCol,
          [u, 0], [u, 0], [u, 0], trim, sign);                                           // underside
        m.tri([a[0], y - th, a[1]], [B[0], y - th, B[1]], [A[0], y - th, A[1]], [0, -1, 0], trimCol,
          [u, 0], [u, 0], [u, 0], trim, sign);
      }
    }
    u += len;
  }
  // stair headroom (mumty) on larger roofs
  if (area > 45 && seed > 0.3 && floors >= 2) {
    const [cx, cz] = centroid(poly);
    const sx = 2.3, sz = 2.3, mh = 2.5, e = [0, 2, seed, 0];
    const ok = [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([ax, az]) => pointInPoly(cx + ax * sx, cz + az * sz, poly));
    if (ok) {
      const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, y1 = top + mh;
      const q = (p: V3[], nrm: V3) => {
        const uv: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
        m.tri(p[0], p[1], p[2], nrm, trimCol, uv[0], uv[1], uv[2], e, sign);
        m.tri(p[0], p[2], p[3], nrm, trimCol, uv[0], uv[2], uv[3], e, sign);
      };
      q([[x0, top, z1], [x1, top, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
      q([[x0, top, z0], [x1, top, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1]);
      q([[x1, top, z0], [x1, top, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0]);
      q([[x0, top, z0], [x0, top, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
      q([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]);
    }
  }
  // --- the roofline is not a ruled line: what people build on their roofs --------------------------------
  // an upright block on the roof, x0..x1 by z0..z1, y0 to y1: `e` its facade mode, uv in metres round it
  const block = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, e: number[], cc: THREE.Color, topE = e) => {
    const side = (ax: number, az: number, bx: number, bz: number, nrm: V3, u0: number) => {
      const L = Math.hypot(bx - ax, bz - az), v1 = y1 - y0;
      m.tri([ax, y0, az], [bx, y0, bz], [bx, y1, bz], nrm, cc, [u0, 0], [u0 + L, 0], [u0 + L, v1], e, sign);
      m.tri([ax, y0, az], [bx, y1, bz], [ax, y1, az], nrm, cc, [u0, 0], [u0 + L, v1], [u0, v1], e, sign);
    };
    const W = x1 - x0, D = z1 - z0;
    side(x0, z1, x1, z1, [0, 0, 1], 0);
    side(x1, z1, x1, z0, [1, 0, 0], W);
    side(x1, z0, x0, z0, [0, 0, -1], W + D);
    side(x0, z0, x0, z1, [-1, 0, 0], 2 * W + D);
    m.tri([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [0, 1, 0], cc, [x0, z0], [x1, z0], [x1, z1], topE, sign);
    m.tri([x0, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], cc, [x0, z0], [x1, z1], [x0, z1], topE, sign);
  };
  const [rcx, rcz] = centroid(poly);
  if (!arcade) {
    // a room added on the roof years later, in bare brick, never plastered: off to one side of the roof
    if (area > 70 && H(91) < 0.42 && !kept) {
      const sx = 3 + H(92) * 2.6, sz = 3 + H(93) * 2.2, rh = floorH * 0.95;
      for (let k = 0; k < 8; k++) {
        const ang = (Math.floor(H(94) * 8) + k) * Math.PI / 4, d = 3.6 + H(96 + k) * 3;
        const ox = rcx + Math.cos(ang) * d, oz = rcz + Math.sin(ang) * d;
        const fits = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].every(([ax, az]) => pointInPoly(ox + ax * (sx / 2 + 0.5), oz + az * (sz / 2 + 0.5), poly));
        if (!fits) continue;
        const keep = m.fx;
        m.fx = [3, 0, 0, 2];
        block(ox - sx / 2, ox + sx / 2, oz - sz / 2, oz + sz / 2, top, top + rh, [0, 1, seed, 0], col, [0, 0, seed, 0]);
        m.fx = keep;
        break;
      }
    }
    // the next floor's columns left standing above the roof, their rusty bars out of the top: at the corners
    if (parapet && H(95) < 0.5 && !kept) {
      const rust = new THREE.Color(0.16, 0.09, 0.055), stub = [0, 2, seed, 0];
      let put = 0;
      for (let i = 0; i < n && put < 6; i++) {
        const prev = poly[(i + n - 1) % n], cur = poly[i], next = poly[(i + 1) % n];
        if (Math.hypot(next[0] - cur[0], next[1] - cur[1]) < 2.5 || Math.hypot(prev[0] - cur[0], prev[1] - cur[1]) < 2.5) continue;
        // in from the corner, toward the roof's middle
        const tx = rcx - cur[0], tz = rcz - cur[1], tl = Math.hypot(tx, tz) || 1;
        const x = cur[0] + (tx / tl) * 0.45, z = cur[1] + (tz / tl) * 0.45;
        if (!pointInPoly(x, z, poly)) continue;
        const hh = parapet + 0.25 + H(120 + i) * 0.7, y1 = top + hh;
        block(x - 0.13, x + 0.13, z - 0.13, z + 0.13, top, y1, stub, trimCol);
        for (const [bx, bz] of [[-0.07, -0.07], [0.07, -0.07], [0.07, 0.07], [-0.07, 0.07]]) {
          const lean = (H(140 + i + bx * 9) - 0.5) * 0.02;
          block(x + bx - 0.012 + lean, x + bx + 0.012 + lean, z + bz - 0.012, z + bz + 0.012, y1, y1 + 0.35 + H(160 + i + bz * 7) * 0.45, stub, rust);
        }
        put++;
      }
    }
  }
  const contour = poly.map(([x, z]) => new THREE.Vector2(x, z));
  const roof = [0, 0, seed, 0];
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    m.tri([poly[i][0], top, poly[i][1]], [poly[j][0], top, poly[j][1]], [poly[k][0], top, poly[k][1]],
      [0, 1, 0], col, [poly[i][0], poly[i][1]], [poly[j][0], poly[j][1]], [poly[k][0], poly[k][1]], roof, sign);
  }
}

type V3 = [number, number, number];
const WHITE_C = new THREE.Color(1, 1, 1);
const BAMBOO = new THREE.Color('#7a6a4c');
/** an old bazaar row's lime wash: cream, ochre, a dusty yellow, a faded pink */
const LIME = ['#d8c8a2', '#cdb184', '#e0d3b6', '#c9a77c', '#d6b9a0', '#cfc09a'];

/** points every `step` m or closer along a polyline (its own vertices kept) */
export function densify(pts: P2[], step: number): P2[] {
  const out: P2[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return out;
}

/** the nearest point on a polyline to (x, z), and how far */
export function nearestOnLine(pts: P2[], x: number, z: number): { x: number; z: number; d: number } {
  let best = { x: pts[0][0], z: pts[0][1], d: Infinity };
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
    const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
    if (d < best.d) best = { x: qx, z: qz, d };
  }
  return best;
}

/**
 Two posters on a pier, one facing each way along the road (as the hospital ads on the piers over Benajhabar Road): a
 dark steel frame, the print in it (one of the four in posterMaterial's sheet).
*/
function addPosters(mb: MeshBuilder, x: number, z: number, dx: number, dz: number, h: number): void {
  const W = 1.3, y0 = 2.9, y1 = 5.6, R = 1.1;
  const frame = new THREE.Color('#2b2c2e'), white = WHITE_C;
  for (const sg of [-1, 1]) {
    const fx = dx * sg, fz = dz * sg, rx = -fz, rz = fx;            // facing out along the road, and its right
    const cx = x + fx * R, cz = z + fz * R;
    const P = (s: number, y: number, o = 0): V3 => [cx + rx * s + fx * o, y, cz + rz * s + fz * o];
    const n: V3 = [fx, 0, fz];
    mb.tri(P(-W / 2 - 0.06, y0 - 0.06, 0.02), P(W / 2 + 0.06, y0 - 0.06, 0.02), P(W / 2 + 0.06, y1 + 0.06, 0.02), n, frame, [0.999, 0.999], [0.999, 0.999], [0.999, 0.999]);
    mb.tri(P(-W / 2 - 0.06, y0 - 0.06, 0.02), P(W / 2 + 0.06, y1 + 0.06, 0.02), P(-W / 2 - 0.06, y1 + 0.06, 0.02), n, frame, [0.999, 0.999], [0.999, 0.999], [0.999, 0.999]);
    const k = Math.floor(((h * 7 + (sg > 0 ? 0.5 : 0)) % 1) * 4), u0 = k / 4 + 0.004, u1 = (k + 1) / 4 - 0.004;
    mb.tri(P(-W / 2, y0, 0.05), P(W / 2, y0, 0.05), P(W / 2, y1, 0.05), n, white, [u0, 0], [u1, 0], [u1, 1]);
    mb.tri(P(-W / 2, y0, 0.05), P(W / 2, y1, 0.05), P(-W / 2, y1, 0.05), n, white, [u0, 0], [u1, 1], [u0, 1]);
  }
}

/** four made-up ads on one sheet: a hospital (a doctor's portrait), a coaching institute, a jeweller, a phone shop */
function posterMaterial(): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d')!;
  const looks = [
    { bg: '#f6f1e7', band: '#e07a1f', ink: '#1c3a6b', face: true },
    { bg: '#1d4fa3', band: '#f2c21b', ink: '#ffffff', face: true },
    { bg: '#7a1022', band: '#e8c46a', ink: '#f8e7b5', face: false },
    { bg: '#ffffff', band: '#d6262b', ink: '#222222', face: false },
  ];
  looks.forEach((l, i) => {
    const x = i * 128;
    g.fillStyle = l.bg; g.fillRect(x, 0, 128, 256);
    g.fillStyle = l.band; g.fillRect(x, 0, 128, 34); g.fillRect(x, 226, 128, 30);
    g.fillStyle = l.ink;
    for (let k = 0; k < 3; k++) g.fillRect(x + 12, 8 + k * 9, 60 + ((k * 37 + i * 11) % 40), 5);   // the name in the band
    if (l.face) {
      g.fillStyle = '#c99a78'; g.beginPath(); g.ellipse(x + 64, 92, 26, 32, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2a1d17'; g.beginPath(); g.ellipse(x + 64, 70, 28, 16, 0, Math.PI, Math.PI * 2); g.fill();
      g.fillStyle = l.band === '#e07a1f' ? '#ffffff' : '#163a7a'; g.fillRect(x + 30, 122, 68, 36);   // the coat
    } else {
      g.strokeStyle = l.band; g.lineWidth = 5; g.beginPath(); g.arc(x + 64, 100, 34, 0, Math.PI * 2); g.stroke();
      g.fillStyle = l.band; g.fillRect(x + 48, 84, 32, 32);
    }
    g.fillStyle = l.ink;
    for (let k = 0; k < 6; k++) g.fillRect(x + 14, 170 + k * 9, 100 - ((k * 23 + i * 7) % 45), 4);   // the small print
    g.fillStyle = l.ink === '#ffffff' ? '#1d4fa3' : '#ffffff';
    for (let k = 0; k < 2; k++) g.fillRect(x + 14, 232 + k * 10, 90 - k * 30, 5);
  });
  g.fillStyle = '#2b2c2e'; g.fillRect(506, 0, 6, 6);   // the frame's colour, in the top corner (uv 0.999: the sheet is flipped)
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: 0.08 });
}

function makeWaterMaterial(): THREE.MeshStandardMaterial {
  // a pond: still, green with weed, small ripples
  return makeWater({ deep: '#34432f', shallow: '#5d6645', flow: [0.06, 0.04], scale: 0.6, both: true });   // (seen from under it too: he swims in it)
}

function dashes(m: MeshBuilder, pts: P2[], y: number): void {
  const dash = 3, gap = 4;
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 1e-3) continue;
    const dx = (bx - ax) / L, dz = (bz - az) / L;
    const nx = -dz * 0.07, nz = dx * 0.07;
    let s = carry;
    while (s < L) {
      const e = Math.min(s + dash, L);
      m.quadUp([ax + dx * s + nx, y, az + dz * s + nz], [ax + dx * s - nx, y, az + dz * s - nz],
        [ax + dx * e - nx, y, az + dz * e - nz], [ax + dx * e + nx, y, az + dz * e + nz], COL.mark);
      s += dash + gap;
    }
    carry = s - L;
  }
}

/** Calls fn for each run of consecutive segments that falls in the same tile. */
function forEachTilePiece(pts: P2[], fn: (pts: P2[], x: number, z: number) => void): void {
  let cur: P2[] = [pts[0]];
  let key = '';
  let kx = 0, kz = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, mz = (pts[i][1] + pts[i + 1][1]) / 2;
    const k = `${Math.floor(mx / TILE)},${Math.floor(mz / TILE)}`;
    if (key && k !== key) {
      fn(cur, kx, kz);
      cur = [pts[i]];
    }
    key = k;
    kx = mx;
    kz = mz;
    cur.push(pts[i + 1]);
  }
  if (cur.length >= 2) fn(cur, kx, kz);
}

/** Points every `step` meters along a polyline, with the local direction. */
export function walkAlong(pts: P2[], step: number, fn: (x: number, z: number, dx: number, dz: number) => void,
                          offset = step / 2): void {
  let s = offset;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 1e-3) continue;
    const dx = (bx - ax) / L, dz = (bz - az) / L;
    while (s < L) {
      fn(ax + dx * s, az + dz * s, dx, dz);
      s += step;
    }
    s -= L;
  }
}

function scatter(poly: P2[], areaPer: number, out: TreeSpot[], avoid: P2[][] = []): void {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of poly) {
    x0 = Math.min(x0, x);
    z0 = Math.min(z0, z);
    x1 = Math.max(x1, x);
    z1 = Math.max(z1, z);
  }
  let count = Math.floor(Math.abs(signedArea(poly)) / areaPer);
  let tries = count * 4;
  let i = 0;
  while (count > 0 && tries-- > 0) {
    i++;
    const x = x0 + hash2(x0 + i, z0) * (x1 - x0);
    const z = z0 + hash2(z0, x0 + i * 1.7) * (z1 - z0);
    if (pointInPoly(x, z, poly) && !avoid.some((a) => pointInPoly(x, z, a))) {
      out.push([x, z, hash2(x, z)]);
      count--;
    }
  }
}
