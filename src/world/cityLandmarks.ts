import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { grimeMat } from './grime';
import { NIGHT } from './night';
import { DRIVABLE, project, type MapData, type P2 } from './types';
import { PLACES, type Place } from './kanpurPlaces';

/*
 Kanpur's known places, in whichever part of the city is loaded: the JK Temple's white spires, Green Park's stands, the
 Lal Imli mill and its clock tower, Kanpur Central, the Memorial Church, Ghanta Ghar, the malls, the colleges' gates, the
 ghats... (kanpurPlaces.ts: where each one is, how big, its colours, from OpenStreetMap, Wikipedia and photographs on
 Wikimedia Commons). Each is built here from a few shapes for its kind, standing where the real one stands and facing
 its road (or the river); the map's own boxes under it are taken out first (`clearFor`). Outsides only: nobody goes in.
*/

// ---- a kit of shapes, gathered by material and merged at the end
type Mat = string;
class Kit {
  private parts = new Map<Mat, THREE.BufferGeometry[]>();
  private mats = new Map<Mat, THREE.Material>();
  readonly extra: THREE.Object3D[] = [];
  private m4 = new THREE.Matrix4();
  /** a wall colour (weathered), or one of: glass, lit, dark, metal, gold, grass, water */
  private mat(c: Mat): THREE.Material {
    let m = this.mats.get(c);
    if (m) return m;
    if (c === 'glass') m = new THREE.MeshStandardMaterial({ color: '#3d5566', roughness: 0.15, metalness: 0.6 });
    else if (c === 'lit') m = new THREE.MeshStandardMaterial({ color: '#2b2a26', roughness: 0.5, emissive: new THREE.Color('#ffc978'), emissiveIntensity: NIGHT ? 0.9 : 0 });
    else if (c === 'dark') m = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.6 });
    else if (c === 'metal') m = new THREE.MeshStandardMaterial({ color: '#8d9399', roughness: 0.45, metalness: 0.7 });
    else if (c === 'gold') m = new THREE.MeshStandardMaterial({ color: '#d8a93a', roughness: 0.35, metalness: 0.8 });
    else if (c === 'grass') m = new THREE.MeshStandardMaterial({ color: '#4f7a3a', roughness: 1 });
    else if (c === 'water') m = new THREE.MeshStandardMaterial({ color: '#3f6f7c', roughness: 0.12, metalness: 0.3 });
    else m = grimeMat({ color: c, roughness: 0.92 }, { streak: 0.55, dirt: 0.5, crack: 0.2, grain: 0.7, bump: 0.8, edge: 0.4 });
    this.mats.set(c, m);
    return m;
  }
  private put(g: THREE.BufferGeometry, c: Mat, x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1): void {
    g.applyMatrix4(this.m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz)));
    const n = g.index ? g.toNonIndexed() : g;
    for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(a)) n.deleteAttribute(a);
    let l = this.parts.get(c);
    if (!l) this.parts.set(c, (l = []));
    l.push(n);
  }
  box(x: number, y0: number, z: number, sx: number, sy: number, sz: number, c: Mat, ry = 0): void { this.put(new THREE.BoxGeometry(sx, sy, sz), c, x, y0 + sy / 2, z, ry); }
  cyl(x: number, y0: number, z: number, r0: number, r1: number, h: number, c: Mat, seg = 16): void { this.put(new THREE.CylinderGeometry(r1, r0, h, seg), c, x, y0 + h / 2, z); }
  cone(x: number, y0: number, z: number, r: number, h: number, c: Mat, seg = 12): void { this.put(new THREE.ConeGeometry(r, h, seg), c, x, y0 + h / 2, z, seg === 4 ? Math.PI / 4 : 0); }
  dome(x: number, y0: number, z: number, r: number, c: Mat, tall = 1, seg = 16): void { this.put(new THREE.SphereGeometry(r, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2), c, x, y0, z, 0, 1, tall, 1); }
  /** a shape turned about its upright: `prof` is [radius, height] going up; squashed to sx by sz */
  lathe(x: number, y0: number, z: number, prof: [number, number][], c: Mat, seg = 16, sx = 1, sz = 1): void {
    this.put(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), seg), c, x, y0, z, 0, sx, 1, sz);
  }
  /** a ridged roof over sx by sz, its ridge along z (or along x: `alongX`) */
  gable(x: number, y0: number, z: number, sx: number, h: number, sz: number, c: Mat, alongX = false): void {
    const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    if (alongX) this.put(g, c, x, y0, z, Math.PI / 2, sz, h, sx); else this.put(g, c, x, y0, z, 0, sx, h, sz);
  }
  /** a round-headed opening on a wall facing +z (or -z, or across: `ry`), w wide and h high to the top of its arch */
  arch(x: number, y0: number, z: number, w: number, h: number, c: Mat = 'dark', ry = 0): void {
    const r = w / 2;
    this.box(x, y0, z, w, Math.max(0.05, h - r), 0.12, c, ry);
    const g = new THREE.CylinderGeometry(r, r, 0.12, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
    this.put(g, c, x, y0 + h - r, z, ry);
  }
  /** a row of n windows (or arches) along a wall from x0 to x1 at depth z, facing +z (`back`: -z) */
  row(x0: number, x1: number, y0: number, z: number, n: number, w: number, h: number, c: Mat = 'dark', round = false, side = false): void {
    for (let i = 0; i < n; i++) {
      const t = x0 + ((i + 0.5) / n) * (x1 - x0);
      const m = c === 'win' ? ((i * 7 + Math.round(y0 * 3)) % 5 < 2 ? 'lit' : 'dark') : c;
      if (side) { if (round) this.arch(z, y0, t, w, h, m, Math.PI / 2); else this.box(z, y0, t, 0.12, h, w, m); }
      else if (round) this.arch(t, y0, z, w, h, m); else this.box(t, y0, z, w, h, 0.12, m);
    }
  }
  /** windows on all four faces of a block centred (x, z) */
  windows(x: number, z: number, sx: number, sz: number, y0: number, floors: number, fh: number, c: Mat = 'win', round = false, every = 3.2): void {
    for (let f = 0; f < floors; f++) {
      const y = y0 + f * fh + fh * 0.3, nx = Math.max(1, Math.floor(sx / every)), nz = Math.max(1, Math.floor(sz / every));
      this.row(x - sx / 2, x + sx / 2, y, z + sz / 2 + 0.02, nx, 1.2, fh * 0.5, c, round);
      this.row(x - sx / 2, x + sx / 2, y, z - sz / 2 - 0.02, nx, 1.2, fh * 0.5, c, round);
      this.row(z - sz / 2, z + sz / 2, y, x + sx / 2 + 0.02, nz, 1.2, fh * 0.5, c, round, true);
      this.row(z - sz / 2, z + sz / 2, y, x - sx / 2 - 0.02, nz, 1.2, fh * 0.5, c, round, true);
    }
  }
  /** a little domed pavilion on four posts (a chhatri) */
  chhatri(x: number, y0: number, z: number, r: number, c: Mat, top: Mat = c): void {
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.cyl(x + dx * r * 0.7, y0, z + dz * r * 0.7, r * 0.09, r * 0.09, r * 1.3, c, 8);
    this.box(x, y0 + r * 1.3, z, r * 2, r * 0.14, r * 2, c);
    this.dome(x, y0 + r * 1.44, z, r * 0.85, top, 1);
    this.cyl(x, y0 + r * 2.25, z, r * 0.05, r * 0.02, r * 0.5, 'gold', 6);
  }
  /** a board with the place's name (English above, Hindi below), facing +z */
  sign(name: string, hi: string | undefined, x: number, y: number, z: number, w: number, h: number, bg = '#1c3f6e', fg = '#ffffff', ry = 0): void {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = Math.max(64, Math.round((1024 * h) / w));
    const g = cv.getContext('2d')!;
    g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fit = (text: string, y: number, size: number): void => {
      g.font = `700 ${size}px "Noto Sans Devanagari", "Kohinoor Devanagari", system-ui, sans-serif`;
      const k = Math.min(1, (cv.width * 0.92) / g.measureText(text).width);
      g.font = `700 ${Math.floor(size * k)}px "Noto Sans Devanagari", "Kohinoor Devanagari", system-ui, sans-serif`;
      g.fillText(text, cv.width / 2, y);
    };
    if (hi) { fit(hi, cv.height * 0.3, cv.height * 0.42); fit(name.toUpperCase(), cv.height * 0.74, cv.height * 0.3); }
    else fit(name.toUpperCase(), cv.height / 2, cv.height * 0.5);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: NIGHT ? 0.55 : 0.05 }));
    m.position.set(x, y, z); m.rotation.y = ry;
    this.extra.push(m);
  }
  build(): THREE.Group {
    const g = new THREE.Group();
    for (const [c, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), this.mat(c));
      mesh.castShadow = c !== 'glass' && c !== 'water'; mesh.receiveShadow = true;
      g.add(mesh);
    }
    g.add(...this.extra);
    return g;
  }
}

