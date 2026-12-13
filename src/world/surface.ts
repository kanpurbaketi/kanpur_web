import * as THREE from 'three';

/*
 Photographed surfaces (public/textures, CC0 from polyhaven.com: tools/textures/fetch.mjs): asphalt, trodden dirt with
 weeds, grass, stained concrete, cracked painted plaster, brick, bark. Each a colour map and a normal map, tiled in world metres.
 The shaders that use them (ground.ts, facade.ts, grime.ts, weather.ts) keep their own palette's colour and take from the
 photograph only its detail: the colour divided by the photograph's mean, so a wall stays the colour it was painted and
 gains the cracks, the stains, the grit; the normal map gives the same detail to the light.
*/
const MEAN = {
  asphalt: [0.1043, 0.1020, 0.0905],
  dirt: [0.2753, 0.2237, 0.1296],
  grass: [0.0797, 0.0478, 0.0077],
  concrete: [0.2532, 0.2299, 0.1904],
  plaster: [0.3061, 0.1505, 0.1087],
  brick: [0.1488, 0.0922, 0.0756],
  bark: [0.1200, 0.0973, 0.0580],
} as const;
export type SurfaceName = keyof typeof MEAN;
const NAMES = Object.keys(MEAN) as SurfaceName[];

const flat = (r: number, g: number, b: number) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
};
const GREY = flat(128, 128, 128), UPN = flat(128, 128, 255);

/** the uniforms: s<Name> the colour, s<Name>N the normal map, s<Name>M the colour's mean (linear) */
export const surfaceUniforms: Record<string, THREE.IUniform> = {};
for (const n of NAMES) {
  const N = n[0].toUpperCase() + n.slice(1);
  surfaceUniforms[`s${N}`] = { value: GREY };
  surfaceUniforms[`s${N}N`] = { value: UPN };
  surfaceUniforms[`s${N}M`] = { value: new THREE.Vector3(0.2158, 0.2158, 0.2158) };   // (the grey stand-in's mean, until loaded)
}

let loading: Promise<void> | null = null;
/** Load the photographs (once). Until they are in, every surface is a flat grey: no detail, the palette's colours. */
export function loadSurfaces(): Promise<void> {
  return (loading ??= (async () => {
    const loader = new THREE.TextureLoader();
    const set = (t: THREE.Texture, srgb: boolean) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    await Promise.all(NAMES.map(async (n) => {
      const N = n[0].toUpperCase() + n.slice(1);
      try {
        const [c, nm] = await Promise.all([loader.loadAsync(`textures/${n}.webp`), loader.loadAsync(`textures/${n}_n.webp`)]);
        surfaceUniforms[`s${N}`].value = set(c, true);
        surfaceUniforms[`s${N}N`].value = set(nm, false);
        (surfaceUniforms[`s${N}M`].value as THREE.Vector3).fromArray(MEAN[n]);
      } catch (err) { console.error(`surface ${n} failed to load`, err); }
    }));
  })());
}

/** the uniforms of the named surfaces (for a shader's onBeforeCompile: Object.assign(sh.uniforms, surfaceSet(...))) */
export function surfaceSet(...names: SurfaceName[]): Record<string, THREE.IUniform> {
  const out: Record<string, THREE.IUniform> = {};
  for (const n of names) {
    const N = n[0].toUpperCase() + n.slice(1);
    for (const k of [`s${N}`, `s${N}N`, `s${N}M`]) out[k] = surfaceUniforms[k];
  }
  return out;
}

/** GLSL: the declarations of the named surfaces' uniforms */
export function surfaceDecl(...names: SurfaceName[]): string {
  return names.map((n) => {
    const N = n[0].toUpperCase() + n.slice(1);
    return `uniform sampler2D s${N}; uniform sampler2D s${N}N; uniform vec3 s${N}M;`;
  }).join('\n');
}

/**
 * GLSL helpers (after surfaceDecl):
 *   sCol(tex, mean, p, size, k)  the photograph's detail at p (m), `size` m to a tile: its colour over its mean; k 0 = only
 *                                its light and dark (the palette's hue kept), 1 = its colours too. Two tiles of different
 *                                size and turn are crossed by `sMix` (0..1, slow noise), so the repeat does not show.
 *   sNor(tex, p, size)           its normal map there: the slope (x, y of the tangent-space normal, -1..1)
 */
export const SURFACE_GLSL = `
float sMix = 0.5;
vec3 sCol(sampler2D t, vec3 mean, vec2 p, float size, float k) {
  vec3 a = texture2D(t, p / size).rgb;
  vec3 b = texture2D(t, vec2(p.y, -p.x) / (size * 1.83) + 0.37).rgb;
  vec3 c = mix(a, b, sMix) / mean;
  float l = dot(c, vec3(0.3333));
  return mix(vec3(l), c, k);
}
vec2 sNor(sampler2D t, vec2 p, float size) {
  vec2 a = texture2D(t, p / size).xy * 2.0 - 1.0;
  vec2 b = texture2D(t, vec2(p.y, -p.x) / (size * 1.83) + 0.37).xy * 2.0 - 1.0;
  return mix(a, vec2(-b.y, b.x), sMix);
}
`;
