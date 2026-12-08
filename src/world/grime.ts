import * as THREE from 'three';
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
uniform float gDirt, gStreak, gCrack, gWater, gGrain, gBrick;
varying vec3 gW;
varying vec3 gN;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 an = abs(gN);
  bool isFlat = an.y > 0.6;
  vec2 p = isFlat ? gW.xz : (an.x > an.z ? gW.zy : gW.xy);
  float big = texture2D(gTex, p / 11.0).g;
  float mid = texture2D(gTex, p / 2.7 + 0.31).g;
  float fine = texture2D(gTex, p / 0.9 + 0.7).r;
  if (gBrick > 0.5) {
    // courses of 7.5 cm, bricks 23 cm long, every other course half a brick on; the mortar pale, each brick its own red
    vec2 q = isFlat ? p * vec2(1.0, 3.0) : p;
    float row = floor(q.y / 0.075);
    float bx = q.x / 0.23 + mod(row, 2.0) * 0.5;
    vec2 f = vec2(fract(bx), fract(q.y / 0.075));
    float mortar = max(step(f.x, 0.05), step(f.y, 0.14));
    float h = fract(sin(dot(vec2(floor(bx), row), vec2(12.9898, 78.233))) * 43758.5453);
    vec3 bc = mix(vec3(0.50, 0.22, 0.15), vec3(0.70, 0.38, 0.25), h) * (0.85 + 0.3 * fine);
    diffuseColor.rgb = pow(mix(bc, vec3(0.64, 0.6, 0.53), mortar), vec3(2.2));
  }
  // dirt: dark, a little brown, in patches (on floors more than on walls)
  float d = smoothstep(0.42, 0.85, big * 0.7 + mid * 0.45) * gDirt * (isFlat ? 1.0 : 0.6);
  // streaks: noise stretched down the wall, stronger under a ledge (the top of each face is where the water runs from)
  if (!isFlat) {
    float s = texture2D(gTex, vec2(p.x / 0.55, p.y / 9.0) + 0.13).g;
    d += smoothstep(0.48, 0.78, s) * gStreak * 0.9;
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
}`);
  };
  mat.customProgramCacheKey = () => 'grime';
  return mat;
}