// ---- the kinds of place. Each is drawn about its own middle: x across its front, +z out to the road, y up.
type Build = (k: Kit, p: Place) => void;
const col = (p: Place): [string, string, string] => [p.col[0], p.col[1] ?? p.col[0], p.col[2] ?? p.col[1] ?? p.col[0]];

/** a north Indian temple spire: curving in to a ribbed cushion and a gold pot */
function shikhara(k: Kit, x: number, y0: number, z: number, r: number, h: number, c: Mat): void {
  const prof: [number, number][] = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push([r * (1 - 0.82 * Math.pow(t, 1.7)), h * t]); }
  k.lathe(x, y0, z, prof, c, 8);
  k.lathe(x, y0 + h, z, [[r * 0.16, 0], [r * 0.3, r * 0.08], [r * 0.3, r * 0.16], [r * 0.14, r * 0.24]], c, 12);
  k.cyl(x, y0 + h + r * 0.24, z, r * 0.1, r * 0.02, r * 0.5, 'gold', 8);
}
const temple: Build = (k, p) => {
  const [wall, trim] = col(p), n = p.n ?? 3, base = 1.4, hallH = p.h;
  k.box(0, 0, 0, p.w + 4, base, p.d + 4, trim);
  for (let i = 0; i < 6; i++) k.box(0, 0, p.d / 2 + 2 + 0.35 * (i + 0.5), p.w * 0.45, base * (1 - (i + 1) / 7), 0.35, trim);   // the steps up
  k.box(0, base, 0, p.w, hallH, p.d, wall);
  k.row(-p.w / 2, p.w / 2, base + 0.3, p.d / 2 + 0.03, Math.max(3, Math.round(p.w / 4)), 1.8, hallH * 0.7, 'dark', true);
  k.row(-p.d / 2, p.d / 2, base + 0.3, p.w / 2 + 0.03, Math.max(2, Math.round(p.d / 4)), 1.6, hallH * 0.65, 'dark', true, true);
  k.row(-p.d / 2, p.d / 2, base + 0.3, -p.w / 2 - 0.03, Math.max(2, Math.round(p.d / 4)), 1.6, hallH * 0.65, 'dark', true, true);
  k.box(0, base + hallH, 0, p.w + 0.8, 0.5, p.d + 0.8, trim);
  // the spires: the tallest over the shrine at the back, the others stepping down beside and before it
  const top = (p.top ?? hallH * 2.6) - base - hallH, r = Math.min(p.w, p.d) * 0.2;
  shikhara(k, 0, base + hallH + 0.5, -p.d * 0.22, r * 1.25, top, wall);
  const spots: [number, number, number][] = [[-p.w * 0.3, -p.d * 0.22, 0.62], [p.w * 0.3, -p.d * 0.22, 0.62], [-p.w * 0.3, p.d * 0.25, 0.5], [p.w * 0.3, p.d * 0.25, 0.5], [0, p.d * 0.25, 0.55], [-p.w * 0.42, 0, 0.4], [p.w * 0.42, 0, 0.4]];
  for (const [x, z, s] of spots.slice(0, Math.max(0, n - 1))) shikhara(k, x, base + hallH + 0.5, z, r * (0.55 + s * 0.5), top * s, wall);
  // a flag on the tallest, a porch before the door
  k.cyl(0, (p.top ?? hallH * 2.6), -p.d * 0.22, 0.05, 0.05, 3, 'metal', 6);
  k.box(0.7, (p.top ?? hallH * 2.6) + 2.2, -p.d * 0.22, 1.4, 0.8, 0.04, '#e8762c');
  for (const x of [-p.w * 0.16, p.w * 0.16]) k.cyl(x, base, p.d / 2 + 1.5, 0.3, 0.26, hallH * 0.8, trim, 12);
  k.box(0, base + hallH * 0.8, p.d / 2 + 1.0, p.w * 0.42, 0.5, 2.4, trim);
  k.sign(p.name, p.hi, 0, 3.0, p.d / 2 + 5.6 + (p.yard ?? 0) * 0.5, Math.min(9, p.w * 0.5), 1.5, '#7a1f12');
  k.box(-Math.min(9, p.w * 0.5) / 2 + 0.2, 0, p.d / 2 + 5.5 + (p.yard ?? 0) * 0.5, 0.25, 2.3, 0.25, 'metal');
  k.box(Math.min(9, p.w * 0.5) / 2 - 0.2, 0, p.d / 2 + 5.5 + (p.yard ?? 0) * 0.5, 0.25, 2.3, 0.25, 'metal');
};

