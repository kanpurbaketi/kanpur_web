import * as THREE from 'three';
import { cullFar, splitInstances } from './chunks';
import { walkAlong } from './city';
import { FOOTPATHS } from './footpaths';
import { noiseTexture } from './textures';
import { DRIVABLE, hash2, pointInPoly, type MapData, type P2 } from './types';

/*
 Grass and weeds standing up out of the ground, the town over: tufts along the foot of walls and the edges of the lanes
 where nobody walks, thick on the verges past the footpaths, clumps over the open ground and the parks. The ground's own
 shader (ground.ts) paints the patches; these stand in them, so the ground is not a flat picture seen from a man's height.
 Each tuft is three crossed cards of blades (a drawn texture, cut out by its alpha): a dozen triangles, so tens of
 thousands are cheap. Instanced, each its own green or straw, cut into squares and left out past a distance (chunks.ts);
 they sway in the wind.
*/

const wind = { value: 0 };
/** the wind's clock (s) */
export function weedWind(t: number): void { wind.value = t; }

function rng(seed: number): () => number {
  let a = Math.floor(seed * 4294967296) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** blades fanning up from the middle of the bottom edge: pale (the instance's colour tints them), darker at the root */
function bladeTexture(): THREE.CanvasTexture {
  const W = 256, H = 128, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const R = rng(0.37);
  for (let i = 0; i < 90; i++) {
    const x0 = W / 2 + (R() - 0.5) * W * 0.5, lean = (R() - 0.5) * 1.5 + (x0 - W / 2) / W * 1.6;
    const len = H * (0.35 + R() * 0.62), w = 1.6 + R() * 2.6;
    const x1 = x0 + lean * len * 0.5, y1 = H - len;
    const cx = x0 + lean * len * 0.12, cy = H - len * 0.6;
    const l = 62 + R() * 30;
    const grad = g.createLinearGradient(0, H, 0, y1);
    grad.addColorStop(0, `hsl(70,18%,${l * 0.5}%)`);
    grad.addColorStop(0.5, `hsl(72,20%,${l}%)`);
    grad.addColorStop(1, `hsl(${58 + R() * 16},${22 + R() * 14}%,${l + 8}%)`);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x0 - w / 2, H);
    g.quadraticCurveTo(cx - w / 2, cy, x1, y1);
    g.quadraticCurveTo(cx + w / 2, cy, x0 + w / 2, H);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** three cards crossed at 60°, standing on the origin, 1 m wide and 0.5 m high (scaled per tuft); normals up, so it takes the ground's light */
function tuftGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], nor: number[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3 + 0.2, cx = Math.cos(a) * 0.5, cz = Math.sin(a) * 0.5;
    // leaning out a little at the top, so from above it is not three lines
    const ox = -Math.sin(a) * 0.12, oz = Math.cos(a) * 0.12;
    const P = [[-cx, 0, -cz, 0, 0], [cx, 0, cz, 1, 0], [cx + ox, 0.5, cz + oz, 1, 1], [-cx + ox, 0.5, -cz + oz, 0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(P[i][0], P[i][1], P[i][2]); uv.push(P[i][3], P[i][4]); nor.push(0, 1, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/**
 * Where the ground's shader paints a patch of grass on the open dirt (ground.ts, surf 2: gp), worked out here from the same
 * noise: 0 bare .. 1 the middle of a patch. The tufts stand in the patches.
 */
function patchAt(): (x: number, z: number) => number {
  const img = noiseTexture().image as { data: Uint8Array; width: number };
  const N = img.width, D = img.data;
  const red = (u: number, v: number) => {
    const fx = (u - Math.floor(u)) * N - 0.5, fy = (v - Math.floor(v)) * N - 0.5;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const at = (x: number, y: number) => D[(((y % N) + N) % N * N + ((x % N) + N) % N) * 4] / 255;
    return (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
  };
  return (x, z) => {
    const gp = red(x / 47 + 0.37, z / 47 + 0.37) * 0.6 + red(x / 6, z / 6) * 0.4;
    return Math.max(0, Math.min(1, (gp - 0.47) / 0.12));
  };
}

export interface WeedOpts {
  /** a building or a structure stands there */
  occupied: (x: number, z: number) => boolean;
  /** somewhere grass is not to grow (a site's paving, the river, a raised floor) */
  keepOff?: (x: number, z: number) => boolean;
  desktop: boolean;
}

export class Weeds {
  readonly group = new THREE.Group();
  count = 0;

  constructor(map: MapData, o: WeedOpts) {
    const spots: { x: number; y: number; z: number; s: number; c: number }[] = [];
    const cap = o.desktop ? 180000 : 40000;
    const patch = patchAt();
    const free = (x: number, z: number) => !o.occupied(x, z) && !o.keepOff?.(x, z);
    // the roads, in squares, to keep the grass off them
    const CELL = 20, segs = new Map<string, [number, number, number, number, number][]>();
    for (const r of map.roads) {
      if (r.bridge) continue;
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], pad = r.w / 2 - 0.15;
        for (let cx = Math.floor((Math.min(ax, bx) - pad) / CELL); cx <= Math.floor((Math.max(ax, bx) + pad) / CELL); cx++)
          for (let cz = Math.floor((Math.min(az, bz) - pad) / CELL); cz <= Math.floor((Math.max(az, bz) + pad) / CELL); cz++) {
            const k = cx + ',' + cz;
            let l = segs.get(k);
            if (!l) segs.set(k, (l = []));
            l.push([ax, az, bx, bz, pad]);
          }
      }
    }
    const onRoad = (x: number, z: number) => {
      const l = segs.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
      if (l) for (const [ax, az, bx, bz, pad] of l) {
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < pad) return true;
      }
      return false;
    };
    // a clump: a few tufts close together, the big ones in the middle; `dry` 0 green .. 1 straw
    const clump = (x: number, z: number, R: () => number, n: number, spread: number, size: number, dry: number) => {
      for (let j = 0; j < n; j++) {
        const a = R() * 6.283, d = Math.pow(R(), 0.7) * spread, gx = x + Math.cos(a) * d, gz = z + Math.sin(a) * d;
        if (!free(gx, gz) || onRoad(gx, gz) || FOOTPATHS.at(gx, gz) > 0) continue;
        spots.push({ x: gx, y: 0.02, z: gz, s: size * (0.55 + R() * 0.75) * (1 - 0.4 * d / (spread || 1)), c: Math.min(1, Math.max(0, dry + (R() - 0.5) * 0.5)) });
      }
    };

    // along the roads: at the very edge where there is no footpath, and thick past the footpath by the walls
    let est = 0;
    for (const r of map.roads) {
      if (r.bridge || !DRIVABLE.has(r.cls)) continue;
      for (let i = 1; i < r.pts.length; i++) est += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
    }
    const thin = Math.min(1, (cap * 0.7) / (est / 2.2 * 2 * 0.6 * 4.5));
    for (const r of map.roads) {
      if (r.bridge || !DRIVABLE.has(r.cls)) continue;
      const hw = r.w / 2;
      const walk = !!r.sidewalk && r.sidewalk !== 'no' && r.sidewalk !== 'none';
      const sw = walk ? 2.2 : 1.0;
      const R = rng(hash2(r.id, 77));
      const sides = r.median ? [1] : [1, -1];
      walkAlong(r.pts, 2.2, (px, pz, dx, dz) => {
        for (const sd of sides) {
          if (R() > 0.6 * thin) continue;
          const nx = dz * sd, nz = -dx * sd;
          const far = R() < 0.6;
          const off = far ? hw + sw * 2 + 0.2 + R() * 3.2 : hw + 0.1 + R() * 0.7;
          const x = px + nx * off + dx * (R() - 0.5) * 2, z = pz + nz * off + dz * (R() - 0.5) * 2;
          const pt = patch(x, z);
          const dry = 0.85 - 0.7 * pt;
          clump(x, z, R, (far ? 2 + Math.floor(R() * 4) : 1 + Math.floor(R() * 2)) + Math.round(pt * 4), far ? 0.9 : 0.35, far ? 0.75 : 0.5, dry);
        }
      }, R() * 2);
    }

    // the open ground: tufts standing in the patches of grass the ground's shader paints there
    {
      const R = rng(0.2291), [bx0, bz0, bx1, bz1] = map.bounds, STEP = 2.6;
      const inPark = (x: number, z: number) => map.parks.some((pk) => pointInPoly(x, z, pk.pts as P2[]));
      const room = cap * 0.55;
      let n = 0;
      // (thinned evenly if the map is big: every k-th patch cell)
      const cells = ((bx1 - bx0) / STEP) * ((bz1 - bz0) / STEP) * 0.3;
      const keep = Math.min(1, room / (cells * 1.6));
      for (let x = bx0; x < bx1 && n < room; x += STEP) for (let z = bz0; z < bz1 && n < room; z += STEP) {
        const gx = x + (R() - 0.5) * STEP, gz = z + (R() - 0.5) * STEP;
        const pt = patch(gx, gz);
        if (pt < 0.25 || R() > keep * (0.4 + 0.6 * pt)) continue;
        if (!free(gx, gz) || onRoad(gx, gz) || FOOTPATHS.at(gx, gz) > 0 || inPark(gx, gz)) continue;
        const before = spots.length;
        clump(gx, gz, R, 1 + Math.round(pt * 2), 1.1, 0.8 + 0.45 * pt, 0.75 - 0.65 * pt);
        n += spots.length - before;
      }
    }

    // the parks and the open grass: clumps all over, thinly
    const R = rng(0.6142);
    for (const pk of map.parks) {
      if (spots.length >= cap) break;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const [x, z] of pk.pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
      const n = Math.min(o.desktop ? 2600 : 800, Math.round((x1 - x0) * (z1 - z0) / 30));
      for (let i = 0; i < n && spots.length < cap; i++) {
        const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
        if (!pointInPoly(x, z, pk.pts as P2[])) continue;
        clump(x, z, R, 2 + Math.floor(R() * 5), 1.1, 0.7, 0.15 + 0.6 * hash2(Math.floor(x / 31), Math.floor(z / 31)));
      }
    }
    if (spots.length > cap) spots.length = cap;
    this.count = spots.length;
    if (!spots.length) return;

    const mat = new THREE.MeshStandardMaterial({ map: bladeTexture(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.95, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uWind = wind;
      sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 wp = instanceMatrix[3].xz;
          float sway = sin(uWind * 1.7 + wp.x * 0.35 + wp.y * 0.27) * 0.6 + sin(uWind * 2.9 + wp.x * 0.9) * 0.4;
          transformed.xz += vec2(0.09, 0.05) * sway * transformed.y * 2.0;
        #endif`);
      // lit as the ground it stands on, from either side (a card's back is not in shadow)
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`);
    };
    const im = new THREE.InstancedMesh(tuftGeometry(), mat, spots.length);
    im.name = 'weeds';
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    // (linear, as the ground's own grass in ground.ts)
    const green = new THREE.Color().setRGB(0.4, 0.54, 0.16), straw = new THREE.Color().setRGB(0.8, 0.7, 0.36), col = new THREE.Color();
    spots.forEach((s, i) => {
      const rr = hash2(s.x * 7.1, s.z * 3.3);
      im.setMatrixAt(i, m.compose(v.set(s.x, s.y, s.z), q.setFromAxisAngle(up, rr * 6.283), sc.set(s.s, s.s * (0.8 + rr * 0.7), s.s)));
      im.setColorAt(i, col.copy(green).lerp(straw, s.c).multiplyScalar(0.8 + 0.4 * hash2(s.z * 5.3, s.x)));
    });
    im.receiveShadow = true;
    const sq = splitInstances(im, 40);
    cullFar(sq, 85);
    this.group.add(sq);
  }
}
