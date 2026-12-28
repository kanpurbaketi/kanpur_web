import * as THREE from 'three';
import { walkAlong } from './city';
import { banner, bannerMat, rnd } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, PAVE, RED, RED_D, lineDist } from './parkKit';
import { pointInPoly, signedArea, type Building, type MapData, type P2 } from './types';

/*
 Phool Bagh and the Kanpur Sangrahalaya (the fifth of Kanpur's places built from references, 2026-12-28), in the Phool
 Bagh part. From frames of visitors' videos (YouTube: "#GNESH UDYAN #PHOOLBAGH # KANPUR #K. E. M. HALL", "Phoolbagh Park
 Kanpur Historical Heritage of British Era", "kanpur public Library | kanpur museum Library | kanpur sangrahalaya") and
 OpenStreetMap: the park's outline and its footways, and the hall's footprint, which is kept exactly.

   the hall     King Edward Memorial Hall, now the city's museum and public library: two floors, white; arches along the
                ground floor, arches above with half-round maroon awnings; a toothed parapet; domed kiosks (chhatris) on
                its corner towers and a taller one over the middle; a railing on red pillars before it, a red paved court
   the park     (Ganesh Shankar Vidyarthi Udyan) lawns, paved walks along the map's footways between hedges and clipped
                bushes, eight-sided pavilions with tiled roofs and white lattice rails, the national flag on a very tall
                mast at the round where the walks meet, a box-cricket cage of netting over green turf, a patch of white
                pebbles, solar lamps, the green iron gate between red pillars with its ticket window

 Where the pavilions, the cage and the gate stand inside the outline is my own arrangement.
*/

const AREA = 'kidwai_nagar_8';
export const KEM_HALL: Building[] = [];
const park = (map: MapData): { pts: P2[]; name: string; kind: string } | undefined => map.area === AREA ? map.parks.find((p) => p.name === 'Phool Bagh Park') : undefined;
const ROUND: P2 = [-460, 131];
const PAVILIONS: P2[] = [[-505, 120], [-470, 190], [-565, 112]];
const CAGE: P2 = [-545, 45];
const PEBBLES: P2 = [-490, 60];
const GATE: P2 = [-520, 224.6];
const footways = (map: MapData, ring: P2[]): P2[][] => map.roads.filter((r) => r.cls === 'footway' && r.pts.some(([x, z]) => pointInPoly(x, z, ring))).map((r) => r.pts);

/** before the city is built: the hall and the boxes in the park out of the city's build; the park's trees planted here */
export function preparePhoolBagh(map: MapData): void {
  const g = park(map);
  if (!g) return;
  KEM_HALL.splice(0, KEM_HALL.length, ...map.buildings.filter((b) => /Sangrahalaya/.test(b.name)));
  map.buildings = map.buildings.filter((b) => {
    const cx = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, cz = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
    return !/Sangrahalaya/.test(b.name) && !pointInPoly(cx, cz, g.pts);
  });
  g.kind = 'woods';
  map.furniture = map.furniture.filter((f) => !(f.t === 'tree' && pointInPoly(f.p[0], f.p[1], g.pts)));
  const walks = footways(map, g.pts);
  for (let x = -620; x < -410; x += 9) for (let z = -40; z < 232; z += 9) {
    const px = x + rnd(x * 1.3 + z * 0.7) * 6, pz = z + rnd(x * 0.4 - z * 1.9) * 6;
    if (rnd(px * 2.3 + pz) > 0.5 || !pointInPoly(px, pz, g.pts) || px > -440 && pz > 95) continue;         // (the court before the hall is open)
    if (walks.some((w) => lineDist(px, pz, w) < 4) || Math.hypot(px - ROUND[0], pz - ROUND[1]) < 16) continue;
    if ([...PAVILIONS, PEBBLES, GATE].some(([cx, cz]) => Math.hypot(px - cx, pz - cz) < 9) || Math.abs(px - CAGE[0]) < 20 && Math.abs(pz - CAGE[1]) < 14) continue;
    map.furniture.push({ t: 'tree', p: [px, pz], src: 'phool_bagh' });
  }
}

