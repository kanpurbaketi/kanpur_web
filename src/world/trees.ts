import * as THREE from 'three';
import { SURFACE_GLSL, surfaceDecl, surfaceSet } from './surface';
import { cullFar, splitInstances } from './chunks';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { leafTexture } from './textures';

/** Shared wind clock; main.ts advances it every frame. */
export const treeUniforms = { time: { value: 0 } };

import type { Solid } from './solid';

export type TreeSpot = [number, number, number, number?]; // x, z, 0..1 hash (variant, size, rotation, tint), the variant asked for (else from the hash)

interface Variant {
  trunkH: number;
  crownY: number;
  radius: [number, number, number]; // crown ellipsoid
  cards: number;
  cardSize: number;
  branches: number;
  /** trunk girth against the usual */
  girth?: number;
  /** bark: pale and patchy (a eucalyptus), not dark */
  pale?: boolean;
}

// Roadside trees around Moti Jheel: broad neem / peepal, and the tall narrow ashoka seen along colony lanes.
const VARIANTS: Variant[] = [
  { trunkH: 2.6, crownY: 4.8, radius: [3.0, 2.3, 3.0], cards: 110, cardSize: 2.4, branches: 4 },
  { trunkH: 2.2, crownY: 4.1, radius: [2.3, 2.0, 2.3], cards: 80, cardSize: 2.1, branches: 3 },
  { trunkH: 1.2, crownY: 4.3, radius: [1.15, 3.6, 1.15], cards: 70, cardSize: 1.7, branches: 0 },
  // the old avenue trees of the Mall Road: a huge neem / peepal, its crown spreading over the footpath and the road
  { trunkH: 3.4, crownY: 8.2, radius: [5.4, 3.6, 5.4], cards: 240, cardSize: 3.1, branches: 6, girth: 2.1 },
  // a tall eucalyptus, its pale bark peeling, a thin high crown
  { trunkH: 7.0, crownY: 11.5, radius: [2.8, 3.9, 2.8], cards: 120, cardSize: 2.3, branches: 3, girth: 1.3, pale: true },
];
/** the variants by name, for asking for one (TreeSpot[3]) */
export const TREE = { neem: 0, small: 1, ashoka: 2, avenue: 3, eucalyptus: 4 } as const;

/**
 * Instanced trees: tapered trunk with branches + a crown of alpha-cut leaf cards.
 * Card normals point out of the crown ellipsoid (soft, volumetric shading instead of flat facets),
 * inner cards are darkened as cheap self-occlusion, and the crown sways a little in the wind.
 */
