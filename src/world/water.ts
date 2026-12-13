import * as THREE from 'three';
import { noiseTexture, waterNormal } from './textures';

/*
 Water as it looks in the plains: not a sheet of colour. The Ganga and the city's ponds share this:
   - ripples: three layers of the ripple normal map, of different size, each drifting its own way with the current, and
     a long slow swell under them, so the surface never repeats and the sun breaks up on it;
   - its colour by its depth (a map of the bed, where there is one): silt-brown and half clear over the shallows (the bank
     shows through), olive and opaque out in the stream; slow clouds of silt drifting in it;
   - a line of scum and froth where it laps the bank;
   - the sky in it by the angle it is seen at (the scene's environment, the standard material's own fresnel).
*/
export interface WaterOpts {
  /** the water's colour over the deep, and over the shallows (hex) */
  deep?: string;
  shallow?: string;
  /** the bed: depth (m, 0..depthMax) in a texture's red, over the rectangle [x0, z0, x1, z1] */
  depth?: { tex: THREE.Texture; rect: [number, number, number, number]; max: number };
  /** the current (m/s, in x and z) */
  flow?: [number, number];
  /** seen from below too */
  both?: boolean;
  /** the ripples' size (1 = a river's) */
  scale?: number;
}

const clock = { value: 0 };
/** the water's clock (s): call once a frame */
export function waterTime(t: number): void { clock.value = t; }

export function makeWater(o: WaterOpts = {}): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff', roughness: 0.1, metalness: 0.02, transparent: true, side: o.both ? THREE.DoubleSide : THREE.FrontSide,
  });
  mat.userData.passable = true;   // water: he goes in it (autoSolid.ts)
  const lin = (h: string) => new THREE.Color(h);
  const u = {
    wTime: clock,
    wRip: { value: waterNormal() },
    wNoise: { value: noiseTexture() },
    wDeep: { value: lin(o.deep ?? '#3d4634') },
    wShallow: { value: lin(o.shallow ?? '#8a7d5c') },
    wDepth: { value: o.depth?.tex ?? null },
    wRect: { value: new THREE.Vector4(...(o.depth?.rect ?? [0, 0, 1, 1])) },
    wMax: { value: o.depth?.max ?? 0 },
    wFlow: { value: new THREE.Vector2(...(o.flow ?? [0.25, 0.18])) },
    wScale: { value: o.scale ?? 1 },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nwP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float wTime, wMax, wScale;
uniform sampler2D wRip, wNoise, wDepth;
uniform vec3 wDeep, wShallow;
uniform vec4 wRect;
uniform vec2 wFlow;
varying vec3 wP;
vec2 wSlope = vec2(0.0);
float wFoam = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 p = wP.xz;
  vec2 fl = wFlow * wTime;
  // the depth here: from the bed's map; none: deep everywhere but a metre at the very edge is not known, so deep
  float depth = 4.0;
  if (wMax > 0.0) depth = texture2D(wDepth, (p - wRect.xy) / (wRect.zw - wRect.xy)).r * wMax;
  // ripples: three sizes, each drifting its own way, and a long swell
  float s = wScale;
  vec2 r1 = texture2D(wRip, (p + fl * 1.0) / (5.3 * s)).xy * 2.0 - 1.0;
  vec2 r2 = texture2D(wRip, (vec2(p.y, -p.x) + fl.yx * vec2(1.4, -1.1)) / (1.9 * s) + 0.31).xy * 2.0 - 1.0;
  vec2 r3 = texture2D(wRip, (p * mat2(0.8, 0.6, -0.6, 0.8) + fl * 0.6) / (17.0 * s) + 0.67).xy * 2.0 - 1.0;
  vec2 sw = vec2(cos(dot(p, vec2(0.11, 0.07)) / s + wTime * 0.5), cos(dot(p, vec2(-0.05, 0.13)) / s + wTime * 0.37));
  // far off the fine ripples are below a pixel: they would only sparkle, so they fade into the surface's roughness
  float far = smoothstep(25.0, 220.0, length(wP - cameraPosition));
  wSlope = r1 * 0.34 + vec2(-r2.y, r2.x) * 0.22 * (1.0 - far) + r3 * 0.3 + sw * 0.035;
  wSlope *= mix(1.0, 0.45, far);
  // seen at a grazing angle a ripple's back would mirror the ground: flatter there, as water looks from its bank
  wSlope *= clamp(abs(normalize(cameraPosition - wP).y) * 4.5, 0.22, 1.0);
  // the wind: smooth lanes and ruffled ones, slowly moving
  float lane = texture2D(wNoise, (p + fl * 2.0) / 140.0).g;
  wSlope *= 0.55 + 0.9 * lane;
  // its colour: silt over the shallows, olive in the stream, clouds of silt drifting
  float silt = texture2D(wNoise, (p + fl * 0.8) / 61.0).b;
  float dk = smoothstep(0.0, 3.2, depth + (silt - 0.5) * 1.2);
  vec3 col = mix(wShallow, wDeep, dk);
  col *= 0.88 + 0.24 * texture2D(wNoise, (p + fl * 1.3) / 23.0 + 0.4).g;
  // where it laps the bank: froth and scum in a broken line, washing in and out
  float lap = depth + (texture2D(wNoise, (p + fl * 0.5) / 3.1).r - 0.5) * 0.28 + sin(wTime * 0.9 + p.x * 0.31 + p.y * 0.23) * 0.05;
  wFoam = wMax > 0.0 ? smoothstep(0.26, 0.05, lap) * smoothstep(0.35, 0.6, texture2D(wNoise, (p - fl * 0.3) / 1.3).g + 0.25) : 0.0;
  col = mix(col, vec3(0.62, 0.59, 0.5), wFoam * 0.75);
  diffuseColor.rgb = col;
  // clear over the shallows (the bank through it), opaque a little way out
  diffuseColor.a = wMax > 0.0 ? mix(0.5, 0.96, smoothstep(0.05, 1.5, depth)) + wFoam * 0.3 : 0.96;
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(0.07, 0.32, smoothstep(40.0, 400.0, length(wP - cameraPosition))) + wFoam * 0.5;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec3 wn = normalize(vec3(-wSlope.x, 1.0, -wSlope.y));
  // a ripple tipped so far that it would mirror what is under the horizon mirrors the horizon instead
  vec3 wv = normalize(cameraPosition - wP);
  vec3 wr = reflect(-wv, wn);
  if (wv.y > 0.0 && wr.y < 0.04) wn = normalize(wv + normalize(vec3(wr.x, 0.04, wr.z)));
  vec3 vn = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
  normal = gl_FrontFacing ? vn : -vn;
}`);
  };
  mat.customProgramCacheKey = () => 'water' + (o.depth ? 'D' : '');
  return mat;
}
