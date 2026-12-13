import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glowUniforms, halos } from './night';

/*
 Procedural-geometry helpers shared by the mela and the street vendors:
   Geo       merge vertex-coloured boxes / cylinders / spheres / rods into one geometry
   Bulbs     emissive bulbs (octahedra) with optional chase pattern + glow sprites
   banner    canvas text banner texture
*/

export const C = (h: string) => new THREE.Color(h);
export const FEST = ['#d62828', '#f77f00', '#fcbf49', '#2a9d8f', '#3a86ff', '#e63946', '#9b5de5', '#00bbf9', '#ef476f', '#06d6a0'];
export const BULB = ['#ffb347', '#ff5a4f', '#ffe14d', '#59e36b', '#4fa9ff', '#ff6fd0'];
export const rnd = (seed: number) => { const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/**
 * A box with its arrises taken off (a chamfer of a few cm, by its size): nothing built of masonry, timber or steel has a
 * razor's edge, and the bevels catch the light. Thin things (sheets, bars, trims) stay plain boxes. Not indexed.
 */
export function softBox(sx: number, sy: number, sz: number, edge?: number): THREE.BufferGeometry {
  const thin = Math.min(sx, sy, sz);
  const e = edge ?? Math.min(0.04, thin * 0.1);
  if (e < 0.012) return new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
  const X = sx / 2, Y = sy / 2, Z = sz / 2;
  // each corner's three points: on its x face, its y face, its z face
  // worn, not machined: every corner's chamfer its own (0.55x to 1.6x), a different wear along each of its three edges,
  // by the box's size (so the same box is always the same); here and there a corner knocked right off
  const seed = sx * 12.9898 + sy * 78.233 + sz * 37.719;
  const W = (a: number, b: number, c: number, k: number) => {
    const h = rnd(seed + (a + 1) * 1.7 + (b + 1) * 3.1 + (c + 1) * 5.3 + k * 0.37);
    const chip = rnd(seed * 1.3 + a * 2.1 + b * 4.7 + c * 9.1) < 0.1 ? 2.2 : 1;
    return Math.min(e * (0.55 + 1.05 * h) * chip, thin * 0.3);
  };
  const P = (a: number, b: number, c: number, f: number): number[] =>
    f === 0 ? [a * X, b * (Y - W(a, b, c, 1)), c * (Z - W(a, b, c, 2))]
      : f === 1 ? [a * (X - W(a, b, c, 3)), b * Y, c * (Z - W(a, b, c, 4))]
        : [a * (X - W(a, b, c, 5)), b * (Y - W(a, b, c, 6)), c * Z];
  const pos: number[] = [], nor: number[] = [];
  const poly = (pts: number[][]) => {
    const [p0, p1, p2] = pts;
    let nx = (p1[1] - p0[1]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[1] - p0[1]);
    let ny = (p1[2] - p0[2]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[2] - p0[2]);
    let nz = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
    const cx = pts.reduce((t, q) => t + q[0], 0), cy = pts.reduce((t, q) => t + q[1], 0), cz = pts.reduce((t, q) => t + q[2], 0);
    const flip = nx * cx + ny * cy + nz * cz < 0;
    if (flip) { nx = -nx; ny = -ny; nz = -nz; pts = [...pts].reverse(); }
    const l = Math.hypot(nx, ny, nz) || 1;
    for (let i = 1; i < pts.length - 1; i++) for (const q of [pts[0], pts[i], pts[i + 1]]) { pos.push(q[0], q[1], q[2]); nor.push(nx / l, ny / l, nz / l); }
  };
  const S = [-1, 1];
  // the six faces
  for (const a of S) poly([P(a, -1, -1, 0), P(a, 1, -1, 0), P(a, 1, 1, 0), P(a, -1, 1, 0)]);
  for (const b of S) poly([P(-1, b, -1, 1), P(1, b, -1, 1), P(1, b, 1, 1), P(-1, b, 1, 1)]);
  for (const c of S) poly([P(-1, -1, c, 2), P(1, -1, c, 2), P(1, 1, c, 2), P(-1, 1, c, 2)]);
  // the twelve chamfers
  for (const a of S) for (const b of S) poly([P(a, b, -1, 0), P(a, b, 1, 0), P(a, b, 1, 1), P(a, b, -1, 1)]);
  for (const a of S) for (const c of S) poly([P(a, -1, c, 0), P(a, 1, c, 0), P(a, 1, c, 2), P(a, -1, c, 2)]);
  for (const b of S) for (const c of S) poly([P(-1, b, c, 1), P(1, b, c, 1), P(1, b, c, 2), P(-1, b, c, 2)]);
  // the eight corners
  for (const a of S) for (const b of S) for (const c of S) poly([P(a, b, c, 0), P(a, b, c, 1), P(a, b, c, 2)]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

// ---- geometry helpers -----------------------------------------------------------------------------

/** Collects vertex-coloured parts (position, normal, colour) and merges them into one geometry. */
export class Geo {
  private parts: THREE.BufferGeometry[] = [];

  add(g: THREE.BufferGeometry, color: THREE.Color | string, m?: THREE.Matrix4): this {
    const x = g.index ? g.toNonIndexed() : g.clone();
    if (m) x.applyMatrix4(m);
    for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal') x.deleteAttribute(k);
    const c = new THREE.Color(color);
    const n = x.getAttribute('position').count;
    x.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    this.parts.push(x);
    return this;
  }
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, color: THREE.Color | string, ry = 0): this {
    return this.add(softBox(sx, sy, sz), color, new THREE.Matrix4().makeRotationY(ry).setPosition(cx, cy, cz));
  }
  cyl(cx: number, y0: number, cz: number, r: number, h: number, color: THREE.Color | string, segs = 10, r2 = r): this {
    return this.add(new THREE.CylinderGeometry(r2, r, h, segs), color, new THREE.Matrix4().makeTranslation(cx, y0 + h / 2, cz));
  }
  sphere(cx: number, cy: number, cz: number, r: number, color: THREE.Color | string, sx = 1, sy = 1, sz = 1): this {
    return this.add(new THREE.SphereGeometry(r, 8, 6), color, new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(cx, cy, cz));
  }
  /** thin rod between two points */
  rod(a: THREE.Vector3, b: THREE.Vector3, r: number, color: THREE.Color | string, segs = 5): this {
    const d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(new THREE.CylinderGeometry(r, r, len, segs), color, m);
  }
  get empty(): boolean {
    return this.parts.length === 0;
  }
  build(): THREE.BufferGeometry {
    return mergeGeometries(this.parts)!;
  }
}

export const litMat = (extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.25, ...extra });

/** Emissive bulbs: octahedra that can chase (phase 0..1) + glow sprites. Add `.object` to the scene or a moving group. */
export class Bulbs {
  private list: { x: number; y: number; z: number; c: THREE.Color; phase: number; size: number }[] = [];
  add(x: number, y: number, z: number, color: string | THREE.Color, phase = -1, size = 1.2): void {
    this.list.push({ x, y, z, c: new THREE.Color(color), phase, size });
  }
  get count(): number { return this.list.length; }
  object(haloStrength = 0.75): THREE.Group {
    const out = new THREE.Group();
    if (!this.list.length) return out;
    const parts = this.list.map((b) => {
      const g = new THREE.IcosahedronGeometry(0.05 * b.size, 0).toNonIndexed();
      g.deleteAttribute('normal');
      g.deleteAttribute('uv');
      g.translate(b.x, b.y, b.z);
      const n = g.getAttribute('position').count;
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [b.c.r, b.c.g, b.c.b][i % 3]), 3));
      g.setAttribute('phase', new THREE.Float32BufferAttribute(new Array(n).fill(b.phase), 1));
      return g;
    });
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, glowMaterial());
    mesh.frustumCulled = false;
    out.add(mesh);
    out.add(halos(this.list.map((b) => ({ x: b.x, y: b.y, z: b.z, color: b.c, size: 0.75 * b.size, phase: b.phase })), haloStrength * 1.5));   // (a soft glow round each bulb: the sprite fades out well inside its size)
    return out;
  }
}