const stadium: Build = (k, p) => {
  const [wall, seat, roof] = col(p), rx = p.w / 2, rz = p.d / 2, h = p.h;
  // the bowl: tiers rising outward, round an oval of grass
  const prof: [number, number][] = [[0.62, 0.3], [0.66, 0.5], [0.86, h * 0.8], [0.98, h], [1, h], [1, 0]];
  k.lathe(0, 0, 0, prof.map(([r, y]) => [r, y]), seat, 48, rx, rz);
  k.lathe(0, 0, 0, [[1.0, 0], [1.0, h + 0.6], [1.015, h + 0.6], [1.015, 0]], wall, 48, rx, rz);
  k.lathe(0, 0.02, 0, [[0, 0.05], [0.62, 0.05]], 'grass', 48, rx, rz);
  k.box(0, 0.08, 0, 3.05, 0.02, 20.1, '#c9b382');                      // the pitch
  // the pavilion over the front stand, a roof on thin posts over the far one
  k.box(0, h, rz * 0.9, rx * 0.9, 5, rz * 0.22, wall);
  k.row(-rx * 0.43, rx * 0.43, h + 1.2, rz * 1.012, 10, 2.2, 2.2, 'glass');
  k.box(0, h + 5, rz * 0.9, rx * 0.95, 0.4, rz * 0.3, roof);
  k.box(0, h + 4.5, -rz * 0.88, rx * 1.1, 0.35, rz * 0.24, roof);
  for (let i = -3; i <= 3; i++) k.cyl(i * rx * 0.17, h * 0.8, -rz * 0.8, 0.14, 0.14, h * 0.2 + 4.5, 'metal', 6);
  k.box(-rx * 0.62, h, -rz * 0.62, 10, 6, 1.2, 'dark');               // the scoreboard
  // the floodlight masts
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = sx * rx * 0.86, z = sz * rz * 0.86, top = p.top ?? h * 3;
    k.cyl(x, 0, z, 0.9, 0.45, top, 'metal', 8);
    k.box(x - sx * 1.2, top, z - sz * 1.2, 7, 4.5, 0.6, 'lit', Math.atan2(-sx, -sz));
  }
  k.sign(p.name, p.hi, 0, h + 2.4, rz + 0.25, Math.min(26, rx * 0.8), 2.6, '#0f4d2a');
  k.arch(0, 0, rz + 0.12, 5, 5.5, 'dark');
};

const station: Build = (k, p) => {
  const [wall, trim, roof] = col(p), h = p.h, w = p.w, d = p.d;
  k.box(0, 0, 0, w, h, d, wall);
  k.box(0, h, 0, w + 0.6, 0.5, d + 0.6, trim);
  // the long arcade along the front, a row of windows above it
  k.row(-w / 2 + 2, w / 2 - 2, 0.1, d / 2 + 0.04, Math.round(w / 5.2), 3.0, h * 0.42, 'dark', true);
  k.row(-w / 2 + 2, w / 2 - 2, h * 0.56, d / 2 + 0.04, Math.round(w / 5.2), 1.5, h * 0.26, 'win', true);
  k.row(-w / 2 + 2, w / 2 - 2, h * 0.5, d / 2 + 0.03, 1, w - 4, 0.3, trim);
  // the middle block forward and taller, domed; towers with small domes at the ends and beside the middle
  k.box(0, 0, d / 2 + 2, w * 0.16, h + 4, 6, wall);
  k.arch(0, 0.1, d / 2 + 5.05, 5, h * 0.75, 'dark');
  k.box(0, h + 4, d / 2 + 2, w * 0.16 + 0.8, 0.6, 6.8, trim);
  k.dome(0, h + 4.6, d / 2 + 2, w * 0.045, roof, 1.15);
  k.cyl(0, h + 4.6 + w * 0.05, d / 2 + 2, 0.12, 0.04, 3, 'gold', 6);
  for (const x of [-w / 2 + 3, -w * 0.12, w * 0.12, w / 2 - 3]) {
    k.box(x, 0, d / 2 + 0.6, 5, h + 2.5, 5, wall);
    k.box(x, h + 2.5, d / 2 + 0.6, 5.6, 0.4, 5.6, trim);
    k.chhatri(x, h + 2.9, d / 2 + 0.6, 2.0, trim, roof);
  }
  // the platforms' sheds behind
  for (let i = 0; i < 4; i++) {
    const z = -d / 2 - 9 - i * 13;
    k.gable(0, 6, z, w * 1.5, 1.6, 9, '#8a8f93', true);
    for (let j = -6; j <= 6; j++) k.cyl(j * w * 0.11, 0, z, 0.15, 0.15, 6, 'metal', 6);
    k.box(0, 0, z, w * 1.5, 0.9, 7, '#9b968c');
  }
  k.sign(p.name, p.hi, 0, h + 1.6, d / 2 + 5.1, w * 0.15, 1.9, '#f2c200', '#111111');
};

const mill: Build = (k, p) => {
  const [brick, trim, roof] = col(p), h = p.h, w = p.w, d = p.d, fh = h / 3;
  // long brick ranges round a yard, three floors of round-headed windows
  for (const [x, z, sx, sz] of [[0, d / 2 - 7, w, 14], [-w / 2 + 7, 0, 14, d], [w / 2 - 7, 0, 14, d], [0, -d / 2 + 7, w, 14]] as const) {
    k.box(x, 0, z, sx, h, sz, brick);
    k.windows(x, z, sx, sz, 0.4, 3, fh, 'win', true, 3.6);
    k.box(x, h, z, sx + 0.5, 0.45, sz + 0.5, trim);
    k.gable(x, h + 0.45, z, sx, 2.2, sz, roof, sx > sz);
  }
  // the clock tower at the front corner: stages, four faces, a steep roof
  const top = p.top ?? h * 2.2, tx = -w / 2 + 7, tz = d / 2 - 7, tw = 8;
  k.box(tx, 0, tz, tw, top * 0.8, tw, brick);
  for (let i = 1; i <= 3; i++) k.box(tx, top * 0.2 * i, tz, tw + 0.5, 0.4, tw + 0.5, trim);
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const g = new THREE.Mesh(new THREE.CircleGeometry(2.3, 24), new THREE.MeshStandardMaterial({ map: clockFace(), roughness: 0.5, emissive: new THREE.Color('#fff4d6'), emissiveMap: clockFace(), emissiveIntensity: NIGHT ? 0.7 : 0.05 }));
    g.position.set(tx + dx * (tw / 2 + 0.06), top * 0.69, tz + dz * (tw / 2 + 0.06)); g.rotation.y = Math.atan2(dx, dz);
    k.extra.push(g);
    k.row(tx - tw / 2 + 0.6, tx + tw / 2 - 0.6, top * 0.3, tz + tw / 2 + 0.03, 2, 1.1, 3, 'dark', true);
  }
  k.cone(tx, top * 0.8, tz, tw * 0.74, top * 0.2, roof, 4);
  k.cyl(tx, top, tz, 0.1, 0.03, 2.5, 'metal', 6);
  // a chimney behind
  k.cyl(w * 0.2, 0, -d * 0.1, 2.2, 1.3, top * 1.15, brick, 16);
  k.sign(p.name, p.hi, w * 0.12, h * 0.55, d / 2 + 0.1, Math.min(22, w * 0.35), 2.4, '#6e1d14');
};

