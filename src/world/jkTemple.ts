import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit, WHITE } from './parkKit';
import { signedArea, type Building, type MapData, type P2 } from './types';

/*
 JK Temple (Shri Radhakrishna Mandir; the seventh of Kanpur's places built from references, 2026-12-28). It stands on the
 line between two parts of the city's map (Swaroop Nagar and Narayanpur), and both maps hold its footprint in their
 margin, so it is built in whichever of the two is loaded. From frames of three visitors' videos (YouTube: "JK Temple
 Kanpur | J K Temple Opening Time Entry Fee Fountain Show", "The most beautiful temple of Kanpur. JK Temple", "JK TEMPLE |
 KANPUR | Timings, Entry Fees, Experience") and OpenStreetMap's footprint, kept exactly:

   the temple    white marble: a block of three floors of arched bays on a high plinth, wide steps up its front; five
                 spires (shikharas) in a row along it, the middle one much the tallest, each ribbed, with its ringed
                 stone (amalaka) and gold pot on top
   the approach  on the temple's axis, east of the steps: a long still pool in a white kerb that the temple shows in,
                 paved walks down both sides, red lamp posts with white globes, clipped hedges, a half-round white
                 terrace at the far end

 Which way the front faces is read from the footprint (its porch steps out to the east); the pool's length is my estimate.
*/

const AREAS = ['kanpur_grid_s1_w1', 'kanpur_grid_n0_w1'];
export const JK_TEMPLE: Building[] = [];
const MARBLE = '#f3f0e8', MARBLE_D = '#dedace';
interface Site { cx: number; cz: number; x0: number; x1: number; z0: number; z1: number; pool: P2[] }

function site(b: Building): Site {
  const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), cz = (z0 + z1) / 2;
  const px = x1 + 30;
  return { cx: (x0 + x1) / 2, cz, x0, x1, z0, z1, pool: [[px, cz - 4.5], [px + 70, cz - 4.5], [px + 70, cz + 4.5], [px, cz + 4.5]] };
}

/** before the city is built: the temple out of the city's build, the boxes on its approach gone, the pool into the map's water */
export function prepareJkTemple(map: MapData): void {
  if (!AREAS.includes(map.area)) return;
  JK_TEMPLE.splice(0, JK_TEMPLE.length, ...map.buildings.filter((b) => b.name === 'JK Temple'));
  if (!JK_TEMPLE.length) return;
  const s = site(JK_TEMPLE[0]);
  map.buildings = map.buildings.filter((b) => {
    if (b.name === 'JK Temple') return false;
    const x = b.pts.reduce((a, p) => a + p[0], 0) / b.pts.length, z = b.pts.reduce((a, p) => a + p[1], 0) / b.pts.length;
    return !(x > s.x0 - 14 && x < s.x1 + 125 && Math.abs(z - s.cz) < 46);
  });
  map.furniture = map.furniture.filter((f) => !(f.t === 'tree' && f.p[0] > s.x0 - 8 && f.p[0] < s.x1 + 120 && Math.abs(f.p[1] - s.cz) < 16));
  map.water.push({ pts: s.pool, name: 'JK Temple' });
}

