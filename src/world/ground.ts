import * as THREE from 'three';
import { SURFACE_GLSL, surfaceDecl, surfaceSet } from './surface';
import { noiseTexture } from './textures';

/** Surface ids, stored in uv.x of flat geometry (uv.y = position across a road ribbon, -1..1). */
export const SURF = { concrete: 0, asphalt: 1, dirt: 2, grass: 3, paving: 4 } as const;

/**
 * World-space surface detail on top of MeshStandardMaterial with vertex colours:
 * asphalt grain, repair patches, cracks and dust toward the kerb; dusty soil; patchy, sun-dried grass;
 * weathered concrete. Vertex colour stays the base tint, so all existing palettes still apply.
 */
/** where the ground is cut away over the ponds (ponds.ts sets it): a mask over the rect (x0, z0, x1, z1) */
export const pondMask = { tex: { value: null as THREE.Texture | null }, rect: { value: new THREE.Vector4(0, 0, 1, 1) }, on: { value: 0 } };

export function makeGroundMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.noiseTex = { value: noiseTexture() };
    Object.assign(sh.uniforms, surfaceSet('asphalt', 'dirt', 'grass', 'concrete'));
    sh.uniforms.uWet = { value: 0 };
    sh.uniforms.gPond = pondMask.tex; sh.uniforms.gPondRect = pondMask.rect; sh.uniforms.gPondOn = pondMask.on;     // dry (it was damp at night: the lamps showed in puddles all over the road)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vW;
