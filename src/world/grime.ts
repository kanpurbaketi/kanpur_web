import * as THREE from 'three';
import { SURFACE_GLSL, surfaceDecl, surfaceSet } from './surface';
import { noiseTexture } from './textures';

export interface Grime {
  /** dark patches of dirt and wear, 0..1 */
  dirt?: number;
  /** rain streaks down the walls (vertical faces only), 0..1 */
  streak?: number;
  /** hairline cracks, 0..1 */
  crack?: number;
  /** the river's mark: silt and green below this height (world y), stained up to ~1 m above it */
  water?: number;
  /** the fine mottling of stone and concrete, 0..1 */
  grain?: number;
  /** bare brick: red bricks in mortar, laid in courses (world-space), under the wear */
  brick?: boolean;
  /** the surface out of true: pitted, worn, uneven to the light (bumps in the normal), 0..2 */
  bump?: number;
  /** worn arrises: the bevelled edges of blocks (roughBox) rubbed pale, 0..1 */
  edge?: number;
}

/**
 * Old stone and concrete in the open: a MeshStandardMaterial (vertex colours and/or a map) given world-space wear on top
 * of its colour, so the same geometry looks lived in: patches of dirt, black streaks where the rain runs down the walls,
 * cracks, the river's silt line on whatever stands in it. Projected from the face's direction (floors from above, walls
 * from the side), so no UVs are needed.
 */
export function grimeMat(params: THREE.MeshStandardMaterialParameters, o: Grime = {}): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial(params);
  const u = {
    gTex: { value: noiseTexture() },
    gDirt: { value: o.dirt ?? 0.6 },
    gStreak: { value: o.streak ?? 0.6 },
    gCrack: { value: o.crack ?? 0.4 },
    gWater: { value: o.water ?? -1e4 },
    gGrain: { value: o.grain ?? 0.5 },
    gBrick: { value: o.brick ? 1 : 0 },
    gBump: { value: o.bump ?? 1 },
    gEdge: { value: o.edge ?? 0.6 },
    ...surfaceSet('concrete', 'brick'),
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 gW;
varying vec3 gN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec4 gw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  gw = instanceMatrix * gw;
  #endif
  gW = (modelMatrix * gw).xyz;
  gN = normalize(mat3(modelMatrix) * objectNormal);
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D gTex;
uniform float gDirt, gStreak, gCrack, gWater, gGrain, gBrick, gBump, gEdge;
varying vec3 gW;
varying vec3 gN;
${surfaceDecl('concrete', 'brick')}
${SURFACE_GLSL}
// the surface's height (m) at p, for the bumps: pits and swells, the grit, the mortar's joints sunk in
float gHeight(vec2 p) {
  float h = texture2D(gTex, p / 2.7 + 0.31).g * 0.0035 + texture2D(gTex, p / 0.9 + 0.7).r * 0.003 + texture2D(gTex, p / 0.23 + 0.11).r * 0.0024;
  if (gBrick > 0.5) {
    float row = floor(p.y / 0.075);
    vec2 f = vec2(fract(p.x / 0.23 + mod(row, 2.0) * 0.5), fract(p.y / 0.075));
    h -= max(1.0 - smoothstep(0.0, 0.07, f.x), 1.0 - smoothstep(0.0, 0.16, f.y)) * 0.008;
  }
  return h;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 an = abs(gN);
  bool isFlat = an.y > 0.6;
  vec2 p = isFlat ? gW.xz : (an.x > an.z ? gW.zy : gW.xy);
  float big = texture2D(gTex, p / 11.0).g;
  float mid = texture2D(gTex, p / 2.7 + 0.31).g;
  float fine = texture2D(gTex, p / 0.9 + 0.7).r;
  if (gBrick > 0.5) {
    vec2 q = isFlat ? p * vec2(1.0, 3.0) : p;
    // the bricks themselves from the photograph (surface.ts: a metre to its tile, thirteen courses), over a brick red
    sMix = 0.0;
    diffuseColor.rgb = pow(vec3(0.6, 0.31, 0.21), vec3(2.2)) * sCol(sBrick, sBrickM, q * vec2(1.0, 1.0 / 0.975), 1.0, 1.0) * (0.92 + 0.16 * fine);
  } else {
    // old stone, plaster, concrete: the photograph's grit and stains (its light and dark) under the colour
    sMix = smoothstep(0.3, 0.7, big);
    diffuseColor.rgb *= mix(vec3(1.0), sCol(sConcrete, sConcreteM, p, 2.6, 0.0), 0.3 + 0.5 * gGrain);
  }
  // dirt: dark, a little brown, in patches (on floors more than on walls)
  float d = smoothstep(0.42, 0.85, big * 0.7 + mid * 0.45) * gDirt * (isFlat ? 1.0 : 0.6);
  // streaks: noise stretched down the wall, stronger under a ledge (the top of each face is where the water runs from)
  if (!isFlat) {
    float s = texture2D(gTex, vec2(p.x / 2.6, p.y / 14.0) + 0.13).g;
    d += smoothstep(0.5, 0.8, s) * gStreak * 0.75;
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.5, 0.44), clamp(d, 0.0, 1.0) * 0.75);
  diffuseColor.rgb *= 1.0 - gGrain * 0.22 + gGrain * 0.44 * fine;
  // cracks: the ridges of the ridged channel, thin
  float cr = texture2D(gTex, p / 4.0 + 0.53).a;
  diffuseColor.rgb *= 1.0 - smoothstep(0.955, 0.99, cr) * 0.55 * gCrack;
  // the river's mark: grey-brown silt, a green slime at the bottom, its edge ragged
  float edge = gWater + 0.9 + (mid - 0.5) * 0.7;
  float wl = 1.0 - smoothstep(edge - 0.35, edge + 0.15, gW.y);
  vec3 silt = pow(mix(vec3(0.42, 0.39, 0.32), vec3(0.3, 0.34, 0.22), smoothstep(gWater + 0.5, gWater - 0.3, gW.y)), vec3(2.2));
  diffuseColor.rgb = mix(diffuseColor.rgb, silt * (0.8 + 0.4 * big), wl * 0.85);
  // the arrises (a block's bevels, between its top and its sides) rubbed pale and dusty, in patches
  float bev = smoothstep(0.3, 0.55, min(an.y, max(an.x, an.z)));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.22 + vec3(0.025, 0.022, 0.018), bev * gEdge * (0.5 + 0.7 * mid));
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (gBump > 0.0) {
  // the face's plane in the world (as the colour's projection), the height's slope across it, the normal tipped by it
  vec3 an = abs(gN);
  vec3 T, B; vec2 p;
  if (an.y > 0.6) { p = gW.xz; T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 0.0, 1.0); }
  else if (an.x > an.z) { p = gW.zy; T = vec3(0.0, 0.0, 1.0); B = vec3(0.0, 1.0, 0.0); }
  else { p = gW.xy; T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); }
  const float e = 0.02;
  float h0 = gHeight(p);
  vec2 sl = vec2(gHeight(p + vec2(e, 0.0)) - h0, gHeight(p + vec2(0.0, e)) - h0) / e;
  vec3 tip = (T * sl.x + B * sl.y) * gBump * 4.0;
  normal = normalize(normal - (viewMatrix * vec4(tip, 0.0)).xyz);
}`);
  };
  mat.customProgramCacheKey = () => 'grime';
  return mat;
}