function clockFace(): THREE.CanvasTexture {
  if (clockTex) return clockTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#f3ecd8'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.strokeStyle = '#1c1a17'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = i % 3 ? 4 : 9; g.beginPath(); g.moveTo(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); g.lineTo(128 + Math.sin(a) * 112, 128 - Math.cos(a) * 112); g.stroke(); }
  g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 52, 128 - 30); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 22, 128 - 88); g.stroke();
  clockTex = new THREE.CanvasTexture(cv); clockTex.colorSpace = THREE.SRGBColorSpace;
  return clockTex;
}
let clockTex: THREE.CanvasTexture | null = null;

const church: Build = (k, p) => {
  const [brick, trim, roof] = col(p), h = p.h, w = p.w, d = p.d, top = p.top ?? h * 2.4;
  // the nave with its aisles, a round apse at the far end, the bell tower and its spire over the door
  k.box(0, 0, 0, w * 0.5, h, d, brick);
  k.gable(0, h, 0, w * 0.5 + 0.8, h * 0.45, d + 0.6, roof);
  for (const s of [-1, 1]) {
    k.box(s * w * 0.37, 0, 0, w * 0.24, h * 0.6, d * 0.9, brick);
    k.box(s * w * 0.37, h * 0.6, 0, w * 0.26, 0.35, d * 0.9 + 0.4, roof);
    k.row(-d * 0.42, d * 0.42, 1.0, s * (w * 0.49 + 0.03), Math.max(4, Math.round(d / 5)), 1.1, h * 0.38, 'dark', true, true);
    k.row(-d * 0.42, d * 0.42, h * 0.68, s * (w * 0.25 + 0.03), Math.max(4, Math.round(d / 5)), 0.9, h * 0.22, 'dark', true, true);
  }
  k.cyl(0, 0, -d / 2, w * 0.24, w * 0.24, h * 0.85, brick, 16);
  k.cone(0, h * 0.85, -d / 2, w * 0.26, h * 0.3, roof, 16);
  const tw = w * 0.3, tz = d / 2 + tw * 0.2;
  k.box(0, 0, tz, tw, top * 0.68, tw, brick);
  for (let i = 1; i <= 3; i++) k.box(0, top * 0.17 * i, tz, tw + 0.4, 0.3, tw + 0.4, trim);
  k.arch(0, 0.1, tz + tw / 2 + 0.03, tw * 0.42, h * 0.55, 'dark');
  k.arch(0, top * 0.5, tz + tw / 2 + 0.03, tw * 0.3, top * 0.14, 'dark');
  k.arch(tw / 2 + 0.03, top * 0.5, tz, tw * 0.3, top * 0.14, 'dark', Math.PI / 2);
  k.arch(-tw / 2 - 0.03, top * 0.5, tz, tw * 0.3, top * 0.14, 'dark', Math.PI / 2);
  k.cone(0, top * 0.68, tz, tw * 0.72, top * 0.32, roof, 4);
  k.box(0, top, tz, 0.12, 1.8, 0.12, 'metal'); k.box(0, top + 1.1, tz, 0.9, 0.12, 0.12, 'metal');
  k.sign(p.name, p.hi, w * 0.5 + 6, 1.6, d / 2 + (p.yard ?? 8) * 0.8, 6, 1.4, '#2d4a34');
};

const tower: Build = (k, p) => {
  const [wall, trim, roof] = col(p), top = p.top ?? p.h, w = p.w;
  k.box(0, 0, 0, w + 3, 1.2, w + 3, trim);
  k.box(0, 1.2, 0, w, top * 0.42, w, wall);
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) k.arch(dx * (w / 2 + 0.03), 1.3, dz * (w / 2 + 0.03), w * 0.45, top * 0.2, 'dark', dx ? Math.PI / 2 : 0);
  k.box(0, 1.2 + top * 0.42, 0, w + 0.8, 0.5, w + 0.8, trim);
  k.box(0, 1.7 + top * 0.42, 0, w * 0.8, top * 0.3, w * 0.8, wall);
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const g = new THREE.Mesh(new THREE.CircleGeometry(w * 0.3, 24), new THREE.MeshStandardMaterial({ map: clockFace(), roughness: 0.5, emissive: new THREE.Color('#fff4d6'), emissiveMap: clockFace(), emissiveIntensity: NIGHT ? 0.7 : 0.05 }));
    g.position.set(dx * (w * 0.4 + 0.05), 1.7 + top * 0.58, dz * (w * 0.4 + 0.05)); g.rotation.y = Math.atan2(dx, dz);
    k.extra.push(g);
  }
  k.box(0, 1.7 + top * 0.72, 0, w * 0.8 + 0.7, 0.45, w * 0.8 + 0.7, trim);
  k.chhatri(0, 2.15 + top * 0.72, 0, w * 0.34, trim, roof);
  k.sign(p.name, p.hi, 0, 3.4 + top * 0.2, w / 2 + 0.2, w * 0.9, 1.0, '#1c3f6e');
};