varying vec3 vWN;
varying vec2 vSurf;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vW = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWN = normalize(mat3(modelMatrix) * objectNormal);
vSurf = uv;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D noiseTex;
uniform float uWet;
uniform sampler2D gPond;
uniform vec4 gPondRect;
uniform float gPondOn;
varying vec3 vW;
varying vec3 vWN;
varying vec2 vSurf;
${surfaceDecl('asphalt', 'dirt', 'grass', 'concrete')}
${SURFACE_GLSL}
float gRough = 0.95;
vec2 gSlope = vec2(0.0);      // the photographs' normal (its slope across the ground), for the light
bool gFlat = true;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  // over a pond: no ground (its bed is below, ponds.ts)
  if (gPondOn > 0.5 && vW.y < 0.3 && abs(vWN.y) > 0.5) {
    vec2 pu = (vW.xz - gPondRect.xy) / (gPondRect.zw - gPondRect.xy);
    if (pu.x > 0.0 && pu.y > 0.0 && pu.x < 1.0 && pu.y < 1.0 && texture2D(gPond, pu).r > 0.5) discard;
  }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  int surf = int(floor(vSurf.x + 0.5));
  float across = vSurf.y;
  vec2 p = abs(vWN.y) > 0.5 ? vW.xz : vec2(vW.x + vW.z, vW.y);
  vec4 n1 = texture2D(noiseTex, p / 6.0);
  vec4 n2 = texture2D(noiseTex, p / 47.0 + 0.37);
  vec4 n3 = texture2D(noiseTex, p / 1.1);
  vec3 col = diffuseColor.rgb;
  gFlat = abs(vWN.y) > 0.5;
  sMix = smoothstep(0.3, 0.7, n1.g);
  // the photographs (surface.ts): each surface's detail over the palette's colour, and its normal for the light
  vec3 dDirt = sCol(sDirt, sDirtM, p, 3.1, 0.8);
  vec2 nDirt = sNor(sDirtN, p, 3.1);
  if (surf == 1) {                       // asphalt
    vec3 dA = sCol(sAsphalt, sAsphaltM, p, 3.7, 0.6);
    gSlope = sNor(sAsphaltN, p, 3.7);
    float grain = n3.r * 0.6 + n1.r * 0.4;
    col *= dA * (0.92 + 0.16 * grain);
    col *= mix(0.82, 1.15, n2.g);                                   // older / newer laid sections
    col = mix(col, col * 0.75, smoothstep(0.74, 0.8, n1.b) * 0.6);  // tar repair patches
    col *= 1.0 - 0.3 * smoothstep(0.9, 0.97, n1.a);                 // cracks
    float edge = smoothstep(0.72, 1.0, abs(across));
    col = mix(col, vec3(0.24, 0.20, 0.14) * dDirt, edge * (0.3 + 0.4 * n1.g));  // dust blown to the edges
    // the edge itself is not a ruled line: the asphalt breaks up into the dirt beside it, raggedly
    float rag = smoothstep(0.8, 1.0, abs(across)) + (n1.r - 0.5) * 0.55 + (n3.g - 0.5) * 0.3 + (dA.g - 1.0) * 0.25;
    float soil = smoothstep(0.6, 0.72, rag);
    col = mix(col, vec3(0.30, 0.24, 0.165) * dDirt * mix(0.8, 1.12, n2.b), soil);
    gSlope = mix(gSlope, nDirt, soil);
    gRough = 0.82 + 0.14 * grain;
    if (uWet > 0.5) {                                              // after the rain: damp asphalt with glossy puddles
      float pud = smoothstep(0.46, 0.62, n2.g * 0.55 + n1.g * 0.45);
      col *= mix(0.92, 0.55, pud);
      gRough = mix(0.5 + 0.2 * grain, 0.05, pud);
      gSlope *= 1.0 - pud;
    }
  } else if (surf == 2) {                // dusty soil
    col *= mix(0.78, 1.14, n2.b) * dDirt;
    gSlope = nDirt;
    col = mix(col, col * vec3(0.8, 0.82, 0.7), smoothstep(0.55, 0.8, n2.g) * 0.6);
    // patches of grass: tufty clumps, green in the middle and dried yellow at their ragged edges
    vec3 dG = sCol(sGrass, sGrassM, p, 2.3, 0.35);
    float gp = n2.r * 0.6 + n1.r * 0.4 + (n3.g - 0.5) * 0.12 + (dG.g - 1.0) * 0.1;
    float tuft = smoothstep(0.47, 0.56, gp);
    if (tuft > 0.0) {
      vec3 green = mix(vec3(0.20, 0.27, 0.085), vec3(0.30, 0.34, 0.12), n1.b);
      vec3 dry = vec3(0.40, 0.36, 0.19);
      vec3 grass = mix(dry, green, smoothstep(0.52, 0.64, gp)) * dG;
      float k = tuft * (0.7 + 0.3 * smoothstep(0.3, 0.7, n3.a));
      col = mix(col, grass, k);
      gSlope = mix(gSlope, sNor(sGrassN, p, 2.3), k);
      gRough = 0.98;
    }
  } else if (surf == 3) {                // grass
    vec3 dG = sCol(sGrass, sGrassM, p, 2.3, 0.35);
    gSlope = sNor(sGrassN, p, 2.3);
    col *= dG * (0.9 + 0.2 * n3.r);
    col = mix(col, vec3(0.26, 0.22, 0.08) * dG, smoothstep(0.45, 0.78, n2.b) * 0.65); // sun-dried
    float bare = smoothstep(0.74, 0.88, n1.g + (dG.g - 1.0) * 0.12) * 0.8;             // worn bare earth
    col = mix(col, vec3(0.25, 0.19, 0.115) * dDirt, bare);
    gSlope = mix(gSlope, nDirt, bare);
  } else if (surf == 4) {                // paved footpath
    vec3 dC = sCol(sConcrete, sConcreteM, p, 2.9, 0.3);
    gSlope = sNor(sConcreteN, p, 2.9);
    col *= dC * mix(0.85, 1.1, n2.g);
    col = mix(col, col * 0.7, smoothstep(0.72, 0.85, n1.b) * 0.6);  // stains
    col *= 1.0 - 0.3 * smoothstep(0.92, 0.98, n1.a);
    gRough = uWet > 0.5 ? 0.62 : 0.9;
  } else {                               // weathered concrete
    vec3 dC = sCol(sConcrete, sConcreteM, p, 2.9, 0.3);
    gSlope = sNor(sConcreteN, p, 2.9) * 0.7;
    col *= dC * mix(0.88, 1.08, n1.g);
    col = mix(col, col * 0.75, smoothstep(0.75, 0.9, n2.b) * 0.5);
  }
  diffuseColor.rgb = col;
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = gRough;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (gFlat) normal = normalize(normal + (viewMatrix * vec4(gSlope.x, 0.0, gSlope.y, 0.0)).xyz * 0.9);`);
  };
  return mat;
}
