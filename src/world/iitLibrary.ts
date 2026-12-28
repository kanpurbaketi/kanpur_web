import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 P. K. Kelkar Library, IIT Kanpur (the twenty-fourth of Kanpur's places built from references, 2026-12-28).
 OpenStreetMap has the library's footprint (four corners, about 44 by 63 m), the academic area's corridor that passes
 under it and the cycle track beside it; all three are kept. The look is from frames of four visitors' videos
 (YouTube ids UEyfYQQbGDg, uv-eOaZWvt4, E93bwly9z40, avIee4IcuHk):

   the library    a concrete frame on tall open stilts, cycles parked under it; two floors of windows set back
                  between the columns; a top floor of red brick boxes between concrete fins that rise past the roof
   the way in     under the building: steps up between steel rails to glass doors, the library's name over them
   the fountains  before the long west side: pools in red brick kerbs with rows of jets (lit blue and white at
                  night), brick planters stepping out, a steel pergola over the walk, globe lamps
 Which long side the fountains lie on, the core's place under the building and the pools' shapes are mine.
*/

const AREA = 'kanpur_grid_n3_w7';
const X0 = -22, X1 = 22, Z0 = -63, Z1 = -0.3, BAY = 6.28;
const LEG = 4.4, MID = 11.6, TOP = 16.4;                       // under the first floor; under the brick floor; the roof
const CORE: P2[] = [[-12, -58], [12, -58], [12, -36], [-12, -36]];
export const IIT_LIBRARY: Building[] = [];
let ON = false;

/** before the city is built: the map's solid block out (one walks under the real one), the core and trees in */
export function prepareIitLibrary(map: MapData): void {
  IIT_LIBRARY.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  map.buildings = map.buildings.filter((b) => b.name !== 'P K Kelkar Library');
  map.furniture = map.furniture.filter((q) => !(q.p[0] > -76 && q.p[0] < 26 && q.p[1] > -64 && q.p[1] < 2));
  IIT_LIBRARY.push({ pts: CORE, h: LEG, name: '', kind: 'yes' } as unknown as Building);
  for (const p of [[-66, -8], [-50, -3], [-78, -56], [-80, -40], [-42, -62]] as P2[]) map.furniture.push({ t: 'tree', p, src: 'iitlib' });
}

/** one bay of the two window floors: concrete posts and bands, dark panes in steel bars */
function windowTexture(): THREE.CanvasTexture {
  const Wd = 256, H = 256, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#a9a59b'; g.fillRect(0, 0, Wd, H);
  for (const y0 of [0, 128]) {
    g.fillStyle = NIGHT ? '#e9d79a' : '#2c343a'; g.fillRect(30, y0 + 26, 196, 78);
    if (NIGHT && y0) { g.fillStyle = '#3a3f3f'; g.fillRect(30, y0 + 26, 98, 78); }
    g.fillStyle = '#8d8a82'; for (let x = 30; x <= 226; x += 49) g.fillRect(x - 2, y0 + 26, 4, 78);
    g.fillRect(30, y0 + 62, 196, 3);
    g.fillStyle = '#b8b4aa'; g.fillRect(0, y0, Wd, 14); g.fillStyle = '#8f8b82'; g.fillRect(0, y0 + 14, Wd, 3);
  }
  let s = 5; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(30,30,28,${0.03 + r() * 0.06})`; g.fillRect(r() * Wd, r() * H, 4 + r() * 30, 6 + r() * 50); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** one bay of the top floor: a box of red brick, a concrete band under and over it */
function brickTexture(): THREE.CanvasTexture {
  const Wd = 256, H = 256, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#a94f3c'; g.fillRect(0, 0, Wd, H);
  let s = 11; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let y = 0; y < H; y += 8) for (let x = (y / 8) % 2 ? -10 : 0; x < Wd; x += 20) { g.fillStyle = `rgba(${r() < 0.5 ? '70,25,18' : '215,130,105'},${0.05 + r() * 0.12})`; g.fillRect(x + 1, y + 1, 18, 6); }
  g.fillStyle = '#b3afa5'; g.fillRect(0, 0, Wd, 20); g.fillRect(0, H - 26, Wd, 26); g.fillRect(0, 0, 12, H); g.fillRect(Wd - 12, 0, 12, H);
  g.fillStyle = '#8f8b82'; g.fillRect(0, 20, Wd, 3); g.fillRect(0, H - 28, Wd, 3);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

interface Jet { m: THREE.Mesh; h: number; ph: number }

export class IitLibrary {
  readonly group: THREE.Group;
  private k = new ParkKit();
  private jets: Jet[] = [];

  static make(map: MapData): IitLibrary | null { return map.area === AREA && ON ? new IitLibrary() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb;
    this.group = k.group;
    const CON = '#aaa69c', BRICK = '#a94f3c', STEEL = '#c3c7ca';
    const rect = (x0: number, x1: number, z0: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const walls = (r: P2[], y0: number, y1: number, tex: THREE.Texture, rows: number, glow: string): void => {
      const pos: number[] = [], uv: number[] = [];
      for (let i = 0; i < r.length; i++) { const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / BAY)); pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az); uv.push(0, 0, nb, 0, nb, rows, 0, 0, nb, rows, 0, rows); }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.computeVertexNormals();
      const m = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide, emissive: new THREE.Color(glow), emissiveMap: glow === '#000000' ? null : tex }));
      m.castShadow = m.receiveShadow = true; this.group.add(m);
    };
    const face = (x: number, y: number, z: number, w: number, h: number, mat: THREE.Material, nx: number, nz: number): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    // ---- the ground: grey flags under the building, the corridor through it, red brick paving to the west
    mb.polygon(rect(X0 - 2, X1 + 2, Z0 - 1, Z1 + 1.5), 0.05, C('#9b9890'));
    mb.polygon(rect(-76, X0 - 2, -60, -3), 0.045, C('#b0705c'));
    mb.polygon(rect(-76, X1 + 4, -33, -27.5), 0.06, C('#bdb8ac'));
    // ---- the frame: full-height fins round the edge, stilts under the floors, the floor slab and the roof
    const xs: number[] = [], zs: number[] = [];
    for (let i = 0; i <= 7; i++) xs.push(X0 + (X1 - X0) * i / 7);
    for (let i = 0; i <= 10; i++) zs.push(Z0 + (Z1 - Z0) * i / 10);
    for (const x of xs) for (const z of zs) {
      const edge = x === xs[0] || x === xs[7] || z === zs[0] || z === zs[10];
      const inCore = x > -12.5 && x < 12.5 && z > -58.5 && z < -35.5;
      if (edge) {
        const ew = x === xs[0] || x === xs[7];
        g.box(x, (TOP + 0.9) / 2, z, ew ? 1.1 : 0.55, TOP + 0.9, ew ? 0.55 : 1.1, CON);
        g.box(x, TOP + 1.15, z, ew ? 0.5 : 0.55, 0.5, ew ? 0.55 : 0.5, '#9c988e');
        k.solid.push([x, z, 0.5, LEG]);
      } else if (!inCore) { g.box(x, LEG / 2, z, 0.6, LEG, 0.6, CON); k.solid.push([x, z, 0.4, LEG]); }
    }
    g.box(0, LEG + 0.25, (Z0 + Z1) / 2, X1 - X0 + 0.6, 0.5, Z1 - Z0 + 0.6, '#a39f95');
    g.box(0, MID, (Z0 + Z1) / 2, X1 - X0 + 0.9, 0.4, Z1 - Z0 + 0.9, '#b0aca2');
    g.box(0, TOP + 0.1, (Z0 + Z1) / 2, X1 - X0 + 0.4, 0.3, Z1 - Z0 + 0.4, '#8f8b82');
    walls(rect(X0 + 0.9, X1 - 0.9, Z0 + 0.9, Z1 - 0.9), LEG + 0.5, MID - 0.2, windowTexture(), 1, NIGHT ? '#8a7f5a' : '#000000');
    walls(rect(X0 + 0.15, X1 - 0.15, Z0 + 0.15, Z1 - 0.15), MID + 0.2, TOP, brickTexture(), 1, '#000000');
    g.box(-6, TOP + 1.2, -20, 9, 2, 7, '#9c988e'); g.box(8, TOP + 0.9, -44, 6, 1.4, 5, '#a8a49a');
    // ---- the core under the building: brick walls, the steps, the glass doors, the name
    walls(CORE, 0, LEG, brickTexture(), 1, '#000000');
    for (let i = 0; i < 6; i++) g.box(0, 0.09 + i * 0.09, -36 + 0.2 + (5 - i) * 0.36 + 0.18, 8.4, 0.18 + i * 0.18, 0.36, i % 2 ? '#8d8a82' : '#9a968d');
    g.box(0, 0.54, -36.3, 9.6, 1.08, 0.7, '#9a968d');
    k.rail([[-4.3, -35.8], [-4.3, -33.4]], 1.5, STEEL, false); k.rail([[4.3, -35.8], [4.3, -33.4]], 1.5, STEEL, false);
    { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d')!;
      c.fillStyle = '#cfcbc0'; c.fillRect(0, 0, 512, 256); c.fillStyle = NIGHT ? '#e6dcae' : '#3b4a52'; c.fillRect(20, 18, 472, 238);
      c.fillStyle = '#d9d6cf'; for (const x of [20, 136, 252, 262, 378, 488]) c.fillRect(x - 4, 18, 8, 238); c.fillRect(20, 14, 472, 8); c.fillRect(20, 120, 472, 5);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      face(0, 2.35, -35.93, 6.2, 2.5, bannerMat(t, NIGHT ? 0.7 : 0.03), 0, 1); }
    { const t = banner(1024, 120, '#b9b5ab', '#8f8b82', [{ text: 'P K KELKAR LIBRARY', size: 76, color: '#22262a', y: 84 }]);
      face(0, 4.0, -35.9, 7.4, 0.8, bannerMat(t, NIGHT ? 0.5 : 0.04), 0, 1); }
    { const t = banner(512, 512, '#f1efe8', '#7a1f1f', [{ text: 'पी. के. केलकर', size: 58, color: '#7a1f1f', y: 150 }, { text: 'पुस्तकालय', size: 58, color: '#7a1f1f', y: 230 }, { text: 'Open 8 am – 2 am', size: 40, color: '#22262a', y: 340 }, { text: 'Bags at the counter', size: 34, color: '#22262a', y: 410 }]);
      face(6.4, 2.2, -35.93, 1.5, 1.5, bannerMat(t, NIGHT ? 0.4 : 0.03), 0, 1); }
    // ---- the cycles under the south end, in rows between the stilts
    const cycle = (x: number, z: number, col: string): void => {
      for (const d of [-0.52, 0.52]) g.add(new THREE.TorusGeometry(0.33, 0.025, 5, 14), '#1c1c1e', new THREE.Matrix4().makeTranslation(x + d, 0.36, z));
      k.rod([x - 0.52, 0.36, z], [x - 0.15, 0.9, z], col, 0.022); k.rod([x - 0.15, 0.9, z], [x + 0.35, 0.86, z], col, 0.022);
      k.rod([x + 0.35, 0.86, z], [x + 0.52, 0.36, z], col, 0.022); k.rod([x - 0.15, 0.9, z], [x + 0.05, 0.36, z], col, 0.022); k.rod([x + 0.05, 0.36, z], [x - 0.52, 0.36, z], col, 0.02);
      k.rod([x + 0.35, 0.86, z], [x + 0.33, 1.02, z - 0.22], '#8d9399', 0.015); k.rod([x + 0.35, 0.86, z], [x + 0.33, 1.02, z + 0.22], '#8d9399', 0.015);
      g.box(x - 0.18, 0.95, z, 0.24, 0.05, 0.12, '#1c1c1e');
    };
    const CC = ['#c0392b', '#2c5fa8', '#2e8b57', '#d0a92b', '#1c1c1e', '#8e44ad', '#d86a1f'];
    let ci = 0;
    for (const x of [-17.5, -11, -4.5, 4.5, 11, 17.5]) for (let z = -24; z <= -4; z += 0.62) { if ((ci * 7) % 11 < 8) cycle(x + ((ci * 13) % 5) * 0.03, z, CC[ci % CC.length]); ci++; }
    // ---- the fountains: pools in red brick kerbs either side of the walk, rows of jets, a rail to the cycle track
    const pool = (x0: number, x1: number, z0: number, z1: number, rows: number): void => {
      const r = rect(x0, x1, z0, z1);
      mb.slab([...r, r[0]], 0.45, 0, 0.5, C(BRICK)); mb.slab([...r, r[0]], 0.55, 0.5, 0.58, C('#c9c4b8'));
      mb.polygon(r, 0.34, C(NIGHT ? '#1d5f8a' : '#3aa0c8'));
      k.rings.push({ ring: [...r, r[0]], h: 0.6, thin: true });
      const along = z1 - z0 > x1 - x0, n = Math.max(3, Math.round((along ? z1 - z0 : x1 - x0) / 3));
      for (let rr = 0; rr < rows; rr++) for (let i = 0; i < n; i++) {
        const a = (i + 0.5) / n, b = (rr + 0.5) / rows;
        const x = along ? x0 + (x1 - x0) * b : x0 + (x1 - x0) * a, z = along ? z0 + (z1 - z0) * a : z0 + (z1 - z0) * b;
        g.cyl(x, 0.3, z, 0.06, 0.16, '#8d9399', 5);
        const col = NIGHT ? ((i + rr) % 3 ? '#5a8cff' : '#eaf4ff') : '#eef6fa';
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.14, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: NIGHT ? 0.7 : 0.5, depthWrite: false, blending: NIGHT ? THREE.AdditiveBlending : THREE.NormalBlending }));
        m.position.set(x, 0.42, z); this.group.add(m);
        this.jets.push({ m, h: 2.2 + ((i + rr) % 3) * 0.9, ph: i * 0.8 + rr * 1.7 + x * 0.1 });
        if (NIGHT && i % 2 === 0) k.bulbs.add(x, 0.6, z, col, -1, 3);
      }
    };
    pool(-35, -25.5, -57, -34.5, 2); pool(-35, -25.5, -26, -6, 2); pool(-72, -60, -54, -35, 3);
    // the brick planters stepping out between the pools, grass and shrubs on them
    for (const [x0, x1, z0, z1, h] of [[-57, -50, -56, -48, 1.1], [-50, -42, -52, -42, 0.7], [-58, -52, -44, -36, 0.5], [-57, -49, -25, -17, 1.1], [-49, -42, -21, -10, 0.7], [-58, -53, -13, -6, 0.5]] as number[][]) {
      g.box((x0 + x1) / 2, h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0, BRICK); g.box((x0 + x1) / 2, h + 0.03, (z0 + z1) / 2, x1 - x0 + 0.2, 0.06, z1 - z0 + 0.2, '#c9c4b8');
      mb.polygon(rect(x0 + 0.4, x1 - 0.4, z0 + 0.4, z1 - 0.4), h + 0.07, C('#5d9a48'));
      k.rings.push({ ring: [...rect(x0, x1, z0, z1), [x0, z0]], h, thin: false });
      g.sphere((x0 + x1) / 2, h + 0.5, (z0 + z1) / 2, 0.8, '#3f7a3d', 1, 0.8, 1);
    }
    // the steel pergola over the walk
    for (let x = -58; x <= -26; x += 4) {
      for (const z of [-33, -27.5]) g.cyl(x, 0, z, 0.07, 3.3, STEEL, 6);
      g.box(x, 3.34, -30.25, 0.1, 0.12, 6.4, STEEL);
    }
    for (const z of [-33, -27.5]) g.box(-42, 3.3, z, 32.4, 0.12, 0.1, STEEL);
    for (let z = -32.6; z <= -27.8; z += 0.6) g.box(-42, 3.44, z, 32.4, 0.05, 0.08, '#d5d8da');
    // lamps, benches, a rail between the pools and the cycle track
    for (const [x, z] of [[-40, -58], [-40, -35], [-40, -25], [-40, -5], [-59, -33.5], [-59, -27], [-74, -34], [-74, -56]] as P2[]) { k.lamp(x, z, 3.2); if (NIGHT) k.bulbs.add(x, 3.4, z, '#ffe9b0', -1, 7); }
    k.bench(-64, -31.8, 0); k.bench(-70, -31.8, 0); k.bench(-45, -8, Math.PI / 2); k.bench(-45, -56, Math.PI / 2);
    k.rail([[-36.2, -57], [-36.2, -34.5]], 1.0, STEEL, false); k.rail([[-36.2, -26], [-36.2, -6]], 1.0, STEEL, false);
    k.finish();
  }

  /** the fountains play (t: seconds) */
  update(t: number): void {
    for (const j of this.jets) j.m.scale.y = j.h * (0.55 + 0.45 * Math.abs(Math.sin(t * 0.9 + j.ph)));
  }
}