export function makeTrees(spots: TreeSpot[]): THREE.Object3D[] {
  if (!spots.length) return [];
  const out: THREE.Object3D[] = [];
  const leafMat = leafMaterial();
  // bark from a photograph (surface.ts): its ridges and cracks (light and dark) over the trunk's colours, the whitewash too;
  // laid from two sides and crossed by the way the bark faces, so there is no seam round the trunk
  const barkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  barkMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, surfaceSet('bark'));
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 bkP;\nvarying vec3 bkN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nbkP = position;\nbkN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 bkP;
varying vec3 bkN;
${surfaceDecl('bark')}
${SURFACE_GLSL}`).replace('#include <color_fragment>', `#include <color_fragment>
{
  sMix = 0.0;
  vec3 a = sCol(sBark, sBarkM, vec2(bkP.x, bkP.y), 0.9, 0.25);
  vec3 b = sCol(sBark, sBarkM, vec2(bkP.z + 0.37, bkP.y), 0.9, 0.25);
  float w = abs(bkN.z) / (abs(bkN.x) + abs(bkN.z) + 1e-4);
  diffuseColor.rgb *= mix(vec3(1.0), mix(b, a, smoothstep(0.3, 0.7, w)), 0.95);
  // dust and damp at the foot
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.44, 0.36), smoothstep(0.5, 0.0, bkP.y) * 0.8);
}`);
  };
  const byVariant: TreeSpot[][] = VARIANTS.map(() => []);
  for (const s of spots) byVariant[s[3] ?? (s[2] < 0.45 ? 0 : s[2] < 0.8 ? 1 : 2)].push(s);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  const tint = new THREE.Color(), base = new THREE.Color();
  byVariant.forEach((list, vi) => {
    if (!list.length) return;
    const v = VARIANTS[vi];
    const crown = new THREE.InstancedMesh(crownGeometry(v, vi), leafMat, list.length);
    const trunk = new THREE.InstancedMesh(trunkGeometry(v, vi), barkMat, list.length);
    list.forEach(([x, z, h], i) => {
      const k = (h * 7.31) % 1;
      const s = 0.8 + k * 0.55;
      q.setFromAxisAngle(UP, h * 40);
      m.compose(pos.set(x, 0, z), q, sc.set(s, s * (0.9 + ((h * 13.7) % 1) * 0.25), s));
      crown.setMatrixAt(i, m);
      trunk.setMatrixAt(i, m);
      // hue / dryness variation per tree (dusty, sun-bleached leaves are common before the monsoon)
      base.setHSL(0.24 + ((h * 3.3) % 1) * 0.06, 0.35 + ((h * 5.1) % 1) * 0.2, 0.5);
      tint.setRGB(1, 1, 1).lerp(base, 0.35).multiplyScalar(0.95 + ((h * 9.7) % 1) * 0.15);
      crown.setColorAt(i, tint);
    });
    for (const im of [trunk, crown]) {
      im.castShadow = true;
      im.receiveShadow = true;
      // in squares, each drawn only when in view, none past TREE_FAR (lost in the haze by then)
      const g = splitInstances(im, 100);
      cullFar(g, TREE_FAR);
      // the trunk stops whoever walks into it (solid.ts: posts at its foot, the root flare's girth); the leaves do not
      if (im === trunk) g.userData.solid = list.map(([x, z, h]): Solid => [x, z, Math.max(0.2, 0.27 * (v.girth ?? 1) * (0.8 + ((h * 7.31) % 1) * 0.55)), 12]);
      else g.userData.passable = true;
      out.push(g);
    }
  });
  return out;
}

const UP = new THREE.Vector3(0, 1, 0);
/** m past which a tree is not drawn */
const TREE_FAR = 650;
/** Touch devices get about half the leaf cards (crowns stay full, just slightly more see-through). */
const CARD_SCALE = typeof matchMedia !== 'undefined' && !matchMedia('(pointer: fine)').matches ? 0.55 : 1;

function rng(seed: number): () => number {
  let s = Math.floor(seed * 2147483646) + 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function crownGeometry(v: Variant, vi: number): THREE.BufferGeometry {
  const rnd = rng(0.137 + vi * 0.21);
  const parts: THREE.BufferGeometry[] = [];
  const [rx, ry, rz] = v.radius;
  const c = new THREE.Vector3(0, v.crownY, 0);
  const e = new THREE.Euler(), mtx = new THREE.Matrix4(), p = new THREE.Vector3(), n = new THREE.Vector3();
  const cards = Math.round(v.cards * CARD_SCALE);
  for (let i = 0; i < cards; i++) {
    // points biased to the outer shell, where leaves actually are
    let x, y, z;
    do {
      x = rnd() * 2 - 1;
      y = rnd() * 2 - 1;
      z = rnd() * 2 - 1;
    } while (x * x + y * y + z * z > 1);
    const r = 0.35 + 0.6 * Math.cbrt(rnd());
    const len = Math.hypot(x, y, z) || 1;
    p.set((x / len) * r * rx, (y / len) * r * ry * (y < 0 ? 0.75 : 1), (z / len) * r * rz).add(c);
    const g = new THREE.PlaneGeometry(v.cardSize, v.cardSize);
    e.set(rnd() * Math.PI, rnd() * Math.PI * 2, rnd() * Math.PI);
    g.applyMatrix4(mtx.makeRotationFromEuler(e).setPosition(p));
    const P = g.getAttribute('position'), N = g.getAttribute('normal');
    const cols: number[] = [];
    for (let j = 0; j < P.count; j++) {
      n.set((P.getX(j) - c.x) / rx, (P.getY(j) - c.y) / ry, (P.getZ(j) - c.z) / rz);
      const d = Math.min(1, n.length());
      n.normalize().lerp(UP, 0.25).normalize();
      N.setXYZ(j, n.x, n.y, n.z);
      // fake occlusion: inner and lower leaves are darker
      const ao = 0.45 + 0.4 * d + 0.15 * Math.max(0, (P.getY(j) - c.y) / ry);
      cols.push(ao, ao, ao);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}

function trunkGeometry(v: Variant, vi: number): THREE.BufferGeometry {
  const rnd = rng(0.71 + vi * 0.13);
  const parts: THREE.BufferGeometry[] = [];
  const gr = v.girth ?? 1;
  const main = new THREE.CylinderGeometry(0.13 * gr, 0.24 * gr, v.trunkH + (v.branches ? 0.6 : v.crownY - v.trunkH), 10, 9);
  const mh = main.parameters.height;
  main.translate(0, mh / 2, 0);
  const P = main.getAttribute('position');
  // not a turned post: the foot spreads into its roots (buttresses, a few round it), the girth swells and narrows up it
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x);
    const flare = 1 + (0.75 + 0.35 * Math.sin(a * 3 + vi * 1.7) + 0.2 * Math.sin(a * 5 + 1.3)) * Math.exp(-y / 0.3);
    const wob = 1 + 0.07 * Math.sin(y * 2.3 + a * 2 + vi) + 0.05 * Math.sin(y * 5.1 - a * 3);
    P.setXYZ(i, x * flare * wob, y, z * flare * wob);
  }
  // slight lean / bend
  for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) + Math.pow(P.getY(i) / mh, 2) * 0.25);
  main.computeVertexNormals();
  parts.push(main);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), dir = new THREE.Vector3();
  for (let b = 0; b < v.branches; b++) {
    const a = (b / v.branches) * Math.PI * 2 + rnd() * 0.8;
    const L = 1.6 + rnd() * 1.2;
    const g = new THREE.CylinderGeometry(0.05 * gr, 0.11 * gr, L * Math.sqrt(gr), 5);
    g.translate(0, (L * Math.sqrt(gr) - L) / 2, 0);
    g.translate(0, L / 2, 0);
    dir.set(Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8).normalize();
    q.setFromUnitVectors(UP, dir);
    g.applyMatrix4(mtx.makeRotationFromQuaternion(q).setPosition(0.15, v.trunkH - 0.2 + rnd() * 0.5, 0));
    parts.push(g);
  }
  const geo = mergeGeometries(parts.map((g) => g.toNonIndexed()))!;
  const bark = new THREE.Color('#5c4b3b'), dark = new THREE.Color('#3b2f25');
  const cols: number[] = [];
  const GP = geo.getAttribute('position');
  const c = new THREE.Color();
  for (let i = 0; i < GP.count; i++) {
    c.copy(dark).lerp(bark, Math.min(1, GP.getY(i) / 2)); // darker at the root, dusty
    if (v.pale) {
      // eucalyptus: cream-grey bark in patches, browner low down where the old bark hangs on
      const f = Math.sin(GP.getY(i) * 3.1 + GP.getX(i) * 9.0) * 0.5 + 0.5;
      c.set('#cfc7b6').lerp(new THREE.Color('#9a8f7c'), f * 0.45 + Math.max(0, 1.5 - GP.getY(i)) * 0.3);
    }
    // whitewashed band at the base — common on roadside trees in UP
    else if (vi !== 2 && GP.getY(i) < 1.1 && GP.getY(i) > 0.05) c.set('#d8d4c8');
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return geo;
}

function leafMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: leafTexture(), vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.time = treeUniforms.time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform float time;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{
  vec3 root = instanceMatrix[3].xyz;
  float ph = root.x * 0.21 + root.z * 0.17;
  float k = max(0.0, transformed.y - 2.5) * 0.035;
  transformed.x += sin(time * 1.3 + ph + transformed.y * 0.4) * k;
  transformed.z += cos(time * 1.1 + ph * 1.3) * k * 0.7;
}
#endif`);
    // Cards are double-sided but share the crown's outward normal on both faces.
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  return mat;
}