/** one bay, three floors: marble, an arched opening on each floor with a little balcony */
function bayTexture(): THREE.CanvasTexture {
  const W = 256, H = 768, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = MARBLE; g.fillRect(0, 0, W, H);
  let s = 3; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.strokeStyle = 'rgba(150,150,160,0.16)'; for (let i = 0; i < 26; i++) { g.lineWidth = 1 + r() * 2; g.beginPath(); const x = r() * W, y = r() * H; g.moveTo(x, y); g.bezierCurveTo(x + 40, y + 20, x - 30, y + 60, x + 20, y + 110); g.stroke(); }
  for (let f = 0; f < 3; f++) {
    const y = f * 256;
    g.fillStyle = MARBLE_D; g.beginPath(); g.moveTo(66, y + 232); g.lineTo(66, y + 120); g.arc(128, y + 120, 62, Math.PI, 0); g.lineTo(190, y + 232); g.fill();
    g.fillStyle = f === 2 ? '#3a3d42' : '#4a4d52'; g.beginPath(); g.moveTo(78, y + 232); g.lineTo(78, y + 122); g.arc(128, y + 122, 50, Math.PI, 0); g.lineTo(178, y + 232); g.fill();
    g.fillStyle = '#f8f6f0'; for (let x = 70; x < 190; x += 12) g.fillRect(x, y + 196, 5, 36); g.fillRect(64, y + 190, 128, 7);       // the balcony's rail
    g.fillStyle = MARBLE_D; g.fillRect(0, y + 234, W, 22); g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, y, W, 5);
    g.fillStyle = '#e9e6dc'; g.fillRect(118, y + 62, 20, 14);
  }
  for (const x of [0, 232]) { g.fillStyle = '#e6e2d7'; g.fillRect(x, 0, 24, H); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class JkTemple {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): JkTemple | null { return AREAS.includes(map.area) && JK_TEMPLE.length ? new JkTemple(JK_TEMPLE[0]) : null; }

  private constructor(b: Building) {
    const k = this.k, g = k.geo, mb = k.mb, s = site(b);
    this.group = k.group;
    const pts = signedArea(b.pts) > 0 ? b.pts : [...b.pts].reverse(), n = pts.length, P = 2.4, H = P + 13.5;
    // ---- the plinth (the footprint grown), the steps up its east front
    const grown = pts.map(([x, z]): P2 => [s.cx + (x - s.cx) * 1.0 + Math.sign(x - s.cx) * 4, s.cz + (z - s.cz) + Math.sign(z - s.cz) * 4]);
    mb.slab([...grown, grown[0]], 0.5, 0, P, C(MARBLE_D));
    mb.polygon(grown, P, C('#e9e6dc'));
    const sx = Math.max(...grown.map((p) => p[0]));
    for (let i = 0; i < 12; i++) g.box(sx + 0.5 + i * 0.55, (P - (i + 1) * (P / 12)) / 2 + 0.001, s.cz, 0.56, P - (i + 1) * (P / 12) + 0.002, 26, i % 2 ? '#eeebe2' : '#e4e0d6');
    for (const d of [-13.6, 13.6]) g.box(sx + 3.6, P / 2 + 0.2, s.cz + d, 7.2, P + 0.4, 1.2, MARBLE);          // the steps' cheek walls
    // ---- the block: textured walls on the footprint
    const pos: number[] = [], uv: number[] = [], nor: number[] = [];
    for (let i = 0; i < n; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), bays = Math.max(1, Math.round(L / 4.4));
      pos.push(ax, P, az, bx, P, bz, bx, H, bz, ax, P, az, bx, H, bz, ax, H, az);
      uv.push(0, 0, bays, 0, bays, 1, 0, 0, bays, 1, 0, 1);
      for (let q = 0; q < 6; q++) nor.push((bz - az) / L, 0, -(bx - ax) / L);
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const walls = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: bayTexture(), roughness: 0.6, side: THREE.DoubleSide, emissive: new THREE.Color(NIGHT ? '#3a3830' : '#000000') }));
    walls.castShadow = walls.receiveShadow = true;
    this.group.add(walls);
    const ring = [...pts, pts[0]];
    mb.slab(ring, 0.9, H, H + 0.4, C('#e9e6dc'));
    mb.slab(ring, 0.3, H + 0.4, H + 1.3, C(MARBLE));
    mb.polygon(pts, H + 0.3, C('#d6d2c6'));
    // ---- the five spires, in a row along the front
    const spire = (x: number, z: number, base: number, r: number, h: number): void => {
      g.box(x, base + r * 0.5, z, r * 2.3, r, r * 2.3, MARBLE);
      const prof: THREE.Vector2[] = [];
      for (let i = 0; i <= 14; i++) { const t = i / 14; prof.push(new THREE.Vector2(r * (1 - t ** 1.7) * 0.98 + r * 0.16, t * h)); }
      const body = new THREE.LatheGeometry(prof, 12);
      g.add(body, MARBLE, new THREE.Matrix4().makeTranslation(x, base + r, z));
      for (let i = 0; i < 12; i++) {            // the ribs: little spires up its sides
        const a = (i / 12) * Math.PI * 2;
        for (const t of [0.12, 0.34, 0.56]) { const rr = r * (1 - t ** 1.7) * 0.98 + r * 0.2; g.add(new THREE.ConeGeometry(r * 0.16, h * 0.2, 4), MARBLE_D, new THREE.Matrix4().makeTranslation(x + Math.sin(a) * rr, base + r + t * h + h * 0.09, z + Math.cos(a) * rr)); }
      }
      const top = base + r + h;
      g.cyl(x, top, z, r * 0.2, r * 0.22, MARBLE, 8).sphere(x, top + r * 0.36, z, r * 0.42, MARBLE_D, 1, 0.42, 1).sphere(x, top + r * 0.72, z, r * 0.2, '#d8b24a').cyl(x, top + r * 0.85, z, r * 0.05, r * 0.6, '#d8b24a', 5, 0.01);
      if (NIGHT) k.bulbs.add(x, top + r * 0.8, z, '#fff2c4', -1, 8);
    };
    spire(s.cx, s.cz, H, 6.2, 27);
    for (const d of [-1, 1]) { spire(s.cx, s.cz + d * 13.5, H, 4.2, 17); spire(s.cx, s.cz + d * 25, H, 3.4, 12.5); }
    // ---- the approach: the pool in its kerb, walks, red lamp posts, hedges, the half-round terrace
    const [p0, p1, p2] = s.pool, ex = p1[0], px = p0[0];
    for (const d of [-1, 1]) mb.polygon([[sx + 7, s.cz + d * 5.2], [ex + 22, s.cz + d * 5.2], [ex + 22, s.cz + d * 44], [sx + 7, s.cz + d * 44]], 0.045, C('#5f8f4a'));      // the lawns
    mb.slab([...s.pool, s.pool[0]], 0.7, -0.5, 0.36, C(MARBLE));
    k.rings.push({ ring: [...s.pool, s.pool[0]], h: 0.36, thin: true });
    mb.polygon([[sx + 7, s.cz - 13], [px - 1, s.cz - 13], [px - 1, s.cz + 13], [sx + 7, s.cz + 13]], 0.064, C('#e2ded3'));       // the court at the steps' foot
    for (const d of [-1, 1]) {
      k.walk([[px - 1, s.cz + d * 8.6], [ex + 6, s.cz + d * 8.6]], 5, '#ddd8cc');
      k.hedge([[px + 2, s.cz + d * 12.2], [ex + 4, s.cz + d * 12.2]], 0.8, 0.9);
      for (let x = px + 4; x < ex + 4; x += 14) this.redLamp(x, s.cz + d * 6.0);
      for (let x = px + 11; x < ex; x += 14) { g.cyl(x, 0, s.cz + d * 14.6, 0.08, 0.5, '#6b4a2e', 5).sphere(x, 1.3, s.cz + d * 14.6, 0.95, '#3f7a3d', 1, 1.25, 1); k.solid.push([x, s.cz + d * 14.6, 0.7, 2.4]); }
    }
    for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (i / 16) * Math.PI, a2 = -Math.PI / 2 + ((i + 1) / 16) * Math.PI; if (i < 16) mb.polygon([[ex + 6, s.cz], [ex + 6 + Math.cos(a) * 16, s.cz + Math.sin(a) * 16], [ex + 6 + Math.cos(a2) * 16, s.cz + Math.sin(a2) * 16]], 0.064, C('#ece8de')); if (i % 4 === 2) this.redLamp(ex + 6 + Math.cos(a) * 15, s.cz + Math.sin(a) * 15); }
    k.walk([[ex + 22, s.cz], [ex + 60, s.cz]], 8, '#b3aea3');
    // the temple's name, on a marble stone by the terrace
    const tex = banner(1024, 300, '#f6f3ea', '#b08a3a', [{ text: 'श्री राधाकृष्ण मन्दिर', size: 110, color: '#8a2a1c', y: 110 }, { text: 'J. K. TEMPLE  ·  KANPUR', size: 70, color: '#3a3a3a', y: 226 }]);
    g.box(ex + 24, 1.1, s.cz + 9, 0.5, 2.2, 5.2, WHITE);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.5), bannerMat(tex, NIGHT ? 0.5 : 0.05)); m.position.set(ex + 24.27, 1.25, s.cz + 9); m.rotation.y = Math.PI / 2; this.group.add(m);
    k.solid.push([ex + 24, s.cz + 9, 2.2, 2.2]);
    void p2;
    k.finish();
  }

  /** a red lamp post with two white globes on arms, as on the temple's walks */
  private redLamp(x: number, z: number): void {
    const k = this.k, g = k.geo;
    g.cyl(x, 0, z, 0.2, 0.7, '#c0281e', 8, 0.12).cyl(x, 0.7, z, 0.08, 3.7, '#c0281e', 6).box(x, 4.3, z, 0.08, 0.08, 1.7, '#c0281e');
    for (const d of [-0.85, 0.85]) { g.sphere(x, 4.62, z + d, 0.26, NIGHT ? '#fff4d0' : '#f6f4ec'); if (NIGHT) k.bulbs.add(x, 4.62, z + d, '#ffe9b8', -1, 5); }
    k.solid.push([x, z, 0.2, 4.4]);
  }
}