/** one bay of the hall, both floors: an arch below, an arch with a half-round awning above, a balustrade between */
function hallTexture(): THREE.CanvasTexture {
  const W = 256, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#f1eee6'; g.fillRect(0, 0, W, H);
  let s = 11; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.fillStyle = 'rgba(90,80,60,0.10)'; for (let i = 0; i < 26; i++) g.fillRect(r() * W, r() * H, 4 + r() * 16, 30 + r() * 110);      // rain streaks
  const arch = (y0: number, y1: number, fill: string): void => {            // an opening from y0 (its springing) down to y1
    g.fillStyle = '#d9d4c6'; g.beginPath(); g.moveTo(52, y1); g.lineTo(52, y0); g.arc(128, y0, 76, Math.PI, 0); g.lineTo(204, y1); g.fill();
    g.fillStyle = fill; g.beginPath(); g.moveTo(64, y1); g.lineTo(64, y0); g.arc(128, y0, 64, Math.PI, 0); g.lineTo(192, y1); g.fill();
  };
  arch(360, 500, '#2a2d30');                                                                           // the ground floor's arch: the veranda in shade
  g.fillStyle = '#5b4a3a'; g.fillRect(100, 400, 56, 100);                                               // a door at the back of it
  arch(130, 236, '#33363a');
  g.fillStyle = '#a8324a'; g.beginPath(); g.moveTo(60, 138); g.arc(128, 132, 68, Math.PI, 0); g.lineTo(196, 138); g.fill();    // the awning
  g.strokeStyle = '#7f2236'; g.lineWidth = 2; for (let i = 1; i < 8; i++) { const a = Math.PI + (i / 8) * Math.PI; g.beginPath(); g.moveTo(128, 132); g.lineTo(128 + Math.cos(a) * 68, 132 + Math.sin(a) * 68); g.stroke(); }
  g.fillStyle = '#e4dfd2'; g.fillRect(0, 236, W, 30);                                                   // the floor band, the balustrade over it
  g.fillStyle = '#f7f5ee'; for (let x = 6; x < W; x += 14) g.fillRect(x, 208, 6, 28); g.fillRect(0, 202, W, 7);
  g.fillStyle = '#e4dfd2'; g.fillRect(0, 0, W, 22); g.fillRect(0, 500, W, 12);
  g.fillStyle = '#d2ccbd'; for (const x of [0, 228]) g.fillRect(x, 22, 28, 478);                         // the piers between bays
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(28, 22, 3, 478); g.fillRect(225, 22, 3, 478);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function flagTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 256;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#ff9933'; g.fillRect(0, 0, 384, 86); g.fillStyle = '#ffffff'; g.fillRect(0, 85, 384, 86); g.fillStyle = '#138808'; g.fillRect(0, 170, 384, 86);
  g.strokeStyle = '#000080'; g.lineWidth = 3; g.beginPath(); g.arc(192, 128, 36, 0, 7); g.stroke();
  g.lineWidth = 1.5; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.beginPath(); g.moveTo(192, 128); g.lineTo(192 + Math.cos(a) * 36, 128 + Math.sin(a) * 36); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class PhoolBagh {
  readonly group: THREE.Group;
  private k = new ParkKit();
  private flag: THREE.Mesh | null = null;

  static make(map: MapData): PhoolBagh | null {
    const g = park(map);
    return g ? new PhoolBagh(map, g.pts) : null;
  }

  private constructor(map: MapData, ring: P2[]) {
    this.group = this.k.group;
    for (const b of KEM_HALL) this.hall(b);
    this.court();
    this.walks(footways(map, ring));
    this.mast();
    for (const [x, z] of PAVILIONS) this.pavilion(x, z);
    this.cage();
    this.gate();
    // the white pebbles: a round patch with a kerb
    this.k.mb.disc(PEBBLES[0], PEBBLES[1], 7, 0.066, C('#e9e6dc'), 24);
    for (let i = 0; i < 40; i++) { const a = rnd(i) * 6.28, d = Math.sqrt(rnd(i * 3.3)) * 6.4; this.k.geo.sphere(PEBBLES[0] + Math.sin(a) * d, 0.08, PEBBLES[1] + Math.cos(a) * d, 0.16, i % 3 ? '#f4f2ea' : '#d9d5c9', 1, 0.5, 1); }
    // the wall round the park, but the side on the hall's court and the gate
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      if (a[0] > -440 && b[0] > -440 && Math.min(a[1], b[1]) > 60) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = ((GATE[0] - a[0]) * (b[0] - a[0]) + (GATE[1] - a[1]) * (b[1] - a[1])) / (L * L);
      const d = Math.hypot(a[0] + (b[0] - a[0]) * t - GATE[0], a[1] + (b[1] - a[1]) * t - GATE[1]);
      if (t > 0 && t < 1 && d < 3) {
        const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, gx = a[0] + (b[0] - a[0]) * t, gz = a[1] + (b[1] - a[1]) * t;
        this.k.wall([a, [gx - ux * 3.6, gz - uz * 3.6]]); this.k.wall([[gx + ux * 3.6, gz + uz * 3.6], b]);
      } else this.k.wall([a, b]);
    }
    this.k.finish();
  }

  /** the hall on its footprint: textured walls, a toothed parapet, chhatris on towers at its outer corners and over the middle */
  private hall(b: Building): void {
    const k = this.k, g = k.geo, pts = signedArea(b.pts) > 0 ? b.pts : [...b.pts].reverse(), n = pts.length, H = 10.5;
    const pos: number[] = [], uv: number[] = [], nor: number[] = [];
    for (let i = 0; i < n; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), bays = Math.max(1, Math.round(L / 4));
      pos.push(ax, 0.6, az, bx, 0.6, bz, bx, H, bz, ax, 0.6, az, bx, H, bz, ax, H, az);
      uv.push(0, 0, bays, 0, bays, 1, 0, 0, bays, 1, 0, 1);
      for (let q = 0; q < 6; q++) nor.push((bz - az) / L, 0, -(bx - ax) / L);
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const walls = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: hallTexture(), roughness: 0.85, side: THREE.DoubleSide }));
    walls.castShadow = walls.receiveShadow = true;
    this.group.add(walls);
    const ring = [...pts, pts[0]];
    k.mb.slab(ring, 0.6, 0, 0.6, C('#d9d4c6'));
    k.mb.slab(ring, 0.6, H, H + 0.3, C('#e9e5da'));
    k.mb.polygon(pts, H + 0.1, C('#b9b3a6'));
    walkAlong(ring, 1.2, (x, z, dx, dz) => g.box(x, H + 0.65, z, 0.36, 0.7, 0.62, '#f1eee6', Math.atan2(dx, dz)), 0.3);       // the parapet's teeth
    // the chhatris: a small one on a square tower at each outer corner, a tall one over the middle
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const chhatri = (x: number, z: number, base: number, r: number, hh: number): void => {
      g.box(x, base / 2, z, r * 2.3, base, r * 2.3, '#eeeae0').box(x, base + 0.15, z, r * 2.7, 0.3, r * 2.7, '#e2ddd0');
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.cyl(x + Math.sin(a) * r, base + 0.3, z + Math.cos(a) * r, 0.11, hh, '#f4f2ea', 6); }
      g.cyl(x, base + 0.3 + hh, z, r * 1.5, 0.22, '#e2ddd0', 12).sphere(x, base + 0.5 + hh, z, r * 1.15, '#f4f2ea', 1, 0.9, 1).cyl(x, base + 0.5 + hh + r, z, 0.07, 0.9, '#b08a3a', 5, 0.02);
    };
    for (const cx of [x0, x1]) for (const cz of [z0, z1]) {
      const p = pts.reduce((a, q) => Math.hypot(q[0] - cx, q[1] - cz) < Math.hypot(a[0] - cx, a[1] - cz) ? q : a, pts[0]);
      const ix = p[0] + Math.sign((x0 + x1) / 2 - p[0]) * 1.6, iz = p[1] + Math.sign((z0 + z1) / 2 - p[1]) * 1.6;
      chhatri(ix, iz, H + 2.4, 1.15, 2.4);
    }
    chhatri((x0 + x1) / 2 - 6, (z0 + z1) / 2, H + 4.2, 1.9, 3.4);
    // its name over the middle of the side that faces the park (west)
    const tex = banner(1024, 150, '#f1eee6', '#a8324a', [{ text: 'कानपुर संग्रहालय  ·  KANPUR SANGRAHALAYA', size: 58, color: '#7f2236', y: 80 }]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.9), bannerMat(tex, NIGHT ? 0.3 : 0.05));
    m.position.set(x0 - 0.12, 5.6, (z0 + z1) / 2); m.rotation.y = -Math.PI / 2;
    this.group.add(m);
  }

  /** the court before the hall: red paving, a railing on red pillars along its park side, lamp standards */
  private court(): void {
    if (!KEM_HALL.length) return;
    const k = this.k, xs = KEM_HALL[0].pts.map((p) => p[0]), zs = KEM_HALL[0].pts.map((p) => p[1]);
    const x0 = Math.min(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), fx = x0 - 20;
    k.mb.polygon([[fx, z0 - 6], [x0 + 1, z0 - 6], [x0 + 1, z1 + 6], [fx, z1 + 6]], 0.064, C('#a8604a'));
    for (const [a, b] of [[z0 - 6, (z0 + z1) / 2 - 4], [(z0 + z1) / 2 + 4, z1 + 6]]) {
      k.rail([[fx, a], [fx, b]], 1.5, '#2f6f4a');
      for (let z = a; z <= b + 0.1; z += (b - a) / 5) { k.geo.box(fx, 1.0, z, 0.6, 2.0, 0.6, RED).box(fx, 2.06, z, 0.75, 0.12, 0.75, RED_D); k.solid.push([fx, z, 0.4, 2]); }
    }
    for (const z of [z0 + 6, (z0 + z1) / 2 - 9, (z0 + z1) / 2 + 9, z1 - 6]) k.lamp(x0 - 7, z, 4.2);
    k.walk([[fx - 26, (z0 + z1) / 2], [fx, (z0 + z1) / 2]], 5, '#a8604a');
  }

  /** the walks along the map's footways: paving, a red edge, hedges and clipped bushes in turn, lamps */
  private walks(ways: P2[][]): void {
    const k = this.k;
    let n = 0;
    for (const w of ways) {
      k.walk(w, 3.2);
      walkAlong(w, 7, (x, z, dx, dz) => {
        const i = n++, s = i % 2 ? 1 : -1, px = x + dz * s * 2.7, pz = z - dx * s * 2.7;
        if (Math.hypot(px - ROUND[0], pz - ROUND[1]) < 12 || ways.some((o) => o !== w && lineDist(px, pz, o) < 2.4)) return;
        if (i % 4 === 0) k.solarLamp(px, pz, Math.atan2(-dz * s, dx * s));
        else if (i % 4 === 2) k.bench(px, pz, Math.atan2(dx, dz) + (s > 0 ? 0 : Math.PI));
        else { k.geo.cyl(px, 0, pz, 0.07, 0.7, '#6b4a2e', 5).cyl(px, 0.6, pz, 0.62, 1.5, '#3f7a3d', 9, 0.5).sphere(px, 2.1, pz, 0.5, '#3f7a3d'); k.solid.push([px, pz, 0.5, 2.4]); }     // a clipped bush
      }, 3);
    }
  }

  /** the national flag on a very tall mast, on a round plinth where the walks meet */
  private mast(): void {
    const k = this.k, g = k.geo, [x, z] = ROUND, H = 46;
    k.mb.disc(x, z, 9, 0.066, C(PAVE), 28);
    g.cyl(x, 0, z, 3.2, 0.5, RED, 20).cyl(x, 0.5, z, 2.2, 0.5, RED_D, 20).cyl(x, 1.0, z, 0.42, H, '#d9dcdf', 10, 0.16).sphere(x, H + 1.1, z, 0.3, '#d9b24a');
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(12, 8, 12, 1).translate(6, 0, 0), new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(x, H - 3.4, z);
    this.group.add(flag); this.flag = flag;
    k.solid.push([x, z, 3.2, 4]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; k.lamp(x + Math.sin(a) * 8, z + Math.cos(a) * 8, 3.2); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.geo.sphere(x + Math.sin(a) * 4.6, 0.4, z + Math.cos(a) * 4.6, 0.5, i % 2 ? '#d8437a' : '#f2c230', 1, 0.7, 1); }
  }

  /** an eight-sided pavilion: a plinth, white posts and lattice rails, a tiled pyramid roof, a seat round the inside */
  private pavilion(x: number, z: number): void {
    const k = this.k, g = k.geo, R = 3.2;
    g.cyl(x, 0, z, R + 0.5, 0.4, '#d9d4c6', 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8, b = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8, px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R, qx = x + Math.sin(b) * R, qz = z + Math.cos(b) * R;
      g.cyl(px, 0.4, pz, 0.09, 2.7, '#f4f2ea', 6);
      if (i !== 0 && i !== 4) { for (const y of [0.55, 1.05]) k.rod([px, y, pz], [qx, y, qz], '#f4f2ea', 0.03); for (let q = 1; q < 5; q++) k.rod([px + (qx - px) * q / 5, 0.55, pz + (qz - pz) * q / 5], [px + (qx - px) * (q - 0.5) / 5, 1.05, pz + (qz - pz) * (q - 0.5) / 5], '#f4f2ea', 0.015); g.box((px + qx) / 2 * 0.88 + x * 0.12, 0.72, (pz + qz) / 2 * 0.88 + z * 0.12, 0.4, 0.06, 2.0, '#2f8f5a', Math.atan2(qx - px, qz - pz)); }
      k.solid.push([px, pz, 0.15, 3]);
    }
    g.add(new THREE.ConeGeometry(R + 1.0, 1.9, 8).rotateY(Math.PI / 8), '#8a4636', new THREE.Matrix4().makeTranslation(x, 4.05, z));
    g.cyl(x, 3.05, z, R + 1.0, 0.1, '#6f382c', 8).sphere(x, 5.1, z, 0.22, '#2c3530');
  }

  /** the box-cricket cage: green turf, a frame of posts, netting over and round it, stumps */
  private cage(): void {
    const k = this.k, g = k.geo, [x, z] = CAGE, W = 30, D = 18, H = 6;
    k.mb.polygon([[x - W / 2, z - D / 2], [x + W / 2, z - D / 2], [x + W / 2, z + D / 2], [x - W / 2, z + D / 2]], 0.066, C('#2fae3f'));
    k.mb.ribbon([[x - 10, z], [x + 10, z]], 2.6, 0.072, C('#56c25a'));
    for (const u of [-1, 0, 1]) for (const v of [-1, 1]) { g.cyl(x + u * W / 2, 0, z + v * D / 2, 0.07, H, '#3a4046', 6); k.solid.push([x + u * W / 2, z + v * D / 2, 0.12, H]); }
    for (const v of [-1, 1]) k.rod([x - W / 2, H, z + v * D / 2], [x + W / 2, H, z + v * D / 2], '#3a4046', 0.04);
    for (const u of [-1, 0, 1]) k.rod([x + u * W / 2, H, z - D / 2], [x + u * W / 2, H, z + D / 2], '#3a4046', 0.04);
    const net = new THREE.MeshBasicMaterial({ color: '#cfe0d2', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
    for (const [w, h, px, py, pz, rx, ry] of [[W, H, x, H / 2, z - D / 2, 0, 0], [W, H, x, H / 2, z + D / 2, 0, 0], [D, H, x - W / 2, H / 2, z, 0, Math.PI / 2], [D, H, x + W / 2, H / 2, z, 0, Math.PI / 2], [W, D, x, H, z, Math.PI / 2, 0]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), net); m.position.set(px, py, pz); m.rotation.set(rx, ry, 0); this.group.add(m);
    }
    k.rings.push({ ring: [[x - W / 2, z - D / 2], [x + W / 2, z - D / 2], [x + W / 2, z + D / 2], [x - W / 2, z + D / 2], [x - W / 2, z - D / 2 + 3]], h: H, thin: true });
    for (const s of [-1, 1]) for (const u of [-0.11, 0, 0.11]) g.cyl(x + s * 10, 0.07, z + u, 0.02, 0.72, '#f2c230', 4);
  }

  /** the gate: green iron leaves between red pillars, the ticket window's green cabin, the park's board */
  private gate(): void {
    const k = this.k, g = k.geo, [x, z] = GATE;
    for (const s of [-1, 1]) {
      g.box(x + s * 3.3, 1.5, z, 0.8, 3.0, 0.8, RED).box(x + s * 3.3, 3.08, z, 1.0, 0.16, 1.0, RED_D);
      k.solid.push([x + s * 3.3, z, 0.5, 3]);
      for (let i = 0; i < 9; i++) g.cyl(x + s * 2.85, 0.1, z - 0.3 - i * 0.3, 0.022, 2.4, '#1f7a44', 4);
      for (const y of [0.2, 1.3, 2.45]) g.box(x + s * 2.85, y, z - 1.5, 0.05, 0.06, 2.6, '#1f7a44');
    }
    g.box(x + 6.2, 1.2, z - 2.4, 2.4, 2.4, 2.2, '#1f8a4f').box(x + 6.2, 2.46, z - 2.4, 2.8, 0.14, 2.6, '#176a3c').box(x + 6.2, 1.5, z - 1.28, 1.2, 0.7, 0.05, '#22262b');
    k.solid.push([x + 6.2, z - 2.4, 1.6, 2.5]);
    const tex = banner(768, 300, '#f4f1e6', '#1f7a44', [{ text: 'फूलबाग पार्क', size: 96, color: '#1f7a44', y: 84 }, { text: 'गणेश शंकर विद्यार्थी उद्यान', size: 54, color: '#7f2236', y: 170 }, { text: 'नगर निगम कानपुर', size: 48, color: '#22262b', y: 244 }]);
    k.board(x - 6, z - 1.2, 0, 2.6, 1.0, 2.2, bannerMat(tex, NIGHT ? 0.5 : 0.08));
    k.walk([[x, z + 6], [x, z - 14]], 5);
  }

  /** the flag stirs (t: seconds) */
  update(t: number): void {
    if (!this.flag) return;
    this.flag.rotation.y = 0.5 + Math.sin(t * 0.4) * 0.25;
    const p = this.flag.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 0.9 - t * 3) * 0.35 * (p.getX(i) / 12));
    p.needsUpdate = true;
  }
}