const mall: Build = (k, p) => {
  const [wall, trim, accent] = col(p), h = p.h, w = p.w, d = p.d;
  k.box(0, 0, 0, w, h, d, wall);
  k.box(0, 0.3, d / 2 + 0.25, w * 0.62, h * 0.86, 0.5, 'glass');
  for (let i = 1; i < 5; i++) k.box(0, 0.3 + (h * 0.86 * i) / 5, d / 2 + 0.52, w * 0.62, 0.18, 0.1, trim);
  for (let i = 0; i <= 8; i++) k.box(-w * 0.31 + (w * 0.62 * i) / 8, 0.3, d / 2 + 0.52, 0.16, h * 0.86, 0.1, trim);
  k.box(-w * 0.4, 0, d / 2 + 0.6, w * 0.16, h + 3, 1.6, accent);
  k.box(0, 4.2, d / 2 + 3, w * 0.3, 0.4, 5.5, trim);
  for (const x of [-w * 0.13, w * 0.13]) k.cyl(x, 0, d / 2 + 5.2, 0.3, 0.3, 4.2, 'metal', 10);
  k.box(0, 0.1, d / 2 + 0.55, w * 0.2, 3.6, 0.2, 'lit');
  k.windows(0, 0, w, d, h * 0.15, 3, h * 0.26, 'win', false, 7);
  k.box(0, h, 0, w * 0.5, 2.6, d * 0.4, trim);
  k.sign(p.name, p.hi, w * 0.1, h * 0.93 + 1.6, d / 2 + 0.6, w * 0.5, Math.min(4.5, h * 0.2), accent, '#ffffff');
  for (let i = -2; i <= 2; i++) k.box(i * w * 0.18, 0, d / 2 + (p.yard ?? 14) * 0.75, 0.2, 7, 0.2, 'metal');
};

const gate: Build = (k, p) => {
  const [wall, trim, accent] = col(p), h = p.h, w = p.w;
  // two piers and a beam with the name across the road in; low walls running off to both sides; a guard's cabin
  for (const s of [-1, 1]) {
    k.box(s * w / 2, 0, 0, 2.4, h, 2.4, wall);
    k.box(s * w / 2, h, 0, 3.0, 0.4, 3.0, trim);
    k.chhatri(s * w / 2, h + 0.4, 0, 1.1, trim, accent);
    k.box(s * (w / 2 + 1.2 + 9), 0, 0, 18, 2.2, 0.35, wall);
    for (let i = 0; i < 6; i++) k.box(s * (w / 2 + 2.7 + i * 3), 2.2, 0, 0.3, 0.7, 0.3, trim);
  }
  k.box(0, h * 0.7, 0, w, h * 0.3, 1.6, wall);
  k.box(0, h, 0, w + 3, 0.35, 2.0, trim);
  k.sign(p.name, p.hi, 0, h * 0.85, 0.83, w * 0.86, h * 0.24, accent, '#ffffff');
  k.sign(p.name, p.hi, 0, h * 0.85, -0.83, w * 0.86, h * 0.24, accent, '#ffffff', Math.PI);
  k.box(w / 2 + 4.5, 0, -3.2, 3, 2.7, 3, wall); k.box(w / 2 + 4.5, 2.7, -3.2, 3.6, 0.2, 3.6, trim); k.box(w / 2 + 4.5, 1.1, -1.68, 1.6, 1.0, 0.06, 'glass');
  for (const s of [-1, 1]) k.box(s * w * 0.25, 0.9, 1.6, w * 0.42, 0.14, 0.14, s < 0 ? '#c22a1e' : '#f2efe6');   // the barrier poles
};

const hall: Build = (k, p) => {
  const [wall, trim, roof] = col(p), h = p.h, w = p.w, d = p.d, fl = Math.max(1, Math.round(h / 4.2));
  k.box(0, 0, 0, w + 2, 0.9, d + 2, trim);
  k.box(0, 0.9, 0, w, h, d, wall);
  k.windows(0, 0, w, d, 1.0, fl, h / fl, 'win', true, 3.6);
  k.box(0, 0.9 + h, 0, w + 0.9, 0.6, d + 0.9, trim);
  for (let i = 0; i < 5; i++) k.box(0, 0, d / 2 + 1 + 0.4 * (i + 0.5), w * 0.3, 0.9 * (1 - (i + 1) / 6), 0.4, trim);
  // the portico: columns and a pediment; a dome (or a low tower) over the middle
  const n = 6, pw = w * 0.3;
  for (let i = 0; i < n; i++) k.cyl(-pw / 2 + (pw * i) / (n - 1), 0.9, d / 2 + 2.4, 0.38, 0.32, h * 0.86, trim, 12);
  k.box(0, 0.9 + h * 0.86, d / 2 + 1.3, pw + 1.2, h * 0.14, 3.4, trim);
  k.gable(0, 0.9 + h, d / 2 + 1.3, pw + 1.6, h * 0.22, 3.6, wall);
  if (p.n !== 0) {
    k.cyl(0, 1.5 + h, 0, w * 0.1, w * 0.1, h * 0.3, wall, 16);
    k.dome(0, 1.5 + h * 1.3, 0, w * 0.105, roof, 1.1);
    k.cyl(0, 1.5 + h * 1.3 + w * 0.11, 0, 0.1, 0.03, 2.2, 'gold', 6);
  }
  for (const s of [-1, 1]) { k.box(s * (w / 2 - 2.5), 0.9, d / 2 + 0.5, 5, h + 1.4, 1.4, wall); k.box(s * (w / 2 - 2.5), 2.3 + h, d / 2 + 0.5, 5.5, 0.4, 1.9, trim); }
  k.sign(p.name, p.hi, 0, 2.0, d / 2 + (p.yard ?? 10) * 0.8, Math.min(8, w * 0.4), 1.5, '#1c3f6e');
};

const mosque: Build = (k, p) => {
  const [wall, trim, domeC] = col(p), h = p.h, w = p.w, d = p.d, top = p.top ?? h * 2.5;
  k.box(0, 0, 0, w + 3, 0.7, d + 3, trim);
  k.box(0, 0.7, -d * 0.15, w, h, d * 0.7, wall);
  k.row(-w / 2 + 1, w / 2 - 1, 0.8, d * 0.2 + 0.03, 5, w * 0.12, h * 0.78, 'dark', true);
  k.box(0, 0.7 + h, -d * 0.15, w + 0.6, 0.5, d * 0.7 + 0.6, trim);
  const onion: [number, number][] = [[0.78, 0], [1, 0.32], [0.96, 0.62], [0.7, 0.98], [0.34, 1.28], [0.06, 1.5], [0.02, 1.56]];
  for (const [x, s] of [[0, 1], [-w * 0.32, 0.62], [w * 0.32, 0.62]] as const) {
    const r = w * 0.17 * s;
    k.cyl(x, 1.2 + h, -d * 0.15, r * 0.8, r * 0.8, r * 0.5, wall, 16);
    k.lathe(x, 1.2 + h + r * 0.5, -d * 0.15, onion.map(([a, b]) => [a * r, b * r]), domeC, 16);
    k.cyl(x, 1.2 + h + r * 2.06, -d * 0.15, 0.08, 0.02, r * 0.6, 'gold', 6);
  }
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const x = sx * (w / 2 + 0.6), z = sz > 0 ? d * 0.2 : -d * 0.5;
    k.cyl(x, 0.7, z, 0.75, 0.55, top * 0.86, wall, 10);
    for (const t of [0.45, 0.8]) k.cyl(x, top * t, z, 0.95, 0.95, 0.3, trim, 10);
    k.lathe(x, top * 0.86 + 0.7, z, onion.map(([a, b]) => [a * 0.75, b * 0.75]), domeC, 10);
  }
  k.box(0, 0.7, d * 0.38, w * 0.9, 0.05, d * 0.3, trim);                // the court before it
  k.sign(p.name, p.hi, 0, 2.2, d / 2 + 2.2, Math.min(7, w * 0.6), 1.3, '#0f5a37');
};