let glowMat: THREE.MeshBasicMaterial | null = null;
function glowMaterial(): THREE.MeshBasicMaterial {
  if (glowMat) return glowMat;
  glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  glowMat.onBeforeCompile = (sh) => {
    sh.uniforms.time = glowUniforms.time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float phase;
uniform float time;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vColor *= phase < 0.0 ? 1.0 : 0.3 + 0.7 * step(0.5, fract(time * 1.3 - phase));`);
  };
  return glowMat;
}

/** Canvas banner: lines of text on a coloured ground with a border. */
export function banner(w: number, h: number, bg: string, border: string,
                lines: { text: string; size: number; color: string; y: number; x?: number }[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = border;
  g.lineWidth = h * 0.045;
  g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const face = "'Noto Sans Devanagari','Kohinoor Devanagari','Mangal','Devanagari Sangam MN','Nirmala UI',Arial,sans-serif";
  for (const l of lines) {
    g.font = `bold ${l.size}px ${face}`;
    g.fillStyle = l.color;
    g.fillText(l.text, l.x ?? w / 2, l.y, l.x === undefined ? w * 0.92 : w * 0.45);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export const bannerMat = (tex: THREE.Texture, glow = 0.7) =>
  new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color(glow, glow, glow), roughness: 0.8, side: THREE.DoubleSide });

