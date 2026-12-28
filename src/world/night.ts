import * as THREE from 'three';
import { partOf } from '../game/stages';

/*
 Night-time support:
   NIGHT            true unless ?time=day, or a stage that plays by day (stage 2 starts at dawn: ?stage=2)
   DAWN             stage 2's early light (unless ?time=day)
   nightUniform     0 / 1, read by the facade shader (lit windows, backlit shop signs)
   LightPool        a few real point lights that hop to whichever street lamp / mela light is nearest the camera
   halos()          additive round glow sprites (THREE.Points) for lamps and bulbs; everything else is emissive
*/

const q = new URLSearchParams(location.search);
/** stage 2, or its world in Explore world (?explore=2) */
const STAGE2 = q.get('stage') === '2' || (!q.has('stage') && q.get('explore') === '2');
/** stage 3 (Srinivas at Atal Ghat) plays in the evening, the sun just setting */
const STAGE3 = q.get('stage') === '3' || (!q.has('stage') && q.get('explore') === '3');
/** stage 5's part: 1 the ATM by day, 2 Atal Ghat from day into the evening (its sunset, as stage 3's), 3 the pub by night */
const S5_PART = q.get('stage') !== '5' ? 0 : Math.max(Number(q.get('part')) || 1, partOf(5, q.has('debug') ? Number(q.get('from')) || 0 : 0));
/** stage 4 (Lallan and Pappu at the ruined cinema) plays by day, in the morning */
const STAGE4 = q.get('stage') === '4' || q.get('stage') === '6' || q.get('stage') === '7' || q.get('stage') === '10' || S5_PART === 1 || S5_PART === 2;   // (stage 5, Srinivas and the ATM, by day too; the ghat starts by day; stage 7, Ramu's school day; stage 6, Lallan and the minister)
export const NIGHT = q.get('time') !== 'day' && !STAGE2 && !STAGE3 && !STAGE4;
/** stage 2's early morning: a low sun from the east, a warm haze (the day's lighting otherwise) */
export const DAWN = !NIGHT && STAGE2 && q.get('time') !== 'day';
export const nightUniform = { value: NIGHT ? 1 : 0 };
/** stage 2 goes from day to night inside the stage (part 2): its night-time things are built too, and come up with the
 night's level (setNightLevel) instead of being there or not from the start */
export const DUSK = STAGE2 || (STAGE3 && q.get('time') !== 'day') || (S5_PART === 2 && q.get('time') !== 'day');
/** how far into the night (0 day, 0.5 dusk, 1 night): stage 3 held at sunset (0.5); stage 2's changes as it goes */
export const nightLevel = { value: NIGHT ? 1 : STAGE3 && DUSK ? 0.5 : 0 };
const levelListeners: ((k: number) => void)[] = [];
/** call `f` with the night's level now and whenever it changes */
export function onNightLevel(f: (k: number) => void): void { levelListeners.push(f); f(nightLevel.value); }
/** set the night's level (stage 2's evening): the lit windows come in at the end, everything else follows its listener */
export function setNightLevel(k: number): void {
  nightLevel.value = THREE.MathUtils.clamp(k, 0, 1);
  nightUniform.value = THREE.MathUtils.smoothstep(nightLevel.value, 0.55, 0.95);
  for (const f of levelListeners) f(nightLevel.value);
}

export interface LightSource { x: number; y: number; z: number; color: THREE.Color; intensity: number; range: number }

export class LightPool {
  readonly sources: LightSource[] = [];
  private lights: THREE.PointLight[] = [];
  private assigned: (LightSource | null)[] = [];
  private tick = 0;

  constructor(scene: THREE.Scene, n: number) {
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight('#ffdca0', 0, 30, 2);
      l.castShadow = false;
      scene.add(l);
      this.lights.push(l);
      this.assigned.push(null);
    }
  }

  /** all the lights' brightness (stage 2's evening: they come up with the dark) */
  private scale = 1;
  /** re-light with the sources' brightness as it is now (after a source's intensity was changed) */
  refresh(): void { this.setScale(this.scale); }
  setScale(k: number): void {
    this.scale = k;
    this.assigned.forEach((s, i) => { if (s) this.lights[i].intensity = s.intensity * k; });
  }

  add(x: number, y: number, z: number, color: string, intensity: number, range = 30): void {
    this.sources.push({ x, y, z, color: new THREE.Color(color), intensity, range });
  }

  /** Re-pick the nearest sources a few times a second; lights whose source stays in the set are left alone. */
  update(cx: number, cz: number, force = false): void {
    if (!force && this.tick++ % 8) return;
    const scored = this.sources.filter((s) => s.intensity > 0).map((s) => ({ s, d: (s.x - cx) ** 2 + (s.z - cz) ** 2 }));   // (lights switched off take no place)
    scored.sort((a, b) => a.d - b.d);
    const top = scored.slice(0, this.lights.length).map((e) => e.s);
    const free: number[] = [];
    this.assigned.forEach((s, i) => { if (!s || !top.includes(s)) free.push(i); });
    const fresh = top.filter((s) => !this.assigned.includes(s));
    fresh.forEach((s, k) => {
      const i = free[k];
      if (i === undefined) return;
      this.assigned[i] = s;
      const l = this.lights[i];
      l.position.set(s.x, s.y, s.z);
      l.color.copy(s.color);
      l.intensity = s.intensity * this.scale;
      l.distance = s.range;
    });
    free.slice(fresh.length).forEach((i) => { this.assigned[i] = null; this.lights[i].intensity = 0; });
  }
}