const ghat: Build = (k, p) => {
  const [stone, trim, accent] = col(p), w = p.w, d = p.d;
  // +z is the river here: a paved terrace, steps going down to the water, shrines and pavilions along the top
  k.box(0, 0, -d * 0.25, w, 0.9, d * 0.5, stone);
  const steps = 7;
  for (let i = 0; i < steps; i++) k.box(0, 0, (d * 0.5 * (i + 0.5)) / steps, w, 0.9 * (1 - (i + 0.5) / steps), (d * 0.5) / steps, i % 2 ? stone : trim);
  const n = Math.max(2, Math.round(w / 22));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) / n) * w;
    if (i % 2) k.chhatri(x, 0.9, -d * 0.12, 2.3, trim, accent);
    else { k.box(x, 0.9, -d * 0.3, 4.6, 3.4, 4.6, trim); k.arch(x, 1.0, -d * 0.3 + 2.33, 1.5, 2.6, 'dark'); shikhara(k, x, 4.3, -d * 0.3, 2.0, 6.5, accent); }
    k.cyl(x + w / n / 2, 0.9, -d * 0.04, 0.1, 0.1, 4.2, 'metal', 6); k.box(x + w / n / 2, 5.0, -d * 0.04, 0.5, 0.25, 0.5, 'lit');
  }
  for (const s of [-1, 1]) { k.box(s * w / 2, 0, 0, 1.4, 2.2, d, stone); k.chhatri(s * w / 2, 2.2, d * 0.42, 1.1, trim, accent); }
  k.sign(p.name, p.hi, 0, 3.6, -d * 0.5 - 0.3, Math.min(9, w * 0.3), 1.5, '#7a1f12', '#ffffff', Math.PI);
  k.box(0, 0, -d * 0.5 - 0.3, 0.3, 2.9, 0.3, 'metal');
};

const terminal: Build = (k, p) => {
  const [wall, trim, accent] = col(p), h = p.h, w = p.w, d = p.d;
  k.box(0, 0, 0, w, h, d, wall);
  k.box(0, 0.4, d / 2 + 0.2, w * 0.9, h * 0.8, 0.4, 'glass');
  for (let i = 0; i <= 14; i++) k.box(-w * 0.45 + (w * 0.9 * i) / 14, 0.4, d / 2 + 0.42, 0.14, h * 0.8, 0.1, trim);
  // a roof that sweeps up to the front, a canopy over the kerb on posts
  k.box(0, h, 0, w + 3, 0.5, d + 3, trim);
  k.box(0, h + 0.2, d / 2 + 3.5, w + 3, 0.35, 8, accent);
  for (let i = -5; i <= 5; i++) k.cyl(i * w * 0.09, 0, d / 2 + 6.5, 0.22, 0.22, h + 0.2, 'metal', 8);
  if (p.top) { k.cyl(w * 0.62, 0, -d * 0.2, 2.4, 1.9, p.top - 4, wall, 12); k.cyl(w * 0.62, p.top - 4, -d * 0.2, 3.6, 4.2, 3.2, 'glass', 12); k.cyl(w * 0.62, p.top - 0.8, -d * 0.2, 4.4, 4.4, 0.4, trim, 12); }
  k.sign(p.name, p.hi, 0, h + 2.0, d / 2 + 0.3, Math.min(30, w * 0.5), 2.6, '#12355f');
};

const power: Build = (k, p) => {
  const [wall, trim] = col(p), h = p.h, w = p.w, d = p.d, top = p.top ?? h * 3;
  // boiler houses, two striped chimneys, the cooling towers' waisted shells
  for (const x of [-w * 0.22, w * 0.05]) { k.box(x, 0, 0, w * 0.2, h, d * 0.5, wall); k.box(x, h, 0, w * 0.12, h * 0.25, d * 0.3, trim); k.windows(x, 0, w * 0.2, d * 0.5, 2, 3, h * 0.3, 'win', false, 6); }
  for (const x of [-w * 0.36, -w * 0.08]) for (let i = 0; i < 8; i++) k.cyl(x, (top * i) / 8, -d * 0.36, 3.2 - i * 0.22, 3.2 - (i + 1) * 0.22, top / 8, i % 2 ? '#c8372b' : '#eeeae0', 16);
  const shell: [number, number][] = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; shell.push([1 - 0.42 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) + 0.1 * Math.max(0, t - 0.8) * 5 * 0.4, t]); }
  for (const x of [w * 0.26, w * 0.42]) k.lathe(x, 0, d * 0.05, shell.map(([r, t]) => [r * w * 0.075, t * top * 0.62]), '#bdb9ae', 24);
  for (let i = 0; i < 5; i++) k.box(-w * 0.45 + i * 6, 0, d * 0.4, 0.25, 14, 0.25, 'metal');   // the switchyard's gantries
  k.box(-w * 0.45 + 12, 13.6, d * 0.4, 25, 0.3, 0.3, 'metal');
  k.sign(p.name, p.hi, -w * 0.08, 3, d / 2 + 0.5, Math.min(18, w * 0.25), 2, '#1c3f6e');
  k.box(-w * 0.08, 0, d / 2 + 0.4, 0.3, 2.2, 0.3, 'metal');
};

