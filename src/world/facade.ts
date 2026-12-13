import * as THREE from 'three';
import { noiseTexture, signAtlas } from './textures';
import { nightUniform } from './night';
import { SURFACE_GLSL, surfaceDecl, surfaceSet } from './surface';

/**
 * Procedural Kanpur facade on top of MeshStandardMaterial (keeps lights, shadows, fog).
 * Port of kanpur/game/shaders/building.gdshader.
 *   uv       = (meters along perimeter, meters above base)
 *   facade   = (shop, wall, seed, front)  shop: ground floor shutters on this wall; wall: 0 = roof, 1 = wall,
 *              2 = plain trim (parapet, chajja);
 *              front: wall faces a road (gets door / gate)
 *   signColor= signboard colour for shop rows
 *   fx       = (window bay width, balcony first cell + 1 (0 = none), balcony cells, 1: an old bazaar arcade, 2: bare brick)
 *   wall modes (facade.y): 3 balcony railing (bars, rest discarded), 4 striped awning, 5 AC unit, 6 blade sign board,
 *              7 corrugated tin sheet
 */
export function makeFacadeMaterial(floorH: number): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.floorH = { value: floorH };
    sh.uniforms.noiseTex = { value: noiseTexture() };
    sh.uniforms.signTex = { value: signAtlas() };
    sh.uniforms.uNight = nightUniform;
    Object.assign(sh.uniforms, surfaceSet('plaster', 'brick'));
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 facade;
attribute vec3 signColor;
attribute vec4 fx;
flat varying vec4 vFx;
flat varying vec4 vFacade;
flat varying vec3 vSign;
varying vec2 vFUv;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
vFacade = facade;
vFx = fx;
vSign = signColor;
vFUv = uv;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float floorH;
uniform sampler2D noiseTex;
uniform sampler2D signTex;
uniform float uNight;
flat varying vec4 vFx;
flat varying vec4 vFacade;
flat varying vec3 vSign;
varying vec2 vFUv;
float fhash(float n) { return fract(sin(n) * 43758.5453); }
${surfaceDecl('plaster', 'brick')}
${SURFACE_GLSL}
float fRough = 0.92;
vec3 fEmit = vec3(0.0);
vec2 fSlope = vec2(0.0);       // the photographs' normal (its slope across the wall: along it, up it), for the light`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 col = diffuseColor.rgb;
  float seed = vFacade.z * 97.0;
  vec2 so = vec2(fhash(seed), fhash(seed + 1.0)) * 7.0;          // per-building noise offset
  vec4 pn = texture2D(noiseTex, vFUv / 2.3 + so);                 // plaster grain / blotches
  vec4 bn = texture2D(noiseTex, vFUv / 13.0 + so);                // large discolouration
  // every texture read happens out here, in uniform control flow, so mip selection stays correct
  float bayU = vFx.x > 1.0 ? vFx.x : 3.0;
  float cellU = floor(vFUv.x / bayU);
  float streakN = texture2D(noiseTex, vec2(vFUv.x / 1.7, vFUv.y / 40.0) + so).g;
  float rustN = texture2D(noiseTex, vFUv / 0.6 + cellU).b;
  float peelN = texture2D(noiseTex, vFUv / 5.0 + so * 1.3).b;
  vec4 rn = texture2D(noiseTex, vFUv / 4.0 + so);
  float segU = floor(vFUv.x / 7.0);
  float tileU = floor(fhash(segU + seed * 3.0) * 32.0);
  float suU = (fract(vFUv.x / 7.0) - 0.04) / 0.92;
  float svU = (fract(vFUv.y / floorH) - 0.74) / 0.23;
  // the tile index jumps between frontages, so give the sampler explicit gradients (from the continuous uv)
  vec2 gx = vec2(dFdx(vFUv.x) / (7.0 * 0.92 * 2.0), -dFdx(vFUv.y) / (floorH * 0.23 * 16.0));
  vec2 gy = vec2(dFdy(vFUv.x) / (7.0 * 0.92 * 2.0), -dFdy(vFUv.y) / (floorH * 0.23 * 16.0));
  vec3 signTexel = textureGrad(signTex, vec2((mod(tileU, 2.0) + clamp(suU, 0.0, 1.0)) / 2.0,
                                             (floor(tileU / 2.0) + 1.0 - clamp(svU, 0.0, 1.0)) / 16.0), gx, gy).rgb;
  // the photographs (surface.ts): cracked old plaster (its light and dark only: the paint's colour stays), brick
  sMix = smoothstep(0.3, 0.7, bn.g);
  vec3 dPl = sCol(sPlaster, sPlasterM, vFUv + so, 2.6, 0.0);
  vec2 nPl = sNor(sPlasterN, vFUv + so, 2.6);
  sMix = 0.0;                                                     // (bricks are not to be turned on end)
  vec3 dBr = sCol(sBrick, sBrickM, vFUv, 1.0, 1.0);
  vec2 nBr = sNor(sBrickN, vFUv, 1.0);
  float fwx = fwidth(vFUv.x), fwy = fwidth(vFUv.y);
  // a window is set back in its wall: looking at it from the side or from below, what is seen through the opening is
  // shifted (fPar, in metres of wall, for a pane 14 cm in), and at its edge the reveal shows. The wall's own directions
  // (along it, up it) from how its uv and the view position change across the screen.
  vec2 fPar = vec2(0.0);
  {
    vec3 gN = normalize(vNormal);
    vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition);
    vec2 du1 = dFdx(vFUv), du2 = dFdy(vFUv);
    vec3 p2 = cross(dp2, gN), p1 = cross(gN, dp1);
    vec3 T = p2 * du1.x + p1 * du2.x, B = p2 * du1.y + p1 * du2.y;
    float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
    vec3 V = normalize(vViewPosition);
    fPar = -0.14 * vec2(dot(V, T * inv), dot(V, B * inv)) / max(dot(V, gN), 0.3);
    fPar *= 1.0 - smoothstep(0.02, 0.06, fwy);                    // (far off: not worth it, and it would only shimmer)
  }
  float fine = 1.0 - smoothstep(0.012, 0.035, fwy);     // fade fine patterns (shutter ribs, grilles) with distance
  float fineX = 1.0 - smoothstep(0.03, 0.09, fwx);
  if (vFacade.y > 0.5) {
    // Painted plaster: uneven paint, faded patches, fine grain.
    // years of dust and monsoon: paint loses its saturation and darkens toward grey-beige
    float keptW = step(2.5, vFx.w);                              // kept up: painted in the last few years
    float dirt = (0.55 + 0.75 * fhash(seed + 9.0)) * mix(1.0, 0.3, keptW);   // how long since anyone painted it
    float luma = dot(col, vec3(0.3, 0.59, 0.11));
    col = mix(col, vec3(luma) * vec3(1.04, 0.97, 0.85), (0.42 + 0.25 * bn.r) * mix(1.0, 0.35, keptW));
    col *= mix(vec3(1.0), dPl, 0.9) * (0.95 + 0.1 * pn.r);
    fSlope = nPl * 0.8;
    col *= mix(mix(0.66, 1.0, bn.g), mix(0.9, 1.0, bn.g), keptW);
    // a bay patched and repainted in a shade that never matched, below the window line
    float fl = floor(vFUv.y / floorH);
    float rp = step(0.82, fhash(cellU * 7.13 + fl * 13.7 + seed)) * step(fract(vFUv.y / floorH), 0.55 + 0.3 * fhash(cellU + seed));
    col = mix(col, col * mix(vec3(1.1, 1.05, 0.95), vec3(0.86, 0.9, 0.92), fhash(cellU * 3.1 + seed)), rp * 0.85);
    col = mix(col, col * vec3(1.05, 1.0, 0.9) + 0.03, smoothstep(0.65, 0.85, bn.b) * 0.5); // sun-faded
    // monsoon streaks running down from the roof and from every chajja
    float streak = streakN;
    float fvAll = fract(vFUv.y / floorH);
    float under = smoothstep(0.8, 0.2, fvAll) * 0.5 + 0.5;
    col *= 1.0 - 0.3 * smoothstep(0.5, 0.85, streak) * under * dirt;
    // black monsoon mould: dark tongues hanging from every ledge and from the parapet, worst at the top of a floor
    float hang = smoothstep(0.15, 0.98, fvAll) * smoothstep(0.42, 0.75, streak + 0.25 * pn.b);
    col = mix(col, col * vec3(0.34, 0.36, 0.33), clamp(hang * 0.8 * dirt, 0.0, 0.85));
    col = mix(col, col * vec3(0.55, 0.6, 0.5), smoothstep(0.62, 0.9, rn.g) * 0.5 * dirt);   // grey-green damp blotches
    // ground splash: dust and damp up to ~1 m
    float splash = smoothstep(1.1 + pn.g * 0.6, 0.0, vFUv.y);
    col = mix(col, col * vec3(0.62, 0.56, 0.48), splash * mix(0.75, 0.35, keptW));
    // plaster fallen off: exposed brick, mostly on side and back walls, and low on every wall
    // (an old arcade: much more of it, its front too)
    float arcadeW = step(0.5, vFx.w) * (1.0 - step(1.5, vFx.w));
    float brickW = step(1.5, vFx.w) * (1.0 - keptW);
    float peel = smoothstep(0.64 - 0.1 * arcadeW, 0.72 - 0.1 * arcadeW, peelN + (1.0 - dPl.g) * 0.12) * (vFacade.w > 0.5 ? mix(0.6, 0.95, arcadeW) : 1.0)
               * max(step(0.3, fhash(seed + 5.0)), arcadeW);
    peel = max(peel, smoothstep(0.5, 0.85, splash * pn.g + splash * 0.35) * 0.75) * (1.0 - keptW);
    // never plastered at all: a poor house of bare brick, the mortar smeared over it
    if ((fhash(seed + 11.0) < 0.2 && arcadeW < 0.5 && vFacade.x < 0.5 && keptW < 0.5) || brickW > 0.5) peel = 1.0;
    if (peel > 0.01 && vFacade.y < 1.5) {
      // the bricks from the photograph, each wall its own red; darker and damp low down and under the mould
      vec3 brick = vec3(0.40, 0.2, 0.125) * mix(0.85, 1.25, fhash(seed + 17.0)) * dBr;
      float pk = smoothstep(0.35, 0.6, peel);
      // the plaster's broken edge: a thin shadow under it, the bricks behind
      col *= 1.0 - 0.35 * smoothstep(0.2, 0.35, peel) * (1.0 - pk);
      col = mix(col, brick * (1.0 - 0.45 * hang * dirt) * mix(1.0, 0.8, splash), pk);
      fSlope = mix(fSlope, nBr * 1.3, pk);
    }
  }
  int mode = int(vFacade.y + 0.5);
  if (mode >= 3) {
    if (mode == 3) {
      // balcony railing: flat bar, upright bars; everything between is open
      float v = fract((vFUv.y + 0.01) / floorH) * floorH;
      bool bars = fract(vFUv.x * 7.0) < 0.2;
      if (!(v < 0.1 || (v > 0.96 && v < 1.08) || bars)) discard;
      col = mix(vec3(0.07, 0.07, 0.08), vec3(0.2, 0.12, 0.07), smoothstep(0.45, 0.8, pn.g)); // iron, rust
      fRough = 0.55;
    } else if (mode == 4) {
      // canvas awning in stripes
      float st = step(0.5, fract(vFUv.x * 1.6));
      col = mix(vSign * 0.9, vec3(0.78, 0.74, 0.65), st) * (0.8 + 0.25 * pn.r);
      col *= 1.0 - 0.25 * smoothstep(0.6, 0.9, pn.b);
      // sun-bleached canvas, black with soot and bird mess along its folds
      col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))) * vec3(1.02, 0.97, 0.86), 0.4) * 0.82;
      col *= 1.0 - 0.35 * smoothstep(0.5, 0.85, streakN) - 0.15 * smoothstep(0.6, 0.9, rn.b);
    } else if (mode == 5) {
      // split AC outdoor unit: dirty white box, louvres, dark grille
      col = vec3(0.62, 0.62, 0.6) * (0.8 + 0.3 * pn.r);
      float v = fract(vFUv.y * 16.0), u = fract(vFUv.x * 1.45);
      if (u > 0.12 && u < 0.88 && v < 0.55) col = vec3(0.12);
      col = mix(col, col * vec3(0.7, 0.6, 0.5), smoothstep(0.5, 0.8, pn.b) * 0.6); // rain streaks
      fRough = 0.6;
    } else if (mode == 7) {
      // corrugated tin: ribs down the slope, zinc grey gone to rust in patches, dust on it
      float rib = sin(vFUv.x * 6.2832 / 0.076);
      col = vec3(0.5, 0.5, 0.48) * (0.86 + 0.12 * rib * fineX) * (0.8 + 0.3 * pn.r);
      col = mix(col, vec3(0.36, 0.2, 0.1) * (0.8 + 0.4 * pn.g), smoothstep(0.45, 0.8, rn.b) * 0.85);
      fRough = 0.6;
    } else {
      // hanging blade sign: coloured flex with lettering rows
      col = vSign * (0.8 + 0.25 * pn.r);
      float rowId = floor(vFUv.y * 3.4);
      float row = fract(vFUv.y * 3.4);
      if (row > 0.22 && row < 0.7 && fhash(rowId * 7.0 + floor(vFUv.x * 6.0) + seed) > 0.3) col = vec3(0.92, 0.9, 0.84);
    }
  } else if (vFacade.y > 1.5) {
    // trim: parapet / chajja concrete, edges darker
    col *= 0.92 + 0.12 * pn.a;
  } else if (vFacade.y > 0.5) {
    float bay = vFx.x > 1.0 ? vFx.x : 3.0;                   // window bay width varies per building
    float fu = fract(vFUv.x / bay);
    float cell = floor(vFUv.x / bay);
    float fv = fract(vFUv.y / floorH);
    float fl = floor(vFUv.y / floorH);
    // floor band (slab edge)
    if (fv < 0.05 && fl > 0.0) col *= 0.82;
    bool groundShop = vFacade.x > 0.5 && fl < 0.5;
    bool inBalc = vFx.y > 0.5 && cell >= vFx.y - 1.0 && cell < vFx.y - 1.0 + vFx.z && fl > 0.5;
    if (vFx.w > 0.5 && vFx.w < 1.5 && fl < 0.5 && vFacade.w > 0.5) {
      // an old bazaar arcade: a round arch to each bay with a ring of brick round it, lime-washed piers between
      float ax = (fu - 0.5) * bay, ay = fv * floorH;
      float hw = bay * 0.31, spring = 1.62;
      float rr = length(vec2(ax, max(ay - spring, 0.0)));
      bool inArch = abs(ax) < hw && (ay < spring || rr < hw);
      bool ring = !inArch && ay >= spring - 0.02 && rr < hw + 0.23;
      if (inArch) {
        float kind = fhash(cell * 4.7 + seed * 13.0);
        if (kind < 0.36) {
          // old wooden doors: two leaves of planks, battens across, the paint long gone
          float plank = fract(ax * 6.0 + 0.5);
          col = vec3(0.32, 0.2, 0.11) * (0.7 + 0.45 * pn.r) * mix(1.0, 0.82 + 0.18 * smoothstep(0.0, 0.15, plank) * smoothstep(1.0, 0.85, plank), fineX);
          col = mix(col, col * vec3(0.75, 0.8, 0.85) + 0.05, smoothstep(0.55, 0.85, pn.b) * 0.6);
          if (abs(ax) < 0.03 || abs(fract(ay / 0.9) - 0.5) < 0.03) col *= 0.55;
          fRough = 0.85;
        } else if (kind < 0.68) {
          // a rolling shutter set in the arch, the fanlight above it dark
          float rib = mix(0.5, fract(ay * 4.4), fine);
          col = mix(vec3(0.24, 0.26, 0.28), vec3(0.38, 0.39, 0.4), smoothstep(0.2, 0.5, rib) * smoothstep(0.9, 0.6, rib)) * (0.8 + 0.3 * pn.r);
          col = mix(col, vec3(0.22, 0.13, 0.07), smoothstep(0.6, 0.9, rustN) * 0.45);
          if (ay > spring) col = vec3(0.12, 0.1, 0.08);
          fRough = 0.5;
        } else {
          // open: a shop inside, dark, its shelves, a bulb
          col = vec3(0.05, 0.045, 0.04) + vec3(0.13, 0.1, 0.06) * smoothstep(0.2, 1.8, ay) * mix(0.5, step(0.5, fract(ay * 2.2)), fine);
          fEmit = vec3(1.0, 0.7, 0.35) * 0.6 * step(0.4, fhash(cell * 5.0 + seed)) * smoothstep(0.3, 1.6, ay);
          fRough = 0.95;
        }
        // the reveal: a thick old wall, shadowed at the sides and under the arch
        float edge = max(smoothstep(hw - 0.14, hw, abs(ax)), ay > spring ? smoothstep(hw - 0.16, hw, rr) : 0.0);
        col *= 1.0 - 0.5 * edge;
      } else if (ring) {
        // voussoirs: brick laid round the arch, most of their plaster gone
        float ang = atan(ay - spring, ax) * 9.0 / 3.14159;
        vec3 brick = vec3(0.45, 0.22, 0.13) * (0.7 + 0.5 * fhash(floor(ang) + cell * 7.0 + seed));
        brick = mix(brick, vec3(0.5, 0.46, 0.4), step(0.86, fract(ang)) * fine);
        col = mix(col, brick * (0.8 + 0.3 * pn.r), 0.35 + 0.65 * step(0.35, fhash(cell * 9.0 + seed)));
      } else if (ay < 0.45) {
        col *= 0.8;                                             // the plinth
      }
    } else if (groundShop) {
      if (fu > 0.04 && fu < 0.96 && fv < 0.70) {
        float rib = mix(0.5, fract(vFUv.y * 14.0), fine);
        float open = step(0.55, fhash(cell * 3.1 + seed));    // some shutters up, showing dark interior
        vec3 shut = mix(vec3(0.24, 0.26, 0.28), vec3(0.36, 0.38, 0.40), smoothstep(0.2, 0.5, rib) * smoothstep(0.9, 0.6, rib));
        float sh = fhash(cell * 4.7 + seed);
        if (sh < 0.35) shut *= mix(vec3(0.75, 1.05, 0.85), vec3(0.75, 0.9, 1.15), step(0.17, sh)) * 1.1;   // once painted green or blue
        shut *= 0.72 + 0.36 * pn.r;                            // dusty, dented steel
        shut *= 1.0 - 0.25 * smoothstep(0.55, 0.85, streakN);  // grime run down from the box above
        float rust = smoothstep(0.6, 0.85, rustN) * smoothstep(0.75, 0.0, fv) + smoothstep(0.08, 0.0, fv) * 0.6;
        shut = mix(shut, vec3(0.25, 0.13, 0.06) * (0.7 + 0.5 * pn.g), clamp(rust, 0.0, 1.0) * 0.75);   // rust creeping up from the bottom
        // open: dark interior with a lit back wall and shelf lines
        vec3 inside = vec3(0.05, 0.045, 0.04) + vec3(0.12, 0.09, 0.05) * smoothstep(0.1, 0.6, fv) * mix(0.5, step(0.5, fract(fv * 6.0)), fine);
        col = mix(shut, inside, open);
        fEmit = vec3(1.0, 0.7, 0.35) * 0.7 * open * step(0.45, fhash(cell * 5.0 + seed)) * (0.5 + fv);   // lit shop interior
        fRough = mix(0.5, 0.95, open);
      } else if (fv > 0.74 && fv < 0.97) {
        // flex signboard: one of the printed strips per 7 m of frontage
        if (suU > 0.0 && suU < 1.0) {
          // a flex printed years ago: faded by the sun, dusty, stained where the rain runs off the chajja
          vec3 st = mix(signTexel, vec3(dot(signTexel, vec3(0.3, 0.59, 0.11))), 0.3) * (0.72 + 0.22 * pn.r);
          st = mix(st, vec3(0.75, 0.72, 0.65), smoothstep(0.6, 0.9, bn.b) * 0.3);
          col = st * (1.0 - 0.3 * smoothstep(0.6, 0.85, streakN)); fEmit = signTexel * 0.85;
        }
        else col = vSign * 0.5;
      }
    } else if (vFacade.w > 0.5 && fl < 0.5) {
      // house facing the road: one door / gate per frontage
      float dpos = fract(vFUv.x / 9.0);
      if (dpos > 0.1 && dpos < 0.24 && fv < 0.72) {
        col = vec3(0.22, 0.13, 0.07) * (0.8 + 0.4 * pn.r);
        if (dpos < 0.11 || dpos > 0.23 || fv > 0.71) col *= 0.5;  // frame shadow
      } else if (fu > 0.3 && fu < 0.7 && fv > 0.3 && fv < 0.72) {
        col = vec3(0.07, 0.08, 0.09);
        if (fract(fu * 10.0) < 0.12 || fract(fv * 8.0) < 0.1) col = mix(col, vec3(0.2, 0.2, 0.19), fineX); // grille
      }
    } else if (inBalc && fu > 0.18 && fu < 0.82 && fv > 0.03 && fv < 0.82
               && (fu + fPar.x / bay < 0.18 || fu + fPar.x / bay > 0.82 || fv + fPar.y / floorH > 0.82)) {
      col *= fv + fPar.y / floorH > 0.82 ? 0.5 : 0.66;          // the doorway's reveal: its head in shadow, its side
    } else if (inBalc && fu > 0.18 && fu < 0.82 && fv > 0.03 && fv < 0.82) {
      fu += fPar.x / bay; fv = max(fv + fPar.y / floorH, 0.031);
      // balcony door: painted frame, two glass leaves, grille
      bool frame = fu < 0.22 || fu > 0.78 || fv > 0.78 || abs(fu - 0.5) < 0.014;
      col = frame ? vec3(0.28, 0.2, 0.12) : mix(vec3(0.03, 0.035, 0.04), vec3(0.22, 0.26, 0.3), smoothstep(0.1, 0.78, fv) * 0.55);
      if (!frame) fRough = 0.15;
      if (!frame && fract(fv * 9.0) < 0.07) col = mix(col, vec3(0.16, 0.14, 0.12), fine);
      col *= 1.0 - 0.4 * smoothstep(0.7, 0.78, fv);
    } else if (fu > 0.28 && fu < 0.72 && fv > 0.3 && fv < 0.76
               && (fu + fPar.x / bay < 0.28 || fu + fPar.x / bay > 0.72 || fv + fPar.y / floorH < 0.3 || fv + fPar.y / floorH > 0.76)) {
      // the window's reveal: the thickness of the wall, its head in shadow, the sill catching the light, a side half lit
      float sv = fv + fPar.y / floorH;
      col *= sv > 0.76 ? 0.5 : sv < 0.3 ? 1.12 : 0.68;
    } else if (fu > 0.28 && fu < 0.72 && fv > 0.3 && fv < 0.76) {
      fu += fPar.x / bay; fv += fPar.y / floorH;
      float h = fhash(cell * 7.0 + fl * 13.0 + seed);
      // window recess: reveal shadow on top and one side (sun from the south-west)
      float reveal = max(smoothstep(0.7, 0.76, fv), smoothstep(0.32, 0.28, fu) * 0.6);
      bool frame = fu < 0.31 || fu > 0.69 || fv < 0.33 || fv > 0.73;
      if (frame) col = vec3(0.2, 0.17, 0.14);
      else if (h < 0.25) col = vec3(0.17, 0.25, 0.17) * (0.8 + 0.3 * pn.r); // green wooden shutters
      else if (h < 0.35) col = vec3(0.46, 0.34, 0.2) * (0.65 + 0.35 * sin(fu * 90.0)) * smoothstep(0.3, 0.5, fv); // curtain folds, glass above
      else {
        // glass: dim interior, faint sky reflection toward the top of the pane
        col = mix(vec3(0.03, 0.035, 0.04), vec3(0.22, 0.26, 0.3), smoothstep(0.35, 0.73, fv) * 0.5);
        fRough = 0.15;
        // evening: some rooms lit (warm bulbs, a few blue tube lights / TVs)
        float lit = fhash(cell * 11.0 + fl * 5.0 + seed * 9.0);
        if (lit < 0.42) {
          vec3 room = lit < 0.05 ? vec3(0.55, 0.7, 1.0) : mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.82, 0.5), fract(lit * 40.0));
          fEmit = room * (0.25 + 0.35 * smoothstep(0.35, 0.73, fv));
        }
        if (abs(fu - 0.5) < 0.012 || (h > 0.6 && abs(fv - 0.6) < 0.012)) col = vec3(0.2, 0.17, 0.14); // mullion, transom
      }
      if (!frame && h >= 0.35 && fract(fu * 12.0) < 0.12) col = mix(col, vec3(0.08), fineX);   // window grille
      col *= 1.0 - 0.55 * reveal;
    } else if (fu > 0.26 && fu < 0.74 && fv > 0.27 && fv < 0.3) {
      col *= 1.15;                                              // sill
    } else if (fu > 0.3 && fu < 0.7 && fv > 0.12 && fv < 0.27) {
      col *= 1.0 - 0.12 * smoothstep(0.27, 0.12, fv) * smoothstep(0.3, 0.7, pn.g); // drip stain below sill
    }
  } else {
    // roof: stained concrete with dark damp patches and moss toward the edges
    col = mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))) * vec3(1.0, 0.97, 0.92), col, 0.12);   // bare concrete, not painted
    col *= 0.62 * (0.9 + 0.2 * rn.r) * dPl;
    // (the damp and the moss by the large noise too: a big roof does not repeat its stains every few metres)
    col = mix(col, vec3(0.08, 0.08, 0.07), smoothstep(0.58, 0.8, rn.b * 0.45 + bn.b * 0.55) * 0.5);
    col = mix(col, vec3(0.1, 0.12, 0.06), smoothstep(0.68, 0.84, rn.g * 0.45 + bn.g * 0.55) * 0.4);
  }
  if (fRough < 0.7 || mode >= 3) fSlope = vec2(0.0);              // glass, steel, canvas: not plaster
  diffuseColor.rgb = col;
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  // the wall's own frame in view space: along it (level), up it; the roof's: its own two level directions
  vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  vec3 T = cross(upV, normal);
  float tl = length(T);
  if (tl > 0.3) {
    T /= tl;
    vec3 B = cross(normal, T);
    normal = normalize(normal + (T * fSlope.x + B * fSlope.y) * 0.9);
  }
}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = fRough;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += fEmit * uNight;`);
  };
  return mat;
}