/** a lump of a shrub: x, y, z of its middle, its radius, 0..1 for its shade */
export type ShrubLump = [number, number, number, number, number];

/**
 * Shrubs and hedges (planters, beds): lumps of the trees' leaf cards, each card's normal out from its lump's middle and
 * darker toward it, so a bed reads as leaves rather than as green balls. One mesh for all of them.
 */
export function makeShrubs(lumps: ShrubLump[]): THREE.Mesh | null {
  if (!lumps.length) return null;
  const rnd = rng(0.53);
  const parts: THREE.BufferGeometry[] = [];
  const e = new THREE.Euler(), mtx = new THREE.Matrix4(), n = new THREE.Vector3(), tint = new THREE.Color();
  for (const [cx, cy, cz, r, shade] of lumps) {
    tint.setHSL(0.25 + shade * 0.06, 0.45 + shade * 0.15, 0.42 + shade * 0.12);
    const cards = Math.max(6, Math.round(r * r * 60 * CARD_SCALE));
    for (let i = 0; i < cards; i++) {
      let x, y, z;
      do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
      const k = 0.45 + 0.55 * Math.cbrt(rnd()), l = Math.hypot(x, y, z) || 1;
      const px = cx + (x / l) * k * r, py = cy + (y / l) * k * r * 0.8, pz = cz + (z / l) * k * r;
      const s = r * (0.7 + rnd() * 0.4);
      const g = new THREE.PlaneGeometry(s, s);
      e.set(rnd() * Math.PI, rnd() * Math.PI * 2, rnd() * Math.PI);
      g.applyMatrix4(mtx.makeRotationFromEuler(e).setPosition(px, py, pz));
      const P = g.getAttribute('position'), N = g.getAttribute('normal');
      const cols: number[] = [];
      for (let j = 0; j < P.count; j++) {
        n.set(P.getX(j) - cx, (P.getY(j) - cy) * 1.25, P.getZ(j) - cz);
        const d = Math.min(1, n.length() / r);
        n.normalize().lerp(UP, 0.3).normalize();
        N.setXYZ(j, n.x, n.y, n.z);
        const ao = 0.4 + 0.45 * d + 0.15 * Math.max(0, (P.getY(j) - cy) / r);
        cols.push(tint.r * ao * 2.2, tint.g * ao * 2.2, tint.b * ao * 2.2);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      parts.push(g);
    }
  }
  const m = new THREE.Mesh(mergeGeometries(parts)!, leafMaterial());
  m.castShadow = true;
  m.receiveShadow = true;
  m.userData.passable = true;   // bushes: he brushes through them (autoSolid.ts)
  return m;
}