const depot: Build = (k, p) => {
  const [wall, trim, accent] = col(p), h = p.h, w = p.w, d = p.d;
  // an office block and a long shed over the bays, open at the front
  k.box(-w * 0.32, 0, -d * 0.2, w * 0.3, h, d * 0.5, wall);
  k.windows(-w * 0.32, -d * 0.2, w * 0.3, d * 0.5, 0.6, Math.max(1, Math.round(h / 3.5)), 3.5, 'win', false, 3.4);
  k.box(-w * 0.32, h, -d * 0.2, w * 0.3 + 0.6, 0.4, d * 0.5 + 0.6, trim);
  k.gable(w * 0.16, 6.2, 0, w * 0.64, 1.8, d * 0.8, '#8f959a', true);
  for (let i = 0; i <= 8; i++) for (const z of [-d * 0.38, d * 0.38]) k.cyl(-w * 0.15 + (w * 0.62 * i) / 8, 0, z, 0.18, 0.18, 6.2, 'metal', 8);
  for (let i = 0; i < 8; i++) k.box(-w * 0.15 + (w * 0.62 * (i + 0.5)) / 8, 4.9, d * 0.4, 3.2, 0.7, 0.08, accent);
  k.box(w * 0.16, 0, 0, w * 0.64, 0.25, d * 0.8, '#9a968d');
  k.sign(p.name, p.hi, 0, h + 1.4, d * 0.42, Math.min(24, w * 0.5), 2.2, accent);
};

const park: Build = (k, p) => {
  const [wall, trim, accent] = col(p), w = p.w, d = p.d;
  // an arched gateway, a lawn with paths, a statue on a plinth in the middle, lamps and benches
  for (const s of [-1, 1]) { k.box(s * 3.4, 0, d / 2, 1.8, 6, 1.8, wall); k.chhatri(s * 3.4, 6, d / 2, 0.9, trim, accent); k.box(s * (w / 4 + 2.2), 0, d / 2, w / 2 - 4.4, 1.1, 0.4, wall); }
  k.box(0, 4.6, d / 2, 6.8, 1.6, 1.4, wall);
  k.sign(p.name, p.hi, 0, 5.4, d / 2 + 0.72, 6.2, 1.3, '#2d5a2b');
  k.box(0, 0.02, 0, w, 0.04, d, 'grass');
  k.box(0, 0.05, 0, 3, 0.04, d, trim); k.box(0, 0.05, 0, w, 0.04, 3, trim);
  k.cyl(0, 0, 0, 3.4, 3.0, 0.8, trim, 16); k.box(0, 0.8, 0, 2.2, 3.2, 2.2, wall);
  k.cyl(0, 4.0, 0, 0.42, 0.34, 1.7, '#3b3a36', 8); k.dome(0, 5.7, 0, 0.36, '#3b3a36'); k.box(0.42, 4.9, 0, 0.9, 0.22, 0.22, '#3b3a36');
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = sx * w * 0.28, z = sz * d * 0.28;
    k.cyl(x, 0, z, 0.09, 0.09, 4, 'metal', 6); k.box(x, 4, z, 0.5, 0.3, 0.5, 'lit');
    k.box(x + 1.6, 0.4, z, 1.8, 0.1, 0.5, '#8a6a4a'); k.box(x + 1.6, 0, z, 1.6, 0.4, 0.1, 'metal');
  }
};

const fun: Build = (k, p) => {
  const [wall, trim, accent] = col(p), w = p.w, top = p.top ?? 30;
  // a bright gateway, a big wheel behind it, a water slide's tower
  for (const s of [-1, 1]) { k.cyl(s * w * 0.3, 0, 0, 1.6, 1.3, 9, s < 0 ? accent : trim, 12); k.dome(s * w * 0.3, 9, 0, 1.9, wall); }
  k.box(0, 6.5, 0, w * 0.6, 2.6, 1.2, wall);
  k.sign(p.name, p.hi, 0, 7.8, 0.65, w * 0.56, 2.2, accent, '#ffffff');
  const R = top * 0.45, cy = top * 0.5 + 2, cz = -p.d * 0.3;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.22, 6, 40), new THREE.MeshStandardMaterial({ color: '#e9e4d8', roughness: 0.5, metalness: 0.4, emissive: new THREE.Color('#ffd27a'), emissiveIntensity: NIGHT ? 0.6 : 0 }));
  ring.position.set(0, cy, cz); k.extra.push(ring);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, R, 5), new THREE.MeshStandardMaterial({ color: '#cfc9bc', metalness: 0.5, roughness: 0.5 }));
    spoke.position.set(Math.cos(a) * R / 2, cy + Math.sin(a) * R / 2, cz); spoke.rotation.z = a - Math.PI / 2; k.extra.push(spoke);
    k.box(Math.cos(a) * R, cy + Math.sin(a) * R - 1.5, cz, 1.6, 1.5, 1.4, ['#d6402e', '#2f7fd0', '#f2b21c', '#3b9a52'][i % 4]);
  }
  for (const s of [-1, 1]) { k.box(s * R * 0.32, 0, cz + 2.2, 0.5, cy, 0.5, 'metal'); k.box(s * R * 0.32, 0, cz - 2.2, 0.5, cy, 0.5, 'metal'); }
  k.cyl(w * 0.34, 0, -p.d * 0.1, 2.6, 2.6, 14, trim, 10); k.cone(w * 0.34, 14, -p.d * 0.1, 3.4, 3, accent, 10);
  k.box(w * 0.34 - 9, 0.2, -p.d * 0.1 + 6, 16, 0.5, 9, 'water');
};

/** a block of several storeys with a named front: hospitals, colleges, offices, markets */
const block: Build = (k, p) => {
  const [wall, trim, accent] = col(p), h = p.h, w = p.w, d = p.d, fl = Math.max(1, Math.round(h / 3.6));
  k.box(0, 0, 0, w, h, d, wall);
  k.windows(0, 0, w, d, 0.5, fl, h / fl, 'win', false, 3.3);
  for (let f = 1; f <= fl; f++) k.box(0, (h * f) / fl - 0.2, 0, w + 0.5, 0.2, d + 0.5, trim);
  k.box(0, 0, d / 2 + 2, w * 0.22, 4.2, 4, trim); k.box(0, 0.1, d / 2 + 4.03, w * 0.12, 3.2, 0.1, 'lit');
  k.box(0, h, 0, w * 0.3, 2.4, d * 0.5, wall);
  k.sign(p.name, p.hi, 0, h * 0.9 + 0.2, d / 2 + 0.3, Math.min(w * 0.7, 26), Math.min(3.2, h * 0.16), accent, '#ffffff');
};

const BUILD: Record<Place['kind'], Build> = { temple, stadium, station, mill, church, tower, mall, gate, hall, mosque, ghat, terminal, power, depot, park, fun, block };
/** the kinds with nothing solid across their whole ground (only what stands on it) */
const OPEN = new Set<Place['kind']>(['gate', 'park', 'fun', 'ghat', 'power', 'depot']);