let spriteTex: THREE.CanvasTexture | null = null;
/**
 * The glow round a light, as grey levels on black (the shader reads the red channel): a small hot core and a falloff that
 * fades smoothly to nothing well inside the sprite's edge, so no rim shows (an inverse-square-ish scatter, not a ball).
 */
function sprite(): THREE.CanvasTexture {
  if (spriteTex) return spriteTex;
  const N = 128, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  const img = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) / (N / 2);        // 0 centre .. 1 edge
    const core = Math.exp(-((r / 0.07) ** 2));
    const scatter = 0.22 / (1 + (r / 0.09) ** 2);
    const fade = Math.max(0, 1 - r) ** 2;                                   // to 0 before the edge
    const v = Math.round(255 * Math.min(1, (core + scatter) * fade));
    const i = (y * N + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  spriteTex = new THREE.CanvasTexture(c);
  spriteTex.colorSpace = THREE.NoColorSpace;
  return spriteTex;
}

/**
 * A headlight beam as it lands on the road (or a wall): a soft egg-shaped pool, brightest next to the lamp, widening and
 * fading away from it. On a quad lying flat, the bright end is its -z end (so a vehicle that faces +z puts the quad ahead).
 */
let beamTex: THREE.CanvasTexture | null = null;
export function beamTexture(): THREE.CanvasTexture {
  if (beamTex) return beamTex;
  const W = 128, H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1);                         // 0 at the lamp, 1 at the far edge of the pool
    const half = 0.34 + 0.66 * Math.sqrt(t);       // the beam widens away from the lamp
    const along = Math.pow(1 - t, 1.35) * sm(0, 0.05, t) * (0.55 + 0.45 * (1 - sm(0.4, 1, t)));
    for (let x = 0; x < W; x++) {
      const s = Math.abs((x / (W - 1)) * 2 - 1) / half;
      const across = 1 - sm(0.35, 1, s);
      const v = Math.round(255 * Math.max(0, Math.min(1, along * across * (0.55 + 0.45 * (1 - s * s)))));
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  beamTex = new THREE.CanvasTexture(c);
  beamTex.colorSpace = THREE.NoColorSpace;
  return beamTex;
}

/** Additive material for beam pools. `strength` ~0.5 is a car headlight at night. */
export function beamMaterial(strength = 0.55, tint = '#ffe7bd'): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({
    map: beamTexture(), color: new THREE.Color(tint).multiplyScalar(strength), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  return m;
}

/** Shared view/time uniforms for glow materials (set by `updateGlow` each frame). */
export const glowUniforms = { time: { value: 0 }, scale: { value: 600 } };

export function updateGlow(dt: number, camera: THREE.PerspectiveCamera, heightPx: number): void {
  glowUniforms.time.value += dt;
  glowUniforms.scale.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}

/**
 * Glow sprites: one point per light. `size` is the sprite diameter in metres; `phase` (0..1, or -1 for steady) makes the
 * point pulse in a chase pattern. Returns a THREE.Points to add to the scene (or to a moving group).
 */
export function halos(pts: { x: number; y: number; z: number; color: THREE.Color; size: number; phase?: number }[],
                      strength = 0.8): THREE.Points {
  const pos: number[] = [], col: number[] = [], size: number[] = [], ph: number[] = [];
  for (const p of pts) {
    pos.push(p.x, p.y, p.z);
    col.push(p.color.r, p.color.g, p.color.b);
    size.push(p.size);
    ph.push(p.phase ?? -1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  g.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { map: { value: sprite() }, time: glowUniforms.time, scale: glowUniforms.scale, strength: { value: strength } },
    vertexShader: `attribute float size; attribute float phase; attribute vec3 color;
uniform float time, scale;
varying vec3 vCol;
void main() {
  float pulse = phase < 0.0 ? 1.0 : 0.35 + 0.65 * step(0.5, fract(time * 1.3 - phase));
  vCol = color * pulse;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(size * scale / max(0.1, -mv.z), 2.0, 80.0);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform sampler2D map; uniform float strength;
varying vec3 vCol;
void main() {
  float a = texture2D(map, gl_PointCoord).r;
  gl_FragColor = vec4(vCol * a * strength, 1.0);
}`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}
