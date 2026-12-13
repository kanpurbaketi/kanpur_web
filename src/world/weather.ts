import * as THREE from 'three';
import { SURFACE_GLSL, surfaceDecl, surfaceSet } from './surface';
import { noiseTexture } from './textures';

/*
 Nothing in the town is new. The sites, the mela, the street's furniture are built of plain painted materials (hundreds
 of them, each a flat colour): weatherScene goes over a built group and gives every such material the same years in the
 open, in its shader: the grit and stains of old concrete (a photograph, surface.ts) under the paint, patches of dirt,
 rain streaks down the upright faces, dust settled on the tops, the paint's colour faded by the sun.
 The wear is laid in the object's own frame (so it stays put on things that turn or travel: the rides, a gate), by the
 face's direction; which way is up comes from the world.
 Left alone: materials with a shader of their own (the ground, the facades, grime, water), anything see-through or cut
 out by its alpha (leaves, glass, flames), anything that glows, skinned figures, lines and sprites.
*/
const NOOP = THREE.Material.prototype.onBeforeCompile;

function weather(mat: THREE.MeshStandardMaterial): void {
  // textured things (boards, banners, cloth) and bare metal take less of it
  const k = (mat.map ? 0.5 : 1) * (mat.metalness > 0.5 ? 0.6 : 1);
  const u = { wtTex: { value: noiseTexture() }, wtK: { value: k }, ...surfaceSet('concrete') };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 wtP;
varying vec3 wtNo;
varying vec3 wtNw;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec4 q = vec4(transformed, 1.0);
  vec3 n = objectNormal;
  #ifdef USE_INSTANCING
  q = instanceMatrix * q;
  n = normalize(mat3(instanceMatrix) * n);
  #endif
  // (in metres, whatever the object's scale)
  wtP = q.xyz * length(modelMatrix[0].xyz);
  wtNo = n;
  wtNw = normalize(mat3(modelMatrix) * n);
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D wtTex;
uniform float wtK;
varying vec3 wtP;
varying vec3 wtNo;
varying vec3 wtNw;
${surfaceDecl('concrete')}
${SURFACE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 an = abs(wtNo);
  vec2 p = an.y > 0.6 ? wtP.xz : (an.x > an.z ? wtP.zy : wtP.xy);
  bool top = wtNw.y > 0.6;
  float big = texture2D(wtTex, p / 9.0 + 0.17).g;
  float mid = texture2D(wtTex, p / 2.3 + 0.31).g;
  float str = texture2D(wtTex, vec2(p.x / 2.1, p.y / 12.0) + 0.13).g;
  sMix = smoothstep(0.3, 0.7, big);
  vec3 d = sCol(sConcrete, sConcreteM, p, 2.4, 0.0);
  vec3 col = diffuseColor.rgb;
  col *= mix(vec3(1.0), d, 0.6 * wtK);                                           // grit, stains
  float dirt = smoothstep(0.45, 0.85, big * 0.7 + mid * 0.45);
  col = mix(col, col * vec3(0.6, 0.55, 0.48), dirt * 0.6 * wtK);                 // patches of dirt
  if (!top && wtNw.y > -0.5) col = mix(col, col * vec3(0.5, 0.48, 0.44), smoothstep(0.52, 0.82, str) * 0.5 * wtK);   // rain streaks
  if (top) col = mix(col, vec3(0.42, 0.37, 0.29) * (0.8 + 0.4 * mid), (0.16 + 0.26 * big) * wtK);                    // dust settled
  float l = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, vec3(l) * vec3(1.03, 0.98, 0.9), 0.24 * wtK);                   // the sun's fading
  diffuseColor.rgb = col;
}`);
  };
  mat.customProgramCacheKey = () => 'weather';
  mat.needsUpdate = true;
}

/** Weather every plain material under `root` (once each; see the note above for what is left alone). */
export function weatherScene(root: THREE.Object3D): number {
  let n = 0;
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh || m.userData.noWeather) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (!mat || seen.has(mat)) continue;
      seen.add(mat);
      const s = mat as THREE.MeshStandardMaterial;
      if (!s.isMeshStandardMaterial || s.userData.weathered || s.userData.noWeather) continue;
      if (s.onBeforeCompile !== NOOP) continue;
      if (s.transparent || s.alphaTest > 0 || s.opacity < 1 || s.roughness < 0.3) continue;
      if (s.emissiveMap || s.emissiveIntensity * (s.emissive.r + s.emissive.g + s.emissive.b) > 0.05) continue;
      s.userData.weathered = true;
      weather(s);
      n++;
    }
  });
  return n;
}