interface Placed { p: Place; x: number; z: number; yaw: number }
const placedFor = new WeakMap<MapData, Placed[]>();

/** the places that stand in this map, each with where and which way it faces */
function placed(map: MapData): Placed[] {
  let out = placedFor.get(map);
  if (out) return out;
  out = [];
  const b = map.bounds;
  // (the three areas the stories play in keep their own hand-built places: nothing of theirs is taken out or covered)
  const story = map.area === 'moti_jheel' || map.area === 'harsh_nagar' || map.area === 'atal_ghat';
  for (const p of story ? [] : PLACES) {
    if (p.skip?.includes(map.area)) continue;
    const [x, z] = project(map, p.lat, p.lon);
    if (x < b[0] - 40 || x > b[2] + 40 || z < b[1] - 40 || z > b[3] + 40) continue;      // (one on the edge shows from both sides of it)
    let dx = 0, dz = 1;
    if (typeof p.face === 'number') { const a = (p.face * Math.PI) / 180; dx = Math.sin(a); dz = -Math.cos(a); }
    else {
      // towards the nearest road (a ghat: towards the nearest water)
      let best = Infinity;
      const lines: P2[][] = p.kind === 'ghat' && map.water.length ? map.water.map((w) => w.pts) : map.roads.filter((r) => DRIVABLE.has(r.cls)).map((r) => r.pts);
      for (const pts of lines) for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)), qx = ax + ex * t - x, qz = az + ez * t - z, dd = Math.hypot(qx, qz);
        if (dd < best && dd > 1) { best = dd; dx = qx / dd; dz = qz / dd; }
      }
    }
    out.push({ p, x, z, yaw: Math.atan2(dx, dz) });
  }
  // (development: ?known=demo stands one of every kind on a grid, ?known=<kind> one in the middle, to look at them)
  const demo = import.meta.env.DEV ? new URLSearchParams(location.search).get('known') : null;
  if (demo) {
    out.length = 0;
    const kinds = (Object.keys(BUILD) as Place['kind'][]).filter((kd) => demo === 'demo' || demo === kd);
    kinds.forEach((kind, i) => {
      const big = kind === 'stadium' || kind === 'power' || kind === 'mill' || kind === 'station';
      const p: Place = { id: kind, name: `${kind} of Kanpur`, hi: 'कानपुर', lat: 0, lon: 0, kind, w: kind === 'tower' ? 7 : kind === 'gate' ? 14 : big ? 130 : 44, d: kind === 'tower' ? 7 : big ? 100 : 30, h: kind === 'gate' ? 7 : 13, top: kind === 'stadium' ? 46 : kind === 'power' ? 90 : 34, col: ['#e9e2d0', '#c9b79a', '#a8402f'], n: 5, yard: 10 };
      out.push({ p, x: kinds.length === 1 ? 0 : ((i % 4) - 1.5) * 270, z: kinds.length === 1 ? 0 : (Math.floor(i / 4) - 2) * 240, yaw: 0 });
    });
  }
  placedFor.set(map, out);
  return out;
}
const rect = (q: Placed, w: number, d: number, off = 0): P2[] => {
  const c = Math.cos(q.yaw), s = Math.sin(q.yaw);
  return ([[-w / 2, -d / 2 + off], [w / 2, -d / 2 + off], [w / 2, d / 2 + off], [-w / 2, d / 2 + off]] as P2[]).map(([u, v]) => [q.x + u * c + v * s, q.z - u * s + v * c] as P2);
};
function inRect(q: Placed, x: number, z: number, w: number, d: number): boolean {
  const c = Math.cos(q.yaw), s = Math.sin(q.yaw), ex = x - q.x, ez = z - q.z, u = ex * c - ez * s, v = ex * s + ez * c;
  return Math.abs(u) <= w / 2 && Math.abs(v) <= d / 2;
}

/** before the city is built: the map's own buildings standing where a known place is are taken out (it is drawn instead) */
export function clearFor(map: MapData): void {
  const ps = placed(map);
  if (!ps.length) return;
  map.buildings = map.buildings.filter((b) => {
    let cx = 0, cz = 0;
    for (const [x, z] of b.pts) { cx += x; cz += z; }
    cx /= b.pts.length; cz /= b.pts.length;
    return !ps.some((q) => inRect(q, cx, cz, q.p.w + 6 + (q.p.yard ?? 0), q.p.d + 6 + (q.p.yard ?? 0) * 2));
  });
}

export class CityLandmarks {
  readonly group = new THREE.Group();
  /** what is solid: a ring and how high */
  readonly walls: { ring: P2[]; h: number }[] = [];
  /** [name, x, z] of each (the minimap, test scripts) */
  readonly spots: [string, number, number][] = [];

  constructor(map: MapData) {
    for (const q of placed(map)) {
      const k = new Kit(), p = q.p;
      // the ground it stands on: paving out to its yard
      if (!OPEN.has(p.kind) || p.kind === 'gate') k.box(0, 0, (p.yard ?? 0) * 0.5, p.w + 5 + (p.yard ?? 0), 0.07, p.d + 5 + (p.yard ?? 0), p.kind === 'stadium' ? '#8d8a82' : '#b9b2a4');
      BUILD[p.kind](k, p);
      const g = k.build();
      g.position.set(q.x, 0, q.z); g.rotation.y = q.yaw;
      this.group.add(g);
      this.spots.push([p.name, q.x, q.z]);
      if (p.kind === 'gate') for (const s of [-1, 1]) this.walls.push({ ring: rect({ ...q, x: q.x + Math.cos(q.yaw) * s * p.w / 2, z: q.z - Math.sin(q.yaw) * s * p.w / 2 }, 2.6, 2.6), h: p.h });
      else if (p.kind === 'park') this.walls.push({ ring: rect(q, 4, 4), h: 4 });
      else if (p.kind === 'ghat') this.walls.push({ ring: rect(q, p.w, p.d * 0.5, -p.d * 0.25), h: 0.9 });
      else if (p.kind === 'stadium') this.walls.push({ ring: Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, u = Math.cos(a) * p.w / 2, v = Math.sin(a) * p.d / 2, c = Math.cos(q.yaw), s = Math.sin(q.yaw); return [q.x + u * c + v * s, q.z - u * s + v * c] as P2; }), h: p.h });
      else if (!OPEN.has(p.kind)) this.walls.push({ ring: rect(q, p.w + (p.kind === 'temple' ? 4 : 0), p.d + (p.kind === 'temple' ? 4 : 0)), h: p.h });
    }
  }
}
